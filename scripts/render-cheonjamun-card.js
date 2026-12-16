#!/usr/bin/env node
/**
 * 하루 한 절 · 소전체 천자문 한지 JPG 카드 생성기 (1080×1440px, 모바일·카톡 최적화)
 *
 * 사용법:
 *   node scripts/render-cheonjamun-card.js --verse 1 --out tmp/cheonjamun-001.jpg
 *   node scripts/render-cheonjamun-card.js --verse 2 --date "2026년 12월 17일 (목) · 평일 아침 배달" --out tmp/cheonjamun-002.jpg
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

// 시드 난수로 매번 변함없는 은은한 닥나무 한지 섬유 결 생성
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildHanjiTextureSvg() {
  const rand = mulberry32(20261216);
  const parts = [];
  for (let i = 0; i < 180; i++) {
    const x = Math.floor(rand() * 1080);
    const y = Math.floor(rand() * 1440);
    const dx = Math.floor((rand() - 0.5) * 84);
    const dy = Math.floor((rand() - 0.5) * 84);
    const cx = Math.floor(x + dx / 2 + (rand() - 0.5) * 24);
    const cy = Math.floor(y + dy / 2 + (rand() - 0.5) * 24);
    const op = (0.04 + rand() * 0.07).toFixed(3);
    const col =
      rand() > 0.45
        ? `rgba(164,132,90,${op})`
        : `rgba(255,252,245,${Math.min(0.28, Number(op) * 2.2).toFixed(3)})`;
    const sw = (0.8 + rand() * 1.0).toFixed(2);
    parts.push(
      `<path d="M${x} ${y} Q${cx} ${cy} ${x + dx} ${y + dy}" stroke="${col}" stroke-width="${sw}" fill="none"/>`
    );
  }
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(rand() * 1080);
    const y = Math.floor(rand() * 1440);
    const r = (0.8 + rand() * 1.4).toFixed(2);
    const op = (0.04 + rand() * 0.06).toFixed(3);
    parts.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="rgba(142,110,72,${op})"/>`);
  }
  return parts.join("");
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
  const fontUrl = (name) => `${baseUrl}/fonts/${encodeURIComponent(name)}`;
  const line1Chars = verse.chars.slice(0, 4);
  const line2Chars = verse.chars.slice(4, 8);

  const row1Html = line1Chars.map(renderSealGlyphHtml).join("");
  const row2Html = line2Chars.map(renderSealGlyphHtml).join("");

  const hunCardsHtml = verse.chars
    .map(
      (c) => `
      <div class="hun-card">
        <div class="hun-hanja">${escapeHtml(c.ch)}</div>
        <div class="hun-text">${escapeHtml(c.hun)} <span>${escapeHtml(c.eum)}</span></div>
      </div>`
    )
    .join("");

  const quoteHtml = escapeHtml(verse.quote).replace(/\n/g, "<br/>");
  const commentHtml = escapeHtml(verse.comment).replace(/\n/g, "<br/>");
  const fiberSvg = buildHanjiTextureSvg();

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
    src: url("${fontUrl("chamnong-hanja-rare-700.woff2")}") format("woff2");
    font-weight: 700;
    font-display: block;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    height: 1440px;
    overflow: hidden;
    background: #f8f2e4;
    font-family: "ChamnongSerif", "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "Noto Serif KR", "Batang", serif;
    color: #1d1814;
    -webkit-font-smoothing: antialiased;
  }
  .page {
    position: relative;
    width: 1080px;
    height: 1440px;
    background: linear-gradient(180deg, #faf5e9 0%, #f4ecd9 52%, #f9f3e5 100%);
    padding: 36px;
    display: flex;
    flex-direction: column;
  }
  .texture {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .top-accent {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 10px;
    background: linear-gradient(90deg, #b83a2d 0%, #cf7f4c 50%, #b83a2d 100%);
  }
  .frame {
    position: relative;
    z-index: 2;
    flex: 1;
    border: 2px solid rgba(184, 58, 45, 0.28);
    border-radius: 26px;
    padding: 34px 44px 30px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 18px;
    border-bottom: 1.5px solid rgba(184, 58, 45, 0.16);
  }
  .header-title {
    font-size: 26px;
    font-weight: 700;
    color: #7d6247;
    letter-spacing: 0.04em;
    white-space: nowrap;
  }
  .header-badge {
    padding: 7px 18px;
    border-radius: 999px;
    background: rgba(184, 58, 45, 0.11);
    color: #9c2f24;
    font-size: 24px;
    font-weight: 700;
    white-space: nowrap;
  }
  .seal-panel {
    margin-top: 22px;
    padding: 28px 24px;
    border-radius: 22px;
    background: rgba(255, 255, 255, 0.48);
    border: 1.5px solid rgba(184, 58, 45, 0.16);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
  }
  .seal-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 44px;
    width: 100%;
  }
  .seal-glyph-vec {
    width: 152px;
    height: 178px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: "KaiyuanSmallSeal", serif;
    font-size: 168px;
    line-height: 1;
    color: #1b1714;
    flex-shrink: 0;
  }
  .seal-glyph-sw {
    width: 152px;
    height: 152px;
    margin: 13px 0;
    background-repeat: no-repeat;
    flex-shrink: 0;
  }
  .seal-glyph-fallback {
    width: 152px;
    height: 178px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "Batang", serif;
    font-size: 126px;
    font-weight: 700;
    line-height: 1;
    color: #1b1714;
    flex-shrink: 0;
  }
  .kaishu-section {
    margin-top: 22px;
    text-align: center;
  }
  .kaishu-main {
    font-family: "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "ChamnongSerif", "Batang", serif;
    font-size: 56px;
    font-weight: 700;
    color: #1c1814;
    letter-spacing: 0.14em;
    line-height: 1.2;
    white-space: nowrap;
  }
  .kaishu-reading {
    margin-top: 8px;
    font-size: 29px;
    font-weight: 700;
    color: #6d553e;
    letter-spacing: 0.14em;
    white-space: nowrap;
  }
  .hun-grid {
    margin-top: 20px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14px;
  }
  .hun-card {
    background: rgba(255, 255, 255, 0.8);
    border: 1.5px solid rgba(184, 58, 45, 0.16);
    border-radius: 16px;
    padding: 13px 6px 12px;
    text-align: center;
  }
  .hun-hanja {
    font-family: "ChamnongHanja", "ChamnongHanjaExt", "ChamnongHanjaRare", "ChamnongSerif", "Batang", serif;
    font-size: 38px;
    font-weight: 700;
    color: #1c1814;
    line-height: 1.15;
  }
  .hun-text {
    margin-top: 6px;
    font-size: 23px;
    font-weight: 700;
    color: #5e4b3a;
    white-space: nowrap;
  }
  .hun-text span {
    color: #9c2f24;
  }
  .commentary {
    margin-top: 22px;
    padding-top: 20px;
    border-top: 1.5px solid rgba(184, 58, 45, 0.22);
  }
  .commentary-quote {
    font-size: 32px;
    font-weight: 700;
    color: #231b14;
    line-height: 1.48;
    text-align: center;
    word-break: keep-all;
  }
  .commentary-body {
    margin-top: 15px;
    padding: 18px 22px;
    border-radius: 16px;
    background: rgba(184, 58, 45, 0.055);
    border: 1px solid rgba(184, 58, 45, 0.14);
    font-size: 23px;
    font-weight: 400;
    color: #3f3328;
    line-height: 1.62;
    word-break: keep-all;
    text-align: center;
  }
  .footer {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1.5px solid rgba(184, 58, 45, 0.16);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .footer-meta {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .footer-date {
    font-size: 22px;
    color: #826b54;
    font-weight: 700;
    white-space: nowrap;
  }
  .footer-brand {
    font-size: 24px;
    color: #4f3d2d;
    font-weight: 700;
    white-space: nowrap;
  }
  .stamp {
    width: 98px;
    height: 98px;
    border-radius: 12px;
    background: #b8291e;
    box-shadow: inset 0 0 0 3px rgba(248, 242, 228, 0.55), 0 2px 6px rgba(130, 26, 18, 0.22);
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    place-items: center;
    padding: 6px;
    flex-shrink: 0;
  }
  .stamp-char {
    font-family: "KaiyuanSmallSeal", serif;
    font-size: 40px;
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
    <div class="top-accent"></div>
    <svg class="texture" viewBox="0 0 1080 1440" width="1080" height="1440">${fiberSvg}</svg>
    <div class="frame">
      <div>
        <div class="header">
          <div class="header-title">篆 하루 한 절 · 소전체 천자문</div>
          <div class="header-badge">제${verse.no}절 / ${totalVerses}절</div>
        </div>

        <div class="seal-panel">
          <div class="seal-row">${row1Html}</div>
          <div class="seal-row">${row2Html}</div>
        </div>

        <div class="kaishu-section">
          <div class="kaishu-main">${escapeHtml(verse.line1)} · ${escapeHtml(verse.line2)}</div>
          <div class="kaishu-reading">${escapeHtml(verse.reading)}</div>
          <div class="hun-grid">${hunCardsHtml}</div>
        </div>

        <div class="commentary">
          <div class="commentary-quote">“${quoteHtml}”</div>
          <div class="commentary-body">${commentHtml}</div>
        </div>
      </div>

      <div class="footer">
        <div class="footer-meta">
          <div class="footer-date">${escapeHtml(dateLabel)}</div>
          <div class="footer-brand">참농꾼 · 하루 한 절 소전체 천자문</div>
        </div>
        <!-- 전통 우→좌 세로 배열: 오른쪽(瞑·想), 왼쪽(家·印) -->
        <div class="stamp" aria-label="瞑想家印">
          <span class="stamp-char">${hexToChar(STAMP_SEALS.家)}</span>
          <span class="stamp-char">${hexToChar(STAMP_SEALS.瞑)}</span>
          <span class="stamp-char">${hexToChar(STAMP_SEALS.印)}</span>
          <span class="stamp-char">${hexToChar(STAMP_SEALS.想)}</span>
        </div>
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
