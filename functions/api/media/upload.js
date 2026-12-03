// functions/api/media/upload.js
// GET  /api/media/upload  → 직접 올린 일반 파일 목록
// POST /api/media/upload  → 사진·영상·일반 파일 업로드 (토큰 불필요, 관리자 비밀번호 확인)

const MEDIA_PREFIX = 'media/';
const MAX_SIZE = 24 * 1024 * 1024; // 24MB (Cloudflare KV 한도 25MB)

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

function sanitizeFileName(raw) {
  let name = String(raw || 'file').normalize('NFC');
  name = name.split(/[\\/]/).pop() || 'file';
  name = name.replace(/[\u0000-\u001f\u007f%?#"<>|:*]/g, '').trim();
  name = name.replace(/\s+/g, '_');
  if (name.length > 90) name = name.slice(-90);
  return name || 'file';
}

function decodeDataUrl(dataUrl) {
  const match = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  const contentType = match[1] || 'application/octet-stream';
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { contentType, bytes };
}

export async function onRequestGet({ env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const files = [];
  let cursor;
  do {
    const res = await kv.list({ prefix: MEDIA_PREFIX + 'file_', cursor });
    for (const k of res.keys) {
      const key = k.name.slice(MEDIA_PREFIX.length);
      if (!key) continue;
      files.push({
        key,
        name: (k.metadata && k.metadata.originalName) || key,
        size: (k.metadata && k.metadata.size) || 0,
        contentType: (k.metadata && k.metadata.contentType) || 'application/octet-stream',
        uploaded: (k.metadata && k.metadata.uploaded) || null,
        url: `/api/media/${encodeURIComponent(key)}`,
      });
    }
    cursor = res.list_complete ? undefined : res.cursor;
  } while (cursor);

  files.sort((a, b) => (b.uploaded || '').localeCompare(a.uploaded || ''));
  return json({ files });
}

export async function onRequestPost({ request, env }) {
  const kv = getKV(env);
  if (!kv) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  const pw = request.headers.get('x-admin-password') || '';
  if (!verifyPassword(pw, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }

  const reqType = (request.headers.get('content-type') || '').toLowerCase();
  let bodyBuffer = null;
  let contentType = 'application/octet-stream';
  let originalName = 'upload';
  let prefix = 'media';

  if (reqType.includes('multipart/form-data')) {
    let form;
    try {
      form = await request.formData();
    } catch {
      return json({ error: '파일 업로드 형식이 올바르지 않습니다.' }, 400);
    }

    const file = form.get('file');
    if (!file || typeof file === 'string') {
      return json({ error: '선택된 파일이 없습니다.' }, 400);
    }

    prefix = String(form.get('prefix') || 'file').replace(/[^a-zA-Z0-9_-]/g, '') || 'file';
    const customName = String(form.get('name') || '').trim();
    originalName = sanitizeFileName(customName || file.name || 'upload');
    contentType = file.type || 'application/octet-stream';
    bodyBuffer = await file.arrayBuffer();
  } else {
    let payload;
    try {
      payload = await request.json();
    } catch {
      return json({ error: '요청 형식이 올바르지 않습니다.' }, 400);
    }

    const decoded = decodeDataUrl(payload.dataUrl);
    if (!decoded) return json({ error: '이미지 데이터가 올바르지 않습니다.' }, 400);
    prefix = String(payload.prefix || 'img').replace(/[^a-zA-Z0-9_-]/g, '') || 'img';
    originalName = sanitizeFileName(payload.filename || 'image.jpg');
    contentType = decoded.contentType;
    bodyBuffer = decoded.bytes.buffer;
  }

  const size = bodyBuffer.byteLength;
  if (size === 0) return json({ error: '빈 파일은 업로드할 수 없습니다.' }, 400);
  if (size > MAX_SIZE) return json({ error: '파일 크기가 너무 큽니다. (최대 24MB)' }, 413);

  const key = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${originalName}`;

  await kv.put(MEDIA_PREFIX + key, bodyBuffer, {
    metadata: {
      contentType,
      originalName,
      size,
      uploaded: new Date().toISOString(),
    },
  });

  return json({
    ok: true,
    key,
    name: originalName,
    size,
    contentType,
    url: `/api/media/${encodeURIComponent(key)}`,
  });
}
