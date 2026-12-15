// 공공기관 최신 공고·생활혜택 자동 수집기
// ------------------------------------------------------------
// 거제시청·경상남도·농림축산식품부·보건복지부·대한민국 정책브리핑(공식 채널 RSS)과
// 정부24 공공데이터 API에서 시민·농민에게 실질적으로 도움이 되는 공고와 혜택만 골라
// public/data/public-notices.json 에 최신순으로 자동 저장합니다.
//
// - 해외 IP(GitHub Actions 서버)에서도 안정적으로 접속되는 공식 네이버 블로그 RSS 사용
// - GEMINI_API_KEY가 있으면 새로 들어온 공고만 초보자 눈높이로 요약·분류
// - AI 키가 없거나 일시 오류 시에도 키워드 기반 요약으로 안전하게 저장
//
// 사용법: node scripts/fetch-public-notices.js [--dry-run]

const fs = require("fs");
const path = require("path");

const OUTPUT_PATH = path.join(__dirname, "../public/data/public-notices.json");
const FETCH_TIMEOUT_MS = 15000;
const LOOKBACK_DAYS = 45;
const MAX_NOTICES = 24;

// 24시간 해외 서버에서도 안정적으로 열리는 공공기관 공식 RSS 목록
const OFFICIAL_RSS_SOURCES = [
  {
    name: "거제시",
    defaultCategory: "거제·지역",
    url: "https://rss.blog.naver.com/geojecity.xml",
    priority: 1,
  },
  {
    name: "경상남도",
    defaultCategory: "거제·지역",
    url: "https://rss.blog.naver.com/gnfeel.xml",
    priority: 2,
  },
  {
    name: "농림축산식품부",
    defaultCategory: "농업·농촌",
    url: "https://rss.blog.naver.com/mifaffgov.xml",
    priority: 2,
  },
  {
    name: "보건복지부",
    defaultCategory: "복지·건강",
    url: "https://rss.blog.naver.com/mohw2016.xml",
    priority: 2,
  },
  {
    name: "대한민국 정책브리핑",
    defaultCategory: "생활·제도",
    url: "https://rss.blog.naver.com/hellopolicy.xml",
    priority: 3,
  },
];

// 생활정보·혜택·공고에 해당하는 핵심 키워드
const INCLUDE_KEYWORDS = [
  "지원금",
  "지원사업",
  "지원",
  "혜택",
  "신청",
  "접수",
  "모집",
  "공고",
  "수당",
  "연금",
  "급여",
  "직불",
  "농업",
  "농촌",
  "귀농",
  "청년",
  "어르신",
  "노인",
  "아동",
  "출산",
  "양육",
  "보육",
  "복지",
  "건강보험",
  "치매",
  "검진",
  "예방접종",
  "세금",
  "공제",
  "연말정산",
  "상품권",
  "소상공인",
  "일자리",
  "장학금",
  "주거",
  "월세",
  "전세",
  "대출",
  "바우처",
  "환급",
  "할인",
  "달라지는",
  "예산",
  "개편",
  "시행",
  "무료",
];

// 생활정보와 거리가 먼 단순 홍보/이벤트/단신 제외 키워드
const EXCLUDE_KEYWORDS = [
  "당첨자 발표",
  "이벤트 당첨",
  "퀴즈 이벤트",
  "댓글 이벤트",
  "카드뉴스 이벤트",
  "포토뉴스",
  "영상으로 보는",
  "브이로그",
  "VLOG",
  "주간 보도계획",
  "인사발령",
  "부고",
  "여행 코스",
  "맛집 추천",
  "포토존",
];

function kstNow() {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(now);
  const time = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  return { date, label: `${date} ${time} 자동 확인` };
}

function kstIsoOf(dateObj) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(dateObj);
}

function daysBetween(isoStart, isoEnd) {
  const a = new Date(`${isoStart}T00:00:00+09:00`).getTime();
  const b = new Date(`${isoEnd}T00:00:00+09:00`).getTime();
  return Math.round((b - a) / 86400000);
}

