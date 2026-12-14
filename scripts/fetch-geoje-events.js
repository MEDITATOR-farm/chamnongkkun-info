// 거제 지역 행사 수집기
// ------------------------------------------------------------
// 거제시청(www.geoje.go.kr)은 해외 IP(GitHub Actions 러너)에서 접속이 막혀(타임아웃)
// 4월 행사만 계속 남아 있었습니다. 그래서 해외에서도 응답하는 소스로 교체했습니다.
//
//  1) 한국관광공사 국문관광정보 서비스(KorService2) searchFestival2
//     - 공공데이터포털 인증키(PUBLIC_DATA_API_KEY) 사용, 경남(48)·거제시(310) 축제 조회
//     - areaCode/sigunguCode는 폐기되어 법정동 코드(lDongRegnCd/lDongSignguCd)를 사용
//  2) 거제시문화예술재단(www.geojeart.or.kr) 공연일정 스크래핑
//     - 키 없이 접속 가능하며 거제문화예술회관 공연·대관 일정을 제공
//  3) 거제시 공식 블로그(blog.naver.com/geojecity) RSS
//     - 축제·행사·공연 관련 글만 골라 날짜를 읽어 행사로 등록 (해외 IP에서도 응답)
//     - 기존 수동 등록 행사는 이름·별칭 기준으로 건너뛰고, '송년불꽃축제'처럼
//       손으로 정정한 일정(pinned)은 다른 날짜의 소식이 와도 덮어쓰지 않습니다.
//
// 세 소스 모두 실패해도 스크립트는 종료되지 않고, 기존 데이터에서
// '이미 끝난 행사'만 제거해 저장합니다. (종료일이 오늘 이전이면 화면·블로그에서 제외)
//
// 사용법: node scripts/fetch-geoje-events.js [--dry-run]
//   --dry-run 을 붙이면 수집 결과만 확인하고 데이터 파일은 쓰지 않습니다.

const fs = require('fs').promises;
const path = require('path');

const DATA_FILE_PATH = path.join(__dirname, '../public/data/chamnongkkun-info.json');
const TOUR_API_BASE = 'https://apis.data.go.kr/B551011/KorService2';
const GEOJE_ARTS_URL = 'https://www.geojeart.or.kr/program/program_1.asp';
const GEOJE_ARTS_LOOKAHEAD_DAYS = 120;
const GEOJE_BLOG_RSS_URL = 'https://rss.blog.naver.com/geojecity.xml';
const GEOJE_BLOG_LOOKBACK_DAYS = 60;
const FETCH_TIMEOUT_MS = 20000;
const MAX_EVENTS = 24;

// 거제시 공식 블로그에서 행사로 볼 글의 제목 키워드
const BLOG_EVENT_KEYWORDS = ['축제', '페스티벌', '페스타', '공연', '음악회', '점등', '개최', '문화행사'];
// 행사가 아닌 안내·모집 글을 걸러내는 키워드 (축제 카테고리 글에는 적용하지 않음)
const BLOG_EXCLUDE_KEYWORDS = ['모집', '접수', '설문', '의견조사', '공고', '입찰', '채용', '휴장', '통제', '분리배출', '계절관리제', '사기', '단속', '점검', '배포'];
// 자동 소스가 다른 날짜로 덮어쓰면 안 되는 행사 (손으로 정정한 일정)
const PINNED_NAME_KEYWORDS = ['송년불꽃축제'];

