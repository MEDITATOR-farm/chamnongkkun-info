const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const POSTS_DIR = path.join(process.cwd(), 'src', 'content', 'posts');
const DATA_DIR = path.join(process.cwd(), 'public', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'search-index.json');

// 마크다운 기호 제거 함수
function stripMarkdown(content) {
  if (!content) return '';
  return String(content)
    .replace(/[#*`~_]/g, '') // 기본 기호 제거
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // 링크 텍스트만 추출
    .replace(/!\[(.*?)\]\(.*?\)/g, '') // 이미지는 제거
    .replace(/\n+/g, ' ') // 줄바꿈을 공백으로
    .trim();
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return null;
  }
}

async function buildIndex() {
  const index = [];

  // 1. 지역 행사·혜택 데이터 (chamnongkkun-info.json)
  const localInfo = readJsonSafe(path.join(DATA_DIR, 'chamnongkkun-info.json'));
  if (localInfo) {
    Object.keys(localInfo).forEach(key => {
      if (Array.isArray(localInfo[key])) {
        localInfo[key].forEach(item => {
          index.push({
            type: 'data',
            category: key,
            title: item.name || item.title || '',
            summary: item.summary || '',
            content: stripMarkdown(item.detailContent || ''),
            link: key === 'events' && item.id ? `/events/${item.id}` : (item.link || '#')
          });
        });
      }
    });
  }

  // 2. 마크다운 블로그 포스트 (/blog/[slug])
  if (fs.existsSync(POSTS_DIR)) {
    const files = fs.readdirSync(POSTS_DIR).filter(file => file.endsWith('.md'));

    files.forEach(file => {
      const filePath = path.join(POSTS_DIR, file);
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const { data, content } = matter(fileContent);

      const plainText = stripMarkdown(content).substring(0, 500);
      const slug = file.replace('.md', '');

      index.push({
        type: 'post',
        title: data.title || '',
        summary: data.summary || '',
        content: plainText,
        date: data.date || '',
        slug,
        link: `/blog/${slug}`
      });
    });
  }

  // 3. 농부일기 (diaries.json)
  const diaries = readJsonSafe(path.join(DATA_DIR, 'diaries.json'));
  if (Array.isArray(diaries)) {
    // 🔒 나만 보기(비공개) 일기는 검색 색인에 넣지 않습니다.
    diaries.filter(item => item && item.isPrivate !== true).forEach(item => {
      index.push({
        type: 'diary',
        category: '농부일기',
        title: item.title || '',
        summary: stripMarkdown(item.content || '').substring(0, 150),
        content: stripMarkdown(item.content || '').substring(0, 500),
        date: item.date || '',
        link: `/diaries/${item.id}`
      });
    });
  }

  // 4. 거제 맛집 (restaurant-ranking.json)
  const restaurants = readJsonSafe(path.join(DATA_DIR, 'restaurant-ranking.json'));
  if (restaurants && Array.isArray(restaurants.ranking)) {
    restaurants.ranking.forEach(item => {
      index.push({
        type: 'restaurant',
        category: '맛집',
        title: item.name || '',
        summary: `${item.menu || ''} - ${item.summary || ''}`.trim(),
        content: (item.tags || []).join(' '),
        link: item.link || '/#map'
      });
    });
  }

  // 5. 숨은 명소 (hidden-spots.json)
  const spots = readJsonSafe(path.join(DATA_DIR, 'hidden-spots.json'));
  if (spots && Array.isArray(spots.spots)) {
    spots.spots.forEach(item => {
      index.push({
        type: 'spot',
        category: '숨은명소',
        title: item.name || '',
        summary: item.summary || '',
        content: item.category || '',
        link: item.link || '/#map'
      });
    });
  }

  // 6. 공공기관 최신 공고 (public-notices.json)
  const publicNotices = readJsonSafe(path.join(DATA_DIR, 'public-notices.json'));
  if (publicNotices && Array.isArray(publicNotices.notices)) {
    publicNotices.notices.forEach(item => {
      index.push({
        type: 'notice',
        category: item.category || '생활정보',
        title: item.title || '',
        summary: item.summary || '',
        content: `${item.source || ''} ${item.target || ''} ${item.summary || ''}`.trim(),
        date: item.date || '',
        link: '/tips#public-notices'
      });
    });
  }

  // 결과 저장
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(index, null, 2), 'utf-8');
  console.log(`Search index built: ${index.length} entries`);
}

buildIndex().catch(err => {
  console.error('Failed to build search index:', err);
  process.exit(1);
});
