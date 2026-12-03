// functions/api/admin/verify.js
// POST /api/admin/verify → 관리자 비밀번호 서버 검증
//   헤더 x-admin-password 또는 JSON body({ password })로 받은 값이
//   서버 환경변수 ADMIN_PASSWORD(없으면 UPLOAD_PASSWORD)와 같을 때만 200 { ok: true }.
//   하드코딩 기본 비밀번호는 없다.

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

async function readPassword(request) {
  const header = request.headers.get('x-admin-password');
  if (header) return String(header).trim();
  try {
    const body = await request.json();
    if (body && typeof body === 'object') {
      return String(body.password || body.pw || '').trim();
    }
  } catch {
    /* 본문이 없거나 JSON이 아니면 빈 값으로 처리 */
  }
  return '';
}

export async function onRequestPost({ request, env }) {
  const valid = String(env.ADMIN_PASSWORD || env.UPLOAD_PASSWORD || '').trim();
  if (!valid) {
    // 서버에 비밀번호가 설정되지 않은 상태에서는 어떤 값도 통과시키지 않는다.
    return json(
      { ok: false, error: '서버에 관리자 비밀번호(ADMIN_PASSWORD)가 설정되지 않았습니다.' },
      503
    );
  }

  const input = await readPassword(request);
  if (!input || !safeEqual(input, valid)) {
    return json({ ok: false, error: '비밀번호가 올바르지 않습니다.' }, 401);
  }

  return json({ ok: true });
}
