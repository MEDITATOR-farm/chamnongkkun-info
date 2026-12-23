// functions/api/chat-poll.js
// GET /api/chat-poll — 방문자 문의 메시지 조회 (관리자만)
//   기존에는 인증 없이 누구나 전체 메시지를 읽을 수 있었습니다.
//   다른 관리자 API와 같은 방식(x-admin-password 헤더 ↔ 서버 환경변수)으로 잠급니다.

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

export async function onRequestGet({ request, env }) {
  // 문의 내용은 운영자만 읽을 수 있습니다.
  if (!isAdmin(request, env)) {
    return json({ error: '관리자 비밀번호가 올바르지 않습니다.' }, 401);
  }
  if (!env.CHAT_KV) return json({ error: '저장소(KV)가 연결되지 않았습니다.' }, 500);

  try {
    const url = new URL(request.url);
    const filterSender = url.searchParams.get('sender');

    const list = await env.CHAT_KV.list({ prefix: 'msg_' });
    const messages = (
      await Promise.all(
        list.keys.map(async (key) => {
          const val = await env.CHAT_KV.get(key.name);
          try {
            return val ? JSON.parse(val) : null;
          } catch {
            return null;
          }
        })
      )
    ).filter(Boolean);

    let sortedMessages = messages.sort((a, b) => a.timestamp - b.timestamp);
    if (filterSender) {
      sortedMessages = sortedMessages.filter((m) => m.sender === filterSender);
    }

    return json({ messages: sortedMessages });
  } catch (error) {
    return json({ error: error.message }, 500);
  }
}