function decodeEntities(text) {
  return String(text || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim();
}

function cleanTitle(raw) {
  return decodeEntities(raw)
    .replace(/^\s*(?:알아볼거제|함께거제|소식올거제|축제올거제|정책브리핑|카드뉴스|보도자료)\s*[｜|:\-]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeKey(str) {
  return String(str || "")
    .replace(/\[[^\]]*\]|\([^)]*\)|『|』|「|」|〈|〉/g, "")
    .replace(/[^0-9A-Za-z가-힣]/g, "")
    .toLowerCase();
}

function parseRssItems(xml) {
  const items = [];
  const blocks = String(xml || "").match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const block of blocks) {
    const read = (tag) => {
      const m = block.match(
        new RegExp(`<${tag}>\\s*(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?\\s*</${tag}>`)
      );
      if (!m) return "";
      return decodeEntities(m[1].replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "").trim());
    };
    items.push({
      title: read("title"),
      link: read("link"),
      category: read("category"),
      pubDate: read("pubDate"),
      description: read("description"),
    });
  }
  return items;
}

function classifyCategory(title, desc, fallback) {
  const text = `${title} ${desc}`;
  if (/농업|농촌|농가|직불|귀농|귀촌|어업|수산|축산|농기계|농산물/.test(text)) {
    return "농업·농촌";
  }
  if (/복지|기초연금|생계급여|치매|건강보험|의료|어르신|노인|아동|출산|양육|보육|돌봄|장애인|긴급복지/.test(text)) {
    return "복지·건강";
  }
  if (/청년|일자리|취업|창업|장학금|월세|소상공인|최저임금|근로|적금/.test(text)) {
    return "청년·일자리";
  }
  if (/거제|경남/.test(text)) {
    return "거제·지역";
  }
  return fallback || "생활·제도";
}

function makeShortSummary(desc, fallbackTitle) {
  const plain = stripTags(desc)
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain || plain.length < 15) return `${fallbackTitle} 관련 공식 안내입니다.`;
  return plain.length > 120 ? `${plain.slice(0, 120).trim()}…` : plain;
}

function isLifeBenefitPost(item, sourceName) {
  const title = cleanTitle(item.title);
  if (!title || title.length < 6) return false;
  const desc = stripTags(item.description).slice(0, 400);
  const full = `${title} ${desc}`;

  if (EXCLUDE_KEYWORDS.some((kw) => full.includes(kw))) return false;

  // 거제시 공식 블로그의 경우 '알아볼거제' 등 생활 안내 카테고리는 우선 통과
  if (sourceName === "거제시" && /알아볼거제|함께거제|생활|복지|지원/.test(`${item.title} ${item.category}`)) {
    return true;
  }

  return INCLUDE_KEYWORDS.some((kw) => title.includes(kw) || desc.includes(kw));
}

async function fetchRssSource(source, today) {
  try {
    const res = await fetch(source.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; chamnongkkun-info/1.0)" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const rawItems = parseRssItems(xml);

    const collected = [];
    for (const item of rawItems) {
      if (!isLifeBenefitPost(item, source.name)) continue;

      const parsedDate = item.pubDate ? new Date(item.pubDate) : new Date();
      const pubIso = Number.isNaN(parsedDate.getTime()) ? today : kstIsoOf(parsedDate);
      const ageDays = daysBetween(pubIso, today);
      if (ageDays > LOOKBACK_DAYS || ageDays < -2) continue;

      const title = cleanTitle(item.title);
      const cleanLink = String(item.link || "").split("?")[0];
      const plainDesc = stripTags(item.description).slice(0, 500);

      collected.push({
        id: `${source.name}-${normalizeKey(title).slice(0, 24)}-${pubIso}`,
        source: source.name,
        category: classifyCategory(title, plainDesc, source.defaultCategory),
        title,
        summary: makeShortSummary(plainDesc, title),
        rawSnippet: plainDesc.slice(0, 320),
        date: pubIso,
        target: "",
        link: cleanLink || item.link,
      });

      if (collected.length >= 6) break;
    }

    console.log(`✅ [${source.name}] RSS ${rawItems.length}건 확인 → 생활정보 후보 ${collected.length}건`);
    return collected;
  } catch (err) {
    console.warn(`⚠️ [${source.name}] RSS 수집 건너뜀: ${err.message}`);
    return [];
  }
}