// ---------- 날짜 도우미 (한국 시간 기준) ----------
function kstToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00+09:00`);
  d.setDate(d.getDate() + days);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
}

function toDash(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}\.\d{2}\.\d{2}$/.test(s)) return s.replace(/\./g, '-');
  return '';
}

function toYmd(dateStr) {
  return dateStr.replace(/-/g, '');
}

// 종료일이 오늘보다 이전이면 이미 끝난 행사 (상시·빈 값은 유효로 본다)
function isExpired(endDate, today) {
  const e = toDash(endDate);
  if (!e) return false;
  return e < today;
}

// 기간 표기: 시작일과 종료일이 같으면 하루만 적는다. ("2026-12-05~2026-12-05" 방지)
function periodLabel(startDate, endDate) {
  const start = toDash(startDate);
  const end = toDash(endDate) || start;
  if (!start) return '';
  return start === end ? start : `${start}~${end}`;
}

function normalizeName(name) {
  return String(name || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\[[^\]]*\]|\([^)]*\)|『|』|「|」|〈|〉|《|》/g, '')
    .replace(/[\s\-_·,.!?'"“”‘’~:;|/\\]/g, '')
    .toLowerCase();
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '));
}

async function fetchWithTimeout(url) {
  return fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; chamnongkkun-info/1.0)' },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

// ---------- 공통: 이름·날짜 비교 도우미 ----------
function kstIsoOf(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(date);
}

function daysBetween(isoStart, isoEnd) {
  const a = new Date(`${isoStart}T00:00:00+09:00`).getTime();
  const b = new Date(`${isoEnd}T00:00:00+09:00`).getTime();
  return Math.round((b - a) / 86400000);
}

// 행사에 붙여 둔 별칭까지 포함한 이름 키 목록
function nameKeysOf(event) {
  const names = [event.name, ...(Array.isArray(event.aliases) ? event.aliases : [])];
  return names.map(normalizeName).filter((k) => k.length >= 4);
}

// 이름이 사실상 같은 행사인지 (완전 일치 또는 한쪽이 다른 쪽을 포함)
function findSameEventByName(item, entries) {
  const key = normalizeName(item.name);
  if (!key) return null;
  for (const event of entries) {
    for (const existingKey of nameKeysOf(event)) {
      if (existingKey === key) return event;
      if (existingKey.length >= 8 && key.length >= 8 && (key.includes(existingKey) || existingKey.includes(key))) {
        return event;
      }
    }
  }
  return null;
}

function nameTokens(name) {
  return String(name || '')
    .replace(/[^0-9A-Za-z가-힣]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

// 단어가 겹치는 정도 (같은 단어는 길이만큼, 앞부분이 겹쳐도 4자 이상이면 인정)
function tokenOverlapScore(a, b) {
  let score = 0;
  for (const ta of nameTokens(a)) {
    for (const tb of nameTokens(b)) {
      if (ta === tb) {
        score += ta.length;
        break;
      }
      const shared = Math.min(ta.length, tb.length);
      if (shared >= 4 && (ta.startsWith(tb) || tb.startsWith(ta))) {
        score += shared;
        break;
      }
    }
  }
  return score;
}

// 제목이 달라도 같은 행사를 가리키는 경우(예: 블로그 제목 vs 손으로 정리한 이름)를 걸러낸다.
function findLikelySameEvent(item, entries) {
  const byName = findSameEventByName(item, entries);
  if (byName) return byName;
  const itemStart = toDash(item.startDate);
  for (const event of entries) {
    const eventStart = toDash(event.startDate);
    if (!itemStart || !eventStart) continue;
    if (Math.abs(daysBetween(eventStart, itemStart)) > 7) continue;
    if (tokenOverlapScore(event.name, item.name) >= 10) return event;
  }
  return null;
}

// pinned 행사(손으로 정정한 일정)와 같은 이름/별칭을 언급하는 소식은 날짜가 달라도 건너뛴다.
function findPinnedConflict(item, entries) {
  const haystack = [item.name, item.rssTitle, item.rssDescription].filter(Boolean).join(' ');
  const haystackKey = normalizeName(haystack);
  const itemYear = toDash(item.startDate).slice(0, 4);
  for (const event of entries) {
    if (!event.pinned) continue;
    const eventYear = toDash(event.startDate).slice(0, 4);
    if (itemYear && eventYear && itemYear !== eventYear) continue;
    const keywords = [...PINNED_NAME_KEYWORDS, ...(Array.isArray(event.aliases) ? event.aliases : [])];
    if (keywords.some((k) => k && (haystack.includes(k) || haystackKey.includes(normalizeName(k))))) {
      return event;
    }
  }
  return null;
}

// ---------- 1) 한국관광공사 축제 API ----------
async function fetchTourFestivals(today) {
  const rawKey = process.env.PUBLIC_DATA_API_KEY || '';
  if (!rawKey) {
    console.log('ℹ️ PUBLIC_DATA_API_KEY 가 없어 관광공사 축제 API는 건너뜁니다.');
    return [];
  }
  // 이미 URL 인코딩된 키가 들어오는 경우가 있어 한 번 디코딩한 뒤 URLSearchParams로 인코딩
  const serviceKey = rawKey.includes('%') ? decodeURIComponent(rawKey) : rawKey;

  const eventStartDate = toYmd(addDays(today, -30)); // 진행 중인 축제도 포함되도록 과거부터 조회
  const params = new URLSearchParams({
    serviceKey,
    MobileOS: 'ETC',
    MobileApp: 'chamnongkkun',
    _type: 'json',
    numOfRows: '60',
    pageNo: '1',
    eventStartDate,
    lDongRegnCd: '48', // 경상남도
    lDongSignguCd: '310', // 거제시
  });

  const url = `${TOUR_API_BASE}/searchFestival2?${params.toString()}`;
  const res = await fetchWithTimeout(url);
  const text = await res.text();

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`관광공사 API 응답이 JSON이 아닙니다: ${text.slice(0, 200)}`);
  }

  if (json.OpenAPI_ServiceResponse) {
    const msg = json.OpenAPI_ServiceResponse?.cmmMsgHeader?.errMsg || '알 수 없는 오류';
    throw new Error(`관광공사 API 오류: ${msg} (PUBLIC_DATA_API_KEY의 활용신청 상태를 확인하세요)`);
  }

  let items = json?.response?.body?.items?.item ?? [];
  if (!Array.isArray(items)) items = [items].filter(Boolean);
  console.log(`관광공사 축제 API 응답 ${items.length}건 (경남·거제시 코드 조회)`);

  return items
    .filter((it) => {
      const haystack = `${it.title || ''} ${it.addr1 || ''} ${it.addr2 || ''}`;
      return haystack.includes('거제');
    })
    .map((it, idx) => {
      const startDate = toDash(it.eventstartdate);
      const endDate = toDash(it.eventenddate) || startDate;
      const place = decodeEntities([it.addr1, it.addr2].filter(Boolean).join(' ')) || '거제시';
      return {
        id: 1700000000000 + Number(it.contentid || 0) + idx,
        name: decodeEntities(it.title || '거제 축제'),
        category: '행사',
        startDate,
        endDate,
        location: place,
        target: '거제 시민·관광객',
        summary: `${periodLabel(startDate, endDate)} ${place}에서 열리는 축제입니다.`,
        link: it.contentid
          ? `https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid=${it.contentid}`
          : 'https://korean.visitkorea.or.kr/',
        source: '한국관광공사',
      };
    })
    .filter((e) => e.startDate && !isExpired(e.endDate, today));
}

// ---------- 2) 거제시문화예술재단 공연일정 ----------
function inferYearDate(md, startDate, endDate) {
  const [mm, dd] = String(md).split('-');
  const startYear = Number(startDate.slice(0, 4));
  for (const year of [startYear, startYear + 1]) {
    const candidate = `${year}-${mm}-${dd}`;
    if (candidate >= startDate && candidate <= endDate) return candidate;
  }
  return `${startYear}-${mm}-${dd}`;
}

async function fetchGeojeArtsPerformances(today) {
  const rangeStart = today;
  const rangeEnd = addDays(today, GEOJE_ARTS_LOOKAHEAD_DAYS);
  const url = `${GEOJE_ARTS_URL}?date_s=${rangeStart}&date_e=${rangeEnd}`;

  const res = await fetchWithTimeout(url);
  if (!res.ok) throw new Error(`거제시문화예술재단 응답 실패: ${res.status}`);
  const html = await res.text();

  const blocks = html.match(/<div class="post">[\s\S]*?<div class="btn_center_area">/g) || [];
  const seen = new Set();
  const events = [];

  for (const block of blocks) {
    const titleMatch = block.match(/<p class="tit">([\s\S]*?)<\/p>/);
    const periodMatch = block.match(/기간<\/span>\s*(\d{2}-\d{2})[^~]*~\s*(\d{2}-\d{2})/);
    if (!titleMatch || !periodMatch) continue;

    const name = stripTags(titleMatch[1]).replace(/^기획\s*/, '').replace(/^대관\s*/, '').trim();
    if (!name) continue;

    const placeMatch = block.match(/장소<\/span>\s*([^<]*)/);
    const feeMatch = block.match(/관람료<\/span>\s*([^<]*)/);
    const idMatch = block.match(/onview\('(\d+)'\)/);
    const imgMatch = block.match(/<img src="([^"]+)"/);

    const startDate = inferYearDate(periodMatch[1], rangeStart, rangeEnd);
    const endDate = inferYearDate(periodMatch[2], rangeStart, rangeEnd);
    if (isExpired(endDate, today)) continue;

    const key = `${normalizeName(name)}|${startDate}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const groupId = idMatch ? idMatch[1] : '';
    const place = placeMatch ? decodeEntities(placeMatch[1]) : '거제문화예술회관';
    const fee = feeMatch ? decodeEntities(feeMatch[1]) : '';
    const rawImg = imgMatch ? imgMatch[1] : '';
    // 원본 사이트의 '이미지 없음(img_no.gif)' 그림은 저장하지 않아 화면에서 깔끔한 기본 카드가 뜨게 합니다.
    const isPlaceholderImg = !rawImg || /img_no\.(gif|png|jpe?g|webp)/i.test(rawImg);
    const image = isPlaceholderImg
      ? ''
      : rawImg.startsWith('http')
      ? rawImg
      : `https://www.geojeart.or.kr${rawImg}`;

    events.push({
      id: 1600000000000 + Number(groupId || 0) + events.length,
      name,
      category: '행사',
      startDate,
      endDate,
      location: place || '거제문화예술회관',
      target: '거제 시민·관광객',
      summary: `${periodLabel(startDate, endDate)} ${place}${fee ? ` (관람료: ${fee})` : ''} 공연입니다.`,
      link: groupId ? `https://www.geojeart.or.kr/program/program_view.asp?group_id=${groupId}` : GEOJE_ARTS_URL,
      image: image || undefined,
      source: '거제시문화예술재단',
    });
  }

  console.log(`거제시문화예술재단 공연일정 ${events.length}건 수집 (${rangeStart}~${rangeEnd})`);
  return events;
}

