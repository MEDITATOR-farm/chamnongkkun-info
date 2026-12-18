#!/usr/bin/env node
/**
 * 하루 한 절 · 소전체 천자문 모던 미니멀 갤러리 카드 JPG 생성기 (1080×1440px, 모바일·카톡 최적화)
 *
 * 사용법:
 *   node scripts/render-cheonjamun-card.js --verse 1 --out tmp/cheonjamun-001.jpg
 *   (--date 인자는 예전 호출과의 호환을 위해 받기만 하고, 카드에는 날짜를 표시하지 않습니다.)
 */

const fs = require("fs");
const path = require("path");
const os = require("os");
const http = require("http");
const { execFile, execFileSync } = require("child_process");
const { promisify } = require("util");
const execFileAsync = promisify(execFile);

const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_PATH = path.join(ROOT_DIR, "public", "data", "cheonjamun-125.json");
const FONTS_DIR = path.join(ROOT_DIR, "public", "fonts");

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";

// 직인 瞑想家印 의 유니코드 18.0 개원소전 코드
const STAMP_SEALS = {
  家: "3E4A8",
  瞑: "3D9DB",
  印: "3EA10",
  想: "3EE6C",
};

function hexToChar(hex) {
  if (!hex) return "";
  try {
    return String.fromCodePoint(parseInt(hex, 16));
  } catch {
    return "";
  }
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatKstDateLabel(date = new Date()) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = kst.getUTCMonth() + 1;
  const d = kst.getUTCDate();
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  const dow = days[kst.getUTCDay()];
  return `${y}년 ${m}월 ${d}일 (${dow}) · 평일 아침 배달`;
}

function renderSealGlyphHtml(charItem) {
  if (charItem.sealHex) {
    const glyph = hexToChar(charItem.sealHex);
    if (glyph) {
      return `<div class="seal-glyph-vec">${glyph}</div>`;
    }
  }
  if (Array.isArray(charItem.sw) && charItem.sw.length === 2) {
    const [p, k] = charItem.sw;
    const pageStr = String(p).padStart(3, "0");
    const col = k % 10;
    const row = Math.floor(k / 10);
    const swSize = 152;
    return `<div class="seal-glyph-sw" style="background-image:url('${SHUOWEN_BASE}p${pageStr}.png');background-size:${swSize * 10}px auto;background-position:${-col * swSize}px ${-row * swSize}px;"></div>`;
  }
  return `<div class="seal-glyph-fallback">${escapeHtml(charItem.ch)}</div>`;
}

