"use client";

import React, { useEffect, useState } from "react";

// 개원소전(開元小篆) 웹폰트 — /cheonjamun · /sojeon-stamp · /sojeon-keyboard 와 같은 파일·방식입니다.
// 소전 글자는 유니코드 3평면(U+3D000~U+3FC3F)에 있어, 이 폰트를 받기 전에는 해서 한자로 자리를 지킵니다.
const SEAL_WEBFONT_NAME = "KaiyuanSmallSealWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";

let sealFontPromise: Promise<boolean> | null = null;

function loadSealFontOnce(): Promise<boolean> {
  if (typeof window === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve(false);
  }
  if (!sealFontPromise) {
    const already = Array.from(document.fonts).some(
      (f) => f.family === SEAL_WEBFONT_NAME && f.status === "loaded"
    );
    sealFontPromise = already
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
          .catch(() => {
            sealFontPromise = null;
            return false;
          });
  }
  return sealFontPromise;
}

export default function CuriositySealGlyph({
  hex,
  hanja,
  label,
  className = "",
}: {
  /** 개원소전 코드포인트(16진수 문자열) */
  hex: string;
  /** 소전 폰트를 받기 전 자리를 지킬 해서 한자 */
  hanja: string;
  /** 화면 읽기용 이름 (없으면 한자) */
  label?: string;
  /** 크기·높이 유틸리티 (예: "text-[56px] sm:text-[84px] h-[72px] sm:h-[100px]") */
  className?: string;
}) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadSealFontOnce().then((ok) => {
      if (alive && ok) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  let sealChar = "";
  try {
    sealChar = String.fromCodePoint(parseInt(hex, 16));
  } catch {
    sealChar = "";
  }

  if (ready && sealChar) {
    return (
      <span
        role="img"
        aria-label={`${label || hanja} 소전체`}
        className={`inline-flex items-center justify-center leading-none ${className}`}
        style={{
          fontFamily: `"${SEAL_WEBFONT_NAME}", serif`,
          color: "currentColor",
        }}
      >
        {sealChar}
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label={`${label || hanja} 소전체`}
      className={`inline-flex items-center justify-center leading-none font-serif font-bold text-foreground/25 ${className}`}
    >
      {hanja}
    </span>
  );
}
