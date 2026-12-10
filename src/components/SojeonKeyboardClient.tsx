"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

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

interface SavedNote {
  id: string;
  title: string;
  text: string;
  updatedAt: string;
}

type ViewMode = "seal" | "both" | "kaishu";
type PaperBg = "hanji" | "white" | "transparent";
type InkTone = "ink" | "seal-red";
type WritingDir = "horizontal" | "vertical";
type ExportSize = "compact" | "medium" | "large";

const SHUOWEN_BASE = "https://meditator-farm.github.io/sojeon/shuowen/";
const SEAL_WEBFONT_NAME = "KaiyuanSmallSealWeb";
const SEAL_WEBFONT_URL = "/fonts/KaiyuanSmallSeal-Regular.woff2?v=20261210-b3";
const MY_SEAL_STAMP_KEY = "chamnongkkun-my-seal-stamp-v1";

interface SavedMyStamp {
  label: string;
  shape: string;
  aspect: number;
  dataUrl: string;
}
const KAIYUAN_BASES = [
  "https://cdn.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
  "https://fastly.jsdelivr.net/gh/UltraBriefnessCinema/kaiyuan-small-seal-font@add_THX_png/glyphs/THX/",
];

const DRAFT_STORAGE_KEY = "sojeon-keyboard-draft-v1";
const NOTES_STORAGE_KEY = "sojeon-keyboard-notes-v1";
const RECENT_STORAGE_KEY = "sojeon-keyboard-recent-v1";

const QUICK_SYMBOLS = ["·", "「", "」", "『", "』", "，", "。", "—", " ", "\n"];

const QUICK_SAMPLES = [
  { label: "인사 카드", text: "溫故知新\n옛것을 익혀 새것을 알다" },
  { label: "하루 공부", text: "오늘 배운 글자는 天과 地,\n그리고 日과 月입니다." },
  { label: "덕담", text: "萬事亨通\n모든 일이 막힘없이 통하기를" },
];