// ---------- 3) 거제시 공식 블로그 RSS ----------
function parseRssItems(xml) {
  const items = [];
  const blocks = String(xml || '').match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of blocks) {
    const read = (tag) => {
      const m = block.match(new RegExp(`<${tag}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`));
      if (!m) return '';
      return decodeEntities(m[1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim());
    };
    items.push({
      title: read('title'),
      link: read('link'),
      category: read('category'),
      pubDate: read('pubDate'),
      description: read('description'),
    });
  }
  return items;
}

function kstDateFromParts(year, month, day) {
  if (!year || !month || !day) return '';
  const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return '';
  return kstIsoOf(d) === iso ? iso : '';
}

// 연도가 없는 '12.25.' 같은 표기는 글 쓴 날짜를 기준으로 연도를 정한다.
// 글이 올라온 날보다 45일 넘게 이전 날짜면 다음 해 행사로 본다(12월 글에 실린 1월 공연 등).
function inferYear(month, day, baseIso) {
  const baseYear = Number(String(baseIso).slice(0, 4));
  if (!baseYear) return '';
  let iso = kstDateFromParts(baseYear, month, day);
  if (!iso) return '';
  if (daysBetween(iso, baseIso) > 45) iso = kstDateFromParts(baseYear + 1, month, day);
  return iso;
}

