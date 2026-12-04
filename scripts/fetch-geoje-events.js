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
//
// 두 소스 모두 실패해도 스크립트는 종료되지 않고, 기존 데이터에서
// '이미 끝난 행사'만 제거해 저장합니다. (종료일이 오늘 이전이면 화면·블로그에서 제외)

const fs = require('fs').promises;
const path = require('path');

const DATA_FILE_PATH = path.join(__dirname, '../public/data/chamnongkkun-info.json');
const TOUR_API_BASE = 'https://apis.data.go.kr/B551011/KorService2';
const GEOJE_ARTS_URL = 'https://www.geojeart.or.kr/program/program_1.asp';
const GEOJE_ARTS_LOOKAHEAD_DAYS = 120;
const FETCH_TIMEOUT_MS = 20000;
const MAX_EVENTS = 24;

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
    const image = imgMatch ? (imgMatch[1].startsWith('http') ? imgMatch[1] : `https://www.geojeart.or.kr${imgMatch[1]}`) : '';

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

// ---------- 병합·저장 ----------
function sortKey(event) {
  const start = toDash(event.startDate);
  if (!start) return '9999-12-31';
  return start;
}

async function main() {
  const today = kstToday();
  console.log(`기준일(한국): ${today}`);

  const db = JSON.parse(await fs.readFile(DATA_FILE_PATH, 'utf-8'));
  const existing = Array.isArray(db.events) ? db.events : [];
  const alive = existing.filter((e) => !isExpired(e.endDate, today));
  const removed = existing.length - alive.length;

  const merged = new Map();
  for (const e of alive) {
    if (!e || !e.name) continue;
    // 기존에 쌓인 요약문의 같은 날짜 중복 표기도 함께 정리합니다.
    const summary = String(e.summary || '').replace(/(\d{4}-\d{2}-\d{2})~\1/g, '$1');
    merged.set(normalizeName(e.name), { ...e, summary });
  }

  const sources = [
    ['관광공사 축제', fetchTourFestivals],
    ['거제문화예술재단', fetchGeojeArtsPerformances],
  ];

  let added = 0;
  for (const [label, fn] of sources) {
    try {
      const items = await fn(today);
      for (const item of items) {
        const key = normalizeName(item.name);
        if (!key || merged.has(key)) continue;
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

  await fs.writeFile(DATA_FILE_PATH, JSON.stringify(db, null, 2), 'utf-8');
  console.log(
    `행사 데이터 갱신 완료: 기존 유효 ${alive.length}건, 종료분 제거 ${removed}건, 신규 ${added}건 → 최종 ${events.length}건`
  );
  for (const e of events.slice(0, 6)) {
    console.log(` - ${periodLabel(e.startDate, e.endDate)} ${e.name} [${e.source || '기존'}]`);
  }
}

main().catch((error) => {
  console.error('거제 행사 수집 중 치명적 오류:', error);
  process.exit(1);
});
