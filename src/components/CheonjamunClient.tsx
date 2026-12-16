"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";

export interface CheonjaCharItem {
  ch: string;
  hun: string;
  eum: string;
  sealHex: string | null;
  sw: [number, number] | null;
}

export interface CheonjaVerse {
  no: number;
  line1: string;
  line2: string;
  reading: string;
  chars: CheonjaCharItem[];
  quote: string;
  comment: string;
}

export interface CheonjamunDataset {
  meta: {
    title: string;
    totalVerses: number;
    totalChars: number;
    charsPerVerse: number;
    sealStamp: string;
  };
  verses: CheonjaVerse[];
}

export interface CheonjamunState {
  nextVerse: number;
  lastSentDate: string | null;
  lastSentVerse: number | null;
  totalSent: number;
  updatedAt: string | null;
}

const SEAL_WEBFONT_NAME = "KaiyuanSmallSealWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";
const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";

const STAMP_SEALS = {
  家: "3E4A8",
  瞑: "3D9DB",
  印: "3EA10",
  想: "3EE6C",
};

let sealFontPromise: Promise<boolean> | null = null;
function loadSealFontOnce(): Promise<boolean> {
  if (typeof window === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve(false);
  }
  if (!sealFontPromise) {
    sealFontPromise = new FontFace(
      SEAL_WEBFONT_NAME,
      `url("${SEAL_WEBFONT_URL}") format("woff2")`,
      { unicodeRange: "U+3D000-3FC3F", display: "swap" }
    )
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
        return true;
      })
      .catch(() => false);
  }
  return sealFontPromise;
}

