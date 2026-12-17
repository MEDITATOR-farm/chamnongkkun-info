"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { CheonjaVerse, CheonjamunState } from "./CheonjamunClient";

const SEAL_WEBFONT_NAME = "KaiyuanSmallSealWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";

const STAMP_SEALS = {
  家: "3E4A8",
  瞑: "3D9DB",
  印: "3EA10",
  想: "3EE6C",
};

function hexToChar(hex: string | null): string {
  if (!hex) return "";
  try {
    return String.fromCodePoint(parseInt(hex, 16));
  } catch {
    return "";
  }
}

export default function HomeCheonjamunCard({
  verses,
  initialState,
}: {
  verses: CheonjaVerse[];
  initialState: CheonjamunState;
}) {
  const [state, setState] = useState<CheonjamunState>(initialState);
  const [fontReady, setFontReady] = useState(false);

  // 브라우저에서 소전체 폰트 로드
  useEffect(() => {
    if (typeof window === "undefined" || typeof FontFace === "undefined") return;
    let alive = true;
    const already = Array.from(document.fonts).some(
      (f) => f.family === SEAL_WEBFONT_NAME && f.status === "loaded"
    );
    const readyPromise = already
      ? Promise.resolve(true)
      : new FontFace(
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

    readyPromise.then((ok) => {
      if (alive && ok) setFontReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // 매일 아침 6시 30분 발송 후 업데이트된 최신 절 번호를 자동 반영
  useEffect(() => {
    let alive = true;
    fetch(`/data/cheonjamun-state.json?t=${Date.now()}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((fresh: CheonjamunState | null) => {
        if (alive && fresh && typeof fresh.nextVerse === "number") {
          setState(fresh);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const total = verses.length || 125;
  const activeNo = Math.min(
    Math.max(1, state.lastSentVerse || state.nextVerse || 1),
    total
  );
  const verse = verses[activeNo - 1] || verses[0];
  if (!verse) return null;

  const readings = verse.reading.split("·");
  const blocks = [
    {
      chars: verse.chars.slice(0, 4),
      line: verse.line1,
      read: (readings[0] || "").trim(),
    },
    {
      chars: verse.chars.slice(4, 8),
      line: verse.line2,
      read: (readings[1] || "").trim(),
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#e0e6e0] bg-white shadow-sm">
      <div className="p-5 sm:p-7">
        {/* 상단 미니멀 헤더 — 큰 절 번호 + 제목 + 날짜 없는 안내 */}
        <div className="flex items-end gap-3 sm:gap-4">
          <span className="text-3xl sm:text-4xl font-black leading-none text-[#2d5a4c] tracking-tight">
            {String(verse.no).padStart(3, "0")}
          </span>
          <div className="flex flex-col gap-1 pb-0.5 min-w-0">
            <span className="text-xs sm:text-sm font-bold text-[#1a2a24] truncate">
              하루 한 절 소전체 천자문
            </span>
            <span className="text-[11px] sm:text-xs text-[#6e7a74] truncate">
              총 {total}절 중 제{verse.no}절 · 평일 아침 배달
            </span>
          </div>
        </div>
        <div className="mt-3.5 sm:mt-4 h-px bg-[#e0e6e0]" />

        {/* 4자 블록 01 / 02 — 소전체 → 해서체 → 훈음 */}
        <div className="mt-3.5 sm:mt-4 space-y-3 sm:space-y-3.5">
          {blocks.map((block, bIdx) => (
            <div
              key={bIdx}
              className="rounded-2xl bg-[#f4f7f2] px-2.5 pt-2.5 pb-3 sm:px-4 sm:pt-3 sm:pb-3.5"
            >
              <div className="flex items-baseline gap-1.5 sm:gap-2 pb-2 border-b border-[#d7e0d7]">
                <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.12em] text-[#2d5a4c]">
                  0{bIdx + 1}
                </span>
                <span className="text-xs sm:text-sm font-bold tracking-[0.1em] text-[#2d5a4c]">
                  {block.line}
                </span>
                <span className="text-[#7f9a8c]">·</span>
                <span className="text-[10px] sm:text-xs text-[#2d5a4c] truncate">
                  {block.read}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-0 pt-1.5">
                {block.chars.map((item) => {
                  const sealGlyph =
                    fontReady && item.sealHex ? hexToChar(item.sealHex) : "";
                  return (
                    <div
                      key={item.ch}
                      className="flex flex-col items-center text-center min-w-0"
                    >
                      <span
                        className="leading-none select-none"
                        style={{
                          fontFamily: sealGlyph
                            ? `"${SEAL_WEBFONT_NAME}", serif`
                            : "var(--font-serif-stack, serif)",
                          fontSize: "clamp(30px, 8vw, 46px)",
                          color: "#1a2a24",
                          lineHeight: 1.15,
                        }}
                      >
                        {sealGlyph || item.ch}
                      </span>
                      <span className="mt-0.5 text-xs sm:text-base font-bold leading-tight text-[#2d5a4c]">
                        {item.ch}
                      </span>
                      <span className="mt-0.5 text-[10px] sm:text-[11px] text-[#97682f] whitespace-nowrap">
                        {item.hun} {item.eum}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* 해설 — 왼쪽 세로 포레스트 그린 바 */}
        <div className="mt-4 sm:mt-5">
          <p
            className="border-l-4 border-[#2d5a4c] pl-3 font-serif font-bold text-[#1a2a24] text-[13px] sm:text-base leading-relaxed break-keep whitespace-pre-line"
            style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
          >
            “{verse.quote}”
          </p>
          <p className="mt-2.5 pl-3.5 text-[11px] sm:text-sm text-[#404e46] leading-relaxed break-keep line-clamp-2">
            {verse.comment}
          </p>
        </div>

        {/* 하단 미니멀 푸터 — 날짜 없음 + 직인 + 버튼 */}
        <div className="mt-4 sm:mt-5 pt-3 border-t border-[#e0e6e0] flex flex-wrap items-center justify-between gap-3">
          <div className="text-left min-w-0">
            <div className="text-[11px] sm:text-xs font-bold text-[#2d5a4c] truncate">
              참농꾼 · chamnongkkun.com
            </div>
            <div className="mt-0.5 text-[10px] sm:text-[11px] text-[#6e7a74] truncate">
              하루 한 절 소전체 천자문
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* 전통 우→좌 세로 배열: 윗줄 家·瞑, 아랫줄 印·想 */}
            <div
              aria-label="瞑想家印 직인"
              title="瞑想家印 (명상가인)"
              className="w-9 h-9 rounded-md bg-[#a62c24] p-1 grid grid-cols-2 grid-rows-2 place-items-center shrink-0 select-none"
              style={{ boxShadow: "inset 0 0 0 2px rgba(248, 242, 228, 0.55)" }}
            >
              {(["家", "瞑", "印", "想"] as const).map((ch) => (
                <span
                  key={ch}
                  className="leading-none text-[#f8f2e4] flex items-center justify-center"
                  style={{
                    fontFamily: fontReady
                      ? `"${SEAL_WEBFONT_NAME}", serif`
                      : 'var(--font-serif-stack, "Chamnong Serif", serif)',
                    fontSize: fontReady ? "13px" : "10px",
                    fontWeight: fontReady ? 400 : 700,
                  }}
                >
                  {fontReady ? hexToChar(STAMP_SEALS[ch]) : ch}
                </span>
              ))}
            </div>

            <Link
              href="/cheonjamun"
              className="inline-flex items-center justify-center text-center px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] shadow-sm"
              style={{ background: "#2d5a4c" }}
            >
              카드 · JPG 보기 →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
