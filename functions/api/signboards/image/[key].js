// functions/api/signboards/image/[key].js
// GET /api/signboards/image/:key  → KV에 저장된 현판 사진 불러오기

const IMG_PREFIX = 'signboard_img/';
const getKV = (env) => env.APP_KV || env.CHAT_KV;

export async function onRequestGet({ env, params }) {
  const kv = getKV(env);
  if (!kv) {
    return new Response('KV not bound', { status: 500 });
  }

  const rawKey = Array.isArray(params.key) ? params.key.join('/') : String(params.key || '');
  if (!rawKey || rawKey.includes('/') || rawKey.includes('\\') || rawKey.includes('..')) {
    return new Response('Invalid image key', { status: 400 });
  }

  const { value, metadata } = await kv.getWithMetadata(IMG_PREFIX + rawKey, 'arrayBuffer');
  if (!value) {
    return new Response('Image not found', { status: 404 });
  }

  const contentType = (metadata && metadata.contentType) || 'image/jpeg';

  return new Response(value, {
    status: 200,
    headers: {
      'content-type': contentType,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}