function hexToChar(hex: string | null): string {
  if (!hex) return "";
  try {
    return String.fromCodePoint(parseInt(hex, 16));
  } catch {
    return "";
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDateLabel(ymd: string | null): string {
  if (ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd)) {
    const [y, m, d] = ymd.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    return `${y}년 ${m}월 ${d}일 (${days[dt.getUTCDay()]}) · 평일 아침 배달`;
  }
  return "매주 평일(공휴일 제외) 오전 6시 30분 배달";
}

function SealGlyphView({
  item,
  fontReady,
  sizeClass,
}: {
  item: CheonjaCharItem;
  fontReady: boolean;
  sizeClass?: string;
}) {
  const sealChar = hexToChar(item.sealHex);
  if (fontReady && sealChar) {
    return (
      <span
        role="img"
        aria-label={`${item.ch} 소전체`}
        className={`inline-flex items-center justify-center leading-none select-text ${sizeClass || "text-[52px] sm:text-[78px] h-[64px] sm:h-[92px]"}`}
        style={{
          fontFamily: `"${SEAL_WEBFONT_NAME}", serif`,
          color: "#1b1714",
        }}
      >
        {sealChar}
      </span>
    );
  }

  if (item.sw) {
    const [p, k] = item.sw;
    const pageStr = String(p).padStart(3, "0");
    const col = k % 10;
    const row = Math.floor(k / 10);
    const drawPx = 56;
    return (
      <span
        role="img"
        aria-label={`${item.ch} 소전체`}
        className="inline-flex items-center justify-center h-[64px] sm:h-[92px]"
      >
        <span
          className="block sm:scale-[1.35]"
          style={{
            width: `${drawPx}px`,
            height: `${drawPx}px`,
            backgroundImage: `url(${SHUOWEN_BASE}p${pageStr}.png)`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${drawPx * 10}px auto`,
            backgroundPosition: `${-col * drawPx}px ${-row * drawPx}px`,
          }}
        />
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center justify-center font-serif font-bold leading-none text-[42px] sm:text-[62px] h-[64px] sm:h-[92px]"
      style={{
        fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
        color: "#1b1714",
      }}
    >
      {item.ch}
    </span>
  );
}

// 브라우저 캔버스에서 이메일과 동일한 1080×1440 한지 JPG 생성 (모바일·카톡 저장/공유용)
async function buildHanjiJpgBlob(
  verse: CheonjaVerse,
  totalVerses: number,
  dateLabel: string
): Promise<Blob> {
  await loadSealFontOnce();
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("캔버스를 초기화할 수 없습니다.");

  // 1) 한지 배경 그라데이션 + 섬유 질감
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#faf5e9");
  grad.addColorStop(0.52, "#f4ecd9");
  grad.addColorStop(1, "#f9f3e5");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rand = mulberry32(20261216);
  ctx.save();
  for (let i = 0; i < 180; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const dx = (rand() - 0.5) * 84;
    const dy = (rand() - 0.5) * 84;
    const op = 0.04 + rand() * 0.07;
    ctx.strokeStyle =
      rand() > 0.45
        ? `rgba(164,132,90,${op.toFixed(3)})`
        : `rgba(255,252,245,${Math.min(0.28, op * 2.2).toFixed(3)})`;
    ctx.lineWidth = 0.8 + rand() * 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx / 2 + (rand() - 0.5) * 24, y + dy / 2 + (rand() - 0.5) * 24, x + dx, y + dy);
    ctx.stroke();
  }
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(142,110,72,${(0.04 + rand() * 0.06).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H, 0.8 + rand() * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 상단 붉은 띠
  const topGrad = ctx.createLinearGradient(0, 0, W, 0);
  topGrad.addColorStop(0, "#b83a2d");
  topGrad.addColorStop(0.5, "#cf7f4c");
  topGrad.addColorStop(1, "#b83a2d");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 10);

  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  // 안쪽 테두리 프레임
  drawRoundRect(36, 36, W - 72, H - 72, 26);
  ctx.strokeStyle = "rgba(184, 58, 45, 0.28)";
  ctx.lineWidth = 2;
  ctx.stroke();

  const serifFont = '"Chamnong Serif", "Chamnong Hanja", "Chamnong Hanja Ext", "Batang", serif';
  const sealFont = `"${SEAL_WEBFONT_NAME}", serif`;

  // 헤더
  ctx.fillStyle = "#7d6247";
  ctx.font = `700 26px ${serifFont}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("篆 하루 한 절 · 소전체 천자문", 80, 96);

  const badgeText = `제${verse.no}절 / ${totalVerses}절`;
  ctx.font = `700 24px ${serifFont}`;
  const badgeW = ctx.measureText(badgeText).width + 38;
  drawRoundRect(W - 80 - badgeW, 74, badgeW, 44, 22);
  ctx.fillStyle = "rgba(184, 58, 45, 0.11)";
  ctx.fill();
  ctx.fillStyle = "#9c2f24";
  ctx.textAlign = "center";
  ctx.fillText(badgeText, W - 80 - badgeW / 2, 97);

  ctx.strokeStyle = "rgba(184, 58, 45, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 134);
  ctx.lineTo(W - 80, 134);
  ctx.stroke();

  // 1) 소전체 8글자 패널 (4×2)
  drawRoundRect(80, 158, W - 160, 412, 22);
  ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
  ctx.fill();
  ctx.strokeStyle = "rgba(184, 58, 45, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const colXs = [245, 442, 638, 835];
  const rowYs = [272, 462];
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1b1714";

  verse.chars.forEach((c, idx) => {
    const r = Math.floor(idx / 4);
    const col = idx % 4;
    const sc = hexToChar(c.sealHex);
    if (sc) {
      ctx.font = `400 162px ${sealFont}`;
      ctx.fillText(sc, colXs[col], rowYs[r]);
    } else {
      ctx.font = `700 124px ${serifFont}`;
      ctx.fillText(c.ch, colXs[col], rowYs[r]);
    }
  });

  // 2) 해서체 원문 + 독음
  ctx.fillStyle = "#1c1814";
  ctx.font = `700 54px ${serifFont}`;
  ctx.fillText(`${verse.line1.split("").join(" ")}  ·  ${verse.line2.split("").join(" ")}`, W / 2, 634);

  ctx.fillStyle = "#6d553e";
  ctx.font = `700 28px ${serifFont}`;
  ctx.fillText(verse.reading, W / 2, 686);

  // 8글자 훈음 카드 (4×2)
  const cardW = 219;
  const cardH = 104;
  const gapX = 14;
  const gapY = 14;
  const startX = 80;
  const startY = 720;

  verse.chars.forEach((c, idx) => {
    const r = Math.floor(idx / 4);
    const col = idx % 4;
    const cx = startX + col * (cardW + gapX);
    const cy = startY + r * (cardH + gapY);

    drawRoundRect(cx, cy, cardW, cardH, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.fill();
    ctx.strokeStyle = "rgba(184, 58, 45, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#1c1814";
    ctx.font = `700 38px ${serifFont}`;
    ctx.fillText(c.ch, cx + cardW / 2, cy + 36);

    ctx.font = `700 23px ${serifFont}`;
    const hunW = ctx.measureText(`${c.hun} `).width;
    const eumW = ctx.measureText(c.eum).width;
    const totalW = hunW + eumW;
    const textLeft = cx + (cardW - totalW) / 2;
    ctx.textAlign = "left";
    ctx.fillStyle = "#5e4b3a";
    ctx.fillText(`${c.hun} `, textLeft, cy + 79);
    ctx.fillStyle = "#9c2f24";
    ctx.fillText(c.eum, textLeft + hunW, cy + 79);
    ctx.textAlign = "center";
  });

  // 3) 풀이 영역
  ctx.strokeStyle = "rgba(184, 58, 45, 0.22)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 974);
  ctx.lineTo(W - 80, 974);
  ctx.stroke();

  const quoteLines = `“${verse.quote}”`.split("\n");
  ctx.fillStyle = "#231b14";
  ctx.font = `700 31px ${serifFont}`;
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 1020 + i * 46);
  });

  const commentY = 1020 + quoteLines.length * 46 + 14;
  const commentLines = verse.comment.split("\n");
  const boxH = Math.max(114, commentLines.length * 40 + 44);
  drawRoundRect(80, commentY, W - 160, boxH, 16);
  ctx.fillStyle = "rgba(184, 58, 45, 0.055)";
  ctx.fill();
  ctx.strokeStyle = "rgba(184, 58, 45, 0.14)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = "#3f3328";
  ctx.font = `400 23px ${serifFont}`;
  commentLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, commentY + 38 + i * 40);
  });

  // 4) 하단 정보 + 瞑想家印 직인
  ctx.strokeStyle = "rgba(184, 58, 45, 0.16)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(80, 1262);
  ctx.lineTo(W - 80, 1262);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#826b54";
  ctx.font = `700 22px ${serifFont}`;
  ctx.fillText(dateLabel, 80, 1316);
  ctx.fillStyle = "#4f3d2d";
  ctx.font = `700 24px ${serifFont}`;
  ctx.fillText("참농꾼 · 하루 한 절 소전체 천자문", 80, 1352);

  // 직인 瞑想家印
  const sx = W - 80 - 98;
  const sy = 1280;
  drawRoundRect(sx, sy, 98, 98, 12);
  ctx.fillStyle = "#b8291e";
  ctx.fill();
  drawRoundRect(sx + 4, sy + 4, 90, 90, 9);
  ctx.strokeStyle = "rgba(248, 242, 228, 0.55)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f8f2e4";
  ctx.font = `400 38px ${sealFont}`;
  ctx.fillText(hexToChar(STAMP_SEALS.家), sx + 28, sy + 30);
  ctx.fillText(hexToChar(STAMP_SEALS.瞑), sx + 70, sy + 30);
  ctx.fillText(hexToChar(STAMP_SEALS.印), sx + 28, sy + 70);
  ctx.fillText(hexToChar(STAMP_SEALS.想), sx + 70, sy + 70);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("JPG 파일 변환에 실패했습니다."));
      },
      "image/jpeg",
      0.93
    );
  });
}

