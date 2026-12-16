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

  const row1 = verse.chars.slice(0, 4);
  const row2 = verse.chars.slice(4, 8);

  return (
    <div
      className="relative overflow-hidden rounded-2xl sm:rounded-3xl border shadow-md"
      style={{
        background:
          "linear-gradient(165deg, #fbf6ea 0%, #f5ecda 55%, #efe3cb 100%)",
        borderColor: "rgba(154, 42, 42, 0.28)",
      }}
    >
      {/* 상단 주홍·금선 장식 바 */}
      <div
        className="h-1.5 w-full"
        style={{
          background:
            "linear-gradient(90deg, #9a2a2a 0%, #c8a263 50%, #9a2a2a 100%)",
        }}
      />

      <div className="p-5 sm:p-7">
        {/* 상단 배지 줄 */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center justify-center text-center px-2.5 py-1 rounded-full text-xs font-extrabold tracking-wide"
              style={{
                background: "rgba(154, 42, 42, 0.1)",
                color: "#8f2424",
                border: "1px solid rgba(154, 42, 42, 0.25)",
              }}
            >
              📜 오늘의 천자문 · 제{verse.no}절 / {total}절
            </span>
          </div>
          <span
            className="text-[11px] sm:text-xs font-bold tracking-wide"
            style={{ color: "#7a6650" }}
          >
            {state.lastSentDate
              ? `${state.lastSentDate} 발행 · 평일 06:30`
              : "평일 아침 6:30 발행"}
          </span>
        </div>

        {/* 본문: 좌측 소전체 4×2 카드 + 우측 해서체·해설 */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* 소전체 8글자 (첫 줄 4자 + 둘째 줄 4자 고정) */}
          <div
            className="md:col-span-6 rounded-xl p-3.5 sm:p-4 border"
            style={{
              background: "rgba(255, 252, 244, 0.72)",
              borderColor: "rgba(154, 42, 42, 0.2)",
            }}
          >
            {[row1, row2].map((row, rowIdx) => (
              <div
                key={rowIdx}
                className={`grid grid-cols-4 gap-1.5 sm:gap-2 ${
                  rowIdx === 0 ? "mb-2" : ""
                }`}
              >
                {row.map((item, colIdx) => {
                  const sealGlyph =
                    fontReady && item.sealHex ? hexToChar(item.sealHex) : "";
                  return (
                    <div
                      key={`${rowIdx}-${colIdx}`}
                      className="flex flex-col items-center justify-center rounded-lg py-2 px-1 border"
                      style={{
                        background: "rgba(255, 253, 248, 0.9)",
                        borderColor: "rgba(180, 154, 114, 0.3)",
                      }}
                    >
                      <span
                        className="leading-none select-none"
                        style={{
                          fontFamily: sealGlyph
                            ? `"${SEAL_WEBFONT_NAME}", serif`
                            : "var(--font-nanum-myeongjo), serif",
                          fontSize: "clamp(28px, 6.2vw, 40px)",
                          color: "#1e1a16",
                        }}
                      >
                        {sealGlyph || item.ch}
                      </span>
                      <span
                        className="mt-1 text-[10px] sm:text-[11px] font-bold leading-tight text-center truncate w-full"
                        style={{ color: "#6d5943" }}
                      >
                        {item.hun} {item.eum}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* 해서체 원문 · 음독 · 풀이 */}
          <div className="md:col-span-6 flex flex-col justify-between text-center md:text-left">
            <div>
              <p
                className="text-xl sm:text-2xl font-black tracking-[0.12em]"
                style={{
                  fontFamily: "var(--font-nanum-myeongjo), serif",
                  color: "#1f1b18",
                }}
              >
                {verse.line1} · {verse.line2}
              </p>
              <p
                className="mt-1 text-sm sm:text-base font-bold tracking-wider"
                style={{ color: "#8f2424" }}
              >
                {verse.reading}
              </p>

              <p
                className="mt-3 text-sm sm:text-[15px] font-bold leading-relaxed"
                style={{
                  fontFamily: "var(--font-nanum-myeongjo), serif",
                  color: "#2b241d",
                }}
              >
                “{verse.quote}”
              </p>
              <p
                className="mt-1.5 text-xs sm:text-sm leading-relaxed line-clamp-2"
                style={{ color: "#5c4d3c" }}
              >
                {verse.comment}
              </p>
            </div>

            {/* 하단: 瞑想家印 직인 + 자세히 보기 버튼 */}
            <div className="mt-4 pt-3 border-t flex items-center justify-between gap-3"
              style={{ borderColor: "rgba(154, 42, 42, 0.16)" }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="grid grid-cols-2 grid-rows-2 items-center justify-items-center w-9 h-9 rounded-[4px] border-2 shrink-0 select-none"
                  style={{
                    borderColor: "#a82424",
                    color: "#a82424",
                    background: "rgba(168, 36, 36, 0.04)",
                    fontFamily: fontReady
                      ? `"${SEAL_WEBFONT_NAME}", serif`
                      : "var(--font-nanum-myeongjo), serif",
                    fontSize: "13px",
                    lineHeight: 1,
                  }}
                  title="瞑想家印"
                >
                  <span>{fontReady ? hexToChar(STAMP_SEALS.家) : "家"}</span>
                  <span>{fontReady ? hexToChar(STAMP_SEALS.瞑) : "瞑"}</span>
                  <span>{fontReady ? hexToChar(STAMP_SEALS.印) : "印"}</span>
                  <span>{fontReady ? hexToChar(STAMP_SEALS.想) : "想"}</span>
                </div>
                <span
                  className="text-[11px] font-bold hidden sm:inline"
                  style={{ color: "#7a6650" }}
                >
                  참농꾼 한지 서예 카드
                </span>
              </div>

              <Link
                href="/cheonjamun"
                className="inline-flex items-center justify-center text-center px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-extrabold text-white transition-all hover:opacity-90 active:scale-[0.98] shadow-sm"
                style={{ background: "#9a2a2a" }}
              >
                한지 카드 · JPG 보기 →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
