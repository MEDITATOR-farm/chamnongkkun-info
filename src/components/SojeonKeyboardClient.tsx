"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAdminSession } from "@/hooks/useAdminSession";
import {
  deleteStampsFromCloudAndLocal,
  loadStampVault,
  syncStampVaultWithCloud,
  SEAL_KIND_MAP,
  SEAL_KINDS,
  type SavedSealStamp,
  type SealKind,
} from "@/lib/stampVault";
import {
  loadKeyboardNotes,
  syncKeyboardNotesWithCloud,
  saveKeyboardNoteToCloudAndLocal,
  deleteKeyboardNoteFromCloudAndLocal,
  getNotesSyncCode,
  setNotesSyncCode,
  formatNoteDateLabel,
  type KeyboardNoteConfig,
  type SavedKeyboardNote,
  type SealItemKey,
  type SealPosCoord,
} from "@/lib/keyboardNotesVault";
import ScrollHintRow from "@/components/ScrollHintRow";

// [훈음, 說文 스프라이트 [쪽, 칸] 또는 null, 유니코드18 소전 HEX(예:"3D003") 또는 null, 교육용1800 여부(1), 이체자/본자 메모]
type CharTuple = [string, [number, number] | null, string | null, number?, string?];

interface KeyboardDict {
  meta: {
    title: string;
    totalChars: number;
    withSealCount: number;
    withSwCount: number;
    withCodeCount: number;
    totalYins: number;
    totalWords: number;
    updatedAt: string;
  };
  c: Record<string, CharTuple>;
  y: Record<string, string>;
  w: Record<string, Array<[string, string]>>;
}

interface CandidateItem {
  kind: "word" | "char";
  hanja: string;
  reading: string;
  hun: string;
  replaceLen: number;
  hasSeal: boolean;
  isEdu: boolean;
  sw: [number, number] | null;
  code: string | null;
  note?: string;
}

type MobileKeyboardTab = "input" | "style" | "seal" | "notes";
type ViewMode = "seal" | "both" | "kaishu";
type PaperBg = "hanji" | "white" | "transparent";
type ScrollFrameStyle = "scroll" | "plaque" | "plain";
type StampPosition = "auto" | "br" | "bl" | "tr" | "below";
type StampSizeOpt = "xs" | "sm" | "md" | "lg";
type InkTone = "ink" | "seal-red";
type WritingDir = "horizontal" | "vertical";
type ExportSize = "compact" | "medium" | "large";

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";
const SEAL_WEBFONT_NAME = "KaiyuanSmallSealWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";

/**
 * 소전 서체(약 10MB)는 첫 화면에서 받지 않습니다.
 * 사용자가 실제로 글자를 입력하거나 도구 버튼을 누를 때 처음 한 번만 내려받고,
 * 그 전에는 가벼운 說文 스프라이트로 미리보기를 그립니다(보던 화면 그대로).
 * 페이지를 오가도 다시 받지 않도록 모듈 수준에서 약속(promise)을 공유합니다.
 */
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

// 한지(화선지) 섬유 질감용 시드 난수 생성기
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

