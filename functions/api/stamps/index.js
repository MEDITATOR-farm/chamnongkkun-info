// functions/api/stamps/index.js
// PC ↔ 모바일 양방향 소전 도장(직인함) 공유 API
// GET    /api/stamps?code=chamnongkkun        → 공유 직인함 목록 조회 (관리자만 — 개인 직인함)
// POST   /api/stamps                          → 도장 추가/수정 또는 로컬 도장 병합(mode: 'merge') (관리자만)
// DELETE /api/stamps?code=chamnongkkun&id=... → 도장 삭제 (관리자만)

const MAX_STAMPS = 20;
const MAX_DATAURL_LEN = 700_000; // 도장 PNG 1개 최대 약 500KB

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
  return `stamps:vault:${normalizeCode(code)}`;
}

function sanitizeStamp(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const dataUrl = typeof raw.dataUrl === 'string' ? raw.dataUrl : '';
  if (!dataUrl.startsWith('data:image/') || dataUrl.length > MAX_DATAURL_LEN) return null;

  const id =
    typeof raw.id === 'string' && raw.id.trim()
      ? raw.id.trim().slice(0, 64)
      : `stamp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const item = {
    id,
    label: String(raw.label || '내 직인').trim().slice(0, 20) || '내 직인',
    kind: typeof raw.kind === 'string' ? raw.kind : 'pen',
    shape: typeof raw.shape === 'string' ? raw.shape : 'square',
    aspect: typeof raw.aspect === 'number' && Number.isFinite(raw.aspect) && raw.aspect > 0 ? raw.aspect : 1,
    dataUrl,
    savedAt: typeof raw.savedAt === 'string' && raw.savedAt ? raw.savedAt : new Date().toISOString(),
  };

  if (raw.updatedAt && typeof raw.updatedAt === 'string') {
    item.updatedAt = raw.updatedAt;
  }
  if (raw.config && typeof raw.config === 'object') {
    item.config = raw.config;
  }
  return item;
}

async function readVault(kv, code) {
  const raw = await kv.get(getVaultKey(code));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.id && x.dataUrl) : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  // 직인함(성명인 등 개인 도장)은 운영자 전용 — 관리자 비밀번호가 맞을 때만 돌려줍니다.
  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const url = new URL(request.url);
  const code = normalizeCode(url.searchParams.get('code'));
  const stamps = await readVault(kv, code);
  return json({ ok: true, code, stamps });
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  // 저장·수정은 관리자만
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

  // 1) 로컬 도장 목록 일괄 병합 (PC·모바일 기존 도장 자동 합치기)
  if (body.mode === 'merge' && Array.isArray(body.stamps)) {
    const byId = new Map();
    for (const s of current) {
      byId.set(s.id, s);
    }
    for (const raw of body.stamps) {
      const clean = sanitizeStamp(raw);
      if (!clean) continue;
      const existing = byId.get(clean.id);
      if (!existing) {
        byId.set(clean.id, clean);
      } else {
        // 더 최근 수정본이 있으면 갱신
        const exTime = Date.parse(existing.updatedAt || existing.savedAt || 0) || 0;
        const nwTime = Date.parse(clean.updatedAt || clean.savedAt || 0) || 0;
        if (nwTime > exTime || (!existing.config && clean.config)) {
          byId.set(clean.id, clean);
        }
      }
    }
    const merged = Array.from(byId.values())
      .sort((a, b) => {
        const ta = Date.parse(a.updatedAt || a.savedAt || 0) || 0;
        const tb = Date.parse(b.updatedAt || b.savedAt || 0) || 0;
        return tb - ta;
      })
      .slice(0, MAX_STAMPS);

    await kv.put(getVaultKey(code), JSON.stringify(merged));
    return json({ ok: true, code, stamps: merged });
  }

  // 2) 단일 도장 추가 또는 수정(같은 id가 있으면 그 자리 갱신)
  const clean = sanitizeStamp(body.stamp);
  if (!clean) {
    return json({ error: '저장할 도장 이미지 데이터가 올바르지 않습니다.' }, 400);
  }

  const existsIdx = current.findIndex((s) => s.id === clean.id);
  let next;
  if (existsIdx >= 0) {
    clean.updatedAt = new Date().toISOString();
    next = [clean, ...current.filter((s) => s.id !== clean.id)].slice(0, MAX_STAMPS);
  } else {
    next = [clean, ...current].slice(0, MAX_STAMPS);
  }

  await kv.put(getVaultKey(code), JSON.stringify(next));
  return json({ ok: true, code, stamp: clean, stamps: next });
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
  const targetIds = new Set();

  const singleId = String(url.searchParams.get('id') || '').trim();
  if (singleId) targetIds.add(singleId);

  const queryIds = String(url.searchParams.get('ids') || '').trim();
  if (queryIds) {
    for (const part of queryIds.split(',')) {
      const clean = part.trim();
      if (clean) targetIds.add(clean);
    }
  }

  if (targetIds.size === 0) {
    try {
      const body = await request.json();
      if (body.code) code = normalizeCode(body.code);
      if (typeof body.id === 'string' && body.id.trim()) {
        targetIds.add(body.id.trim());
      }
      if (Array.isArray(body.ids)) {
        for (const rawId of body.ids) {
          const clean = String(rawId || '').trim();
          if (clean) targetIds.add(clean);
        }
      }
    } catch {
      /* ignore */
    }
  }
  if (targetIds.size === 0) return json({ error: '삭제할 도장 ID가 없습니다.' }, 400);

  const current = await readVault(kv, code);
  const next = current.filter((s) => !targetIds.has(s.id));
  await kv.put(getVaultKey(code), JSON.stringify(next));
  return json({ ok: true, code, stamps: next });
}