function buildCardHtml(verse, totalVerses, dateLabel, baseUrl) {
  // dateLabel 은 이메일 발송 스크립트와의 하위 호환을 위해 인자로만 받고, 카드에는 날짜를 표시하지 않는다.
  const fontUrl = (name) => `${baseUrl}/fonts/${encodeURIComponent(name)}`;
  const line1Chars = verse.chars.slice(0, 4);
  const line2Chars = verse.chars.slice(4, 8);

  const readings = String(verse.reading || "").split("·");
  const read1 = (readings[0] || "").trim();
  const read2 = (readings[1] || "").trim();

  const buildBlock = (chars, blockNo, lineText, readText) => `
        <div class="block block-${blockNo}">
          <div class="block-head">
            <span class="block-no">0${blockNo}</span>
            <span class="block-line">${escapeHtml(lineText)}</span>
            <span class="block-dot">·</span>
            <span class="block-read">${escapeHtml(readText)}</span>
          </div>
          <div class="block-grid">
${chars
  .map(
    (c) => `            <div class="cell">
              ${renderSealGlyphHtml(c)}
              <div class="cell-kaishu">${escapeHtml(c.ch)}</div>
              <div class="cell-hun">${escapeHtml(c.hun)} ${escapeHtml(c.eum)}</div>
            </div>`
  )
  .join("\n")}
          </div>
        </div>`;

  const quoteHtml = escapeHtml(verse.quote).replace(/\n/g, "<br/>");
  const commentHtml = escapeHtml(verse.comment).replace(/\n/g, "<br/>");
  const verseNoLabel = String(verse.no).padStart(3, "0");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<style>
  @font-face {
    font-family: "KaiyuanSmallSeal";
    src: url("${fontUrl("KaiyuanSmallSeal-Regular.woff2")}") format("woff2");
    font-weight: 400;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongSerif";
    src: url("${fontUrl("chamnong-serif-400.woff2")}") format("woff2");
    font-weight: 400;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongSerif";
    src: url("${fontUrl("chamnong-serif-700.woff2")}") format("woff2");
    font-weight: 700;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongHanja";
    src: url("${fontUrl("chamnong-hanja-core.woff2")}") format("woff2");
    font-weight: 400 900;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongHanjaExt";
    src: url("${fontUrl("chamnong-hanja-ext.woff2")}") format("woff2");
    font-weight: 400;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongHanjaRare";
    src: url("${fontUrl("chamnong-hanja-rare-v2-400.woff2")}") format("woff2");
    font-weight: 400;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongHanjaRare";
    src: url("${fontUrl("chamnong-hanja-rare-v2-700.woff2")}") format("woff2");
    font-weight: 700;
    font-display: block;
  }
  @font-face {
    font-family: "ChamnongHanjaRare";
    src: url("${fontUrl("chamnong-hanja-rare-v2-800.woff2")}") format("woff2");
    font-weight: 800 900;
    font-display: block;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    height: 1440px;
    overflow: hidden;
    background: #ffffff;
    /* 한자(블록 머리 日月盈昃, 인용·해설 속 한자)도 렌더링 서버의 시스템 글꼴에 기대지 않고
       사이트와 같은 Chamnong 한자 명조 서브셋(core·ext·rare)으로 그린다. */
    font-family: "ChamnongSerif", "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "Noto Serif CJK KR", "Batang", serif;
    color: #1a2a24;
    -webkit-font-smoothing: antialiased;
  }
  .page {
    position: relative;
    width: 1080px;
    height: 1440px;
    background: #ffffff;
  }
  /* 1. 상단 미니멀 헤더 */
  .header {
    position: absolute;
    left: 80px;
    top: 58px;
    right: 80px;
    display: flex;
    align-items: flex-end;
    gap: 28px;
  }
  .verse-no {
    font-size: 56px;
    font-weight: 700;
    line-height: 1;
    color: #2d5a4c;
    letter-spacing: 0.02em;
  }
  .header-titles {
    display: flex;
    flex-direction: column;
    gap: 9px;
    padding-bottom: 5px;
  }
  .header-title {
    font-size: 24px;
    font-weight: 700;
    color: #1a2a24;
    letter-spacing: 0.01em;
  }
  .header-sub {
    font-size: 21px;
    font-weight: 400;
    color: #6e7a74;
  }
  .header-rule {
    position: absolute;
    left: 80px;
    right: 80px;
    top: 166px;
    height: 2px;
    background: #e0e6e0;
  }
  /* 2. 4자 블록 2개 */
  .block {
    position: absolute;
    left: 80px;
    right: 80px;
    height: 308px;
    border-radius: 24px;
    background: #f4f7f2;
  }
  .block-1 { top: 200px; }
  .block-2 { top: 540px; }
  .block-head {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin: 22px 34px 0;
    padding-bottom: 14px;
    border-bottom: 1px solid #d7e0d7;
    font-size: 27px;
    font-weight: 700;
    color: #2d5a4c;
  }
  .block-no {
    font-size: 22px;
    font-weight: 700;
    color: #2d5a4c;
    letter-spacing: 0.08em;
  }
  .block-line { letter-spacing: 0.12em; }
  .block-dot { color: #7f9a8c; }
  .block-read {
    font-size: 25px;
    font-weight: 400;
    color: #2d5a4c;
    letter-spacing: 0.06em;
  }
  .block-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    margin: 6px 26px 0;
  }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  .seal-glyph-vec {
    width: 100%;
    height: 144px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: "KaiyuanSmallSeal", serif;
    font-size: 120px;
    line-height: 1;
    color: #1a2a24;
  }
  .seal-glyph-sw {
    width: 144px;
    height: 144px;
    background-repeat: no-repeat;
    margin: 0 auto;
  }
  .seal-glyph-fallback {
    width: 100%;
    height: 144px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "Batang", serif;
    font-size: 104px;
    font-weight: 700;
    line-height: 1;
    color: #1a2a24;
  }
  .cell-kaishu {
    margin-top: 2px;
    font-family: "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "ChamnongSerif", "Batang", serif;
    font-size: 36px;
    font-weight: 700;
    line-height: 1.15;
    color: #2d5a4c;
  }
  .cell-hun {
    margin-top: 6px;
    font-size: 21px;
    font-weight: 400;
    color: #97682f;
    white-space: nowrap;
  }
  /* 3. 해설 — 왼쪽 세로 포레스트 그린 바 + 인용 + 본문 */
  .body {
    position: absolute;
    left: 84px;
    right: 104px;
    top: 892px;
  }
  .quote {
    border-left: 8px solid #2d5a4c;
    padding: 4px 0 4px 30px;
    font-size: 31px;
    font-weight: 700;
    line-height: 1.5;
    color: #1a2a24;
    word-break: keep-all;
  }
  .comment {
    margin: 30px 0 0 38px;
    font-size: 25px;
    font-weight: 400;
    line-height: 1.68;
    color: #404e46;
    word-break: keep-all;
  }
  /* 4. 하단 미니멀 푸터 — 날짜 없음 */
  .footer {
    position: absolute;
    left: 80px;
    right: 80px;
    bottom: 62px;
    padding-top: 24px;
    border-top: 2px solid #e0e6e0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .footer-meta {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .footer-brand {
    font-size: 24px;
    font-weight: 700;
    color: #2d5a4c;
  }
  .footer-sub {
    font-size: 21px;
    font-weight: 400;
    color: #6e7a74;
  }
  .stamp {
    width: 92px;
    height: 92px;
    border-radius: 10px;
    background: #a62c24;
    box-shadow: inset 0 0 0 3px rgba(248, 242, 228, 0.55);
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    place-items: center;
    padding: 6px;
    flex-shrink: 0;
  }
  .stamp-char {
    font-family: "KaiyuanSmallSeal", serif;
    font-size: 36px;
    line-height: 1;
    color: #f8f2e4;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div class="verse-no">${verseNoLabel}</div>
      <div class="header-titles">
        <div class="header-title">하루 한 절 소전체 천자문</div>
        <div class="header-sub">총 ${totalVerses}절 중 제${verse.no}절 · 평일 아침 배달</div>
      </div>
    </div>
    <div class="header-rule"></div>
${buildBlock(line1Chars, 1, verse.line1, read1)}
${buildBlock(line2Chars, 2, verse.line2, read2)}
    <div class="body">
      <div class="quote">“${quoteHtml}”</div>
      <div class="comment">${commentHtml}</div>
    </div>
    <div class="footer">
      <div class="footer-meta">
        <div class="footer-brand">참농꾼 · chamnongkkun.com</div>
        <div class="footer-sub">하루 한 절 소전체 천자문</div>
      </div>
      <!-- 전통 우→좌 세로 배열: 윗줄 家·瞑, 아랫줄 印·想 -->
      <div class="stamp" aria-label="瞑想家印">
        <span class="stamp-char">${hexToChar(STAMP_SEALS.家)}</span>
        <span class="stamp-char">${hexToChar(STAMP_SEALS.瞑)}</span>
        <span class="stamp-char">${hexToChar(STAMP_SEALS.印)}</span>
        <span class="stamp-char">${hexToChar(STAMP_SEALS.想)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function findBrowserExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates =
    process.platform === "win32"
      ? [
          "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
          "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
          "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        ]
      : [
          "/usr/bin/google-chrome",
          "/usr/bin/google-chrome-stable",
          "/usr/bin/chromium",
          "/usr/bin/chromium-browser",
        ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    "헤드리스 Chrome/Edge 브라우저를 찾을 수 없습니다. CHROME_PATH 환경변수를 확인해 주세요."
  );
}

async function convertPngToJpg(pngPath, jpgPath, quality = 93) {
  fs.mkdirSync(path.dirname(jpgPath), { recursive: true });

  // 1순위: sharp 패키지가 설치되어 있으면 OS 상관없이 가장 빠르고 선명하게 JPG 변환
  try {
    const sharp = require("sharp");
    await sharp(pngPath).jpeg({ quality, mozjpeg: true }).toFile(jpgPath);
    return;
  } catch {
    /* 아래 OS별 변환기로 이어서 시도 */
  }

  if (process.platform === "win32") {
    const psScript = `
Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile('${pngPath.replace(/'/g, "''")}')
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$p = New-Object System.Drawing.Imaging.EncoderParameters(1)
$p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]${quality})
$img.Save('${jpgPath.replace(/'/g, "''")}', $enc, $p)
$img.Dispose()
`;
    execFileSync("powershell", ["-NoProfile", "-Command", psScript], { stdio: "pipe" });
    return;
  }

  // Linux 백업: ImageMagick(convert) → Python Pillow 순으로 시도
  const converters = [
    () => execFileSync("convert", [pngPath, "-quality", String(quality), jpgPath], { stdio: "pipe" }),
    () =>
      execFileSync(
        "python3",
        [
          "-c",
          `from PIL import Image; Image.open(${JSON.stringify(pngPath)}).convert("RGB").save(${JSON.stringify(jpgPath)}, "JPEG", quality=${quality}, optimize=True)`,
        ],
        { stdio: "pipe" }
      ),
  ];

  let lastErr = null;
  for (const fn of converters) {
    try {
      fn();
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw new Error(`PNG → JPG 변환 실패: ${lastErr ? lastErr.message : "변환 도구 없음"}`);
}

async function renderCheonjamunJpg({ verseNo, dateLabel, outPath }) {
  const dataset = JSON.parse(fs.readFileSync(DATA_PATH, "utf-8"));
  const totalVerses = dataset.verses.length;
  const normalizedNo = ((Number(verseNo) - 1) % totalVerses + totalVerses) % totalVerses + 1;
  const verse = dataset.verses.find((v) => v.no === normalizedNo);
  if (!verse) throw new Error(`천자문 제${verseNo}절을 찾을 수 없습니다.`);

  const finalDateLabel = dateLabel || formatKstDateLabel();
  const absOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cheonja-render-"));
  const pngPath = path.join(tmpDir, "card.png");
  const profileDir = path.join(tmpDir, "profile");

  // 로컬 임시 HTTP 서버로 HTML + 폰트를 제공해 file:// CORS 및 한글 경로 문제를 원천 차단
  let htmlContent = "";
  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    if (reqPath === "/" || reqPath === "/card.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(htmlContent);
      return;
    }
    if (reqPath.startsWith("/fonts/")) {
      const fname = path.basename(decodeURIComponent(reqPath.slice(7)));
      const fpath = path.join(FONTS_DIR, fname);
      if (fs.existsSync(fpath)) {
        res.writeHead(200, {
          "Content-Type": "font/woff2",
          "Cache-Control": "no-cache",
        });
        fs.createReadStream(fpath).pipe(res);
        return;
      }
    }
    res.writeHead(404);
    res.end("Not found");
  });

  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    htmlContent = buildCardHtml(verse, totalVerses, finalDateLabel, baseUrl);

    const browser = findBrowserExecutable();
    const args = [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--hide-scrollbars",
      `--user-data-dir=${profileDir}`,
      "--window-size=1080,1440",
      "--force-device-scale-factor=1",
      "--virtual-time-budget=5000",
      `--screenshot=${pngPath}`,
      `${baseUrl}/card.html`,
    ];

    if (process.platform === "win32") {
      const psArgs = args.map((a) => `'${a.replace(/'/g, "''")}'`).join(",");
      const psCmd = `Start-Process -FilePath '${browser.replace(/'/g, "''")}' -ArgumentList @(${psArgs}) -Wait -NoNewWindow`;
      await execFileAsync("powershell", ["-NoProfile", "-Command", psCmd], {
        timeout: 60000,
      });
    } else {
      await execFileAsync(browser, args, { timeout: 60000 });
    }

    if (!fs.existsSync(pngPath)) {
      throw new Error("브라우저 스크린샷(PNG)이 생성되지 않았습니다.");
    }

    await convertPngToJpg(pngPath, absOut, 93);
    return { verse, totalVerses, dateLabel: finalDateLabel, outPath: absOut };
  } finally {
    await new Promise((resolve) => server.close(resolve));
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      /* 임시 폴더 정리 실패 무시 */
    }
  }
}

module.exports = { renderCheonjamunJpg, formatKstDateLabel };

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2);
    let verseNo = 1;
    let outPath = path.join(ROOT_DIR, "tmp", "cheonjamun-001.jpg");
    let dateLabel = "";

    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--verse" && args[i + 1]) verseNo = parseInt(args[++i], 10);
      else if (args[i] === "--out" && args[i + 1]) outPath = args[++i];
      else if (args[i] === "--date" && args[i + 1]) dateLabel = args[++i];
    }

    const res = await renderCheonjamunJpg({ verseNo, dateLabel: dateLabel || undefined, outPath });
    const stat = fs.statSync(res.outPath);
    console.log(
      `✅ 제${res.verse.no}절 (${res.verse.line1} ${res.verse.line2}) JPG 생성 완료: ${res.outPath} (${(stat.size / 1024).toFixed(1)} KB)`
    );
  })().catch((err) => {
    console.error("❌ 렌더링 실패:", err.message || err);
    process.exit(1);
  });
}