const SIZE_OPTIONS = [
  { label: "작게", px: 38 },
  { label: "보통", px: 52 },
  { label: "크게", px: 68 },
  { label: "특대", px: 88 },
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

  // 1순위: 유니코드 18.0 개원소전 벡터 웹폰트 (바탕3 0.8:1 황금비율 꽉찬 셀!)
  const boxW = Math.round(size * 0.8);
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
            fontSize: `${Math.round(size * 0.94)}px`,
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
    return (
      <span
        role="img"
        aria-label={`${ch} 소전체`}
        className="inline-block shrink-0 select-none align-middle"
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

  if (code && !svgFailed) {
    const src = `${KAIYUAN_BASES[svgIdx]}${code.toUpperCase()}.svg`;
    return (
      <img
        src={src}
        alt={`${ch} 소전체`}
        width={size}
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
        className="inline-block shrink-0 object-contain select-none align-middle"
        style={{
          width: `${size}px`,
          height: `${size}px`,
          filter: filterStyle,
        }}
      />
    );
  }

  // 소전 자형이 없는 드문 한자는 해서체로 부드럽게 표시
  return (
    <span
      className="inline-flex items-center justify-center font-serif font-bold align-middle"
      style={{
        width: `${size}px`,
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
  const [dict, setDict] = useState<KeyboardDict | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sealFontReady, setSealFontReady] = useState(false);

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

  // 문서 보기 & 스타일 옵션
  const [viewMode, setViewMode] = useState<ViewMode>("seal");
  const [writingDir, setWritingDir] = useState<WritingDir>("horizontal");
  const [paperBg, setPaperBg] = useState<PaperBg>("hanji");
  const [inkTone, setInkTone] = useState<InkTone>("ink");
  const [glyphSize, setGlyphSize] = useState<number>(52);
  const [exportSize, setExportSize] = useState<ExportSize>("compact"); // 기본: 카톡에 딱 알맞은 아담한 크기
  const [stampEnabled, setStampEnabled] = useState<boolean>(true); // 족자 낙관 직인 찍기 ON/OFF
  const [myStamp, setMyStamp] = useState<SavedMyStamp | null>(null);

  // 선택한 글자 공부 팝업
  const [inspectedChar, setInspectedChar] = useState<string | null>(null);

  // 저장된 필기 노트
  const [savedNotes, setSavedNotes] = useState<SavedNote[]>([]);
  const [notesPanelOpen, setNotesPanelOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState("");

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

  // 유니코드 18.0 개원소전 벡터 웹폰트 동적 로드 (이 페이지에서만 불러와 홈 속도에 영향 없음!)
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
      .catch(() => {
        /* 웹폰트 로드 실패 시 說文 스프라이트로 자동 유지 */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 로컬 스토리지 복원 (임시 저장 글, 필기 노트, 최근 한자)
  useEffect(() => {
    try {
      const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (savedDraft !== null && savedDraft.length > 0) {
        setText(savedDraft);
        setCursorPos(savedDraft.length);
      }
      const rawNotes = localStorage.getItem(NOTES_STORAGE_KEY);
      if (rawNotes) {
        const parsed = JSON.parse(rawNotes);
        if (Array.isArray(parsed)) setSavedNotes(parsed);
      }
      const rawRecent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (rawRecent) {
        const parsed = JSON.parse(rawRecent);
        if (Array.isArray(parsed) && parsed.length > 0) setRecentChars(parsed);
      }
      const rawStamp = localStorage.getItem(MY_SEAL_STAMP_KEY);
      if (rawStamp) {
        const parsed = JSON.parse(rawStamp);
        if (parsed?.dataUrl) setMyStamp(parsed);
      }
    } catch {
      /* 브라우저 저장소 접근 불가 환경 무시 */
    }
    const reloadStamp = () => {
      try {
        const rawStamp = localStorage.getItem(MY_SEAL_STAMP_KEY);
        if (rawStamp) {
          const parsed = JSON.parse(rawStamp);
          if (parsed?.dataUrl) setMyStamp(parsed);
        }
      } catch {
        /* 무시 */
      }
    };
    window.addEventListener("focus", reloadStamp);
    return () => window.removeEventListener("focus", reloadStamp);
  }, []);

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
      let padX = 40;
      let padY = 44;

      if (lineCount === 1 && maxCharsInLine === 1) {
        cellH = 200; padX = 68; padY = 64;
      } else if (lineCount === 1 && maxCharsInLine === 2) {
        cellH = 176; padX = 56; padY = 54;
      } else if (lineCount === 1 && maxCharsInLine === 3) {
        cellH = 154; padX = 48; padY = 48;
      } else if (lineCount === 1 && maxCharsInLine === 4) {
        cellH = 140; padX = 44; padY = 46;
      } else if (maxCharsInLine <= 6) {
        cellH = 126; padX = 40; padY = 42;
      }

      // 0.80:1 황금비율 글자 칸 (정사각형 헛여백 제거!)
      const cellW = Math.round(cellH * 0.8);
      const charGap = Math.round(cellW * 0.14);
      const spaceAdvance = Math.round(cellW * 0.55);

      const scale = exportSize === "large" ? 2.6 : exportSize === "medium" ? 2.0 : 1.5;
      const captionH = viewMode === "both" ? Math.round(cellH * 0.25) : 0;
      const lineGap = Math.round(cellH * 0.24);
      const inkHex = inkTone === "seal-red" ? "#9c2f24" : "#1c1917";

      // 직인(낙관 도장) 크기 & 여백 예약
      const stampBaseSize = stampEnabled
        ? Math.max(46, Math.min(82, Math.round(cellH * 0.44)))
        : 0;
      const stampExtraRight =
        stampEnabled && writingDir === "horizontal" ? Math.round(stampBaseSize * 0.85) : 0;
      const stampExtraBottom =
        stampEnabled && writingDir === "vertical" ? Math.round(stampBaseSize * 0.95) : 0;

      // 각 줄의 실제 길이 계산 (띄어쓰기는 좁게, 글자는 0.80:1)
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

      let logicalW = 0;
      let logicalH = 0;
      let contentW = 0;
      let contentH = 0;
      const scrollBarH = paperBg === "hanji" ? 16 : 0;

      if (writingDir === "horizontal") {
        contentW = Math.max(cellW, ...lines.map(measureHorizontalLineW));
        contentH = lineCount * (cellH + captionH) + Math.max(0, lineCount - 1) * lineGap;
        logicalW = padX * 2 + contentW + stampExtraRight;
        const rawH = scrollBarH * 2 + padY * 2 + contentH;
        // 카톡 대화창 양옆 잘림 방지 (가로:세로 최대 1.72:1 유지)
        const minHForKakao = Math.round(logicalW / 1.72);
        logicalH = Math.max(rawH, minHForKakao);
      } else {
        const colW = cellW + (viewMode === "both" ? Math.round(cellW * 0.34) : 0);
        contentW = lineCount * colW + Math.max(0, lineCount - 1) * lineGap;
        contentH = Math.max(cellH, ...lines.map(measureVerticalLineH));
        // 세로 족자: 1줄일 때도 우아한 족자 폭 확보
        logicalW = Math.max(Math.round(cellW * 2.05), padX * 2 + contentW);
        logicalH = scrollBarH * 2 + padY * 2 + contentH + stampExtraBottom;
      }

      const startY =
        writingDir === "horizontal"
          ? Math.round((logicalH - contentH) / 2)
          : scrollBarH + padY;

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

      // 사용자 등록 직인 이미지 로드 (dataURL)
      let myStampImg: HTMLImageElement | null = null;
      if (stampEnabled && myStamp?.dataUrl) {
        myStampImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = myStamp.dataUrl;
        });
      }

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(logicalW * scale);
      canvas.height = Math.round(logicalH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.scale(scale, scale);

      // 1) 족자 종이 & 표구 테두리 그리기
      if (paperBg === "hanji") {
        // 따뜻한 전통 화선지
        ctx.fillStyle = "#faf6ee";
        ctx.fillRect(0, 0, logicalW, logicalH);

        // 상·하단 족자 표구 배접 띠 (세로·가로 족자 품격!)
        ctx.fillStyle = "#e8dec9";
        ctx.fillRect(0, 0, logicalW, scrollBarH);
        ctx.fillRect(0, logicalH - scrollBarH, logicalW, scrollBarH);
        ctx.fillStyle = "#6b4f3a";
        ctx.fillRect(0, 0, logicalW, 4);
        ctx.fillRect(0, logicalH - 4, logicalW, 4);

        // 안쪽 이중 홍선/먹선 표구 테두리
        const inset = 12;
        ctx.strokeStyle = "rgba(184, 58, 45, 0.26)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(
          inset,
          scrollBarH + inset * 0.6,
          logicalW - inset * 2,
          logicalH - scrollBarH * 2 - inset * 1.2
        );
        ctx.strokeStyle = "rgba(184, 58, 45, 0.12)";
        ctx.lineWidth = 1;
        ctx.strokeRect(
          inset + 4,
          scrollBarH + inset * 0.6 + 4,
          logicalW - (inset + 4) * 2,
          logicalH - scrollBarH * 2 - (inset * 0.6 + 4) * 2
        );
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

      // 2) 소전체 글자 그리기 (각 줄 정중앙 정렬 + 0.80:1 꽉 찬 비율!)
      lines.forEach((line, li) => {
        const thisLineW = measureHorizontalLineW(line);
        const horizStartX =
          writingDir === "horizontal"
            ? Math.round((logicalW - stampExtraRight - thisLineW) / 2)
            : 0;
        let curX = horizStartX;
        let curY = startY;

        const vertColX =
          writingDir === "vertical"
            ? Math.round((logicalW + contentW) / 2) - (li + 1) * colW - li * lineGap
            : 0;

        line.forEach((ch) => {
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

          const info = dict?.c[ch];
          const sw = info ? info[1] : null;
          const code = info ? info[2] : null;
          const shouldDrawSeal = viewMode !== "kaishu" && isHanjaChar(ch) && !!(sw || code);

          let drawn = false;
          // 1순위: 바탕3 0.80:1 황금비율 개원소전 벡터 웹폰트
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
          // 2순위: 說文 원본 스프라이트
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
          // 3순위: 開元小篆 SVG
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

          // 병기 모드: 한자 아래/옆에 해서체 표시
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

      // 3) 낙관 직인 도장 꽝!! (가로 족자: 우측 하단 / 세로 족자: 좌측 하단 전통 낙관 위치)
      if (stampEnabled && stampBaseSize > 0) {
        const marginCorner = paperBg === "hanji" ? 24 : 16;
        let stW = stampBaseSize;
        let stH = stampBaseSize;
        if (myStampImg && myStampImg.naturalWidth > 0 && myStampImg.naturalHeight > 0) {
          const asp = myStampImg.naturalWidth / myStampImg.naturalHeight;
          if (asp >= 1) {
            stW = Math.round(stampBaseSize * Math.min(1.5, asp));
            stH = Math.round(stW / asp);
          } else {
            stH = Math.round(stampBaseSize * Math.min(1.45, 1 / asp));
            stW = Math.round(stH * asp);
          }
        }
        const stX =
          writingDir === "horizontal"
            ? logicalW - marginCorner - stW
            : marginCorner + 4;
        const stY = logicalH - scrollBarH - marginCorner - stH;

        ctx.save();
        ctx.globalAlpha = 0.92;
        if (myStampImg) {
          ctx.drawImage(myStampImg, stX, stY, stW, stH);
        } else {
          // 기본 직인 (아직 내 도장을 등록하지 않았을 때): 전통 주홍 음각 「參農印」 낙관
          const r = Math.round(stW * 0.1);
          ctx.fillStyle = "#B8291E";
          ctx.beginPath();
          ctx.roundRect(stX, stY, stW, stH, r);
          ctx.fill();
          ctx.fillStyle = paperBg === "hanji" ? "#faf6ee" : "#ffffff";
          ctx.font = `700 ${Math.round(stW * 0.42)}px ${serifFont}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("參", stX + stW * 0.72, stY + stH * 0.3);
          ctx.fillText("農", stX + stW * 0.72, stY + stH * 0.73);
          ctx.fillText("之", stX + stW * 0.28, stY + stH * 0.3);
          ctx.fillText("印", stX + stW * 0.28, stY + stH * 0.73);
        }
        ctx.restore();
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
    [text, glyphSize, exportSize, viewMode, inkTone, writingDir, paperBg, dict, sealFontReady, stampEnabled, myStamp, showToast]
  );

  const currentRenderKey = `${text}|${glyphSize}|${exportSize}|${viewMode}|${inkTone}|${writingDir}|${paperBg}|${sealFontReady}|${stampEnabled}|${myStamp?.label || ""}`;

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

  // 필기장 노트 저장
  const handleSaveNote = () => {
    if (!text.trim()) return showToast("저장할 내용이 없습니다.");
    const autoTitle =
      noteTitle.trim() ||
      Array.from(text.replace(/\s+/g, " ").trim()).slice(0, 14).join("");
    const newNote: SavedNote = {
      id: String(Date.now()),
      title: autoTitle,
      text,
      updatedAt: new Date().toLocaleDateString("ko-KR", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    const next = [newNote, ...savedNotes].slice(0, 30);
    setSavedNotes(next);
    setNoteTitle("");
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* 무시 */
    }
    showToast(`「${autoTitle}」 필기장에 저장되었습니다!`);
  };

  const handleDeleteNote = (id: string) => {
    const next = savedNotes.filter((n) => n.id !== id);
    setSavedNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* 무시 */
    }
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
    <div className="space-y-3 sm:space-y-5">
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
      {/* 1. 실시간 소전체 문서(필기장) 영역                                      */}
      {/* ================================================================= */}
      <section className="rounded-[24px] sm:rounded-[28px] bg-white/85 border border-primary/10 shadow-sm overflow-hidden">
        {/* 상단 컨트롤 바 — 모바일에서는 가로 스크롤 한 줄로 깔끔하게! */}
        <div className="px-3 sm:px-5 py-2 bg-primary/[0.03] border-b border-primary/10 flex items-center justify-between gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div className="flex items-center gap-1.5 shrink-0">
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
                className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  viewMode === m.id
                    ? "bg-[#b83a2d] text-white shadow-sm"
                    : "bg-white text-foreground/70 border border-primary/10 hover:border-[#b83a2d]/40"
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
              className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap bg-white text-foreground/75 border border-primary/10 hover:border-primary/40 cursor-pointer"
              title="가로쓰기 / 세로쓰기 전환"
            >
              {writingDir === "horizontal" ? "↔ 가로" : "↕ 세로"}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* 배경 선택 */}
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
                className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                  paperBg === bg.id
                    ? "bg-foreground text-white"
                    : "bg-white text-foreground/65 border border-foreground/10"
                }`}
              >
                {bg.label}
              </button>
            ))}

            {/* 직인(낙관 도장) 찍기 ON/OFF */}
            <button
              type="button"
              onClick={() => setStampEnabled((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer border ${
                stampEnabled
                  ? "bg-[#b83a2d] text-white border-[#b83a2d]"
                  : "bg-white text-foreground/60 border-foreground/15"
              }`}
              title="족자 구석에 내 도장 직인 찍기 켜기/끄기"
            >
              🏮 직인 {stampEnabled ? "ON" : "OFF"}
            </button>

            {/* 먹색 / 인주빛 */}
            <button
              type="button"
              onClick={() => setInkTone((t) => (t === "ink" ? "seal-red" : "ink"))}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer border ${
                inkTone === "seal-red"
                  ? "bg-[#b83a2d]/10 text-[#9c2f24] border-[#b83a2d]/30"
                  : "bg-stone-900/5 text-stone-800 border-stone-300"
              }`}
            >
              {inkTone === "seal-red" ? "🔴 인주" : "⚫ 먹"}
            </button>

            {/* 글자 크기 */}
            <div className="flex items-center rounded-lg border border-foreground/10 bg-white overflow-hidden">
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.px}
                  type="button"
                  onClick={() => setGlyphSize(opt.px)}
                  className={`px-2 py-1 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    glyphSize === opt.px
                      ? "bg-primary text-white"
                      : "text-foreground/60 hover:bg-primary/5"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 실제 소전체 출력 족자 캔버스 */}
        <div className="p-2.5 sm:p-5">
          <div
            className={`relative min-h-[110px] sm:min-h-[164px] rounded-2xl border overflow-hidden transition-colors ${paperClass}`}
          >
            {/* 한지 모드일 때 족자 상·하단 표구 띠 */}
            {paperBg === "hanji" && (
              <>
                <div className="h-2.5 bg-[#e8dec9] border-t-[3px] border-[#6b4f3a]" />
                <div className="pointer-events-none absolute inset-x-2.5 top-4 bottom-4 rounded-lg border border-[#b83a2d]/20" />
              </>
            )}

            <div className="px-4 sm:px-8 py-5 sm:py-8 overflow-x-auto flex flex-col items-center justify-center">
              {text.trim().length === 0 ? (
                <div className="h-[110px] flex flex-col items-center justify-center text-center text-foreground/40 text-sm">
                  <p className="font-bold mb-1">아래 입력창에 한글을 적고 「漢 한자」 키를 눌러 보세요</p>
                  <p className="text-xs">
                    해서체 한자를 고르면 이곳 족자에 소전체 글자가 바로 찍힙니다.
                  </p>
                </div>
              ) : (
                <div
                  className={
                    writingDir === "vertical"
                      ? "flex flex-row-reverse justify-center gap-3 sm:gap-4 items-start min-h-[160px] py-1"
                      : "flex flex-col items-center gap-2 sm:gap-3"
                  }
                >
                  {text.split("\n").map((line, lineIdx) => (
                    <div
                      key={lineIdx}
                      className={
                        writingDir === "vertical"
                          ? "flex flex-col items-center gap-1"
                          : "flex flex-wrap items-end justify-center gap-x-0.5 sm:gap-x-1 gap-y-2 min-h-[1.6em]"
                      }
                    >
                      {Array.from(line).map((ch, ci) => {
                        if (ch === " ") {
                          return (
                            <span
                              key={ci}
                              style={{
                                width: `${Math.round(glyphSize * 0.36)}px`,
                                height: `${Math.round(glyphSize * 0.36)}px`,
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
                              className={`inline-flex flex-col items-center justify-end rounded-lg px-0 py-0.5 transition-all cursor-pointer ${
                                isSelected
                                  ? "ring-2 ring-[#b83a2d] bg-[#b83a2d]/10"
                                  : "hover:bg-[#b83a2d]/10"
                              }`}
                            >
                              {viewMode === "kaishu" || !isSealable ? (
                                <span
                                  className="inline-flex items-center justify-center font-serif font-bold leading-none"
                                  style={{
                                    width: `${Math.round(glyphSize * 0.85)}px`,
                                    height: `${glyphSize}px`,
                                    fontSize: `${Math.round(glyphSize * 0.78)}px`,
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
                                  size={glyphSize}
                                  tone={inkTone}
                                  useVectorFont={sealFontReady}
                                />
                              )}
                              {viewMode === "both" && (
                                <span className="mt-0.5 text-[11px] font-serif font-bold text-foreground/65 leading-tight">
                                  {ch}
                                </span>
                              )}
                            </button>
                          );
                        }

                        // 한글·숫자·부호
                        return (
                          <span
                            key={ci}
                            className="inline-flex items-center justify-center font-serif font-bold leading-none select-text"
                            style={{
                              minWidth: `${Math.round(glyphSize * 0.6)}px`,
                              height: `${glyphSize}px`,
                              fontSize: `${Math.round(glyphSize * 0.56)}px`,
                              color: inkTone === "seal-red" ? "#9c2f24" : "#1c1917",
                              fontFamily: 'var(--font-serif-stack, "Chamnong Serif", serif)',
                              marginBottom: viewMode === "both" ? "16px" : "0px",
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
            </div>

            {/* 족자 구석에 꽝! 찍히는 내 도장 직인 미리보기 */}
            {stampEnabled && text.trim().length > 0 && (
              <Link
                href="/sojeon-stamp"
                title={
                  myStamp
                    ? `등록된 내 직인(${myStamp.label}) · 클릭하면 도장 바꾸기`
                    : "기본 직인(參農之印) · 클릭하면 내 도장 직접 만들기"
                }
                className={`absolute ${
                  writingDir === "horizontal" ? "right-4 sm:right-6" : "left-4 sm:left-6"
                } ${
                  paperBg === "hanji" ? "bottom-5 sm:bottom-6" : "bottom-3 sm:bottom-4"
                } opacity-90 hover:opacity-100 hover:scale-105 transition-all`}
              >
                {myStamp?.dataUrl ? (
                  <img
                    src={myStamp.dataUrl}
                    alt={`내 직인 ${myStamp.label}`}
                    className="h-9 sm:h-11 w-auto object-contain drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)]"
                  />
                ) : (
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-[4px] bg-[#B8291E] text-[#faf6ee] grid grid-cols-2 grid-rows-2 place-items-center text-[11px] sm:text-xs font-serif font-bold leading-none p-0.5 shadow-xs">
                    <span>之</span>
                    <span>參</span>
                    <span>印</span>
                    <span>農</span>
                  </div>
                )}
              </Link>
            )}

            {paperBg === "hanji" && (
              <div className="h-2.5 bg-[#e8dec9] border-b-[3px] border-[#6b4f3a]" />
            )}
          </div>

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
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                        소전 출처: {inspectedInfo[4]}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-foreground/60 mt-0.5 flex items-center gap-2 flex-wrap">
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
                    className="px-3 py-1.5 rounded-full bg-white border border-[#b83a2d]/25 text-[#9c2f24] text-xs font-bold hover:bg-[#b83a2d]/5 cursor-pointer"
                  >
                    篆 코드 복사
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectedChar(null)}
                  className="w-8 h-8 rounded-full bg-white/80 text-foreground/60 hover:text-foreground text-xs font-bold cursor-pointer"
                  aria-label="글자 정보 닫기"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* 심플 액션 바: 카톡 이미지 공유 + 저장 + 크기 + 글자 복사 */}
          <div className="mt-2.5 sm:mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleShareImage}
                  className={`inline-flex items-center gap-1 px-3 sm:px-4 min-h-[38px] sm:min-h-[42px] rounded-full text-xs sm:text-sm font-black shadow-sm active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 ${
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
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 min-h-[38px] sm:min-h-[42px] rounded-full bg-white hover:bg-primary/5 text-foreground/80 border border-primary/15 text-xs font-bold active:scale-95 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                  title="고화질 PNG 파일 저장 (투명 배경 지원)"
                >
                  <span>💾</span>
                  <span>저장</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                {/* 출력 이미지 크기 (콤팩트) */}
                <div className="inline-flex items-center rounded-full border border-primary/15 bg-primary/[0.03] p-0.5 text-[11px]">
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
                      className={`px-2 py-1 rounded-full font-bold transition-all cursor-pointer ${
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
                  className={`px-2.5 min-h-[34px] rounded-full text-[11px] sm:text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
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
                  className="px-3 py-1.5 rounded-full bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-800 text-xs font-bold cursor-pointer"
                  title="아래아한글(.hwp)·MS워드에 크기 변형 없이 순수 한자로 복사 (글꼴: 참농꾼 소전 바탕3)"
                >
                  📄 한글·워드 복사 (해서)
                </button>
                <button
                  type="button"
                  onClick={handleCopyUnicodeSeal}
                  className="px-3 py-1.5 rounded-full bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold cursor-pointer"
                  title="유니코드 18.0 실제 소전 문자 복사"
                >
                  篆 소전코드 복사
                </button>
                <button
                  type="button"
                  onClick={handleCopyStudyFormat}
                  className="px-3 py-1.5 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/80 text-xs font-bold cursor-pointer"
                >
                  📖 훈음 병기 복사
                </button>
              </div>
            )}
          </div>

          {/* 상태 표시줄 (모바일에서는 1줄 컴팩트) */}
          <div className="mt-2 pt-2 border-t border-primary/10 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-foreground/55">
            <span className="flex items-center gap-1.5 flex-wrap">
              <span>
                한자 <strong>{docStats.hanjaCount}</strong>자 → 소전{" "}
                <strong className="text-[#9c2f24]">{docStats.sealCount}</strong>자
              </span>
              {sealFontReady && (
                <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-600/10 text-emerald-700 font-bold text-[10px]">
                  ✓ 유니코드 18 소전 글꼴
                </span>
              )}
            </span>
            <div className="hidden sm:flex items-center gap-1.5">
              {QUICK_SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setText(s.text);
                    setCursorPos(s.text.length);
                    setHanjaOpen(false);
                  }}
                  className="px-2 py-0.5 rounded-full bg-primary/5 hover:bg-primary/10 text-primary font-bold cursor-pointer"
                >
                  예시: {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 2. Sino Korean Keyboard 방식 하이브리드 입력 영역                      */}
      {/* ================================================================= */}
      <section className="rounded-[24px] sm:rounded-[28px] bg-white border-2 border-[#b83a2d]/20 shadow-md overflow-hidden">
        {/* (A) 해서체 한자 후보 선택 바 — 한자 키를 누르면 열림 */}
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-[#faf6ee] border-b border-[#b83a2d]/15">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center justify-center shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-[#b83a2d] text-white text-[11px] font-black">
                漢 후보
              </span>
              {lookupResult.targetReading ? (
                <span className="text-xs font-bold text-foreground/75 truncate">
                  ‘<strong className="text-[#9c2f24]">{lookupResult.targetReading}</strong>’{" "}
                  {lookupResult.items.length}자
                </span>
              ) : (
                <span className="text-[11px] sm:text-xs text-foreground/55 truncate">
                  한글 입력 후 「漢 한자」 키를 누르세요
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap text-[11px]">
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/70">
                <input
                  type="checkbox"
                  checked={autoSuggest}
                  onChange={(e) => setAutoSuggest(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                자동 후보 열기
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/70">
                <input
                  type="checkbox"
                  checked={onlyWithSeal}
                  onChange={(e) => setOnlyWithSeal(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                소전 있는 글자만
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer select-none font-bold text-foreground/70">
                <input
                  type="checkbox"
                  checked={showSealInCandidates}
                  onChange={(e) => setShowSealInCandidates(e.target.checked)}
                  className="accent-[#b83a2d]"
                />
                후보에 소전 미리보기
              </label>
            </div>
          </div>

          {shouldShowCandidateBar ? (
            <div>
              <div
                className={
                  showAllCandidates
                    ? "flex flex-wrap gap-1.5"
                    : "flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto pb-1 sm:pb-0"
                }
              >
                {visibleCandidates.map((item, idx) => (
                  <button
                    key={`${item.kind}-${item.hanja}-${idx}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyCandidate(item)}
                    className={`group shrink-0 flex flex-col items-center justify-center rounded-xl border px-2.5 py-2 transition-all active:scale-95 cursor-pointer ${
                      item.kind === "word"
                        ? "bg-amber-50 border-amber-300 hover:bg-amber-100 min-w-[116px]"
                        : "bg-white border-primary/15 hover:border-[#b83a2d] hover:bg-[#b83a2d]/[0.04] min-w-[66px]"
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
                          size={24}
                          tone="seal-red"
                        />
                      )}
                    </div>
                    <span className="mt-1 text-[10px] font-bold text-foreground/65 max-w-[120px] truncate">
                      {item.hun || item.reading}
                    </span>
                    {item.kind === "word" ? (
                      <span className="mt-0.5 text-[9px] font-black text-amber-800">
                        단어 · {Array.from(item.hanja).length}자
                      </span>
                    ) : (
                      item.isEdu && (
                        <span className="mt-0.5 text-[9px] font-bold text-[#9c2f24]/75">
                          기초
                        </span>
                      )
                    )}
                  </button>
                ))}
              </div>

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
                  className="px-3 py-1 rounded-full bg-[#b83a2d] text-white text-xs font-black cursor-pointer animate-pulse"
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
                <span className="text-[10px] font-medium text-white/80 mt-1 truncate max-w-full">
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
                  className="flex-1 min-h-[34px] rounded-xl bg-foreground/5 hover:bg-foreground/10 text-foreground/80 text-[11px] font-bold cursor-pointer"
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
                  className="flex-1 min-h-[34px] rounded-xl bg-foreground/5 hover:bg-red-50 hover:text-red-700 text-foreground/65 text-[11px] font-bold cursor-pointer"
                >
                  비움
                </button>
              </div>
            </div>
          </div>

          {/* (C) 최근 사용한 한자 빠른 입력 줄 + 문장부호 보조 키 */}
          <div className="pt-2 border-t border-primary/10 space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-[11px] font-bold text-foreground/50 shrink-0 mr-1">
                최근 한자:
              </span>
              {recentChars.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertAtCursor(ch)}
                  title={`${ch}${dict.c[ch]?.[0] ? ` (${dict.c[ch][0]})` : ""}`}
                  className="w-9 h-9 rounded-xl bg-[#faf6ee] hover:bg-[#b83a2d]/10 border border-[#b83a2d]/15 text-base font-serif font-bold text-foreground shrink-0 cursor-pointer active:scale-95"
                >
                  {ch}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <span className="text-[11px] font-bold text-foreground/50 shrink-0 mr-1">
                보조 키:
              </span>
              {QUICK_SYMBOLS.map((sym, i) => (
                <button
                  key={i}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => insertAtCursor(sym)}
                  className="px-2.5 h-8 rounded-lg bg-foreground/5 hover:bg-primary/10 text-xs font-bold text-foreground/75 shrink-0 cursor-pointer"
                >
                  {sym === " " ? "띄어쓰기" : sym === "\n" ? "↵ 줄바꿈" : sym}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 3. 개인 공부 · 필기장 (브라우저 저장)                                 */}
      {/* ================================================================= */}
      <section className="rounded-[24px] bg-white/80 border border-primary/10 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setNotesPanelOpen((v) => !v)}
            className="text-sm font-black text-foreground flex items-center gap-2 cursor-pointer"
          >
            <span>📒 내 소전 필기장 ({savedNotes.length})</span>
            <span className="text-xs font-bold text-foreground/45">
              {notesPanelOpen ? "접기 ▲" : "펼치기 ▼"}
            </span>
          </button>

          <div className="flex items-center gap-1.5 flex-wrap">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="필기 제목 (비워도 자동 입력)"
              className="px-3 py-1.5 rounded-full border border-primary/15 bg-background text-xs w-44 sm:w-52 focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleSaveNote}
              className="px-3.5 py-1.5 rounded-full bg-primary text-white text-xs font-bold hover:opacity-95 active:scale-95 cursor-pointer"
            >
              + 지금 글 저장
            </button>
          </div>
        </div>

        {notesPanelOpen && (
          <div className="mt-3 pt-3 border-t border-primary/10">
            {savedNotes.length === 0 ? (
              <p className="text-xs text-foreground/50 py-3 text-center">
                아직 저장된 필기가 없습니다. 공부한 소전 글귀를 저장해 두고 언제든 다시 열어보세요!
              </p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {savedNotes.map((note) => (
                  <div
                    key={note.id}
                    className="rounded-2xl bg-[#faf6ee]/80 border border-primary/10 p-3 flex items-start justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setText(note.text);
                        setCursorPos(note.text.length);
                        showToast(`「${note.title}」 불러옴`);
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-black text-foreground truncate">
                        {note.title}
                      </div>
                      <div className="text-[11px] text-foreground/60 truncate mt-0.5 font-serif">
                        {note.text}
                      </div>
                      <div className="text-[10px] text-foreground/40 mt-1">
                        {note.updatedAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note.id)}
                      className="text-[11px] text-foreground/40 hover:text-red-600 px-1.5 py-0.5 cursor-pointer"
                      aria-label="필기 삭제"
                    >
                      삭제
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* 4. 사용 안내 및 출처                                                 */}
      {/* ================================================================= */}
      <section className="p-5 rounded-3xl bg-primary/[0.03] border border-primary/10 text-[11px] sm:text-xs text-foreground/60 leading-relaxed space-y-2">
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
          • <strong>카카오톡·문서 보내기:</strong> 일반 스마트폰에는 아직 유니코드 18.0 소전체 글꼴이 기본 깔려 있지 않아 글자 그대로 보내면 네모(□)로 깨질 수 있습니다. <strong>「💬 카톡 · 이미지 공유」</strong> 또는 <strong>「📋 이미지 복사」</strong>를 쓰면 어떤 폰·문서에서도 선명한 소전체로 그대로 보입니다.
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
              <h2 className="text-sm sm:text-base font-black text-foreground">
                💬 소전체 이미지 카드 완성
              </h2>
              <button
                type="button"
                onClick={closeShareModal}
                className="w-9 h-9 -mr-1.5 rounded-full flex items-center justify-center text-foreground/60 hover:bg-foreground/5 cursor-pointer"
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

              <p className="text-[11px] text-foreground/55 leading-relaxed text-center">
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
