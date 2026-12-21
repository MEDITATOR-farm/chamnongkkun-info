// functions/api/content/[type].js
// 지원 타입: poems, diaries, photos
// GET    /api/content/:type  → 전체 목록 조회 (최초 1회 기존 /data/:type.json을 자동 불러와 보존!)
// POST   /api/content/:type  → 새 글/사진 등록 (토큰 불필요, 관리자 비밀번호 확인)
// PUT    /api/content/:type  → 기존 항목 수정
// DELETE /api/content/:type  → 항목 삭제 (?id=... 또는 body.id)

const ALLOWED_TYPES = new Set(['poems', 'diaries', 'photos']);
const MEDIA_PREFIX = 'media/';
const MEDIA_URL_PREFIX = '/api/media/';

const getKV = (env) => env.APP_KV || env.CHAT_KV;

// 🔒 나만 보기(비공개) 표시가 있는 항목인지
const isPrivateItem = (item) => !!item && item.isPrivate === true;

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

function getListKey(type) {
  return `content:${type}:list`;
}

// KV에 목록이 아직 없으면 기존 배포된 /data/:type.json을 자동으로 가져와 초기 데이터로 보존
async function readListOrSeed(kv, origin, type) {
  const key = getListKey(type);
  const raw = await kv.get(key);
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* fallback below */
    }
  }

  try {
    const res = await fetch(`${origin}/data/${type}.json`);
    if (res.ok) {
      const seed = await res.json();
      if (Array.isArray(seed)) {
        await kv.put(key, JSON.stringify(seed));
        return seed;
      }
    }
  } catch {
    /* ignore seed failure */
  }
  return [];
}

async function cleanupMediaUrls(kv, urls) {
  for (const url of urls || []) {
    if (typeof url === 'string' && url.startsWith(MEDIA_URL_PREFIX)) {
      let key = url.slice(MEDIA_URL_PREFIX.length);
      try {
        key = decodeURIComponent(key);
      } catch {
        /* ignore */
      }
      if (key && !key.includes('/') && !key.includes('..')) {
        await kv.delete(MEDIA_PREFIX + key);
      }
    }
  }
}

export async function onRequestGet({ request, env, params }) {
  const type = String(params.type || '');
  if (!ALLOWED_TYPES.has(type)) return json({ error: '지원하지 않는 섹터입니다.' }, 400);

  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const origin = new URL(request.url).origin;
  const items = await readListOrSeed(kv, origin, type);

  // 관리자(서버 검증 통과)에게만 비공개 항목을 포함해 돌려주고,
  // 일반 방문자 응답에서는 isPrivate === true 항목을 완전히 제외합니다.
  const pw = request.headers.get('x-admin-password') || '';
  const isAdmin = verifyPassword(pw, env);
  if (isAdmin) return json({ items });
  return json({ items: items.filter((item) => !isPrivateItem(item)) });
}

export async function onRequestPost({ request, env, params }) {
  const type = String(params.type || '');
  if (!ALLOWED_TYPES.has(type)) return json({ error: '지원하지 않는 섹터입니다.' }, 400);

  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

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

  const origin = new URL(request.url).origin;
  const items = await readListOrSeed(kv, origin, type);

  const koreaDate = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const isoDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  const newItem = {
    ...body,
    id: body.id || Date.now(),
    date: body.date || (type === 'diaries' ? isoDate : koreaDate),
    isPrivate: body.isPrivate === true,
  };

  const updated = [newItem, ...items];
  await kv.put(getListKey(type), JSON.stringify(updated));
  return json({ ok: true, item: newItem, items: updated });
}