// 정부24 보조금24 API (키가 있을 때 거제/경남 최신 혜택 보강)
async function fetchGov24Benefits(today) {
  const apiKey = process.env.PUBLIC_DATA_API_KEY;
  if (!apiKey) return [];

  try {
    const url = `https://api.odcloud.kr/api/gov24/v3/serviceList?page=1&perPage=30&returnType=JSON&serviceKey=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json.data) ? json.data : [];

    const matched = rows.filter((r) => {
      const text = `${r.서비스명 || ""} ${r.서비스목적요약 || ""} ${r.지원대상 || ""} ${r.소관기관명 || ""}`;
      return /거제|경남|농업|농촌|어르신|청년|아동|복지/.test(text);
    });

    const items = matched.slice(0, 4).map((r) => {
      const title = String(r.서비스명 || "").trim();
      const summary = String(r.서비스목적요약 || r.지원내용 || "").replace(/\s+/g, " ").trim();
      const org = String(r.소관기관명 || "정부24").trim();
      const link = String(r.상세조회URL || "https://www.gov.kr/portal/rcvfvrSvc/main").trim();
      return {
        id: `gov24-${r.서비스ID || normalizeKey(title).slice(0, 20)}`,
        source: org || "정부24",
        category: classifyCategory(title, summary, "생활·제도"),
        title,
        summary: summary.length > 120 ? `${summary.slice(0, 120)}…` : summary || `${title} 지원 안내입니다.`,
        rawSnippet: `${summary} / 대상: ${r.지원대상 || ""} / 신청: ${r.신청기한 || "상시"}`,
        date: today,
        target: String(r.지원대상 || "").slice(0, 50),
        link,
      };
    });

    console.log(`✅ [정부24 API] ${rows.length}건 확인 → 생활정보 후보 ${items.length}건`);
    return items;
  } catch (err) {
    console.warn(`⚠️ [정부24 API] 수집 건너뜀: ${err.message}`);
    return [];
  }
}

// 새로 수집된 후보들을 Gemini로 한 번에 쉬운 한국어 요약·엄선
async function refineWithGemini(candidates) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || candidates.length === 0) return candidates;

  try {
    // 여러 기관이 골고루 포함되도록 라운드로빈 순서로 최대 30건까지 전달
    const bySource = new Map();
    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i].source;
      if (!bySource.has(s)) bySource.set(s, []);
      bySource.get(s).push(i);
    }
    const balancedIndices = [];
    let added = true;
    while (added && balancedIndices.length < 30) {
      added = false;
      for (const list of bySource.values()) {
        if (list.length > 0 && balancedIndices.length < 30) {
          balancedIndices.push(list.shift());
          added = true;
        }
      }
    }

    const compact = balancedIndices.map((idx) => {
      const c = candidates[idx];
      return {
        idx,
        source: c.source,
        date: c.date,
        title: c.title,
        snippet: c.rawSnippet || c.summary,
      };
    });

    const prompt = `아래는 대한민국 공공기관(거제시·경상남도·농림축산식품부·보건복지부·대한민국 정책브리핑·정부24)에서 최근 올라온 공고·소식 후보 목록이야.
일반 시민과 농민의 생활에 도움이 되는 공고·혜택·제도 안내를 **기관별로 골고루, 최대 15건까지** 폭넓게 선정해줘.
- 포함 대상: 지원금, 복지, 건강·의료, 치매·예방접종, 농업·농촌·귀농, 청년·일자리, 소상공인, 세금·공제, 교통·주거·생활안전, 달라지는 제도, 시민 모집·신청 안내
- 제외 대상: 단순 퀴즈/댓글 이벤트, 당첨자 발표, 포토뉴스, 여행·맛집 소개, 인사발령

반드시 아래 JSON 배열만 출력해. 마크다운 코드블록이나 설명 문구는 절대 넣지 마.
[
  {
    "idx": 원본인덱스숫자,
    "category": "거제·지역" | "복지·건강" | "농업·농촌" | "청년·일자리" | "생활·제도",
    "title": "초보자도 한눈에 알 수 있게 다듬은 제목 (45자 이내)",
    "summary": "핵심 혜택과 신청·확인 포인트를 쉬운 한국어로 1~2문장 요약 (95자 이내)",
    "target": "대상 (예: 거제시민, 만 65세 이상, 농업인, 전 국민 등 20자 이내)"
  }
]

후보 목록:
${JSON.stringify(compact, null, 2)}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    text = text.replace(/```json|```/g, "").trim();

    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.length === 0) return candidates;

    const validCategories = new Set(["거제·지역", "복지·건강", "농업·농촌", "청년·일자리", "생활·제도"]);
    const refined = [];
    for (const row of parsed) {
      const orig = candidates[row.idx];
      if (!orig) continue;
      refined.push({
        id: orig.id,
        source: orig.source,
        category: validCategories.has(row.category) ? row.category : orig.category,
        title: String(row.title || orig.title).trim(),
        summary: String(row.summary || orig.summary).trim(),
        date: orig.date,
        target: String(row.target || orig.target || "").trim(),
        link: orig.link,
      });
    }

    console.log(`✨ Gemini AI 엄선·요약 완료: 후보 ${candidates.length}건 → ${refined.length}건 선정`);
    return refined.length > 0 ? refined : candidates;
  } catch (err) {
    console.warn(`⚠️ Gemini 요약 건너뜀 (원본 요약 사용): ${err.message}`);
    return candidates;
  }
}

