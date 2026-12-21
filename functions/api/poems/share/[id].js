// functions/api/poems/share/[id].js
// GET /api/poems/share/:id
// 카카오톡으로 시를 공유할 때 그 시의 그림·작가·날짜가 미리보기 카드에 뜨도록 HTML을 내려주고,
// 사람이 링크를 누르면 /poems#poem-:id 로 이동해 그 시를 바로 펼쳐 줍니다.
// (현판 공유 /api/signboards/share/:id 와 같은 방식입니다)

const LIST_KEY = 'content:poems:list';
const getKV = (env) => env.APP_KV || env.CHAT_KV;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// '2026. 12. 01.' → '12월 1일'. 그림 시는 제목이 없어 카드 제목이 모두 같아지므로 날짜로 구분합니다.
function shortDate(value) {
  const m = String(value || '').match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) return String(value || '').trim();
  return `${Number(m[2])}월 ${Number(m[3])}일`;
}

function toAbsolute(origin, url) {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

async function readPoems(env, origin) {
  const kv = getKV(env);
  if (kv) {
    try {
      const raw = await kv.get(LIST_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch {
      /* 아래 정적 JSON으로 대체 */
    }
  }
  try {
    const res = await fetch(`${origin}/data/poems.json`);
    if (res.ok) {
      const seed = await res.json();
      if (Array.isArray(seed)) return seed;
    }
  } catch {
    /* 기본 메타데이터 사용 */
  }
  return [];
}

export async function onRequestGet({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const targetId = String(params.id || '').trim();
  let redirectPath = targetId ? `/poems#poem-${encodeURIComponent(targetId)}` : '/poems';
  let redirectUrl = `${origin}${redirectPath}`;

  let title = '오늘의 시 | 참농꾼';
  let description = '참농꾼이 매일 아침 전하는 시 한 편을 그림과 함께 감상해 보세요.';
  let imageUrl = `${origin}/og/og-poem.png`;
  let status = 200;
  let isPrivatePoem = false;

  try {
    if (targetId) {
      const list = await readPoems(env, origin);
      const poem = Array.isArray(list) ? list.find((p) => String(p.id) === targetId) : null;

      if (poem && poem.isPrivate === true) {
        // 🔒 나만 보기(비공개) 시는 미리보기 카드에도 내용을 내보내지 않고 404로 답합니다.
        isPrivatePoem = true;
        status = 404;
      } else if (poem) {
        const author = String(poem.author || '거제의 시인').trim();
        const poemTitle = String(poem.title || '').trim();

        // 제목에 이미 작가 이름이 들어 있는 경우가 많아 작가를 제목에 또 붙이지 않습니다.
        const when = shortDate(poem.date);
        title = poemTitle
          ? `${poemTitle} · 오늘의 시 | 참농꾼`
          : `오늘의 시 · ${author}${when ? ` · ${when}` : ''} | 참농꾼`;

        const body = String(poem.content || '').replace(/\s+/g, ' ').trim();
        const descParts = [];
        if (body) descParts.push(body.slice(0, 90));
        descParts.push(author);
        if (poem.date) descParts.push(poem.date);
        if (!body) descParts.push('참농꾼이 전하는 시 한 편');
        description = descParts.join(' · ').slice(0, 160);

        // 시 그림(완성 이미지). 업로드 이미지는 /api/media/.. 로 JPEG로 내려갑니다.
        // 카카오가 읽기 어려운 WebP만 사이트 공통 시 카드로 대체합니다.
        const img = toAbsolute(origin, poem.imageUrl);
        if (img && !/\.webp(\?|$)/i.test(img)) imageUrl = img;
      }
    }
  } catch {
    // 기본 메타데이터 사용
  }

  if (isPrivatePoem) {
    title = '비공개 시 | 참농꾼';
    description = '비공개로 설정된 시입니다.';
    imageUrl = `${origin}/og/og-poem.png`;
    redirectPath = '/poems';
    redirectUrl = `${origin}${redirectPath}`;
  }

  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(redirectUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="참농꾼" />
  <meta property="og:locale" content="ko_KR" />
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
  <p>오늘의 시로 이동 중입니다...</p>
  <p><a href="${escapeHtml(redirectUrl)}" style="color:#0d3528;font-weight:bold;">바로 이동하기</a></p>
  <script>window.location.replace(${JSON.stringify(redirectPath)});</script>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-cache',
      // 카카오 미리보기용 이동 셸은 검색 색인 대상이 아닙니다(쿼리 주소 변형까지 중복으로 잡히지 않도록).
      'x-robots-tag': 'noindex, follow',
    },
  });
}