function parseEventDates(text, baseIso) {
  const s = String(text || '');

  // 2026-12-25 / 2026. 12. 25. (연도가 함께 적힌 경우)
  let m = s.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) {
    const start = kstDateFromParts(Number(m[1]), Number(m[2]), Number(m[3]));
    if (start) return { startDate: start, endDate: start };
  }

  // 12.11.~12.12. / 11.27. ~ 11.29. / 12.11.~12.12
  m = s.match(/(\d{1,2})\s*[.]\s*(\d{1,2})\s*\.?\s*[~∼]\s*(?:(\d{1,2})\s*[.]\s*)?(\d{1,2})/);
  if (m) {
    const start = inferYear(Number(m[1]), Number(m[2]), baseIso);
    let end = inferYear(Number(m[3] || m[1]), Number(m[4]), baseIso);
    if (start && end && end < start) end = start;
    if (start) return { startDate: start, endDate: end || start };
  }

  // 12월 11일(금) ~ 12월 12일(토) / 12월 11일(금)부터 12일(토)까지
  m = s.match(/(\d{1,2})월\s*(\d{1,2})일[^0-9]{0,12}?(?:부터|까지|[~∼-])?\s*(?:(\d{1,2})월\s*)?(\d{1,2})일/);
  if (m) {
    const start = inferYear(Number(m[1]), Number(m[2]), baseIso);
    let end = inferYear(Number(m[3] || m[1]), Number(m[4]), baseIso);
    if (start && end && end < start) end = start;
    if (start) return { startDate: start, endDate: end || start };
  }

  // 12.25. / 12월 25일 하나만 적힌 경우
  m = s.match(/(\d{1,2})\s*[.]\s*(\d{1,2})\s*\./) || s.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if (m) {
    const start = inferYear(Number(m[1]), Number(m[2]), baseIso);
    if (start) return { startDate: start, endDate: start };
  }

  return null;
}

