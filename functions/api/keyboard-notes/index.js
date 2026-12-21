// functions/api/keyboard-notes/index.js
// PC ↔ 모바일 양방향 소전 한자 키보드 작품·필기장 공유 API
// GET    /api/keyboard-notes?code=chamnongkkun        → 공유 작품함 목록 조회
// POST   /api/keyboard-notes                          → 작품 추가/수정 또는 로컬 작품 병합(mode: 'merge')
// DELETE /api/keyboard-notes?code=chamnongkkun&id=... → 작품 삭제

const MAX_NOTES = 30;
const MAX_TEXT_LEN = 4000;

const getKV = (env) => env.APP_KV || env.CHAT_KV;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

function safeEqual(a, b) {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

function verifyPassword(input, env) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return false;
  const serverPw = String(env.ADMIN_PASSWORD || env.UPLOAD_PASSWORD || '').trim();
  if (serverPw && safeEqual(trimmed, serverPw)) return true;
  return false;
}

function normalizeCode(raw) {
  const cleaned = String(raw || 'chamnongkkun')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]/g, '')
    .slice(0, 32);
  return cleaned || 'chamnongkkun';
}

function getVaultKey(code) {
  return `sojeon-notes:vault:${normalizeCode(code)}`;
}

function sanitizeNote(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const text = typeof raw.text === 'string' ? raw.text.slice(0, MAX_TEXT_LEN) : '';
  if (!text.trim()) return null;

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 64)
      : `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const fallbackTitle = Array.from(text.replace(/\s+/g, ' ').trim()).slice(0, 14).join('') || '소전 작품';
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 40)
      : fallbackTitle;

  const nowIso = new Date().toISOString();
  const item = {
    id,
    title,
    text,
    savedAt: typeof raw.savedAt === 'string' && raw.savedAt ? raw.savedAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : nowIso,
  };

  if (raw.config && typeof raw.config === 'object') {
    item.config = raw.config;
  }
  return item;
}

function parseTimestamp(note) {
  const iso = Date.parse(note.updatedAt || note.savedAt || 0);
  if (Number.isFinite(iso) && iso > 0) return iso;
  // 레거시 id(Date.now() 숫자 문자열) 폴백
  const numId = Number(note.id);
  if (Number.isFinite(numId) && numId > 1_000_000_000_000) return numId;
  return 0;
}

async function readVault(kv, code) {
  const raw = await kv.get(getVaultKey(code));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.id && typeof x.text === 'string') : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const url = new URL(request.url);
  const code = normalizeCode(url.searchParams.get('code'));
  const notes = await readVault(kv, code);
  return json({ ok: true, code, notes });
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  // 쓰기·수정은 관리자만 (GET 조회는 방문자 공개 유지)
  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '요청 형식이 올바르지 않습니다.' }, 400);
  }

  const code = normalizeCode(body.code);
  const current = await readVault(kv, code);

  // 1) 로컬 작품 목록 일괄 병합 (PC·모바일 기존 필기 자동 합치기)
  if (body.mode === 'merge' && Array.isArray(body.notes)) {
    const byId = new Map();
    for (const n of current) {
      byId.set(n.id, n);
    }
    for (const raw of body.notes) {
      const clean = sanitizeNote(raw);
      if (!clean) continue;
      const existing = byId.get(clean.id);
      if (!existing) {
        byId.set(clean.id, clean);
      } else {
        const exTime = parseTimestamp(existing);
        const nwTime = parseTimestamp(clean);
        if (nwTime > exTime || (!existing.config && clean.config)) {
          byId.set(clean.id, clean);
        }
      }
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => parseTimestamp(b) - parseTimestamp(a))
      .slice(0, MAX_NOTES);

    await kv.put(getVaultKey(code), JSON.stringify(merged));
    return json({ ok: true, code, notes: merged });
  }

  // 2) 단일 작품 추가 또는 수정(같은 id가 있으면 그 자리 갱신)
  const clean = sanitizeNote(body.note);
  if (!clean) {
    return json({ error: '저장할 소전 작품 내용이 비어 있습니다.' }, 400);
  }

  const existsIdx = current.findIndex((n) => n.id === clean.id);
  let next;
  if (existsIdx >= 0) {
    clean.savedAt = current[existsIdx].savedAt || clean.savedAt;
    clean.updatedAt = new Date().toISOString();
    next = [clean, ...current.filter((n) => n.id !== clean.id)].slice(0, MAX_NOTES);
  } else {
    next = [clean, ...current].slice(0, MAX_NOTES);
  }

  await kv.put(getVaultKey(code), JSON.stringify(next));
  return json({ ok: true, code, note: clean, notes: next });
}

export async function onRequestDelete({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  // 삭제는 관리자만
  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const url = new URL(request.url);
  let code = normalizeCode(url.searchParams.get('code'));
  let targetId = String(url.searchParams.get('id') || '').trim();

  if (!targetId) {
    try {
      const body = await request.json();
      if (body.code) code = normalizeCode(body.code);
      targetId = String(body.id || '').trim();
    } catch {
      /* ignore */
    }
  }
  if (!targetId) return json({ error: '삭제할 작품 ID가 없습니다.' }, 400);

  const current = await readVault(kv, code);
  const next = current.filter((n) => n.id !== targetId);
  await kv.put(getVaultKey(code), JSON.stringify(next));
  return json({ ok: true, code, notes: next });
}