// 캔버스 위에 은은한 전통 닥나무 한지 섬유 결 그리기
function drawHanjiPaperTexture(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = "#f8f3e6";
  ctx.fillRect(0, 0, w, h);

  const rand = mulberry32(202607);
  const area = w * h;
  const fiberCount = Math.min(420, Math.max(90, Math.round(area / 1800)));

  ctx.save();
  for (let i = 0; i < fiberCount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 24;
    const ang = rand() * Math.PI * 2;
    const alpha = 0.04 + rand() * 0.07;
    ctx.strokeStyle = rand() > 0.5 ? `rgba(170, 142, 102, ${alpha.toFixed(3)})` : `rgba(255, 252, 244, ${(alpha * 1.6).toFixed(3)})`;
    ctx.lineWidth = 0.6 + rand() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(ang + 0.35) * len * 0.5,
      y + Math.sin(ang + 0.35) * len * 0.5,
      x + Math.cos(ang) * len,
      y + Math.sin(ang) * len
    );
    ctx.stroke();
  }
  const fleckCount = Math.min(240, Math.max(40, Math.round(area / 3200)));
  for (let i = 0; i < fleckCount; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.5 + rand() * 1.4;
    ctx.fillStyle = `rgba(148, 118, 78, ${(0.04 + rand() * 0.06).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
const KAIYUAN_BASES = [
  "https://cdn.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
  "https://fastly.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
];

const DRAFT_STORAGE_KEY = "sojeon-keyboard-draft-v1";
const RECENT_STORAGE_KEY = "sojeon-keyboard-recent-v1";

const SEAL_ITEM_LABELS: Record<SealItemKey, string> = {
  head: "두인",
  name: "성명인",
  pen: "아호인",
  leisure: "유인",
  appreciation: "감상인",
  collector: "수장인",
  default: "기본 직인",
};

const QUICK_SYMBOLS = ["·", "「", "」", "『", "』", "，", "。", "—", " ", "\n"];

const QUICK_SAMPLES = [
  { label: "인사 카드", text: "溫故知新\n옛것을 익혀 새것을 알다" },
  { label: "하루 공부", text: "오늘 배운 글자는 天과 地,\n그리고 日과 月입니다." },
  { label: "덕담", text: "萬事亨通\n모든 일이 막힘없이 통하기를" },
];

const SIZE_OPTIONS = [
  { label: "작게", px: 38, mobilePx: 28 },
  { label: "보통", px: 52, mobilePx: 36 },
  { label: "크게", px: 68, mobilePx: 46 },
  { label: "특대", px: 88, mobilePx: 58 },
];

// 한글 완성형 음절인지 확인
function isHangulSyllable(ch: string): boolean {
  if (!ch) return false;
  const code = ch.charCodeAt(0);
  return code >= 0xac00 && code <= 0xd7a3;
}

// 한자(CJK)인지 확인
function isHanjaChar(ch: string): boolean {
  if (!ch) return false;
  const cp = ch.codePointAt(0) || 0;
  return (
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x20000 && cp <= 0x2fa1f)
  );
}

// "3D003" -> 실제 유니코드 18.0 소전 문자
function hexToSealUnicode(hex: string): string {
  try {
    return String.fromCodePoint(parseInt(hex, 16));
  } catch {
    return "";
  }
}

// 소전 한 글자 렌더러 (1순위: 내장 유니코드 18.0 개원소전 벡터 웹폰트, 2순위: 說文 원본 스프라이트, 3순위: 開元小篆 SVG)
function InlineSealGlyph({
  ch,
  sw,
  code,
  size,
  tone,
  useVectorFont = false,
}: {
  ch: string;
  sw: [number, number] | null;
  code: string | null;
  size: number;
  tone: InkTone;
  useVectorFont?: boolean;
}) {
  const [svgIdx, setSvgIdx] = useState(0);
  const [svgFailed, setSvgFailed] = useState(false);

  const filterStyle =
    tone === "seal-red"
      ? "invert(22%) sepia(72%) saturate(2600%) hue-rotate(348deg) brightness(86%) contrast(96%)"
      : "none";

  // 1순위: 유니코드 18.0 개원소전 벡터 웹폰트 (웹폰트·설문 그림·SVG 모두 0.84:1 동일 비율 셀로 통일!)
  const boxW = Math.round(size * 0.84);
  if (useVectorFont && code) {
    const sealChar = hexToSealUnicode(code);
    if (sealChar) {
      return (
        <span
          role="img"
          aria-label={`${ch} 소전체`}
          className="inline-flex items-center justify-center shrink-0 leading-none select-text align-middle"
          style={{
            width: `${boxW}px`,
            height: `${size}px`,
            fontSize: `${Math.round(size * 0.86)}px`,
            lineHeight: 1,
            color: tone === "seal-red" ? "#9c2f24" : "#1c1917",
            fontFamily: `"${SEAL_WEBFONT_NAME}", serif`,
          }}
        >
          {sealChar}
        </span>
      );
    }
  }

  if (sw) {
    const [p, k] = sw;
    const pageStr = String(p).padStart(3, "0");
    const col = k % 10;
    const row = Math.floor(k / 10);
    const swDraw = Math.round(size * 0.84);
    return (
      <span
        role="img"
        aria-label={`${ch} 소전체`}
        className="inline-flex items-center justify-center shrink-0 select-none align-middle"
        style={{
          width: `${boxW}px`,
          height: `${size}px`,
        }}
      >
        <span
          className="block shrink-0"
          style={{
            width: `${swDraw}px`,
            height: `${swDraw}px`,
            backgroundImage: `url(${SHUOWEN_BASE}p${pageStr}.png)`,
            backgroundRepeat: "no-repeat",
            backgroundSize: `${swDraw * 10}px auto`,
            backgroundPosition: `${-col * swDraw}px ${-row * swDraw}px`,
            filter: filterStyle,
          }}
        />
      </span>
    );
  }

  if (code && !svgFailed) {
    const src = `${KAIYUAN_BASES[svgIdx]}${code.toUpperCase()}.svg`;
    return (
      <span
        className="inline-flex items-center justify-center shrink-0 select-none align-middle"
        style={{ width: `${boxW}px`, height: `${size}px` }}
      >
        <img
          src={src}
          alt={`${ch} 소전체`}
          width={boxW}
          height={size}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (svgIdx + 1 < KAIYUAN_BASES.length) {
              setSvgIdx(svgIdx + 1);
            } else {
              setSvgFailed(true);
            }
          }}
          className="w-full h-full object-contain"
          style={{ filter: filterStyle }}
        />
      </span>
    );
  }

  // 소전 자형이 없는 드문 한자는 해서체로 부드럽게 표시
  return (
    <span
      className="inline-flex items-center justify-center font-serif font-bold align-middle leading-none"
      style={{
        width: `${boxW}px`,
        height: `${size}px`,
        fontSize: `${Math.round(size * 0.72)}px`,
        color: tone === "seal-red" ? "#9c2f24" : "#1c1917",
        fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
      }}
    >
      {ch}
    </span>
  );
}

// 이미지 캐시 (CORS fetch -> blob: URL 방식으로 CSS 캐시 충돌·캔버스 보안 오류 원천 차단!)
const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  const cached = imageCache.get(url);
  if (cached) return cached;
  const p = (async () => {
    try {
      const corsUrl = url.includes("?") ? `${url}&cors=1` : `${url}?cors=1`;
      const res = await fetch(corsUrl, { mode: "cors", cache: "force-cache" });
      if (!res.ok) {
        imageCache.delete(url);
        return null;
      }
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
      if (!img) imageCache.delete(url);
      return img;
    } catch {
      imageCache.delete(url);
      return null;
    }
  })();
  imageCache.set(url, p);
  return p;
}

export default function SojeonKeyboardClient() {
  // 저장된 소전 작품은 방문자도 그대로 볼 수 있고, 개인 직인함(성명인 등) 영역은 관리자 세션 확인 후에만 보여 줍니다.
  const { isAdmin } = useAdminSession();
  const [dict, setDict] = useState<KeyboardDict | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sealFontReady, setSealFontReady] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);

  // 문서 입력 상태
  const [text, setText] = useState("오늘 배운 글자는 天과 地입니다.");
  const [cursorPos, setCursorPos] = useState<number>(17);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // 한자 키보드 상태 (Sino Korean Keyboard 방식)
  const [hanjaOpen, setHanjaOpen] = useState(false);
  const [autoSuggest, setAutoSuggest] = useState(false); // 기본 OFF: 한자키를 눌러 여는 방식
  const [onlyWithSeal, setOnlyWithSeal] = useState(true);
  const [showSealInCandidates, setShowSealInCandidates] = useState(false); // 기본 OFF: 해서체만 보이고 선택 시 소전 입력
  const [showAllCandidates, setShowAllCandidates] = useState(false);
  const [recentChars, setRecentChars] = useState<string[]>(["天", "地", "日", "月", "人", "木", "心", "道"]);

  // 문서 보기 & 족자·낙관·다중 직인 옵션
  const [viewMode, setViewMode] = useState<ViewMode>("seal");
  const [writingDir, setWritingDir] = useState<WritingDir>("horizontal");
  const [paperBg, setPaperBg] = useState<PaperBg>("hanji");
  const [frameStyle, setFrameStyle] = useState<ScrollFrameStyle>("scroll");
  const [inkTone, setInkTone] = useState<InkTone>("ink");
  const [glyphSize, setGlyphSize] = useState<number>(52);
  const [exportSize, setExportSize] = useState<ExportSize>("compact");
  const [stampEnabled, setStampEnabled] = useState<boolean>(true);
  const [stampPanelOpen, setStampPanelOpen] = useState<boolean>(false);
  const [stampVault, setStampVault] = useState<SavedSealStamp[]>([]);
  const [stampDeleteMode, setStampDeleteMode] = useState<boolean>(false);
  const [selectedDeleteStampIds, setSelectedDeleteStampIds] = useState<string[]>([]);
  const [deletingStamps, setDeletingStamps] = useState<boolean>(false);
  const [sealSlots, setSealSlots] = useState<Record<SealKind, string>>({
    name: "",         // 성명인 (낙관 아래 1번)
    pen: "",          // 아호인 (성명인 아래 2번 · 쌍인)
    head: "",         // 두인 (引首印 · 첫 글자 위)
    leisure: "",      // 유인 (遊印 · 상단 반대 여백)
    collector: "",    // 수장인 (收藏印 · 하단 반대 모서리)
    appreciation: "", // 감상인 (鑑賞印 · 수장인 위/옆)
  });
  const [stampPosition, setStampPosition] = useState<StampPosition>("auto");
  const [stampSize, setStampSize] = useState<StampSizeOpt>("md");
  const [stampScalePct, setStampScalePct] = useState<number>(100);              // 40~250% (전체 낙인 일괄 크기)
  const [sealItemPositions, setSealItemPositions] = useState<Partial<Record<SealItemKey, SealPosCoord>>>({});
  const [sealItemScales, setSealItemScales] = useState<Partial<Record<SealItemKey, number>>>({});
  const [selectedSealKey, setSelectedSealKey] = useState<SealItemKey | "all" | null>(null);
  const [draggingSealKey, setDraggingSealKey] = useState<SealItemKey | null>(null);
  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const lastDragEndedAtRef = useRef<number>(0);
  const sealDragRef = useRef<{
    key: SealItemKey;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    moved: boolean;
  } | null>(null);

  const [colophonText, setColophonText] = useState<string>("");         // 낙관 서명 (예: 丙午年 冥想農夫)
  const [showKaishuSubtitle, setShowKaishuSubtitle] = useState<boolean>(false); // 족자 아래 해서체 원문 추가
  const [showCommentary, setShowCommentary] = useState<boolean>(false);         // 족자 아래 해설(풀이) 추가
  const [commentaryText, setCommentaryText] = useState<string>("");             // 해설 내용
  const [commentaryScalePct, setCommentaryScalePct] = useState<number>(100);    // 60~180% (해설·사전 뜻 글자 크기)
  const [scrollWidthPct, setScrollWidthPct] = useState<number>(100);            // 55~145% (족자 가로 폭 조절)

  // 선택한 글자 공부 팝업
  const [inspectedChar, setInspectedChar] = useState<string | null>(null);

  // 모바일 한 화면 편집 탭 & 미리보기 높이 조절
  const [mobileTab, setMobileTab] = useState<MobileKeyboardTab>("input");
  const [mobilePreviewExpanded, setMobilePreviewExpanded] = useState<boolean>(false);

  // 저장된 소전 작품·필기장 (PC ↔ 모바일 양방향 공유 + 불러와 수정)
  const [savedNotes, setSavedNotes] = useState<SavedKeyboardNote[]>([]);
  const [notesPanelOpen, setNotesPanelOpen] = useState(true);
  const [noteTitle, setNoteTitle] = useState("");
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [notesSyncState, setNotesSyncState] = useState<"idle" | "syncing" | "synced" | "offline">("idle");
  const [syncCode, setSyncCode] = useState<string>("chamnongkkun");
  const [syncCodeInput, setSyncCodeInput] = useState<string>("chamnongkkun");
  const [syncDrawerOpen, setSyncDrawerOpen] = useState<boolean>(false);

  // 알림 토스트 & 내보내기 진행 상태 + 미리보기 공유 모달
  const [toast, setToast] = useState("");
  const [exporting, setExporting] = useState(false);
  const [justCopiedImg, setJustCopiedImg] = useState(false);
  const [textCopyMenuOpen, setTextCopyMenuOpen] = useState(false);
  const [shareModal, setShareModal] = useState<{
    url: string;
    blob: Blob;
    file: File;
    canNativeFileShare: boolean;
  } | null>(null);
  const preparedShareRef = useRef<{
    key: string;
    blob: Blob;
    file: File;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2800);
  }, []);

  // 모바일 화면 여부 감지 (Tailwind md: 768px 기준과 통일)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileView(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // 화면 표시용 실제 글자 크기 (모바일은 좁은 폭에 맞춰 아담하고 균형 있게 축소)
  const displayGlyphSize = useMemo(() => {
    const matched = SIZE_OPTIONS.find((o) => o.px === glyphSize);
    if (isMobileView) {
      return matched ? matched.mobilePx : Math.round(glyphSize * 0.7);
    }
    return glyphSize;
  }, [glyphSize, isMobileView]);

  // 사전 불러오기 (브라우저 구버전 캐시 방지)
  useEffect(() => {
    let cancelled = false;
    fetch("/data/sojeon-keyboard-dict.json?v=20261210", { cache: "no-cache" })
      .then((res) => {
        if (!res.ok) throw new Error("사전 파일을 불러오지 못했습니다.");
        return res.json();
      })
      .then((data: KeyboardDict) => {
        if (!cancelled) {
          setDict(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "사전을 불러오지 못했습니다.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 유니코드 18.0 개원소전 벡터 웹폰트 — 사용자가 입력을 시작할 때 지연 로드합니다.
  const sealFontRequestedRef = useRef(false);
  const [sealFontLoading, setSealFontLoading] = useState(false);
  const ensureSealFont = useCallback(() => {
    if (sealFontRequestedRef.current) return;
    sealFontRequestedRef.current = true;
    setSealFontLoading(true);
    loadSealFontOnce().then((ok) => {
      setSealFontLoading(false);
      if (ok) setSealFontReady(true);
    });
  }, []);

  // 로컬 스토리지 복원 + PC ↔ 모바일 클라우드 양방향 동기화 (작품·필기장 + 직인함)
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft !== null && savedDraft.length > 0) {
        setText(savedDraft);
        setCursorPos(savedDraft.length);
      }
      setSavedNotes(loadKeyboardNotes());
      const curCode = getNotesSyncCode();
      setSyncCode(curCode);
      setSyncCodeInput(curCode);

      const rawRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent);
        if (Array.isArray(parsed) && parsed.length > 0) setRecentChars(parsed);
      }
      const vault = isAdmin ? loadStampVault() : [];
      setStampVault(vault);
      if (vault.length > 0) {
        const autoSlots: Record<SealKind, string> = {
          name: "",
          pen: "",
          head: "",
          leisure: "",
          collector: "",
          appreciation: "",
        };
        for (const st of vault) {
          if (st.kind && !autoSlots[st.kind]) autoSlots[st.kind] = st.id;
        }
        if (!autoSlots.name && !autoSlots.pen) {
          autoSlots.name = vault[0].id;
        }
        setSealSlots(autoSlots);
      }
    } catch {
      /* 브라우저 저장소 접근 불가 무시 */
    }
    const applyVaultToSlots = (vault: SavedSealStamp[]) => {
      setStampVault(vault);
      const idSet = new Set(vault.map((v) => v.id));
      setSealSlots((prev) => {
        const next: Record<SealKind, string> = {
          name: idSet.has(prev.name) ? prev.name : "",
          pen: idSet.has(prev.pen) ? prev.pen : "",
          head: idSet.has(prev.head) ? prev.head : "",
          leisure: idSet.has(prev.leisure) ? prev.leisure : "",
          collector: idSet.has(prev.collector) ? prev.collector : "",
          appreciation: idSet.has(prev.appreciation) ? prev.appreciation : "",
        };
        const hasAny = Object.values(next).some(Boolean);
        if (!hasAny && vault.length > 0) {
          for (const st of vault) {
            if (st.kind && !next[st.kind]) next[st.kind] = st.id;
          }
          if (!next.name && !next.pen) next.name = vault[0].id;
        }
        return next;
      });
    };

    const syncAll = () => {
      setNotesSyncState("syncing");
      if (isAdmin) {
        applyVaultToSlots(loadStampVault());
        syncStampVaultWithCloud().then(({ stamps, synced }) => {
          if (synced) applyVaultToSlots(stamps);
        });
      }
      syncKeyboardNotesWithCloud().then(({ notes, synced, code }) => {
        setSavedNotes(notes);
        setSyncCode(code);
        setSyncCodeInput(code);
        setNotesSyncState(synced ? "synced" : "offline");
      });
    };

    syncAll();
    window.addEventListener("focus", syncAll);
    return () => window.removeEventListener("focus", syncAll);
  }, [isAdmin]);

  const resolvedSeals = useMemo(() => {
    const byId = new Map(stampVault.map((s) => [s.id, s]));
    return {
      name: sealSlots.name ? byId.get(sealSlots.name) || null : null,
      pen: sealSlots.pen ? byId.get(sealSlots.pen) || null : null,
      head: sealSlots.head ? byId.get(sealSlots.head) || null : null,
      leisure: sealSlots.leisure ? byId.get(sealSlots.leisure) || null : null,
      collector: sealSlots.collector ? byId.get(sealSlots.collector) || null : null,
      appreciation: sealSlots.appreciation ? byId.get(sealSlots.appreciation) || null : null,
    };
  }, [stampVault, sealSlots]);

  const activeSealKeys = useMemo<SealItemKey[]>(() => {
    if (!stampEnabled) return [];
    const list: SealItemKey[] = [];
    if (resolvedSeals.head) list.push("head");
    if (resolvedSeals.name) list.push("name");
    if (resolvedSeals.pen) list.push("pen");
    if (resolvedSeals.leisure) list.push("leisure");
    if (resolvedSeals.appreciation) list.push("appreciation");
    if (resolvedSeals.collector) list.push("collector");
    if (list.length === 0) list.push("default");
    return list;
  }, [stampEnabled, resolvedSeals]);

  // 현재 조절 대상 도장 (기본: 사용자가 선택한 도장 1개, 미선택 시 첫 번째 활성 도장 — 절대 전체가 같이 움직이지 않음!)
  const activeEditSealTarget: SealItemKey | "all" | null = useMemo(() => {
    if (!stampEnabled || activeSealKeys.length === 0) return null;
    if (selectedSealKey === "all") return "all";
    if (selectedSealKey && activeSealKeys.includes(selectedSealKey)) return selectedSealKey;
    return activeSealKeys[0];
  }, [stampEnabled, activeSealKeys, selectedSealKey]);

  const handleAutoAssignSealsByKind = () => {
    const next: Record<SealKind, string> = {
      name: "",
      pen: "",
      head: "",
      leisure: "",
      collector: "",
      appreciation: "",
    };
    for (const st of stampVault) {
      if (st.kind && !next[st.kind]) next[st.kind] = st.id;
    }
    if (!next.name && !next.pen && stampVault[0]) {
      next.name = stampVault[0].id;
    }
    setSealSlots(next);
    setStampEnabled(true);
    showToast("저장된 직인을 종류별(성명·아호·두·유·수장·감상인) 전통 위치에 자동 배치했습니다!");
  };

  const handleToggleDeleteStampId = (id: string) => {
    setSelectedDeleteStampIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllDeleteStamps = () => {
    const allIds = stampVault.map((s) => s.id);
    if (allIds.length > 0 && allIds.every((id) => selectedDeleteStampIds.includes(id))) {
      setSelectedDeleteStampIds([]);
    } else {
      setSelectedDeleteStampIds(allIds);
    }
  };

  const handleDeleteSelectedStamps = async () => {
    const validTargets = stampVault.filter((s) => selectedDeleteStampIds.includes(s.id));
    if (validTargets.length === 0 || deletingStamps) return;

    const previewNames = validTargets
      .slice(0, 4)
      .map((s) => s.label)
      .join(", ");
    const nameSummary =
      validTargets.length > 4
        ? `${previewNames} 외 ${validTargets.length - 4}개`
        : previewNames;

    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `선택한 직인 ${validTargets.length}개(${nameSummary})를 직인함에서 삭제할까요?\n(PC와 모바일 직인함에서도 함께 삭제됩니다.)`
      )
    ) {
      return;
    }

    const deleteIdSet = new Set(validTargets.map((s) => s.id));
    setDeletingStamps(true);
    try {
      const { stamps, synced } = await deleteStampsFromCloudAndLocal(
        validTargets.map((s) => s.id),
        syncCode
      );
      setStampVault(stamps);

      const removedSlotKeys: SealKind[] = [];
      setSealSlots((prev) => {
        const next = { ...prev };
        for (const k of SEAL_KINDS) {
          if (next[k.id] && deleteIdSet.has(next[k.id])) {
            next[k.id] = "";
            removedSlotKeys.push(k.id);
          }
        }
        return next;
      });

      if (removedSlotKeys.length > 0) {
        setSealItemPositions((prev) => {
          const next = { ...prev };
          for (const k of removedSlotKeys) delete next[k];
          return next;
        });
        setSealItemScales((prev) => {
          const next = { ...prev };
          for (const k of removedSlotKeys) delete next[k];
          return next;
        });
        setSelectedSealKey((prev) =>
          prev && prev !== "all" && prev !== "default" && removedSlotKeys.includes(prev)
            ? null
            : prev
        );
      }

      setSelectedDeleteStampIds([]);
      setStampDeleteMode(false);
      showToast(
        synced
          ? `☁️ 선택한 직인 ${validTargets.length}개를 삭제했습니다. (PC·모바일 동시 반영)`
          : `선택한 직인 ${validTargets.length}개를 이 기기에서 삭제했습니다.`
      );
    } finally {
      setDeletingStamps(false);
    }
  };

  // 마우스·손가락으로 각 낙인을 개별적으로 끌어 원하는 위치로 이동 (window 전역 리스너로 끊김 0%!)
  const handleSealPointerDown = (
    key: SealItemKey,
    e: React.PointerEvent<HTMLElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const box = previewBoxRef.current;
    if (!box) return;
    const elRect = e.currentTarget.getBoundingClientRect();
    const elCenterX = elRect.left + elRect.width / 2;
    const elCenterY = elRect.top + elRect.height / 2;
    sealDragRef.current = {
      key,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - elCenterX,
      offsetY: e.clientY - elCenterY,
      moved: false,
    };
    setSelectedSealKey(key);
    setDraggingSealKey(key);
  };

  useEffect(() => {
    if (!draggingSealKey) return;
    const onMove = (e: PointerEvent) => {
      const drag = sealDragRef.current;
      const box = previewBoxRef.current;
      if (!drag || !box) return;
      e.preventDefault();
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      if (!drag.moved && dist < 3) return;
      drag.moved = true;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0.04, Math.min(0.96, (e.clientX - drag.offsetX - rect.left) / rect.width));
      const ny = Math.max(0.05, Math.min(0.95, (e.clientY - drag.offsetY - rect.top) / rect.height));
      const targetKey = drag.key;
      setSealItemPositions((prev) => ({
        ...prev,
        [targetKey]: { x: Number(nx.toFixed(4)), y: Number(ny.toFixed(4)) },
      }));
    };
    const onEnd = () => {
      if (sealDragRef.current?.moved) {
        lastDragEndedAtRef.current = Date.now();
      }
      sealDragRef.current = null;
      setDraggingSealKey(null);
    };
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [draggingSealKey]);

  // 선택한 도장 1개만 화살표 버튼으로 미세 이동
  const handleNudgeSeal = (key: SealItemKey, dx: number, dy: number) => {
    const isVert = writingDir === "vertical";
    const defaultCoord: Record<SealItemKey, SealPosCoord> = {
      head: isVert ? { x: 0.88, y: 0.16 } : { x: 0.08, y: 0.24 },
      leisure: isVert ? { x: 0.12, y: 0.16 } : { x: 0.92, y: 0.18 },
      name: isVert ? { x: 0.14, y: 0.68 } : { x: 0.9, y: 0.66 },
      pen: isVert ? { x: 0.14, y: 0.86 } : { x: 0.9, y: 0.85 },
      appreciation: isVert ? { x: 0.88, y: 0.7 } : { x: 0.1, y: 0.7 },
      collector: isVert ? { x: 0.88, y: 0.86 } : { x: 0.1, y: 0.86 },
      default: isVert ? { x: 0.14, y: 0.84 } : { x: 0.9, y: 0.82 },
    };
    setSealItemPositions((prev) => {
      const base = prev[key] || defaultCoord[key];
      return {
        ...prev,
        [key]: {
          x: Number(Math.max(0.04, Math.min(0.96, base.x + dx)).toFixed(4)),
          y: Number(Math.max(0.05, Math.min(0.95, base.y + dy)).toFixed(4)),
        },
      };
    });
  };

  // 선택한 도장 1개만 크기 변경 (30% ~ 250%)
  const setSingleSealScalePct = (key: SealItemKey, pct: number) => {
    const clamped = Math.max(30, Math.min(250, Math.round(pct)));
    setSealItemScales((prev) => ({ ...prev, [key]: clamped / 100 }));
  };

  const handleResetOneSeal = (key: SealItemKey) => {
    setSealItemPositions((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSealItemScales((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    showToast(`「${SEAL_ITEM_LABELS[key]}」 위치와 크기를 기본값으로 되돌렸습니다.`);
  };

  const handleResetAllSealLayout = () => {
    setSealItemPositions({});
    setSealItemScales({});
    setStampScalePct(100);
    setStampSize("md");
    showToast("모든 낙인의 위치와 크기를 기본값으로 되돌렸습니다.");
  };

  // 본문 한자의 사전 뜻(사자성어 우선 → 개별 훈음 조합)으로 해설 자동 채우기
  const handleAutoFillCommentary = useCallback(() => {
    if (!dict) return;
    const hanjaOnly = Array.from(text).filter((ch) => isHanjaChar(ch));
    if (hanjaOnly.length === 0) {
      showToast("본문에 한자가 있어야 뜻을 자동으로 채울 수 있어요.");
      return;
    }
    const joined = hanjaOnly.join("");
    for (const entries of Object.values(dict.w)) {
      for (const [hw, meaning] of entries) {
        if (hw === joined && meaning) {
          setCommentaryText(meaning);
          setShowCommentary(true);
          showToast("사자성어 뜻을 해설에 자동으로 채웠습니다!");
          return;
        }
      }
    }
    const parts: string[] = [];
    const seen = new Set<string>();
    for (const ch of hanjaOnly) {
      if (seen.has(ch)) continue;
      seen.add(ch);
      const hun = dict.c[ch]?.[0];
      if (hun) {
        parts.push(`${ch}(${hun.split(",")[0].trim()})`);
      }
    }
    if (parts.length > 0) {
      setCommentaryText(parts.join(" · "));
      setShowCommentary(true);
      showToast("한자 훈음을 해설에 자동으로 채웠습니다!");
    } else {
      showToast("사전에 등록된 뜻이 없어 직접 입력해 주세요.");
    }
  }, [dict, text, showToast]);

  // 작성 중인 글 자동 저장
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, text);
    } catch {
      /* 무시 */
    }
  }, [text]);

  // 커서 바로 앞의 한글(단어 + 1음절)로 해서체 후보 찾기
  const lookupResult = useMemo(() => {
    if (!dict) return { targetReading: "", items: [] as CandidateItem[] };
    const pos = Math.max(0, Math.min(cursorPos, text.length));
    const before = text.slice(0, pos);
    const charsBefore = Array.from(before);
    if (charsBefore.length === 0) return { targetReading: "", items: [] as CandidateItem[] };

    const lastChar = charsBefore[charsBefore.length - 1];
    if (!isHangulSyllable(lastChar)) {
      return { targetReading: "", items: [] as CandidateItem[] };
    }

    const items: CandidateItem[] = [];

    // 1) 커서 앞 4글자 -> 3글자 -> 2글자 단어(사자성어/낱말) 먼저 찾기
    for (let len = 4; len >= 2; len--) {
      if (charsBefore.length < len) continue;
      const chunk = charsBefore.slice(charsBefore.length - len).join("");
      const wordMatches = dict.w[chunk];
      if (wordMatches) {
        for (const [hanjaWord, meaning] of wordMatches) {
          const wChars = Array.from(hanjaWord);
          const allHaveSeal = wChars.every((c) => {
            const info = dict.c[c];
            return !!(info && (info[1] || info[2]));
          });
          items.push({
            kind: "word",
            hanja: hanjaWord,
            reading: chunk,
            hun: meaning,
            replaceLen: chunk.length,
            hasSeal: allHaveSeal,
            isEdu: true,
            sw: null,
            code: null,
          });
        }
      }
    }

    // 2) 커서 바로 앞 1글자 한글 음절에 해당하는 해서체 한자 후보
    const singleStr = dict.y[lastChar];
    if (singleStr) {
      for (const ch of Array.from(singleStr)) {
        const info = dict.c[ch];
        const hun = info ? info[0] : "";
        const sw = info ? info[1] : null;
        const code = info ? info[2] : null;
        const isEdu = info ? info[3] === 1 : false;
        const note = info ? info[4] : undefined;
        const hasSeal = !!(sw || code);
        if (onlyWithSeal && !hasSeal) continue;
        items.push({
          kind: "char",
          hanja: ch,
          reading: lastChar,
          hun,
          replaceLen: lastChar.length,
          hasSeal,
          isEdu,
          sw,
          code,
          note,
        });
      }
    }

    return {
      targetReading: lastChar,
      items,
    };
  }, [dict, text, cursorPos, onlyWithSeal]);

  // 후보 선택: 커서 앞의 한글을 선택된 한자로 바꾸기 (화면에는 소전체로 표시됨!)
  const applyCandidate = useCallback(
    (item: CandidateItem) => {
      const pos = Math.max(0, Math.min(cursorPos, text.length));
      const start = Math.max(0, pos - item.replaceLen);
      const nextText = text.slice(0, start) + item.hanja + text.slice(pos);
      const nextPos = start + item.hanja.length;

      setText(nextText);
      setCursorPos(nextPos);
      setShowAllCandidates(false);
      if (!autoSuggest) setHanjaOpen(false);

      // 최근 사용한 한자 기록
      const insertedChars = Array.from(item.hanja).filter(isHanjaChar);
      if (insertedChars.length > 0) {
        setRecentChars((prev) => {
          const merged = [...insertedChars, ...prev.filter((c) => !insertedChars.includes(c))].slice(0, 18);
          try {
            localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(merged));
          } catch {
            /* 무시 */
          }
          return merged;
        });
      }

      // 입력창 커서 복원
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(nextPos, nextPos);
        }
      });

      showToast(
        item.hasSeal
          ? `「${item.hanja}」 소전체로 입력되었습니다`
          : `「${item.hanja}」 입력됨 (소전 자형 없음)`
      );
    },
    [cursorPos, text, autoSuggest, showToast]
  );

  // 현재 커서에 글자/부호 직접 삽입 (최근 한자, 문장부호 등)
  const insertAtCursor = useCallback(
    (str: string) => {
      const pos = Math.max(0, Math.min(cursorPos, text.length));
      const nextText = text.slice(0, pos) + str + text.slice(pos);
      const nextPos = pos + str.length;
      setText(nextText);
      setCursorPos(nextPos);
      window.requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(nextPos, nextPos);
        }
      });
    },
    [cursorPos, text]
  );

  // 지우기(백스페이스)
  const handleBackspace = useCallback(() => {
    const pos = Math.max(0, Math.min(cursorPos, text.length));
    if (pos === 0) return;
    const beforeArr = Array.from(text.slice(0, pos));
    const removed = beforeArr.pop() || "";
    const nextPos = pos - removed.length;
    const nextText = text.slice(0, nextPos) + text.slice(pos);
    setText(nextText);
    setCursorPos(nextPos);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextPos, nextPos);
      }
    });
  }, [cursorPos, text]);

  // 한자(漢) 키 클릭 / 단축키
  const handleHanjaKey = useCallback(() => {
    if (!lookupResult.targetReading) {
      showToast("커서 바로 앞에 한글을 먼저 입력해 주세요 (예: 천, 일, 도)");
      textareaRef.current?.focus();
      return;
    }
    if (lookupResult.items.length === 0) {
      showToast(`'${lookupResult.targetReading}' 음에 해당하는 한자가 없습니다`);
      return;
    }
    setHanjaOpen(true);
    setShowAllCandidates(false);
  }, [lookupResult, showToast]);

  // 커서 위치 동기화
  const syncCursor = (el: HTMLTextAreaElement) => {
    setCursorPos(el.selectionStart ?? el.value.length);
  };

  // 문서 내 한자 통계
  const docStats = useMemo(() => {
    const chars = Array.from(text);
    let hanjaCount = 0;
    let sealCount = 0;
    let unicodeCount = 0;
    for (const ch of chars) {
      if (isHanjaChar(ch)) {
        hanjaCount++;
        const info = dict?.c[ch];
        if (info && (info[1] || info[2])) sealCount++;
        if (info && info[2]) unicodeCount++;
      }
    }
    return { total: chars.length, hanjaCount, sealCount, unicodeCount };
  }, [text, dict]);

  // 텍스트 복사 3종
  const copyTextHelper = async (value: string, successMsg: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        showToast(successMsg);
        return;
      }
    } catch {
      /* fallback */
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg);
    } catch {
      window.prompt("아래 내용을 복사해 주세요:", value);
    }
  };

  const handleCopyUnicodeSeal = () => {
    if (!text.trim()) return showToast("먼저 내용을 입력해 주세요.");
    let converted = 0;
    const out = Array.from(text)
      .map((ch) => {
        const info = dict?.c[ch];
        if (info && info[2]) {
          converted++;
          return hexToSealUnicode(info[2]);
        }
        return ch;
      })
      .join("");
    copyTextHelper(
      out,
      `소전 유니코드 ${converted}자 복사 완료! (폰트 없는 앱에서는 □로 보일 수 있어요)`
    );
  };

  // 아래아한글(.hwp)·MS워드용 순수 글자 복사 (HTML 서식 오염·글자 크기 축소 방지!)
  const handleCopyForHwp = () => {
    if (!text.trim()) return showToast("먼저 내용을 입력해 주세요.");
    copyTextHelper(
      text,
      "한글·워드용 복사 완료! 문서에서 Ctrl+V 하면 현재 글자 크기 그대로 들어갑니다."
    );
  };

  const handleCopyStudyFormat = () => {
    if (!text.trim()) return showToast("먼저 내용을 입력해 주세요.");
    const out = Array.from(text)
      .map((ch) => {
        const info = dict?.c[ch];
        if (isHanjaChar(ch) && info && info[0]) {
          return `${ch}(${info[0]})`;
        }
        return ch;
      })
      .join("");
    copyTextHelper(out, "공부용 '해서(훈음)' 형식으로 복사되었습니다!");
  };

  // HTML5 Canvas로 족자 작품 PNG 생성 (카카오톡 공유 · 이미지 복사 · 다운로드 공통)
  // - 바탕3 0.80:1 황금비율 꽉 찬 글자 칸 (헛여백 최소화!)
  // - 1자·2자·3자·4자·다글자별 자동 족자 크기·비율 맞춤 + 단어 단위 자연 줄바꿈
  // - 소전도장(/sojeon-stamp)에서 등록한 내 직인을 족자 구석에 꽝! 자동 날인
  const renderDocumentToPngBlob = useCallback(
    async (options?: { opaqueFallback?: boolean }): Promise<Blob | null> => {
      const opaqueFallback = options?.opaqueFallback ?? false;
      if (!text.trim()) {
        showToast("먼저 내용을 입력해 주세요.");
        return null;
      }

      // 단어/구절 단위 스마트 줄바꿈 (예: "大韓民國 大韓獨立萬歲" -> 2줄 균형 족자!)
      const maxPerLine = 6;
      const rawLines = text.split("\n");
      const lines: string[][] = [];
      for (const raw of rawLines) {
        const trimmed = raw.trim();
        if (!trimmed) {
          lines.push([]);
          continue;
        }
        const chars = Array.from(trimmed);
        if (chars.length <= maxPerLine) {
          lines.push(chars);
          continue;
        }
        // 띄어쓰기가 있으면 구절 단위로 자연스럽게 줄바꿈
        const tokens = trimmed.split(/\s+/).filter(Boolean);
        if (tokens.length > 1) {
          let cur: string[] = [];
          for (const tok of tokens) {
            const tChars = Array.from(tok);
            if (cur.length > 0 && cur.length + 1 + tChars.length > maxPerLine) {
              lines.push(cur);
              cur = [];
            }
            if (tChars.length > maxPerLine) {
              if (cur.length > 0) {
                lines.push(cur);
                cur = [];
              }
              for (let i = 0; i < tChars.length; i += maxPerLine) {
                lines.push(tChars.slice(i, i + maxPerLine));
              }
            } else {
              cur = cur.length > 0 ? [...cur, " ", ...tChars] : tChars;
            }
          }
          if (cur.length > 0) lines.push(cur);
        } else {
          for (let i = 0; i < chars.length; i += maxPerLine) {
            lines.push(chars.slice(i, i + maxPerLine));
          }
        }
      }

      const maxCharsInLine = Math.max(1, ...lines.map((l) => l.length));
      const lineCount = Math.max(1, lines.length);

      // 1자 / 2자 / 3자 / 4자 / 다글자 족자별 황금비율(0.80:1) 셀 크기 & 족자 여백 자동 계산
      let cellH = 128;
      let padX = 56;
      let padY = 50;

      if (lineCount === 1 && maxCharsInLine === 1) {
        cellH = 200; padX = 84; padY = 74;
      } else if (lineCount === 1 && maxCharsInLine === 2) {
        cellH = 176; padX = 72; padY = 62;
      } else if (lineCount === 1 && maxCharsInLine === 3) {
        cellH = 154; padX = 64; padY = 56;
      } else if (lineCount === 1 && maxCharsInLine === 4) {
        cellH = 140; padX = 58; padY = 52;
      } else if (maxCharsInLine <= 6) {
        cellH = 126; padX = 54; padY = 48;
      }

      const cellW = Math.round(cellH * 0.8);
      const charGap = Math.round(cellW * 0.14);
      const spaceAdvance = Math.round(cellW * 0.55);

      const scale = exportSize === "large" ? 2.6 : exportSize === "medium" ? 2.0 : 1.5;
      const captionH = viewMode === "both" ? Math.round(cellH * 0.25) : 0;
      const lineGap = Math.round(cellH * 0.24);
      const inkHex = inkTone === "seal-red" ? "#9c2f24" : "#1c1917";

      // 직인 크기(극소/소/중/대 + 미세 슬라이더 stampScalePct) — 전통 서예 낙인 황금비율
      const stampMult =
        stampSize === "lg"
          ? 0.58
          : stampSize === "sm"
            ? 0.35
            : stampSize === "xs"
              ? 0.26
              : 0.44;
      const stampBaseSize = stampEnabled
        ? Math.max(16, Math.min(240, Math.round(cellH * stampMult * (stampScalePct / 100))))
        : 0;
      const effectivePos: Exclude<StampPosition, "auto"> =
        stampPosition === "auto"
          ? writingDir === "horizontal"
            ? "br"
            : "bl"
          : stampPosition;
      const trimmedColophon = colophonText.trim();
      const hasColophonOrStamp = stampEnabled || trimmedColophon.length > 0;
      const trimmedKaishuSub = showKaishuSubtitle
        ? text
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean)
            .join("  /  ")
        : "";
      const trimmedCommentary = showCommentary ? commentaryText.trim() : "";

      const noteScale = Math.max(0.5, Math.min(2.2, commentaryScalePct / 100));
      const kaishuSubFontSize = Math.max(
        11,
        Math.min(54, Math.round(Math.max(18, Math.min(28, Math.round(cellH * 0.2))) * noteScale))
      );
      const commentaryFontSize = Math.max(
        10,
        Math.min(48, Math.round(Math.max(15, Math.min(22, Math.round(cellH * 0.16))) * noteScale))
      );
      const commentaryLineH = Math.round(commentaryFontSize * 1.55);

      const measureHorizontalLineW = (line: string[]) => {
        if (line.length === 0) return 0;
        let total = 0;
        line.forEach((ch, idx) => {
          total += ch === " " ? spaceAdvance : cellW;
          if (idx < line.length - 1) total += charGap;
        });
        return total;
      };
      const measureVerticalLineH = (line: string[]) => {
        if (line.length === 0) return 0;
        let total = 0;
        line.forEach((ch, idx) => {
          total += ch === " " ? Math.round(cellH * 0.48) : cellH;
          if (idx < line.length - 1) total += Math.round(cellH * 0.12);
        });
        return total;
      };

      const isHanji = paperBg === "hanji";
      const scrollBarH =
        isHanji && frameStyle === "scroll"
          ? writingDir === "vertical"
            ? 30
            : 20
          : isHanji && frameStyle === "plaque"
            ? 18
            : 0;
      const frameSide = isHanji && frameStyle === "plaque" ? 18 : 0;

      let logicalW = 0;
      let logicalH = 0;
      let contentW = 0;
      let contentH = 0;

      // 본문 글자가 항상 정중앙에 오도록 대칭 여백 계산! (좌우 치우침 완전 해결!)
      const extraSideForStamp =
        hasColophonOrStamp && effectivePos !== "below"
          ? Math.round(Math.max(stampBaseSize * 0.72, trimmedColophon ? 44 : 0))
          : 0;
      const extraBottomForBelow =
        hasColophonOrStamp && effectivePos === "below"
          ? Math.round(Math.max(stampBaseSize, 46) + 28)
          : hasColophonOrStamp && (effectivePos === "br" || effectivePos === "bl")
            ? Math.round(stampBaseSize * 0.45)
            : 0;

      // 1차 가로폭 먼저 산출 (족자 폭 조절 scrollWidthPct + 해설 자동 줄바꿈 반영)
      const widthFactor = Math.max(0.55, Math.min(1.45, scrollWidthPct / 100));
      if (writingDir === "horizontal") {
        contentW = Math.max(cellW, ...lines.map(measureHorizontalLineW));
        contentH = lineCount * (cellH + captionH) + Math.max(0, lineCount - 1) * lineGap;
        const basePadX = Math.max(padX, padX * 0.7 + extraSideForStamp);
        const symPadX = Math.max(
          Math.round(extraSideForStamp * 0.85 + 18),
          Math.round(basePadX * widthFactor + (widthFactor > 1 ? (widthFactor - 1) * contentW * 0.35 : 0))
        );
        logicalW = frameSide * 2 + symPadX * 2 + contentW;
        if (trimmedKaishuSub || trimmedCommentary) {
          logicalW = Math.max(logicalW, Math.round(360 * Math.max(0.85, widthFactor)));
        }
      } else {
        const colW = cellW + (viewMode === "both" ? Math.round(cellW * 0.34) : 0);
        contentW = lineCount * colW + Math.max(0, lineCount - 1) * lineGap;
        contentH = Math.max(cellH, ...lines.map(measureVerticalLineH));
        const basePadX = Math.max(padX + 14, padX * 0.75 + extraSideForStamp);
        const symPadX = Math.max(
          Math.round(extraSideForStamp * 0.78 + 16),
          Math.round(basePadX * widthFactor)
        );
        const minVertW = Math.round(cellW * (1.45 + 1.05 * widthFactor));
        logicalW = Math.max(minVertW, frameSide * 2 + symPadX * 2 + contentW);
        if (trimmedKaishuSub || trimmedCommentary) {
          logicalW = Math.max(logicalW, Math.round(310 * Math.max(0.82, widthFactor)));
        }
      }

      // 해설 문구 자동 줄바꿈 (단어·항목 경계를 우선 지켜서 '(모을 취)' 등이 중간에 끊기지 않게!)
      const noteMaxW = Math.max(
        200,
        logicalW - frameSide * 2 - Math.max(64, extraSideForStamp * 2 + 44)
      );
      const wrapTextLines = (raw: string, fontPx: number): string[] => {
        if (!raw) return [];
        const approxChars = Math.max(8, Math.floor(noteMaxW / (fontPx * 0.92)));
        const out: string[] = [];
        for (const para of raw.split("\n")) {
          const p = para.trim();
          if (!p) continue;
          // ' · ' 항목 또는 공백 단위로 자연스럽게 줄바꿈
          const tokens = p.includes(" · ") ? p.split(" · ").map((t, idx) => (idx === 0 ? t : `· ${t}`)) : p.split(" ");
          let cur = "";
          for (const tok of tokens) {
            const joiner = cur ? " " : "";
            if ((cur + joiner + tok).length <= approxChars) {
              cur = cur + joiner + tok;
            } else {
              if (cur) out.push(cur);
              if (tok.length > approxChars) {
                const chars = Array.from(tok);
                for (let i = 0; i < chars.length; i += approxChars) {
                  const chunk = chars.slice(i, i + approxChars).join("");
                  if (i + approxChars < chars.length) out.push(chunk);
                  else cur = chunk;
                }
              } else {
                cur = tok;
              }
            }
          }
          if (cur) out.push(cur);
        }
        return out;
      };
      const kaishuSubLines = wrapTextLines(trimmedKaishuSub, kaishuSubFontSize);
      const commentaryLines = wrapTextLines(trimmedCommentary, commentaryFontSize);
      const hasBottomNote = kaishuSubLines.length > 0 || commentaryLines.length > 0;
      const bottomNoteBlockH = hasBottomNote
        ? 22 +
          (kaishuSubLines.length > 0 ? kaishuSubLines.length * Math.round(kaishuSubFontSize * 1.45) : 0) +
          (kaishuSubLines.length > 0 && commentaryLines.length > 0 ? 8 : 0) +
          (commentaryLines.length > 0 ? commentaryLines.length * commentaryLineH : 0) +
          10
        : 0;

      if (writingDir === "horizontal") {
        const rawH = scrollBarH * 2 + padY * 2 + contentH + bottomNoteBlockH + extraBottomForBelow;
        const minHForKakao = Math.round(logicalW / 1.72);
        logicalH = Math.max(rawH, minHForKakao);
      } else {
        const vertPadY = Math.max(padY + 14, 64);
        const minScrollH = Math.round(logicalW * 1.25);
        logicalH = Math.max(
          minScrollH,
          scrollBarH * 2 + vertPadY * 2 + contentH + bottomNoteBlockH + extraBottomForBelow
        );
      }

      const totalVisualH = contentH + bottomNoteBlockH;
      const startY =
        writingDir === "horizontal"
          ? Math.round((logicalH - extraBottomForBelow * 0.55 - totalVisualH) / 2)
          : Math.round((logicalH - extraBottomForBelow * 0.45 - totalVisualH) / 2);

      // 벡터 웹폰트로 못 그리는 글자만 說文 스프라이트 / SVG 추가 로드
      const neededSprites = new Set<number>();
      const neededSvgs = new Set<string>();
      if (viewMode !== "kaishu" && dict) {
        for (const line of lines) {
          for (const ch of line) {
            const info = dict.c[ch];
            if (!info) continue;
            if (sealFontReady && info[2]) continue;
            if (info[1]) neededSprites.add(info[1][0]);
            else if (info[2]) neededSvgs.add(info[2]);
          }
        }
      }

      const spriteMap = new Map<number, HTMLImageElement | null>();
      await Promise.all(
        Array.from(neededSprites).map(async (p) => {
          const url = `${SHUOWEN_BASE}p${String(p).padStart(3, "0")}.png`;
          spriteMap.set(p, await loadCorsImage(url));
        })
      );

      const svgMap = new Map<string, HTMLImageElement | null>();
      await Promise.all(
        Array.from(neededSvgs).map(async (hex) => {
          let img = await loadCorsImage(`${KAIYUAN_BASES[0]}${hex.toUpperCase()}.svg`);
          if (!img && KAIYUAN_BASES[1]) {
            img = await loadCorsImage(`${KAIYUAN_BASES[1]}${hex.toUpperCase()}.svg`);
          }
          svgMap.set(hex, img);
        })
      );

      const loadDataUrlImg = (url?: string | null) =>
        url
          ? new Promise<HTMLImageElement | null>((resolve) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => resolve(null);
              el.src = url;
            })
          : Promise.resolve(null);

      const [nameImg, penImg, headImg, leisureImg, collectorImg, appreciationImg] = stampEnabled
        ? await Promise.all([
            loadDataUrlImg(resolvedSeals.name?.dataUrl),
            loadDataUrlImg(resolvedSeals.pen?.dataUrl),
            loadDataUrlImg(resolvedSeals.head?.dataUrl),
            loadDataUrlImg(resolvedSeals.leisure?.dataUrl),
            loadDataUrlImg(resolvedSeals.collector?.dataUrl),
            loadDataUrlImg(resolvedSeals.appreciation?.dataUrl),
          ])
        : [null, null, null, null, null, null];

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(logicalW * scale);
      canvas.height = Math.round(logicalH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.scale(scale, scale);

      // 1) 한지 질감 + 표구 프레임(전통 족자 / 현판 액자 / 화선지)
      if (isHanji) {
        drawHanjiPaperTexture(ctx, logicalW, logicalH);

        if (frameStyle === "scroll") {
          // 비단 배접 띠 (위·아래)
          ctx.fillStyle = "#e3d6be";
          ctx.fillRect(0, 0, logicalW, scrollBarH);
          ctx.fillRect(0, logicalH - scrollBarH, logicalW, scrollBarH);

          // 원목 족자 축봉 (입체감 그라데이션 + 양끝 금장 캡)
          const rodH = writingDir === "vertical" ? 8 : 6;
          const topGrad = ctx.createLinearGradient(0, 0, 0, rodH);
          topGrad.addColorStop(0, "#4a3222");
          topGrad.addColorStop(0.5, "#74523b");
          topGrad.addColorStop(1, "#3d281a");
          ctx.fillStyle = topGrad;
          ctx.fillRect(0, 0, logicalW, rodH);

          const botGrad = ctx.createLinearGradient(0, logicalH - rodH, 0, logicalH);
          botGrad.addColorStop(0, "#4a3222");
          botGrad.addColorStop(0.5, "#74523b");
          botGrad.addColorStop(1, "#3d281a");
          ctx.fillStyle = botGrad;
          ctx.fillRect(0, logicalH - rodH, logicalW, rodH);

          // 축봉 양끝 금장 장식
          ctx.fillStyle = "#c9a86a";
          ctx.fillRect(0, 0, 14, rodH);
          ctx.fillRect(logicalW - 14, 0, 14, rodH);
          ctx.fillRect(0, logicalH - rodH, 14, rodH);
          ctx.fillRect(logicalW - 14, logicalH - rodH, 14, rodH);

          // 안쪽 이중 홍선 표구 테두리
          const inset = 14;
          ctx.strokeStyle = "rgba(184, 58, 45, 0.28)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(
            inset,
            scrollBarH + 10,
            logicalW - inset * 2,
            logicalH - scrollBarH * 2 - 20
          );
          ctx.strokeStyle = "rgba(184, 58, 45, 0.12)";
          ctx.lineWidth = 1;
          ctx.strokeRect(
            inset + 4,
            scrollBarH + 14,
            logicalW - (inset + 4) * 2,
            logicalH - scrollBarH * 2 - 28
          );
        } else if (frameStyle === "plaque") {
          // 전통 나무 현판 액자
          ctx.strokeStyle = "#4a3322";
          ctx.lineWidth = 14;
          ctx.strokeRect(7, 7, logicalW - 14, logicalH - 14);
          ctx.strokeStyle = "#c5a673";
          ctx.lineWidth = 2.5;
          ctx.strokeRect(16, 16, logicalW - 32, logicalH - 32);
          ctx.strokeStyle = "rgba(74, 51, 34, 0.25)";
          ctx.lineWidth = 1;
          ctx.strokeRect(21, 21, logicalW - 42, logicalH - 42);
        } else {
          // 순수 화선지
          ctx.strokeStyle = "rgba(160, 134, 98, 0.25)";
          ctx.lineWidth = 1;
          ctx.strokeRect(10, 10, logicalW - 20, logicalH - 20);
        }
      } else if (paperBg === "white") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, logicalW, logicalH);
        ctx.strokeStyle = "rgba(28, 25, 23, 0.1)";
        ctx.lineWidth = 1;
        ctx.strokeRect(8, 8, logicalW - 16, logicalH - 16);
      } else if (paperBg === "transparent" && opaqueFallback) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, logicalW, logicalH);
      }

      // 보조 캔버스 (스프라이트/SVG 색 입히기용)
      const tintCanvas = document.createElement("canvas");
      const tintW = Math.round(cellW * scale);
      const tintH = Math.round(cellH * scale);
      tintCanvas.width = tintW;
      tintCanvas.height = tintH;
      const tCtx = tintCanvas.getContext("2d");

      const drawTintedGlyph = (
        drawSource: (c: CanvasRenderingContext2D, w: number, h: number) => void,
        x: number,
        y: number
      ) => {
        if (!tCtx) return;
        tCtx.clearRect(0, 0, tintW, tintH);
        tCtx.globalCompositeOperation = "source-over";
        drawSource(tCtx, tintW, tintH);
        tCtx.globalCompositeOperation = "source-in";
        tCtx.fillStyle = inkHex;
        tCtx.fillRect(0, 0, tintW, tintH);
        tCtx.globalCompositeOperation = "source-over";
        ctx.drawImage(tintCanvas, 0, 0, tintW, tintH, x, y, cellW, cellH);
      };

      const serifFont = '"Nanum Myeongjo", "Chamnong Serif", "Batang", serif';
      const colW = cellW + (viewMode === "both" ? Math.round(cellW * 0.34) : 0);

      // 2) 소전체 글자 그리기 (전체 종이 기준 완벽 정중앙 배치!)
      let firstGlyphPos = { x: logicalW / 2, y: startY };
      lines.forEach((line, li) => {
        const thisLineW = measureHorizontalLineW(line);
        const horizStartX =
          writingDir === "horizontal" ? Math.round((logicalW - thisLineW) / 2) : 0;
        let curX = horizStartX;
        let curY = startY;

        const vertColX =
          writingDir === "vertical"
            ? Math.round((logicalW + contentW) / 2) - (li + 1) * colW - li * lineGap
            : 0;

        line.forEach((ch, ci) => {
          if (ch === " ") {
            if (writingDir === "horizontal") curX += spaceAdvance + charGap;
            else curY += Math.round(cellH * 0.48) + Math.round(cellH * 0.12);
            return;
          }

          const x = writingDir === "horizontal" ? curX : vertColX;
          const y =
            writingDir === "horizontal"
              ? startY + li * (cellH + captionH + lineGap)
              : curY;
          if (li === 0 && ci === 0) firstGlyphPos = { x, y };

          const info = dict?.c[ch];
          const sw = info ? info[1] : null;
          const code = info ? info[2] : null;
          const shouldDrawSeal = viewMode !== "kaishu" && isHanjaChar(ch) && !!(sw || code);

          let drawn = false;
          if (shouldDrawSeal && sealFontReady && code) {
            const sealStr = hexToSealUnicode(code);
            if (sealStr) {
              ctx.fillStyle = inkHex;
              ctx.font = `400 ${Math.round(cellH * 0.94)}px "${SEAL_WEBFONT_NAME}"`;
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(sealStr, x + cellW / 2, y + cellH / 2 + 2);
              drawn = true;
            }
          }
          if (!drawn && shouldDrawSeal && sw) {
            const img = spriteMap.get(sw[0]);
            if (img && img.naturalWidth > 0) {
              const tile = img.naturalWidth / 10;
              const col = sw[1] % 10;
              const row = Math.floor(sw[1] / 10);
              drawTintedGlyph((c, w, h) => {
                c.drawImage(img, col * tile, row * tile, tile, tile, 0, 0, w, h);
              }, x, y);
              drawn = true;
            }
          }
          if (!drawn && shouldDrawSeal && code) {
            const img = svgMap.get(code);
            if (img && img.naturalWidth > 0) {
              drawTintedGlyph((c, w, h) => {
                c.drawImage(img, 0, 0, w, h);
              }, x, y);
              drawn = true;
            }
          }

          if (!drawn) {
            ctx.fillStyle = inkHex;
            ctx.font = `700 ${Math.round(cellH * 0.72)}px ${serifFont}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(ch, x + cellW / 2, y + cellH / 2 + 2);
          }

          if (viewMode === "both" && isHanjaChar(ch)) {
            ctx.fillStyle = "rgba(28, 25, 23, 0.62)";
            ctx.font = `600 ${Math.max(14, Math.round(cellH * 0.21))}px ${serifFont}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            if (writingDir === "horizontal") {
              ctx.fillText(ch, x + cellW / 2, y + cellH + captionH / 2);
            } else {
              ctx.fillText(ch, x + cellW + Math.round(cellW * 0.2), y + cellH / 2);
            }
          }

          if (writingDir === "horizontal") curX += cellW + charGap;
          else curY += cellH + Math.round(cellH * 0.12);
        });
      });

      // 직인 1개 그리기 헬퍼 (직사각 도장도 과하게 커지지 않도록 최대 1.22배로 단정하게 제한)
      const fitStampDims = (img: HTMLImageElement | null, base: number) => {
        if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
          return { w: base, h: base };
        }
        const asp = img.naturalWidth / img.naturalHeight;
        if (asp >= 1) {
          const w = Math.round(base * Math.min(1.24, asp));
          return { w, h: Math.round(w / asp) };
        }
        const h = Math.round(base * Math.min(1.22, 1 / asp));
        return { w: Math.round(h * asp), h };
      };

      const drawOneStamp = (
        img: HTMLImageElement | null,
        x: number,
        y: number,
        w: number,
        h: number
      ) => {
        ctx.save();
        ctx.globalAlpha = 0.93;
        if (img) {
          ctx.drawImage(img, x, y, w, h);
        } else {
          // 기본 내장 소전 직인 「參農之印」
          const r = Math.round(w * 0.1);
          ctx.fillStyle = "#B8291E";
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, r);
          ctx.fill();
          ctx.fillStyle = isHanji ? "#f8f3e6" : "#ffffff";
          const sealDefaultChars = [
            { ch: "參", code: dict?.c["參"]?.[2], gx: 0.72, gy: 0.3 },
            { ch: "農", code: dict?.c["農"]?.[2], gx: 0.72, gy: 0.73 },
            { ch: "之", code: dict?.c["之"]?.[2], gx: 0.28, gy: 0.3 },
            { ch: "印", code: dict?.c["印"]?.[2], gx: 0.28, gy: 0.73 },
          ];
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          for (const item of sealDefaultChars) {
            if (sealFontReady && item.code) {
              ctx.font = `400 ${Math.round(w * 0.44)}px "${SEAL_WEBFONT_NAME}"`;
              ctx.fillText(hexToSealUnicode(item.code), x + w * item.gx, y + h * item.gy);
            } else {
              ctx.font = `700 ${Math.round(w * 0.4)}px ${serifFont}`;
              ctx.fillText(item.ch, x + w * item.gx, y + h * item.gy);
            }
          }
        }
        ctx.restore();
      };

      // 2-2) 족자 본문 아래 해서체 원문 · 해설(풀이) 그리기
      if (hasBottomNote) {
        ctx.save();
        let noteY = startY + contentH + 14;
        const divW = Math.min(noteMaxW * 0.65, 220);
        ctx.strokeStyle = isHanji ? "rgba(184, 58, 45, 0.22)" : "rgba(28, 25, 23, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(logicalW / 2 - divW / 2, noteY);
        ctx.lineTo(logicalW / 2 + divW / 2, noteY);
        ctx.stroke();

        noteY += 16;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        if (kaishuSubLines.length > 0) {
          ctx.fillStyle = inkTone === "seal-red" ? "rgba(156, 47, 36, 0.86)" : "rgba(28, 25, 23, 0.82)";
          ctx.font = `700 ${kaishuSubFontSize}px ${serifFont}`;
          const stepK = Math.round(kaishuSubFontSize * 1.45);
          kaishuSubLines.forEach((ln) => {
            const spaced = Array.from(ln).join(" ");
            ctx.fillText(spaced, logicalW / 2, noteY + stepK * 0.35, noteMaxW);
            noteY += stepK;
          });
        }

        if (kaishuSubLines.length > 0 && commentaryLines.length > 0) {
          noteY += 6;
        }

        if (commentaryLines.length > 0) {
          ctx.fillStyle = "rgba(28, 25, 23, 0.72)";
          ctx.font = `500 ${commentaryFontSize}px ${serifFont}`;
          commentaryLines.forEach((ln) => {
            ctx.fillText(ln, logicalW / 2, noteY + commentaryLineH * 0.35, noteMaxW);
            noteY += commentaryLineH;
          });
        }
        ctx.restore();
      }

      // 3) 낙관 서명 줄 + 전통 6종 낙인 (성명인 · 아호인 · 두인 · 유인 · 수장인 · 감상인) 동시 날인!!
      const safeX = frameSide + (isHanji ? 26 : 16);
      const safeYTop = scrollBarH + (isHanji ? 24 : 16);
      const safeYBot = scrollBarH + (isHanji ? 24 : 16);
      const stampGap = 8;

      if (hasColophonOrStamp) {
        const clampCenter = (cx: number, cy: number, w: number, h: number) => ({
          x: Math.max(frameSide + w / 2 + 4, Math.min(logicalW - frameSide - w / 2 - 4, cx)),
          y: Math.max(scrollBarH + h / 2 + 4, Math.min(logicalH - scrollBarH - h / 2 - 4, cy)),
        });

        const drawAtCustomOrDefault = (
          key: SealItemKey,
          img: HTMLImageElement | null,
          w: number,
          h: number,
          defaultX: number,
          defaultY: number
        ) => {
          const custom = sealItemPositions[key];
          if (custom) {
            const center = clampCenter(custom.x * logicalW, custom.y * logicalH, w, h);
            drawOneStamp(img, Math.round(center.x - w / 2), Math.round(center.y - h / 2), w, h);
          } else {
            drawOneStamp(img, Math.round(defaultX), Math.round(defaultY), w, h);
          }
        };

        const anyCustomSeal = !!(nameImg || penImg || headImg || leisureImg || collectorImg || appreciationImg);
        const showDefaultStamp = stampEnabled && !anyCustomSeal;

        // 각 도장별 독립 크기 계산 (개별 슬라이더가 다른 도장에 절대 영향 주지 않음!)
        const nameDims =
          stampEnabled && nameImg
            ? fitStampDims(nameImg, Math.round(stampBaseSize * (sealItemScales.name ?? 1)))
            : null;
        const penDims =
          stampEnabled && penImg
            ? fitStampDims(penImg, Math.round(stampBaseSize * 0.96 * (sealItemScales.pen ?? 1)))
            : null;
        const defaultDims = showDefaultStamp
          ? fitStampDims(null, Math.round(stampBaseSize * (sealItemScales.default ?? 1)))
          : null;

        const colFontSize = Math.max(15, Math.min(26, Math.round(cellH * 0.17)));
        const fixedPenStep = Math.round(stampBaseSize * 0.96) + stampGap;
        const fixedNameStep = stampBaseSize + stampGap;
        const colMaxW = Math.max(colFontSize + 6, stampBaseSize, 32);
        const colCenterX =
          effectivePos === "bl" ? safeX + colMaxW / 2 : logicalW - safeX - colMaxW / 2;

        // 1) 성명인 · 아호인 · 기본 직인 — 서로 완전히 독립된 고정 기본 자리 + 개별 드래그 좌표!
        //    (아호인을 옮기거나 크기를 바꿔도 성명인은 단 1px도 따라 움직이지 않습니다!)
        if (effectivePos === "below") {
          const baseCenterY = logicalH - safeYBot - Math.max(colFontSize, stampBaseSize) / 2;
          ctx.font = `600 ${colFontSize}px ${serifFont}`;
          const textW = trimmedColophon ? ctx.measureText(trimmedColophon).width + 14 : 0;
          const slotCount = (nameDims ? 1 : 0) + (penDims ? 1 : 0) + (defaultDims ? 1 : 0);
          const totalRowW = textW + slotCount * (stampBaseSize + stampGap);
          let curX = Math.round((logicalW - totalRowW) / 2);

          if (trimmedColophon) {
            ctx.fillStyle = "rgba(28, 25, 23, 0.78)";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(trimmedColophon, curX, baseCenterY);
            curX += textW;
          }
          if (nameDims && nameImg) {
            drawAtCustomOrDefault("name", nameImg, nameDims.w, nameDims.h, curX, baseCenterY - nameDims.h / 2);
            curX += stampBaseSize + stampGap;
          }
          if (penDims && penImg) {
            drawAtCustomOrDefault("pen", penImg, penDims.w, penDims.h, curX, baseCenterY - penDims.h / 2);
            curX += stampBaseSize + stampGap;
          }
          if (defaultDims) {
            drawAtCustomOrDefault("default", null, defaultDims.w, defaultDims.h, curX, baseCenterY - defaultDims.h / 2);
          }
        } else {
          // 낙관 서명 (고정 슬롯 위)
          let trOffsetY = safeYTop;
          if (trimmedColophon) {
            const cChars = Array.from(trimmedColophon);
            const cStep = Math.round(colFontSize * 1.15);
            const cTotalH = cChars.length * cStep;
            const totalFixedH =
              (penDims ? fixedPenStep : 0) +
              (nameDims ? fixedNameStep : 0) +
              (defaultDims ? fixedNameStep : 0);
            const cStartY =
              effectivePos === "tr"
                ? safeYTop
                : Math.max(safeYTop + 6, logicalH - safeYBot - totalFixedH - cTotalH - 8);
            if (effectivePos === "tr") trOffsetY = cStartY + cTotalH + 10;
            ctx.save();
            ctx.fillStyle = "rgba(28, 25, 23, 0.78)";
            ctx.font = `600 ${colFontSize}px ${serifFont}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            cChars.forEach((cCh, idx) => {
              ctx.fillText(cCh, colCenterX, cStartY + idx * cStep + cStep / 2);
            });
            ctx.restore();
          }

          // 성명인 (고정 기본 자리: 아호인 위치·크기와 완전 무관!)
          if (nameDims && nameImg) {
            const defY =
              effectivePos === "tr"
                ? trOffsetY
                : logicalH - safeYBot - (penDims ? fixedPenStep : 0) - nameDims.h;
            drawAtCustomOrDefault("name", nameImg, nameDims.w, nameDims.h, colCenterX - nameDims.w / 2, defY);
          }

          // 아호인 (고정 기본 자리: 성명인 위치·크기와 완전 무관!)
          if (penDims && penImg) {
            const defY =
              effectivePos === "tr"
                ? trOffsetY + (nameDims ? fixedNameStep : 0)
                : logicalH - safeYBot - penDims.h;
            drawAtCustomOrDefault("pen", penImg, penDims.w, penDims.h, colCenterX - penDims.w / 2, defY);
          }

          // 기본 직인
          if (defaultDims) {
            const defY = effectivePos === "tr" ? trOffsetY : logicalH - safeYBot - defaultDims.h;
            drawAtCustomOrDefault(
              "default",
              null,
              defaultDims.w,
              defaultDims.h,
              colCenterX - defaultDims.w / 2,
              defY
            );
          }
        }

        // 2) 두인 (頭印 · 引首印) — 개별 크기 & 개별 좌표
        if (stampEnabled && headImg) {
          const dh = fitStampDims(headImg, Math.round(stampBaseSize * 0.84 * (sealItemScales.head ?? 1)));
          const defaultHx =
            writingDir === "vertical"
              ? Math.min(logicalW - safeX - dh.w, firstGlyphPos.x + cellW + 14)
              : Math.max(safeX, firstGlyphPos.x - dh.w - 14);
          const defaultHy = Math.max(safeYTop, firstGlyphPos.y + 4);
          drawAtCustomOrDefault("head", headImg, dh.w, dh.h, defaultHx, defaultHy);
        }

        // 3) 유인 (遊印 · 閑印) — 개별 크기 & 개별 좌표
        if (stampEnabled && leisureImg) {
          const dl = fitStampDims(leisureImg, Math.round(stampBaseSize * 0.86 * (sealItemScales.leisure ?? 1)));
          const defaultLx = writingDir === "vertical" ? safeX : logicalW - safeX - dl.w;
          const defaultLy = safeYTop;
          drawAtCustomOrDefault("leisure", leisureImg, dl.w, dl.h, defaultLx, defaultLy);
        }

        // 4) 감상인 (鑑賞印) & 수장인 (收藏印) — 서로 독립된 고정 기본 자리 + 개별 좌표!
        if (stampEnabled && (appreciationImg || collectorImg)) {
          const oppOnLeft = effectivePos !== "bl";
          const fixedOppStep = Math.round(stampBaseSize * 0.84) + stampGap;
          const oppCenterX = oppOnLeft ? safeX + fixedOppStep / 2 : logicalW - safeX - fixedOppStep / 2;

          if (appreciationImg) {
            const d = fitStampDims(appreciationImg, Math.round(stampBaseSize * 0.84 * (sealItemScales.appreciation ?? 1)));
            const defY = logicalH - safeYBot - (collectorImg ? fixedOppStep : 0) - d.h;
            drawAtCustomOrDefault("appreciation", appreciationImg, d.w, d.h, oppCenterX - d.w / 2, defY);
          }
          if (collectorImg) {
            const d = fitStampDims(collectorImg, Math.round(stampBaseSize * 0.84 * (sealItemScales.collector ?? 1)));
            const defY = logicalH - safeYBot - d.h;
            drawAtCustomOrDefault("collector", collectorImg, d.w, d.h, oppCenterX - d.w / 2, defY);
          }
        }
      }

      try {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob((b) => resolve(b), "image/png");
        });
        if (blob) return blob;
        const dataUrl = canvas.toDataURL("image/png");
        const res = await fetch(dataUrl);
        return await res.blob();
      } catch {
        return null;
      }
    },
    [
      text,
      glyphSize,
      exportSize,
      viewMode,
      inkTone,
      writingDir,
      paperBg,
      frameStyle,
      dict,
      sealFontReady,
      stampEnabled,
      resolvedSeals,
      stampPosition,
      stampSize,
      stampScalePct,
      sealItemPositions,
      sealItemScales,
      colophonText,
      showKaishuSubtitle,
      showCommentary,
      commentaryText,
      commentaryScalePct,
      scrollWidthPct,
      showToast,
    ]
  );

  const currentRenderKey = `${text}|${glyphSize}|${exportSize}|${viewMode}|${inkTone}|${writingDir}|${paperBg}|${frameStyle}|${sealFontReady}|${stampEnabled}|${JSON.stringify(sealSlots)}|${stampPosition}|${stampSize}|${stampScalePct}|${JSON.stringify(sealItemPositions)}|${JSON.stringify(sealItemScales)}|${colophonText}|${showKaishuSubtitle}|${showCommentary}|${commentaryText}|${commentaryScalePct}|${scrollWidthPct}`;

  // 모바일 1클릭 카톡 공유를 위해 글이 바뀌면 0.35초 뒤 백그라운드에서 PNG를 미리 준비해 둠
  // (클릭 후 네트워크 대기 시간이 길면 모바일 브라우저가 navigator.share를 차단하는 문제 해결!)
  useEffect(() => {
    if (!dict || !text.trim()) {
      preparedShareRef.current = null;
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const blob = await renderDocumentToPngBlob({ opaqueFallback: true });
      if (!cancelled && blob) {
        const file = new File([blob], "sojeon-note.png", { type: "image/png" });
        preparedShareRef.current = { key: currentRenderKey, blob, file };
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [dict, text, currentRenderKey, renderDocumentToPngBlob]);

  // 모달 닫기 시 ObjectURL 메모리 해제
  const closeShareModal = useCallback(() => {
    setShareModal((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
  }, []);

  // PNG 파일 다운로드 보조
  const downloadBlob = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `sojeon-note-${stamp}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // 네이티브 파일 공유(카카오톡 등) 실행 — 반드시 files만 단독 전달해야 안드로이드 카톡이 이미지를 정상 수신함!
  const tryNativeFileShare = async (file: File): Promise<"shared" | "canceled" | "unsupported"> => {
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };
    if (typeof nav.share !== "function") return "unsupported";
    try {
      if (typeof nav.canShare === "function" && !nav.canShare({ files: [file] })) {
        return "unsupported";
      }
      await nav.share({ files: [file] });
      return "shared";
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return "canceled";
      return "unsupported";
    }
  };

  const flashCopiedButton = useCallback(() => {
    setJustCopiedImg(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setJustCopiedImg(false), 2600);
  }, []);

  // 1) 대표 버튼 「💬 카톡 이미지 공유」
  // - PC: 클릭 한 번으로 보고 있는 이미지를 즉시 복사 (팝업 없이 바로 카톡에 Ctrl+V!)
  // - 스마트폰: 즉시 카톡 공유 시트 실행 (인앱 브라우저 등 차단 시에만 미리보기 모달 열기)
  const handleShareImage = async () => {
    if (!text.trim()) {
      showToast("먼저 내용을 입력해 주세요.");
      return;
    }

    const isMobile =
      typeof navigator !== "undefined" &&
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean;
    };

    const prepared = preparedShareRef.current;
    const hasPrepared = !!(prepared && prepared.key === currentRenderKey);

    // [PC 환경] 팝업이나 윈도우 공유창 띄우지 않고, 보고 있는 이미지를 바로 클립보드에 복사!
    if (!isMobile) {
      setExporting(!hasPrepared);
      try {
        const blob = hasPrepared
          ? prepared!.blob
          : await renderDocumentToPngBlob({ opaqueFallback: true });
        if (!blob) {
          showToast("이미지를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.");
          return;
        }
        if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
          try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            flashCopiedButton();
            showToast(
              paperBg === "transparent"
                ? "복사됨! (검은 바탕 방지로 흰 배경 보정) 카톡에서 Ctrl+V 하세요."
                : "이미지 복사 완료! 카카오톡 입력창에서 Ctrl+V로 바로 붙여넣으세요."
            );
            return;
          } catch {
            /* 클립보드 차단 시 저장으로 전환 */
          }
        }
        downloadBlob(blob);
        showToast("이 브라우저는 자동 복사를 막아 PNG 파일로 저장했습니다.");
      } finally {
        setExporting(false);
      }
      return;
    }

    // [모바일 환경] 1순위: 미리 준비된 PNG로 0ms 즉시 카톡 공유 시트 실행
    if (hasPrepared) {
      const result = await tryNativeFileShare(prepared!.file);
      if (result === "shared") {
        showToast("이미지를 공유했습니다!");
        return;
      }
      if (result === "canceled") return;
      // 카톡 인앱 브라우저 등 파일 공유 미지원 시 미리보기 모달 표시
      const canNativeFileShare =
        typeof nav.share === "function" &&
        (typeof nav.canShare !== "function" || nav.canShare({ files: [prepared!.file] }));
      setShareModal((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return {
          url: URL.createObjectURL(prepared!.blob),
          blob: prepared!.blob,
          file: prepared!.file,
          canNativeFileShare,
        };
      });
      return;
    }

    // [모바일 환경] 아직 준비 중이었으면 생성 후 미리보기 모달에서 바로 공유
    setExporting(true);
    try {
      const blob = await renderDocumentToPngBlob({ opaqueFallback: true });
      if (!blob) {
        showToast("이미지를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.");
        return;
      }
      const file = new File([blob], "sojeon-note.png", { type: "image/png" });
      preparedShareRef.current = { key: currentRenderKey, blob, file };
      const canNativeFileShare =
        typeof nav.share === "function" &&
        (typeof nav.canShare !== "function" || nav.canShare({ files: [file] }));
      setShareModal((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return {
          url: URL.createObjectURL(blob),
          blob,
          file,
          canNativeFileShare,
        };
      });
    } finally {
      setExporting(false);
    }
  };

  // 모달 내부: 완성된 File로 0ms 즉시 카톡 이미지 공유
  const handleModalNativeShare = async () => {
    if (!shareModal) return;
    const result = await tryNativeFileShare(shareModal.file);
    if (result === "shared") {
      showToast("카카오톡/앱으로 이미지를 보냈습니다!");
      closeShareModal();
    } else if (result === "unsupported") {
      showToast("이 브라우저는 직접 공유를 막아 두었습니다. 위 이미지를 길게 눌러 저장하거나 복사해 주세요.");
    }
  };

  // 모달 내부: 텍스트+링크 공유 보조 (카톡 인앱 브라우저 등용)
  const handleModalTextLinkShare = async () => {
    const shareUrl =
      typeof window !== "undefined"
        ? window.location.href
        : "https://www.chamnongkkun.com/sojeon-keyboard";
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "소전 한자 키보드 글씨",
          text,
          url: shareUrl,
        });
        showToast("글과 링크를 공유했습니다!");
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    copyTextHelper(`${text}\n${shareUrl}`, "글과 주소를 복사했습니다! 카톡에 붙여넣어 주세요.");
  };

  // 2) PNG 바로 저장 (투명 배경 선택 시 진짜 투명 PNG 그대로 저장!)
  const handleDownloadImage = async () => {
    setExporting(true);
    try {
      const blob = await renderDocumentToPngBlob({ opaqueFallback: false });
      if (!blob) return;
      downloadBlob(blob);
      showToast(
        paperBg === "transparent"
          ? "투명 배경 PNG 파일을 저장했습니다! (PPT·디자인 합성용)"
          : "PNG 이미지를 저장했습니다!"
      );
    } finally {
      setExporting(false);
    }
  };

  const buildCurrentNoteConfig = useCallback((): KeyboardNoteConfig => {
    return {
      viewMode,
      writingDir,
      paperBg,
      frameStyle,
      inkTone,
      glyphSize,
      exportSize,
      scrollWidthPct,
      showKaishuSubtitle,
      showCommentary,
      commentaryText,
      commentaryScalePct,
      stampEnabled,
      sealSlots: { ...sealSlots },
      stampPosition,
      stampSize,
      stampScalePct,
      sealItemPositions: { ...sealItemPositions },
      sealItemScales: { ...sealItemScales },
      colophonText,
    };
  }, [
    viewMode,
    writingDir,
    paperBg,
    frameStyle,
    inkTone,
    glyphSize,
    exportSize,
    scrollWidthPct,
    showKaishuSubtitle,
    showCommentary,
    commentaryText,
    commentaryScalePct,
    stampEnabled,
    sealSlots,
    stampPosition,
    stampSize,
    stampScalePct,
    sealItemPositions,
    sealItemScales,
    colophonText,
  ]);

  const editingNote = useMemo(
    () => (editingNoteId ? savedNotes.find((n) => n.id === editingNoteId) || null : null),
    [editingNoteId, savedNotes]
  );

  // 소전 작품·필기장 저장 (수정 덮어쓰기 또는 새 작품 저장 + PC·모바일 클라우드 동시 반영)
  const handleSaveNote = async (asNew = false) => {
    if (!isAdmin) return;
    if (!text.trim()) {
      showToast("저장할 내용이 없습니다.");
      return;
    }
    if (savingNote) return;
    setSavingNote(true);
    try {
      const targetId = !asNew && editingNoteId ? editingNoteId : null;
      const autoTitle =
        noteTitle.trim() ||
        (!asNew && editingNote?.title) ||
        Array.from(text.replace(/\s+/g, " ").trim()).slice(0, 14).join("") ||
        "소전 작품";

      const { item, list, synced } = await saveKeyboardNoteToCloudAndLocal(
        {
          title: autoTitle,
          text,
          config: buildCurrentNoteConfig(),
        },
        targetId
      );
      setSavedNotes(list);
      setEditingNoteId(item.id);
      setNoteTitle(item.title);
      setNotesSyncState(synced ? "synced" : "offline");
      showToast(
        targetId
          ? synced
            ? `「${autoTitle}」 수정 저장 완료! PC·모바일에 함께 반영됩니다.`
            : `「${autoTitle}」 이 기기에 수정 저장했습니다.`
          : synced
            ? `「${autoTitle}」 저장 완료! PC·모바일에서 바로 볼 수 있어요.`
            : `「${autoTitle}」 이 기기 작품함에 저장했습니다.`
      );
    } finally {
      setSavingNote(false);
    }
  };

  // 저장된 소전 작품 불러와 수정 모드 진입 (글자 + 족자·글씨·해설·직인 설정 그대로 복원!)
  const handleLoadNoteForEdit = (note: SavedKeyboardNote) => {
    setText(note.text);
    setCursorPos(note.text.length);
    setNoteTitle(note.title);
    setEditingNoteId(isAdmin ? note.id : null);
    setHanjaOpen(false);
    setInspectedChar(null);

    const cfg = note.config;
    if (cfg) {
      if (cfg.viewMode) setViewMode(cfg.viewMode);
      if (cfg.writingDir) setWritingDir(cfg.writingDir);
      if (cfg.paperBg) setPaperBg(cfg.paperBg);
      if (cfg.frameStyle) setFrameStyle(cfg.frameStyle);
      if (cfg.inkTone) setInkTone(cfg.inkTone);
      if (typeof cfg.glyphSize === "number") setGlyphSize(cfg.glyphSize);
      if (cfg.exportSize) setExportSize(cfg.exportSize);
      if (typeof cfg.scrollWidthPct === "number") setScrollWidthPct(cfg.scrollWidthPct);
      if (typeof cfg.showKaishuSubtitle === "boolean") setShowKaishuSubtitle(cfg.showKaishuSubtitle);
      if (typeof cfg.showCommentary === "boolean") setShowCommentary(cfg.showCommentary);
      if (typeof cfg.commentaryText === "string") setCommentaryText(cfg.commentaryText);
      setCommentaryScalePct(typeof cfg.commentaryScalePct === "number" ? cfg.commentaryScalePct : 100);
      if (typeof cfg.stampEnabled === "boolean") setStampEnabled(cfg.stampEnabled);
      if (cfg.sealSlots && typeof cfg.sealSlots === "object") {
        setSealSlots({
          name: cfg.sealSlots.name || "",
          pen: cfg.sealSlots.pen || "",
          head: cfg.sealSlots.head || "",
          leisure: cfg.sealSlots.leisure || "",
          collector: cfg.sealSlots.collector || "",
          appreciation: cfg.sealSlots.appreciation || "",
        });
      }
      if (cfg.stampPosition) setStampPosition(cfg.stampPosition);
      if (cfg.stampSize) setStampSize(cfg.stampSize);
      setStampScalePct(typeof cfg.stampScalePct === "number" ? cfg.stampScalePct : 100);
      if (cfg.sealItemPositions && typeof cfg.sealItemPositions === "object") {
        setSealItemPositions({ ...cfg.sealItemPositions });
      } else if (cfg.sealPositions && typeof cfg.sealPositions === "object") {
        // 구버전 그룹 좌표 마이그레이션
        const migrated: Partial<Record<SealItemKey, SealPosCoord>> = {};
        if (cfg.sealPositions.head) migrated.head = cfg.sealPositions.head;
        if (cfg.sealPositions.leisure) migrated.leisure = cfg.sealPositions.leisure;
        if (cfg.sealPositions.main) migrated.name = cfg.sealPositions.main;
        if (cfg.sealPositions.opp) migrated.collector = cfg.sealPositions.opp;
        setSealItemPositions(migrated);
      } else {
        setSealItemPositions({});
      }
      if (cfg.sealItemScales && typeof cfg.sealItemScales === "object") {
        setSealItemScales({ ...cfg.sealItemScales });
      } else if (cfg.sealGroupScales && typeof cfg.sealGroupScales === "object") {
        const migratedS: Partial<Record<SealItemKey, number>> = {};
        if (cfg.sealGroupScales.head) migratedS.head = cfg.sealGroupScales.head;
        if (cfg.sealGroupScales.leisure) migratedS.leisure = cfg.sealGroupScales.leisure;
        if (cfg.sealGroupScales.main) {
          migratedS.name = cfg.sealGroupScales.main;
          migratedS.pen = cfg.sealGroupScales.main;
        }
        if (cfg.sealGroupScales.opp) {
          migratedS.collector = cfg.sealGroupScales.opp;
          migratedS.appreciation = cfg.sealGroupScales.opp;
        }
        setSealItemScales(migratedS);
      } else {
        setSealItemScales({});
      }
      if (typeof cfg.colophonText === "string") setColophonText(cfg.colophonText);
    } else {
      setCommentaryScalePct(100);
      setStampScalePct(100);
      setSealItemPositions({});
      setSealItemScales({});
    }

    if (isMobileView) {
      setMobileTab("input");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(
      isAdmin
        ? cfg
          ? `✏️ 「${note.title}」 작품과 꾸밈 설정을 모두 불러왔습니다! 수정 후 덮어쓰기 하세요.`
          : `✏️ 「${note.title}」 글을 불러왔습니다! 수정 후 덮어쓰기 하세요.`
        : `「${note.title}」 작품을 불러왔습니다.`
    );
  };

  const handleDeleteNote = async (id: string) => {
    if (!isAdmin) return;
    const { list, synced } = await deleteKeyboardNoteFromCloudAndLocal(id);
    setSavedNotes(list);
    if (editingNoteId === id) {
      setEditingNoteId(null);
      setNoteTitle("");
    }
    setNotesSyncState(synced ? "synced" : "offline");
    showToast(synced ? "작품을 삭제했습니다. (PC·모바일 동시 반영)" : "이 기기에서 작품을 삭제했습니다.");
  };

  const handleManualSyncAll = async () => {
    if (!isAdmin) return;
    setNotesSyncState("syncing");
    const [noteRes, stampRes] = await Promise.all([
      syncKeyboardNotesWithCloud(),
      syncStampVaultWithCloud(),
    ]);
    setSavedNotes(noteRes.notes);
    setSyncCode(noteRes.code);
    setSyncCodeInput(noteRes.code);
    if (stampRes.synced) {
      setStampVault(stampRes.stamps);
    }
    setNotesSyncState(noteRes.synced ? "synced" : "offline");
    showToast(
      noteRes.synced
        ? `☁️ 동기화 완료! (작품 ${noteRes.notes.length}개 · 직인 ${stampRes.stamps.length}개)`
        : "서버 연결이 불안정해 이 기기 목록을 표시합니다."
    );
  };

  const handleApplySyncCode = async () => {
    if (!isAdmin) return;
    const nextCode = setNotesSyncCode(syncCodeInput);
    setSyncCode(nextCode);
    setSyncCodeInput(nextCode);
    setNotesSyncState("syncing");
    const [noteRes, stampRes] = await Promise.all([
      syncKeyboardNotesWithCloud(nextCode),
      syncStampVaultWithCloud(nextCode),
    ]);
    setSavedNotes(noteRes.notes);
    if (stampRes.synced) setStampVault(stampRes.stamps);
    setNotesSyncState(noteRes.synced ? "synced" : "offline");
    setSyncDrawerOpen(false);
    showToast(
      noteRes.synced
        ? `🔑 공유 코드 「${nextCode}」 연결 완료! (작품 ${noteRes.notes.length}개 · 직인 ${stampRes.stamps.length}개)`
        : `공유 코드를 「${nextCode}」로 저장했습니다.`
    );
  };

  // 후보 바 표시 여부
  const shouldShowCandidateBar =
    (hanjaOpen || autoSuggest) && lookupResult.items.length > 0;

  const visibleCandidates = showAllCandidates
    ? lookupResult.items
    : lookupResult.items.slice(0, 14);

  const inspectedInfo = inspectedChar && dict ? dict.c[inspectedChar] : null;

  if (loading) {
    return (
      <div className="rounded-3xl bg-white/80 border border-primary/10 p-10 text-center shadow-sm">
        <div className="inline-block w-8 h-8 rounded-full border-3 border-[#b83a2d]/25 border-t-[#b83a2d] animate-spin mb-3" />
        <p className="text-sm font-bold text-foreground/70">
          소전체 6,000여 자 · 한자 훈음 사전을 불러오는 중입니다…
        </p>
      </div>
    );
  }

  if (loadError || !dict) {
    return (
      <div className="rounded-3xl bg-red-50 border border-red-200 p-8 text-center">
        <p className="text-sm font-bold text-red-700 mb-2">
          사전을 불러오지 못했습니다.
        </p>
        <p className="text-xs text-red-600/80">{loadError}</p>
      </div>
    );
  }

  const paperClass =
    paperBg === "hanji"
      ? "bg-[#faf6ee] border-[#b83a2d]/20"
      : paperBg === "white"
        ? "bg-white border-foreground/15"
        : "border-dashed border-foreground/25 bg-[repeating-conic-gradient(#f3f4f6_0%_25%,transparent_0%_50%)_50%/16px_16px]";

  return (
    <div
      className="space-y-3 sm:space-y-5"
      onPointerDown={(e) => {
        // 스크롤·읽기만 할 때는 10MB 서체를 받지 않고,
        // 실제로 버튼을 누르거나 글을 입력할 때만 미리 받아 둡니다.
        const target = e.target as HTMLElement | null;
        if (target?.closest("button, textarea, input, select, [role='button'], a")) ensureSealFont();
      }}
    >
      {/* 토스트 알림 */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-[120] px-4 py-2.5 rounded-full bg-foreground text-background text-xs sm:text-sm font-bold shadow-xl max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. 실시간 소전체 족자 미리보기 (모바일 상단 고정 한 화면 편집!)             */}
      {/* ================================================================= */}
      <section className="rounded-[24px] sm:rounded-3xl bg-white/90 border border-primary/10 shadow-sm">
        {/* PC 상단 컨트롤 바 */}
        <div className="hidden md:flex px-5 py-2.5 rounded-t-[28px] bg-primary/[0.03] border-b border-primary/10 flex-wrap items-center justify-between gap-2">
          {/* 1줄: 보기 모드 + 가로/세로 + 글자 크기 */}
          <div className="flex items-center justify-between gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 sm:gap-1.5">
              {(
                [
                  { id: "seal", label: "篆 소전" },
                  { id: "both", label: "병기" },
                  { id: "kaishu", label: "漢 해서" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 sm:px-3 min-h-[34px] inline-flex items-center justify-center text-center rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    viewMode === m.id
                      ? "bg-[#b83a2d] text-white shadow-sm"
                      : "bg-white text-foreground/75 border border-primary/15 hover:border-[#b83a2d]/40"
                  }`}
                >
                  {m.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() =>
                  setWritingDir((d) => (d === "horizontal" ? "vertical" : "horizontal"))
                }
                className="px-2.5 min-h-[34px] inline-flex items-center justify-center text-center rounded-full text-xs font-bold whitespace-nowrap bg-white text-foreground/80 border border-primary/15 hover:border-primary/40 cursor-pointer"
                title="가로쓰기 / 세로쓰기 전환"
              >
                {writingDir === "horizontal" ? "↔ 가로" : "↕ 세로"}
              </button>
            </div>

            {/* 글자 크기 */}
            <div className="flex items-center rounded-full border border-foreground/15 bg-white overflow-hidden">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.px}
                  type="button"
                  onClick={() => setGlyphSize(opt.px)}
                  className={`px-2 sm:px-2.5 min-h-[32px] inline-flex items-center justify-center text-center text-xs font-bold whitespace-nowrap cursor-pointer ${
                    glyphSize === opt.px
                      ? "bg-primary text-white"
                      : "text-foreground/65 hover:bg-primary/5"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2줄: 배경 + 먹/인주 + 족자·직인 */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 flex-wrap">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "hanji", label: "한지" },
                  { id: "white", label: "백지" },
                  { id: "transparent", label: "투명" },
                ] as const
              ).map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setPaperBg(bg.id)}
                  className={`px-2.5 min-h-[32px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                    paperBg === bg.id
                      ? "bg-foreground text-white"
                      : "bg-white text-foreground/70 border border-foreground/15"
                  }`}
                >
                  {bg.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* 족자 가로 폭 빠른 조절 (좁 · 보 · 넓) */}
              <div
                className="flex items-center rounded-lg border border-foreground/15 bg-white overflow-hidden"
                title="족자 가로 폭 조절 (세밀 조절은 족자·직인 패널)"
              >
                <span className="px-1.5 text-xs font-bold text-foreground/50 select-none">폭</span>
                {(
                  [
                    { label: "좁", val: 65 },
                    { label: "보", val: 100 },
                    { label: "넓", val: 130 },
                  ] as const
                ).map((w) => {
                  const isAct =
                    (w.val === 65 && scrollWidthPct <= 80) ||
                    (w.val === 100 && scrollWidthPct > 80 && scrollWidthPct < 115) ||
                    (w.val === 130 && scrollWidthPct >= 115);
                  return (
                    <button
                      key={w.label}
                      type="button"
                      onClick={() => setScrollWidthPct(w.val)}
                      className={`px-2 min-h-[30px] inline-flex items-center justify-center text-center text-xs font-bold cursor-pointer ${
                        isAct
                          ? "bg-foreground text-white"
                          : "text-foreground/65 hover:bg-primary/5"
                      }`}
                    >
                      {w.label}
                    </button>
                  );
                })}
              </div>

              {/* 먹색 / 인주빛 */}
              <button
                type="button"
                onClick={() => setInkTone((t) => (t === "ink" ? "seal-red" : "ink"))}
                className={`px-2.5 min-h-[32px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  inkTone === "seal-red"
                    ? "bg-[#b83a2d]/10 text-[#9c2f24] border-[#b83a2d]/30"
                    : "bg-stone-900/5 text-stone-800 border-stone-300"
                }`}
              >
                {inkTone === "seal-red" ? "🔴 인주" : "⚫ 먹"}
              </button>

              {/* 족자 아래 해서체 원문 추가 토글 */}
              <button
                type="button"
                onClick={() => setShowKaishuSubtitle((v) => !v)}
                className={`px-2.5 min-h-[32px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  showKaishuSubtitle
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-foreground/70 border-foreground/15 hover:bg-primary/5"
                }`}
                title="족자 본문 아래에 해서체 원문을 함께 표시합니다"
              >
                {showKaishuSubtitle ? "✓ 해서체" : "+ 해서체"}
              </button>

              {/* 족자 아래 해설(풀이) 추가 토글 */}
              <button
                type="button"
                onClick={() => setShowCommentary((v) => !v)}
                className={`px-2.5 min-h-[32px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  showCommentary
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-foreground/70 border-foreground/15 hover:bg-primary/5"
                }`}
                title="족자 본문 아래에 해설(풀이) 문구를 함께 표시합니다"
              >
                {showCommentary ? "✓ 해설" : "+ 해설"}
              </button>

              {/* 낙관·직인 꾸미기 패널 열기 */}
              <button
                type="button"
                onClick={() => setStampPanelOpen((v) => !v)}
                className={`px-2.5 min-h-[32px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer border ${
                  stampPanelOpen || stampEnabled
                    ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                    : "bg-white text-foreground/70 border-foreground/15"
                }`}
                title="족자 표구 · 낙관 서명 · 여러 개 직인(쌍인·두인) · 위치/크기 설정"
              >
                🏮 족자·직인 {stampPanelOpen ? "▲" : "▾"}
              </button>
            </div>
          </div>
        </div>

        {/* 실제 소전체 출력 족자 미리보기 — 모바일에서는 화면 상단에 고정(sticky)되어 아래 조절·입력과 한 화면에서 확인! */}
        <div className="sticky top-14 sm:top-20 z-30 md:static bg-white/98 md:bg-transparent backdrop-blur-md md:backdrop-blur-none rounded-t-[24px] md:rounded-none border-b border-primary/15 md:border-b-0 shadow-sm md:shadow-none">
          {/* 모바일 전용 상단 1줄 빠른 액션 바 (좁은 360px 화면에서도 5개 버튼이 한 줄에 균형 있게 조합!) */}
          <div
            className={`md:hidden px-2 pt-2 pb-1.5 grid ${
              isAdmin ? "grid-cols-5" : "grid-cols-4"
            } gap-1 border-b border-primary/10 bg-[#faf6ee]/90 rounded-t-[24px]`}
          >
            <button
              type="button"
              onClick={() => setMobilePreviewExpanded((v) => !v)}
              className="px-1 min-h-[40px] inline-flex items-center justify-center text-center rounded-full bg-white border border-primary/15 text-[11px] font-bold text-foreground/75 cursor-pointer whitespace-nowrap"
              title="미리보기 창 높이 넓히기/줄이기"
            >
              {mobilePreviewExpanded ? "⤡ 작게" : "⤢ 크게"}
            </button>
            <button
              type="button"
              onClick={() =>
                setWritingDir((d) => (d === "horizontal" ? "vertical" : "horizontal"))
              }
              className="px-1 min-h-[40px] inline-flex items-center justify-center text-center rounded-full bg-white border border-primary/15 text-[11px] font-bold text-foreground/80 cursor-pointer whitespace-nowrap"
            >
              {writingDir === "horizontal" ? "↔ 가로" : "↕ 세로"}
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={handleShareImage}
              className="px-1 min-h-[40px] inline-flex items-center justify-center text-center rounded-full bg-[#FEE500] text-[#191919] border border-[#E5CE00]/60 text-[11px] font-black cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              {exporting ? "…" : "💬 카톡"}
            </button>
            {isAdmin && (
              <button
                type="button"
                disabled={savingNote}
                onClick={() => handleSaveNote(false)}
                className={`px-1 min-h-[40px] inline-flex items-center justify-center text-center rounded-full text-[11px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  editingNote
                    ? "bg-[#b83a2d] text-white"
                    : "bg-primary/10 text-primary border border-primary/20"
                }`}
              >
                {savingNote ? "…" : editingNote ? "💾 수정" : "📒 저장"}
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownloadImage}
              className="px-1 min-h-[40px] inline-flex items-center justify-center text-center rounded-full bg-foreground text-white text-[11px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              PNG
            </button>
          </div>

          {/* 모바일 수정 중 안내 줄 */}
          {isAdmin && editingNote && (
            <div className="md:hidden px-3 py-1 bg-[#b83a2d]/10 border-b border-[#b83a2d]/15 flex items-center justify-between gap-2 text-xs">
              <span className="font-black text-[#9c2f24] truncate">
                ✏️ 「{editingNote.title}」 수정 중
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={() => handleSaveNote(true)}
                  className="px-2.5 min-h-[36px] inline-flex items-center justify-center text-center rounded-full bg-white border border-[#b83a2d]/25 text-[#9c2f24] font-bold cursor-pointer whitespace-nowrap"
                >
                  + 새로
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(null);
                    setNoteTitle("");
                  }}
                  className="px-2.5 min-h-[36px] inline-flex items-center justify-center text-center rounded-full bg-white/80 text-foreground/65 font-bold cursor-pointer whitespace-nowrap"
                >
                  취소
                </button>
              </div>
            </div>
          )}

          <div
            className={`px-2.5 py-2 md:px-5 md:pt-5 md:pb-3 md:max-h-none md:overflow-visible transition-all ${
              draggingSealKey ? "overflow-hidden touch-none" : "overflow-y-auto"
            } ${mobilePreviewExpanded ? "max-h-[340px]" : "max-h-[195px]"}`}
          >
            {(() => {
              // PC·모바일·카톡 저장 이미지가 100% 똑같은 기본 낙관 위치 사용!
              const effPos: Exclude<StampPosition, "auto"> =
                stampPosition === "auto"
                  ? writingDir === "horizontal"
                    ? "br"
                    : "bl"
                  : stampPosition;
              const stPreviewBase = isMobileView
                ? stampSize === "lg"
                  ? 36
                  : stampSize === "sm"
                    ? 24
                    : stampSize === "xs"
                      ? 19
                      : 29
                : stampSize === "lg"
                  ? 48
                  : stampSize === "sm"
                    ? 30
                    : stampSize === "xs"
                      ? 23
                      : 37;
              const stPreviewPx = Math.max(12, Math.round(stPreviewBase * (stampScalePct / 100)));
              const headPx = Math.max(12, Math.round(stPreviewPx * 0.82 * (sealItemScales.head ?? 1)));
              const leisurePx = Math.max(12, Math.round(stPreviewPx * 0.84 * (sealItemScales.leisure ?? 1)));
              const namePx = Math.max(12, Math.round(stPreviewPx * (sealItemScales.name ?? 1)));
              const penPx = Math.max(12, Math.round(stPreviewPx * 0.94 * (sealItemScales.pen ?? 1)));
              const appreciationPx = Math.max(12, Math.round(stPreviewPx * 0.82 * (sealItemScales.appreciation ?? 1)));
              const collectorPx = Math.max(12, Math.round(stPreviewPx * 0.82 * (sealItemScales.collector ?? 1)));
              const defaultPx = Math.max(12, Math.round(stPreviewPx * (sealItemScales.default ?? 1)));

              const isScrollFrame = paperBg === "hanji" && frameStyle === "scroll";
              const isPlaqueFrame = paperBg === "hanji" && frameStyle === "plaque";

              const renderPreviewSeal = (st: SavedSealStamp | null, px: number) =>
                st?.dataUrl ? (
                  <img
                    src={st.dataUrl}
                    alt={st.label}
                    draggable={false}
                    style={{
                      height: `${px}px`,
                      width: st.aspect && st.aspect > 0 ? `${Math.max(10, Math.round(px * st.aspect))}px` : "auto",
                      maxWidth: "none",
                    }}
                    className="block shrink-0 object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)] pointer-events-none select-none"
                  />
                ) : (
                  <div
                    style={{ width: `${px}px`, height: `${px}px` }}
                    className="rounded-[4px] bg-[#B8291E] text-[#f8f3e6] grid grid-cols-2 grid-rows-2 place-items-center text-xs font-serif font-bold leading-none p-0.5 shadow-xs pointer-events-none select-none shrink-0"
                  >
                    <span>之</span>
                    <span>參</span>
                    <span>印</span>
                    <span>農</span>
                  </div>
                );

              const sealDragClass = (key: SealItemKey) =>
                `touch-none select-none cursor-grab active:cursor-grabbing rounded-lg p-1 md:p-0.5 transition-shadow ${
                  draggingSealKey === key
                    ? "ring-2 ring-[#b83a2d] bg-[#b83a2d]/10 shadow-md z-30"
                    : selectedSealKey === key
                      ? "ring-2 ring-dashed ring-[#b83a2d]/85 bg-[#b83a2d]/5 z-25"
                      : "hover:ring-1 hover:ring-dashed hover:ring-[#b83a2d]/60 z-20"
                }`;

              const renderSealTag = (key: SealItemKey) =>
                selectedSealKey === key || draggingSealKey === key ? (
                  <span className="pointer-events-none select-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded bg-[#b83a2d] text-white text-xs font-black whitespace-nowrap shadow-xs">
                    {SEAL_ITEM_LABELS[key]}
                  </span>
                ) : null;

              const coordStyle = (coord?: SealPosCoord): React.CSSProperties | undefined =>
                coord
                  ? {
                      left: `${(coord.x * 100).toFixed(2)}%`,
                      top: `${(coord.y * 100).toFixed(2)}%`,
                      right: "auto",
                      bottom: "auto",
                      transform: "translate(-50%, -50%)",
                    }
                  : undefined;

              const previewBoxMaxW =
                writingDir === "vertical"
                  ? `${Math.round(340 * (scrollWidthPct / 100))}px`
                  : scrollWidthPct < 100
                    ? `${Math.round(680 * (scrollWidthPct / 100))}px`
                    : "100%";

              const previewKaishuPx = Math.max(
                9,
                Math.round((isMobileView ? 14 : 16) * (commentaryScalePct / 100))
              );
              const previewCommentPx = Math.max(
                8,
                Math.round((isMobileView ? 12 : 14) * (commentaryScalePct / 100))
              );

              const hasAnyCustomSeal = Boolean(
                resolvedSeals.name ||
                  resolvedSeals.pen ||
                  resolvedSeals.head ||
                  resolvedSeals.leisure ||
                  resolvedSeals.collector ||
                  resolvedSeals.appreciation
              );
              const baseEdgeX = isMobileView ? 14 : 24;
              const baseTopY = isScrollFrame ? (isMobileView ? 20 : 24) : isMobileView ? 12 : 16;
              const baseBotY = isScrollFrame ? (isMobileView ? 20 : 24) : isMobileView ? 12 : 16;
              // 기본 직인·성명인·아호인 등이 오른쪽 아래에 놓일 때 글자가 겹치지 않도록 확보할 여백
              const hasCornerSeal =
                stampEnabled &&
                !isMobileView &&
                text.trim().length > 0 &&
                effPos !== "below" &&
                Object.keys(sealItemPositions).length === 0;
              const previewSealPad = hasCornerSeal
                ? Math.max(defaultPx, namePx, penPx, appreciationPx, collectorPx, headPx, leisurePx) + 16
                : 0;

              // 모바일 미리보기에서는 낙관(직인)이 본문 글자 위에 엎히지 않도록
              // 기본 위치일 때 글자 아래 줄에 나란히 보여 줍니다. (끌어 옮긴 도장은 그 자리에)
              const previewEffPos: Exclude<StampPosition, "auto"> =
                isMobileView && stampEnabled && Object.keys(sealItemPositions).length === 0
                  ? "below"
                  : effPos;

              return (
                <div
                  ref={previewBoxRef}
                  onClick={() => {
                    if (Date.now() - lastDragEndedAtRef.current < 260) return;
                    setSelectedSealKey(null);
                  }}
                  style={{ maxWidth: previewBoxMaxW }}
                  className={`relative mx-auto min-h-[96px] sm:min-h-[180px] rounded-2xl overflow-hidden transition-all ${
                    isPlaqueFrame
                      ? "bg-[#f8f3e6] border-[8px] border-[#4a3322] ring-2 ring-inset ring-[#c5a673]"
                      : `border ${paperClass}`
                  }`}
                >
                {/* 전통 족자 상단 축봉 & 배접 띠 */}
                {isScrollFrame && (
                  <>
                    <div className="relative h-3 bg-[#e3d6be] border-t-[4px] border-[#5c402c]">
                      <span className="absolute left-0 -top-[4px] w-3 h-[4px] bg-[#c9a86a]" />
                      <span className="absolute right-0 -top-[4px] w-3 h-[4px] bg-[#c9a86a]" />
                    </div>
                    <div className="pointer-events-none absolute inset-x-2.5 top-4 bottom-4 rounded-md border border-[#b83a2d]/22" />
                  </>
                )}

                <div
                  className={`px-3 sm:px-10 py-3 sm:py-9 overflow-x-auto flex flex-col items-center justify-center ${
                    previewEffPos === "below" && (stampEnabled || colophonText.trim()) ? "pb-2 sm:pb-3" : ""
                  }`}
                  style={
                    // 모바일 미리보기에서 직인(낙관)이 본문 글자 위에 엎혀 보이지 않도록,
                    // 직인이 놓이는 아래쪽에 글자 자리를 비워 둡니다. (직접 끌어 옮긴 경우는 제외)
                    previewSealPad > 0
                      ? previewEffPos === "tr"
                        ? { paddingTop: `${previewSealPad}px` }
                        : { paddingBottom: `${previewSealPad}px` }
                      : undefined
                  }
                >
                  {text.trim().length === 0 ? (
                    <div className="h-[72px] sm:h-[110px] flex flex-col items-center justify-center text-center text-foreground/45 text-xs sm:text-sm px-2">
                      <p className="font-bold mb-1">아래 입력창에 한글을 적고 「漢 한자」 키를 눌러 보세요</p>
                      <p className="text-xs sm:text-xs">
                        해서체 한자를 고르면 이곳 족자에 소전체 글자가 바로 찍힙니다.
                      </p>
                    </div>
                  ) : (
                    <div
                      className={
                        writingDir === "vertical"
                          ? "flex flex-row-reverse justify-center gap-2 sm:gap-4 items-start min-h-[110px] sm:min-h-[190px] py-1 sm:py-2"
                          : "flex flex-col items-center gap-2 sm:gap-3 w-full"
                      }
                    >
                      {text.split("\n").map((line, lineIdx) => (
                        <div
                          key={lineIdx}
                          className={
                            writingDir === "vertical"
                              ? "flex flex-col items-center gap-1"
                              : `flex flex-wrap justify-center gap-x-0.5 sm:gap-x-1 gap-y-1.5 sm:gap-y-2 min-h-[1.6em] ${
                                  viewMode === "both" ? "items-start" : "items-center"
                                }`
                          }
                        >
                          {Array.from(line).map((ch, ci) => {
                            if (ch === " ") {
                              return (
                                <span
                                  key={ci}
                                  style={{
                                    width: `${Math.round(displayGlyphSize * 0.34)}px`,
                                    height: `${Math.round(displayGlyphSize * 0.34)}px`,
                                  }}
                                  className="inline-block shrink-0"
                                />
                              );
                            }

                            const info = dict.c[ch];
                            const sw = info ? info[1] : null;
                            const code = info ? info[2] : null;
                            const isSealable = isHanjaChar(ch) && !!(sw || code);

                            if (isHanjaChar(ch)) {
                              const isSelected = inspectedChar === ch;
                              return (
                                <button
                                  key={ci}
                                  type="button"
                                  onClick={() =>
                                    setInspectedChar((prev) => (prev === ch ? null : ch))
                                  }
                                  title={`${ch}${info?.[0] ? ` (${info[0]})` : ""} — 눌러서 자세히 보기`}
                                  className={`inline-flex min-h-[44px] md:min-h-0 inline-flex items-center flex-col items-center justify-center rounded-lg px-0 py-0.5 transition-all cursor-pointer ${
                                    isSelected
                                      ? "ring-2 ring-[#b83a2d] bg-[#b83a2d]/10"
                                      : "hover:bg-[#b83a2d]/10"
                                  }`}
                                >
                                  {viewMode === "kaishu" || !isSealable ? (
                                    <span
                                      className="inline-flex items-center justify-center font-serif font-bold leading-none"
                                      style={{
                                        width: `${Math.round(displayGlyphSize * 0.84)}px`,
                                        height: `${displayGlyphSize}px`,
                                        fontSize: `${Math.round(displayGlyphSize * 0.78)}px`,
                                        color: inkTone === "seal-red" ? "#9c2f24" : "#1c1917",
                                        fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                                      }}
                                    >
                                      {ch}
                                    </span>
                                  ) : (
                                    <InlineSealGlyph
                                      ch={ch}
                                      sw={sw}
                                      code={code}
                                      size={displayGlyphSize}
                                      tone={inkTone}
                                      useVectorFont={sealFontReady}
                                    />
                                  )}
                                  {viewMode === "both" && (
                                    <span className="mt-0.5 text-xs sm:text-xs font-serif font-bold text-foreground/70 leading-tight">
                                      {ch}
                                    </span>
                                  )}
                                </button>
                              );
                            }

                            return (
                              <span
                                key={ci}
                                className="inline-flex items-center justify-center font-serif font-bold leading-none select-text py-0.5"
                                style={{
                                  minWidth: `${Math.round(displayGlyphSize * 0.66)}px`,
                                  height: `${displayGlyphSize}px`,
                                  fontSize: `${Math.round(displayGlyphSize * 0.6)}px`,
                                  color: inkTone === "seal-red" ? "#9c2f24" : "#1c1917",
                                  fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                                }}
                              >
                                {ch}
                              </span>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 족자 본문 아래 해서체 원문 · 해설 미리보기 (해설 글자 크기 슬라이더 즉시 반영!) */}
                  {text.trim().length > 0 &&
                    (showKaishuSubtitle || (showCommentary && commentaryText.trim().length > 0)) && (
                      <div className="mt-3 pt-2.5 border-t border-[#b83a2d]/20 w-full max-w-[82%] text-center space-y-1">
                        {showKaishuSubtitle && (
                          <div
                            className="font-serif font-bold tracking-[0.22em] break-keep"
                            style={{
                              fontSize: `${previewKaishuPx}px`,
                              color: inkTone === "seal-red" ? "rgba(156, 47, 36, 0.86)" : "rgba(28, 25, 23, 0.82)",
                              fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                            }}
                          >
                            {text
                              .split("\n")
                              .map((l) => l.trim())
                              .filter(Boolean)
                              .join("  /  ")}
                          </div>
                        )}
                        {showCommentary && commentaryText.trim().length > 0 && (
                          <p
                            className="font-serif text-foreground/72 leading-relaxed whitespace-pre-wrap break-keep"
                            style={{
                              fontSize: `${previewCommentPx}px`,
                              fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                            }}
                          >
                            {commentaryText.trim()}
                          </p>
                        )}
                      </div>
                    )}

                  {/* 낙관 위치: 글자 바로 아래 (below — 아직 끌지 않은 도장만 아래에 나란히 표시, 각 도장 개별 드래그 가능!) */}
                  {previewEffPos === "below" && (stampEnabled || colophonText.trim()) && text.trim().length > 0 && (
                    <div className="mt-3 pt-1 pb-1 w-full flex flex-wrap items-center justify-end gap-2 pr-1">
                      {colophonText.trim() && (
                        <span className="text-xs sm:text-sm font-serif font-semibold text-foreground/75 tracking-widest select-none">
                          {colophonText.trim()}
                        </span>
                      )}
                      {stampEnabled && resolvedSeals.name && !sealItemPositions.name && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("name", e)}
                          title="성명인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("name")}`}
                        >
                          {renderSealTag("name")}
                          {renderPreviewSeal(resolvedSeals.name, namePx)}
                        </div>
                      )}
                      {stampEnabled && resolvedSeals.pen && !sealItemPositions.pen && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("pen", e)}
                          title="아호인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("pen")}`}
                        >
                          {renderSealTag("pen")}
                          {renderPreviewSeal(resolvedSeals.pen, penPx)}
                        </div>
                      )}
                      {stampEnabled && !hasAnyCustomSeal && !sealItemPositions.default && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("default", e)}
                          title="기본 직인 — 끌어서 이동, 눌러서 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("default")}`}
                        >
                          {renderSealTag("default")}
                          {renderPreviewSeal(null, defaultPx)}
                        </div>
                      )}
                      {stampEnabled && resolvedSeals.head && !sealItemPositions.head && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("head", e)}
                          title="머리인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("head")}`}
                        >
                          {renderSealTag("head")}
                          {renderPreviewSeal(resolvedSeals.head, headPx)}
                        </div>
                      )}
                      {stampEnabled && resolvedSeals.leisure && !sealItemPositions.leisure && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("leisure", e)}
                          title="한가인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("leisure")}`}
                        >
                          {renderSealTag("leisure")}
                          {renderPreviewSeal(resolvedSeals.leisure, leisurePx)}
                        </div>
                      )}
                      {stampEnabled && resolvedSeals.appreciation && !sealItemPositions.appreciation && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("appreciation", e)}
                          title="감상인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("appreciation")}`}
                        >
                          {renderSealTag("appreciation")}
                          {renderPreviewSeal(resolvedSeals.appreciation, appreciationPx)}
                        </div>
                      )}
                      {stampEnabled && resolvedSeals.collector && !sealItemPositions.collector && (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={(e) => e.stopPropagation()}
                          onDragStart={(e) => e.preventDefault()}
                          onPointerDown={(e) => handleSealPointerDown("collector", e)}
                          title="수장인 — 끌어서 개별 이동, 눌러서 개별 크기 조절"
                          className={`relative opacity-92 hover:opacity-100 ${sealDragClass("collector")}`}
                        >
                          {renderSealTag("collector")}
                          {renderPreviewSeal(resolvedSeals.collector, collectorPx)}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 낙관 서명 텍스트 (below가 아닌 경우 — 고정 슬롯 위, 다른 도장 이동과 무관) */}
                {previewEffPos !== "below" && colophonText.trim() && text.trim().length > 0 && (
                  <div
                    style={{
                      [previewEffPos === "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                      ...(previewEffPos === "tr"
                        ? { top: `${baseTopY}px` }
                        : {
                            bottom: `${
                              baseBotY +
                              (stampEnabled && resolvedSeals.pen ? stPreviewPx + 10 : 0) +
                              (stampEnabled && resolvedSeals.name ? stPreviewPx + 10 : 0) +
                              (stampEnabled && !hasAnyCustomSeal ? stPreviewPx + 10 : 0)
                            }px`,
                          }),
                    }}
                    className="absolute z-10 pointer-events-none select-none"
                  >
                    <span
                      className="text-xs sm:text-xs font-serif font-semibold text-foreground/75 leading-tight tracking-widest"
                      style={{ writingMode: "vertical-rl" }}
                    >
                      {colophonText.trim()}
                    </span>
                  </div>
                )}

                {/* 1) 두인 (頭印) — 완전 독립 드래그 & 개별 크기! */}
                {stampEnabled && resolvedSeals.head && text.trim().length > 0 && (previewEffPos !== "below" || Boolean(sealItemPositions.head)) && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleSealPointerDown("head", e)}
                    style={
                      sealItemPositions.head
                        ? coordStyle(sealItemPositions.head)
                        : {
                            [writingDir === "vertical" ? "right" : "left"]: `${baseEdgeX}px`,
                            top: `${baseTopY}px`,
                          }
                    }
                    className={`absolute opacity-92 ${sealDragClass("head")}`}
                    title={`두인(頭印): ${resolvedSeals.head.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                  >
                    {renderSealTag("head")}
                    {renderPreviewSeal(resolvedSeals.head, headPx)}
                  </div>
                )}

                {/* 2) 유인 (遊印) — 완전 독립 드래그 & 개별 크기! */}
                {stampEnabled && resolvedSeals.leisure && text.trim().length > 0 && (previewEffPos !== "below" || Boolean(sealItemPositions.leisure)) && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleSealPointerDown("leisure", e)}
                    style={
                      sealItemPositions.leisure
                        ? coordStyle(sealItemPositions.leisure)
                        : {
                            [writingDir === "vertical" ? "left" : "right"]: `${baseEdgeX}px`,
                            top: `${baseTopY}px`,
                          }
                    }
                    className={`absolute opacity-92 ${sealDragClass("leisure")}`}
                    title={`유인(遊印): ${resolvedSeals.leisure.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                  >
                    {renderSealTag("leisure")}
                    {renderPreviewSeal(resolvedSeals.leisure, leisurePx)}
                  </div>
                )}

                {/* 3) 성명인 (姓名印) — 아호인 이동·크기와 100% 무관한 고정 기본 자리! */}
                {stampEnabled &&
                  resolvedSeals.name &&
                  text.trim().length > 0 &&
                  (previewEffPos !== "below" || Boolean(sealItemPositions.name)) && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => e.stopPropagation()}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => handleSealPointerDown("name", e)}
                      style={
                        sealItemPositions.name
                          ? coordStyle(sealItemPositions.name)
                          : {
                              [previewEffPos === "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                              ...(previewEffPos === "tr"
                                ? { top: `${baseTopY}px` }
                                : {
                                    bottom: `${
                                      baseBotY + (resolvedSeals.pen ? stPreviewPx + 10 : 0)
                                    }px`,
                                  }),
                            }
                      }
                      className={`absolute opacity-92 hover:opacity-100 ${sealDragClass("name")}`}
                      title={`성명인: ${resolvedSeals.name.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                    >
                      {renderSealTag("name")}
                      {renderPreviewSeal(resolvedSeals.name, namePx)}
                    </div>
                  )}

                {/* 4) 아호인 (雅號印) — 성명인 이동·크기와 100% 무관한 고정 기본 자리! */}
                {stampEnabled &&
                  resolvedSeals.pen &&
                  text.trim().length > 0 &&
                  (previewEffPos !== "below" || Boolean(sealItemPositions.pen)) && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => e.stopPropagation()}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => handleSealPointerDown("pen", e)}
                      style={
                        sealItemPositions.pen
                          ? coordStyle(sealItemPositions.pen)
                          : {
                              [previewEffPos === "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                              ...(previewEffPos === "tr"
                                ? {
                                    top: `${
                                      baseTopY + (resolvedSeals.name ? stPreviewPx + 10 : 0)
                                    }px`,
                                  }
                                : { bottom: `${baseBotY}px` }),
                            }
                      }
                      className={`absolute opacity-92 hover:opacity-100 ${sealDragClass("pen")}`}
                      title={`아호인: ${resolvedSeals.pen.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                    >
                      {renderSealTag("pen")}
                      {renderPreviewSeal(resolvedSeals.pen, penPx)}
                    </div>
                  )}

                {/* 기본 직인 (저장된 도장이 하나도 없을 때) */}
                {stampEnabled &&
                  !hasAnyCustomSeal &&
                  text.trim().length > 0 &&
                  (previewEffPos !== "below" || Boolean(sealItemPositions.default)) && (
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => e.stopPropagation()}
                      onDragStart={(e) => e.preventDefault()}
                      onPointerDown={(e) => handleSealPointerDown("default", e)}
                      style={
                        sealItemPositions.default
                          ? coordStyle(sealItemPositions.default)
                          : {
                              [previewEffPos === "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                              ...(previewEffPos === "tr" ? { top: `${baseTopY}px` } : { bottom: `${baseBotY}px` }),
                            }
                      }
                      className={`absolute opacity-92 hover:opacity-100 ${sealDragClass("default")}`}
                      title="기본 직인 — 끌어서 이동, 눌러서 크기 조절"
                    >
                      {renderSealTag("default")}
                      {renderPreviewSeal(null, defaultPx)}
                    </div>
                  )}

                {/* 5) 감상인 (鑑賞印) — 수장인 이동·크기와 100% 무관한 고정 기본 자리! */}
                {stampEnabled && resolvedSeals.appreciation && text.trim().length > 0 && (previewEffPos !== "below" || Boolean(sealItemPositions.appreciation)) && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleSealPointerDown("appreciation", e)}
                    style={
                      sealItemPositions.appreciation
                        ? coordStyle(sealItemPositions.appreciation)
                        : {
                            [previewEffPos !== "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                            bottom: `${
                              baseBotY +
                              (resolvedSeals.collector ? Math.round(stPreviewPx * 0.84) + 10 : 0)
                            }px`,
                          }
                    }
                    className={`absolute opacity-92 ${sealDragClass("appreciation")}`}
                    title={`감상인: ${resolvedSeals.appreciation.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                  >
                    {renderSealTag("appreciation")}
                    {renderPreviewSeal(resolvedSeals.appreciation, appreciationPx)}
                  </div>
                )}

                {/* 6) 수장인 (收藏印) — 감상인과 완전 분리되어 각자 독립 이동 & 독립 크기! */}
                {stampEnabled && resolvedSeals.collector && text.trim().length > 0 && (previewEffPos !== "below" || Boolean(sealItemPositions.collector)) && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={(e) => e.stopPropagation()}
                    onDragStart={(e) => e.preventDefault()}
                    onPointerDown={(e) => handleSealPointerDown("collector", e)}
                    style={
                      sealItemPositions.collector
                        ? coordStyle(sealItemPositions.collector)
                        : {
                            [previewEffPos !== "bl" ? "left" : "right"]: `${baseEdgeX}px`,
                            bottom: `${baseBotY}px`,
                          }
                    }
                    className={`absolute opacity-92 ${sealDragClass("collector")}`}
                    title={`수장인: ${resolvedSeals.collector.label} — 끌어서 개별 이동, 눌러서 개별 크기 조절`}
                  >
                    {renderSealTag("collector")}
                    {renderPreviewSeal(resolvedSeals.collector, collectorPx)}
                  </div>
                )}

                {/* 전통 족자 하단 축봉 & 배접 띠 */}
                {isScrollFrame && (
                  <div className="relative h-3 bg-[#e3d6be] border-b-[4px] border-[#5c402c]">
                    <span className="absolute left-0 -bottom-[4px] w-3 h-[4px] bg-[#c9a86a]" />
                    <span className="absolute right-0 -bottom-[4px] w-3 h-[4px] bg-[#c9a86a]" />
                  </div>
                )}
              </div>
            );
          })()}
          </div>

          {/* 모바일 전용 4탭 전환 바 — 미리보기 바로 아래 붙어 있어 한 화면에서 모든 도구 전환! */}
          <div className="md:hidden px-2 py-1.5 bg-[#faf6ee]/95 border-t border-primary/10 grid grid-cols-4 gap-1.5">
            {(
              [
                { id: "input", icon: "⌨️", label: "입력" },
                { id: "style", icon: "🎨", label: "글씨·틀" },
                { id: "seal", icon: "🏮", label: "족자·직인" },
                { id: "notes", icon: "📒", label: `작품(${savedNotes.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMobileTab(t.id)}
                className={`min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center text-center gap-0.5 leading-tight transition-all cursor-pointer ${
                  mobileTab === t.id
                    ? "bg-[#b83a2d] text-white shadow-xs"
                    : "bg-white text-foreground/75 border border-primary/15"
                }`}
              >
                <span className="text-sm leading-none" aria-hidden="true">
                  {t.icon}
                </span>
                <span className="text-[11px] font-black whitespace-nowrap">
                  {t.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 미리보기 아래 조절·꾸미기 영역 */}
        <div
          className={
            mobileTab === "style" ||
            mobileTab === "seal" ||
            Boolean(inspectedChar) ||
            (Boolean(selectedSealKey) && stampEnabled && text.trim().length > 0)
              ? "p-2.5 md:px-5 md:pb-5 md:pt-0 space-y-2.5"
              : "hidden md:block md:px-5 md:pb-5 md:pt-0 space-y-2.5"
          }
        >
          {/* 도장별 개별 크기·위치 조절 바 (PC: 항상 표시 / 모바일: 「🏮 족자·직인」 탭 또는 도장을 톡 눌렀을 때 미리보기 바로 아래에 잘림 없이 표시!) */}
          {stampEnabled && text.trim().length > 0 && activeEditSealTarget && (
            <div
              className={`${
                mobileTab === "seal" || Boolean(selectedSealKey) ? "block" : "hidden md:block"
              } px-2.5 py-2 rounded-xl bg-[#faf6ee] border border-[#b83a2d]/20 space-y-2 text-xs`}
            >
              {/* 1줄: 조절할 도장 선택 탭 (두인 / 성명인 / 아호인 ... / 전체 함께) */}
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 flex-wrap">
                  <span className="font-black text-[#9c2f24] mr-0.5 whitespace-nowrap">
                    🎯 개별 조절:
                  </span>
                  {activeSealKeys.map((k) => {
                    const isSel = activeEditSealTarget === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedSealKey(k)}
                        className={`px-2.5 min-h-[38px] md:min-h-[26px] inline-flex items-center justify-center text-center py-1 md:px-2 md:py-0.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                          isSel
                            ? "bg-[#b83a2d] text-white shadow-xs"
                            : "bg-white text-foreground/75 border border-[#b83a2d]/20 hover:border-[#b83a2d]"
                        }`}
                      >
                        {SEAL_ITEM_LABELS[k]}
                      </button>
                    );
                  })}
                  {activeSealKeys.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSealKey("all")}
                      className={`px-2.5 min-h-[38px] md:min-h-[26px] inline-flex items-center justify-center text-center py-1 md:py-0.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        activeEditSealTarget === "all"
                          ? "bg-foreground text-white"
                          : "bg-foreground/5 text-foreground/60 hover:bg-foreground/10"
                      }`}
                    >
                      전체 함께
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {(Object.keys(sealItemPositions).length > 0 ||
                    Object.keys(sealItemScales).length > 0 ||
                    stampScalePct !== 100) && (
                    <button
                      type="button"
                      onClick={handleResetAllSealLayout}
                      className="px-2.5 min-h-[38px] md:min-h-[26px] inline-flex items-center justify-center text-center py-1 md:py-0.5 rounded-full bg-white border border-[#b83a2d]/25 text-[#9c2f24] text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      ↺ 전체 초기화
                    </button>
                  )}
                  {mobileTab !== "seal" && selectedSealKey && (
                    <button
                      type="button"
                      onClick={() => setSelectedSealKey(null)}
                      className="md:hidden min-h-[38px] inline-flex items-center justify-center text-center px-2.5 py-1 rounded-full bg-white border border-primary/15 text-foreground/60 text-xs font-bold cursor-pointer"
                    >
                      닫기 ✕
                    </button>
                  )}
                </div>
              </div>

              {/* 2줄: 선택한 도장 1개만의 크기 슬라이더 + ± + 화살표 미세이동 */}
              {activeEditSealTarget === "all" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground/75 whitespace-nowrap">
                    전체 일괄 크기 <strong className="text-[#9c2f24]">{stampScalePct}%</strong>
                  </span>
                  <div className="flex items-center gap-1.5 flex-1 min-w-[160px] max-w-[260px]">
                    <button
                      type="button"
                      onClick={() => {
                        setStampSize("md");
                        setStampScalePct((v) => Math.max(40, v - 10));
                      }}
                      className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded-lg md:rounded-md bg-white border border-primary/20 font-black cursor-pointer shrink-0"
                    >
                      −
                    </button>
                    <input
                      type="range"
                      min={40}
                      max={250}
                      step={5}
                      value={stampScalePct}
                      onChange={(e) => {
                        setStampSize("md");
                        setStampScalePct(parseInt(e.target.value, 10));
                      }}
                      className="w-full accent-[#b83a2d]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setStampSize("md");
                        setStampScalePct((v) => Math.min(250, v + 10));
                      }}
                      className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded-lg md:rounded-md bg-white border border-primary/20 font-black cursor-pointer shrink-0"
                    >
                      +
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-1 min-w-[180px] max-w-[300px]">
                    <span className="font-bold text-foreground/75 whitespace-nowrap">
                      {SEAL_ITEM_LABELS[activeEditSealTarget]} 크기
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const cur = Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100);
                        setSingleSealScalePct(activeEditSealTarget, cur - 10);
                      }}
                      className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded-lg md:rounded-md bg-white border border-primary/20 font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                      title="작게"
                    >
                      −
                    </button>
                    <input
                      type="range"
                      min={30}
                      max={250}
                      step={5}
                      value={Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100)}
                      onChange={(e) =>
                        setSingleSealScalePct(activeEditSealTarget, parseInt(e.target.value, 10))
                      }
                      className="w-full accent-[#b83a2d]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cur = Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100);
                        setSingleSealScalePct(activeEditSealTarget, cur + 10);
                      }}
                      className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded-lg md:rounded-md bg-white border border-primary/20 font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                      title="크게"
                    >
                      +
                    </button>
                    <span className="font-black text-[#9c2f24] w-9 text-right shrink-0">
                      {Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
                    <div className="inline-flex items-center gap-0.5 bg-white border border-primary/15 rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => handleNudgeSeal(activeEditSealTarget, -0.025, 0)}
                        className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded hover:bg-primary/10 font-bold cursor-pointer"
                        title="왼쪽으로 이동"
                      >
                        ◀
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSeal(activeEditSealTarget, 0, -0.03)}
                        className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded hover:bg-primary/10 font-bold cursor-pointer"
                        title="위로 이동"
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSeal(activeEditSealTarget, 0, 0.03)}
                        className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded hover:bg-primary/10 font-bold cursor-pointer"
                        title="아래로 이동"
                      >
                        ▼
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNudgeSeal(activeEditSealTarget, 0.025, 0)}
                        className="w-8 h-8 md:w-6 md:h-6 inline-flex items-center justify-center text-center rounded hover:bg-primary/10 font-bold cursor-pointer"
                        title="오른쪽으로 이동"
                      >
                        ▶
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetOneSeal(activeEditSealTarget)}
                      className="px-2.5 min-h-[38px] md:min-h-[26px] inline-flex items-center justify-center text-center py-1 md:px-2 md:py-0.5 rounded-full bg-white border border-primary/15 text-foreground/70 font-bold hover:text-[#9c2f24] cursor-pointer whitespace-nowrap"
                    >
                      ↺ 초기화
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* 모바일 전용 「🎨 글씨·틀」 컴팩트 조절 패널 (위 미리보기를 보면서 바로 조절!) */}
          {mobileTab === "style" && (
            <div className="md:hidden space-y-2.5">
              {/* 보기 방식 + 먹/인주 + 글자 크기 + 종이 배경 */}
              <div className="p-2.5 rounded-2xl bg-[#faf6ee]/80 border border-primary/10 space-y-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: "seal", label: "篆 소전" },
                      { id: "both", label: "병기" },
                      { id: "kaishu", label: "漢 해서" },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setViewMode(m.id)}
                      className={`min-h-[42px] px-1 inline-flex items-center justify-center text-center rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                        viewMode === m.id
                          ? "bg-[#b83a2d] text-white"
                          : "bg-white text-foreground/75 border border-primary/15"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setInkTone((t) => (t === "ink" ? "seal-red" : "ink"))}
                    className={`min-h-[42px] px-1 inline-flex items-center justify-center text-center rounded-full text-xs font-bold whitespace-nowrap cursor-pointer border ${
                      inkTone === "seal-red"
                        ? "bg-[#b83a2d]/10 text-[#9c2f24] border-[#b83a2d]/30"
                        : "bg-stone-900/5 text-stone-800 border-stone-300"
                    }`}
                  >
                    {inkTone === "seal-red" ? "🔴 인주" : "⚫ 먹"}
                  </button>
                </div>

                {/* 글자 크기 (4칸 균등) */}
                <div className="grid grid-cols-4 rounded-full border border-foreground/15 bg-white overflow-hidden">
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt.px}
                      type="button"
                      onClick={() => setGlyphSize(opt.px)}
                      className={`min-h-[40px] px-2 inline-flex items-center justify-center text-center text-xs font-bold cursor-pointer ${
                        glyphSize === opt.px
                          ? "bg-primary text-white"
                          : "text-foreground/65"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* 종이 배경 (3칸 균등) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "hanji", label: "한지" },
                      { id: "white", label: "백지" },
                      { id: "transparent", label: "투명" },
                    ] as const
                  ).map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPaperBg(bg.id)}
                      className={`min-h-[40px] px-2 inline-flex items-center justify-center text-center rounded-lg text-xs font-bold cursor-pointer ${
                        paperBg === bg.id
                          ? "bg-foreground text-white"
                          : "bg-white text-foreground/70 border border-foreground/15"
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>

                {/* 족자 가로 폭 조절 (버튼 + 슬라이더) */}
                <div className="pt-1.5 border-t border-primary/10 space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-foreground/75">↔ 족자 가로 폭 ({scrollWidthPct}%)</span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { label: "좁게", val: 65 },
                          { label: "보통", val: 100 },
                          { label: "넓게", val: 130 },
                        ] as const
                      ).map((w) => (
                        <button
                          key={w.label}
                          type="button"
                          onClick={() => setScrollWidthPct(w.val)}
                          className={`px-2 min-h-[30px] inline-flex items-center justify-center text-center rounded-md border text-xs font-bold cursor-pointer ${
                            scrollWidthPct === w.val
                              ? "bg-foreground text-white border-foreground"
                              : "bg-white text-foreground/65 border-primary/15"
                          }`}
                        >
                          {w.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={55}
                    max={145}
                    step={5}
                    value={scrollWidthPct}
                    onChange={(e) => setScrollWidthPct(parseInt(e.target.value, 10))}
                    className="w-full accent-[#b83a2d]"
                  />
                </div>
              </div>

              {/* 해서체 원문 · 해설 추가 + 해설 입력 */}
              <div className="p-2.5 rounded-2xl bg-primary/[0.04] border border-primary/15 space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowKaishuSubtitle((v) => !v)}
                    className={`px-2 min-h-[42px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold cursor-pointer border ${
                      showKaishuSubtitle
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-foreground/70 border-foreground/15"
                    }`}
                  >
                    {showKaishuSubtitle ? "✓ 해서체 추가" : "+ 해서체 추가"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCommentary((v) => !v)}
                    className={`px-2 min-h-[42px] inline-flex items-center justify-center text-center rounded-lg text-xs font-bold cursor-pointer border ${
                      showCommentary
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-foreground/70 border-foreground/15"
                    }`}
                  >
                    {showCommentary ? "✓ 해설 추가" : "+ 해설 추가"}
                  </button>
                </div>

                {/* 출력 해상도 */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-xs font-bold text-foreground/70">🖼️ 이미지 해상도</span>
                  <div className="grid grid-cols-3 rounded-full border border-primary/15 bg-white p-0.5 text-xs min-w-[144px]">
                    {(
                      [
                        { id: "compact", label: "소" },
                        { id: "medium", label: "중" },
                        { id: "large", label: "대" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExportSize(opt.id)}
                        className={`min-h-[34px] px-2 inline-flex items-center justify-center text-center rounded-full font-bold cursor-pointer ${
                          exportSize === opt.id
                            ? "bg-foreground text-white"
                            : "text-foreground/60"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {(showCommentary || showKaishuSubtitle) && (
                  <div className="space-y-1.5 pt-1 border-t border-primary/10">
                    {showCommentary && (
                      <>
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="text-xs font-black text-primary">📖 족자 아래 해설(풀이)</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handleAutoFillCommentary}
                              className="px-2.5 min-h-[34px] inline-flex items-center justify-center text-center rounded-full bg-primary text-white text-xs font-bold cursor-pointer"
                            >
                              ✨ 사전 뜻 자동 채우기
                            </button>
                            {commentaryText && (
                              <button
                                type="button"
                                onClick={() => setCommentaryText("")}
                                className="px-2.5 min-h-[34px] inline-flex items-center justify-center text-center rounded-full bg-white border border-primary/15 text-foreground/65 text-xs font-bold cursor-pointer"
                              >
                                지우기
                              </button>
                            )}
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={commentaryText}
                          onChange={(e) => setCommentaryText(e.target.value)}
                          placeholder="족자 아래에 넣을 해설이나 뜻을 적어 주세요"
                          className="w-full px-2.5 py-1.5 rounded-xl border border-primary/20 bg-white text-xs font-serif text-foreground focus:outline-none focus:border-primary"
                          style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
                        />
                      </>
                    )}
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold flex-wrap gap-1">
                        <span className="text-primary">🔡 해설·해서 크기 ({commentaryScalePct}%)</span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { label: "작게", val: 75 },
                              { label: "보통", val: 100 },
                              { label: "크게", val: 140 },
                              { label: "특대", val: 180 },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setCommentaryScalePct(opt.val)}
                              className={`px-1.5 min-h-[28px] inline-flex items-center justify-center text-center rounded-md border text-xs font-bold cursor-pointer ${
                                commentaryScalePct === opt.val
                                  ? "bg-primary text-white border-primary"
                                  : "bg-white text-foreground/65 border-primary/15"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCommentaryScalePct((v) => Math.max(50, v - 10))}
                          className="w-8 h-8 inline-flex items-center justify-center text-center rounded-lg bg-white border border-primary/20 text-xs font-black text-foreground/80 cursor-pointer shrink-0"
                        >
                          −
                        </button>
                        <input
                          type="range"
                          min={50}
                          max={220}
                          step={5}
                          value={commentaryScalePct}
                          onChange={(e) => setCommentaryScalePct(parseInt(e.target.value, 10))}
                          className="w-full accent-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setCommentaryScalePct((v) => Math.min(220, v + 10))}
                          className="w-8 h-8 inline-flex items-center justify-center text-center rounded-lg bg-white border border-primary/20 text-xs font-black text-foreground/80 cursor-pointer shrink-0"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 글자 복사 & 빠른 예시 (3칸 균등 배치로 모바일 정렬 통일!) */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyForHwp}
                    className="px-1.5 min-h-[42px] inline-flex items-center justify-center text-center rounded-full bg-emerald-600/10 text-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    📄 한글·워드
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyUnicodeSeal}
                    className="px-1.5 min-h-[42px] inline-flex items-center justify-center text-center rounded-full bg-primary/10 text-primary text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    篆 소전코드
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyStudyFormat}
                    className="px-1.5 min-h-[42px] inline-flex items-center justify-center text-center rounded-full bg-foreground/5 text-foreground/80 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    📖 훈음 병기
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {QUICK_SAMPLES.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => {
                        setText(s.text);
                        setCursorPos(s.text.length);
                        setHanjaOpen(false);
                      }}
                      className="px-1.5 min-h-[40px] inline-flex items-center justify-center text-center rounded-full bg-amber-600/10 text-amber-900 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      예시: {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PC 전용 해설·해서 입력 및 글자 크기 조절 바 (「+ 해설」 또는 「+ 해서체」를 켜면 바로 표시!) */}
          {(showCommentary || showKaishuSubtitle) && (
            <div className="hidden md:block mt-3 p-3 rounded-2xl bg-primary/[0.04] border border-primary/15 space-y-2">
              {showCommentary && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-primary">
                      📖 족자 아래 해설(풀이) 적기
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAutoFillCommentary}
                        className="px-2.5 min-h-[30px] inline-flex items-center justify-center text-center py-1 rounded-full bg-primary text-white text-xs font-bold hover:opacity-95 cursor-pointer"
                      >
                        ✨ 사전 뜻 자동 채우기
                      </button>
                      {commentaryText && (
                        <button
                          type="button"
                          onClick={() => setCommentaryText("")}
                          className="px-2.5 min-h-[30px] inline-flex items-center justify-center text-center py-1 rounded-full bg-white border border-primary/15 text-foreground/65 text-xs font-bold hover:text-red-600 cursor-pointer"
                        >
                          지우기
                        </button>
                      )}
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={commentaryText}
                    onChange={(e) => setCommentaryText(e.target.value)}
                    placeholder="족자 아래에 함께 넣을 해설이나 뜻을 적어 주세요 (예: 옛것을 익혀 새것을 알다)"
                    className="w-full px-3 py-2 rounded-xl border border-primary/20 bg-white text-xs sm:text-sm font-serif text-foreground focus:outline-none focus:border-primary resize-y"
                    style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
                  />
                </>
              )}
              <div className={`flex flex-wrap items-center justify-between gap-2 ${showCommentary ? "pt-1 border-t border-primary/10" : ""}`}>
                <div className="flex items-center gap-1.5 flex-1 min-w-[240px]">
                  <span className="text-xs font-bold text-primary whitespace-nowrap">
                    🔡 해설·해서 글자 크기 ({commentaryScalePct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => setCommentaryScalePct((v) => Math.max(50, v - 10))}
                    className="w-6 h-6 rounded-md bg-white border border-primary/20 text-xs font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                    title="글자 작게"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={50}
                    max={220}
                    step={5}
                    value={commentaryScalePct}
                    onChange={(e) => setCommentaryScalePct(parseInt(e.target.value, 10))}
                    className="flex-1 max-w-[220px] accent-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setCommentaryScalePct((v) => Math.min(220, v + 10))}
                    className="w-6 h-6 rounded-md bg-white border border-primary/20 text-xs font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                    title="글자 크게"
                  >
                    +
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {(
                    [
                      { label: "작게", val: 75 },
                      { label: "보통", val: 100 },
                      { label: "크게", val: 140 },
                      { label: "특대", val: 180 },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setCommentaryScalePct(opt.val)}
                      className={`px-2 py-0.5 rounded-md border text-xs font-bold cursor-pointer ${
                        commentaryScalePct === opt.val
                          ? "bg-primary text-white border-primary"
                          : "bg-white text-foreground/65 border-primary/15 hover:bg-primary/5"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 족자 · 낙관 · 다중 직인 꾸미기 서랍 (모바일은 「🏮 족자·직인」 탭, PC는 상단 버튼으로 펼침!) */}
          {(stampPanelOpen || mobileTab === "seal") && (
            <div
              className={`${
                mobileTab === "seal"
                  ? stampPanelOpen
                    ? "mt-1 md:mt-3"
                    : "md:hidden mt-1"
                  : "hidden md:block mt-3"
              } p-3 sm:p-4 rounded-2xl bg-[#faf6ee]/90 border border-[#b83a2d]/20 space-y-3`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-black text-[#9c2f24]">🏮 족자 표구 · 낙관 · 다중 직인 설정</span>
                  <label className="inline-flex items-center gap-1 text-xs font-bold text-foreground/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stampEnabled}
                      onChange={(e) => setStampEnabled(e.target.checked)}
                      className="accent-[#b83a2d]"
                    />
                    직인 찍기
                  </label>
                </div>
                <Link
                  href="/sojeon-stamp"
                  className="px-3 min-h-[36px] md:min-h-[28px] inline-flex items-center justify-center text-center rounded-full bg-[#b83a2d] text-white text-xs font-bold hover:bg-[#9c2f24] whitespace-nowrap"
                >
                  + 새 도장 만들기 →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* 표구 스타일 + 족자 가로 폭 미세 조절 */}
                <div className="p-2.5 rounded-xl bg-white border border-primary/10 space-y-2">
                  <div>
                    <div className="text-xs font-bold text-foreground/60 mb-1.5">표구 스타일 (한지)</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "scroll", label: "전통 족자" },
                          { id: "plaque", label: "현판 액자" },
                          { id: "plain", label: "화선지" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => {
                            setPaperBg("hanji");
                            setFrameStyle(f.id);
                          }}
                          className={`px-1.5 min-h-[42px] md:min-h-[32px] inline-flex items-center justify-center text-center rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer ${
                            paperBg === "hanji" && frameStyle === f.id
                              ? "bg-foreground text-white border-foreground"
                              : "bg-background text-foreground/70 border-primary/15"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="block pt-1 border-t border-primary/10">
                    <div className="flex items-center justify-between text-xs font-bold text-foreground/70 mb-0.5">
                      <span>↔ 족자 가로 폭</span>
                      <span className="text-[#9c2f24]">{scrollWidthPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={145}
                      step={5}
                      value={scrollWidthPct}
                      onChange={(e) => setScrollWidthPct(parseInt(e.target.value, 10))}
                      className="w-full accent-[#b83a2d]"
                    />
                  </label>
                </div>

                {/* 직인 위치 (프리셋 + 개별 자유 드래그 안내) */}
                <div className="p-2.5 rounded-xl bg-white border border-primary/10 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-foreground/60">낙관 · 직인 위치</span>
                    {(Object.keys(sealItemPositions).length > 0 ||
                      Object.keys(sealItemScales).length > 0 ||
                      stampScalePct !== 100) && (
                      <button
                        type="button"
                        onClick={handleResetAllSealLayout}
                        className="text-xs font-bold text-[#9c2f24] hover:underline cursor-pointer"
                      >
                        ↺ 기본 위치로
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: "auto", label: "자동" },
                        { id: "br", label: "우측하단" },
                        { id: "bl", label: "좌측하단" },
                        { id: "tr", label: "우측상단" },
                        { id: "below", label: "글자아래" },
                      ] as const
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => {
                          setStampPosition(pos.id);
                          setSealItemPositions((prev) => {
                            const next = { ...prev };
                            delete next.name;
                            delete next.pen;
                            delete next.default;
                            return next;
                          });
                        }}
                        className={`px-1.5 min-h-[42px] md:min-h-[32px] inline-flex items-center justify-center text-center rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer ${
                          stampPosition === pos.id && !sealItemPositions.name && !sealItemPositions.pen
                            ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                            : "bg-background text-foreground/70 border-primary/15"
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-foreground/55 leading-snug">
                    ✥ 두인·성명인·아호인을 <strong>각각 따로 끌어</strong> 원하는 자리에 놓을 수 있습니다!
                  </p>
                </div>

                {/* 직인 크기 — 선택한 도장 1개만 개별 조절 (원할 때만 '전체' 선택!) + 낙관 글씨 */}
                <div className="p-2.5 rounded-xl bg-white border border-primary/10 space-y-2">
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <span className="text-xs font-bold text-foreground/70">
                      {activeEditSealTarget && activeEditSealTarget !== "all"
                        ? `${SEAL_ITEM_LABELS[activeEditSealTarget]} 크기`
                        : "전체 직인 크기"}{" "}
                      <strong className="text-[#9c2f24]">
                        {activeEditSealTarget && activeEditSealTarget !== "all"
                          ? `${Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100)}%`
                          : `${stampScalePct}%`}
                      </strong>
                    </span>
                    <div className="flex gap-1 flex-wrap">
                      {activeSealKeys.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSelectedSealKey(k)}
                          className={`px-2 min-h-[28px] md:min-h-[24px] inline-flex items-center justify-center text-center rounded-md border text-xs font-bold cursor-pointer ${
                            activeEditSealTarget === k
                              ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                              : "bg-background text-foreground/70 border-primary/15"
                          }`}
                        >
                          {SEAL_ITEM_LABELS[k]}
                        </button>
                      ))}
                      {activeSealKeys.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSelectedSealKey("all")}
                          className={`px-2 min-h-[28px] md:min-h-[24px] inline-flex items-center justify-center text-center rounded-md border text-xs font-bold cursor-pointer ${
                            activeEditSealTarget === "all"
                              ? "bg-foreground text-white border-foreground"
                              : "bg-background text-foreground/60 border-primary/15"
                          }`}
                        >
                          전체
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeEditSealTarget && activeEditSealTarget !== "all") {
                          const cur = Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100);
                          setSingleSealScalePct(activeEditSealTarget, cur - 10);
                        } else {
                          setStampSize("md");
                          setStampScalePct((v) => Math.max(40, v - 10));
                        }
                      }}
                      className="w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center text-center rounded-lg bg-background border border-primary/20 text-xs font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                      title="작게"
                    >
                      −
                    </button>
                    <input
                      type="range"
                      min={30}
                      max={250}
                      step={5}
                      value={
                        activeEditSealTarget && activeEditSealTarget !== "all"
                          ? Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100)
                          : stampScalePct
                      }
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (activeEditSealTarget && activeEditSealTarget !== "all") {
                          setSingleSealScalePct(activeEditSealTarget, val);
                        } else {
                          setStampSize("md");
                          setStampScalePct(Math.max(40, val));
                        }
                      }}
                      className="w-full accent-[#b83a2d]"
                      title="선택한 도장의 크기를 30% ~ 250% 사이로 조절합니다"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (activeEditSealTarget && activeEditSealTarget !== "all") {
                          const cur = Math.round((sealItemScales[activeEditSealTarget] ?? 1) * 100);
                          setSingleSealScalePct(activeEditSealTarget, cur + 10);
                        } else {
                          setStampSize("md");
                          setStampScalePct((v) => Math.min(250, v + 10));
                        }
                      }}
                      className="w-8 h-8 md:w-7 md:h-7 inline-flex items-center justify-center text-center rounded-lg bg-background border border-primary/20 text-xs font-black text-foreground/80 hover:bg-primary/5 cursor-pointer shrink-0"
                      title="크게"
                    >
                      +
                    </button>
                  </div>
                  <input
                    type="text"
                    value={colophonText}
                    maxLength={16}
                    onChange={(e) => setColophonText(e.target.value)}
                    placeholder="낙관 서명 (예: 丙午年 冥想農夫)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-primary/15 bg-background text-xs font-serif focus:outline-none focus:border-[#b83a2d]"
                  />
                </div>
              </div>

              {/* 내 직인함 — 전통 6종 낙인(성명·아호·두·유·수장·감상인) 다중 배치 + 선택 삭제! (운영자 전용) */}
              {isAdmin && (stampVault.length > 0 ? (
                <div className="p-2.5 sm:p-3 rounded-xl bg-white border border-primary/10 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <span className="text-xs font-bold text-foreground/75">
                      {stampDeleteMode ? (
                        <span className="text-red-700">
                          🗑 삭제할 직인을 선택하세요 ({selectedDeleteStampIds.filter((id) => stampVault.some((s) => s.id === id)).length}/{stampVault.length}개 선택)
                        </span>
                      ) : (
                        <>내 직인함 ({stampVault.length}개) — 원하는 도장을 6종 전통 자리에 동시에 찍으세요</>
                      )}
                    </span>

                    {stampDeleteMode ? (
                      <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleToggleSelectAllDeleteStamps}
                          className="px-2.5 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/80 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          {stampVault.every((s) => selectedDeleteStampIds.includes(s.id))
                            ? "선택 해제"
                            : "전체 선택"}
                        </button>
                        <button
                          type="button"
                          disabled={
                            deletingStamps ||
                            selectedDeleteStampIds.filter((id) => stampVault.some((s) => s.id === id)).length === 0
                          }
                          onClick={handleDeleteSelectedStamps}
                          className="px-3 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-40"
                        >
                          {deletingStamps
                            ? "삭제 중…"
                            : `삭제 (${selectedDeleteStampIds.filter((id) => stampVault.some((s) => s.id === id)).length})`}
                        </button>
                        <button
                          type="button"
                          disabled={deletingStamps}
                          onClick={() => {
                            setStampDeleteMode(false);
                            setSelectedDeleteStampIds([]);
                          }}
                          className="px-2.5 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-white border border-primary/15 hover:bg-primary/5 text-foreground/70 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleAutoAssignSealsByKind}
                          className="px-2.5 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-amber-600/15 hover:bg-amber-600/25 text-amber-900 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          ✨ 자동 배치
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSealSlots({
                              name: "",
                              pen: "",
                              head: "",
                              leisure: "",
                              collector: "",
                              appreciation: "",
                            })
                          }
                          className="px-2.5 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          배치 비우기
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStampDeleteMode(true);
                            setSelectedDeleteStampIds([]);
                          }}
                          className="px-2.5 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center rounded-full bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold whitespace-nowrap cursor-pointer"
                          title="등록된 직인을 골라서 삭제합니다"
                        >
                          🗑 선택 삭제
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {stampVault.map((st) => {
                      const kindMeta = st.kind ? SEAL_KIND_MAP[st.kind] : null;
                      const isAnyActive = SEAL_KINDS.some((k) => sealSlots[k.id] === st.id);
                      const isCheckedForDelete = selectedDeleteStampIds.includes(st.id);

                      if (stampDeleteMode) {
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleToggleDeleteStampId(st.id)}
                            aria-pressed={isCheckedForDelete}
                            className={`relative flex flex-col items-center justify-center text-center gap-1.5 p-2.5 rounded-xl border-2 transition-all cursor-pointer ${
                              isCheckedForDelete
                                ? "border-red-500 bg-red-50/80 shadow-xs"
                                : "border-primary/15 bg-background hover:border-red-300"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`absolute top-2 right-2 w-5 h-5 rounded-full inline-flex items-center justify-center text-xs font-black border transition-colors ${
                                isCheckedForDelete
                                  ? "bg-red-600 text-white border-red-600"
                                  : "bg-white text-transparent border-foreground/25"
                              }`}
                            >
                              ✓
                            </span>
                            {kindMeta && (
                              <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${kindMeta.badgeColor}`}>
                                {kindMeta.label}
                              </span>
                            )}
                            <img src={st.dataUrl} alt={st.label} className="h-10 w-auto max-w-[56px] object-contain" />
                            <span className="text-xs font-bold text-foreground/80 truncate max-w-full">
                              {st.label}
                            </span>
                            <span
                              className={`w-full py-1 rounded-lg text-xs font-bold text-center ${
                                isCheckedForDelete
                                  ? "bg-red-600 text-white"
                                  : "bg-foreground/5 text-foreground/60"
                              }`}
                            >
                              {isCheckedForDelete ? "✓ 삭제 선택됨" : "눌러서 선택"}
                            </span>
                          </button>
                        );
                      }

                      return (
                        <div
                          key={st.id}
                          className={`flex flex-col items-center justify-between gap-1.5 p-2 rounded-xl border transition-all ${
                            isAnyActive
                              ? "border-[#b83a2d] bg-[#faf6ee]"
                              : "border-primary/10 bg-background"
                          }`}
                        >
                          <div className="flex flex-col items-center gap-1 w-full">
                            {kindMeta && (
                              <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold ${kindMeta.badgeColor}`}>
                                {kindMeta.label}
                              </span>
                            )}
                            <img src={st.dataUrl} alt={st.label} className="h-10 w-auto max-w-[56px] object-contain" />
                            <span className="text-xs font-bold text-foreground/75 truncate max-w-full text-center">
                              {st.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1 pt-0.5 w-full">
                            {SEAL_KINDS.map((k) => {
                              const active = sealSlots[k.id] === st.id;
                              return (
                                <button
                                  key={k.id}
                                  type="button"
                                  title={`${k.label}(${k.hanja}) · ${k.scrollPosDesc}`}
                                  onClick={() => {
                                    setStampEnabled(true);
                                    setSealSlots((prev) => ({
                                      ...prev,
                                      [k.id]: prev[k.id] === st.id ? "" : st.id,
                                    }));
                                  }}
                                  className={`px-1 min-h-[30px] md:min-h-[26px] inline-flex items-center justify-center text-center rounded text-xs font-bold cursor-pointer transition-colors ${
                                    active
                                      ? k.badgeColor
                                      : "bg-foreground/10 text-foreground/70 hover:bg-foreground/15"
                                  }`}
                                >
                                  {k.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-foreground/65 bg-white p-2.5 rounded-xl border border-primary/10">
                  아직 내 직인함에 저장된 도장이 없습니다.{" "}
                  <Link href="/sojeon-stamp" className="text-[#9c2f24] font-bold underline">
                    소전도장 만들기
                  </Link>
                  에서 성명인·아호인·두인·유인·수장인·감상인을 저장하면 여기서 족자의 전통 위치에 한 번에 찍을 수 있어요!
                </div>
              ))}
            </div>
          )}

          {/* 클릭한 한자 상세 공부 카드 */}
          {inspectedChar && (
            <div className="mt-3 p-3.5 sm:p-4 rounded-2xl bg-[#faf6ee] border border-[#b83a2d]/20 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-white border border-[#b83a2d]/15 flex items-center justify-center">
                  <InlineSealGlyph
                    ch={inspectedChar}
                    sw={inspectedInfo ? inspectedInfo[1] : null}
                    code={inspectedInfo ? inspectedInfo[2] : null}
                    size={46}
                    tone="ink"
                    useVectorFont={sealFontReady}
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl font-serif font-black text-foreground">
                      {inspectedChar}
                    </span>
                    <span className="text-sm font-bold text-[#9c2f24]">
                      {inspectedInfo?.[0] || "훈음 정보 없음"}
                    </span>
                    {inspectedInfo?.[4] && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                        소전 출처: {inspectedInfo[4]}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-foreground/60 mt-0.5 flex items-center gap-2 flex-wrap">
                    <span>
                      유니코드 18.0 소전:{" "}
                      <strong className="font-mono">
                        {inspectedInfo?.[2] ? `U+${inspectedInfo[2]}` : "미등록(說文 그림 사용)"}
                      </strong>
                    </span>
                    {inspectedInfo?.[1] && (
                      <span>· 說文解字 p.{inspectedInfo[1][0]}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {inspectedInfo?.[2] && (
                  <button
                    type="button"
                    onClick={() =>
                      copyTextHelper(
                        hexToSealUnicode(inspectedInfo[2]!),
                        `「${inspectedChar}」 소전 유니코드(U+${inspectedInfo[2]}) 복사 완료!`
                      )
                    }
                    className="px-3 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center py-1.5 rounded-full bg-white border border-[#b83a2d]/25 text-[#9c2f24] text-xs font-bold hover:bg-[#b83a2d]/5 cursor-pointer"
                  >
                    篆 코드 복사
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectedChar(null)}
                  className="w-8 h-8 inline-flex items-center justify-center text-center rounded-full bg-white/80 text-foreground/60 hover:text-foreground text-xs font-bold cursor-pointer"
                  aria-label="글자 정보 닫기"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* PC 심플 액션 바: 카톡 이미지 공유 + PNG 저장 + 작품함 저장/수정 + 크기 + 글자 복사 */}
          <div className="hidden md:block mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleShareImage}
                  className={`inline-flex items-center justify-center text-center gap-1 px-4 min-h-[42px] rounded-full text-sm font-black shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    justCopiedImg
                      ? "bg-emerald-600 text-white border border-emerald-700/40"
                      : "bg-[#FEE500] hover:bg-[#F7DC00] text-[#191919] border border-[#E5CE00]/60"
                  }`}
                >
                  <span>{justCopiedImg ? "✅" : "💬"}</span>
                  <span>
                    {exporting
                      ? "준비 중…"
                      : justCopiedImg
                        ? "복사됨! Ctrl+V"
                        : "카톡 공유"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleDownloadImage}
                  className="inline-flex items-center justify-center text-center gap-1 px-3.5 min-h-[42px] rounded-full bg-white hover:bg-primary/5 text-foreground/80 border border-primary/15 text-xs font-bold active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                  title="고화질 PNG 파일 저장 (투명 배경 지원)"
                >
                  <span>💾</span>
                  <span>PNG 저장</span>
                </button>

                {isAdmin &&
                  (editingNote ? (
                    <>
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={() => handleSaveNote(false)}
                        className="inline-flex items-center justify-center text-center gap-1 px-3.5 min-h-[42px] rounded-full bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                      <span>{savingNote ? "저장 중…" : `💾 「${editingNote.title}」 수정 저장`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingNote}
                      onClick={() => handleSaveNote(true)}
                      className="inline-flex items-center justify-center text-center gap-1 px-3 min-h-[42px] rounded-full bg-amber-600/15 hover:bg-amber-600/25 text-amber-950 border border-amber-600/25 text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      + 새 작품 저장
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(null);
                        setNoteTitle("");
                      }}
                      className="px-2.5 min-h-[38px] inline-flex items-center justify-center text-center rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold cursor-pointer"
                    >
                      수정 취소
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={() => handleSaveNote(false)}
                    className="inline-flex items-center justify-center text-center gap-1 px-3.5 min-h-[42px] rounded-full bg-primary/10 hover:bg-primary/15 text-primary border border-primary/20 text-xs font-bold active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                    title="PC·모바일 공유 작품함에 글과 꾸밈 설정을 함께 저장"
                  >
                    <span>📒</span>
                    <span>{savingNote ? "저장 중…" : "작품함 저장 (PC·모바일 공유)"}</span>
                    </button>
                  ))}
              </div>

              <div className="flex items-center gap-1.5">
                {/* 출력 이미지 크기 (콤팩트) */}
                <div className="inline-flex items-center rounded-full border border-primary/15 bg-primary/[0.03] p-0.5 text-xs">
                  {(
                    [
                      { id: "compact", label: "소", title: "카톡용 (작게)" },
                      { id: "medium", label: "중", title: "문서용 (보통)" },
                      { id: "large", label: "대", title: "고화질 (크게)" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.title}
                      onClick={() => setExportSize(opt.id)}
                      className={`px-2.5 min-h-[28px] inline-flex items-center justify-center text-center py-1 rounded-full font-bold transition-all cursor-pointer ${
                        exportSize === opt.id
                          ? "bg-foreground text-white shadow-xs"
                          : "text-foreground/60 hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* 텍스트 복사 접기/펼치기 */}
                <button
                  type="button"
                  onClick={() => setTextCopyMenuOpen((v) => !v)}
                  className={`px-2.5 min-h-[34px] inline-flex items-center justify-center text-center rounded-full text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                    textCopyMenuOpen
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-foreground/70 border-primary/15 hover:bg-primary/5"
                  }`}
                >
                  글자 {textCopyMenuOpen ? "▲" : "▾"}
                </button>
              </div>
            </div>

            {textCopyMenuOpen && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyForHwp}
                  className="px-3 min-h-[32px] inline-flex items-center justify-center text-center py-1.5 rounded-full bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-800 text-xs font-bold cursor-pointer"
                  title="아래아한글(.hwp)·MS워드에 크기 변형 없이 순수 한자로 복사 (글꼴: 참농꾼 소전 바탕3)"
                >
                  📄 한글·워드 복사 (해서)
                </button>
                <button
                  type="button"
                  onClick={handleCopyUnicodeSeal}
                  className="px-3 min-h-[32px] inline-flex items-center justify-center text-center py-1.5 rounded-full bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold cursor-pointer"
                  title="유니코드 18.0 실제 소전 문자 복사"
                >
                  篆 소전코드 복사
                </button>
                <button
                  type="button"
                  onClick={handleCopyStudyFormat}
                  className="px-3 min-h-[32px] inline-flex items-center justify-center text-center py-1.5 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/80 text-xs font-bold cursor-pointer"
                >
                  📖 훈음 병기 복사
                </button>
              </div>
            )}
          </div>

          {/* PC 상태 표시줄 */}
          <div className="hidden md:flex mt-2 pt-2 border-t border-primary/10 flex-wrap items-center justify-between gap-1.5 text-xs text-foreground/55">
            <span className="flex items-center gap-1.5 flex-wrap">
              <span>
                한자 <strong>{docStats.hanjaCount}</strong>자 → 소전{" "}
                <strong className="text-[#9c2f24]">{docStats.sealCount}</strong>자
              </span>
              {sealFontReady && (
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-600/10 text-emerald-700 font-bold text-xs">
                  ✓ 유니코드 18 소전 글꼴
                </span>
              )}
              {isAdmin && editingNote && (
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] font-bold text-xs">
                  ✏️ 「{editingNote.title}」 수정 중
                </span>
              )}
            </span>
            <div className="flex items-center gap-1.5">
              {QUICK_SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setText(s.text);
                    setCursorPos(s.text.length);
                    setHanjaOpen(false);
                  }}
                  className="px-2.5 min-h-[28px] inline-flex items-center justify-center text-center py-0.5 rounded-full bg-primary/5 hover:bg-primary/10 text-primary font-bold cursor-pointer"
                >
                  예시: {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. Sino Korean Keyboard 방식 하이브리드 입력 영역 (모바일은 「⌨️ 입력」 탭) */}
      {/* ================================================================= */}
      <section
        className={`${
          mobileTab === "input" ? "block" : "hidden md:block"
        } rounded-[24px] sm:rounded-3xl bg-white border-2 border-[#b83a2d]/20 shadow-md overflow-hidden`}
      >
        {/* (A) 해서체 한자 후보 선택 바 — 한자 키를 누르면 열림 */}
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-[#faf6ee] border-b border-[#b83a2d]/15">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center justify-center shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-[#b83a2d] text-white text-xs font-black">
                漢 후보
              </span>
              {sealFontLoading && !sealFontReady && (
                <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 text-xs font-bold">
                  ⏳ 소전 서체 준비 중
                </span>
              )}
              {lookupResult.targetReading ? (
                <span className="text-xs font-bold text-foreground/75 truncate">
                  ‘<strong className="text-[#9c2f24]">{lookupResult.targetReading}</strong>’{" "}
                  {lookupResult.items.length}자
                </span>
              ) : (
                <span className="text-xs sm:text-xs text-foreground/55 truncate">
                  한글 입력 후 「漢 한자」 키를 누르세요
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap text-xs">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/75">
                <input
                  type="checkbox"
                  checked={autoSuggest}
                  onChange={(e) => setAutoSuggest(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                자동 후보
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/75">
                <input
                  type="checkbox"
                  checked={onlyWithSeal}
                  onChange={(e) => setOnlyWithSeal(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                소전만
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/75">
                <input
                  type="checkbox"
                  checked={showSealInCandidates}
                  onChange={(e) => setShowSealInCandidates(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                소전 미리보기
              </label>
            </div>
          </div>

          {shouldShowCandidateBar ? (
            <div>
              <ScrollHintRow
                innerClassName={
                  showAllCandidates
                    ? "flex flex-wrap gap-1.5"
                    : "flex flex-nowrap sm:flex-wrap gap-1.5 pb-1 sm:pb-0"
                }
                fadeColor="#faf6ee"
                label="한자 후보"
              >
                {visibleCandidates.map((item, idx) => (
                  <button
                    key={`${item.kind}-${item.hanja}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyCandidate(item)}
                    className={`group shrink-0 flex flex-col items-center justify-center rounded-xl border px-3 py-2 min-h-[68px] transition-all active:scale-95 cursor-pointer ${
                      item.kind === "word"
                        ? "bg-amber-50 border-amber-300 hover:bg-amber-100 min-w-[120px]"
                        : "bg-white border-primary/15 hover:border-[#b83a2d] hover:bg-[#b83a2d]/[0.04] min-w-[70px]"
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className={`font-serif font-black text-foreground leading-none ${
                          item.kind === "word" ? "text-lg" : "text-2xl"
                        }`}
                        style={{
                          fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                        }}
                      >
                        {item.hanja}
                      </span>
                      {showSealInCandidates && item.kind === "char" && item.hasSeal && (
                        <InlineSealGlyph
                          ch={item.hanja}
                          sw={item.sw}
                          code={item.code}
                          size={26}
                          tone="seal-red"
                          useVectorFont={sealFontReady}
                        />
                      )}
                    </div>
                    <span className="mt-1 text-xs font-bold text-foreground/70 max-w-[124px] truncate">
                      {item.hun || item.reading}
                    </span>
                    {item.kind === "word" ? (
                      <span className="mt-0.5 text-xs font-black text-amber-800">
                        단어 · {Array.from(item.hanja).length}자
                      </span>
                    ) : (
                      item.isEdu && (
                        <span className="mt-0.5 text-xs font-bold text-[#9c2f24]/80">
                          기초
                        </span>
                      )
                    )}
                  </button>
                ))}
              </ScrollHintRow>

              {lookupResult.items.length > 14 && (
                <div className="mt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowAllCandidates((v) => !v)}
                    className="text-xs font-bold text-[#9c2f24] hover:underline cursor-pointer"
                  >
                    {showAllCandidates
                      ? "후보 접기 ▲"
                      : `나머지 ${lookupResult.items.length - 14}개 한자 더 보기 ▼`}
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setHanjaOpen(false)}
                    className="text-xs font-bold text-foreground/55 hover:text-foreground cursor-pointer"
                  >
                    닫기 (ESC)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-1.5 text-xs text-foreground/55 flex items-center justify-between flex-wrap gap-2">
              <span>
                💡 예시: 아래 칸에 <strong>천</strong>을 적고 <strong>「漢 한자」</strong>를 누르면 <strong>天·千·川·泉</strong> 해서체가 뜨고, 누르면 위 문서에 <strong>소전체</strong>가 입력됩니다!
              </span>
              {lookupResult.targetReading && lookupResult.items.length > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleHanjaKey}
                  className="px-3.5 min-h-[44px] inline-flex items-center justify-center text-center rounded-full bg-[#b83a2d] text-white text-xs font-black cursor-pointer animate-pulse"
                >
                  ‘{lookupResult.targetReading}’ 한자 {lookupResult.items.length}개 보기 →
                </button>
              )}
            </div>
          )}
        </div>

        {/* (B) 입력창 + 큰 「漢 한자」 변환 키 (모바일에서도 좌우 나란히 배치해 한 손 입력 편리!) */}
        <div className="p-3 sm:p-5 space-y-2.5 sm:space-y-3">
          <div className="flex flex-row gap-2 sm:gap-2.5 items-stretch">
            <textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                syncCursor(e.target);
                ensureSealFont();
                if (!autoSuggest) setHanjaOpen(false);
              }}
              onClick={(e) => syncCursor(e.currentTarget)}
              onKeyUp={(e) => syncCursor(e.currentTarget)}
              onSelect={(e) => syncCursor(e.currentTarget)}
              onKeyDown={(e) => {
                // PC 단축키: F9 / Ctrl+Space / 한국어 키보드 한자키
                if (
                  e.key === "F9" ||
                  e.key === "HanjaMode" ||
                  e.key === "Convert" ||
                  (e.ctrlKey && e.code === "Space")
                ) {
                  e.preventDefault();
                  handleHanjaKey();
                } else if (e.key === "Escape" && hanjaOpen) {
                  e.preventDefault();
                  setHanjaOpen(false);
                }
              }}
              rows={2}
              placeholder="한글 입력 (예: 천, 온고지신) → 漢 한자 클릭!"
              className="flex-1 min-w-0 rounded-2xl border border-primary/20 bg-background/60 px-3 sm:px-4 py-2.5 sm:py-3 text-base sm:text-lg font-serif text-foreground placeholder:text-foreground/35 focus:outline-none focus:ring-2 focus:ring-[#b83a2d]/40 focus:border-[#b83a2d] resize-y"
              style={{ fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)' }}
            />

            {/* Sino Korean Keyboard 스타일 대형 한자(漢) 변환 키 */}
            <div className="flex flex-col gap-1.5 w-24 sm:w-36 shrink-0">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleHanjaKey}
                className="flex-1 min-h-[50px] rounded-2xl bg-[#b83a2d] hover:bg-[#9c2f24] active:scale-95 text-white font-black shadow-md shadow-[#b83a2d]/20 flex flex-col items-center justify-center transition-all cursor-pointer px-1"
              >
                <span className="text-base sm:text-xl leading-none">漢 한자</span>
                <span className="text-xs font-medium text-white/80 mt-1 truncate max-w-full">
                  {lookupResult.targetReading
                    ? `‘${lookupResult.targetReading}’ 변환`
                    : "한자 변환"}
                </span>
              </button>

              <div className="flex gap-1">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleBackspace}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center text-center rounded-xl bg-foreground/5 hover:bg-foreground/10 text-foreground/80 text-xs font-bold cursor-pointer"
                  title="한 글자 지우기"
                >
                  ⌫
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!text) return;
                    setText("");
                    setCursorPos(0);
                    setHanjaOpen(false);
                    setInspectedChar(null);
                    textareaRef.current?.focus();
                  }}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center text-center rounded-xl bg-foreground/5 hover:bg-red-50 hover:text-red-700 text-foreground/70 text-xs font-bold cursor-pointer"
                >
                  비움
                </button>
              </div>
            </div>
          </div>

          {/* (C) 최근 사용한 한자 빠른 입력 줄 + 문장부호 보조 키 */}
          <div className="pt-2 border-t border-primary/10 space-y-2">
            <div className="flex items-start gap-1.5">
              <span className="text-xs font-bold text-foreground/55 shrink-0 mt-3.5 mr-1">
                최근 한자:
              </span>
              <ScrollHintRow className="flex-1 min-w-0" innerClassName="flex items-center gap-1.5 pb-0.5" fadeColor="#ffffff" label="최근 한자">
                {recentChars.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertAtCursor(ch)}
                    title={`${ch}${dict.c[ch]?.[0] ? ` (${dict.c[ch][0]})` : ""}`}
                    className="w-11 h-11 rounded-xl bg-[#faf6ee] hover:bg-[#b83a2d]/10 border border-[#b83a2d]/15 text-lg font-serif font-bold text-foreground shrink-0 cursor-pointer active:scale-95"
                  >
                    {ch}
                  </button>
                ))}
              </ScrollHintRow>
            </div>

            <div className="flex items-start gap-1.5">
              <span className="text-xs font-bold text-foreground/55 shrink-0 mt-3.5 mr-1">
                보조 키:
              </span>
              <ScrollHintRow className="flex-1 min-w-0" innerClassName="flex items-center gap-1.5" fadeColor="#ffffff" label="보조 키">
                {QUICK_SYMBOLS.map((sym, i) => (
                  <button
                    key={i}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => insertAtCursor(sym)}
                    className="px-3 min-w-[44px] min-h-[44px] rounded-lg bg-foreground/5 hover:bg-primary/10 text-xs font-bold text-foreground/80 shrink-0 cursor-pointer"
                  >
                    {sym === " " ? "띄어쓰기" : sym === "\n" ? "↵ 줄바꿈" : sym}
                  </button>
                ))}
              </ScrollHintRow>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. 내 소전 작품·필기장 (PC ↔ 모바일 양방향 공유 + 불러와 수정!)           */}
      {/* ================================================================= */}
      <section
        className={`${
          mobileTab === "notes" ? "block" : "hidden md:block"
        } rounded-[24px] bg-white/90 border border-primary/15 p-3.5 sm:p-5 shadow-sm space-y-3`}
      >
        {/* 상단 헤더: 제목 + 클라우드 공유 상태 + 동기화 + 공유 코드 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setNotesPanelOpen((v) => !v)}
              className="text-sm font-black text-foreground flex items-center gap-1.5 cursor-pointer"
            >
              <span>📒 내 소전 작품·필기장 ({savedNotes.length})</span>
              <span className="hidden md:inline text-xs font-bold text-foreground/45">
                {notesPanelOpen ? "▲" : "▼"}
              </span>
            </button>
            {isAdmin && (
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  notesSyncState === "synced"
                    ? "bg-emerald-600/10 text-emerald-700"
                    : notesSyncState === "syncing"
                      ? "bg-amber-500/15 text-amber-800"
                      : "bg-foreground/5 text-foreground/55"
                }`}
              >
                {notesSyncState === "synced"
                  ? "☁️ PC·모바일 공유 중"
                  : notesSyncState === "syncing"
                    ? "🔄 동기화 중…"
                    : "📱 이 기기 저장"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isAdmin && (
              <button
                type="button"
                onClick={handleManualSyncAll}
                className="px-3 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center py-1 rounded-full bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold whitespace-nowrap cursor-pointer"
                title="PC와 모바일에서 만든 작품·직인을 지금 바로 불러옵니다"
              >
                🔄 동기화
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSyncDrawerOpen((v) => !v)}
              className={`px-3 min-h-[40px] md:min-h-[30px] inline-flex items-center justify-center text-center py-1 rounded-full text-xs font-bold border whitespace-nowrap cursor-pointer ${
                syncDrawerOpen
                  ? "bg-foreground text-white border-foreground"
                  : "bg-white text-foreground/70 border-primary/15 hover:bg-primary/5"
              }`}
            >
                🔑 공유 코드
              </button>
            )}
          </div>
        </div>

        {/* 공유 코드 설정 서랍 (소전 도장과 같은 코드 사용!) */}
        {isAdmin && syncDrawerOpen && (
          <div className="p-3 rounded-2xl bg-[#faf6ee] border border-[#b83a2d]/20 space-y-2 text-xs">
            <p className="text-foreground/75 leading-relaxed">
              PC와 휴대폰에서 같은 <strong>공유 코드</strong>를 쓰면 소전 작품과 직인함이 서로 자동 공유됩니다. (기본 코드:{" "}
              <code className="px-1.5 py-0.5 rounded bg-white border border-primary/15 font-mono text-xs">
                chamnongkkun
              </code>
              , 현재:{" "}
              <strong className="text-[#9c2f24]">{syncCode}</strong>)
            </p>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={syncCodeInput}
                onChange={(e) => setSyncCodeInput(e.target.value)}
                placeholder="공유 코드 입력 (예: chamnongkkun)"
                className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-primary/20 bg-white text-xs font-bold focus:outline-none focus:border-[#b83a2d]"
              />
              <button
                type="button"
                onClick={handleApplySyncCode}
                className="px-3.5 min-h-[40px] md:min-h-[32px] inline-flex items-center justify-center text-center py-1.5 rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                연결
              </button>
            </div>
          </div>
        )}

        {/* 작품 제목 + 저장 / 수정 덮어쓰기 바 (관리자만) */}
        {isAdmin && (
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1.5">
          <input
            type="text"
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            placeholder="작품 제목 (비워도 첫 글자로 자동 입력)"
            className="w-full sm:flex-1 sm:min-w-[160px] px-3 py-2 rounded-full border border-primary/15 bg-background text-xs focus:outline-none focus:border-primary"
          />
          {editingNote ? (
            <div className="grid grid-cols-3 sm:flex items-center gap-1.5">
              <button
                type="button"
                disabled={savingNote}
                onClick={() => handleSaveNote(false)}
                className="px-2.5 sm:px-3.5 min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center text-center py-2 rounded-full bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs font-bold whitespace-nowrap active:scale-95 cursor-pointer disabled:opacity-50"
              >
                {savingNote ? "저장 중…" : "💾 수정 저장"}
              </button>
              <button
                type="button"
                disabled={savingNote}
                onClick={() => handleSaveNote(true)}
                className="px-2.5 sm:px-3 min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center text-center py-2 rounded-full bg-amber-600/15 hover:bg-amber-600/25 text-amber-950 border border-amber-600/25 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                + 새 작품
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingNoteId(null);
                  setNoteTitle("");
                }}
                className="px-2.5 min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center text-center py-2 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                취소
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={savingNote}
              onClick={() => handleSaveNote(false)}
              className="w-full sm:w-auto px-4 min-h-[42px] md:min-h-[34px] inline-flex items-center justify-center text-center py-2 rounded-full bg-primary text-white text-xs font-bold hover:opacity-95 active:scale-95 cursor-pointer disabled:opacity-50"
            >
              {savingNote ? "저장 중…" : "+ 지금 작품 저장"}
            </button>
          )}
        </div>
        )}

        {/* 저장된 작품 목록 (누르면 글+꾸밈 설정 그대로 불러와 수정!) */}
        {(notesPanelOpen || mobileTab === "notes") && (
          <div className="pt-2.5 border-t border-primary/10">
            {savedNotes.length === 0 ? (
              <p className="text-xs text-foreground/55 py-4 text-center leading-relaxed">
                아직 저장된 소전 작품이 없습니다.
                {isAdmin && (
                  <>
                    <br />
                    위에서 <strong>「+ 지금 작품 저장」</strong>을 누르면 PC와 휴대폰에서 똑같이 열어 이어서 수정할 수 있어요!
                  </>
                )}
              </p>
            ) : (
              <>
                <p className="text-xs text-foreground/55 mb-2">
                  {isAdmin ? (
                    <>
                      💡 카드를 누르면 <strong>글자·가로/세로·족자 폭·해설·직인 설정</strong>까지 그대로 불러와 바로 수정할 수 있습니다.
                    </>
                  ) : (
                    <>
                      💡 카드를 누르면 <strong>글자·가로/세로·족자 폭·해설·직인 설정</strong>까지 그대로 불러와 볼 수 있습니다.
                    </>
                  )}
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {savedNotes.map((note) => {
                    const isEditingThis = editingNoteId === note.id;
                    const cfg = note.config;
                    return (
                      <div
                        key={note.id}
                        className={`rounded-2xl p-3 flex items-start justify-between gap-2 border transition-all ${
                          isEditingThis
                            ? "bg-[#b83a2d]/[0.06] border-[#b83a2d] ring-1 ring-[#b83a2d]/30"
                            : "bg-[#faf6ee]/80 border-primary/10 hover:border-[#b83a2d]/40"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadNoteForEdit(note)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-black text-foreground truncate max-w-[170px]">
                              {note.title}
                            </span>
                            {isAdmin && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-xs font-black shrink-0 ${
                                  isEditingThis
                                    ? "bg-[#b83a2d] text-white"
                                    : "bg-[#b83a2d]/10 text-[#9c2f24]"
                                }`}
                              >
                                {isEditingThis ? "수정 중" : "✏️ 수정"}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-foreground/70 truncate mt-1 font-serif">
                            {note.text}
                          </div>
                          <div className="flex items-center gap-1 flex-wrap mt-1.5">
                            {cfg && (
                              <>
                                <span className="px-1.5 py-0.5 rounded bg-white border border-primary/10 text-xs font-bold text-foreground/65">
                                  {cfg.writingDir === "vertical" ? "세로" : "가로"}
                                </span>
                                {cfg.paperBg === "hanji" && (
                                  <span className="px-1.5 py-0.5 rounded bg-white border border-primary/10 text-xs font-bold text-foreground/65">
                                    {cfg.frameStyle === "scroll"
                                      ? "족자"
                                      : cfg.frameStyle === "plaque"
                                        ? "현판"
                                        : "화선지"}
                                  </span>
                                )}
                                {cfg.showKaishuSubtitle && (
                                  <span className="px-1.5 py-0.5 rounded bg-primary/10 text-xs font-bold text-primary">
                                    해서
                                  </span>
                                )}
                                {cfg.showCommentary && cfg.commentaryText?.trim() && (
                                  <span className="px-1.5 py-0.5 rounded bg-primary/10 text-xs font-bold text-primary">
                                    해설
                                  </span>
                                )}
                              </>
                            )}
                            <span className="text-xs text-foreground/45 ml-auto">
                              {formatNoteDateLabel(note.updatedAt)}
                            </span>
                          </div>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-foreground/40 hover:bg-red-50 hover:text-red-600 text-xs font-bold cursor-pointer shrink-0"
                            aria-label="작품 삭제"
                            title="작품 삭제"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* 4. 사용 안내 및 출처                                                 */}
      {/* ================================================================= */}
      <section className="p-5 rounded-3xl bg-primary/[0.03] border border-primary/10 text-xs sm:text-xs text-foreground/60 leading-relaxed space-y-2">
        <div className="font-bold text-foreground/80 flex items-center justify-between flex-wrap gap-2">
          <span>💡 소전 한자 키보드(하이브리드) 활용 팁</span>
          <div className="flex items-center gap-3">
            <Link href="/haru-sojeon" className="text-[#9c2f24] hover:underline font-bold">
              篆 하루소전 81자 →
            </Link>
            <Link href="/sojeon-idiom" className="text-primary hover:underline font-bold">
              四 소전 사자성어 →
            </Link>
          </div>
        </div>
        <p>
          • <strong>카카오톡·문서 보내기:</strong> 일반 스마트폰에는 아직 유니코드 18.0 소전체 글꼴이 기본 깔려 있지 않아 글자 그대로 보내면 네모(□)로 깨질 수 있습니다. <strong>「💬 카톡 공유」</strong> 또는 <strong>「💾 저장」</strong>을 쓰면 어떤 폰·문서에서도 선명한 소전체로 그대로 보입니다.
        </p>
        <p>
          • <strong>사전 규모 및 출처:</strong> 한자 {dict.meta.totalChars.toLocaleString()}자(소전 지원{" "}
          {dict.meta.withSealCount.toLocaleString()}자 · 사자성어/낱말{" "}
          {dict.meta.totalWords.toLocaleString()}개) — 崇羲篆體(《說文解字》, 中央研究院 小學堂, CC BY-ND 3.0 TW), 開元小篆(SIL OFL 1.1), libhangul 한자 사전(BSD-3-Clause), Unicode 18.0 Seal/Unihan.
        </p>
      </section>

      {/* ================================================================= */}
      {/* 5. 소전체 이미지 공유 미리보기 모달 (모든 모바일·PC·인앱 브라우저 호환)     */}
      {/* ================================================================= */}
      {shareModal && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="소전체 이미지 공유"
          onClick={closeShareModal}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-background border border-primary/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-primary/10 flex items-center justify-between">
              <h2 className="t-h3 text-foreground">
                💬 소전체 이미지 카드 완성
              </h2>
              <button
                type="button"
                onClick={closeShareModal}
                className="w-9 h-9 -mr-1.5 rounded-full inline-flex items-center justify-center text-center text-foreground/60 hover:bg-foreground/5 cursor-pointer"
                aria-label="닫기"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4">
              <div className="rounded-2xl border border-primary/15 bg-stone-100/80 p-3 flex items-center justify-center max-h-[45vh] overflow-auto">
                <img
                  src={shareModal.url}
                  alt="완성된 소전체 이미지"
                  className="max-w-full max-h-[38vh] object-contain rounded-lg shadow-sm"
                />
              </div>

              <div className="space-y-2">
                {shareModal.canNativeFileShare && (
                  <button
                    type="button"
                    onClick={handleModalNativeShare}
                    className="w-full min-h-[48px] rounded-2xl bg-[#FEE500] hover:bg-[#F7DC00] text-[#191919] text-sm font-black shadow-sm border border-[#E5CE00]/60 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    💬 카카오톡으로 이미지 바로 보내기
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (navigator.clipboard && typeof ClipboardItem !== "undefined") {
                        try {
                          await navigator.clipboard.write([
                            new ClipboardItem({ "image/png": shareModal.blob }),
                          ]);
                          showToast("이미지 복사 완료! 카톡에 붙여넣기 하세요.");
                          return;
                        } catch {
                          /* 아래 저장 안내 */
                        }
                      }
                      downloadBlob(shareModal.blob);
                      showToast("이미지 복사가 제한되어 PNG로 저장했습니다.");
                    }}
                    className="min-h-[44px] rounded-xl bg-[#b83a2d] hover:bg-[#9c2f24] text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    📋 이미지 복사
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadBlob(shareModal.blob);
                      showToast("사진(PNG)을 저장했습니다!");
                    }}
                    className="min-h-[44px] rounded-xl bg-white hover:bg-primary/5 text-foreground border border-primary/15 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    💾 사진 저장
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleModalTextLinkShare}
                  className="w-full min-h-[40px] rounded-xl bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold cursor-pointer"
                >
                  🔗 글과 링크로 공유하기
                </button>
              </div>

              <p className="text-xs text-foreground/55 leading-relaxed text-center">
                💡 스마트폰(특히 카카오톡 안에서 열었을 때)에서는 위 완성 이미지를{" "}
                <strong>손가락으로 길게 꾹 눌러</strong> 바로 저장·전달할 수도 있어요!
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
