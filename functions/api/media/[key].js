// functions/api/media/[key].js
// GET    /api/media/:key             → KV에 저장된 사진·영상·파일 불러오기
// DELETE /api/media/:key             → 파일 삭제 (관리자 비밀번호 확인)

const MEDIA_PREFIX = 'media/';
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

function decodeKey(params) {
  let key = Array.isArray(params.key) ? params.key.join('/') : String(params.key || '');
  try {
    key = decodeURIComponent(key);
  } catch {
    /* already decoded */
  }
  if (!key || key.includes('/') || key.includes('\\') || key.includes('..')) return null;
  return key;
}

export async function onRequestGet({ request, env, params }) {
  const kv = getKV(env);
  if (!kv) return new Response('KV not bound', { status: 500 });

  const key = decodeKey(params);
  if (!key) return new Response('Invalid key', { status: 400 });

  const { value, metadata } = await kv.getWithMetadata(MEDIA_PREFIX + key, 'arrayBuffer');
  if (!value) return new Response('Not found', { status: 404 });

  const contentType = (metadata && metadata.contentType) || 'application/octet-stream';
  const originalName = (metadata && metadata.originalName) || key;
  const download = new URL(request.url).searchParams.get('download') === '1';

  const headers = new Headers();
  headers.set('content-type', contentType);
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');

  if (download) {
    const ascii = originalName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    headers.set(
      'content-disposition',
      `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(originalName)}`
    );
  }

  return new Response(value, { status: 200, headers });
}

export async function onRequestDelete({ request, env, params }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const key = decodeKey(params);
  if (!key) return json({ error: '잘못된 파일 키입니다.' }, 400);

  await kv.delete(MEDIA_PREFIX + key);
  return json({ ok: true });
}
