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
          color: "#1a2a24",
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
        color: "#1a2a24",
      }}
    >
      {item.ch}
    </span>
  );
}

// 브라우저 캔버스에서 이메일과 동일한 1080×1440 모던 미니멀 갤러리 카드 JPG 생성 (모바일·톡 저장/공유용)
async function buildCardJpgBlob(
  verse: CheonjaVerse,
  totalVerses: number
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

  const FOREST = "#2d5a4c";
  const INK = "#1a2a24";
  const SAGE_BG = "#f4f7f2";
  const SAND_INK = "#97682f";
  const GRAY = "#6e7a74";
  const LINE = "#e0e6e0";
  const BLOCK_LINE = "#d7e0d7";
  const BODY_INK = "#404e46";

  const serifFont =
    '"Chamnong Serif", "Chamnong Hanja", "Chamnong Hanja Ext", "Chamnong Hanja Rare", "Batang", serif';
  const sealFont = `"${SEAL_WEBFONT_NAME}", serif`;

  // 1) 순백 바탕
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  // 낱말 단위로 먼저 줄바꿈하고, 한 낱말이 한 줄을 넘을 때만 글자 단위로 끊는다.
  const wrapLines = (text: string, maxWidth: number) => {
    const out: string[] = [];
    text.split("\n").forEach((para) => {
      let line = "";
      para.split(" ").forEach((word) => {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width <= maxWidth) {
          line = candidate;
          return;
        }
        if (line) {
          out.push(line);
          line = "";
        }
        let cur = "";
        for (const ch of word) {
          if (ctx.measureText(cur + ch).width > maxWidth && cur) {
            out.push(cur);
            cur = ch;
          } else {
            cur += ch;
          }
        }
        line = cur;
      });
      if (line) out.push(line);
    });
    return out;
  };

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // 2) 상단 미니멀 헤더 — 큰 절 번호 + 제목 + 날짜 없는 안내
  ctx.fillStyle = FOREST;
  ctx.font = `700 56px ${serifFont}`;
  ctx.fillText(String(verse.no).padStart(3, "0"), 80, 96);

  ctx.fillStyle = INK;
  ctx.font = `700 24px ${serifFont}`;
  ctx.fillText("하루 한 절 소전체 천자문", 210, 88);

  ctx.fillStyle = GRAY;
  ctx.font = `400 21px ${serifFont}`;
  ctx.fillText(`총 ${totalVerses}절 중 제${verse.no}절 · 평일 아침 배달`, 210, 122);

  ctx.fillStyle = LINE;
  ctx.fillRect(80, 165, W - 160, 2);

  // 3) 4자 블록 2개 (01 / 02)
  const readings = verse.reading.split("·");
  const read1 = (readings[0] || "").trim();
  const read2 = (readings[1] || "").trim();
  const blocks = [
    { chars: verse.chars.slice(0, 4), line: verse.line1, read: read1 },
    { chars: verse.chars.slice(4, 8), line: verse.line2, read: read2 },
  ];

  blocks.forEach((block, i) => {
    const by0 = 200 + i * 340;
    drawRoundRect(80, by0, W - 160, 308, 24);
    ctx.fillStyle = SAGE_BG;
    ctx.fill();

    // 블록 헤더: 01  天地玄黃  ·  천지현황
    const headY = by0 + 44;
    let cursor = 112;
    ctx.textAlign = "left";
    ctx.fillStyle = FOREST;
    ctx.font = `700 22px ${serifFont}`;
    const noText = `0${i + 1}`;
    ctx.fillText(noText, cursor, headY);
    cursor += ctx.measureText(noText).width + 16;

    ctx.font = `700 27px ${serifFont}`;
    ctx.fillText(block.line, cursor, headY);
    cursor += ctx.measureText(block.line).width + 16;

    ctx.fillStyle = "#7f9a8c";
    ctx.font = `700 26px ${serifFont}`;
    ctx.fillText("·", cursor, headY);
    cursor += ctx.measureText("·").width + 16;

    ctx.fillStyle = FOREST;
    ctx.font = `400 25px ${serifFont}`;
    ctx.fillText(block.read, cursor, headY);

    ctx.fillStyle = BLOCK_LINE;
    ctx.fillRect(112, by0 + 67, W - 224, 1);

    // 4열 고정: 소전체 → 해서체 → 훈음
    const cellW = (W - 224) / 4;
    block.chars.forEach((c, idx) => {
      const cx = 112 + idx * cellW + cellW / 2;
      ctx.textAlign = "center";

      const sealChar = hexToChar(c.sealHex);
      ctx.fillStyle = INK;
      if (sealChar) {
        ctx.font = `400 120px ${sealFont}`;
        ctx.fillText(sealChar, cx, by0 + 146);
      } else {
        ctx.font = `700 100px ${serifFont}`;
        ctx.fillText(c.ch, cx, by0 + 146);
      }

      ctx.fillStyle = FOREST;
      ctx.font = `700 36px ${serifFont}`;
      ctx.fillText(c.ch, cx, by0 + 238);

      ctx.fillStyle = SAND_INK;
      ctx.font = `400 21px ${serifFont}`;
      ctx.fillText(`${c.hun} ${c.eum}`, cx, by0 + 274);
    });
  });

  // 4) 해설 — 왼쪽 세로 포레스트 그린 바 + 인용 + 본문
  const bodyTop = 892;
  ctx.fillStyle = FOREST;
  ctx.fillRect(84, bodyTop + 2, 8, 94);

  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  ctx.font = `700 31px ${serifFont}`;
  const quoteLines = wrapLines(`“${verse.quote}”`, W - 84 - 104 - 38);
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, 122, bodyTop + 27 + i * 47);
  });

  ctx.fillStyle = BODY_INK;
  ctx.font = `400 25px ${serifFont}`;
  const commentStart = bodyTop + 27 + quoteLines.length * 47 + 16;
  const commentLines = wrapLines(verse.comment, W - 84 - 104 - 38);
  commentLines.slice(0, 6).forEach((line, i) => {
    ctx.fillText(line, 122, commentStart + i * 42);
  });

  // 5) 하단 미니멀 푸터 — 날짜 없음 + 瞑想家印 직인
  ctx.fillStyle = LINE;
  ctx.fillRect(80, 1272, W - 160, 2);

  ctx.textAlign = "left";
  ctx.fillStyle = FOREST;
  ctx.font = `700 24px ${serifFont}`;
  ctx.fillText("참농꾼 · chamnongkkun.com", 80, 1304);

  ctx.fillStyle = GRAY;
  ctx.font = `400 21px ${serifFont}`;
  ctx.fillText("하루 한 절 소전체 천자문", 80, 1338);

  // 직인 瞑想家印 (전통 우→좌 세로 배열: 윗줄 家·瞑, 아랫줄 印·想)
  const stampSize = 92;
  const sx = W - 80 - stampSize;
  const sy = 1286;
  drawRoundRect(sx, sy, stampSize, stampSize, 10);
  ctx.fillStyle = "#a62c24";
  ctx.fill();
  drawRoundRect(sx + 4, sy + 4, stampSize - 8, stampSize - 8, 8);
  ctx.strokeStyle = "rgba(248, 242, 228, 0.55)";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#f8f2e4";
  ctx.font = `400 36px ${sealFont}`;
  const half = stampSize / 2;
  ctx.fillText(hexToChar(STAMP_SEALS.家), sx + half / 2, sy + half / 2);
  ctx.fillText(hexToChar(STAMP_SEALS.瞑), sx + half + half / 2, sy + half / 2);
  ctx.fillText(hexToChar(STAMP_SEALS.印), sx + half / 2, sy + half + half / 2);
  ctx.fillText(hexToChar(STAMP_SEALS.想), sx + half + half / 2, sy + half + half / 2);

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
      const blob = await buildCardJpgBlob(verse, totalVerses);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cheonjamun-${String(verse.no).padStart(3, "0")}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`제${verse.no}절 카드 JPG를 저장했습니다!`);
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
      const blob = await buildCardJpgBlob(verse, totalVerses);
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
      showToast("카드 JPG를 저장했습니다! 카카오톡에 바로 올려 보세요.");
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
          className="min-h-[44px] px-2 rounded-2xl bg-white border border-[#e0e6e0] hover:border-[#2d5a4c]/45 text-xs sm:text-sm font-bold text-[#404e46] inline-flex items-center justify-center text-center cursor-pointer transition-colors"
        >
          ◀ 이전 절
        </button>
        <button
          type="button"
          onClick={() => setCurrentNo(todayVerseNo)}
          className={`min-h-[44px] px-2 rounded-2xl text-xs sm:text-sm font-black inline-flex items-center justify-center text-center cursor-pointer transition-all ${
            isTodayVerse
              ? "bg-[#2d5a4c] text-white shadow-sm"
              : "bg-[#f4f7f2] border border-[#d7e0d7] text-[#2d5a4c] hover:bg-[#2d5a4c]/10"
          }`}
        >
          오늘 (제{todayVerseNo}절)
        </button>
        <button
          type="button"
          onClick={goNext}
          className="min-h-[44px] px-2 rounded-2xl bg-white border border-[#e0e6e0] hover:border-[#2d5a4c]/45 text-xs sm:text-sm font-bold text-[#404e46] inline-flex items-center justify-center text-center cursor-pointer transition-colors"
        >
          다음 절 ▶
        </button>
      </div>

      {/* 메인 갤러리 카드 (이메일 JPG와 동일한 모던 미니멀 디자인 · 모바일에서도 4글자 한 줄 유지!) */}
      <article className="relative mx-auto max-w-[640px] rounded-[22px] sm:rounded-[26px] overflow-hidden bg-white border border-[#e0e6e0] shadow-sm">
        <div className="p-5 sm:p-8">
          {/* 카드 헤더 — 큰 절 번호 + 제목 + 날짜 없는 안내 */}
          <div className="flex items-end gap-3 sm:gap-4">
            <span className="text-4xl sm:text-5xl font-black leading-none text-[#2d5a4c] tracking-tight">
              {String(verse.no).padStart(3, "0")}
            </span>
            <div className="flex flex-col gap-1 pb-0.5 min-w-0">
              <span className="text-sm sm:text-base font-bold text-[#1a2a24] truncate">
                하루 한 절 소전체 천자문
              </span>
              <span className="text-xs sm:text-sm text-[#6e7a74] truncate">
                총 {totalVerses}절 중 제{verse.no}절 · 평일 아침 배달
              </span>
            </div>
          </div>
          <div className="mt-4 sm:mt-5 h-px bg-[#e0e6e0]" />

          {/* 4자 블록 01 / 02 — 소전체 → 해서체 → 훈음 */}
          <div className="mt-4 sm:mt-6 space-y-3.5 sm:space-y-5">
            {[
              {
                chars: verse.chars.slice(0, 4),
                line: verse.line1,
                read: (verse.reading.split("·")[0] || "").trim(),
              },
              {
                chars: verse.chars.slice(4, 8),
                line: verse.line2,
                read: (verse.reading.split("·")[1] || "").trim(),
              },
            ].map((block, bIdx) => (
              <div
                key={bIdx}
                className="rounded-2xl bg-[#f4f7f2] px-2.5 pt-3 pb-3.5 sm:px-6 sm:pt-4 sm:pb-5"
              >
                <div className="flex items-baseline gap-1.5 sm:gap-2 pb-2.5 border-b border-[#d7e0d7]">
                  <span className="text-[11px] sm:text-xs font-bold tracking-[0.12em] text-[#2d5a4c]">
                    0{bIdx + 1}
                  </span>
                  <span className="text-sm sm:text-base font-bold tracking-[0.1em] text-[#2d5a4c]">
                    {block.line}
                  </span>
                  <span className="text-[#7f9a8c]">·</span>
                  <span className="text-[11px] sm:text-sm text-[#2d5a4c] truncate">
                    {block.read}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-0 pt-2">
                  {block.chars.map((c) => (
                    <div
                      key={c.ch}
                      className="flex flex-col items-center text-center min-w-0"
                    >
                      <SealGlyphView
                        item={c}
                        fontReady={fontReady}
                        sizeClass="text-[38px] sm:text-[58px] h-[52px] sm:h-[80px]"
                      />
                      <div
                        className="mt-0.5 font-serif font-bold text-sm sm:text-xl leading-tight text-[#2d5a4c]"
                        style={{
                          fontFamily:
                            'var(--font-serif-stack, "Chamnong Serif", serif)',
                        }}
                      >
                        {c.ch}
                      </div>
                      <div className="mt-1 text-[10px] sm:text-xs text-[#97682f] whitespace-nowrap">
                        {c.hun} {c.eum}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* 해설 — 왼쪽 세로 포레스트 그린 바 + 인용 + 본문 */}
          <div className="mt-5 sm:mt-7">
            <p
              className="border-l-4 border-[#2d5a4c] pl-3.5 sm:pl-4 font-serif font-bold text-[#1a2a24] text-[15px] sm:text-lg leading-relaxed break-keep whitespace-pre-line"
              style={{
                fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
              }}
            >
              “{verse.quote}”
            </p>
            <p className="mt-3.5 sm:mt-4 pl-4 sm:pl-[30px] text-xs sm:text-sm text-[#404e46] leading-relaxed break-keep whitespace-pre-line">
              {verse.comment}
            </p>
          </div>

          {/* 하단 미니멀 푸터 — 날짜 없음 + 전서체 직인 瞑想家印 */}
          <div className="mt-6 sm:mt-7 pt-3.5 sm:pt-4 border-t border-[#e0e6e0] flex items-center justify-between gap-3">
            <div className="text-left min-w-0">
              <div className="text-xs sm:text-sm font-bold text-[#2d5a4c] truncate">
                참농꾼 · chamnongkkun.com
              </div>
              <div className="mt-1 text-[11px] sm:text-xs text-[#6e7a74] truncate">
                하루 한 절 소전체 천자문
              </div>
            </div>

            {/* 전통 우→좌 세로 배열: 윗줄 家·瞑, 아랫줄 印·想 */}
            <div
              aria-label="瞑想家印 직인"
              title="瞑想家印 (명상가인)"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-[#a62c24] p-1 grid grid-cols-2 grid-rows-2 place-items-center shrink-0 select-none"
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
          className="min-h-[44px] px-2 rounded-2xl bg-[#2d5a4c] hover:bg-[#244a3e] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center text-center cursor-pointer disabled:opacity-50"
        >
          {savingJpg ? "생성 중…" : "📸 JPG 저장"}
        </button>
        <button
          type="button"
          onClick={() => setListOpen((v) => !v)}
          className={`min-h-[44px] px-2 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center text-center cursor-pointer transition-colors ${
            listOpen
              ? "bg-[#2d5a4c] text-white border-[#2d5a4c]"
              : "bg-white text-[#2d5a4c] border-[#e0e6e0] hover:bg-[#f4f7f2]"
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
            className="w-full px-3.5 py-2.5 rounded-2xl border border-[#e0e6e0] bg-background text-xs sm:text-sm focus:outline-none focus:border-[#2d5a4c]"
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
                      ? "bg-[#f4f7f2] border-[#2d5a4c] ring-1 ring-[#2d5a4c]/30"
                      : "bg-background/60 border-[#e0e6e0] hover:border-[#2d5a4c]/45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-black text-[#2d5a4c]">
                      제{v.no}절
                    </span>
                    {isToday && (
                      <span className="px-1.5 py-0.5 rounded-full bg-[#2d5a4c] text-white text-[10px] font-bold">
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
            <Link href="/sojeon-keyboard" className="text-[#2d5a4c] hover:underline font-bold">
              ⌨️ 소전 키보드 →
            </Link>
            <Link href="/haru-sojeon" className="text-primary hover:underline font-bold">
              篆 하루소전 81자 →
            </Link>
          </div>
        </div>
        <p>
          • <strong>매주 월~금 오전 6시 30분(대한민국 공휴일·대체공휴일 제외)</strong>에 8글자씩 순서대로 새 절이 올라오며, 구독 이메일로도 같은 갤러리 카드 JPG가 배달됩니다.
        </p>
        <p>
          • <strong>소전체 글꼴 출처</strong>: 開元小篆(SIL OFL 1.1), 崇羲篆體(《說文解字》, 中央研究院 小學堂, CC BY-ND 3.0 TW).
        </p>
      </section>
    </div>
  );
}
