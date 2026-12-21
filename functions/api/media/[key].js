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

function verifyPassword(input, env) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return false;
  const serverPw = String(env.ADMIN_PASSWORD || env.UPLOAD_PASSWORD || '').trim();
  if (serverPw && safeEqual(trimmed, serverPw)) return true;
  return false;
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
  headers.set('accept-ranges', 'bytes');

  if (download) {
    const ascii = originalName.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
    headers.set(
      'content-disposition',
      `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(originalName)}`
    );
  }

  // 동영상 탐색(seek)과 아이폰 재생을 위해 바이트 범위 요청(Range)을 지원합니다.
  const range = request.headers.get('range');
  if (range) {
    const total = value.byteLength;
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match && (match[1] || match[2])) {
      let start = 0;
      let end = total - 1;
      if (match[1] === '') {
        const suffix = Number(match[2]);
        if (Number.isFinite(suffix) && suffix > 0) start = Math.max(0, total - suffix);
      } else {
        start = Number(match[1]);
        if (match[2] !== '') end = Math.min(Number(match[2]), total - 1);
      }
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
        const chunk = value.slice(start, end + 1);
        headers.set('content-range', `bytes ${start}-${end}/${total}`);
        headers.set('content-length', String(chunk.byteLength));
        return new Response(chunk, { status: 206, headers });
      }
      headers.set('content-range', `bytes */${total}`);
      return new Response(null, { status: 416, headers });
    }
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
