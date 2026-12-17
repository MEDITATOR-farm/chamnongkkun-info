#!/usr/bin/env node
/**
 * 하루 한 절 · 소전체 천자문 평일(공휴일 제외) 이메일 자동 발송 스크립트
 *
 * - 매주 월~금요일 아침 실행 (토·일 및 대한민국 법정 공휴일·대체공휴일 자동 건너뜀)
 * - 1순위: 공공데이터포털 한국천문연구원 특일 정보 API(PUBLIC_DATA_API_KEY)로 실시간 공휴일 확인
 * - 2순위: API 장애/키 미설정 시 내장된 2026~2028년 대한민국 공휴일·대체공휴일 표로 백업 확인
 * - 모바일·카카오톡 최적화 갤러리 카드 JPG(1080×1440px, 직인 瞑想家印)를 생성해 이메일 본문+첨부로 발송
 *
 * 사용법:
 *   node scripts/send-cheonjamun-email.js                  # 평일·공휴일 검사 후 다음 절 발송
 *   node scripts/send-cheonjamun-email.js --dry-run        # 메일 전송 없이 JPG 생성·점검만 실행
 *   node scripts/send-cheonjamun-email.js --force          # 휴일·중복 발송 여부 무시하고 즉시 발송
 *   node scripts/send-cheonjamun-email.js --force --verse 1 --no-advance  # 1절 테스트 발송(진행번호 유지)
 */

const fs = require("fs");
const path = require("path");
const os = require("os");
const { renderCheonjamunJpg, formatKstDateLabel } = require("./render-cheonjamun-card");

const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT_DIR, "public", "data", "cheonjamun-125.json");
const STATE_PATH = path.join(ROOT_DIR, "public", "data", "cheonjamun-state.json");
const DEFAULT_TO_EMAIL = "yeongmineum@gmail.com";

// API 장애 시에도 안전하게 휴일을 건너뛰기 위한 2026~2028 대한민국 법정 공휴일·대체공휴일 백업 표
const FALLBACK_KR_HOLIDAYS = {
  // 2026년
  "2026-01-01": "신정",
  "2026-02-16": "설날 연휴",
  "2026-02-17": "설날",
  "2026-02-18": "설날 연휴",
  "2026-03-01": "삼일절",
  "2026-03-02": "삼일절 대체공휴일",
  "2026-05-05": "어린이날",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "부처님오신날 대체공휴일",
  "2026-06-03": "전국동시지방선거일",
  "2026-06-06": "현충일",
  "2026-08-15": "광복절",
  "2026-08-17": "광복절 대체공휴일",
  "2026-09-24": "추석 연휴",
  "2026-09-25": "추석",
  "2026-09-26": "추석 연휴",
  "2026-10-03": "개천절",
  "2026-10-05": "개천절 대체공휴일",
  "2026-10-09": "한글날",
  "2026-12-25": "기독탄신일",

  // 2027년
  "2027-01-01": "신정",
  "2027-02-06": "설날 연휴",
  "2027-02-07": "설날",
  "2027-02-08": "설날 연휴",
  "2027-02-09": "설날 대체공휴일",
  "2027-03-01": "삼일절",
  "2027-05-05": "어린이날",
  "2027-05-13": "부처님오신날",
  "2027-06-06": "현충일",
  "2027-08-15": "광복절",
  "2027-08-16": "광복절 대체공휴일",
  "2027-09-14": "추석 연휴",
  "2027-09-15": "추석",
  "2027-09-16": "추석 연휴",
  "2027-10-03": "개천절",
  "2027-10-04": "개천절 대체공휴일",
  "2027-10-09": "한글날",
  "2027-10-11": "한글날 대체공휴일",
  "2027-12-25": "기독탄신일",
  "2027-12-27": "기독탄신일 대체공휴일",

  // 2028년
  "2028-01-01": "신정",
  "2028-01-26": "설날 연휴",
  "2028-01-27": "설날",
  "2028-01-28": "설날 연휴",
  "2028-03-01": "삼일절",
  "2028-04-12": "국회의원선거일",
  "2028-05-02": "부처님오신날",
  "2028-05-05": "어린이날",
  "2028-06-06": "현충일",
  "2028-08-15": "광복절",
  "2028-10-02": "추석 연휴",
  "2028-10-03": "추석 · 개천절",
  "2028-10-04": "추석 연휴",
  "2028-10-05": "추석 대체공휴일",
  "2028-10-09": "한글날",
  "2028-12-25": "기독탄신일",
};

