// functions/api/signboards/index.js
// GET  /api/signboards  → 등록된 현판과 글씨 이야기 목록
// POST /api/signboards  → 새 현판 이야기 등록 (토큰 불필요, 관리자 비밀번호만 확인)

const LIST_KEY = 'signboards:list';
const IMG_PREFIX = 'signboard_img/';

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

// 하드코딩된 기본 비밀번호는 더 이상 통과시키지 않습니다.
// 서버 환경변수(ADMIN_PASSWORD, 없으면 기존 UPLOAD_PASSWORD)가 설정되어 있고 그 값과 일치할 때만 통과합니다.
function verifyPassword(input, env) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return false;
  const serverPw = String(env.ADMIN_PASSWORD || env.UPLOAD_PASSWORD || '').trim();
  return Boolean(serverPw) && safeEqual(trimmed, serverPw);
}

function decodeDataUrl(dataUrl) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  const contentType = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { contentType, bytes };
}

async function readList(kv) {
  const raw = await kv.get(LIST_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const signboards = await readList(kv);
  return json({ signboards });
}

export async function onRequestPost({ request, env }) {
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

  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  const meaning = String(body.meaning || '').trim();
  const location = String(body.location || '').trim();
  const author = String(body.author || '').trim();
  const category = String(body.category || '현판').trim() || '현판';
  const images = Array.isArray(body.images) ? body.images : [];

  if (!title) return json({ error: '현판 글씨(제목)를 입력해주세요.' }, 400);
  if (!content) return json({ error: '상세 설명을 입력해주세요.' }, 400);
  if (images.length === 0) return json({ error: '사진을 1장 이상 선택해주세요.' }, 400);

  const id = Date.now();
  const uploadedUrls = [];

  for (let i = 0; i < images.length; i++) {
    const decoded = decodeDataUrl(images[i]);
    if (!decoded) continue;
    const ext = decoded.contentType.includes('png')
      ? 'png'
      : decoded.contentType.includes('webp')
      ? 'webp'
      : 'jpg';
    const keyName = `${id}_${i}.${ext}`;
    await kv.put(IMG_PREFIX + keyName, decoded.bytes.buffer, {
      metadata: { contentType: decoded.contentType },
    });
    uploadedUrls.push(`/api/signboards/image/${keyName}`);
  }

  if (uploadedUrls.length === 0) {
    return json({ error: '이미지 처리에 실패했습니다. 다른 사진으로 시도해주세요.' }, 400);
  }

  const now = new Date();
  const koreaDate = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const newItem = {
    id,
    title,
    meaning,
    content,
    location,
    author,
    category,
    imageUrl: uploadedUrls[0],
    imageUrls: uploadedUrls,
    date: koreaDate,
  };

  const list = await readList(kv);
  const updated = [newItem, ...list];
  await kv.put(LIST_KEY, JSON.stringify(updated));

  return json({ ok: true, item: newItem, signboards: updated });
}
