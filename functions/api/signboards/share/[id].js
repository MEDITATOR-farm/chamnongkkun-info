// functions/api/signboards/share/[id].js
// GET /api/signboards/share/:id
// 카카오톡 링크 공유 시 각 현판의 실제 사진·제목·설명이 미리보기 카드로 뜨도록 HTML을 내려주고,
// 사람이 링크를 누르면 /signboards#sb-:id 위치로 바로 이동시켜 줍니다.

const LIST_KEY = 'signboards:list';
const getKV = (env) => env.APP_KV || env.CHAT_KV;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function onRequestGet({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const targetId = String(params.id || '').trim();
  const redirectPath = targetId ? `/signboards#sb-${encodeURIComponent(targetId)}` : '/signboards';
  const redirectUrl = `${origin}${redirectPath}`;

  let title = '현판과 글씨 이야기 | 참농꾼';
  let description = '길 위에서 만난 옛 현판, 주련, 서예 글씨를 사진과 쉬운 설명으로 기록한 공간입니다.';
  let imageUrl = `${origin}/images/daebyeongdaedo_lined.png`;

  try {
    const kv = getKV(env);
    if (kv && targetId) {
      const raw = await kv.get(LIST_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const item = Array.isArray(list)
        ? list.find((v) => String(v.id) === targetId)
        : null;

      if (item) {
        const cat = item.category ? `[${item.category}] ` : '';
        title = `${cat}${item.title} | 참농꾼 현판이야기`;
        const descParts = [];
        if (item.meaning) descParts.push(`“${item.meaning}”`);
        if (item.location) descParts.push(`📍 ${item.location}`);
        if (item.content) descParts.push(item.content.replace(/\s+/g, ' ').slice(0, 100));
        description = descParts.join(' · ').slice(0, 160) || description;

        if (item.imageUrl) {
          imageUrl = item.imageUrl.startsWith('http')
            ? item.imageUrl
            : `${origin}${item.imageUrl}`;
        }
      }
    }
  } catch {
    // 기본 메타데이터 사용
  }

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="참농꾼" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(imageUrl)}" />
  <meta property="og:url" content="${escapeHtml(request.url)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectPath)}" />
</head>
<body style="font-family:sans-serif;text-align:center;padding:48px 20px;color:#444;">
  <p>현판과 글씨 이야기로 이동 중입니다...</p>
  <p><a href="${escapeHtml(redirectUrl)}" style="color:#0d3528;font-weight:bold;">바로 이동하기</a></p>
  <script>window.location.replace(${JSON.stringify(redirectPath)});</script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      // 카카오 미리보기용 이동 셸은 검색 색인 대상이 아닙니다(쿼리 주소 변형까지 중복으로 잡히지 않도록).
      'x-robots-tag': 'noindex, follow',
    },
  });
}
