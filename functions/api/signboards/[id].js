// functions/api/signboards/[id].js
// PUT    /api/signboards/:id  → 현판 이야기 수정 (관리자 비밀번호 확인)
// DELETE /api/signboards/:id  → 현판 이야기 삭제 (관리자 비밀번호 확인)

const LIST_KEY = 'signboards:list';
const IMG_PREFIX = 'signboard_img/';
const IMG_URL_PREFIX = '/api/signboards/image/';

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

async function deleteKvImages(kv, urls) {
  for (const url of urls || []) {
    if (typeof url === 'string' && url.startsWith(IMG_URL_PREFIX)) {
      const keyName = url.slice(IMG_URL_PREFIX.length);
      if (keyName && !keyName.includes('/') && !keyName.includes('..')) {
        await kv.delete(IMG_PREFIX + keyName);
      }
    }
  }
}

export async function onRequestPut({ request, env, params }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const targetId = Number(params.id);
  if (!targetId) return json({ error: '잘못된 항목 번호입니다.' }, 400);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: '요청 형식이 올바르지 않습니다.' }, 400);
  }

  const list = await readList(kv);
  const existingItem = list.find((item) => Number(item.id) === targetId);
  if (!existingItem) return json({ error: '수정할 항목을 찾을 수 없습니다.' }, 404);

  const keepImages = Array.isArray(body.existingImages) ? body.existingImages : [];
  const newImages = Array.isArray(body.newImages) ? body.newImages : [];

  // 기존에 있었지만 이번 수정에서 제거된 이미지 정리
  const prevImages = existingItem.imageUrls || (existingItem.imageUrl ? [existingItem.imageUrl] : []);
  const removedImages = prevImages.filter((url) => !keepImages.includes(url));
  await deleteKvImages(kv, removedImages);

  const finalImages = [...keepImages];
  const stamp = Date.now();
  for (let i = 0; i < newImages.length; i++) {
    const decoded = decodeDataUrl(newImages[i]);
    if (!decoded) continue;
    const ext = decoded.contentType.includes('png')
      ? 'png'
      : decoded.contentType.includes('webp')
      ? 'webp'
      : 'jpg';
    const keyName = `${targetId}_edit_${stamp}_${i}.${ext}`;
    await kv.put(IMG_PREFIX + keyName, decoded.bytes.buffer, {
      metadata: { contentType: decoded.contentType },
    });
    finalImages.push(`${IMG_URL_PREFIX}${keyName}`);
  }

  const nowStr = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const updatedList = list.map((item) => {
    if (Number(item.id) !== targetId) return item;
    const history = Array.isArray(item.editHistory) ? [...item.editHistory] : [];
    history.push({ date: nowStr, note: '관리자 수정' });
    return {
      ...item,
      title: String(body.title ?? item.title).trim(),
      meaning: String(body.meaning ?? item.meaning ?? '').trim(),
      content: String(body.content ?? item.content).trim(),
      location: String(body.location ?? item.location ?? '').trim(),
      author: String(body.author ?? item.author ?? '').trim(),
      category: String(body.category ?? item.category ?? '현판').trim() || '현판',
      imageUrl: finalImages[0] || '',
      imageUrls: finalImages,
      editHistory: history,
    };
  });

  await kv.put(LIST_KEY, JSON.stringify(updatedList));
  return json({ ok: true, signboards: updatedList });
}

export async function onRequestDelete({ request, env, params }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const targetId = Number(params.id);
  if (!targetId) return json({ error: '잘못된 항목 번호입니다.' }, 400);

  const list = await readList(kv);
  const target = list.find((item) => Number(item.id) === targetId);
  if (target) {
    const imgs = target.imageUrls || (target.imageUrl ? [target.imageUrl] : []);
    await deleteKvImages(kv, imgs);
  }

  const filtered = list.filter((item) => Number(item.id) !== targetId);
  await kv.put(LIST_KEY, JSON.stringify(filtered));
  return json({ ok: true, signboards: filtered });
}