export async function onRequestPut({ request, env, params }) {
  const type = String(params.type || '');
  if (!ALLOWED_TYPES.has(type)) return json({ error: '지원하지 않는 섹터입니다.' }, 400);

  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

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

  const targetId = Number(body.id);
  if (!targetId) return json({ error: '수정할 항목 ID가 없습니다.' }, 400);

  const origin = new URL(request.url).origin;
  const items = await readListOrSeed(kv, origin, type);
  const existing = items.find((v) => Number(v.id) === targetId);
  if (!existing) return json({ error: '수정할 항목을 찾을 수 없습니다.' }, 404);

  const nowStr = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const finalImages = Array.isArray(body.finalImages) ? body.finalImages : null;
  if (finalImages) {
    const prevImages =
      type === 'diaries'
        ? existing.images || (existing.image ? [existing.image] : [])
        : type === 'photos'
        ? existing.imageUrls || (existing.imageUrl ? [existing.imageUrl] : [])
        : existing.imageUrl
        ? [existing.imageUrl]
        : [];
    const removed = prevImages.filter((u) => !finalImages.includes(u));
    await cleanupMediaUrls(kv, removed);
  }

  // 일상: 동영상 유지·제거·교체. 기존 영상 주소가 바뀌거나 지워지면 저장소에서도 정리합니다.
  const nextVideo =
    type === 'photos' && body.video !== undefined
      ? typeof body.video === 'string'
        ? body.video.trim()
        : ''
      : undefined;
  if (nextVideo !== undefined) {
    const prevVideo = typeof existing.video === 'string' ? existing.video.trim() : '';
    if (prevVideo && prevVideo !== nextVideo) {
      await cleanupMediaUrls(kv, [prevVideo]);
    }
  }

  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : '관리자 수정';

  const updated = items.map((v) => {
    if (Number(v.id) !== targetId) return v;
    const history = Array.isArray(v.editHistory) ? [...v.editHistory] : [];
    history.push({ date: nowStr, note });

    const next = {
      ...v,
      title: body.title !== undefined ? body.title : v.title,
      content: body.content !== undefined ? body.content : v.content,
      author: body.author !== undefined ? body.author : v.author,
      location: body.location !== undefined ? body.location : v.location,
      editHistory: history,
    };

    // 🔒 나만 보기(비공개) 설정 — 불리언 값만 저장합니다.
    if (body.isPrivate !== undefined) {
      next.isPrivate = body.isPrivate === true;
    }

    // 일기는 작성 날짜(date)도 함께 고칠 수 있습니다. 빈 값이면 기존 날짜를 유지합니다.
    if (type === 'diaries' && typeof body.date === 'string' && body.date.trim()) {
      next.date = body.date.trim();
    }

    if (finalImages) {
      const primary = finalImages[0] || '';
      if (type === 'poems') {
        next.imageUrl = primary;
      } else if (type === 'photos') {
        next.imageUrl = primary;
        next.imageUrls = finalImages;
      } else if (type === 'diaries') {
        next.image = primary;
        next.images = finalImages;
      }
    }

    if (nextVideo !== undefined) {
      next.video = nextVideo;
    }
    return next;
  });

  await kv.put(getListKey(type), JSON.stringify(updated));
  return json({ ok: true, items: updated });
}

export async function onRequestDelete({ request, env, params }) {
  const type = String(params.type || '');
  if (!ALLOWED_TYPES.has(type)) return json({ error: '지원하지 않는 섹터입니다.' }, 400);

  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const url = new URL(request.url);
  let targetId = Number(url.searchParams.get('id') || 0);
  if (!targetId) {
    try {
      const body = await request.json();
      targetId = Number(body.id || 0);
    } catch {
      /* ignore */
    }
  }
  if (!targetId) return json({ error: '삭제할 항목 ID가 없습니다.' }, 400);

  const origin = url.origin;
  const items = await readListOrSeed(kv, origin, type);
  const target = items.find((v) => Number(v.id) === targetId);
  if (target) {
    const mediaToDelete = [
      ...(Array.isArray(target.images) ? target.images : []),
      ...(Array.isArray(target.imageUrls) ? target.imageUrls : []),
      target.image,
      target.imageUrl,
      target.video,
    ].filter(Boolean);
    await cleanupMediaUrls(kv, mediaToDelete);
  }

  const filtered = items.filter((v) => Number(v.id) !== targetId);
  await kv.put(getListKey(type), JSON.stringify(filtered));
  return json({ ok: true, items: filtered });
}
