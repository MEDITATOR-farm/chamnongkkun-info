const fs = require('fs').promises;
const path = require('path');

// 종료일이 오늘(한국)보다 이전이면 이미 끝난 소식 — 등록하지 않는다.
function kstToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

function isExpired(endDate, today) {
  const raw = String(endDate || '').trim();
  if (!raw || raw === '상시') return false;
  let iso = '';
  if (/^\d{8}$/.test(raw)) iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) iso = raw;
  if (!iso) return false;
  return iso < today;
}

async function fetchRssEvents() {
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  const DATA_FILE_PATH = path.join(__dirname, '../public/data/chamnongkkun-info.json');
  const RSS_URL = 'http://www.geoje.go.kr/board/openApi/rss.geoje?boardId=BBS_0000008';

  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.');
    return;
  }

  try {
    console.log('거제시청 RSS 피드 가져오는 중...');
    // 거제시청은 해외 IP에서 응답이 없을 수 있으므로 짧게 끊고 넘어간다.
    const response = await fetch(RSS_URL, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
      throw new Error(`RSS 요청 실패: ${response.status}`);
    }
    const xmlText = await response.text();

    // RSS 피드에서 항목 추출 (단순 문자열 매칭으로 <item> 태그 추출)
    const items = xmlText.match(/<item>[\s\S]*?<\/item>/g) || [];
    console.log(`총 ${items.length}개의 항목을 찾았습니다. AI 분석을 시작합니다...`);

    if (items.length === 0) return;

    // 최근 10개 항목만 AI에게 전달하여 분석 (효율성)
    const recentItems = items.slice(0, 10).join('\n');

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    
    const prompt = `아래는 거제시청의 최신 공고 RSS 데이터야. 
이 중에서 '축제', '문화 행사', '시민 혜택', '지원금' 등 일반 시민들에게 매우 유익하고 흥미로운 소식만 **최대 1건** 찾아줘. 
행정적인 단순 공고(입찰, 결과 발표 등)는 무시해.

있다면 아래 JSON 형식으로 응답해줘. 만약 진짜로 중요한 소식이 하나도 없다면 null 이라고만 답해.

형식:
{
  "name": "행사/소식 이름",
  "startDate": "YYYY-MM-DD (본문에 없으면 오늘 날짜)",
  "endDate": "YYYY-MM-DD (본문에 없으면 시작일로부터 1개월 뒤)",
  "location": "장소 (없으면 거제시 일원)",
  "target": "대상 (예: 거제 시민, 관광객 등)",
  "summary": "핵심 내용 1~2문장 요약",
  "detailContent": "블로그 포스팅 형식의 아주 상세한 설명 (추천 이유 3가지, 팁 포함, 800자 내외)",
  "link": "관련 URL (<link> 태그의 주소)",
  "category": "행사"
}

RSS 데이터:
${recentItems}`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    if (!geminiResponse.ok) {
      throw new Error(`Gemini API 호출 실패: ${geminiResponse.status}`);
    }

    const geminiJson = await geminiResponse.json();
    let resultText = geminiJson.candidates[0].content.parts[0].text.trim();
    
    // Markdown 제거
    resultText = resultText.replace(/```json|```/g, '').trim();

    if (resultText === 'null' || !resultText.startsWith('{')) {
      console.log('AI가 선정한 새로운 주요 소식이 없습니다.');
      return;
    }

    const newEvent = JSON.parse(resultText);
    newEvent.category = newEvent.category || '행사';

    // 이미 끝난 행사/소식은 등록하지 않는다.
    if (isExpired(newEvent.endDate, kstToday())) {
      console.log(`이미 종료된 소식이라 등록하지 않습니다: ${newEvent.name} (${newEvent.endDate})`);
      return;
    }

    // 기존 데이터 로드
    const fileContent = await fs.readFile(DATA_FILE_PATH, 'utf-8');
    const db = JSON.parse(fileContent);

    // 손으로 정정한 일정(송년불꽃축제 12.25.)은 다른 소식이 밀어내지 못하게 한다.
    const pinned = db.events.find((e) => e.pinned);
    if (pinned) {
      const haystack = [newEvent.name, newEvent.summary, newEvent.detailContent].filter(Boolean).join(' ');
      const keywords = ['송년불꽃축제', ...(Array.isArray(pinned.aliases) ? pinned.aliases : [])];
      if (keywords.some((k) => k && haystack.includes(k))) {
        console.log(`손으로 정정한 일정(${pinned.startDate})이 있어 등록하지 않습니다: ${newEvent.name}`);
        return;
      }
    }

    // 중복 확인 (이름과 날짜 기준)
    const isDuplicate = db.events.some(e => e.name === newEvent.name);
    if (isDuplicate) {
      console.log(`이미 등록된 소식입니다: ${newEvent.name}`);
      return;
    }

    // ID 부여
    const currentMaxId = db.events.length > 0 ? Math.max(...db.events.map(i => i.id)) : 0;
    newEvent.id = Math.max(currentMaxId + 1, Date.now());

    // 데이터 추가
    db.events.unshift(newEvent);
    // 기존에 모아 둔 행사(손으로 등록한 8건 포함)를 지우지 않도록,
    // 종료된 것만 빼고 날짜순으로 정리해 최대 24건까지 남긴다.
    db.events = db.events
      .filter((e) => e && e.name && !isExpired(e.endDate, kstToday()))
      .sort((a, b) => String(a.startDate || '9999-12-31').localeCompare(String(b.startDate || '9999-12-31')))
      .slice(0, 24);

    await fs.writeFile(DATA_FILE_PATH, JSON.stringify(db, null, 2), 'utf-8');
    console.log(`🎉 새로운 소식을 자동으로 찾았습니다: ${newEvent.name}`);

  } catch (error) {
    console.error('RSS 수집 중 오류 발생:', error);
  }
}

fetchRssEvents();