function loadExisting() {
  if (!fs.existsSync(OUTPUT_PATH)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(OUTPUT_PATH, "utf-8"));
    return Array.isArray(data.notices) ? data.notices : [];
  } catch {
    return [];
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const { date: today, label: updatedLabel } = kstNow();
  console.log(`📢 공공기관 공고 수집 시작 (${today}${dryRun ? " · 미리보기" : ""})`);

  const existing = loadExisting();
  const existingLinks = new Set(existing.map((n) => n.link).filter(Boolean));
  const existingKeys = new Set(existing.map((n) => normalizeKey(n.title)).filter(Boolean));

  // 모든 공공기관 소스를 병렬로 수집
  const rssResults = await Promise.all(OFFICIAL_RSS_SOURCES.map((src) => fetchRssSource(src, today)));
  const gov24Items = await fetchGov24Benefits(today);
  const allFetched = [...rssResults.flat(), ...gov24Items];

  // 네트워크 일시 장애 등으로 아무것도 못 불러온 경우 기존 데이터를 안전하게 보호
  if (allFetched.length === 0) {
    console.log("ℹ️ 이번 실행에서 수집된 공고가 없어 기존 데이터를 그대로 유지합니다.");
    return;
  }

  // 기존에 없는 신규 공고만 추출 (링크·제목 중복 제거)
  const freshCandidates = [];
  const seenNew = new Set();
  for (const item of allFetched) {
    const titleKey = normalizeKey(item.title);
    if (!item.title || !item.link) continue;
    if (existingLinks.has(item.link) || existingKeys.has(titleKey)) continue;
    if (seenNew.has(item.link) || seenNew.has(titleKey)) continue;
    seenNew.add(item.link);
    seenNew.add(titleKey);
    freshCandidates.push(item);
  }

  console.log(`🔎 전체 수집 ${allFetched.length}건 중 신규 후보 ${freshCandidates.length}건`);

  // 신규 공고만 AI로 깔끔하게 다듬기 (기존 공고는 재호출하지 않아 빠르고 비용 절약)
  const refinedNew = await refineWithGemini(freshCandidates);
  const cleanNew = refinedNew.map(({ rawSnippet, ...rest }) => rest);

  // 기존 데이터와 합친 뒤 최근 60일 이내 공고만 최신순으로 최대 MAX_NOTICES건 유지
  const mergedMap = new Map();
  for (const item of [...cleanNew, ...existing]) {
    if (!item || !item.title || !item.link) continue;
    const age = item.date ? daysBetween(item.date, today) : 0;
    if (age > 60) continue;
    const key = normalizeKey(item.title);
    if (!mergedMap.has(key)) {
      mergedMap.set(key, item);
    }
  }

  const finalNotices = Array.from(mergedMap.values())
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .slice(0, MAX_NOTICES);

  // 변경된 공고가 없고 기존 파일도 있으면 updatedAt만 불필요하게 커밋하지 않도록 체크
  const hasRealChange =
    !fs.existsSync(OUTPUT_PATH) ||
    cleanNew.length > 0 ||
    finalNotices.length !== existing.length;

  const output = {
    updatedAt: updatedLabel,
    checkedAt: today,
    sources: OFFICIAL_RSS_SOURCES.map((s) => s.name),
    notices: finalNotices,
  };

  if (dryRun) {
    console.log(`🧪 [미리보기] 최종 공고 ${finalNotices.length}건 (신규 ${cleanNew.length}건)`);
    for (const n of finalNotices.slice(0, 8)) {
      console.log(` - [${n.source}/${n.category}] ${n.date} ${n.title}`);
    }
    return;
  }

  if (!hasRealChange) {
    console.log(`ℹ️ 새로 추가되거나 변경된 공공기관 공고가 없어 기존 파일(${existing.length}건)을 유지합니다.`);
    return;
  }

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2), "utf-8");
  console.log(`🎉 public/data/public-notices.json 업데이트 완료! (총 ${finalNotices.length}건, 신규 ${cleanNew.length}건)`);
}

main().catch((err) => {
  console.error("공공기관 공고 수집 중 오류:", err.message);
  process.exit(1);
});