function getKstNowInfo(baseDate = new Date()) {
  const kst = new Date(baseDate.getTime() + 9 * 60 * 60 * 1000);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const dow = kst.getUTCDay(); // 0=일, 6=토
  const ymd = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const ymdCompact = `${year}${String(month).padStart(2, "0")}${String(day).padStart(2, "0")}`;
  const daysKo = ["일", "월", "화", "수", "목", "금", "토"];
  return { year, month, day, dow, dowKo: daysKo[dow], ymd, ymdCompact };
}

async function checkKoreanHoliday(kstInfo) {
  const apiKey = (process.env.PUBLIC_DATA_API_KEY || "").trim();
  if (apiKey) {
    try {
      const mm = String(kstInfo.month).padStart(2, "0");
      const encodedKey = apiKey.includes("%") ? apiKey : encodeURIComponent(apiKey);
      const url = `https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo?serviceKey=${encodedKey}&solYear=${kstInfo.year}&solMonth=${mm}&numOfRows=50&_type=json`;
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json();
        const rawItems = data?.response?.body?.items?.item;
        const items = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
        const matched = items.find(
          (item) => String(item.locdate) === kstInfo.ymdCompact && String(item.isHoliday) === "Y"
        );
        if (matched) {
          return { isHoliday: true, name: matched.dateName || "공휴일", source: "공공데이터포털 API" };
        }
        // API가 정상 응답했고 공휴일이 아님 (단, 백업 표에도 없는지 교차 확인)
        if (FALLBACK_KR_HOLIDAYS[kstInfo.ymd]) {
          return {
            isHoliday: true,
            name: FALLBACK_KR_HOLIDAYS[kstInfo.ymd],
            source: "내장 공휴일 표",
          };
        }
        return { isHoliday: false, name: null, source: "공공데이터포털 API" };
      }
    } catch (err) {
      console.warn(`⚠️ 공휴일 API 조회 실패(백업 표 사용): ${err.message}`);
    }
  }

  if (FALLBACK_KR_HOLIDAYS[kstInfo.ymd]) {
    return {
      isHoliday: true,
      name: FALLBACK_KR_HOLIDAYS[kstInfo.ymd],
      source: "내장 공휴일 표",
    };
  }
  return { isHoliday: false, name: null, source: "내장 공휴일 표" };
}

function loadState() {
  if (fs.existsSync(STATE_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, "utf-8"));
      return {
        nextVerse: Number(parsed.nextVerse) >= 1 ? Number(parsed.nextVerse) : 1,
        lastSentDate: parsed.lastSentDate || null,
        lastSentVerse: parsed.lastSentVerse || null,
        totalSent: Number(parsed.totalSent) || 0,
        updatedAt: parsed.updatedAt || null,
      };
    } catch {
      /* 기본값 사용 */
    }
  }
  return {
    nextVerse: 1,
    lastSentDate: null,
    lastSentVerse: null,
    totalSent: 0,
    updatedAt: null,
  };
}