// 여러 날짜가 '&'로 이어 적힌 경우(12.6. & 12.13. & 12.20. & 12.27.)는 처음과 끝을 기간으로 본다.
function parseDateListRange(text, baseIso) {
  const found = [...String(text || '').matchAll(/(\d{1,2})\s*[.]\s*(\d{1,2})\s*\./g)];
  if (found.length < 2) return null;
  const first = inferYear(Number(found[0][1]), Number(found[0][2]), baseIso);
  const last = inferYear(Number(found[found.length - 1][1]), Number(found[found.length - 1][2]), baseIso);
  if (!first || !last) return null;
  const gap = daysBetween(first, last);
  if (gap < 0 || gap > 45) return null;
  return { startDate: first, endDate: last };
}

function cleanBlogName(title) {
  return decodeEntities(title)
    .replace(/^\s*(?:축제올거제|알아볼거제|여행올거제|함께거제)\s*[｜|]\s*/, '')
    .replace(/\s*[([\]]\s*✔️[^)\]]*[)\]]\s*$/, '')
    .replace(/\.{3,}$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBlogDates(title, description, baseIso) {
  const markBlock = String(title || '').match(/[(\[]\s*✔️([^)\]]*)[)\]]/);
  if (markBlock) {
    const range = parseEventDates(markBlock[1], baseIso);
    if (range) return range;
    const list = parseDateListRange(markBlock[1], baseIso);
    if (list) return list;
  }
  return parseEventDates(title, baseIso) || parseEventDates(String(description || '').slice(0, 300), baseIso);
}

function isBlogEventPost(item) {
  const title = String(item.title || '');
  const haystack = `${title} ${item.description || ''}`;
  if (!haystack.includes('거제')) return false;
  if (/축제/.test(item.category || '') || /축제올거제/.test(title)) return true;
  if (BLOG_EXCLUDE_KEYWORDS.some((k) => title.includes(k))) return false;
  return BLOG_EVENT_KEYWORDS.some((k) => title.includes(k));
}

