"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

// [훈음, 說文 스프라이트 [쪽, 칸] 또는 null, 유니코드18 소전 HEX 또는 null, 교육용1800 여부]
type CharTuple = [string, [number, number] | null, string | null, number?, string?];

interface KeyboardDict {
  c: Record<string, CharTuple>;
  y: Record<string, string>;
  w: Record<string, Array<[string, string]>>;
}

type StampShape = "circle" | "oval" | "square" | "vrect" | "hrect";
type StampDirection = "v-rtl" | "v-ltr" | "h-ltr" | "h-rtl";
type StampCarveStyle = "yang" | "yin"; // 양각(朱文: 빨간 글씨) / 음각(白文: 빨간 바탕 흰 글씨)
type TextureLevel = "clean" | "mild" | "classic";

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";
const SEAL_WEBFONT_NAME = "KaiyuanSmallSealStampWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";
const MY_SEAL_STAMP_KEY = "chamnongkkun-my-seal-stamp-v1";

const SHAPE_LIST: Array<{
  id: StampShape;
  label: string;
  sub: string;
  w: number;
  h: number;
}> = [
  { id: "circle", label: "원형", sub: "圓印", w: 500, h: 500 },
  { id: "oval", label: "세로 타원", sub: "橢圓印", w: 340, h: 520 },
  { id: "square", label: "정사각형", sub: "方印", w: 500, h: 500 },
  { id: "vrect", label: "세로 직사각", sub: "長方印", w: 310, h: 520 },
  { id: "hrect", label: "가로 직사각", sub: "橫印", w: 540, h: 300 },
];

const DIRECTION_LIST: Array<{
  id: StampDirection;
  label: string;
  desc: string;
}> = [
  { id: "v-rtl", label: "세로 (우→좌)", desc: "전통 전각 방식" },
  { id: "v-ltr", label: "세로 (좌→우)", desc: "읽기 편한 세로" },
  { id: "h-ltr", label: "가로 (좌→우)", desc: "일반 가로쓰기" },
  { id: "h-rtl", label: "가로 (우→좌)", desc: "전통 현판식" },
];

const INK_COLORS = [
  { id: "vermilion", label: "전통 주홍", hex: "#B8291E" },
  { id: "deep", label: "진한 인주", hex: "#921B15" },
  { id: "bright", label: "선명한 빨강", hex: "#D22B20" },
  { id: "ink", label: "먹색", hex: "#1C1917" },
] as const;

const STAMP_PRESETS: Array<{
  label: string;
  text: string;
  shape: StampShape;
  dir: StampDirection;
  carve: StampCarveStyle;
}> = [
  { label: "大韓民國 (정사각)", text: "大韓民國", shape: "square", dir: "v-rtl", carve: "yin" },
  { label: "參農之印 (원형)", text: "參農之印", shape: "circle", dir: "v-rtl", carve: "yang" },
  { label: "參農印 (세로타원)", text: "參農印", shape: "oval", dir: "v-rtl", carve: "yang" },
  { label: "無爲自然 (세로직사각)", text: "無爲自然", shape: "vrect", dir: "v-rtl", carve: "yin" },
  { label: "福 (원형 1자)", text: "福", shape: "circle", dir: "v-rtl", carve: "yang" },
  { label: "一心同體 (가로직사각)", text: "一心同體", shape: "hrect", dir: "h-ltr", carve: "yang" },
];

function isHangulSyllable(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0xac00 && code <= 0xd7a3;
}

function isHanjaChar(ch: string): boolean {
  const code = ch.codePointAt(0) ?? 0;
  return (
    (code >= 0x3400 && code <= 0x4dbf) ||
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0x20000 && code <= 0x2ffff)
  );
}

function hexToSealUnicode(hex: string): string {
  try {
    return String.fromCodePoint(parseInt(hex, 16));
  } catch {
    return "";
  }
}

// 결정적(시드 기반) 난수 생성기 — 슬라이더 조절 시 돌 질감이 깜빡이지 않도록 고정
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

// 說文 스프라이트 이미지 캐시
const spriteCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadSprite(page: number): Promise<HTMLImageElement | null> {
  const url = `${SHUOWEN_BASE}p${String(page).padStart(3, "0")}.png`;
  const existing = spriteCache.get(url);
  if (existing) return existing;
  const p = (async () => {
    try {
      const res = await fetch(url, { mode: "cors", cache: "force-cache" });
      if (!res.ok) return null;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await new Promise<HTMLImageElement | null>((resolve) => {
        const el = new Image();
        el.onload = () => {
          URL.revokeObjectURL(objUrl);
          resolve(el);
        };
        el.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        };
        el.src = objUrl;
      });
      return img;
    } catch {
      spriteCache.delete(url);
      return null;
    }
  })();
  spriteCache.set(url, p);
  return p;
}