function saveState(state) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf-8");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildEmailHtml(verse, nextVerseObj, totalVerses, dateLabel, fileName) {
  const quoteHtml = escapeHtml(verse.quote).replace(/\n/g, "<br/>");
  const commentHtml = escapeHtml(verse.comment).replace(/\n/g, "<br/>");
  return `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:0;background-color:#f2ece0;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1d1814;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f2ece0;padding:16px 8px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#faf6ee;border-radius:18px;border:1px solid #dfd2bc;overflow:hidden;">
          <tr>
            <td style="padding:14px 16px 10px;text-align:center;">
              <img src="cid:cheonjamun-card" alt="하루 한 절 소전체 천자문 제${verse.no}절 ${verse.line1} ${verse.line2}" style="width:100%;max-width:528px;height:auto;display:block;margin:0 auto;border-radius:12px;border:1px solid #e4d8c3;" />
            </td>
          </tr>
          <tr>
            <td style="padding:6px 20px 18px;text-align:center;">
              <div style="font-size:16px;font-weight:700;color:#1c1814;letter-spacing:0.08em;">
                제${verse.no}절 / ${totalVerses}절 · ${escapeHtml(verse.line1)} ${escapeHtml(verse.line2)}
              </div>
              <div style="font-size:13px;color:#7a624a;margin-top:4px;font-weight:700;">
                ${escapeHtml(verse.reading)}
              </div>
              <div style="margin-top:12px;padding:12px 14px;background-color:#ffffff;border-radius:12px;border:1px solid #eadfcd;text-align:left;font-size:13px;line-height:1.65;color:#3d3126;">
                <div style="font-weight:700;color:#231b14;margin-bottom:6px;">“${quoteHtml}”</div>
                <div>${commentHtml}</div>
              </div>
              <div style="margin-top:12px;font-size:12px;color:#826d57;line-height:1.6;">
                📎 첨부된 <strong>${escapeHtml(fileName)}</strong> 이미지를 저장해 카카오톡으로 바로 공유해 보세요.<br/>
                다음 출근일에는 <strong>제${nextVerseObj.no}절 (${escapeHtml(nextVerseObj.line1)} ${escapeHtml(nextVerseObj.line2)})</strong>이 도착합니다.<br/>
                <span style="color:#a08d78;">${escapeHtml(dateLabel)} · 참농꾼</span>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildEmailText(verse, nextVerseObj, totalVerses, dateLabel) {
  const hunLine = verse.chars.map((c) => `${c.ch}(${c.hun} ${c.eum})`).join("  ");
  return [
    `[하루 한 절 · 소전체 천자문] 제${verse.no}절 / ${totalVerses}절`,
    `${verse.line1} · ${verse.line2} (${verse.reading})`,
    ``,
    hunLine,
    ``,
    `"${verse.quote.replace(/\n/g, " ")}"`,
    verse.comment.replace(/\n/g, " "),
    ``,
    `※ 첨부된 카드 JPG 이미지를 저장해 카카오톡으로 바로 공유하실 수 있습니다.`,
    `※ 다음 출근일 예정: 제${nextVerseObj.no}절 (${nextVerseObj.line1} ${nextVerseObj.line2})`,
    `${dateLabel} · 참농꾼`,
  ].join("\n");
}

function parseCliArgs(argv) {
  const opts = {
    force: false,
    dryRun: false,
    noAdvance: false,
    verseOverride: null,
    toOverride: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") opts.force = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--no-advance") opts.noAdvance = true;
    else if (a === "--verse" && argv[i + 1]) opts.verseOverride = parseInt(argv[++i], 10);
    else if (a === "--to" && argv[i + 1]) opts.toOverride = argv[++i].trim();
  }
  return opts;
}

async function main() {
  const opts = parseCliArgs(process.argv.slice(2));
  const kst = getKstNowInfo();
  const dateLabel = formatKstDateLabel();
  const state = loadState();
  const dataset = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  const totalVerses = dataset.verses.length;

  console.log(`📅 한국 시간(KST): ${kst.ymd} (${kst.dowKo}요일)`);

  // 1) 주말 체크
  if (!opts.force && (kst.dow === 0 || kst.dow === 6)) {
    console.log(`🛑 오늘은 주말(${kst.dowKo}요일)이므로 천자문 발송을 쉽니다.`);
    return;
  }

  // 2) 대한민국 법정 공휴일·대체공휴일 체크
  const holiday = await checkKoreanHoliday(kst);
  if (!opts.force && holiday.isHoliday) {
    console.log(`🛑 오늘은 공휴일(${holiday.name} · ${holiday.source})이므로 발송을 쉽니다.`);
    return;
  }
  console.log(`✅ 평일 근무일 확인 완료 (기준: ${holiday.source})`);

  // 3) 같은 날 중복 발송 방지
  if (!opts.force && state.lastSentDate === kst.ymd) {
    console.log(`🛑 오늘(${kst.ymd}) 이미 제${state.lastSentVerse}절을 발송했습니다. 중복 발송을 건너뜁니다.`);
    return;
  }

  // 4) 오늘 보낼 절 번호 결정
  const targetVerseNo =
    opts.verseOverride && Number.isFinite(opts.verseOverride) && opts.verseOverride >= 1
      ? ((opts.verseOverride - 1) % totalVerses) + 1
      : ((state.nextVerse - 1) % totalVerses) + 1;

  const nextNoAfter = (targetVerseNo % totalVerses) + 1;
  const nextVerseObj = dataset.verses.find((v) => v.no === nextNoAfter) || dataset.verses[0];

  const fileName = `cheonjamun-${String(targetVerseNo).padStart(3, "0")}.jpg`;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cheonja-mail-"));
  const jpgPath = path.join(tmpDir, fileName);

  try {
    console.log(`🖌️ 제${targetVerseNo}절 카드 JPG 생성 중...`);
    const rendered = await renderCheonjamunJpg({
      verseNo: targetVerseNo,
      dateLabel,
      outPath: jpgPath,
    });
    const jpgSizeKb = (fs.statSync(jpgPath).size / 1024).toFixed(1);
    const { verse } = rendered;
    console.log(`✅ JPG 생성 완료: ${fileName} (${jpgSizeKb} KB) — ${verse.line1} ${verse.line2}`);

    const toEmail = opts.toOverride || (process.env.CHEONJAMUN_TO || DEFAULT_TO_EMAIL).trim();
    const subject = `[하루 소전 천자문 ${verse.no}/${totalVerses}] ${verse.line1} ${verse.line2} — ${verse.reading}`;

    if (opts.dryRun) {
      console.log(`🧪 [DRY-RUN] 메일 발송 생략`);
      console.log(`   받는사람: ${toEmail}`);
      console.log(`   제목: ${subject}`);
      console.log(`   첨부: ${fileName} (${jpgSizeKb} KB)`);
      return;
    }

    const gmailUser = (process.env.GMAIL_USER || "").trim();
    const gmailPass = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "").trim();
    if (!gmailUser || !gmailPass) {
      throw new Error(
        "GMAIL_USER 또는 GMAIL_APP_PASSWORD 환경변수가 설정되지 않았습니다. GitHub Secrets(또는 .env.local)에 구글 이메일과 16자리 앱 비밀번호를 등록해 주세요."
      );
    }

    const nodemailer = require("nodemailer");
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    const info = await transporter.sendMail({
      from: `"참농꾼 소전 천자문" <${gmailUser}>`,
      to: toEmail,
      subject,
      text: buildEmailText(verse, nextVerseObj, totalVerses, dateLabel),
      html: buildEmailHtml(verse, nextVerseObj, totalVerses, dateLabel, fileName),
      attachments: [
        {
          filename: fileName,
          path: jpgPath,
          cid: "cheonjamun-card",
          contentType: "image/jpeg",
        },
      ],
    });

    console.log(`✉️ 메일 발송 성공! (${toEmail}, messageId=${info.messageId})`);

    if (!opts.noAdvance) {
      const nextState = {
        nextVerse: nextNoAfter,
        lastSentDate: kst.ymd,
        lastSentVerse: verse.no,
        totalSent: (state.totalSent || 0) + 1,
        updatedAt: new Date().toISOString(),
      };
      saveState(nextState);
      console.log(`📒 진행 상태 저장 완료: 다음 발송 예정 = 제${nextState.nextVerse}절`);
    } else {
      console.log(`ℹ️ --no-advance 옵션으로 진행 상태(${state.nextVerse}절)는 변경하지 않았습니다.`);
    }
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      /* 무시 */
    }
  }
}

main().catch((err) => {
  console.error("❌ 천자문 이메일 발송 오류:", err.message || err);
  process.exit(1);
});