export default function CheonjamunClient({
  dataset,
  initialState,
}: {
  dataset: CheonjamunDataset;
  initialState: CheonjamunState;
}) {
  const totalVerses = dataset.verses.length;
  const [state, setState] = useState<CheonjamunState>(initialState);

  const todayVerseNo = useMemo(() => {
    const raw = state.lastSentVerse || state.nextVerse || 1;
    return ((raw - 1) % totalVerses + totalVerses) % totalVerses + 1;
  }, [state, totalVerses]);

  const [currentNo, setCurrentNo] = useState<number>(todayVerseNo);
  const [fontReady, setFontReady] = useState<boolean>(false);
  const [listOpen, setListOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [savingJpg, setSavingJpg] = useState<boolean>(false);
  const [toast, setToast] = useState<string>("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  // 소전 웹폰트 로드 + 최신 진행 상태 동기화
  useEffect(() => {
    loadSealFontOnce().then((ok) => {
      if (ok) setFontReady(true);
    });
    fetch(`/data/cheonjamun-state.json?_t=${Date.now()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((fresh: CheonjamunState | null) => {
        if (fresh && (fresh.lastSentVerse || fresh.nextVerse)) {
          setState(fresh);
          const freshToday = fresh.lastSentVerse || fresh.nextVerse || 1;
          setCurrentNo(((freshToday - 1) % totalVerses + totalVerses) % totalVerses + 1);
        }
      })
      .catch(() => {
        /* 정적 초기값 유지 */
      });
  }, [totalVerses]);

  const verse = useMemo(
    () => dataset.verses.find((v) => v.no === currentNo) || dataset.verses[0],
    [dataset.verses, currentNo]
  );

  const isTodayVerse = currentNo === todayVerseNo;
  const dateLabel = isTodayVerse
    ? formatDateLabel(state.lastSentDate)
    : `천자문 125절 중 제${verse.no}절`;

  const filteredVerses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return dataset.verses;
    return dataset.verses.filter(
      (v) =>
        String(v.no).includes(q) ||
        v.line1.includes(q) ||
        v.line2.includes(q) ||
        v.reading.toLowerCase().includes(q) ||
        v.quote.toLowerCase().includes(q)
    );
  }, [dataset.verses, searchQuery]);

  const handleDownloadJpg = async () => {
    if (savingJpg) return;
    setSavingJpg(true);
    try {
      const blob = await buildHanjiJpgBlob(verse, totalVerses, dateLabel);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cheonjamun-${String(verse.no).padStart(3, "0")}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`제${verse.no}절 한지 JPG를 저장했습니다!`);
    } catch {
      showToast("이미지 저장 중 오류가 발생했습니다. 다시 시도해 주세요.");
    } finally {
      setSavingJpg(false);
    }
  };

  const handleShareJpg = async () => {
    if (savingJpg) return;
    setSavingJpg(true);
    try {
      const blob = await buildHanjiJpgBlob(verse, totalVerses, dateLabel);
      const fileName = `cheonjamun-${String(verse.no).padStart(3, "0")}.jpg`;
      const file = new File([blob], fileName, { type: "image/jpeg" });

      if (
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `[오늘의 천자문 ${verse.no}/${totalVerses}] ${verse.line1} ${verse.line2}`,
          text: `${verse.line1} ${verse.line2} (${verse.reading}) — ${verse.quote.replace(/\n/g, " ")}`,
          files: [file],
        });
        showToast("공유를 완료했습니다!");
        return;
      }

      // 파일 공유 미지원 브라우저(PC 등)에서는 JPG 저장 + 안내
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("한지 JPG를 저장했습니다! 카카오톡에 바로 올려 보세요.");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      showToast("공유를 준비하는 중 문제가 생겼습니다.");
    } finally {
      setSavingJpg(false);
    }
  };

  const goPrev = () => setCurrentNo((n) => (n <= 1 ? totalVerses : n - 1));
  const goNext = () => setCurrentNo((n) => (n >= totalVerses ? 1 : n + 1));

  return (
    <div className="space-y-4 sm:space-y-6">
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-foreground text-background text-xs sm:text-sm font-bold shadow-xl max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* 상단 절 이동 바 (모바일에서도 균등 3칸 가운데 정렬) */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={goPrev}
          className="min-h-[44px] px-2 rounded-2xl bg-white border border-primary/15 hover:border-[#b83a2d]/40 text-xs sm:text-sm font-bold text-foreground/80 inline-flex items-center justify-center text-center cursor-pointer transition-colors"
        >
          ◀ 이전 절
        </button>
        <button
          type="button"
          onClick={() => setCurrentNo(todayVerseNo)}
          className={`min-h-[44px] px-2 rounded-2xl text-xs sm:text-sm font-black inline-flex items-center justify-center text-center cursor-pointer transition-all ${
            isTodayVerse
              ? "bg-[#b83a2d] text-white shadow-sm"
              : "bg-[#faf6ee] border border-[#b83a2d]/30 text-[#9c2f24] hover:bg-[#b83a2d]/10"
          }`}
        >
          오늘 (제{todayVerseNo}절)
        </button>
        <button
          type="button"
          onClick={goNext}
          className="min-h-[44px] px-2 rounded-2xl bg-white border border-primary/15 hover:border-[#b83a2d]/40 text-xs sm:text-sm font-bold text-foreground/80 inline-flex items-center justify-center text-center cursor-pointer transition-colors"
        >
          다음 절 ▶
        </button>
      </div>

      {/* 메인 한지 카드 (이메일 JPG와 똑같은 디자인 · 모바일에서도 4글자 한 줄 유지!) */}
      <article
        className="relative mx-auto max-w-[640px] rounded-[24px] sm:rounded-[28px] overflow-hidden shadow-md border border-[#d6c5a7]"
        style={{
          background: "linear-gradient(180deg, #faf5e9 0%, #f4ecd9 52%, #f9f3e5 100%)",
        }}
      >
        {/* 상단 붉은 띠 */}
        <div
          className="h-2 w-full"
          style={{
            background: "linear-gradient(90deg, #b83a2d 0%, #cf7f4c 50%, #b83a2d 100%)",
          }}
        />

        <div className="p-3.5 sm:p-6">
          <div className="rounded-[18px] sm:rounded-[22px] border border-[#b83a2d]/28 p-3.5 sm:p-6 space-y-4 sm:space-y-5">
            {/* 카드 헤더 */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#b83a2d]/15">
              <span className="text-xs sm:text-sm font-serif font-bold text-[#7d6247] whitespace-nowrap">
                篆 하루 한 절 · 소전체 천자문
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {isTodayVerse && (
                  <span className="px-2 py-0.5 rounded-full bg-[#b83a2d] text-white text-[11px] font-bold whitespace-nowrap">
                    오늘의 절
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-[#b83a2d]/12 text-[#9c2f24] text-xs font-bold whitespace-nowrap">
                  제{verse.no}절 / {totalVerses}절
                </span>
              </div>
            </div>

            {/* 1. 소전체 8글자 (모바일에서도 정확히 4글자 × 2줄 고정!) */}
            <div className="rounded-2xl bg-white/50 border border-[#b83a2d]/15 px-2 sm:px-5 py-4 sm:py-6 space-y-3 sm:space-y-4">
              <div className="grid grid-cols-4 gap-1 sm:gap-3 place-items-center">
                {verse.chars.slice(0, 4).map((c) => (
                  <SealGlyphView key={c.ch} item={c} fontReady={fontReady} />
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1 sm:gap-3 place-items-center">
                {verse.chars.slice(4, 8).map((c) => (
                  <SealGlyphView key={c.ch} item={c} fontReady={fontReady} />
                ))}
              </div>
            </div>

            {/* 2. 해서체 원문 + 독음 + 8글자 훈음 표 */}
            <div className="text-center space-y-3">
              <div>
                <h2
                  className="font-serif font-bold text-[#1c1814] text-2xl sm:text-4xl tracking-[0.14em] whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
                >
                  {verse.line1} · {verse.line2}
                </h2>
                <p
                  className="mt-1 font-serif font-bold text-[#6d553e] text-sm sm:text-lg tracking-[0.12em] whitespace-nowrap"
                  style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
                >
                  {verse.reading}
                </p>
              </div>

              <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 pt-1">
                {verse.chars.map((c) => (
                  <div
                    key={c.ch}
                    className="rounded-xl bg-white/80 border border-[#b83a2d]/15 py-2 sm:py-2.5 px-1 text-center"
                  >
                    <div
                      className="font-serif font-bold text-[#1c1814] text-lg sm:text-2xl leading-tight"
                      style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
                    >
                      {c.ch}
                    </div>
                    <div className="mt-1 text-[11px] sm:text-xs font-bold text-[#5e4b3a] whitespace-nowrap">
                      {c.hun} <span className="text-[#9c2f24]">{c.eum}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 3. 오늘의 풀이 */}
            <div className="pt-4 border-t border-[#b83a2d]/20 space-y-3 text-center">
              <p
                className="font-serif font-bold text-[#231b14] text-base sm:text-xl leading-relaxed break-keep whitespace-pre-line"
                style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
              >
                “{verse.quote}”
              </p>
              <div className="rounded-2xl bg-[#b83a2d]/[0.06] border border-[#b83a2d]/15 px-3.5 sm:px-5 py-3 sm:py-4 text-xs sm:text-sm text-[#3f3328] leading-relaxed break-keep whitespace-pre-line">
                {verse.comment}
              </div>
            </div>

            {/* 4. 하단 안내 + 전서체 직인 瞑想家印 */}
            <div className="pt-3.5 border-t border-[#b83a2d]/15 flex items-center justify-between gap-3">
              <div className="text-left space-y-0.5 min-w-0">
                <div className="text-[11px] sm:text-xs font-bold text-[#826b54] truncate">
                  {dateLabel}
                </div>
                <div className="text-xs sm:text-sm font-serif font-bold text-[#4f3d2d] truncate">
                  참농꾼 · 하루 한 절 소전체 천자문
                </div>
              </div>

              {/* 전통 우→좌 세로 배열: 오른쪽(瞑·想), 왼쪽(家·印) */}
              <div
                aria-label="瞑想家印 직인"
                title="瞑想家印 (명상가인)"
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-[#b8291e] p-1 grid grid-cols-2 grid-rows-2 place-items-center shrink-0 select-none"
                style={{
                  boxShadow: "inset 0 0 0 2px rgba(248, 242, 228, 0.55)",
                }}
              >
                {(["家", "瞑", "印", "想"] as const).map((ch) => (
                  <span
                    key={ch}
                    className="leading-none text-[#f8f2e4] flex items-center justify-center"
                    style={{
                      fontFamily: fontReady
                        ? `"${SEAL_WEBFONT_NAME}", serif`
                        : 'var(--font-serif-stack, "Chamnong Serif", serif)',
                      fontSize: fontReady ? "20px" : "15px",
                      fontWeight: fontReady ? 400 : 700,
                    }}
                  >
                    {fontReady ? hexToChar(STAMP_SEALS[ch]) : ch}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* 공유 · JPG 저장 · 전체 125절 목록 버튼 (모바일 균등 3칸 가운데 정렬) */}
      <div className="max-w-[640px] mx-auto grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={savingJpg}
          onClick={handleShareJpg}
          className="min-h-[44px] px-2 rounded-2xl bg-[#FEE500] hover:bg-[#F7DC00] text-[#191919] border border-[#E5CE00]/60 text-xs sm:text-sm font-black inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
        >
          {savingJpg ? "준비 중…" : "💬 카톡 공유"}
        </button>
        <button
          type="button"
          disabled={savingJpg}
          onClick={handleDownloadJpg}
          className="min-h-[44px] px-2 rounded-2xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
        >
          {savingJpg ? "생성 중…" : "📸 JPG 저장"}
        </button>
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          className={`min-h-[44px] px-2 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center text-center cursor-pointer transition-colors ${
            listOpen
              ? "bg-foreground text-white border-foreground"
              : "bg-white text-foreground/80 border-primary/15 hover:bg-primary/5"
          }`}
        >
          📚 125절 {listOpen ? "▲" : "▾"}
        </button>
      </div>

      {/* 125절 전체 찾아보기 서랍 */}
      {listOpen && (
        <section className="max-w-[640px] mx-auto rounded-3xl bg-white border border-primary/15 p-4 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-foreground">
              📚 천자문 전체 125절 (1,000자) 찾아보기
            </h3>
            <span className="text-xs text-foreground/55 font-semibold">
              누르면 해당 절을 바로 볼 수 있어요
            </span>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="절 번호(예: 12), 한자(예: 天), 음(예: 천지)으로 검색..."
            className="w-full px-3.5 py-2.5 rounded-2xl border border-primary/20 bg-background text-xs sm:text-sm focus:outline-none focus:border-[#b83a2d]"
          />
          <div className="max-h-[340px] overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-0.5">
            {filteredVerses.map((v) => {
              const active = v.no === currentNo;
              const isToday = v.no === todayVerseNo;
              return (
                <button
                  key={v.no}
                  type="button"
                  onClick={() => {
                    setCurrentNo(v.no);
                    setListOpen(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? "bg-[#faf6ee] border-[#b83a2d] ring-1 ring-[#b83a2d]/30"
                      : "bg-background/60 border-primary/10 hover:border-[#b83a2d]/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-[#9c2f24]">
                      제{v.no}절
                    </span>
                    {isToday && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#b83a2d] text-white text-[10px] font-bold">
                        오늘
                      </span>
                    )}
                  </div>
                  <div className="font-serif font-bold text-sm text-foreground mt-0.5">
                    {v.line1} · {v.line2}
                  </div>
                  <div className="text-xs text-foreground/60 truncate">
                    {v.reading}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 안내 및 연관 소전 도구 링크 */}
      <section className="max-w-[640px] mx-auto p-4 sm:p-5 rounded-3xl bg-primary/[0.03] border border-primary/10 text-xs text-foreground/65 leading-relaxed space-y-2">
        <div className="font-bold text-foreground/85 flex items-center justify-between flex-wrap gap-2">
          <span>🌅 평일 아침 6시 30분 · 하루 한 절 천자문</span>
          <div className="flex items-center gap-3">
            <Link href="/sojeon-keyboard" className="text-[#9c2f24] hover:underline font-bold">
              ⌨️ 소전 키보드 →
            </Link>
            <Link href="/haru-sojeon" className="text-primary hover:underline font-bold">
              篆 하루소전 81자 →
            </Link>
          </div>
        </div>
        <p>
          • <strong>매주 월~금 오전 6시 30분(대한민국 공휴일·대체공휴일 제외)</strong>에 8글자씩 순서대로 새 절이 올라오며, 구독 이메일로도 같은 한지 JPG 카드가 배달됩니다.
        </p>
        <p>
          • <strong>소전체 글꼴 출처</strong>: 開元小篆(SIL OFL 1.1), 崇羲篆體(《說文解字》, 中央研究院 小學堂, CC BY-ND 3.0 TW).
        </p>
      </section>
    </div>
  );
}