// 도장 모양에 따른 외곽 경로 생성
function traceShapePath(
  ctx: CanvasRenderingContext2D,
  shape: StampShape,
  x: number,
  y: number,
  w: number,
  h: number,
  cornerRadius: number
) {
  ctx.beginPath();
  if (shape === "circle" || shape === "oval") {
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else {
    const r = Math.min(cornerRadius, w / 4, h / 4);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }
  ctx.closePath();
}

interface GlyphSlot {
  ch: string;
  cx: number;
  cy: number;
  cellW: number;
  cellH: number;
}

// 모양 + 글자 수 + 방향에 맞춰 가장 아름다운 전각 배치 좌표 계산
function computeStampSlots(
  chars: string[],
  shape: StampShape,
  direction: StampDirection,
  colMode: "auto" | 1 | 2,
  w: number,
  h: number,
  borderWidth: number,
  spacingFactor: number
): GlyphSlot[] {
  const n = chars.length;
  if (n === 0) return [];

  const isVertical = direction === "v-rtl" || direction === "v-ltr";
  const isRtl = direction === "v-rtl" || direction === "h-rtl";

  // 도장 내부 안전 영역 계산 (원·타원은 곡선 안쪽에 자연스럽게 들어가도록 보정)
  const padBase = borderWidth + Math.min(w, h) * 0.055;
  let innerW = w - padBase * 2;
  let innerH = h - padBase * 2;

  if (shape === "circle") {
    const k = n === 1 ? 0.72 : n === 2 ? 0.68 : 0.65;
    innerW = (w - borderWidth * 2) * k;
    innerH = (h - borderWidth * 2) * k;
  } else if (shape === "oval") {
    const kX = n <= 3 && isVertical && colMode !== 2 ? 0.68 : 0.65;
    const kY = n <= 3 && isVertical && colMode !== 2 ? 0.76 : 0.67;
    innerW = (w - borderWidth * 2) * kX;
    innerH = (h - borderWidth * 2) * kY;
  }

  const startX = (w - innerW) / 2;
  const startY = (h - innerH) / 2;

  // 줄(열/행) 개수 결정
  let linesCount = 1;
  if (colMode === 1) {
    linesCount = 1;
  } else if (colMode === 2) {
    linesCount = n >= 2 ? 2 : 1;
  } else {
    // 자동 배치: 모양과 글자 수에 따라 전통 전각 비율 선택
    if (isVertical) {
      if (shape === "oval" || shape === "vrect") {
        linesCount = n <= 3 ? 1 : 2;
      } else if (shape === "hrect") {
        linesCount = Math.min(n, Math.max(2, Math.ceil(n / 2)));
      } else {
        // 원형·정사각형: 1자는 1줄, 2~4자는 2열(전통 방인/원인), 5~6자는 2열, 7~9자는 3열
        linesCount = n === 1 ? 1 : n <= 6 ? 2 : 3;
      }
    } else {
      // 가로쓰기
      if (shape === "hrect") {
        linesCount = n <= 4 ? 1 : 2;
      } else if (shape === "oval" || shape === "vrect") {
        linesCount = Math.min(n, Math.max(2, Math.ceil(n / 2)));
      } else {
        linesCount = n <= 2 ? 1 : n <= 6 ? 2 : 3;
      }
    }
  }

  // 글자들을 각 줄(열 또는 행)에 분배
  // 전통 3자 방인(2열): 첫 열에 2자, 둘째 열에 1자 (단독 1자는 세로로 균형 배치!)
  const buckets: string[][] = Array.from({ length: linesCount }, () => []);
  const perLine = Math.ceil(n / linesCount);
  for (let i = 0; i < n; i++) {
    const lineIdx = Math.min(linesCount - 1, Math.floor(i / perLine));
    buckets[lineIdx].push(chars[i]);
  }

  const slots: GlyphSlot[] = [];
  const gapRatio = Math.max(0, Math.min(0.28, (spacingFactor - 1) * 0.35));

  if (isVertical) {
    const colGap = linesCount > 1 ? innerW * gapRatio * 0.6 : 0;
    const colW = (innerW - colGap * (linesCount - 1)) / linesCount;

    buckets.forEach((colChars, li) => {
      if (colChars.length === 0) return;
      const visualColIdx = isRtl ? linesCount - 1 - li : li;
      const colX = startX + visualColIdx * (colW + colGap);
      const count = colChars.length;
      const rowGap = count > 1 ? innerH * gapRatio * 0.5 : 0;
      const rowH = (innerH - rowGap * (count - 1)) / count;

      colChars.forEach((ch, ri) => {
        const cy = startY + ri * (rowH + rowGap) + rowH / 2;
        // 타원·원형 1열일 때 위/아래 끝 글자가 테두리에 닿지 않도록 살짝 안쪽 너비 보정
        let effW = colW;
        if ((shape === "oval" || shape === "circle") && linesCount === 1 && count >= 2) {
          const ry = (h - borderWidth * 2) / 2;
          const rx = (w - borderWidth * 2) / 2;
          const dy = Math.min(ry * 0.92, Math.abs(cy - h / 2));
          const chordHalf = rx * Math.sqrt(Math.max(0.15, 1 - (dy / ry) ** 2));
          effW = Math.min(colW, chordHalf * 1.58);
        }
        slots.push({
          ch,
          cx: colX + colW / 2,
          cy,
          cellW: effW,
          cellH: rowH,
        });
      });
    });
  } else {
    // 가로쓰기: 각 bucket이 가로 1줄
    const rowGap = linesCount > 1 ? innerH * gapRatio * 0.6 : 0;
    const rowH = (innerH - rowGap * (linesCount - 1)) / linesCount;

    buckets.forEach((rowChars, li) => {
      if (rowChars.length === 0) return;
      const rowY = startY + li * (rowH + rowGap);
      const count = rowChars.length;
      const colGap = count > 1 ? innerW * gapRatio * 0.5 : 0;
      const colW = (innerW - colGap * (count - 1)) / count;

      rowChars.forEach((ch, ci) => {
        const visualColIdx = isRtl ? count - 1 - ci : ci;
        const cx = startX + visualColIdx * (colW + colGap) + colW / 2;
        slots.push({
          ch,
          cx,
          cy: rowY + rowH / 2,
          cellW: colW,
          cellH: rowH,
        });
      });
    });
  }

  return slots;
}

export default function SojeonStampClient() {
  const [dict, setDict] = useState<KeyboardDict | null>(null);
  const [sealFontReady, setSealFontReady] = useState(false);

  // 도장 글자 & 한자 변환 상태
  const [text, setText] = useState("大韓民國");
  const [cursorPos, setCursorPos] = useState(4);
  const [hanjaOpen, setHanjaOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // 도장 옵션
  const [shape, setShape] = useState<StampShape>("square");
  const [direction, setDirection] = useState<StampDirection>("v-rtl");
  const [colMode, setColMode] = useState<"auto" | 1 | 2>("auto");
  const [carveStyle, setCarveStyle] = useState<StampCarveStyle>("yin");
  const [inkHex, setInkHex] = useState<string>(INK_COLORS[0].hex);
  const [textureLevel, setTextureLevel] = useState<TextureLevel>("mild");
  const [textureSeed, setTextureSeed] = useState<number>(2026);
  const [borderThick, setBorderThick] = useState<number>(16); // 6 ~ 32
  const [fontScale, setFontScale] = useState<number>(0.92); // 0.72 ~ 1.12
  const [spacing, setSpacing] = useState<number>(1.08); // 0.95 ~ 1.35
  const [cornerRadius, setCornerRadius] = useState<number>(18); // 사각 둥글기 0 ~ 60
  const [showCarveGuide, setShowCarveGuide] = useState<boolean>(true); // 새길 모양 중심 십자 안내선

  // 캔버스 참조 (찍힌 모양 / 새길 모양)
  const imprintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const carveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [toast, setToast] = useState("");
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2800);
  }, []);

  // 사전 불러오기
  useEffect(() => {
    let cancelled = false;
    fetch("/data/sojeon-keyboard-dict.json?v=20261210", { cache: "no-cache" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: KeyboardDict | null) => {
        if (!cancelled && data) setDict(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 개원소전 벡터 웹폰트 로드
  useEffect(() => {
    if (typeof window === "undefined" || typeof FontFace === "undefined") return;
    let cancelled = false;
    const face = new FontFace(
      SEAL_WEBFONT_NAME,
      `url("${SEAL_WEBFONT_URL}") format("woff2")`,
      { unicodeRange: "U+3D000-3FC3F", display: "swap" }
    );
    face
      .load()
      .then((loaded) => {
        document.fonts.add(loaded);
        if (!cancelled) setSealFontReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 도장에 들어갈 실제 글자 배열 (공백·줄바꿈 제외, 최대 9자)
  const stampChars = useMemo(() => {
    return Array.from(text.replace(/\s+/g, "")).slice(0, 9);
  }, [text]);

  // 커서 앞 한글 → 한자 후보 찾기
  const hanjaCandidates = useMemo(() => {
    if (!dict) return { reading: "", items: [] as Array<{ hanja: string; hun: string; replaceLen: number; hasSeal: boolean }> };
    const pos = Math.max(0, Math.min(cursorPos, text.length));
    const before = Array.from(text.slice(0, pos));
    if (before.length === 0) return { reading: "", items: [] };
    const last = before[before.length - 1];
    if (!isHangulSyllable(last)) return { reading: "", items: [] };

    const items: Array<{ hanja: string; hun: string; replaceLen: number; hasSeal: boolean }> = [];
    // 단어(2~4자) 우선
    for (let len = 4; len >= 2; len--) {
      if (before.length < len) continue;
      const chunk = before.slice(before.length - len).join("");
      const words = dict.w[chunk];
      if (words) {
        for (const [hw, meaning] of words.slice(0, 6)) {
          items.push({ hanja: hw, hun: meaning, replaceLen: len, hasSeal: true });
        }
      }
    }
    // 1글자 후보 (소전 있는 한자 우선)
    const str = dict.y[last] || "";
    for (const ch of Array.from(str)) {
      const info = dict.c[ch];
      const hasSeal = !!(info && (info[1] || info[2]));
      if (!hasSeal) continue;
      items.push({
        hanja: ch,
        hun: info?.[0] || "",
        replaceLen: 1,
        hasSeal,
      });
      if (items.length >= 24) break;
    }
    return { reading: last, items };
  }, [dict, text, cursorPos]);

  const applyCandidate = (hanja: string, replaceLen: number) => {
    const pos = Math.max(0, Math.min(cursorPos, text.length));
    const before = Array.from(text.slice(0, pos));
    const after = text.slice(pos);
    const nextBefore = before.slice(0, Math.max(0, before.length - replaceLen)).join("") + hanja;
    const nextText = nextBefore + after;
    setText(nextText);
    const nextPos = nextBefore.length;
    setCursorPos(nextPos);
    setHanjaOpen(false);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const appendEndingChar = (suffix: string) => {
    const trimmed = text.replace(/\s+/g, "");
    const next = (trimmed + suffix).slice(0, 9);
    setText(next);
    setCursorPos(next.length);
  };

  // 모양 바꿀 때 가장 어울리는 방향 자동 추천
  const handleSelectShape = (nextShape: StampShape) => {
    setShape(nextShape);
    if (nextShape === "hrect" && (direction === "v-rtl" || direction === "v-ltr")) {
      setDirection("h-ltr");
    } else if (nextShape !== "hrect" && (direction === "h-ltr" || direction === "h-rtl")) {
      setDirection("v-rtl");
    }
  };

  // 핵심 도장 렌더링 함수 (mirror=false: 찍힌 모양, mirror=true: 도장에 새길 모양)
  const renderStampToCanvas = useCallback(
    async (
      targetCanvas: HTMLCanvasElement,
      options: {
        mirror: boolean;
        withGuide: boolean;
        pixelScale: number;
      }
    ) => {
      const spec = SHAPE_LIST.find((s) => s.id === shape) || SHAPE_LIST[2];
      const W = spec.w;
      const H = spec.h;
      const scale = options.pixelScale;

      targetCanvas.width = Math.round(W * scale);
      targetCanvas.height = Math.round(H * scale);
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

      // 오프스크린에서 도장을 투명 바탕 위에 그린 뒤, mirror/가이드를 적용
      const work = document.createElement("canvas");
      work.width = targetCanvas.width;
      work.height = targetCanvas.height;
      const wCtx = work.getContext("2d");
      if (!wCtx) return;

      wCtx.scale(scale, scale);

      // 필요한 說文 스프라이트 미리 로드 (웹폰트에 없는 희귀자 fallback)
      const neededPages = new Set<number>();
      for (const ch of stampChars) {
        const info = dict?.c[ch];
        if (info && info[1] && !(sealFontReady && info[2])) {
          neededPages.add(info[1][0]);
        }
      }
      const spriteMap = new Map<number, HTMLImageElement>();
      if (neededPages.size > 0) {
        await Promise.all(
          Array.from(neededPages).map(async (p) => {
            const img = await loadSprite(p);
            if (img) spriteMap.set(p, img);
          })
        );
      }

      const margin = 14;
      const bw = borderThick;
      const outerX = margin;
      const outerY = margin;
      const outerW = W - margin * 2;
      const outerH = H - margin * 2;

      // 1) 바탕 / 테두리 그리기
      if (carveStyle === "yin") {
        // 음각(白文): 빨간색으로 꽉 채운 몸통
        wCtx.fillStyle = inkHex;
        traceShapePath(wCtx, shape, outerX, outerY, outerW, outerH, cornerRadius);
        wCtx.fill();
      } else {
        // 양각(朱文): 빨간 테두리 (안쪽으로 그리기 위해 bw/2 오프셋)
        wCtx.strokeStyle = inkHex;
        wCtx.lineWidth = bw;
        traceShapePath(
          wCtx,
          shape,
          outerX + bw / 2,
          outerY + bw / 2,
          outerW - bw,
          outerH - bw,
          Math.max(0, cornerRadius - bw / 3)
        );
        wCtx.stroke();
      }

      // 2) 소전체 글자 배치 계산 및 그리기
      const slots = computeStampSlots(
        stampChars,
        shape,
        direction,
        colMode,
        outerW,
        outerH,
        carveStyle === "yin" ? Math.max(10, bw * 0.7) : bw,
        spacing
      );

      // 글자 레이어 별도 캔버스 (음각은 destination-out으로 투명하게 파내기 위함!)
      const textLayer = document.createElement("canvas");
      textLayer.width = targetCanvas.width;
      textLayer.height = targetCanvas.height;
      const tCtx = textLayer.getContext("2d");

      if (tCtx && slots.length > 0) {
        tCtx.scale(scale, scale);

        const serifFallback = '"Nanum Myeongjo", "Batang", serif';
        const tintBuf = document.createElement("canvas");
        const tintPx = 256;
        tintBuf.width = tintPx;
        tintBuf.height = tintPx;
        const tintCtx = tintBuf.getContext("2d");

        for (const slot of slots) {
          const ch = slot.ch;
          const info = dict?.c[ch];
          const sw = info ? info[1] : null;
          const code = info ? info[2] : null;

          const drawW = slot.cellW * fontScale;
          const drawH = slot.cellH * fontScale;
          const cx = outerX + slot.cx;
          const cy = outerY + slot.cy;

          tCtx.save();
          tCtx.translate(cx, cy);

          // 1순위: 개원소전 벡터 웹폰트 (전각 칸 비율에 맞게 우아하게 스케일)
          if (sealFontReady && code && isHanjaChar(ch)) {
            const sealStr = hexToSealUnicode(code);
            if (sealStr) {
              // 원본 소전은 가로:세로 ≈ 0.56:1 → 셀 비율에 맞춰 부드럽게 보정 (과도한 왜곡 제한)
              const baseSize = drawH * 1.05;
              const estGlyphW = baseSize * 0.58;
              const desiredSx = Math.max(0.75, Math.min(1.52, drawW / Math.max(1, estGlyphW)));
              const desiredSy = Math.max(0.85, Math.min(1.18, drawH / Math.max(1, baseSize * 0.85)));
              tCtx.scale(desiredSx, desiredSy);
              tCtx.fillStyle = inkHex;
              tCtx.font = `400 ${Math.round(baseSize)}px "${SEAL_WEBFONT_NAME}"`;
              tCtx.textAlign = "center";
              tCtx.textBaseline = "middle";
              // 전각 느낌을 살리기 위해 미세한 획 굵기 보강
              tCtx.lineJoin = "round";
              tCtx.lineWidth = Math.max(1, baseSize * 0.018);
              tCtx.strokeStyle = inkHex;
              tCtx.strokeText(sealStr, 0, baseSize * 0.04);
              tCtx.fillText(sealStr, 0, baseSize * 0.04);
              tCtx.restore();
              continue;
            }
          }

          // 2순위: 說文 스프라이트
          if (sw && isHanjaChar(ch) && tintCtx) {
            const img = spriteMap.get(sw[0]);
            if (img && img.naturalWidth > 0) {
              const tile = img.naturalWidth / 10;
              const col = sw[1] % 10;
              const row = Math.floor(sw[1] / 10);
              tintCtx.clearRect(0, 0, tintPx, tintPx);
              tintCtx.globalCompositeOperation = "source-over";
              tintCtx.drawImage(img, col * tile, row * tile, tile, tile, 0, 0, tintPx, tintPx);
              tintCtx.globalCompositeOperation = "source-in";
              tintCtx.fillStyle = inkHex;
              tintCtx.fillRect(0, 0, tintPx, tintPx);
              tintCtx.globalCompositeOperation = "source-over";
              const side = Math.min(drawW, drawH);
              tCtx.drawImage(tintBuf, -side / 2, -side / 2, side, side);
              tCtx.restore();
              continue;
            }
          }

          // 3순위: 한글·영문·미등록 문자 (명조체)
          const fSize = Math.min(drawW, drawH) * 0.84;
          tCtx.fillStyle = inkHex;
          tCtx.font = `700 ${Math.round(fSize)}px ${serifFallback}`;
          tCtx.textAlign = "center";
          tCtx.textBaseline = "middle";
          tCtx.fillText(ch, 0, fSize * 0.04);
          tCtx.restore();
        }

        // 글자 레이어를 도장 본체에 합성
        wCtx.save();
        wCtx.setTransform(1, 0, 0, 1, 0, 0);
        if (carveStyle === "yin") {
          // 음각(白文): 빨간 도장 몸통에서 글자 모양을 투명하게 파냄!
          wCtx.globalCompositeOperation = "destination-out";
          wCtx.drawImage(textLayer, 0, 0);
        } else {
          // 양각(朱文): 빨간 글씨를 그대로 올림
          wCtx.globalCompositeOperation = "source-over";
          wCtx.drawImage(textLayer, 0, 0);
        }
        wCtx.restore();
      }

      // 3) 전각 돌 질감 (파임·인주 결 효과) 적용
      if (textureLevel !== "clean") {
        const rand = mulberry32(textureSeed);
        const isClassic = textureLevel === "classic";
        const speckleCount = isClassic ? 680 : 280;
        const edgeChips = isClassic ? 28 : 11;

        wCtx.save();
        wCtx.globalCompositeOperation = "destination-out";

        // (a) 인주 표면의 미세한 한지·돌결 기공
        for (let i = 0; i < speckleCount; i++) {
          const px = outerX + rand() * outerW;
          const py = outerY + rand() * outerH;
          const rx = (isClassic ? 0.9 : 0.65) + rand() * (isClassic ? 2.6 : 1.6);
          const ry = (isClassic ? 0.7 : 0.5) + rand() * (isClassic ? 2.0 : 1.3);
          const rot = rand() * Math.PI;
          const alpha = (isClassic ? 0.45 : 0.28) + rand() * (isClassic ? 0.55 : 0.45);
          wCtx.fillStyle = `rgba(0,0,0,${alpha.toFixed(2)})`;
          wCtx.beginPath();
          wCtx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
          wCtx.fill();
        }

        // (b) 테두리(변란) 가장자리 자연스러운 칼 파임(殘破) 효과
        for (let i = 0; i < edgeChips; i++) {
          let ex = outerX;
          let ey = outerY;
          if (shape === "circle" || shape === "oval") {
            const ang = rand() * Math.PI * 2;
            const rOffset = (rand() - 0.5) * bw * 0.65;
            ex = outerX + outerW / 2 + Math.cos(ang) * (outerW / 2 + rOffset);
            ey = outerY + outerH / 2 + Math.sin(ang) * (outerH / 2 + rOffset);
          } else {
            const side = Math.floor(rand() * 4);
            const t = rand();
            const jitter = (rand() - 0.5) * bw * 0.7;
            if (side === 0) {
              ex = outerX + t * outerW;
              ey = outerY + jitter;
            } else if (side === 1) {
              ex = outerX + outerW + jitter;
              ey = outerY + t * outerH;
            } else if (side === 2) {
              ex = outerX + t * outerW;
              ey = outerY + outerH + jitter;
            } else {
              ex = outerX + jitter;
              ey = outerY + t * outerH;
            }
          }
          const chipR = (isClassic ? 2.5 : 1.6) + rand() * (isClassic ? 5.2 : 3.2);
          wCtx.fillStyle = `rgba(0,0,0,${(0.65 + rand() * 0.35).toFixed(2)})`;
          wCtx.beginPath();
          wCtx.ellipse(ex, ey, chipR, chipR * (0.45 + rand() * 0.55), rand() * Math.PI, 0, Math.PI * 2);
          wCtx.fill();
        }
        wCtx.restore();
      }

      // 4) 최종 캔버스에 출력 (새길 모양이면 좌우 반전!)
      ctx.save();
      if (options.mirror) {
        ctx.translate(targetCanvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(work, 0, 0);
      ctx.restore();

      // 5) 새길 모양 전용 십자 중심 가이드선 (미리보기용 — 전각돌 옮겨 그리기 도우미)
      if (options.withGuide) {
        ctx.save();
        ctx.scale(scale, scale);
        ctx.strokeStyle = "rgba(44, 62, 80, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 6);
        ctx.lineTo(W / 2, H - 6);
        ctx.moveTo(6, H / 2);
        ctx.lineTo(W - 6, H / 2);
        ctx.stroke();
        ctx.restore();
      }
    },
    [
      shape,
      stampChars,
      dict,
      sealFontReady,
      borderThick,
      carveStyle,
      inkHex,
      cornerRadius,
      direction,
      colMode,
      spacing,
      fontScale,
      textureLevel,
      textureSeed,
    ]
  );

  // 설정 변경 시 2가지 캔버스 실시간 재렌더링
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (imprintCanvasRef.current && !cancelled) {
        await renderStampToCanvas(imprintCanvasRef.current, {
          mirror: false,
          withGuide: false,
          pixelScale: 1.5,
        });
      }
      if (carveCanvasRef.current && !cancelled) {
        await renderStampToCanvas(carveCanvasRef.current, {
          mirror: true,
          withGuide: showCarveGuide,
          pixelScale: 1.5,
        });
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [renderStampToCanvas, showCarveGuide]);

  // 고화질(1000px+) 투명 PNG 다운로드
  const handleDownloadPng = async (mirror: boolean) => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    const hiCanvas = document.createElement("canvas");
    await renderStampToCanvas(hiCanvas, {
      mirror,
      withGuide: false, // 저장 PNG는 항상 깨끗한 투명 도장!
      pixelScale: 2.2,
    });
    const blob = await new Promise<Blob | null>((res) => hiCanvas.toBlob((b) => res(b), "image/png"));
    if (!blob) return showToast("이미지를 만들지 못했습니다.");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = stampChars.join("") || "sojeon";
    a.href = url;
    a.download = mirror ? `도장_새길모양(반전)_${safeName}.png` : `도장_찍힌모양_${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(
      mirror
        ? "도장에 새길 모양(좌우 반전) 투명 PNG를 저장했습니다!"
        : "찍힌 모양 투명 PNG를 저장했습니다! 한글·워드·사진 위에 바로 얹어보세요."
    );
  };

  // 2종 비교 도안 한 장에 저장 (왼쪽: 새길 모양 / 오른쪽: 찍힌 모양)
  const handleDownloadComparison = async () => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    const cLeft = document.createElement("canvas");
    const cRight = document.createElement("canvas");
    await renderStampToCanvas(cLeft, { mirror: true, withGuide: showCarveGuide, pixelScale: 2.0 });
    await renderStampToCanvas(cRight, { mirror: false, withGuide: false, pixelScale: 2.0 });

    const pad = 70;
    const gap = 80;
    const headerH = 120;
    const footerH = 70;
    const out = document.createElement("canvas");
    out.width = cLeft.width + cRight.width + pad * 2 + gap;
    out.height = Math.max(cLeft.height, cRight.height) + headerH + footerH;
    const ctx = out.getContext("2d");
    if (!ctx) return;

    // 따뜻한 한지 배경
    ctx.fillStyle = "#faf6ee";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = "rgba(184, 58, 45, 0.22)";
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, out.width - 40, out.height - 40);

    ctx.fillStyle = "#1c1917";
    ctx.font = '700 34px "Malgun Gothic", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("① 도장에 새길 모양 (좌우 반전)", pad + cLeft.width / 2, 78);
    ctx.fillStyle = "#9c2f24";
    ctx.fillText("② 찍힌 모양 (완성 도장)", pad + cLeft.width + gap + cRight.width / 2, 78);

    ctx.drawImage(cLeft, pad, headerH);
    ctx.drawImage(cRight, pad + cLeft.width + gap, headerH);

    ctx.fillStyle = "rgba(28, 25, 23, 0.48)";
    ctx.font = '600 24px "Malgun Gothic", sans-serif';
    ctx.fillText(`참농꾼 소전체 도장 만들기 · ${stampChars.join("")}`, out.width / 2, out.height - 28);

    const blob = await new Promise<Blob | null>((res) => out.toBlob((b) => res(b), "image/png"));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `도장_새김및완성비교_${stampChars.join("")}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("새길 모양 + 찍힌 모양 2종 비교 도안을 저장했습니다!");
  };

  // 내 직인으로 저장 (소전자판 족자에 꽝 찍기 연동!)
  const [savedMyStampLabel, setSavedMyStampLabel] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(MY_SEAL_STAMP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.label) setSavedMyStampLabel(parsed.label);
      }
    } catch {
      /* 무시 */
    }
  }, []);

  const handleRegisterMyStamp = async () => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    const stampCanvas = document.createElement("canvas");
    await renderStampToCanvas(stampCanvas, {
      mirror: false,
      withGuide: false,
      pixelScale: 1.2,
    });
    const dataUrl = stampCanvas.toDataURL("image/png");
    const spec = SHAPE_LIST.find((s) => s.id === shape) || SHAPE_LIST[2];
    const label = stampChars.join("");
    try {
      localStorage.setItem(
        MY_SEAL_STAMP_KEY,
        JSON.stringify({
          label,
          shape,
          aspect: spec.w / spec.h,
          dataUrl,
          savedAt: new Date().toISOString(),
        })
      );
      setSavedMyStampLabel(label);
      showToast(`「${label}」 내 직인으로 등록 완료! 소전자판 족자에 바로 찍힙니다.`);
    } catch {
      showToast("브라우저 저장 공간이 부족해 등록하지 못했습니다.");
    }
  };

  // 클립보드 바로 복사 (아래아한글·MS워드·카톡 Ctrl+V용)
  const handleCopyImage = async (mirror: boolean) => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    const hiCanvas = document.createElement("canvas");
    await renderStampToCanvas(hiCanvas, { mirror, withGuide: false, pixelScale: 2.0 });
    const blob = await new Promise<Blob | null>((res) => hiCanvas.toBlob((b) => res(b), "image/png"));
    if (!blob) return;
    if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        showToast(
          mirror
            ? "새길 모양(반전) 복사 완료! 원하는 곳에 Ctrl+V 하세요."
            : "찍힌 모양 투명 도장 복사 완료! 한글·워드·카톡에 Ctrl+V 하세요."
        );
        return;
      } catch {
        /* fallback */
      }
    }
    handleDownloadPng(mirror);
  };

  const currentShapeSpec = SHAPE_LIST.find((s) => s.id === shape) || SHAPE_LIST[2];
  const sealCount = stampChars.filter((ch) => {
    const info = dict?.c[ch];
    return isHanjaChar(ch) && !!(info && (info[1] || info[2]));
  }).length;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 알림 토스트 */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-foreground text-background text-xs sm:text-sm font-bold shadow-xl max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. 결과 미리보기 2종 (찍힌 모양 + 도장에 새길 모양)                     */}
      {/* ================================================================= */}
      <section className="rounded-[24px] sm:rounded-[28px] bg-white/90 border border-[#b83a2d]/15 shadow-sm p-3.5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#b83a2d] text-white text-sm font-serif font-black">
              印
            </span>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              도장 실시간 미리보기 (2가지 모양)
            </h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {sealFontReady && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-600/10 text-emerald-700 text-[11px] font-bold">
                ✓ 소전 글꼴 적용됨
              </span>
            )}
            <button
              type="button"
              onClick={handleDownloadComparison}
              className="px-3 py-1.5 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground text-xs font-bold cursor-pointer transition-colors"
            >
              🖼️ 2종 한 장에 저장
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* ① 찍힌 모양 (완성 도장 / 정방향) */}
          <div className="rounded-2xl border border-[#b83a2d]/20 bg-[#faf6ee] p-4 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#b83a2d] text-white text-[11px] font-bold">
                ① 찍힌 모양 (완성 도장)
              </span>
              <span className="text-[11px] text-foreground/55 font-medium">
                종이에 찍혔을 때 정방향
              </span>
            </div>

            <div className="w-full min-h-[240px] sm:min-h-[280px] flex items-center justify-center rounded-xl bg-[repeating-conic-gradient(#efe8dc_0%_25%,#faf6ee_0%_50%)_50%/18px_18px] border border-[#b83a2d]/10 p-4">
              <canvas
                ref={imprintCanvasRef}
                style={{
                  maxWidth: "100%",
                  maxHeight: currentShapeSpec.h >= currentShapeSpec.w ? "250px" : "180px",
                  width: "auto",
                  height: "auto",
                }}
              />
            </div>

            <div className="w-full flex items-center justify-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => handleDownloadPng(false)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                💾 투명 PNG 저장
              </button>
              <button
                type="button"
                onClick={() => handleCopyImage(false)}
                className="py-2.5 px-3.5 rounded-xl bg-white hover:bg-foreground/5 text-foreground border border-foreground/15 text-xs sm:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                📋 복사
              </button>
            </div>

            <button
              type="button"
              onClick={handleRegisterMyStamp}
              className="w-full mt-2 py-2 px-3 rounded-xl bg-amber-600/10 hover:bg-amber-600/20 text-amber-900 border border-amber-600/25 text-xs font-bold active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>🏮 내 직인으로 등록 (소전자판 족자에 꽝 찍기)</span>
              {savedMyStampLabel && (
                <span className="px-1.5 py-0.5 rounded bg-white/80 text-[10px] text-[#9c2f24]">
                  현재: {savedMyStampLabel}
                </span>
              )}
            </button>
          </div>

          {/* ② 도장에 새길 모양 (좌우 반전 / 전각용) */}
          <div className="rounded-2xl border border-foreground/15 bg-stone-50 p-4 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-2">
              <span className="px-2.5 py-0.5 rounded-full bg-stone-800 text-white text-[11px] font-bold">
                ② 도장에 새길 모양 (좌우 반전)
              </span>
              <label className="inline-flex items-center gap-1 text-[11px] text-foreground/65 font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCarveGuide}
                  onChange={(e) => setShowCarveGuide(e.target.checked)}
                  className="accent-stone-700"
                />
                십자 안내선
              </label>
            </div>

            <div className="w-full min-h-[240px] sm:min-h-[280px] flex items-center justify-center rounded-xl bg-white border border-dashed border-stone-300 p-4">
              <canvas
                ref={carveCanvasRef}
                style={{
                  maxWidth: "100%",
                  maxHeight: currentShapeSpec.h >= currentShapeSpec.w ? "250px" : "180px",
                  width: "auto",
                  height: "auto",
                }}
              />
            </div>

            <div className="w-full flex items-center justify-center gap-2 mt-3">
              <button
                type="button"
                onClick={() => handleDownloadPng(true)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs sm:text-sm font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
              >
                💾 새길 도안 저장 (반전)
              </button>
              <button
                type="button"
                onClick={() => handleCopyImage(true)}
                className="py-2.5 px-3.5 rounded-xl bg-white hover:bg-foreground/5 text-foreground border border-foreground/15 text-xs sm:text-sm font-bold active:scale-95 transition-all cursor-pointer"
              >
                📋 복사
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. 글자 입력 + 한글→해서→소전 변환기                                  */}
      {/* ================================================================= */}
      <section className="rounded-[24px] bg-white/90 border border-primary/10 shadow-sm p-4 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-foreground">
            1. 도장에 넣을 글자 입력 (1~9자)
          </h2>
          <span className="text-xs text-foreground/55">
            현재 <strong>{stampChars.length}자</strong> (소전체 변환{" "}
            <strong className="text-[#9c2f24]">{sealCount}자</strong>)
          </span>
        </div>

        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={text}
            maxLength={12}
            onChange={(e) => {
              setText(e.target.value);
              setCursorPos(e.target.selectionStart ?? e.target.value.length);
            }}
            onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
            onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
            onKeyDown={(e) => {
              if (e.key === "F9" || e.key === "HanjaMode") {
                e.preventDefault();
                setHanjaOpen(true);
              }
            }}
            placeholder="예: 한글 입력 후 「漢 한자」 누르거나 한자 직접 입력 (大韓民國)"
            className="flex-1 min-w-0 px-4 py-3 rounded-xl border border-primary/20 bg-background text-base sm:text-lg font-serif font-bold focus:outline-none focus:ring-2 focus:ring-[#b83a2d]/30"
          />
          <button
            type="button"
            onClick={() => {
              if (hanjaCandidates.items.length === 0) {
                showToast("커서 바로 앞에 한글을 먼저 입력해 주세요 (예: 대, 한, 인)");
                inputRef.current?.focus();
              } else {
                setHanjaOpen((v) => !v);
              }
            }}
            className="px-4 py-3 rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-sm font-black shrink-0 active:scale-95 transition-all cursor-pointer"
          >
            漢 한자
          </button>
        </div>

        {/* 한자 후보 선택 바 */}
        {(hanjaOpen || hanjaCandidates.items.length > 0) && hanjaCandidates.items.length > 0 && (
          <div className="p-3 rounded-xl bg-[#faf6ee] border border-[#b83a2d]/20">
            <div className="text-[11px] font-bold text-[#9c2f24] mb-2">
              「{hanjaCandidates.reading}」 한자 선택 → 누르면 바로 소전체 도장에 들어갑니다
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hanjaCandidates.items.map((item, idx) => (
                <button
                  key={`${item.hanja}-${idx}`}
                  type="button"
                  onClick={() => applyCandidate(item.hanja, item.replaceLen)}
                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#b83a2d] hover:text-white border border-[#b83a2d]/20 text-left transition-colors cursor-pointer group"
                >
                  <span className="text-base font-serif font-bold mr-1">{item.hanja}</span>
                  <span className="text-[11px] text-foreground/60 group-hover:text-white/85">
                    {item.hun.split(",")[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 자주 쓰는 도장 끝글자 + 예시 도장 */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-bold text-foreground/55 mr-1">도장 끝글자:</span>
          {[
            { ch: "印", label: "+ 印 (도장 인)" },
            { ch: "之印", label: "+ 之印 (의 도장)" },
            { ch: "章", label: "+ 章 (도장 장)" },
          ].map((btn) => (
            <button
              key={btn.ch}
              type="button"
              onClick={() => appendEndingChar(btn.ch)}
              className="px-2.5 py-1 rounded-full bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-foreground/55 mr-1">빠른 예시:</span>
          {STAMP_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setText(p.text);
                setCursorPos(p.text.length);
                setShape(p.shape);
                setDirection(p.dir);
                setCarveStyle(p.carve);
                setColMode("auto");
              }}
              className="px-2.5 py-1 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/75 text-xs font-semibold cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. 도장 모양 · 방향 · 양각/음각 · 질감 상세 설정                         */}
      {/* ================================================================= */}
      <section className="rounded-[24px] bg-white/90 border border-primary/10 shadow-sm p-4 sm:p-6 space-y-5">
        {/* 도장 모양 선택 */}
        <div>
          <h3 className="text-sm font-bold text-foreground mb-2.5">2. 도장 모양 선택</h3>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {SHAPE_LIST.map((s) => {
              const active = shape === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectShape(s.id)}
                  className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                    active
                      ? "bg-[#b83a2d] text-white border-[#b83a2d] shadow-xs"
                      : "bg-background hover:bg-primary/5 text-foreground border-primary/15"
                  }`}
                >
                  <div className="text-xs sm:text-sm font-bold">{s.label}</div>
                  <div className={`text-[10px] mt-0.5 ${active ? "text-white/80" : "text-foreground/50"}`}>
                    {s.sub}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 글자 배치 방향 + 줄 수 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-bold text-foreground mb-2">3. 글자 방향</h3>
            <div className="grid grid-cols-2 gap-1.5">
              {DIRECTION_LIST.map((d) => {
                const active = direction === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirection(d.id)}
                    className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "bg-foreground text-white border-foreground"
                        : "bg-background hover:bg-primary/5 text-foreground border-primary/15"
                    }`}
                  >
                    <div className="text-xs font-bold">{d.label}</div>
                    <div className={`text-[10px] ${active ? "text-white/75" : "text-foreground/50"}`}>
                      {d.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-foreground mb-2">줄(열) 배치</h3>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: "auto", label: "자동 추천" },
                    { id: 1, label: "1줄로 나란히" },
                    { id: 2, label: "2줄 나누기" },
                  ] as const
                ).map((m) => (
                  <button
                    key={String(m.id)}
                    type="button"
                    onClick={() => setColMode(m.id)}
                    className={`flex-1 py-2 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                      colMode === m.id
                        ? "bg-foreground text-white border-foreground"
                        : "bg-background hover:bg-primary/5 text-foreground/75 border-primary/15"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-foreground mb-2">새김 방식 (양각 · 음각)</h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCarveStyle("yang")}
                  className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    carveStyle === "yang"
                      ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                      : "bg-background hover:bg-primary/5 text-foreground border-primary/15"
                  }`}
                >
                  양각 · 朱文 (빨간 글씨)
                </button>
                <button
                  type="button"
                  onClick={() => setCarveStyle("yin")}
                  className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    carveStyle === "yin"
                      ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                      : "bg-background hover:bg-primary/5 text-foreground border-primary/15"
                  }`}
                >
                  음각 · 白文 (빨간 바탕)
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 전각 돌 질감 + 인주 색상 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-primary/10">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-foreground">4. 전각 돌 질감 (파임 효과)</h3>
              {textureLevel !== "clean" && (
                <button
                  type="button"
                  onClick={() => setTextureSeed((s) => s + 137)}
                  className="text-xs font-bold text-[#9c2f24] hover:underline cursor-pointer"
                >
                  🎲 질감 새로 찍기
                </button>
              )}
            </div>
            <div className="flex gap-1.5">
              {(
                [
                  { id: "clean", label: "깔끔 (선명)" },
                  { id: "mild", label: "은은한 돌질감" },
                  { id: "classic", label: "고전 전각" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTextureLevel(t.id)}
                  className={`flex-1 py-2 px-2 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                    textureLevel === t.id
                      ? "bg-foreground text-white border-foreground"
                      : "bg-background hover:bg-primary/5 text-foreground/75 border-primary/15"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground mb-2">인주 색상</h3>
            <div className="flex flex-wrap gap-2">
              {INK_COLORS.map((c) => {
                const active = inkHex === c.hex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setInkHex(c.hex)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold cursor-pointer transition-all ${
                      active
                        ? "border-foreground bg-foreground/5 ring-2 ring-foreground/20"
                        : "border-primary/15 bg-background hover:bg-primary/5"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full inline-block border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 세부 크기·여백 슬라이더 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-primary/10">
          <label className="block">
            <div className="flex justify-between text-xs font-bold text-foreground/75 mb-1">
              <span>글자 크기</span>
              <span>{Math.round(fontScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.72}
              max={1.12}
              step={0.02}
              value={fontScale}
              onChange={(e) => setFontScale(parseFloat(e.target.value))}
              className="w-full accent-[#b83a2d]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-bold text-foreground/75 mb-1">
              <span>테두리 굵기</span>
              <span>{borderThick}px</span>
            </div>
            <input
              type="range"
              min={6}
              max={32}
              step={1}
              value={borderThick}
              onChange={(e) => setBorderThick(parseInt(e.target.value, 10))}
              className="w-full accent-[#b83a2d]"
            />
          </label>

          <label className="block">
            <div className="flex justify-between text-xs font-bold text-foreground/75 mb-1">
              <span>글자 간격</span>
              <span>{Math.round((spacing - 0.9) * 200)}%</span>
            </div>
            <input
              type="range"
              min={0.95}
              max={1.35}
              step={0.02}
              value={spacing}
              onChange={(e) => setSpacing(parseFloat(e.target.value))}
              className="w-full accent-[#b83a2d]"
            />
          </label>

          {shape !== "circle" && shape !== "oval" && (
            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/75 mb-1">
                <span>모서리 둥글기</span>
                <span>{cornerRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={2}
                value={cornerRadius}
                onChange={(e) => setCornerRadius(parseInt(e.target.value, 10))}
                className="w-full accent-[#b83a2d]"
              />
            </label>
          )}
        </div>
      </section>

      {/* 하단 안내 & 소전 자판 이동 */}
      <div className="rounded-2xl bg-primary/[0.04] border border-primary/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-foreground/70">
        <div>
          <strong className="text-foreground">💡 활용 팁:</strong>{" "}
          <strong>① 찍힌 모양 투명 PNG</strong>는 아래아한글·MS워드·서예 작품 사진 위에 그대로 얹어 낙관처럼 쓸 수 있고,{" "}
          <strong>② 도장에 새길 모양(좌우 반전)</strong>은 실제 전각돌·나무 도장을 새길 때 거울 도안으로 그대로 쓰시면 됩니다!
        </div>
        <Link
          href="/sojeon-keyboard"
          className="px-3.5 py-1.5 rounded-full bg-white border border-primary/20 text-primary font-bold hover:bg-primary/5 whitespace-nowrap"
        >
          ⌨️ 소전 한자 키보드 가기 →
        </Link>
      </div>
    </div>
  );
}
