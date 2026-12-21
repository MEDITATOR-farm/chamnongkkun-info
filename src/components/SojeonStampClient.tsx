"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAdminSession } from "@/hooks/useAdminSession";
import {
  deleteStampFromCloudAndLocal,
  getStampSyncCode,
  loadStampVault,
  MAX_STAMPS,
  saveStampToCloudAndLocal,
  SEAL_KIND_MAP,
  SEAL_KINDS,
  setStampSyncCode,
  syncStampVaultWithCloud,
  type SavedSealStamp,
  type SealKind,
  type StampConfig,
} from "@/lib/stampVault";

// [훈음, 說文 스프라이트 [쪽, 칸] 또는 null, 유니코드18 소전 HEX 또는 null, 교육용1800 여부]
type CharTuple = [string, [number, number] | null, string | null, number?, string?];

interface KeyboardDict {
  c: Record<string, CharTuple>;
  y: Record<string, string>;
  w: Record<string, Array<[string, string]>>;
}

type StampShape =
  | "circle"
  | "oval"
  | "square"
  | "vrect"
  | "hrect"
  | "octagon"
  | "hexagon"
  | "diamond";
type StampDirection = "v-rtl" | "v-ltr" | "h-ltr" | "h-rtl";
type StampCarveStyle = "yang" | "yin"; // 양각(朱文: 빨간 글씨) / 음각(白文: 빨간 바탕 흰 글씨)
type TextureLevel = "clean" | "mild" | "classic";
type CornerKey = "tl" | "tr" | "bl" | "br";