function extractLocationFromDescription(description) {
  const plain = stripTags(description);
  const m = plain.match(/(?:장소|위치)\s*[:：]?\s*([^\n]{2,60})/);
  if (!m) return '거제시 일원';
  const place = m[1]
    .split(/⏰|운영\s*시간|일시|시간|문의|대상|요금|주소|\||\(/)[0]
    .split(/세부|추후|공개\s*예정|안내\s*사항/)[0]
    .replace(/\s*(?:행사|안내)\s*$/, '')
    .replace(/[.。,\s]+$/, '')
    .trim()
    .slice(0, 30)
    .trim();
  return place.length >= 2 ? place : '거제시 일원';
}

// 블로그 RSS의 썸네일(blogthumb)은 기본이 100px이라, 큰 이미지를 받도록 type=w2 로 바꿉니다.
function normalizeBlogImage(url) {
  const src = String(url || '');
  if (!src) return '';
  try {
    const u = new URL(src);
    if (u.hostname === 'blogthumb.pstatic.net') {
      u.search = '?type=w2';
      return u.toString();
    }
  } catch {
    return src;
  }
  return src;
}

function extractFirstImage(description) {
  const m = String(description || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (!m) return '';
  const src = normalizeBlogImage(decodeEntities(m[1]));
  return src.startsWith('http') ? src : '';
}

async function fetchGeojeBlogFestivals(today, knownEvents) {
  const res = await fetchWithTimeout(GEOJE_BLOG_RSS_URL);
  if (!res.ok) throw new Error(`거제시 블로그 RSS 응답 실패: ${res.status}`);
  const xml = await res.text();
  const items = parseRssItems(xml);
  console.log(`거제시 블로그 RSS ${items.length}건 확인`);

  const events = [];
  let matched = 0;
  for (const item of items) {
    if (!isBlogEventPost(item)) continue;
    matched += 1;

    const pubDate = new Date(item.pubDate || Date.now());
    const pubIso = Number.isNaN(pubDate.getTime()) ? today : kstIsoOf(pubDate);
    if (daysBetween(pubIso, today) > GEOJE_BLOG_LOOKBACK_DAYS) continue;

    const dates = extractBlogDates(item.title, item.description, pubIso);
    if (!dates) {
      console.log(`   · 날짜를 읽지 못해 건너뜀: ${cleanBlogName(item.title)}`);
      continue;
    }
    if (isExpired(dates.endDate, today)) continue;

    const name = cleanBlogName(item.title);
    if (name.length < 4) continue;

    const logNoMatch = String(item.link || '').match(/\/(\d{9,})/);
    const logNo = logNoMatch ? logNoMatch[1] : '';
    const location = extractLocationFromDescription(item.description);
    const plainDesc = stripTags(item.description).replace(/\s+/g, ' ').trim();
    const snippet = plainDesc.length > 140 ? `${plainDesc.slice(0, 140).trim()}…` : plainDesc;

    const event = {
      id: 1800000000000 + (Number(logNo || Date.now()) % 1000000000),
      name,
      category: '행사',
      startDate: dates.startDate,
      endDate: dates.endDate,
      location,
      target: '거제 시민·관광객',
      summary: `${periodLabel(dates.startDate, dates.endDate)} ${location}. ${snippet}`.trim(),
      link: logNo ? `https://blog.naver.com/geojecity/${logNo}` : item.link,
      source: '거제시 공식 블로그',
      rssTitle: item.title,
      rssDescription: plainDesc.slice(0, 300),
    };
    const image = extractFirstImage(item.description);
    if (image) event.image = image;
    events.push(event);
  }

  console.log(`거제시 블로그 행사 글 ${matched}건 중 등록 후보 ${events.length}건`);
  return events;
}

// ---------- 병합·저장 ----------
function sortKey(event) {
  const start = toDash(event.startDate);
  if (!start) return '9999-12-31';
  return start;
}

async function main() {
  const today = kstToday();
  const dryRun = process.argv.includes('--dry-run');
  console.log(`기준일(한국): ${today}${dryRun ? ' (미리보기: 데이터 파일을 쓰지 않습니다)' : ''}`);

  const db = JSON.parse(await fs.readFile(DATA_FILE_PATH, 'utf-8'));
  const existing = Array.isArray(db.events) ? db.events : [];
  const alive = existing.filter((e) => !isExpired(e.endDate, today));
  const removed = existing.length - alive.length;

  const merged = new Map();
  for (const e of alive) {
    if (!e || !e.name) continue;
    // 기존에 쌓인 요약문의 같은 날짜 중복 표기와 '이미지 없음(img_no.gif)' 주소도 함께 정리합니다.
    const summary = String(e.summary || '').replace(/(\d{4}-\d{2}-\d{2})~\1/g, '$1');
    const cleaned = { ...e, summary };
    if (cleaned.image && /img_no\.(gif|png|jpe?g|webp)/i.test(cleaned.image)) {
      delete cleaned.image;
    }
    merged.set(normalizeName(e.name), cleaned);
  }

  const sources = [
    ['관광공사 축제', fetchTourFestivals],
    ['거제문화예술재단', fetchGeojeArtsPerformances],
    ['거제시 블로그 RSS', fetchGeojeBlogFestivals],
  ];

  let added = 0;
  let skippedDuplicate = 0;
  let skippedPinned = 0;
  for (const [label, fn] of sources) {
    try {
      const items = await fn(today, Array.from(merged.values()));
      for (const item of items) {
        const key = normalizeName(item.name);
        if (!key || merged.has(key)) continue;

        // 손으로 정정한 일정(송년불꽃축제 12.25.)을 다른 날짜 소식이 밀어내지 못하게 한다.
        const pinned = findPinnedConflict(item, merged.values());
        if (pinned) {
          skippedPinned += 1;
          console.log(`⛔ 고정 일정 보호: "${item.name}" → 기존 "${pinned.name}" (${pinned.startDate}) 유지`);
          continue;
        }

        const duplicate = findLikelySameEvent(item, merged.values());
        if (duplicate) {
          skippedDuplicate += 1;
          console.log(`↩️ 이미 있는 행사라 건너뜀: "${item.name}" ≈ "${duplicate.name}" (${duplicate.startDate})`);
          continue;
        }

        merged.set(key, item);
        added += 1;
      }
    } catch (error) {
      console.error(`⚠️ ${label} 수집 실패(다른 소스로 계속):`, error.message);
    }
  }

  const events = Array.from(merged.values())
    .filter((e) => !isExpired(e.endDate, today))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)))
    .slice(0, MAX_EVENTS);

  // 중복 ID가 생기면 두 행사가 같은 상세 링크를 가리키므로, 고유 ID를 보장한다.
  const usedIds = new Set();
  let nextFallbackId = Math.max(
    1600000000000,
    ...events.map((e) => Number(e.id) || 0)
  );
  for (const e of events) {
    let idNum = Number(e.id);
    if (!idNum || usedIds.has(idNum)) {
      nextFallbackId += 1;
      idNum = nextFallbackId;
      e.id = idNum;
    }
    usedIds.add(idNum);
  }

  db.events = events;
  if (!Array.isArray(db.benefits)) db.benefits = [];
  if (!Array.isArray(db.blogPosts)) db.blogPosts = [];

  if (!dryRun) {
    await fs.writeFile(DATA_FILE_PATH, JSON.stringify(db, null, 2), 'utf-8');
  }
  console.log(
    `행사 데이터 ${dryRun ? '미리보기' : '갱신'} 완료: 기존 유효 ${alive.length}건, 종료분 제거 ${removed}건, 중복 건너뜀 ${skippedDuplicate}건, 고정 일정 보호 ${skippedPinned}건, 신규 ${added}건 → 최종 ${events.length}건`
  );
  for (const e of events.slice(0, 6)) {
    console.log(` - ${periodLabel(e.startDate, e.endDate)} ${e.name} [${e.source || '기존'}]`);
  }
}

main().catch((error) => {
  console.error('거제 행사 수집 중 치명적 오류:', error);
  process.exit(1);
});
