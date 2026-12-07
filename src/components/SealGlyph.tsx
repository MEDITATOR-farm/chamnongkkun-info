"use client";

import React, { useState } from "react";

export type SealGlyphData =
  | { type: "sw"; p: number; k: number }
  | { type: "svg"; code: string; hex: string }
  | null;

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";
const SVG_BASES = [
  "https://cdn.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
  "https://fastly.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
];

interface SealGlyphProps {
  glyph: SealGlyphData;
  label: string;
  size?: number;
  tone?: "ink" | "seal-red" | "light";
  fallbackImg?: string | null;
  className?: string;
}

/**
 * meditator-farm.github.io/sojeon 과 동일한 소전(小篆) 그림/글꼴을 렌더링합니다.
 * - 1순위: 說文解字 원본 소전 그림 (崇羲篆體 스프라이트 10칸 그리드)
 * - 2순위: 開元小篆 SVG
 * - 특수 자형(예: 날짐승): 기초자 영상 소전 그림
 */
export default function SealGlyph({
  glyph,
  label,
  size = 96,
  tone = "ink",
  fallbackImg,
  className = "",
}: SealGlyphProps) {
  const [svgBaseIdx, setSvgBaseIdx] = useState(0);
  const [svgFailed, setSvgFailed] = useState(false);

  // 밝은 한지 위 먹색(기본), 겹쳐보기용 인주빛 빨강, 어두운 배경용 밝은 색
  const filterStyle =
    tone === "seal-red"
      ? "invert(22%) sepia(72%) saturate(2600%) hue-rotate(348deg) brightness(86%) contrast(96%)"
      : tone === "light"
      ? "invert(1) sepia(0.28)"
      : "none";

  if (glyph && glyph.type === "sw") {
    const pageStr = String(glyph.p).padStart(3, "0");
    const col = glyph.k % 10;
    const row = Math.floor(glyph.k / 10);
    return (
      <span
        role="img"
        aria-label={`${label} 소전체`}
        className={`inline-block shrink-0 select-none ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          backgroundImage: `url(${SHUOWEN_BASE}p${pageStr}.png)`,
          backgroundRepeat: "no-repeat",
          backgroundSize: `${size * 10}px auto`,
          backgroundPosition: `${-col * size}px ${-row * size}px`,
          filter: filterStyle,
        }}
      />
    );
  }

  if (glyph && glyph.type === "svg" && !svgFailed) {
    const src = `${SVG_BASES[svgBaseIdx]}u${glyph.hex}.svg`;
    return (
      <img
        src={src}
        alt={`${label} 소전체`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => {
          if (svgBaseIdx + 1 < SVG_BASES.length) {
            setSvgBaseIdx(svgBaseIdx + 1);
          } else {
            setSvgFailed(true);
          }
        }}
        className={`inline-block shrink-0 object-contain select-none ${className}`}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          filter: filterStyle,
        }}
      />
    );
  }

  if (fallbackImg) {
    return (
      <img
        src={fallbackImg}
        alt={`${label} 소전체 그림`}
        loading="lazy"
        decoding="async"
        className={`inline-block max-w-full object-contain rounded-lg select-none ${className}`}
        style={{ maxHeight: `${size}px` }}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center font-serif font-bold text-foreground/60 ${className}`}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${Math.round(size * 0.65)}px`,
        fontFamily: '"Noto Serif TC", var(--font-nanum-myeongjo), serif',
      }}
    >
      {label}
    </span>
  );
}