// 자연스러운 돌 파편(각지고 들쭉날쭉한 석재 파단면)을 destination-out으로 깎아내는 도우미
function carveJaggedShard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  rand: () => number,
  alpha = 1
) {
  const pts = 8 + Math.floor(rand() * 5); // 8~12각형 불규칙 파편
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = `rgba(0,0,0,${alpha.toFixed(2)})`;
  ctx.beginPath();
  for (let i = 0; i < pts; i++) {
    const ang = (i / pts) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const jag = 0.52 + rand() * 0.68; // 들쭉날쭉한 돌결
    const px = Math.cos(ang) * rx * jag;
    const py = Math.sin(ang) * ry * jag;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";
const SEAL_WEBFONT_NAME = "KaiyuanSmallSealStampWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";

/**
 * 소전 서체(약 10MB)는 페이지를 열 때 바로 받지 않고,
 * 사용자가 도장 글자를 입력하거나 버튼을 누를 때 한 번만 받아옵니다.
 * 그 전에는 說文 스프라이트/명조체로 미리보기를 그려 첫 화면을 가볍게 유지합니다.
 */
let stampSealFontPromise: Promise<boolean> | null = null;
function loadStampSealFontOnce(): Promise<boolean> {
  if (typeof window === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve(false);
  }
  if (!stampSealFontPromise) {
    stampSealFontPromise = new FontFace(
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
  return stampSealFontPromise;
}

const SHAPE_LIST: Array<{
  id: StampShape;
  label: string;
  sub: string;
  w: number;
  h: number;
  canWarp: boolean;
}> = [
  { id: "circle", label: "원형", sub: "圓印", w: 500, h: 500, canWarp: true },
  { id: "oval", label: "세로 타원", sub: "橢圓印", w: 340, h: 520, canWarp: true },
  { id: "square", label: "정사각", sub: "方印", w: 500, h: 500, canWarp: false },
  { id: "vrect", label: "세로 직사각", sub: "長方印", w: 310, h: 520, canWarp: false },
  { id: "hrect", label: "가로 직사각", sub: "橫印", w: 540, h: 300, canWarp: false },
  { id: "octagon", label: "팔각형", sub: "八角印", w: 500, h: 500, canWarp: true },
  { id: "hexagon", label: "육각형", sub: "六角印", w: 500, h: 460, canWarp: true },
  { id: "diamond", label: "마름모", sub: "菱印", w: 500, h: 500, canWarp: true },
];

const DIRECTION_LIST: Array<{
  id: StampDirection;
  label: string;
}> = [
  { id: "v-rtl", label: "세로 우→좌" },
  { id: "v-ltr", label: "세로 좌→우" },
  { id: "h-ltr", label: "가로 좌→우" },
  { id: "h-rtl", label: "가로 우→좌" },
];

const INK_COLORS = [
  { id: "vermilion", label: "전통 주홍", hex: "#B8291E" },
  { id: "deep", label: "진한 인주", hex: "#921B15" },
  { id: "bright", label: "선명 빨강", hex: "#D22B20" },
  { id: "ink", label: "먹색", hex: "#1C1917" },
] as const;

const STAMP_PRESETS: Array<{
  label: string;
  text: string;
  shape: StampShape;
  dir: StampDirection;
  carve: StampCarveStyle;
  warp: number;
  stroke: number;
}> = [
  { label: "大韓民國 (정사각)", text: "大韓民國", shape: "square", dir: "v-rtl", carve: "yin", warp: 0, stroke: 2 },
  { label: "參農之印 (원형 맞춤)", text: "參農之印", shape: "circle", dir: "v-rtl", carve: "yang", warp: 0.82, stroke: 1 },
  { label: "參農印 (세로타원)", text: "參農印", shape: "oval", dir: "v-rtl", carve: "yang", warp: 0.72, stroke: 1 },
  { label: "大韓獨立 (팔각형)", text: "大韓獨立", shape: "octagon", dir: "v-rtl", carve: "yin", warp: 0.85, stroke: 2 },
  { label: "無爲自然 (육각형)", text: "無爲自然", shape: "hexagon", dir: "v-rtl", carve: "yang", warp: 0.8, stroke: 0 },
  { label: "福 (마름모 1자)", text: "福", shape: "diamond", dir: "v-rtl", carve: "yin", warp: 0.7, stroke: 2 },
  { label: "一心同體 (가로직사각)", text: "一心同體", shape: "hrect", dir: "h-ltr", carve: "yang", warp: 0, stroke: 1 },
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

// 다각형(팔각·육각·마름모) 꼭짓점 좌표 생성
function getPolygonVertices(
  shape: "octagon" | "hexagon" | "diamond",
  cx: number,
  cy: number,
  rx: number,
  ry: number
): Array<[number, number]> {
  const sides = shape === "octagon" ? 8 : shape === "hexagon" ? 6 : 4;
  // 팔각형은 위·아래·좌·우 평면(π/8 오프셋), 육각형은 좌·우 꼭짓점(0 오프셋), 마름모는 상·하·좌·우 꼭짓점(0 오프셋)
  const startAngle = shape === "octagon" ? Math.PI / 8 : 0;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const ang = startAngle + (i * Math.PI * 2) / sides;
    pts.push([cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry]);
  }
  return pts;
}

// 도장 모양 외곽 경로 그리기 (원형·타원·정사각·직사각·팔각·육각·마름모)
function traceShapePath(
  ctx: CanvasRenderingContext2D,
  shape: StampShape,
  x: number,
  y: number,
  w: number,
  h: number,
  cornerRadius: number
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = w / 2;
  const ry = h / 2;

  ctx.beginPath();
  if (shape === "circle" || shape === "oval") {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  } else if (shape === "octagon" || shape === "hexagon" || shape === "diamond") {
    const pts = getPolygonVertices(shape, cx, cy, rx, ry);
    const r = Math.min(cornerRadius * 0.45, Math.min(w, h) * 0.08);
    if (r <= 1) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    } else {
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[(i - 1 + pts.length) % pts.length];
        const curr = pts[i];
        const next = pts[(i + 1) % pts.length];
        const dx1 = prev[0] - curr[0];
        const dy1 = prev[1] - curr[1];
        const len1 = Math.hypot(dx1, dy1) || 1;
        const dx2 = next[0] - curr[0];
        const dy2 = next[1] - curr[1];
        const len2 = Math.hypot(dx2, dy2) || 1;
        const p1x = curr[0] + (dx1 / len1) * r;
        const p1y = curr[1] + (dy1 / len1) * r;
        const p2x = curr[0] + (dx2 / len2) * r;
        const p2y = curr[1] + (dy2 / len2) * r;
        if (i === 0) ctx.moveTo(p1x, p1y);
        else ctx.lineTo(p1x, p1y);
        ctx.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
      }
    }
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

// 정다각형 정규화 반경 함수 R_poly(theta) (원점 중심, 꼭짓점 반지름 = 1)
function polygonRadiusAtAngle(shape: "octagon" | "hexagon" | "diamond", theta: number): number {
  const sides = shape === "octagon" ? 8 : shape === "hexagon" ? 6 : 4;
  const sector = (Math.PI * 2) / sides;
  const startAngle = shape === "octagon" ? Math.PI / 8 : 0;
  let a = (theta - startAngle) % sector;
  if (a < 0) a += sector;
  const half = sector / 2;
  return Math.cos(half) / Math.max(0.001, Math.cos(a - half));
}

// 핵심 전각 변형 엔진 (隨形入印):
// 정사각/직사각 격자에 꽉 차게 그린 소전 글씨를 원형·타원·팔각·육각·마름모 모양에
// 그림처럼 부드럽게 녹아들도록 쌍선형 보간(Bilinear) 기하 변형!
function warpTextLayerToShape(
  srcCanvas: HTMLCanvasElement,
  shape: StampShape,
  innerRect: { x: number; y: number; w: number; h: number },
  warpStrength: number
): HTMLCanvasElement {
  if (
    warpStrength <= 0.01 ||
    shape === "square" ||
    shape === "vrect" ||
    shape === "hrect"
  ) {
    return srcCanvas;
  }

  const W = srcCanvas.width;
  const H = srcCanvas.height;
  const srcCtx = srcCanvas.getContext("2d");
  if (!srcCtx) return srcCanvas;

  const srcImg = srcCtx.getImageData(0, 0, W, H);
  const srcData = srcImg.data;
  const outCanvas = document.createElement("canvas");
  outCanvas.width = W;
  outCanvas.height = H;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) return srcCanvas;

  const outImg = outCtx.createImageData(W, H);
  const outData = outImg.data;

  const cx = innerRect.x + innerRect.w / 2;
  const cy = innerRect.y + innerRect.h / 2;
  const rx = innerRect.w / 2;
  const ry = innerRect.h / 2;
  const SQRT2_2 = 2 * Math.SQRT2;
  const s = Math.max(0, Math.min(1, warpStrength));

  const minX = Math.max(0, Math.floor(innerRect.x) - 2);
  const maxX = Math.min(W - 1, Math.ceil(innerRect.x + innerRect.w) + 2);
  const minY = Math.max(0, Math.floor(innerRect.y) - 2);
  const maxY = Math.min(H - 1, Math.ceil(innerRect.y + innerRect.h) + 2);

  for (let py = minY; py <= maxY; py++) {
    const ny = (py - cy) / ry;
    const ny2 = ny * ny;
    for (let px = minX; px <= maxX; px++) {
      const nx = (px - cx) / rx;
      const nx2 = nx * nx;

      let u = nx;
      let v = ny;

      if (shape === "circle" || shape === "oval") {
        const r2 = nx2 + ny2;
        if (r2 > 1.01) continue;
        const clampedR = r2 > 1 ? Math.sqrt(r2) : 1;
        const x0 = nx / clampedR;
        const y0 = ny / clampedR;
        const x02 = x0 * x0;
        const y02 = y0 * y0;
        const a = 2 + x02 - y02;
        const b = 2 - x02 + y02;
        const c = SQRT2_2 * x0;
        const d = SQRT2_2 * y0;
        const uDisk = 0.5 * Math.sqrt(Math.max(0, a + c)) - 0.5 * Math.sqrt(Math.max(0, a - c));
        const vDisk = 0.5 * Math.sqrt(Math.max(0, b + d)) - 0.5 * Math.sqrt(Math.max(0, b - d));
        u = nx * (1 - s) + uDisk * s;
        v = ny * (1 - s) + vDisk * s;
      } else {
        // octagon / hexagon / diamond
        const r = Math.hypot(nx, ny);
        if (r > 0.0001) {
          const theta = Math.atan2(ny, nx);
          const rPoly = polygonRadiusAtAngle(shape, theta);
          if (r > rPoly * 1.01) continue;
          const rSq = 1 / Math.max(Math.abs(Math.cos(theta)), Math.abs(Math.sin(theta)));
          const t = Math.min(1, r / rPoly);
          const rMapped = t * rSq;
          const uPoly = rMapped * Math.cos(theta);
          const vPoly = rMapped * Math.sin(theta);
          u = nx * (1 - s) + uPoly * s;
          v = ny * (1 - s) + vPoly * s;
        }
      }

      const sx = cx + u * rx;
      const sy = cy + v * ry;
      if (sx < 0 || sx >= W - 1 || sy < 0 || sy >= H - 1) continue;

      // 쌍선형 보간 (부드럽고 선명한 획 유지)
      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * W + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + W * 4;
      const i11 = i01 + 4;

      const aVal =
        srcData[i00 + 3] * w00 +
        srcData[i10 + 3] * w10 +
        srcData[i01 + 3] * w01 +
        srcData[i11 + 3] * w11;
      if (aVal < 1) continue;

      const oi = (py * W + px) * 4;
      outData[oi] =
        (srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11) | 0;
      outData[oi + 1] =
        (srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11) |
        0;
      outData[oi + 2] =
        (srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11) |
        0;
      outData[oi + 3] = Math.min(255, Math.round(aVal));
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

interface GlyphSlot {
  ch: string;
  cx: number;
  cy: number;
  cellW: number;
  cellH: number;
}

// 꽉 찬 전각 격자 계산 (innerRect 전체를 100% 꽉 채워 놓고, 원·다각형은 워프 엔진이 곡선으로 녹임!)
function computeStampSlots(
  chars: string[],
  shape: StampShape,
  direction: StampDirection,
  colMode: "auto" | 1 | 2,
  innerW: number,
  innerH: number,
  spacingPct: number, // -12 ~ 30 (%)
  useWarp: boolean
): GlyphSlot[] {
  const n = chars.length;
  if (n === 0) return [];

  const isVertical = direction === "v-rtl" || direction === "v-ltr";
  const isRtl = direction === "v-rtl" || direction === "h-rtl";

  // 워프를 꺼둔 원형·다각형일 때만 직사각형 안전영역을 살짝 축소, 워프 ON이면 전체 100% 꽉 채움!
  let boxW = innerW;
  let boxH = innerH;
  if (!useWarp && (shape === "circle" || shape === "octagon" || shape === "hexagon")) {
    const k = n === 1 ? 0.8 : 0.74;
    boxW = innerW * k;
    boxH = innerH * k;
  } else if (!useWarp && shape === "diamond") {
    boxW = innerW * 0.56;
    boxH = innerH * 0.56;
  } else if (!useWarp && shape === "oval") {
    boxW = innerW * 0.76;
    boxH = innerH * 0.8;
  }

  const startX = (innerW - boxW) / 2;
  const startY = (innerH - boxH) / 2;

  let linesCount = 1;
  if (colMode === 1) {
    linesCount = 1;
  } else if (colMode === 2) {
    linesCount = n >= 2 ? 2 : 1;
  } else {
    if (isVertical) {
      if (shape === "oval" || shape === "vrect") {
        linesCount = n <= 3 ? 1 : 2;
      } else if (shape === "hrect") {
        linesCount = Math.min(n, Math.max(2, Math.ceil(n / 2)));
      } else {
        linesCount = n === 1 ? 1 : n <= 6 ? 2 : 3;
      }
    } else {
      if (shape === "hrect") {
        linesCount = n <= 4 ? 1 : 2;
      } else if (shape === "oval" || shape === "vrect") {
        linesCount = Math.min(n, Math.max(2, Math.ceil(n / 2)));
      } else {
        linesCount = n <= 2 ? 1 : n <= 6 ? 2 : 3;
      }
    }
  }

  const buckets: string[][] = Array.from({ length: linesCount }, () => []);
  const perLine = Math.ceil(n / linesCount);
  for (let i = 0; i < n; i++) {
    const lineIdx = Math.min(linesCount - 1, Math.floor(i / perLine));
    buckets[lineIdx].push(chars[i]);
  }

  const slots: GlyphSlot[] = [];
  const gapRatio = spacingPct / 100; // 음수면 바짝 밀착, 0이면 딱 붙음, 양수면 여유

  if (isVertical) {
    const colGap = linesCount > 1 ? boxW * gapRatio * 0.55 : 0;
    const colW = (boxW - colGap * (linesCount - 1)) / linesCount;

    buckets.forEach((colChars, li) => {
      if (colChars.length === 0) return;
      const visualColIdx = isRtl ? linesCount - 1 - li : li;
      const colX = startX + visualColIdx * (colW + colGap);
      const count = colChars.length;
      const rowGap = count > 1 ? boxH * gapRatio * 0.45 : 0;
      const rowH = (boxH - rowGap * (count - 1)) / count;

      colChars.forEach((ch, ri) => {
        slots.push({
          ch,
          cx: colX + colW / 2,
          cy: startY + ri * (rowH + rowGap) + rowH / 2,
          cellW: colW,
          cellH: rowH,
        });
      });
    });
  } else {
    const rowGap = linesCount > 1 ? boxH * gapRatio * 0.55 : 0;
    const rowH = (boxH - rowGap * (linesCount - 1)) / linesCount;

    buckets.forEach((rowChars, li) => {
      if (rowChars.length === 0) return;
      const rowY = startY + li * (rowH + rowGap);
      const count = rowChars.length;
      const colGap = count > 1 ? boxW * gapRatio * 0.45 : 0;
      const colW = (boxW - colGap * (count - 1)) / count;

      rowChars.forEach((ch, ci) => {
        const visualColIdx = isRtl ? count - 1 - ci : ci;
        slots.push({
          ch,
          cx: startX + visualColIdx * (colW + colGap) + colW / 2,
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
  // 도장 만들기 자체는 방문자도 사용할 수 있고,
  // 직인함·성명인 저장·공유 코드·삭제 버튼 등 개인 직인함 영역은 관리자 세션 확인 후에만 렌더링합니다.
  const { isAdmin } = useAdminSession();
  const [dict, setDict] = useState<KeyboardDict | null>(null);
  const [sealFontReady, setSealFontReady] = useState(false);

  // 도장 글자 & 한자 변환 상태
  const [text, setText] = useState("大韓民國");
  const [cursorPos, setCursorPos] = useState(4);
  const [hanjaOpen, setHanjaOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // 도장 옵션 — 기본값부터 "테두리에 꽉 차고 힘이 넘치는 전통 전각"으로 세팅!
  const [sealKind, setSealKind] = useState<SealKind>("name");
  const [shape, setShape] = useState<StampShape>("square");
  const [direction, setDirection] = useState<StampDirection>("v-rtl");
  const [colMode, setColMode] = useState<"auto" | 1 | 2>("auto");
  const [carveStyle, setCarveStyle] = useState<StampCarveStyle>("yin");
  const [inkHex, setInkHex] = useState<string>(INK_COLORS[0].hex);
  const [textureLevel, setTextureLevel] = useState<TextureLevel>("mild");
  const [textureSeed, setTextureSeed] = useState<number>(2026);
  // 모서리 깨짐 · 세월의 흔적(잔파 · 殘破) 조절 상태
  const [cornerChipLevel, setCornerChipLevel] = useState<number>(0); // 0 ~ 100%
  const [chipCorners, setChipCorners] = useState<Record<CornerKey, boolean>>({
    tl: true,
    tr: true,
    bl: true,
    br: true,
  });
  const [chipSeed, setChipSeed] = useState<number>(7713);

  // 도장틀 크기 · 비율 직접 조절 상태 (가로 · 세로 · 원형 지름 · 비율 고정 · 글자 장평)
  const [frameWidth, setFrameWidth] = useState<number>(500);     // 140 ~ 760px
  const [frameHeight, setFrameHeight] = useState<number>(500);   // 140 ~ 760px
  const [lockAspect, setLockAspect] = useState<boolean>(true);   // 원형·정사각 등 비율 고정
  const [glyphStretchX, setGlyphStretchX] = useState<number>(1); // 0.65 ~ 1.45 (글자 가로 장평)

  // 세밀 조절 슬라이더 (전부 도장 미리보기 바로 아래에 배치!)
  const [fontScale, setFontScale] = useState<number>(1.06);     // 0.72 ~ 1.32 (기본 106% 꽉 참!)
  const [strokeWeight, setStrokeWeight] = useState<number>(2);  // -3(아주 가늘게) ~ +8(아주 굵게)
  const [borderThick, setBorderThick] = useState<number>(14);   // 2 ~ 36px
  const [innerMargin, setInnerMargin] = useState<number>(6);    // 0(테두리 밀착!) ~ 42px
  const [spacingPct, setSpacingPct] = useState<number>(2);      // -10 ~ 28%
  const [shapeWarp, setShapeWarp] = useState<number>(0.82);     // 0 ~ 1 (원·다각형 모양 녹아들기!)
  const [cornerRadius, setCornerRadius] = useState<number>(22); // 0 ~ 70px
  const [showCarveGuide, setShowCarveGuide] = useState<boolean>(true);

  const imprintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const carveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [toast, setToast] = useState("");
  const toastTimerRef = useRef<number | null>(null);
  const [stampVault, setStampVault] = useState<SavedSealStamp[]>([]);
  const [editingStampId, setEditingStampId] = useState<string | null>(null);

  // PC ↔ 모바일 양방향 클라우드 동기화 상태
  const [syncCode, setSyncCode] = useState<string>("chamnongkkun");
  const [syncCodeDraft, setSyncCodeDraft] = useState<string>("chamnongkkun");
  const [syncPanelOpen, setSyncPanelOpen] = useState<boolean>(false);
  const [cloudSynced, setCloudSynced] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [savingStamp, setSavingStamp] = useState<boolean>(false);

  // 모바일 한 화면 편집용 탭 & 화면 크기 감지
  const [isMobileView, setIsMobileView] = useState<boolean>(false);
  const [mobilePreviewTab, setMobilePreviewTab] = useState<"imprint" | "carve">("imprint");
  const [mobileToolTab, setMobileToolTab] = useState<"frame" | "font" | "chip" | "shape">("frame");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileView(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const refreshCloudVault = useCallback(
    async (targetCode?: string, notify = false) => {
      setSyncing(true);
      try {
        const res = await syncStampVaultWithCloud(targetCode);
        setStampVault(res.stamps);
        setCloudSynced(res.synced);
        setSyncCode(res.code);
        setSyncCodeDraft(res.code);
        if (notify) {
          showToast(
            res.synced
              ? `☁️ PC·모바일 공유 직인함 동기화 완료! (${res.stamps.length}개)`
              : "오프라인(로컬) 직인함을 불러왔습니다."
          );
        }
      } finally {
        setSyncing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const initialCode = getStampSyncCode();
    setSyncCode(initialCode);
    setSyncCodeDraft(initialCode);
    if (!isAdmin) {
      // 방문자에게는 개인 직인함(성명인 등)을 불러오지 않습니다.
      setStampVault([]);
      setCloudSynced(false);
      return;
    }
    setStampVault(loadStampVault());
    refreshCloudVault(initialCode, false);

    const onFocus = () => {
      refreshCloudVault(getStampSyncCode(), false);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refreshCloudVault, isAdmin]);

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

  // 소전 서체는 사용자가 실제로 입력·저장할 때 지연 로드합니다.
  const sealFontRequestedRef = useRef(false);
  const [sealFontLoading, setSealFontLoading] = useState(false);
  const ensureSealFont = useCallback(() => {
    if (sealFontRequestedRef.current) return;
    sealFontRequestedRef.current = true;
    setSealFontLoading(true);
    loadStampSealFontOnce().then((ok) => {
      setSealFontLoading(false);
      if (ok) setSealFontReady(true);
    });
  }, []);

  const stampChars = useMemo(() => {
    return Array.from(text.replace(/\s+/g, "")).slice(0, 9);
  }, [text]);

  const hanjaCandidates = useMemo(() => {
    if (!dict)
      return {
        reading: "",
        items: [] as Array<{ hanja: string; hun: string; replaceLen: number; hasSeal: boolean }>,
      };
    const pos = Math.max(0, Math.min(cursorPos, text.length));
    const before = Array.from(text.slice(0, pos));
    if (before.length === 0) return { reading: "", items: [] };
    const last = before[before.length - 1];
    if (!isHangulSyllable(last)) return { reading: "", items: [] };

    const items: Array<{ hanja: string; hun: string; replaceLen: number; hasSeal: boolean }> = [];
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
    const str = dict.y[last] || "";
    for (const ch of Array.from(str)) {
      const info = dict.c[ch];
      const hasSeal = !!(info && (info[1] || info[2]));
      if (!hasSeal) continue;
      items.push({ hanja: ch, hun: info?.[0] || "", replaceLen: 1, hasSeal });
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

  const applyShapeDefaultSize = (targetShape: StampShape) => {
    const spec = SHAPE_LIST.find((s) => s.id === targetShape) || SHAPE_LIST[2];
    setFrameWidth(spec.w);
    setFrameHeight(spec.h);
    const isSymmetric =
      targetShape === "circle" ||
      targetShape === "square" ||
      targetShape === "octagon" ||
      targetShape === "diamond";
    setLockAspect(isSymmetric);
    setGlyphStretchX(1);
  };

  const handleSelectShape = (nextShape: StampShape) => {
    setShape(nextShape);
    applyShapeDefaultSize(nextShape);
    if (nextShape === "hrect" && (direction === "v-rtl" || direction === "v-ltr")) {
      setDirection("h-ltr");
    } else if (nextShape !== "hrect" && (direction === "h-ltr" || direction === "h-rtl")) {
      setDirection("v-rtl");
    }
  };

  // 현재 입력한 글자 수·방향·줄 수에 맞춰 도장틀 가로·세로를 황금비율로 자동 맞춤!
  const handleAutoFitFrame = () => {
    const n = Math.max(1, stampChars.length);
    const isVertical = direction === "v-rtl" || direction === "v-ltr";
    let lines = 1;
    if (colMode === 1) lines = 1;
    else if (colMode === 2) lines = n >= 2 ? 2 : 1;
    else {
      if (isVertical) {
        if (shape === "oval" || shape === "vrect") lines = n <= 3 ? 1 : 2;
        else if (shape === "hrect") lines = Math.min(n, Math.max(2, Math.ceil(n / 2)));
        else lines = n === 1 ? 1 : n <= 6 ? 2 : 3;
      } else {
        if (shape === "hrect") lines = n <= 4 ? 1 : 2;
        else if (shape === "oval" || shape === "vrect") lines = Math.min(n, Math.max(2, Math.ceil(n / 2)));
        else lines = n <= 2 ? 1 : n <= 6 ? 2 : 3;
      }
    }
    const perLine = Math.ceil(n / lines);
    const cols = isVertical ? lines : perLine;
    const rows = isVertical ? perLine : lines;

    // 소전체 한 글자의 자연스러운 가로:세로 비율(약 0.8:1)을 반영해 빈 여백 없이 맞춤
    const cellW = 104;
    const cellH = 128;
    const pad = (borderThick + innerMargin) * 2 + 24;
    let targetW = cols * cellW + pad;
    let targetH = rows * cellH + pad;

    // 너무 크거나 작지 않도록 150~680 범위로 비율 유지 스케일링
    const maxDim = Math.max(targetW, targetH);
    if (maxDim > 640) {
      const k = 640 / maxDim;
      targetW *= k;
      targetH *= k;
    } else if (maxDim < 360) {
      const k = 360 / maxDim;
      targetW *= k;
      targetH *= k;
    }

    const round10 = (v: number) => Math.max(140, Math.min(760, Math.round(v / 10) * 10));
    const nextW = round10(targetW);
    const nextH = round10(targetH);

    if (shape === "circle" || shape === "square" || shape === "octagon" || shape === "diamond") {
      if (nextW === nextH) {
        setLockAspect(true);
      } else {
        setLockAspect(false);
      }
    } else {
      setLockAspect(false);
    }
    setFrameWidth(nextW);
    setFrameHeight(nextH);
    setGlyphStretchX(1);
    showToast(`글자 ${n}자에 딱 맞게 도장틀을 ${nextW} × ${nextH}로 맞췄습니다!`);
  };

  // 전통 낙인 6종 용도 선택 시 전통 전각 규격 자동 추천
  const handleSelectSealKind = (kind: SealKind) => {
    setSealKind(kind);
    if (kind === "name") {
      // 성명인: 정사각 음각(白文), 굵고 당당한 획
      setShape("square");
      applyShapeDefaultSize("square");
      setDirection("v-rtl");
      setColMode("auto");
      setCarveStyle("yin");
      setStrokeWeight(2);
      setBorderThick(14);
      setInnerMargin(6);
      setCornerRadius(20);
    } else if (kind === "pen") {
      // 아호인: 정사각 양각(朱文), 단정하고 세밀한 세주문
      setShape("square");
      applyShapeDefaultSize("square");
      setDirection("v-rtl");
      setColMode("auto");
      setCarveStyle("yang");
      setStrokeWeight(-1);
      setBorderThick(10);
      setInnerMargin(6);
      setCornerRadius(16);
    } else if (kind === "head") {
      // 두인(引首印): 세로 직사각 양각, 세로 1줄
      setShape("vrect");
      setFrameWidth(220);
      setFrameHeight(560);
      setLockAspect(false);
      setGlyphStretchX(1);
      setDirection("v-rtl");
      setColMode(1);
      setCarveStyle("yang");
      setStrokeWeight(0);
      setBorderThick(10);
      setInnerMargin(5);
      setCornerRadius(14);
    } else if (kind === "leisure") {
      // 유인(遊印): 원형 양각, 모양에 그림처럼 녹아들기
      setShape("circle");
      applyShapeDefaultSize("circle");
      setDirection("v-rtl");
      setColMode("auto");
      setCarveStyle("yang");
      setStrokeWeight(0);
      setBorderThick(10);
      setInnerMargin(4);
      setShapeWarp(0.85);
    } else if (kind === "collector") {
      // 수장인(收藏印): 세로 직사각 양각, 정갈한 세주문
      setShape("vrect");
      applyShapeDefaultSize("vrect");
      setDirection("v-rtl");
      setColMode("auto");
      setCarveStyle("yang");
      setStrokeWeight(-1);
      setBorderThick(9);
      setInnerMargin(5);
      setCornerRadius(10);
    } else if (kind === "appreciation") {
      // 감상인(鑑賞印): 팔각형 양각, 모양 녹아들기
      setShape("octagon");
      applyShapeDefaultSize("octagon");
      setDirection("v-rtl");
      setColMode("auto");
      setCarveStyle("yang");
      setStrokeWeight(0);
      setBorderThick(10);
      setInnerMargin(5);
      setShapeWarp(0.85);
    }
    showToast(`${SEAL_KIND_MAP[kind].label}(${SEAL_KIND_MAP[kind].hanja}) 전통 규격으로 맞췄습니다!`);
  };

  const currentShapeSpec = SHAPE_LIST.find((s) => s.id === shape) || SHAPE_LIST[2];

  // 핵심 도장 렌더링 엔진 (꽉 찬 테두리 + 원·다각형 모양 녹아들기 + 세밀~굵게 획 굵기!)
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
      const W = Math.max(140, Math.min(760, frameWidth));
      const H = Math.max(140, Math.min(760, frameHeight));
      const scale = options.pixelScale;

      targetCanvas.width = Math.round(W * scale);
      targetCanvas.height = Math.round(H * scale);
      const ctx = targetCanvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);

      const work = document.createElement("canvas");
      work.width = targetCanvas.width;
      work.height = targetCanvas.height;
      const wCtx = work.getContext("2d");
      if (!wCtx) return;
      wCtx.scale(scale, scale);

      // 說文 스프라이트 fallback 로드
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

      const outerPad = Math.max(6, Math.min(12, Math.round(Math.min(W, H) * 0.04)));
      const bw = Math.min(borderThick, Math.floor(Math.min(W, H) * 0.14));
      const outerX = outerPad;
      const outerY = outerPad;
      const outerW = W - outerPad * 2;
      const outerH = H - outerPad * 2;

      // 1) 도장 외곽 / 몸통 그리기
      if (carveStyle === "yin") {
        wCtx.fillStyle = inkHex;
        traceShapePath(wCtx, shape, outerX, outerY, outerW, outerH, cornerRadius);
        wCtx.fill();
      } else {
        wCtx.strokeStyle = inkHex;
        wCtx.lineWidth = bw;
        wCtx.lineJoin = "round";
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

      // 2) 글자가 들어갈 내부 꽉 찬 영역 계산 (테두리 굵기 + 안쪽 여백만 제외 → 꽉 찬 느낌!)
      const effectiveBorder = carveStyle === "yin" ? Math.max(4, bw * 0.55) : bw;
      const insetTotal = effectiveBorder + innerMargin;
      const innerX = outerX + insetTotal;
      const innerY = outerY + insetTotal;
      const innerW = Math.max(40, outerW - insetTotal * 2);
      const innerH = Math.max(40, outerH - insetTotal * 2);

      const useWarp = spec.canWarp && shapeWarp > 0.01;
      const slots = computeStampSlots(
        stampChars,
        shape,
        direction,
        colMode,
        innerW,
        innerH,
        spacingPct,
        useWarp
      );

      // 글자 전용 캔버스에 꽉 차게 그림 (필요 시 가늘게/굵게 획 조절!)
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
          const cx = innerX + slot.cx;
          const cy = innerY + slot.cy;

          tCtx.save();
          tCtx.translate(cx, cy);

          if (sealFontReady && code && isHanjaChar(ch)) {
            const sealStr = hexToSealUnicode(code);
            if (sealStr) {
              // 바탕3 황금비율 웹폰트(약 0.78:1)를 셀 크기에 꽉 차게 맞춤 (+ 사용자 가로 장평 반영)
              const baseSize = drawH * 1.04;
              const estGlyphW = baseSize * 0.76;
              const desiredSx =
                Math.max(0.58, Math.min(1.85, drawW / Math.max(1, estGlyphW))) * glyphStretchX;
              const desiredSy = Math.max(0.75, Math.min(1.25, drawH / Math.max(1, baseSize * 0.88)));
              tCtx.scale(desiredSx, desiredSy);
              tCtx.font = `400 ${Math.round(baseSize)}px "${SEAL_WEBFONT_NAME}"`;
              tCtx.textAlign = "center";
              tCtx.textBaseline = "middle";
              tCtx.lineJoin = "round";
              tCtx.lineCap = "round";
              const yOff = baseSize * 0.03;

              if (strokeWeight > 0) {
                // 굵게 (전각의 힘 있는 획)
                tCtx.fillStyle = inkHex;
                tCtx.strokeStyle = inkHex;
                tCtx.lineWidth = Math.max(1, baseSize * strokeWeight * 0.0115);
                tCtx.strokeText(sealStr, 0, yOff);
                tCtx.fillText(sealStr, 0, yOff);
              } else if (strokeWeight < 0) {
                // 세밀하게/가늘게 (세주문 細朱文 스타일: 외곽선에서 균일하게 깎아냄!)
                const gBuf = document.createElement("canvas");
                const gSize = Math.round(Math.max(120, baseSize * 1.5) * scale);
                gBuf.width = gSize;
                gBuf.height = gSize;
                const gCtx = gBuf.getContext("2d");
                if (gCtx) {
                  gCtx.scale(scale, scale);
                  const half = gSize / (2 * scale);
                  gCtx.font = `400 ${Math.round(baseSize)}px "${SEAL_WEBFONT_NAME}"`;
                  gCtx.textAlign = "center";
                  gCtx.textBaseline = "middle";
                  gCtx.lineJoin = "round";
                  gCtx.fillStyle = inkHex;
                  gCtx.fillText(sealStr, half, half + yOff);
                  gCtx.globalCompositeOperation = "destination-out";
                  gCtx.strokeStyle = "#000000";
                  gCtx.lineWidth = Math.max(0.8, baseSize * Math.abs(strokeWeight) * 0.0095);
                  gCtx.strokeText(sealStr, half, half + yOff);
                  const drawSpan = gSize / scale;
                  tCtx.drawImage(gBuf, -drawSpan / 2, -drawSpan / 2, drawSpan, drawSpan);
                }
              } else {
                tCtx.fillStyle = inkHex;
                tCtx.fillText(sealStr, 0, yOff);
              }
              tCtx.restore();
              continue;
            }
          }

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
              tCtx.drawImage(tintBuf, -drawW / 2, -drawH / 2, drawW, drawH);
              tCtx.restore();
              continue;
            }
          }

          const fSize = Math.min(drawW, drawH) * 0.86;
          tCtx.fillStyle = inkHex;
          tCtx.font = `700 ${Math.round(fSize)}px ${serifFallback}`;
          tCtx.textAlign = "center";
          tCtx.textBaseline = "middle";
          tCtx.fillText(ch, 0, fSize * 0.04);
          tCtx.restore();
        }

        // 원형·타원·팔각·육각·마름모 모양에 글씨가 그림처럼 녹아들도록 워프 적용!
        const finalTextLayer = useWarp
          ? warpTextLayerToShape(
              textLayer,
              shape,
              {
                x: innerX * scale,
                y: innerY * scale,
                w: innerW * scale,
                h: innerH * scale,
              },
              shapeWarp
            )
          : textLayer;

        // 도장 내부 모양으로 깔끔하게 클리핑 (양각은 테두리에 자연스럽게 접변, 음각은 바깥 뚫림 방지)
        wCtx.save();
        const clipInset = carveStyle === "yin" ? Math.max(3, bw * 0.35) : Math.max(2, bw * 0.55);
        traceShapePath(
          wCtx,
          shape,
          outerX + clipInset,
          outerY + clipInset,
          outerW - clipInset * 2,
          outerH - clipInset * 2,
          Math.max(0, cornerRadius - clipInset * 0.4)
        );
        wCtx.clip();

        wCtx.setTransform(1, 0, 0, 1, 0, 0);
        if (carveStyle === "yin") {
          wCtx.globalCompositeOperation = "destination-out";
          wCtx.drawImage(finalTextLayer, 0, 0);
        } else {
          wCtx.globalCompositeOperation = "source-over";
          wCtx.drawImage(finalTextLayer, 0, 0);
        }
        wCtx.restore();
      }

      // 3) 전각 돌 질감 (파임·인주 결 효과)
      if (textureLevel !== "clean") {
        const rand = mulberry32(textureSeed);
        const isClassic = textureLevel === "classic";
        const speckleCount = isClassic ? 620 : 240;
        const edgeChips = isClassic ? 26 : 10;

        wCtx.save();
        wCtx.globalCompositeOperation = "destination-out";

        for (let i = 0; i < speckleCount; i++) {
          const px = outerX + rand() * outerW;
          const py = outerY + rand() * outerH;
          const rx = (isClassic ? 0.85 : 0.6) + rand() * (isClassic ? 2.4 : 1.4);
          const ry = (isClassic ? 0.65 : 0.45) + rand() * (isClassic ? 1.8 : 1.1);
          const rot = rand() * Math.PI;
          const alpha = (isClassic ? 0.42 : 0.25) + rand() * (isClassic ? 0.52 : 0.42);
          wCtx.fillStyle = `rgba(0,0,0,${alpha.toFixed(2)})`;
          wCtx.beginPath();
          wCtx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
          wCtx.fill();
        }

        for (let i = 0; i < edgeChips; i++) {
          let ex = outerX;
          let ey = outerY;
          const ang = rand() * Math.PI * 2;
          if (shape === "circle" || shape === "oval") {
            const rOff = (rand() - 0.5) * bw * 0.6;
            ex = outerX + outerW / 2 + Math.cos(ang) * (outerW / 2 + rOff);
            ey = outerY + outerH / 2 + Math.sin(ang) * (outerH / 2 + rOff);
          } else if (shape === "octagon" || shape === "hexagon" || shape === "diamond") {
            const rp = polygonRadiusAtAngle(shape, ang);
            const rOff = (rand() - 0.5) * bw * 0.5;
            ex = outerX + outerW / 2 + Math.cos(ang) * (outerW / 2 * rp + rOff);
            ey = outerY + outerH / 2 + Math.sin(ang) * (outerH / 2 * rp + rOff);
          } else {
            const side = Math.floor(rand() * 4);
            const t = rand();
            const jitter = (rand() - 0.5) * bw * 0.65;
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
          const chipR = (isClassic ? 2.4 : 1.5) + rand() * (isClassic ? 4.8 : 2.8);
          wCtx.fillStyle = `rgba(0,0,0,${(0.65 + rand() * 0.35).toFixed(2)})`;
          wCtx.beginPath();
          wCtx.ellipse(ex, ey, chipR, chipR * (0.45 + rand() * 0.55), rand() * Math.PI, 0, Math.PI * 2);
          wCtx.fill();
        }
        wCtx.restore();
      }

      // 3-2) 세월의 흔적 · 모서리 깨짐(잔파 · 殘破 / 파변 · 破邊)
      if (cornerChipLevel > 0) {
        const chipRand = mulberry32(chipSeed);
        const t = Math.max(0, Math.min(1, cornerChipLevel / 100));
        const minSide = Math.min(outerW, outerH);
        const cxMid = outerX + outerW / 2;
        const cyMid = outerY + outerH / 2;

        // 도장 모양별 4개 모서리(귀퉁이) 기준 좌표와 안쪽 방향 각도 계산
        const getCornerAnchor = (key: CornerKey): { x: number; y: number; diagAng: number } => {
          const sx = key === "tl" || key === "bl" ? -1 : 1;
          const sy = key === "tl" || key === "tr" ? -1 : 1;
          const diagAng = Math.atan2(sy, sx); // 중심→모서리 방향

          if (shape === "circle" || shape === "oval") {
            const ang = diagAng;
            return {
              x: cxMid + Math.cos(ang) * (outerW / 2),
              y: cyMid + Math.sin(ang) * (outerH / 2),
              diagAng,
            };
          }
          if (shape === "octagon" || shape === "hexagon" || shape === "diamond") {
            const ang = diagAng;
            const rp = polygonRadiusAtAngle(shape, ang);
            return {
              x: cxMid + Math.cos(ang) * (outerW / 2) * rp,
              y: cyMid + Math.sin(ang) * (outerH / 2) * rp,
              diagAng,
            };
          }
          // 사각·직사각
          return {
            x: sx < 0 ? outerX : outerX + outerW,
            y: sy < 0 ? outerY : outerY + outerH,
            diagAng,
          };
        };

        wCtx.save();
        wCtx.globalCompositeOperation = "destination-out";

        const cornerOrder: CornerKey[] = ["tl", "tr", "bl", "br"];
        for (const key of cornerOrder) {
          // 각 모서리의 난수 시퀀스를 일정하게 소비해 다른 모서리 토글 시 모양이 안 튀도록 유지
          const weightVar = 0.58 + chipRand() * 0.72;
          const jitterAlong = (chipRand() - 0.5) * minSide * 0.05;
          const rotJitter = (chipRand() - 0.5) * 0.45;
          const shardCount = 2 + Math.floor(chipRand() * 3);
          const subSeeds = Array.from({ length: 6 }, () => ({
            a: chipRand(),
            b: chipRand(),
            c: chipRand(),
            d: chipRand(),
          }));

          if (!chipCorners[key]) continue;

          const { x: ax, y: ay, diagAng } = getCornerAnchor(key);
          const tanAng = diagAng + Math.PI / 2;
          // 모서리 주 파임 크기 (글자 영역은 크게 해치지 않으면서 모서리가 자연스럽게 떨어져 나감)
          const mainSpan = minSide * (0.045 + 0.125 * t) * weightVar;
          const mainDepth = Math.min(bw * 1.45 + minSide * 0.065 * t, mainSpan * 0.78);

          // 1층: 주 모서리 파임 (비스듬히 깎여 나간 석재 단면)
          const mx = ax + Math.cos(tanAng) * jitterAlong - Math.cos(diagAng) * (mainDepth * 0.18);
          const my = ay + Math.sin(tanAng) * jitterAlong - Math.sin(diagAng) * (mainDepth * 0.18);
          carveJaggedShard(wCtx, mx, my, mainSpan, mainDepth, tanAng + rotJitter, chipRand, 0.96);

          // 2층: 주 파임 주변의 거친 잔파편 & 미세 균열
          for (let s = 0; s < shardCount; s++) {
            const ss = subSeeds[s];
            const offsetT = (ss.a - 0.5) * mainSpan * 1.9;
            const offsetIn = (ss.b - 0.3) * mainDepth * 0.85;
            const px = ax + Math.cos(tanAng) * offsetT - Math.cos(diagAng) * offsetIn;
            const py = ay + Math.sin(tanAng) * offsetT - Math.sin(diagAng) * offsetIn;
            const sr = mainSpan * (0.22 + ss.c * 0.32);
            const sd = mainDepth * (0.28 + ss.d * 0.35);
            carveJaggedShard(wCtx, px, py, sr, sd, tanAng + (ss.a - 0.5) * 1.2, chipRand, 0.8 + ss.d * 0.2);
          }

          // 미세한 돌가루 점 (파단면 가장자리)
          const dustCount = Math.round(6 + 14 * t);
          for (let d = 0; d < dustCount; d++) {
            const distT = (chipRand() - 0.5) * mainSpan * 2.4;
            const distIn = chipRand() * mainDepth * 1.35;
            const dx = ax + Math.cos(tanAng) * distT - Math.cos(diagAng) * distIn;
            const dy = ay + Math.sin(tanAng) * distT - Math.sin(diagAng) * distIn;
            const dr = 0.8 + chipRand() * (2.2 + 2.5 * t);
            wCtx.fillStyle = `rgba(0,0,0,${(0.55 + chipRand() * 0.45).toFixed(2)})`;
            wCtx.beginPath();
            wCtx.ellipse(dx, dy, dr, dr * (0.5 + chipRand() * 0.6), chipRand() * Math.PI, 0, Math.PI * 2);
            wCtx.fill();
          }
        }

        // 3층: 테두리 변 파임 (파변 · 破邊 — 강도 20% 이상일 때 변 중간에도 자연스러운 세월의 틈)
        if (cornerChipLevel >= 20) {
          const edgeNotches = Math.round(2 + 6 * t);
          for (let i = 0; i < edgeNotches; i++) {
            let ex = outerX;
            let ey = outerY;
            let edgeAng = 0;
            const pos = 0.16 + chipRand() * 0.68;

            if (shape === "circle" || shape === "oval") {
              const ang = chipRand() * Math.PI * 2;
              ex = cxMid + Math.cos(ang) * (outerW / 2);
              ey = cyMid + Math.sin(ang) * (outerH / 2);
              edgeAng = ang + Math.PI / 2;
            } else if (shape === "octagon" || shape === "hexagon" || shape === "diamond") {
              const ang = chipRand() * Math.PI * 2;
              const rp = polygonRadiusAtAngle(shape, ang);
              ex = cxMid + Math.cos(ang) * (outerW / 2) * rp;
              ey = cyMid + Math.sin(ang) * (outerH / 2) * rp;
              edgeAng = ang + Math.PI / 2;
            } else {
              const side = Math.floor(chipRand() * 4);
              if (side === 0) {
                ex = outerX + pos * outerW;
                ey = outerY;
                edgeAng = 0;
              } else if (side === 1) {
                ex = outerX + outerW;
                ey = outerY + pos * outerH;
                edgeAng = Math.PI / 2;
              } else if (side === 2) {
                ex = outerX + pos * outerW;
                ey = outerY + outerH;
                edgeAng = 0;
              } else {
                ex = outerX;
                ey = outerY + pos * outerH;
                edgeAng = Math.PI / 2;
              }
            }

            const nLen = (5 + chipRand() * 14) * (0.6 + t * 0.9);
            const nDepth = Math.min(bw * 1.15, (3 + chipRand() * 7) * (0.55 + t * 0.85));
            carveJaggedShard(wCtx, ex, ey, nLen, nDepth, edgeAng + (chipRand() - 0.5) * 0.3, chipRand, 0.88 + chipRand() * 0.12);
          }
        }

        wCtx.restore();
      }

      // 4) 최종 출력 (새길 모양이면 좌우 반전)
      ctx.save();
      if (options.mirror) {
        ctx.translate(targetCanvas.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(work, 0, 0);
      ctx.restore();

      // 5) 새길 모양 십자 안내선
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
      frameWidth,
      frameHeight,
      glyphStretchX,
      stampChars,
      dict,
      sealFontReady,
      borderThick,
      innerMargin,
      carveStyle,
      inkHex,
      cornerRadius,
      direction,
      colMode,
      spacingPct,
      fontScale,
      strokeWeight,
      shapeWarp,
      textureLevel,
      textureSeed,
      cornerChipLevel,
      chipCorners,
      chipSeed,
    ]
  );

  // 실시간 2종 캔버스 렌더링 (슬라이더 조절 시 부드럽게 즉시 반영!)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (imprintCanvasRef.current && !cancelled) {
        await renderStampToCanvas(imprintCanvasRef.current, {
          mirror: false,
          withGuide: false,
          pixelScale: 1.25,
        });
      }
      if (carveCanvasRef.current && !cancelled) {
        await renderStampToCanvas(carveCanvasRef.current, {
          mirror: true,
          withGuide: showCarveGuide,
          pixelScale: 1.25,
        });
      }
    }, 16);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [renderStampToCanvas, showCarveGuide]);

  const handleDownloadPng = async (mirror: boolean) => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    const hiCanvas = document.createElement("canvas");
    await renderStampToCanvas(hiCanvas, { mirror, withGuide: false, pixelScale: 2.2 });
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

  const buildCurrentStampConfig = (): StampConfig => ({
    text,
    sealKind,
    shape,
    frameWidth,
    frameHeight,
    lockAspect,
    glyphStretchX,
    direction,
    colMode,
    carveStyle,
    inkHex,
    fontScale,
    strokeWeight,
    borderThick,
    innerMargin,
    spacingPct,
    shapeWarp,
    cornerRadius,
    textureLevel,
    textureSeed,
    cornerChipLevel,
    chipCorners,
    chipSeed,
  });

  // 기존 저장된 도장을 불러와 바로 수정할 수 있도록 모든 설정 복원
  const handleLoadStampForEdit = (st: SavedSealStamp) => {
    setEditingStampId(st.id);
    if (st.config) {
      const cfg = st.config;
      setText(cfg.text || st.label);
      setCursorPos((cfg.text || st.label).length);
      setSealKind(cfg.sealKind || st.kind || "name");
      const validShape = SHAPE_LIST.some((s) => s.id === cfg.shape)
        ? (cfg.shape as StampShape)
        : "square";
      setShape(validShape);
      setFrameWidth(cfg.frameWidth || 500);
      setFrameHeight(cfg.frameHeight || 500);
      setLockAspect(typeof cfg.lockAspect === "boolean" ? cfg.lockAspect : true);
      setGlyphStretchX(cfg.glyphStretchX || 1);
      const validDir = DIRECTION_LIST.some((d) => d.id === cfg.direction)
        ? (cfg.direction as StampDirection)
        : "v-rtl";
      setDirection(validDir);
      setColMode(cfg.colMode ?? "auto");
      setCarveStyle(cfg.carveStyle === "yang" ? "yang" : "yin");
      setInkHex(cfg.inkHex || INK_COLORS[0].hex);
      setFontScale(cfg.fontScale || 1.06);
      setStrokeWeight(typeof cfg.strokeWeight === "number" ? cfg.strokeWeight : 2);
      setBorderThick(cfg.borderThick || 14);
      setInnerMargin(typeof cfg.innerMargin === "number" ? cfg.innerMargin : 6);
      setSpacingPct(typeof cfg.spacingPct === "number" ? cfg.spacingPct : 2);
      setShapeWarp(typeof cfg.shapeWarp === "number" ? cfg.shapeWarp : 0.82);
      setCornerRadius(typeof cfg.cornerRadius === "number" ? cfg.cornerRadius : 22);
      setTextureLevel(cfg.textureLevel || "mild");
      setTextureSeed(cfg.textureSeed || 2026);
      setCornerChipLevel(typeof cfg.cornerChipLevel === "number" ? cfg.cornerChipLevel : 0);
      if (cfg.chipCorners) setChipCorners(cfg.chipCorners);
      setChipSeed(cfg.chipSeed || 7713);
      showToast(`「${st.label}」 도장을 불러왔습니다! 원하는 대로 고친 뒤 「💾 수정 저장」을 누르세요.`);
    } else {
      // 이전 버전에서 저장된 도장도 글자·용도·모양·비율을 최대한 복원해 수정 가능!
      const validShape = SHAPE_LIST.some((s) => s.id === st.shape)
        ? (st.shape as StampShape)
        : "square";
      setText(st.label || "");
      setCursorPos((st.label || "").length);
      if (st.kind) setSealKind(st.kind);
      setShape(validShape);
      const asp = st.aspect && st.aspect > 0 ? st.aspect : 1;
      const baseH = asp >= 1 ? Math.round(500 / asp) : 520;
      const baseW = asp >= 1 ? 500 : Math.round(520 * asp);
      setFrameWidth(Math.max(140, Math.min(760, Math.round(baseW / 10) * 10)));
      setFrameHeight(Math.max(140, Math.min(760, Math.round(baseH / 10) * 10)));
      setLockAspect(Math.abs(asp - 1) < 0.05);
      showToast(`「${st.label}」 기존 도장을 불러왔습니다! 다듬은 뒤 「💾 수정 저장」을 누르세요.`);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleRegisterMyStamp = async (asNew = false) => {
    if (stampChars.length === 0) return showToast("먼저 도장에 넣을 글자를 입력해 주세요.");
    if (savingStamp) return;
    setSavingStamp(true);
    try {
      const stampCanvas = document.createElement("canvas");
      await renderStampToCanvas(stampCanvas, { mirror: false, withGuide: false, pixelScale: 1.0 });
      const dataUrl = stampCanvas.toDataURL("image/png");
      const label = stampChars.join("");
      const targetId = !asNew && editingStampId ? editingStampId : undefined;
      const { item, stamps, synced } = await saveStampToCloudAndLocal(
        {
          label,
          kind: sealKind,
          shape,
          aspect: frameWidth / Math.max(1, frameHeight),
          dataUrl,
          config: buildCurrentStampConfig(),
        },
        targetId,
        syncCode
      );
      setStampVault(stamps);
      setCloudSynced(synced);
      setEditingStampId(item.id);
      showToast(
        targetId
          ? synced
            ? `☁️ 「${label}」 도장 수정 완료! PC·모바일에 자동 공유됩니다.`
            : `「${label}」 도장 수정 완료! (로컬 저장)`
          : synced
            ? `☁️ [${SEAL_KIND_MAP[sealKind].label}] 「${label}」 저장 완료! PC·모바일 공유됨 (${stamps.length}/${MAX_STAMPS})`
            : `[${SEAL_KIND_MAP[sealKind].label}] 「${label}」 저장 완료! (${stamps.length}/${MAX_STAMPS})`
      );
    } finally {
      setSavingStamp(false);
    }
  };

  const handleDeleteVaultStamp = async (id: string) => {
    const { stamps, synced } = await deleteStampFromCloudAndLocal(id, syncCode);
    setStampVault(stamps);
    setCloudSynced(synced);
    if (editingStampId === id) setEditingStampId(null);
    showToast(synced ? "☁️ 직인함에서 도장을 삭제했습니다 (PC·모바일 동시 반영)." : "직인함에서 도장을 삭제했습니다.");
  };

  const handleApplySyncCode = async () => {
    const nextCode = setStampSyncCode(syncCodeDraft);
    setSyncCode(nextCode);
    setSyncCodeDraft(nextCode);
    setEditingStampId(null);
    await refreshCloudVault(nextCode, true);
    setSyncPanelOpen(false);
  };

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

  const strokeWeightLabel =
    strokeWeight < 0
      ? `세밀 ${strokeWeight}`
      : strokeWeight === 0
        ? "기본"
        : `굵게 +${strokeWeight}`;

  // 미리보기 화면에서 도장틀 크기(가로·세로·원형 지름) 변화가 실제 비율대로 눈에 보이게 표시
  // (모바일은 상단 고정 한 화면 편집을 위해 아담한 0.21배율, PC는 0.36배율!)
  const previewZoom = isMobileView ? 0.21 : 0.36;
  const previewStyle: React.CSSProperties = {
    width: `${Math.round(frameWidth * previewZoom)}px`,
    height: `${Math.round(frameHeight * previewZoom)}px`,
    maxWidth: "100%",
    maxHeight: isMobileView ? "136px" : "260px",
    objectFit: "contain",
  };
  const ratioText =
    frameWidth >= frameHeight
      ? `${(frameWidth / Math.max(1, frameHeight)).toFixed(1)} : 1`
      : `1 : ${(frameHeight / Math.max(1, frameWidth)).toFixed(1)}`;
  const editingStamp = editingStampId
    ? stampVault.find((s) => s.id === editingStampId) || null
    : null;

  const handleUniformScaleChange = (nextSize: number) => {
    const baseMax = Math.max(frameWidth, frameHeight, 1);
    const ratioW = frameWidth / baseMax;
    const ratioH = frameHeight / baseMax;
    const round10 = (v: number) => Math.max(140, Math.min(760, Math.round(v / 10) * 10));
    setFrameWidth(round10(nextSize * ratioW));
    setFrameHeight(round10(nextSize * ratioH));
  };

  return (
    <div
      className="space-y-4"
      onPointerDown={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest("button, textarea, input, select, [role='button'], a")) ensureSealFont();
      }}
    >
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-foreground text-background text-xs sm:text-sm font-bold shadow-xl max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. 도장 실시간 미리보기 + 바로 아래 밀착 조절 바 (모바일 상단 고정 한 화면 편집!) */}
      {/* ================================================================= */}
      <section className="rounded-[24px] sm:rounded-3xl bg-white/95 border border-[#b83a2d]/15 shadow-sm">
        {/* PC 상단 제목줄 */}
        <div className="hidden md:flex px-6 py-3 rounded-t-[28px] bg-[#faf6ee]/70 border-b border-[#b83a2d]/10 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#b83a2d] text-white text-sm font-serif font-black">
              印
            </span>
            <h2 className="t-h3 text-foreground">
              도장 실시간 미리보기 (찍힌 모양 · 새길 모양)
            </h2>
            {editingStamp && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] text-xs font-black">
                ✏️ 「{editingStamp.label}」 수정 중
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {sealFontLoading && !sealFontReady && (
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-900 text-xs font-bold">
                ⏳ 소전 서체 준비 중
              </span>
            )}
            {sealFontReady && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-600/10 text-emerald-700 text-xs font-bold">
                ✓ 소전 글꼴
              </span>
            )}
            {isAdmin && (editingStamp ? (
              <>
                <button
                  type="button"
                  disabled={savingStamp}
                  onClick={() => handleRegisterMyStamp(false)}
                  className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {savingStamp ? "저장 중…" : "💾 수정 덮어쓰기"}
                </button>
                <button
                  type="button"
                  disabled={savingStamp}
                  onClick={() => handleRegisterMyStamp(true)}
                  className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 border border-amber-600/25 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  + 새 도장 저장
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStampId(null)}
                  className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold cursor-pointer"
                >
                  취소
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={savingStamp}
                onClick={() => handleRegisterMyStamp(false)}
                className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 border border-amber-600/25 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
              >
                {savingStamp
                  ? "저장 중…"
                  : `🏮 ${SEAL_KIND_MAP[sealKind].label} 저장 (${stampVault.length}/${MAX_STAMPS})`}
              </button>
            ))}
            <button
              type="button"
              onClick={handleDownloadComparison}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground text-xs font-bold cursor-pointer transition-colors"
            >
              🖼️ 2종 저장
            </button>
          </div>
        </div>

        {/* 실시간 미리보기 — 모바일에서는 화면 상단에 딱 고정(sticky)되어 조절 툴과 한 화면에서 변화 확인! */}
        <div className="sticky top-14 sm:top-20 z-30 md:static bg-white/98 md:bg-transparent backdrop-blur-md md:backdrop-blur-none rounded-t-[24px] md:rounded-none border-b border-[#b83a2d]/15 md:border-b-0 shadow-sm md:shadow-none">
          {/* 모바일 전용 상단 1줄 컨트롤 바 (찍힌/반전 전환 + 빠른 저장) */}
          <div className="md:hidden px-3 pt-2 pb-1.5 flex items-center justify-between gap-1.5 border-b border-[#b83a2d]/10 bg-[#faf6ee]/90 rounded-t-[24px]">
            <div className="inline-flex shrink-0 rounded-full bg-white border border-[#b83a2d]/20 p-0.5 text-xs whitespace-nowrap">
              <button
                type="button"
                onClick={() => setMobilePreviewTab("imprint")}
                className={`px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mobilePreviewTab === "imprint"
                    ? "bg-[#b83a2d] text-white"
                    : "text-foreground/70"
                }`}
              >
                ① 찍힌 모양
              </button>
              <button
                type="button"
                onClick={() => setMobilePreviewTab("carve")}
                className={`px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  mobilePreviewTab === "carve"
                    ? "bg-stone-800 text-white"
                    : "text-foreground/70"
                }`}
              >
                ② 새길 반전
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isAdmin && (
              <button
                type="button"
                disabled={savingStamp}
                onClick={() => handleRegisterMyStamp(false)}
                className={`px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                  editingStamp
                    ? "bg-[#b83a2d] text-white"
                    : "bg-amber-600/15 text-amber-950 border border-amber-600/25"
                }`}
              >
                {savingStamp ? "…" : editingStamp ? "수정저장" : "저장"}
              </button>
              )}
              <button
                type="button"
                onClick={() => handleDownloadPng(mobilePreviewTab === "carve")}
                className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-foreground text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                PNG
              </button>
            </div>
          </div>

          {/* 수정 중 안내 배지 (모바일) */}
          {editingStamp && (
            <div className="md:hidden px-3 py-1 bg-[#b83a2d]/10 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#9c2f24] truncate">
                ✏️ 「{editingStamp.label}」 수정 중
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRegisterMyStamp(true)}
                  className="px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-0.5 rounded-full bg-white text-amber-900 border border-amber-600/25 font-bold cursor-pointer"
                >
                  + 새로 저장
                </button>
                <button
                  type="button"
                  onClick={() => setEditingStampId(null)}
                  className="px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-0.5 rounded-full bg-white text-foreground/65 font-bold cursor-pointer"
                >
                  취소
                </button>
              </div>
            </div>
          )}

          {/* 2가지 도장 미리보기 카드 (모바일: 선택한 1칸 컴팩트 고정 / PC: 2칸 나란히) */}
          <div className="p-2 md:p-5 grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3.5">
            {/* ① 찍힌 모양 */}
            <div
              className={`rounded-xl md:rounded-2xl border border-[#b83a2d]/20 bg-[#faf6ee] p-2 md:p-3.5 flex-col items-center ${
                mobilePreviewTab === "imprint" ? "flex" : "hidden md:flex"
              }`}
            >
              <div className="hidden md:flex w-full items-center justify-between mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#b83a2d] text-white text-xs font-bold">
                  ① 찍힌 모양 (완성 도장)
                </span>
                <span className="text-xs text-foreground/60 font-semibold">
                  {frameWidth} × {frameHeight} ({ratioText})
                </span>
              </div>

              <div className="relative w-full h-[146px] md:h-auto md:min-h-[260px] flex items-center justify-center rounded-xl bg-[repeating-conic-gradient(#efe8dc_0%_25%,#faf6ee_0%_50%)_50%/16px_16px] border border-[#b83a2d]/10 p-2 md:p-3">
                <canvas ref={imprintCanvasRef} style={previewStyle} />
                <span className="md:hidden absolute bottom-1.5 right-2 px-1.5 py-0.5 rounded bg-white/85 text-xs font-bold text-foreground/65">
                  {frameWidth}×{frameHeight} ({ratioText})
                </span>
              </div>

              <div className="hidden md:flex w-full items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleDownloadPng(false)}
                  className="flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-2 px-3 rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  💾 투명 PNG 저장
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyImage(false)}
                  className="py-2 min-h-[44px] md:min-h-0 inline-flex items-center px-3 rounded-xl bg-white hover:bg-foreground/5 text-foreground border border-foreground/15 text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  📋 복사
                </button>
              </div>
            </div>

            {/* ② 도장에 새길 모양 (좌우 반전) */}
            <div
              className={`rounded-xl md:rounded-2xl border border-foreground/15 bg-stone-50 p-2 md:p-3.5 flex-col items-center ${
                mobilePreviewTab === "carve" ? "flex" : "hidden md:flex"
              }`}
            >
              <div className="hidden md:flex w-full items-center justify-between mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-stone-800 text-white text-xs font-bold">
                  ② 도장에 새길 모양 (좌우 반전)
                </span>
                <label className="inline-flex items-center gap-1 text-xs text-foreground/65 font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showCarveGuide}
                    onChange={(e) => setShowCarveGuide(e.target.checked)}
                    className="accent-stone-700"
                  />
                  십자선
                </label>
              </div>

              <div className="relative w-full h-[146px] md:h-auto md:min-h-[260px] flex items-center justify-center rounded-xl bg-white border border-dashed border-stone-300 p-2 md:p-3">
                <canvas ref={carveCanvasRef} style={previewStyle} />
                <label className="md:hidden absolute bottom-1.5 right-2 px-2 py-0.5 rounded bg-stone-100/90 inline-flex items-center gap-1 text-xs font-bold text-foreground/70 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showCarveGuide}
                    onChange={(e) => setShowCarveGuide(e.target.checked)}
                    className="accent-stone-700"
                  />
                  십자선
                </label>
              </div>

              <div className="hidden md:flex w-full items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => handleDownloadPng(true)}
                  className="flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  💾 새길 도안 저장 (반전)
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyImage(true)}
                  className="py-2 min-h-[44px] md:min-h-0 inline-flex items-center px-3 rounded-xl bg-white hover:bg-foreground/5 text-foreground border border-foreground/15 text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  📋 복사
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 2. 도장 바로 아래 밀착 조절 메뉴 바 (모바일: 4개 탭으로 한 화면 편집 / PC: 전체 펼침) */}
        {/* ================================================================= */}
        <div className="px-3 md:px-6 py-3 md:py-4 bg-primary/[0.025] border-t border-primary/10 rounded-b-[24px] sm:rounded-b-[28px] space-y-3 md:space-y-4">
          {/* (A) 한 줄 글자 입력 + 漢 한자 변환 + 끝글자 */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="text"
                value={text}
                maxLength={12}
                onChange={(e) => {
                  setText(e.target.value);
                  setCursorPos(e.target.selectionStart ?? e.target.value.length);
                  ensureSealFont();
                }}
                onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
                onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
                onKeyDown={(e) => {
                  if (e.key === "F9" || e.key === "HanjaMode") {
                    e.preventDefault();
                    setHanjaOpen(true);
                  }
                }}
                placeholder="한글 입력 후 「漢 한자」 누르거나 한자 직접 입력 (1~9자)"
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-primary/20 bg-white text-base font-serif font-bold focus:outline-none focus:ring-2 focus:ring-[#b83a2d]/30"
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
                className="px-4 py-2.5 rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-sm font-black shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                漢 한자
              </button>
            </div>

            {/* 한자 후보 선택 바 */}
            {(hanjaOpen || hanjaCandidates.items.length > 0) && hanjaCandidates.items.length > 0 && (
              <div className="p-2.5 rounded-xl bg-[#faf6ee] border border-[#b83a2d]/20">
                <div className="text-xs font-bold text-[#9c2f24] mb-1.5">
                  「{hanjaCandidates.reading}」 한자 선택 → 누르면 바로 소전체 도장에 들어갑니다
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {hanjaCandidates.items.map((item, idx) => (
                    <button
                      key={`${item.hanja}-${idx}`}
                      type="button"
                      onClick={() => applyCandidate(item.hanja, item.replaceLen)}
                      className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-lg bg-white hover:bg-[#b83a2d] hover:text-white border border-[#b83a2d]/20 text-left transition-colors cursor-pointer group"
                    >
                      <span className="text-sm font-serif font-bold mr-1">{item.hanja}</span>
                      <span className="text-xs text-foreground/60 group-hover:text-white/85">
                        {item.hun.split(",")[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 모바일 전용 4개 조절 탭 바 (위 고정 도장 보면서 스크롤 없이 한 화면에서 바로 전환!) */}
          <div className="md:hidden grid grid-cols-4 gap-1 p-1 rounded-2xl bg-white border border-primary/15 shadow-xs">
            {(
              [
                { id: "frame", label: "📐 크기·틀" },
                { id: "font", label: "✍️ 글자·선" },
                { id: "chip", label: "🪨 깨짐·색" },
                { id: "shape", label: "🏮 모양·용도" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileToolTab(t.id)}
                className={`py-2 min-h-[44px] md:min-h-0 inline-flex items-center px-1 rounded-xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                  mobileToolTab === t.id
                    ? "bg-[#b83a2d] text-white shadow-xs"
                    : "text-foreground/70 hover:bg-primary/5"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* (A-2) 도장틀 크기 · 비율 직접 조절 툴 (가로 · 세로 · 원형 지름 · 글자 맞춤 · 장평) */}
          <div
            className={`p-3 md:p-3.5 rounded-2xl bg-[#faf6ee]/85 border border-[#b83a2d]/20 space-y-2.5 md:space-y-3 ${
              mobileToolTab === "frame" ? "block" : "hidden md:block"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-[#9c2f24]">📐 도장틀 크기 · 비율 조절</span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-[#b83a2d]/20 text-xs font-bold text-foreground/80">
                  가로 {frameWidth} × 세로 {frameHeight} ({ratioText})
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={handleAutoFitFrame}
                  className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
                >
                  ✨ 글자에 딱 맞춤
                </button>
                <button
                  type="button"
                  onClick={() => setLockAspect((v) => !v)}
                  className={`px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                    lockAspect
                      ? "bg-foreground text-white border-foreground"
                      : "bg-white text-foreground/75 border-foreground/20 hover:bg-foreground/5"
                  }`}
                >
                  {lockAspect ? "🔗 비율 고정" : "🔓 가로·세로 따로"}
                </button>
                <button
                  type="button"
                  onClick={() => applyShapeDefaultSize(shape)}
                  className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-white hover:bg-foreground/5 text-foreground/70 border border-foreground/15 text-xs font-bold cursor-pointer"
                >
                  ↺ 기본
                </button>
              </div>
            </div>

            {/* 슬라이더 영역: 비율 고정 시 지름/전체 크기 1개, 해제 시 가로·세로 개별 조절 + 글자 장평 */}
            <div className={`grid gap-x-4 gap-y-2.5 ${lockAspect ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3"}`}>
              {lockAspect ? (
                <label className="block bg-white px-3 py-2 rounded-xl border border-primary/10">
                  <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                    <span>{shape === "circle" ? "⭕ 원형 지름 크기" : "⬜ 도장틀 전체 크기"}</span>
                    <span className="text-[#9c2f24]">{Math.max(frameWidth, frameHeight)}px</span>
                  </div>
                  <input
                    type="range"
                    min={180}
                    max={740}
                    step={10}
                    value={Math.max(frameWidth, frameHeight)}
                    onChange={(e) => handleUniformScaleChange(parseInt(e.target.value, 10))}
                    className="w-full accent-[#b83a2d]"
                  />
                </label>
              ) : (
                <>
                  <label className="block bg-white px-3 py-2 rounded-xl border border-primary/10">
                    <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                      <span>↔ 도장틀 가로 폭</span>
                      <span className="text-[#9c2f24]">{frameWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={760}
                      step={10}
                      value={frameWidth}
                      onChange={(e) => setFrameWidth(parseInt(e.target.value, 10))}
                      className="w-full accent-[#b83a2d]"
                    />
                  </label>
                  <label className="block bg-white px-3 py-2 rounded-xl border border-primary/10">
                    <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                      <span>↕ 도장틀 세로 높이</span>
                      <span className="text-[#9c2f24]">{frameHeight}px</span>
                    </div>
                    <input
                      type="range"
                      min={140}
                      max={760}
                      step={10}
                      value={frameHeight}
                      onChange={(e) => setFrameHeight(parseInt(e.target.value, 10))}
                      className="w-full accent-[#b83a2d]"
                    />
                  </label>
                </>
              )}

              <label className="block bg-white px-3 py-2 rounded-xl border border-primary/10">
                <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                  <span>↔ 글자 가로폭 (장평)</span>
                  <span className="text-[#9c2f24]">{Math.round(glyphStretchX * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.45}
                  step={0.05}
                  value={glyphStretchX}
                  onChange={(e) => setGlyphStretchX(parseFloat(e.target.value))}
                  className="w-full accent-[#b83a2d]"
                />
              </label>
            </div>

            {/* 자주 쓰는 도장틀 크기·비율 빠른 버튼 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-foreground/55 mr-0.5">빠른 비율:</span>
              {[
                { label: "1:1 정방", w: 500, h: 500, lock: true },
                { label: "1:2 두인", w: 260, h: 520, lock: false },
                { label: "1:3 긴두인", w: 190, h: 580, lock: false },
                { label: "1:3.6 6자두인", w: 170, h: 620, lock: false },
                { label: "2:1 가로", w: 560, h: 280, lock: false },
                { label: "3:1 긴가로", w: 660, h: 220, lock: false },
                { label: "작게 (320)", w: 320, h: 320, lock: true },
                { label: "크게 (640)", w: 640, h: 640, lock: true },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setFrameWidth(preset.w);
                    setFrameHeight(preset.h);
                    setLockAspect(preset.lock);
                  }}
                  className={`px-3 min-h-[44px] inline-flex items-center rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                    frameWidth === preset.w && frameHeight === preset.h
                      ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                      : "bg-white hover:bg-primary/5 text-foreground/75 border-primary/15"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* (B) 핵심 슬라이더 6종 — 도장을 눈으로 보면서 바로 미세 조절! */}
          <div
            className={`grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-3 p-3 md:p-3.5 rounded-2xl bg-white border border-primary/10 ${
              mobileToolTab === "font" ? "grid" : "hidden md:grid"
            }`}
          >
            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                <span>글자 굵기</span>
                <span className="text-[#9c2f24]">{strokeWeightLabel}</span>
              </div>
              <input
                type="range"
                min={-3}
                max={8}
                step={1}
                value={strokeWeight}
                onChange={(e) => setStrokeWeight(parseInt(e.target.value, 10))}
                className="w-full accent-[#b83a2d]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                <span>글자 크기</span>
                <span className="text-[#9c2f24]">{Math.round(fontScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.72}
                max={1.32}
                step={0.02}
                value={fontScale}
                onChange={(e) => setFontScale(parseFloat(e.target.value))}
                className="w-full accent-[#b83a2d]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                <span>테두리 밀착</span>
                <span className="text-[#9c2f24]">{innerMargin === 0 ? "꽉참" : `${innerMargin}px`}</span>
              </div>
              <input
                type="range"
                min={0}
                max={42}
                step={1}
                value={innerMargin}
                onChange={(e) => setInnerMargin(parseInt(e.target.value, 10))}
                className="w-full accent-[#b83a2d]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                <span>테두리 굵기</span>
                <span className="text-[#9c2f24]">{borderThick}px</span>
              </div>
              <input
                type="range"
                min={2}
                max={36}
                step={1}
                value={borderThick}
                onChange={(e) => setBorderThick(parseInt(e.target.value, 10))}
                className="w-full accent-[#b83a2d]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                <span>글자 간격</span>
                <span className="text-[#9c2f24]">{spacingPct}%</span>
              </div>
              <input
                type="range"
                min={-10}
                max={28}
                step={1}
                value={spacingPct}
                onChange={(e) => setSpacingPct(parseInt(e.target.value, 10))}
                className="w-full accent-[#b83a2d]"
              />
            </label>

            {currentShapeSpec.canWarp ? (
              <label className="block">
                <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                  <span>모양 녹아들기</span>
                  <span className="text-[#9c2f24]">{Math.round(shapeWarp * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={shapeWarp}
                  onChange={(e) => setShapeWarp(parseFloat(e.target.value))}
                  className="w-full accent-[#b83a2d]"
                />
              </label>
            ) : (
              <label className="block">
                <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                  <span>모서리 둥글기</span>
                  <span className="text-[#9c2f24]">{cornerRadius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={2}
                  value={cornerRadius}
                  onChange={(e) => setCornerRadius(parseInt(e.target.value, 10))}
                  className="w-full accent-[#b83a2d]"
                />
              </label>
            )}
          </div>

          {/* (B-0-chip) 모서리 깨짐 · 세월의 흔적 (전통 잔파 · 殘破) */}
          <div
            className={`p-3 md:p-3.5 rounded-2xl bg-stone-50/90 border border-stone-200 space-y-2.5 ${
              mobileToolTab === "chip" ? "block" : "hidden md:block"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black text-stone-800">
                  🪨 모서리 깨짐 · 세월의 흔적 (잔파)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-white border border-stone-200 text-xs font-bold text-[#9c2f24]">
                  {cornerChipLevel === 0 ? "깔끔 (0%)" : `${cornerChipLevel}%`}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { label: "없음", val: 0 },
                  { label: "은은", val: 30 },
                  { label: "고전", val: 60 },
                  { label: "세월", val: 90 },
                ].map((lv) => (
                  <button
                    key={lv.label}
                    type="button"
                    onClick={() => setCornerChipLevel(lv.val)}
                    className={`px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
                      cornerChipLevel === lv.val
                        ? "bg-stone-800 text-white border-stone-800"
                        : "bg-white hover:bg-stone-100 text-foreground/75 border-stone-200"
                    }`}
                  >
                    {lv.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    if (cornerChipLevel === 0) setCornerChipLevel(45);
                    setChipSeed((s) => s + 251);
                  }}
                  className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold cursor-pointer transition-colors"
                >
                  🎲 깨짐 모양 새로
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="block bg-white px-3 py-2 rounded-xl border border-stone-200/80">
                <div className="flex justify-between text-xs font-bold text-foreground/80 mb-1">
                  <span>파임 강도 (모서리 · 테두리)</span>
                  <span className="text-[#9c2f24]">{cornerChipLevel}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={cornerChipLevel}
                  onChange={(e) => setCornerChipLevel(parseInt(e.target.value, 10))}
                  className="w-full accent-[#b83a2d]"
                />
              </label>

              <div className="bg-white px-3 py-2 rounded-xl border border-stone-200/80 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-foreground/70">깨질 모서리:</span>
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: "tl", label: "↖ 좌상" },
                      { id: "tr", label: "↗ 우상" },
                      { id: "bl", label: "↙ 좌하" },
                      { id: "br", label: "↘ 우하" },
                    ] as const
                  ).map((c) => {
                    const on = chipCorners[c.id];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          if (cornerChipLevel === 0) setCornerChipLevel(45);
                          setChipCorners((prev) => ({ ...prev, [c.id]: !prev[c.id] }));
                        }}
                        className={`px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                          on
                            ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                            : "bg-stone-50 text-foreground/55 border-stone-200 hover:bg-stone-100"
                        }`}
                      >
                        {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* (B-0) 전통 낙인 6종 용도 선택 (성명인·아호인·두인·유인·수장인·감상인) */}
          <div className={mobileToolTab === "shape" ? "block" : "hidden md:block"}>
            <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
              <span className="text-xs font-bold text-foreground/65">
                낙인 용도 6종 (누르면 전통 모양·음각/양각 자동 추천 · 직인함 저장 시 자동 분류)
              </span>
              <span className="text-xs font-semibold text-[#9c2f24]">
                {SEAL_KIND_MAP[sealKind].label}({SEAL_KIND_MAP[sealKind].hanja}): {SEAL_KIND_MAP[sealKind].desc}
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {SEAL_KINDS.map((k) => {
                const active = sealKind === k.id;
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => handleSelectSealKind(k.id)}
                    className={`py-2 min-h-[44px] md:min-h-0 inline-flex items-center px-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? `${k.badgeColor} border-transparent shadow-xs`
                        : "bg-white hover:bg-primary/5 text-foreground border-primary/15"
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{k.label}</div>
                    <div className={`text-xs mt-0.5 leading-tight ${active ? "text-white/90" : "text-foreground/55"}`}>
                      {k.hanja} · {k.scrollPosDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* (C) 도장 모양 8종 (원·타원·사각·팔각·육각·마름모) */}
          <div className={mobileToolTab === "shape" ? "block" : "hidden md:block"}>
            <div className="text-xs font-bold text-foreground/60 mb-1.5">
              도장 모양 (원형·타원·다각형은 서체가 모양에 맞게 곡선으로 녹아듭니다)
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {SHAPE_LIST.map((s) => {
                const active = shape === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectShape(s.id)}
                    className={`py-2 min-h-[44px] md:min-h-0 inline-flex items-center px-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      active
                        ? "bg-[#b83a2d] text-white border-[#b83a2d] shadow-xs"
                        : "bg-white hover:bg-primary/5 text-foreground border-primary/15"
                    }`}
                  >
                    <div className="text-xs sm:text-xs font-bold leading-tight">{s.label}</div>
                    <div className={`text-xs mt-0.5 leading-tight ${active ? "text-white/85" : "text-foreground/55"}`}>
                      {s.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* (D) 방향 · 줄수 · 양각/음각 · 돌질감 · 인주색 한눈에 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 방향 & 줄 수 */}
            <div
              className={`p-3 rounded-xl bg-white border border-primary/10 space-y-2 ${
                mobileToolTab === "shape" ? "block" : "hidden md:block"
              }`}
            >
              <div className="text-xs font-bold text-foreground/60">글자 방향 · 줄 수</div>
              <div className="grid grid-cols-2 gap-1">
                {DIRECTION_LIST.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDirection(d.id)}
                    className={`py-1.5 min-h-[44px] md:min-h-0 inline-flex items-center px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      direction === d.id
                        ? "bg-foreground text-white border-foreground"
                        : "bg-background text-foreground/75 border-primary/15 hover:bg-primary/5"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                {(
                  [
                    { id: "auto", label: "자동" },
                    { id: 1, label: "1줄" },
                    { id: 2, label: "2줄" },
                  ] as const
                ).map((m) => (
                  <button
                    key={String(m.id)}
                    type="button"
                    onClick={() => setColMode(m.id)}
                    className={`flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-lg border text-xs font-bold cursor-pointer ${
                      colMode === m.id
                        ? "bg-primary text-white border-primary"
                        : "bg-background text-foreground/70 border-primary/15"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 양각/음각 + 인주색 */}
            <div
              className={`p-3 rounded-xl bg-white border border-primary/10 space-y-2 ${
                mobileToolTab === "chip" ? "block" : "hidden md:block"
              }`}
            >
              <div className="text-xs font-bold text-foreground/60">새김 방식 · 인주 색상</div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setCarveStyle("yang")}
                  className={`flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    carveStyle === "yang"
                      ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                      : "bg-background text-foreground/75 border-primary/15"
                  }`}
                >
                  양각 (朱文)
                </button>
                <button
                  type="button"
                  onClick={() => setCarveStyle("yin")}
                  className={`flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                    carveStyle === "yin"
                      ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                      : "bg-background text-foreground/75 border-primary/15"
                  }`}
                >
                  음각 (白文)
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {INK_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setInkHex(c.hex)}
                    className={`inline-flex min-h-[44px] md:min-h-0 inline-flex items-center items-center gap-1 px-2 py-1 rounded-full border text-xs font-bold cursor-pointer ${
                      inkHex === c.hex
                        ? "border-foreground bg-foreground/5 ring-1 ring-foreground/20"
                        : "border-primary/15 bg-background"
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full inline-block"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 전각 돌 질감 + 끝글자 추가 */}
            <div
              className={`p-3 rounded-xl bg-white border border-primary/10 space-y-2 ${
                mobileToolTab === "chip" ? "block" : "hidden md:block"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground/60">전각 돌 질감</span>
                {textureLevel !== "clean" && (
                  <button
                    type="button"
                    onClick={() => setTextureSeed((s) => s + 137)}
                    className="text-xs font-bold text-[#9c2f24] hover:underline cursor-pointer"
                  >
                    🎲 새로 찍기
                  </button>
                )}
              </div>
              <div className="flex gap-1">
                {(
                  [
                    { id: "clean", label: "깔끔" },
                    { id: "mild", label: "은은" },
                    { id: "classic", label: "고전" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTextureLevel(t.id)}
                    className={`flex-1 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                      textureLevel === t.id
                        ? "bg-foreground text-white border-foreground"
                        : "bg-background text-foreground/75 border-primary/15"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                {[
                  { ch: "印", label: "+ 印" },
                  { ch: "之印", label: "+ 之印" },
                  { ch: "章", label: "+ 章" },
                ].map((btn) => (
                  <button
                    key={btn.ch}
                    type="button"
                    onClick={() => appendEndingChar(btn.ch)}
                    className="px-2 min-h-[44px] md:min-h-0 inline-flex items-center py-0.5 rounded-full bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold cursor-pointer"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* (E) 빠른 예시 도장 */}
          <div
            className={`flex-wrap items-center gap-1.5 ${
              mobileToolTab === "shape" ? "flex" : "hidden md:flex"
            }`}
          >
            <span className="text-xs font-bold text-foreground/55 mr-1">빠른 예시:</span>
            {STAMP_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setEditingStampId(null);
                  setText(p.text);
                  setCursorPos(p.text.length);
                  setShape(p.shape);
                  applyShapeDefaultSize(p.shape);
                  setDirection(p.dir);
                  setCarveStyle(p.carve);
                  setShapeWarp(p.warp);
                  setStrokeWeight(p.stroke);
                  setColMode("auto");
                }}
                className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-white hover:bg-foreground/5 border border-primary/15 text-foreground/80 text-xs font-semibold cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 내 직인함 (PC ↔ 모바일 자동 양방향 공유 · 도장 클릭 시 불러와 수정 가능!) — 운영자 전용 */}
      {isAdmin && (
      <section className="rounded-2xl bg-white/95 border border-amber-600/25 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs sm:text-sm font-black text-amber-950">
              🏮 내 직인함 ({stampVault.length}/{MAX_STAMPS})
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                cloudSynced
                  ? "bg-emerald-600/12 text-emerald-800"
                  : "bg-stone-200/80 text-stone-700"
              }`}
            >
              {syncing ? "🔄 동기화 중…" : cloudSynced ? "☁️ PC·모바일 공유 중" : "📱 이 기기 저장"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={syncing}
              onClick={() => refreshCloudVault(syncCode, true)}
              className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-primary/8 hover:bg-primary/15 text-primary text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              🔄 동기화
            </button>
            <button
              type="button"
              onClick={() => setSyncPanelOpen((v) => !v)}
              className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1 rounded-full bg-white hover:bg-foreground/5 text-foreground/75 border border-foreground/15 text-xs font-bold cursor-pointer"
            >
              🔑 공유 코드 ({syncCode})
            </button>
            <Link
              href="/sojeon-keyboard"
              className="min-h-[44px] md:min-h-0 inline-flex items-center px-3 py-1 rounded-full bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold"
            >
              족자에 찍기 →
            </Link>
          </div>
        </div>

        {/* 공유 코드 변경 서랍 (기본은 PC·모바일 모두 chamnongkkun으로 자동 연결!) */}
        {syncPanelOpen && (
          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-600/20 space-y-2 text-xs">
            <p className="text-foreground/75 leading-relaxed">
              <strong>PC와 모바일에 같은 공유 코드</strong>가 들어 있으면 만든 도장이 자동으로 서로 공유됩니다.
              기본값(<code className="font-mono font-bold">chamnongkkun</code>) 그대로 쓰셔도 되고, 나만의 코드를 정해 PC·폰에 똑같이 넣으실 수도 있어요.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={syncCodeDraft}
                maxLength={32}
                onChange={(e) => setSyncCodeDraft(e.target.value)}
                placeholder="공유 코드 (예: chamnongkkun)"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-amber-600/25 bg-white text-xs font-bold focus:outline-none focus:border-[#b83a2d]"
              />
              <button
                type="button"
                onClick={handleApplySyncCode}
                className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-lg bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                적용 · 불러오기
              </button>
            </div>
          </div>
        )}

        {stampVault.length === 0 ? (
          <p className="text-xs text-foreground/55 py-4 text-center bg-[#faf6ee]/60 rounded-xl border border-dashed border-amber-600/20">
            아직 저장된 도장이 없습니다. 위에서 도장을 만든 뒤 <strong>「🏮 저장」</strong>을 누르면 PC와 모바일에 자동으로 공유됩니다!
          </p>
        ) : (
          <>
            <p className="text-xs text-foreground/60">
              💡 저장된 도장을 <strong>누르면 위 편집창으로 불러와 바로 수정</strong>할 수 있고, <strong>소전자판 족자</strong>에서도 바로 찍을 수 있습니다!
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
              {stampVault.map((st) => {
                const kindMeta = st.kind ? SEAL_KIND_MAP[st.kind] : null;
                const isEditingThis = editingStampId === st.id;
                return (
                  <div
                    key={st.id}
                    className={`relative group flex flex-col items-center gap-1 p-2 rounded-xl border transition-all ${
                      isEditingThis
                        ? "bg-[#b83a2d]/10 border-[#b83a2d] ring-2 ring-[#b83a2d]/25"
                        : "bg-[#faf6ee] border-[#b83a2d]/15 hover:border-[#b83a2d]/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteVaultStamp(st.id);
                      }}
                      title="직인함에서 삭제"
                      aria-label={`${st.label} 삭제`}
                      className="absolute -top-2 -right-2 w-9 h-9 rounded-full bg-foreground/85 text-white text-sm font-bold flex items-center justify-center opacity-95 hover:opacity-100 cursor-pointer z-10 shadow"
                    >
                      ✕
                    </button>

                    <button
                      type="button"
                      onClick={() => handleLoadStampForEdit(st)}
                      className="w-full flex flex-col items-center gap-1 cursor-pointer text-center"
                      title={`「${st.label}」 불러와서 수정하기`}
                    >
                      {kindMeta && (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${kindMeta.badgeColor}`}>
                          {kindMeta.label}
                        </span>
                      )}
                      <img
                        src={st.dataUrl}
                        alt={st.label}
                        className="h-12 w-auto max-w-[64px] object-contain"
                      />
                      <span className="text-xs font-bold text-foreground/80 truncate max-w-full">
                        {st.label}
                      </span>
                      <span
                        className={`min-h-[36px] inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-full ${
                          isEditingThis
                            ? "bg-[#b83a2d] text-white"
                            : "bg-white text-[#9c2f24] border border-[#b83a2d]/20"
                        }`}
                      >
                        {isEditingThis ? "수정 중" : "✏️ 수정"}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
      )}

      {/* 하단 안내 & 소전자판 족자 연동 링크 */}
      <div className="rounded-2xl bg-primary/[0.04] border border-primary/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-foreground/70">
        <div>
          {isAdmin ? (
            <>
              <strong className="text-foreground">💡 전각 꿀팁:</strong>{" "}
              원형·타원·팔각·육각·마름모에서 <strong>「모양 녹아들기」</strong>를 높이면 서체가 테두리 곡선을 따라 그림처럼 꽉 채워집니다! 완성된 도장은{" "}
              <strong>「🏮 내 직인 등록」</strong>을 누르면 <strong>소전자판 족자</strong> 구석에 자동으로 꽝 찍힙니다.
            </>
          ) : (
            <>
              <strong className="text-foreground">💡 전각 꿀팁:</strong>{" "}
              원형·타원·팔각·육각·마름모에서 <strong>「모양 녹아들기」</strong>를 높이면 서체가 테두리 곡선을 따라 그림처럼 꽉 채워집니다! 완성된 도장은{" "}
              <strong>「💾 투명 PNG 저장」</strong>이나 <strong>「🖼️ 2종 저장」</strong>으로 내려받아 한글·워드·사진 위에 바로 얹어 보세요.
            </>
          )}
        </div>
        <Link
          href="/sojeon-keyboard"
          className="min-h-[44px] md:min-h-0 inline-flex items-center px-3.5 py-1.5 rounded-full bg-white border border-primary/20 text-primary font-bold hover:bg-primary/5 whitespace-nowrap"
        >
          ⌨️ 소전자판 족자에 찍으러 가기 →
        </Link>
      </div>
    </div>
  );
}
