// functions/api/chat-human.js
// POST /api/chat-human — 방문자 문의 메시지 저장
//   방문자 제출은 그대로 열어 두되, 발신자 위조와 스팸을 막습니다.
//   - 관리자 비밀번호(x-admin-password)가 맞을 때만 sender를 지정할 수 있고,
//     그 외에는 서버가 sender를 'visitor'로 고정합니다. (운영자 사칭 방지)
//   - 메시지 길이 제한 + IP당 분당 제출 횟수 제한을 둡니다.

const MAX_MESSAGE_LEN = 2000;
const RATE_LIMIT_PER_MINUTE = 5;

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

function isAdmin(request, env) {
  const input = String(request.headers.get('x-admin-password') || '').trim();
  const serverPw = String(env.ADMIN_PASSWORD || env.UPLOAD_PASSWORD || '').trim();
  return Boolean(input && serverPw && safeEqual(input, serverPw));
}

export async function onRequestPost({ request, env }) {
  if (!env.CHAT_KV) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: '요청 형식이 올바르지 않습니다.' }, 400);
  }

  const message = String(data?.message || data?.text || '').trim();
  if (!message) return json({ error: 'Message is required' }, 400);
  if (message.length > MAX_MESSAGE_LEN) {
    return json({ error: `메시지는 ${MAX_MESSAGE_LEN}자 이내로 보내주세요.` }, 400);
  }

  const admin = isAdmin(request, env);
  // 발신자는 서버가 정합니다. 방문자는 어떤 값을 보내도 'visitor'가 됩니다.
  const sender = admin
    ? String(data?.sender || 'admin').trim().slice(0, 32) || 'admin'
    : 'visitor';

  // 스팸 방지: 방문자는 IP당 분당 RATE_LIMIT_PER_MINUTE회까지만 제출할 수 있습니다.
  if (!admin) {
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    const minute = Math.floor(Date.now() / 60000);
    const rateKey = `rl_${ip}_${minute}`;
    const count = Number((await env.CHAT_KV.get(rateKey)) || 0);
    if (count >= RATE_LIMIT_PER_MINUTE) {
      return json({ error: '잠시 후 다시 보내주세요.' }, 429);
    }
    await env.CHAT_KV.put(rateKey, String(count + 1), { expirationTtl: 120 });
  }

  const timestamp = Date.now();
  // 같은 밀리초에 겹쳐도 서로 덮어쓰지 않게 무작위 꼬리를 붙입니다.
  const key = `msg_${timestamp}_${Math.random().toString(36).slice(2, 8)}`;
  const value = JSON.stringify({ text: message, message, sender, timestamp });
  await env.CHAT_KV.put(key, value);

  return json({ success: true, key });
}
