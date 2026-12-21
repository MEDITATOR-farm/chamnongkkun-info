// functions/api/diaries/share/[id].js
// GET /api/diaries/share/:id
// 카카오톡으로 농부 일기를 공유할 때 그 일기의 제목·본문 요약·대표 사진이 미리보기 카드로 뜨도록 HTML을 내려주고,
// 사람이 링크를 누르면 그 일기로 이동시켜 줍니다.
//   - 저장소(KV)에만 있는 새 일기 → /diaries/view?id=:id
//   - 이미 정적 페이지가 만들어진 일기 → /diaries/:id
// (현판 /api/signboards/share/:id, 시 /api/poems/share/:id 와 같은 방식입니다)

const LIST_KEY = 'content:diaries:list';
const getKV = (env) => env.APP_KV || env.CHAT_KV;

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toAbsolute(origin, url) {
  const raw = String(url || '').trim();
  if (!raw || raw.startsWith('data:')) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${origin}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

/** 사진 주소 → public/images/og1200 의 사본 이름 (src/lib/webImage.ts 와 같은 규칙) */
function imageBase(url) {
  const clean = String(url || '').split('?')[0].split('#')[0];
  const atCopy = clean.indexOf('/images/w1200/');
  if (atCopy >= 0) {
    const name = clean.slice(atCopy + '/images/w1200/'.length);
    return name ? name.replace(/\.[^./]+$/, '').replace(/[^A-Za-z0-9._-]/g, '_') : '';
  }
  const atUpload = clean.indexOf('/uploads/');
  const atMedia = clean.indexOf('/api/media/');
  if (atUpload < 0 && atMedia < 0) return '';
  const at = atUpload < 0 ? atMedia : atMedia < 0 ? atUpload : Math.min(atUpload, atMedia);
  const mark = at === atMedia ? '/api/media/' : '/uploads/';
  const rel = clean.slice(at + mark.length);
  if (!rel) return '';
  return rel.replace(/\.[^./]+$/, '').replace(/[^A-Za-z0-9._-]/g, '_');
}

async function readJson(origin, path) {
  try {
    const res = await fetch(`${origin}${path}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function readDiaries(env, origin) {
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
  const seed = await readJson(origin, '/data/diaries.json');
  return Array.isArray(seed) ? seed : [];
}

/** 카카오톡·페이스북 미리보기용 주소. WebP는 그리지 못하므로 JPEG 사본을 우선합니다. */
function previewImage(origin, photo, ogBases) {
  const absolute = toAbsolute(origin, photo);
  if (!absolute) return { url: `${origin}/og/og-farm.png`, type: 'image/png' };
  const base = imageBase(photo);
  if (base && Array.isArray(ogBases) && ogBases.includes(base)) {
    return { url: `${origin}/images/og1200/${base}.jpg`, type: 'image/jpeg' };
  }
  if (!/\.webp(\?|$)/i.test(absolute)) {
    return { url: absolute, type: /\.png(\?|$)/i.test(absolute) ? 'image/png' : 'image/jpeg' };
  }
  return { url: `${origin}/og/og-farm.png`, type: 'image/png' };
}

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export async function onRequestGet({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const targetId = String(params.id || '').trim();

  let title = '농부 일기 | 참농꾼';
  let description = '거제도 참농꾼이 흙과 땀으로 적어 내려간 농부 일기입니다.';
  let image = { url: `${origin}/og/og-farm.png`, type: 'image/png' };
  let publishedTime = '';

  try {
    if (targetId) {
      const [list, seed, ogBases] = await Promise.all([
        readDiaries(env, origin),
        readJson(origin, '/data/diaries.json'),
        readJson(origin, '/data/og-images.json'),
      ]);

      const diary = Array.isArray(list)
        ? list.find((d) => String(d.id) === targetId)
        : null;
      const seedDiary = Array.isArray(seed)
        ? seed.find((d) => String(d.id) === targetId)
        : null;
      const isStatic = !!seedDiary;

      // 🔒 나만 보기(비공개) 일기는 미리보기 카드에도 제목·본문·사진을 내보내지 않고 404로 답합니다.
      if ((diary && diary.isPrivate === true) || (seedDiary && seedDiary.isPrivate === true)) {
        return html({
          request,
          title: '비공개 일기 | 참농꾼',
          description: '비공개로 설정된 일기입니다.',
          image: { url: `${origin}/og/og-farm.png`, type: 'image/png' },
          publishedTime: '',
          redirectPath: '/diaries',
          origin,
          status: 404,
        });
      }

      if (diary) {        const diaryTitle = cleanText(diary.title) || '농부 일기';
        title = `${diaryTitle} | 참농꾼의 농부 일기`;

        const body = cleanText(diary.content);
        const descParts = [];
        if (body) descParts.push(body.length > 120 ? `${body.slice(0, 120)}…` : body);
        if (diary.date) descParts.push(diary.date);
        description = descParts.join(' · ').slice(0, 170) || description;

        const photos = Array.isArray(diary.images) && diary.images.length
          ? diary.images
          : diary.image
            ? [diary.image]
            : [];
        image = previewImage(origin, photos[0], ogBases);
        if (diary.date) publishedTime = String(diary.date);

        // 있는 일기만 그 일기로 보냅니다. 없는 번호는 일기 목록으로.
        const redirectPath = isStatic
          ? `/diaries/${encodeURIComponent(targetId)}`
          : `/diaries/view?id=${encodeURIComponent(targetId)}`;

        return html({ request, title, description, image, publishedTime, redirectPath, origin });
      }
    }
  } catch {
    /* 기본 메타데이터 사용 */
  }

  return html({
    request,
    title,
    description,
    image,
    publishedTime,
    redirectPath: '/diaries',
    origin,
  });
}

function html({ request, title, description, image, publishedTime, redirectPath, origin, status = 200 }) {
  const redirectUrl = `${origin}${redirectPath}`;
  const published = publishedTime
    ? `\n  <meta property="article:published_time" content="${escapeHtml(publishedTime)}" />`
    : '';

  return new Response(
    `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${escapeHtml(redirectUrl)}" />
  <meta property="og:type" content="article" />${published}
  <meta property="og:site_name" content="참농꾼" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(image.url)}" />
  <meta property="og:image:type" content="${escapeHtml(image.type)}" />
  <meta property="og:url" content="${escapeHtml(request.url)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image.url)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(redirectPath)}" />
</head>
<body style="font-family:sans-serif;text-align:center;padding:48px 20px;color:#444;">
  <p>농부 일기로 이동 중입니다...</p>
  <p><a href="${escapeHtml(redirectUrl)}" style="color:#0d3528;font-weight:bold;">바로 이동하기</a></p>
  <script>window.location.replace(${JSON.stringify(redirectPath)});</script>
</body>
</html>`,
    {
      status,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'no-cache',
        // 카카오 미리보기용 이동 셸은 검색 색인 대상이 아닙니다(쿼리 주소 변형까지 중복으로 잡히지 않도록).
        'x-robots-tag': 'noindex, follow',
      },
    }
  );
}
