"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import SealGlyph, { SealGlyphData } from "@/components/SealGlyph";
import KakaoShareButton from "@/components/KakaoShareButton";
import ScrollHintRow from "@/components/ScrollHintRow";

export interface IdiomItem {
  no: number;
  hanja: string;
  chars: string;
  meaning: string;
  detail: string;
  category: string;
}

export interface CharPart {
  ch: string;
  hun: string;
  role: string;
  note: string;
  meanings: string[];
  glyph: SealGlyphData;
}

export interface BasicLeaf {
  code: string;
  hun: string;
  kind: string;
  haruNo: number | null;
  meanings: string[];
  glyph: SealGlyphData;
}

export interface IdiomCharDetail {
  ch: string;
  hun: string;
  glyph: SealGlyphData;
  sealNote: string;
  haruNo: number | null;
  radNum: number | null;
  parts: CharPart[];
  basicLeaves: BasicLeaf[];
  storySteps: string[];
  morphHint: string;
}

export interface Rad540Entry {
  num: number;
  ch: string;
  juan: string;
  page: number;
  w: number;
  h: number;
  sheet: number;
  sy: number;
  sheetH: number;
}

interface SojeonIdiomPayload {
  idioms: IdiomItem[];
  charDict: Record<string, IdiomCharDetail>;
  rad540Map: Record<string, Rad540Entry>;
}

interface TileItem {
  id: string;
  ch: string;
  isDecoy: boolean;
}

const SOLVED_KEY = "sojeon-idiom-solved-v1";
const MASTERED_CHARS_KEY = "sojeon-idiom-mastered-chars-v1";
const SOJEON_CHART_BASE = "https://meditator-farm.github.io/sojeon/bunhae/s/";

// 홈의 DailyClassics.tsx와 동일한 KST 새벽 5시 기준 날짜 인덱스
const DAY_SHIFT_MS = 4 * 60 * 60 * 1000;
function calendarDayIndex(): number {
  const now = new Date(Date.now() + DAY_SHIFT_MS);
  const start = Date.UTC(now.getUTCFullYear(), 0, 1);
  return Math.floor((now.getTime() - start) / 86400000);
}

const HANJI_GRID_STYLE: React.CSSProperties = {
  backgroundColor: "#faf6ee",
  backgroundImage:
    "linear-gradient(to right, rgba(184, 58, 45, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(184, 58, 45, 0.12) 1px, transparent 1px)",
  backgroundSize: "50% 50%",
};

const KAISHU_FONT_STYLE: React.CSSProperties = {
  fontFamily: '"Noto Serif TC", var(--font-nanum-myeongjo), serif',
};

const CHAR_STEPS = [
  { id: 1, short: "1. 소전", title: "소전체 관찰" },
  { id: 2, short: "2. 해서", title: "해서·훈음 변환" },
  { id: 3, short: "3. 분해", title: "자형·분해코드" },
  { id: 4, short: "4. 의미", title: "의미 연결·확장" },
  { id: 5, short: "5. 연상", title: "소전 ↔ 해서 겹침" },
  { id: 6, short: "6. 확인", title: "거꾸로 확인" },
];

// 결정적 셔플 (같은 사자성어/시드에서 일관되게 섞기)
function shuffleTiles(items: TileItem[], seed: number): TileItem[] {
  const arr = [...items];
  let s = seed * 9301 + 49297;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // 원래 순서와 완전히 같다면 한 칸 밀기
  if (arr.length >= 4 && arr.slice(0, 4).every((t, idx) => t.id === `ans-${idx}`)) {
    arr.push(arr.shift()!);
  }
  return arr;
}

export default function SojeonIdiomClient({ initialIdioms }: { initialIdioms: IdiomItem[] }) {
  const [idioms, setIdioms] = useState<IdiomItem[]>(initialIdioms);
  const [charDict, setCharDict] = useState<Record<string, IdiomCharDetail>>({});
  const [rad540Map, setRad540Map] = useState<Record<string, Rad540Entry>>({});
  const [loadingDict, setLoadingDict] = useState(true);

  const [todayIdx, setTodayIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);

  // 퀴즈 상태
  const [difficulty, setDifficulty] = useState<"basic" | "hard">("basic");
  const [shuffleSeed, setShuffleSeed] = useState(1);
  const [slots, setSlots] = useState<(TileItem | null)[]>([null, null, null, null]);
  const [draggedTile, setDraggedTile] = useState<{ tile: TileItem; fromSlot: number | null } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [quizDisplayMode, setQuizDisplayMode] = useState<"seal" | "kaishu">("seal");
  const [showReadingHint, setShowReadingHint] = useState(false);
  const [showHunHint, setShowHunHint] = useState(false);
  const [revealedAnswer, setRevealedAnswer] = useState(false);

  // 완성 후 4자 변환기 모드
  const [boardView, setBoardView] = useState<"both" | "seal" | "kaishu" | "overlay">("both");
  const [flippedCardIndices, setFlippedCardIndices] = useState<Record<number, boolean>>({});

  // 한 글자씩 순차적 빌드업 학습 상태
  const [activeCharPos, setActiveCharPos] = useState(0);
  const [charStep, setCharStep] = useState(1);
  const [charViewAll, setCharViewAll] = useState(false);
  const [showChart540, setShowChart540] = useState(false);
  const [morphValue, setMorphValue] = useState(0);
  const [autoMorph, setAutoMorph] = useState(false);
  const [reverseFlipped, setReverseFlipped] = useState(false);

  // 완료 기록
  const [solvedNos, setSolvedNos] = useState<number[]>([]);
  const [masteredChars, setMasteredChars] = useState<string[]>([]);

  // 365 성어 목록 모달
  const [showListModal, setShowListModal] = useState(false);
  const [listCategory, setListCategory] = useState("전체");
  const [listSearch, setListSearch] = useState("");

  // 1. 한자 상세 사전 비동기 로드 (초기 HTML 가볍게 유지)
  useEffect(() => {
    let active = true;
    fetch("/data/sojeon-idiom.json")
      .then((res) => res.json())
      .then((payload: SojeonIdiomPayload) => {
        if (!active) return;
        if (Array.isArray(payload.idioms) && payload.idioms.length) {
          setIdioms(payload.idioms);
        }
        setCharDict(payload.charDict || {});
        setRad540Map(payload.rad540Map || {});
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setLoadingDict(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // 2. 오늘의 사자성어 + 해시(#no-XX) + 완료 기록 복원
  useEffect(() => {
    const total = idioms.length || 1;
    const idx = calendarDayIndex() % total;
    setTodayIdx(idx);

    const hash = window.location.hash;
    if (hash.startsWith("#no-")) {
      const no = Number(hash.replace("#no-", ""));
      const found = idioms.findIndex((it) => it.no === no);
      setSelectedIdx(found >= 0 ? found : idx);
    } else {
      setSelectedIdx(idx);
    }

    try {
      const sRaw = localStorage.getItem(SOLVED_KEY);
      if (sRaw) {
        const parsed = JSON.parse(sRaw);
        if (Array.isArray(parsed)) setSolvedNos(parsed);
      }
      const mRaw = localStorage.getItem(MASTERED_CHARS_KEY);
      if (mRaw) {
        const parsed = JSON.parse(mRaw);
        if (Array.isArray(parsed)) setMasteredChars(parsed);
      }
    } catch {
      // ignore
    }
  }, [idioms]);

  const total = idioms.length || 1;
  const idiom = idioms[selectedIdx] || idioms[0];
  const answerChars = useMemo(() => (idiom ? Array.from(idiom.hanja.trim()) : []), [idiom]);
  const readingChars = useMemo(() => (idiom ? Array.from(idiom.chars.trim()) : []), [idiom]);

  // 퀴즈 타일 풀 (4자 또는 도전 모드 6자)
  const allTiles = useMemo<TileItem[]>(() => {
    const base: TileItem[] = answerChars.map((ch, idx) => ({
      id: `ans-${idx}`,
      ch,
      isDecoy: false,
    }));
    if (difficulty === "hard" && idioms.length > 5) {
      const decoys: TileItem[] = [];
      for (let offset = 7; decoys.length < 2 && offset < 60; offset += 11) {
        const other = idioms[(selectedIdx + offset) % idioms.length];
        if (!other) continue;
        for (const c of Array.from(other.hanja)) {
          if (!answerChars.includes(c) && !decoys.some((d) => d.ch === c) && charDict[c]?.glyph) {
            decoys.push({ id: `dec-${decoys.length}`, ch: c, isDecoy: true });
            break;
          }
        }
      }
      return shuffleTiles([...base, ...decoys], idiom.no + shuffleSeed * 7);
    }
    return shuffleTiles(base, idiom.no + shuffleSeed * 7);
  }, [answerChars, difficulty, idioms, selectedIdx, charDict, idiom?.no, shuffleSeed]);

  // 아직 빈칸에 놓이지 않은 트레이 타일들
  const placedIds = useMemo(() => new Set(slots.filter(Boolean).map((t) => t!.id)), [slots]);
  const trayTiles = useMemo(() => allTiles.filter((t) => !placedIds.has(t.id)), [allTiles, placedIds]);

  // 채점 결과
  const allFilled = slots.every((s) => s !== null);
  const slotResults = useMemo(() => {
    return slots.map((s, idx) => (s ? s.ch === answerChars[idx] : null));
  }, [slots, answerChars]);
  const isQuizSolved = allFilled && slotResults.every((r) => r === true);
  const isCompleted = revealedAnswer || isQuizSolved;
  const isMarkedDone = idiom ? solvedNos.includes(idiom.no) : false;

  // 정답 맞추면 자동으로 완료 도장 저장
  useEffect(() => {
    if (!isQuizSolved || !idiom) return;
    setSolvedNos((prev) => {
      if (prev.includes(idiom.no)) return prev;
      const next = [...prev, idiom.no];
      try {
        localStorage.setItem(SOLVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [isQuizSolved, idiom]);

  // 5단계 자동 변신 재생 타이머
  useEffect(() => {
    if (!autoMorph) return;
    let dir = 1;
    let cur = morphValue;
    const timer = window.setInterval(() => {
      cur += dir * 2;
      if (cur >= 100) {
        cur = 100;
        dir = -1;
      } else if (cur <= 0) {
        cur = 0;
        dir = 1;
      }
      setMorphValue(cur);
    }, 55);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoMorph]);

  const markCharMastered = (ch: string) => {
    setMasteredChars((prev) => {
      if (prev.includes(ch)) return prev;
      const next = [...prev, ch];
      try {
        localStorage.setItem(MASTERED_CHARS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // 사자성어 전환
  const selectIdiom = (idx: number) => {
    const safeIdx = ((idx % total) + total) % total;
    setSelectedIdx(safeIdx);
    setSlots([null, null, null, null]);
    setDraggedTile(null);
    setDragOverSlot(null);
    setShowReadingHint(false);
    setShowHunHint(false);
    setRevealedAnswer(false);
    setFlippedCardIndices({});
    setActiveCharPos(0);
    setCharStep(1);
    setShowChart540(false);
    setMorphValue(0);
    setAutoMorph(false);
    setReverseFlipped(false);
    setShowListModal(false);
    if (typeof window !== "undefined" && idioms[safeIdx]) {
      window.history.replaceState(null, "", `#no-${idioms[safeIdx].no}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // 타일 놓기 (드래그 앤 드롭 & 클릭 공용)
  const placeTileInSlot = (tile: TileItem, targetSlot: number, fromSlot: number | null) => {
    setSlots((prev) => {
      const next = [...prev];
      if (fromSlot !== null) {
        // 빈칸 ↔ 빈칸 자리 바꾸기(스왑)
        const existing = next[targetSlot];
        next[targetSlot] = tile;
        next[fromSlot] = existing;
      } else {
        // 트레이에서 빈칸으로 넣기
        next[targetSlot] = tile;
      }
      return next;
    });
  };

  const handleTrayTileClick = (tile: TileItem) => {
    const firstEmpty = slots.findIndex((s) => s === null);
    if (firstEmpty === -1) return;
    placeTileInSlot(tile, firstEmpty, null);
  };

  const handleSlotClick = (slotIdx: number) => {
    if (!slots[slotIdx]) return;
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      return next;
    });
  };

  const resetQuiz = () => {
    setSlots([null, null, null, null]);
    setRevealedAnswer(false);
    setShuffleSeed((s) => s + 1);
  };

  const selectStudyChar = (pos: number) => {
    setActiveCharPos(pos);
    setCharStep(1);
    setShowChart540(false);
    setMorphValue(0);
    setAutoMorph(false);
    setReverseFlipped(false);
    if (typeof window !== "undefined") {
      const el = document.getElementById("char-buildup-section");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // 카테고리 목록 (365 진도표 필터용)
  const categories = useMemo(() => {
    const set = new Set<string>();
    idioms.forEach((it) => {
      if (it.category) set.add(it.category);
    });
    return ["전체", ...Array.from(set)];
  }, [idioms]);

  const filteredIdioms = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return idioms.filter((it) => {
      if (listCategory !== "전체" && it.category !== listCategory) return false;
      if (!q) return true;
      return (
        it.hanja.includes(q) ||
        it.chars.toLowerCase().includes(q) ||
        it.meaning.toLowerCase().includes(q) ||
        it.detail.toLowerCase().includes(q) ||
        String(it.no) === q
      );
    });
  }, [idioms, listCategory, listSearch]);

  if (!idiom) return null;

  const activeChar = answerChars[activeCharPos] || "";
  const activeReading = readingChars[activeCharPos] || "";
  const activeDetail = charDict[activeChar] || null;
  const activeRad540 = activeDetail?.radNum ? rad540Map[String(activeDetail.radNum)] : null;
  const solvedPct = Math.round((solvedNos.length / total) * 100);
  const canShowCharStep = (id: number) => charViewAll || charStep === id;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── 상단 컨트롤 바: 오늘의 성어 · 이전/다음 · 365 진도표 ── */}
      <section className="glass-nature rounded-[24px] sm:rounded-[30px] p-4 sm:p-6 border border-primary/10 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="min-w-[3.75rem] sm:min-w-[4.25rem] h-[3.5rem] sm:h-14 px-1.5 rounded-2xl bg-[#b83a2d] text-[#fdfdfc] flex flex-col items-center justify-center shadow-md shadow-[#b83a2d]/20 shrink-0 rotate-[-3deg]">
              <span className="text-[12px] sm:text-xs font-bold opacity-90 leading-none whitespace-nowrap">
                제 {String(idiom.no).padStart(3, "0")} 편
              </span>
              <span className="text-xl sm:text-2xl font-serif font-black leading-tight mt-0.5">四</span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedIdx === todayIdx ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-primary text-white text-[12px] font-bold">
                    오늘의 자동 사자성어
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectIdiom(todayIdx)}
                    className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-0.5 rounded-full bg-amber-500/15 text-amber-900 text-[12px] font-bold hover:bg-amber-500/25 transition-colors cursor-pointer"
                  >
                    ↺ 오늘의 성어(제 {idioms[todayIdx]?.no}편)로
                  </button>
                )}
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[12px] font-bold">
                  {idiom.category}
                </span>
                {isMarkedDone && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-800 text-[12px] font-bold">
                    ✓ 완료
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-foreground/60 mt-1 font-medium">
                {isCompleted
                  ? `${idiom.hanja} (${idiom.chars}) · ${idiom.no} / ${total}편`
                  : `매일 새벽 5시 자동 변경 · ${idiom.no} / ${total}편 (뜻을 보고 소전 4자를 맞춰보세요!)`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => selectIdiom(selectedIdx - 1)}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/5 hover:bg-primary/10 text-foreground/75 text-xs font-bold active:scale-95 cursor-pointer"
            >
              ◀ 이전
            </button>
            <button
              type="button"
              onClick={() => selectIdiom(selectedIdx + 1)}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/5 hover:bg-primary/10 text-foreground/75 text-xs font-bold active:scale-95 cursor-pointer"
            >
              다음 ▶
            </button>
            <button
              type="button"
              onClick={() => setShowListModal(true)}
              className="px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold active:scale-95 cursor-pointer"
            >
              📚 365 성어표 ({solvedNos.length}/{total})
            </button>
            <Link
              href="/haru-sojeon"
              className="min-h-[44px] md:min-h-0 inline-flex items-center px-3.5 py-2 rounded-xl bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold transition-all"
            >
              篆 하루소전 81자
            </Link>
          </div>
        </div>

        {/* 진도 바 & 카톡 공유 */}
        <div className="mt-4 pt-3.5 border-t border-primary/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex-1 flex items-center gap-3">
            <span className="text-[12px] font-bold text-foreground/50 whitespace-nowrap">
              성어 정복 진도
            </span>
            <div className="flex-1 h-2 rounded-full bg-primary/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-[#b83a2d] rounded-full transition-all duration-500"
                style={{ width: `${solvedPct}%` }}
              />
            </div>
            <span className="text-[12px] font-black text-primary whitespace-nowrap">
              {solvedNos.length} / {total} ({solvedPct}%)
            </span>
          </div>
          <KakaoShareButton
            title={`[거꾸로 소전 사자성어 제${idiom.no}편] 뜻을 보고 소전 4자 맞히기!`}
            text={`문제: "${idiom.meaning}" — 어떤 소전체 사자성어일까요?`}
            url={`/sojeon-idiom#no-${idiom.no}`}
            label="카톡으로 문제 내기"
            compact
          />
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 섹션 1: 거꾸로 사자성어 퀴즈 (뜻이 문제 → 소전 4자 끌어다 넣기!)           */}
      {/* ===================================================================== */}
      <section className="glass-nature rounded-[28px] sm:rounded-[34px] p-5 sm:p-9 border border-primary/10 shadow-sm">
        {/* 상단: 문제 영역 */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] text-xs font-bold mb-3">
            <span>거꾸로 사자성어 퀴즈</span>
            <span>·</span>
            <span>뜻을 보고 소전 4자 완성하기</span>
          </div>

          <div className="max-w-2xl mx-auto p-5 sm:p-7 rounded-3xl bg-white/90 border-2 border-primary/15 shadow-xs">
            <p className="text-xs font-bold text-primary/70 mb-1.5">Q. 이 뜻에 맞는 소전체 사자성어는?</p>
            <h2
              className="text-2xl sm:text-3xl font-serif font-black text-foreground leading-snug"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
            >
              “{idiom.meaning}”
            </h2>
            <p className="text-sm sm:text-base text-foreground/65 mt-2 leading-relaxed">
              {idiom.detail}
            </p>
          </div>
        </div>

        {/* 보조 도구: 소전↔해서 전환 · 힌트 · 난이도 */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
          <button
            type="button"
            onClick={() => setQuizDisplayMode((m) => (m === "seal" ? "kaishu" : "seal"))}
            className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-full text-xs font-bold transition-all cursor-pointer active:scale-95 ${
              quizDisplayMode === "kaishu"
                ? "bg-primary text-white shadow-sm"
                : "bg-[#b83a2d]/10 text-[#9c2f24] hover:bg-[#b83a2d]/20"
            }`}
          >
            {quizDisplayMode === "seal" ? "🔄 해서체로 변환해 보기" : "🔄 다시 소전체로 보기"}
          </button>

          <button
            type="button"
            onClick={() => setShowHunHint((v) => !v)}
            className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              showHunHint ? "bg-amber-600 text-white" : "bg-amber-500/15 text-amber-900 hover:bg-amber-500/25"
            }`}
          >
            💡 {showHunHint ? "훈 힌트 숨기기" : "글자 뜻(훈) 힌트"}
          </button>

          <button
            type="button"
            onClick={() => setShowReadingHint((v) => !v)}
            className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
              showReadingHint ? "bg-primary text-white" : "bg-primary/10 text-primary hover:bg-primary/20"
            }`}
          >
            🔊 {showReadingHint ? "음 힌트 숨기기" : "소리(음) 힌트"}
          </button>

          <div className="inline-flex rounded-full bg-foreground/5 p-0.5 text-[12px] font-bold">
            <button
              type="button"
              onClick={() => {
                setDifficulty("basic");
                setSlots([null, null, null, null]);
              }}
              className={`px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full cursor-pointer transition-all ${
                difficulty === "basic" ? "bg-white text-foreground shadow-xs" : "text-foreground/50"
              }`}
            >
              기본 4자
            </button>
            <button
              type="button"
              onClick={() => {
                setDifficulty("hard");
                setSlots([null, null, null, null]);
              }}
              className={`px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full cursor-pointer transition-all ${
                difficulty === "hard" ? "bg-[#b83a2d] text-white shadow-xs" : "text-foreground/50"
              }`}
            >
              도전 6자
            </button>
          </div>
        </div>

        {/* 4칸 빈칸 보드 (Drag & Drop + 터치 빼기) */}
        <div className="max-w-xl mx-auto">
          <p className="text-center text-xs text-foreground/50 font-semibold mb-3">
            아래 소전체 조각을 빈칸으로 <strong>끌어다 놓거나(드래그)</strong>, <strong>톡 눌러서</strong> 순서대로 채워 넣으세요!
          </p>

          <div className="grid grid-cols-4 gap-2 sm:gap-4">
            {[0, 1, 2, 3].map((slotIdx) => {
              const placed = slots[slotIdx];
              const isOver = dragOverSlot === slotIdx;
              const check = allFilled ? slotResults[slotIdx] : null;
              const targetChar = answerChars[slotIdx];
              const targetDetail = charDict[targetChar];
              const targetShortHun = targetDetail?.hun ? targetDetail.hun.split(",")[0].split(" ")[0] : "";

              let boxBorder = "border-dashed border-primary/30 bg-primary/[0.02]";
              if (isOver) {
                boxBorder = "border-solid border-[#b83a2d] bg-[#b83a2d]/10 scale-[1.03]";
              } else if (placed && check === true) {
                boxBorder = "border-solid border-emerald-600 ring-3 ring-emerald-500/20";
              } else if (placed && check === false) {
                boxBorder = "border-solid border-rose-500 ring-3 ring-rose-500/20";
              } else if (placed) {
                boxBorder = "border-solid border-primary/50 shadow-sm";
              }

              return (
                <div key={slotIdx} className="flex flex-col items-center gap-1.5">
                  <div
                    draggable={Boolean(placed && !isQuizSolved)}
                    onDragStart={() => {
                      if (placed && !isQuizSolved) {
                        setDraggedTile({ tile: placed, fromSlot: slotIdx });
                      }
                    }}
                    onDragEnd={() => {
                      setDraggedTile(null);
                      setDragOverSlot(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverSlot(slotIdx);
                    }}
                    onDragLeave={() => {
                      if (dragOverSlot === slotIdx) setDragOverSlot(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverSlot(null);
                      if (draggedTile && !isQuizSolved) {
                        placeTileInSlot(draggedTile.tile, slotIdx, draggedTile.fromSlot);
                        setDraggedTile(null);
                      }
                    }}
                    onClick={() => {
                      if (!isQuizSolved) handleSlotClick(slotIdx);
                    }}
                    title={placed ? "클릭하면 아래로 돌아갑니다" : `${slotIdx + 1}번째 빈칸`}
                    className={`w-full aspect-square rounded-2xl sm:rounded-3xl border-2 flex items-center justify-center relative transition-all select-none ${
                      placed && !isQuizSolved ? "cursor-pointer active:scale-95" : ""
                    } ${boxBorder}`}
                    style={placed ? HANJI_GRID_STYLE : undefined}
                  >
                    {placed ? (
                      quizDisplayMode === "seal" && charDict[placed.ch]?.glyph ? (
                        <SealGlyph
                          glyph={charDict[placed.ch].glyph}
                          label={`${slotIdx + 1}번째 소전체`}
                          size={58}
                          className="sm:scale-125"
                        />
                      ) : (
                        <span
                          className="text-4xl sm:text-5xl font-bold text-foreground"
                          style={KAISHU_FONT_STYLE}
                        >
                          {placed.ch}
                        </span>
                      )
                    ) : (
                      <div className="flex flex-col items-center text-foreground/30">
                        <span className="text-lg sm:text-xl font-black">{slotIdx + 1}</span>
                        <span className="text-[12px] font-bold hidden sm:inline">여기에 놓기</span>
                      </div>
                    )}

                    {/* 칸 번호 & 정답/오답 표시 */}
                    <span className="absolute top-1.5 left-2 text-[12px] font-black text-foreground/35">
                      {slotIdx + 1}
                    </span>
                    {check === true && (
                      <span className="absolute top-1 right-1.5 text-xs text-emerald-700 font-black">✓</span>
                    )}
                    {check === false && (
                      <span className="absolute top-1 right-1.5 text-xs text-rose-600 font-black">✕</span>
                    )}
                  </div>

                  {/* 각 칸 아래 힌트 */}
                  <div className="min-h-[20px] text-center leading-tight">
                    {showReadingHint && (
                      <span className="inline-block px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[12px] font-black mr-1">
                        {readingChars[slotIdx]}
                      </span>
                    )}
                    {showHunHint && targetShortHun && (
                      <span className="inline-block text-[12px] font-bold text-amber-900">
                        {targetShortHun}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4칸 채워졌을 때 판정 피드백 */}
          {allFilled && !isQuizSolved && (
            <div className="mt-4 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-center text-sm text-rose-900">
              <p className="font-bold">
                조금만 더 맞춰 볼까요?{" "}
                {slotResults
                  .map((ok, i) => (ok ? null : `${i + 1}번째`))
                  .filter(Boolean)
                  .join(", ")}{" "}
                칸의 소전체를 다시 살펴보세요!
              </p>
              <p className="text-xs text-rose-800/75 mt-1">
                틀린 칸(✕)을 누르면 다시 아래로 내려가고, 칸끼리 끌어다 자리를 바꿀 수도 있습니다.
              </p>
            </div>
          )}

          {isQuizSolved && (
            <div className="mt-5 p-5 rounded-3xl bg-emerald-600/10 border-2 border-emerald-600/30 text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#b83a2d] text-white text-xs font-black">
                <span>💮 정답 완성 · 完</span>
              </div>
              <div className="text-2xl sm:text-3xl font-serif font-black text-foreground" style={KAISHU_FONT_STYLE}>
                {idiom.hanja}{" "}
                <span className="text-lg sm:text-xl text-primary font-bold">({idiom.chars})</span>
              </div>
              <p className="text-sm text-emerald-950/80">
                훌륭합니다! 아래에서 소전 ↔ 해서를 자유롭게 바꿔 보고, 한 글자씩 깊이 깨우쳐 보세요.
              </p>
            </div>
          )}

          {/* 아래쪽: 섞여 있는 소전체 타일 트레이 */}
          {!isQuizSolved && (
            <div className="mt-6 p-4 sm:p-5 rounded-3xl bg-primary/[0.03] border border-primary/10">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-foreground/60">
                  🧩 소전체 조각 ({trayTiles.length}자 남음)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={resetQuiz}
                    className="min-h-[44px] inline-flex items-center px-2 -mx-2 text-xs font-bold text-foreground/55 hover:text-primary cursor-pointer"
                  >
                    ↺ 다시 섞기
                  </button>
                  <span className="text-foreground/20">|</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedAnswer(true);
                      setSlots(
                        answerChars.map((ch, idx) => ({
                          id: `ans-${idx}`,
                          ch,
                          isDecoy: false,
                        }))
                      );
                    }}
                    className="min-h-[44px] inline-flex items-center px-2 -mx-2 text-xs font-bold text-primary/70 hover:text-primary cursor-pointer"
                  >
                    정답 바로 보기
                  </button>
                </div>
              </div>

              {loadingDict ? (
                <div className="py-8 text-center text-xs text-foreground/45 animate-pulse">
                  소전체 글꼴을 불러오고 있습니다...
                </div>
              ) : trayTiles.length === 0 ? (
                <p className="py-4 text-center text-xs text-foreground/45">
                  모든 조각을 빈칸에 올렸습니다. 위 칸을 누르면 다시 내려옵니다.
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3.5">
                  {trayTiles.map((tile) => {
                    const detail = charDict[tile.ch];
                    return (
                      <button
                        key={tile.id}
                        type="button"
                        draggable
                        onDragStart={() => setDraggedTile({ tile, fromSlot: null })}
                        onDragEnd={() => {
                          setDraggedTile(null);
                          setDragOverSlot(null);
                        }}
                        onClick={() => handleTrayTileClick(tile)}
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl border-2 border-[#b83a2d]/25 hover:border-[#b83a2d] shadow-sm hover:shadow-md flex flex-col items-center justify-center transition-all active:scale-95 cursor-grab active:cursor-grabbing relative"
                        style={HANJI_GRID_STYLE}
                        title="끌어서 위 빈칸에 놓거나 클릭하세요"
                      >
                        {quizDisplayMode === "seal" && detail?.glyph ? (
                          <SealGlyph glyph={detail.glyph} label="소전체 조각" size={64} />
                        ) : (
                          <span
                            className="text-4xl sm:text-5xl font-bold text-foreground"
                            style={KAISHU_FONT_STYLE}
                          >
                            {tile.ch}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 섹션 2: 소전체 ↔ 해서체 자유 변환 보드 (완성 후 자동 오픈!)               */}
      {/* ===================================================================== */}
      {isCompleted && !loadingDict && (
        <section className="glass-nature rounded-[28px] sm:rounded-[34px] p-5 sm:p-9 border border-primary/10 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <span className="text-[12px] font-black tracking-widest text-primary uppercase">
                SEAL ↔ KAISHU CONVERTER
              </span>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-foreground mt-0.5">
                소전체 ↔ 해서체 자유 변환 대조
              </h3>
            </div>

            {/* 전체 변환 버튼 4종 */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["both", "나란히 보기"],
                  ["seal", "소전체만"],
                  ["kaishu", "해서체만"],
                  ["overlay", "겹쳐 보기"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setBoardView(mode);
                    setFlippedCardIndices({});
                  }}
                  className={`px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    boardView === mode
                      ? "bg-primary text-white shadow-xs"
                      : "bg-primary/10 text-primary hover:bg-primary/20"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {answerChars.map((ch, idx) => {
              const d = charDict[ch];
              const isFlipped = Boolean(flippedCardIndices[idx]);
              const isSelectedStudy = activeCharPos === idx;
              const isMastered = masteredChars.includes(ch);

              // 개별 클릭 시 소전 ↔ 해서 토글
              const effectiveMode =
                boardView === "seal"
                  ? isFlipped
                    ? "kaishu"
                    : "seal"
                  : boardView === "kaishu"
                  ? isFlipped
                    ? "seal"
                    : "kaishu"
                  : boardView;

              return (
                <div
                  key={`${ch}-${idx}`}
                  className={`rounded-3xl p-4 border-2 bg-white/90 flex flex-col items-center text-center transition-all ${
                    isSelectedStudy ? "border-primary shadow-md" : "border-primary/12"
                  }`}
                >
                  <div className="w-full flex items-center justify-between text-[12px] font-bold mb-2">
                    <span className="text-foreground/45">{idx + 1}번째</span>
                    {isMastered && <span className="text-emerald-700 font-black">✓ 학습함</span>}
                  </div>

                  {/* 클릭하면 소전 ↔ 해서 뒤집히는 글자 창 */}
                  <button
                    type="button"
                    onClick={() =>
                      setFlippedCardIndices((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                    className="w-full flex flex-col items-center gap-2 cursor-pointer group"
                    title="누르면 소전 ↔ 해서를 바꿔 봅니다"
                  >
                    {effectiveMode === "both" ? (
                      <div className="flex items-center justify-center gap-2.5 w-full">
                        <div
                          className="w-16 h-16 rounded-2xl border border-[#b83a2d]/20 flex items-center justify-center shrink-0"
                          style={HANJI_GRID_STYLE}
                        >
                          <SealGlyph glyph={d?.glyph || null} label={ch} size={50} />
                        </div>
                        <span className="text-xs font-black text-foreground/30">↔</span>
                        <div className="w-16 h-16 rounded-2xl border border-primary/15 bg-white flex items-center justify-center shrink-0">
                          <span className="text-4xl font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                            {ch}
                          </span>
                        </div>
                      </div>
                    ) : effectiveMode === "overlay" ? (
                      <div
                        className="w-24 h-24 rounded-2xl border border-[#b83a2d]/25 relative flex items-center justify-center"
                        style={HANJI_GRID_STYLE}
                      >
                        <div className="absolute inset-0 flex items-center justify-center opacity-55">
                          <SealGlyph glyph={d?.glyph || null} label={ch} size={74} tone="seal-red" />
                        </div>
                        <span
                          className="relative text-6xl font-bold text-foreground/65 leading-none"
                          style={KAISHU_FONT_STYLE}
                        >
                          {ch}
                        </span>
                      </div>
                    ) : effectiveMode === "seal" ? (
                      <div
                        className="w-24 h-24 rounded-2xl border border-[#b83a2d]/25 flex items-center justify-center"
                        style={HANJI_GRID_STYLE}
                      >
                        <SealGlyph glyph={d?.glyph || null} label={ch} size={74} />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-2xl border border-primary/20 bg-white flex items-center justify-center">
                        <span className="text-6xl font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                          {ch}
                        </span>
                      </div>
                    )}
                  </button>

                  <div className="mt-3">
                    <div className="text-base font-serif font-black text-primary">
                      {readingChars[idx]}
                    </div>
                    <div className="text-xs text-foreground/65 font-medium mt-0.5 line-clamp-1">
                      {d?.hun || ch}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => selectStudyChar(idx)}
                    className={`mt-3 min-h-[44px] md:min-h-0 inline-flex items-center w-full py-2 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                      isSelectedStudy
                        ? "bg-primary text-white"
                        : "bg-primary/10 hover:bg-primary/20 text-primary"
                    }`}
                  >
                    {isSelectedStudy ? "📖 아래서 공부 중" : "🔍 한 자 깊이 공부"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* 섹션 3: 한 글자 한 글자 「하루소전」 스타일 순차적 6단계 빌드업 학습       */}
      {/* ===================================================================== */}
      {isCompleted && !loadingDict && activeDetail && (
        <section
          id="char-buildup-section"
          className="glass-nature rounded-[28px] sm:rounded-[34px] p-5 sm:p-9 border border-primary/10 shadow-sm scroll-mt-24 space-y-6"
        >
          {/* 헤더 + 4글자 탭 */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-primary/10 pb-5">
            <div>
              <span className="inline-block px-3 py-0.5 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] text-[12px] font-black mb-2">
                한 글자씩 스스로 깨우치기 · 순차 빌드업
              </span>
              <h3 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
                「{activeChar} ({activeDetail.hun})」 6단계 깊이 공부
              </h3>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {answerChars.map((ch, idx) => {
                const active = idx === activeCharPos;
                const done = masteredChars.includes(ch);
                return (
                  <button
                    key={`${ch}-tab-${idx}`}
                    type="button"
                    onClick={() => selectStudyChar(idx)}
                    className={`px-3.5 py-2 rounded-2xl text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                      active
                        ? "bg-primary text-white shadow-md shadow-primary/20"
                        : "bg-white border border-primary/15 text-foreground/75 hover:border-primary/40"
                    }`}
                  >
                    <span className="text-base font-bold" style={KAISHU_FONT_STYLE}>
                      {ch}
                    </span>
                    <span className="text-xs opacity-80">{readingChars[idx]}</span>
                    {done && <span className="text-[12px]">✓</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 6단계 스텝 네비게이션 + 한눈에 보기 토글 */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {!charViewAll ? (
              <ScrollHintRow innerClassName="flex items-center gap-1.5 pb-1" fadeColor="#ffffff">
                {CHAR_STEPS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setCharStep(s.id);
                      setAutoMorph(false);
                    }}
                    className={`px-3 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      charStep === s.id
                        ? "bg-[#b83a2d] text-white shadow-xs"
                        : charStep > s.id
                        ? "bg-primary/12 text-primary"
                        : "bg-white border border-primary/10 text-foreground/55"
                    }`}
                  >
                    {s.short}
                  </button>
                ))}
              </ScrollHintRow>
            ) : (
              <span className="text-xs font-bold text-primary">📜 6단계를 한눈에 펼쳐 보고 있습니다</span>
            )}

            <button
              type="button"
              onClick={() => setCharViewAll((v) => !v)}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-[12px] font-bold cursor-pointer"
            >
              {charViewAll ? "📑 단계별로 하나씩" : "📜 6단계 한눈에 보기"}
            </button>
          </div>

          {/* STEP 1: 소전체 관찰 */}
          {canShowCharStep(1) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 text-center space-y-4">
              <span className="text-xs font-black text-[#9c2f24]">STEP 1 · 소전체 모양 관찰하기</span>
              <p className="text-xs sm:text-sm text-foreground/60">
                사자성어 <strong>{idiom.chars}</strong>의 {activeCharPos + 1}번째 글자 소전체입니다. 어떤 그림이나 부호가 숨어 있는지 먼저 살펴보세요.
              </p>
              <div className="flex justify-center">
                <div
                  className="w-44 h-44 sm:w-52 sm:h-52 rounded-3xl border-2 border-[#b83a2d]/25 flex items-center justify-center relative shadow-inner"
                  style={HANJI_GRID_STYLE}
                >
                  <SealGlyph glyph={activeDetail.glyph} label={activeChar} size={142} />
                  {activeDetail.sealNote && (
                    <span className="absolute bottom-2 inset-x-2 text-[12px] text-[#9c2f24]/75 font-bold">
                      {activeDetail.sealNote}
                    </span>
                  )}
                </div>
              </div>
              {!charViewAll && (
                <button
                  type="button"
                  onClick={() => setCharStep(2)}
                  className="px-6 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer active:scale-95"
                >
                  해서 · 훈음으로 변환하기 →
                </button>
              )}
            </div>
          )}

          {/* STEP 2: 해서·훈음 변환 */}
          {canShowCharStep(2) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 text-center space-y-5">
              <span className="text-xs font-black text-primary">STEP 2 · 해서(楷書)와 훈음 확인</span>
              <div className="flex items-center justify-center gap-4 sm:gap-8">
                <div
                  className="w-32 h-32 sm:w-40 sm:h-40 rounded-3xl border-2 border-[#b83a2d]/20 flex items-center justify-center"
                  style={HANJI_GRID_STYLE}
                >
                  <SealGlyph glyph={activeDetail.glyph} label={activeChar} size={108} />
                </div>
                <span className="text-2xl font-black text-primary">➔</span>
                <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-3xl border-2 border-primary/20 bg-white flex items-center justify-center">
                  <span className="text-6xl sm:text-7xl font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                    {activeChar}
                  </span>
                </div>
              </div>
              <div className="max-w-md mx-auto p-4 rounded-2xl bg-primary/[0.04] border border-primary/10">
                <div className="text-lg sm:text-xl font-serif font-black text-primary">
                  {activeDetail.hun}
                </div>
                <p className="text-xs sm:text-sm text-foreground/65 mt-1">
                  「{idiom.hanja}({idiom.chars})」에서 <strong>{activeCharPos + 1}번째({activeReading})</strong> 자리를 맡고 있습니다.
                </p>
              </div>
              {!charViewAll && (
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCharStep(1)}
                    className="px-4 py-2.5 rounded-full bg-foreground/5 text-foreground/70 text-xs font-bold cursor-pointer"
                  >
                    ← 이전
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharStep(3)}
                    className="px-6 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    소전 자형 분해하기 →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: 최선생 분해코드 & 설문 자형 분해 */}
          {canShowCharStep(3) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 space-y-5">
              <div className="text-center">
                <span className="text-xs font-black text-amber-900">
                  STEP 3 · 자형 분해 (최선생 분해코드 & 설문해자 구성)
                </span>
                <p className="text-xs sm:text-sm text-foreground/60 mt-1">
                  소전체 조각을 쪼개면 글자 속에 담긴 원래 뜻의 재료가 보입니다.
                </p>
              </div>

              {/* 조각 분해 수식 */}
              <div className="flex flex-wrap items-center justify-center gap-3 p-4 rounded-2xl bg-[#faf6ee]/85 border border-secondary/25">
                {activeDetail.parts.map((part, pi) => (
                  <React.Fragment key={`${part.ch}-${pi}`}>
                    {pi > 0 && <span className="text-xl font-black text-[#b83a2d]">+</span>}
                    <div className="flex flex-col items-center bg-white rounded-2xl p-3 border border-primary/12 min-w-[104px] shadow-xs">
                      <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary mb-1.5">
                        {part.role}
                      </span>
                      <div
                        className="w-14 h-14 rounded-xl border border-[#b83a2d]/20 flex items-center justify-center mb-1.5"
                        style={HANJI_GRID_STYLE}
                      >
                        {part.glyph ? (
                          <SealGlyph glyph={part.glyph} label={part.ch} size={42} />
                        ) : (
                          <span className="text-xl font-bold text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                            {part.ch}
                          </span>
                        )}
                      </div>
                      <span className="text-base font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                        {part.ch}
                      </span>
                      <span className="text-[12px] text-foreground/60 font-medium line-clamp-1">
                        {part.hun}
                      </span>
                    </div>
                  </React.Fragment>
                ))}
                <span className="text-xl font-black text-primary">=</span>
                <div className="flex flex-col items-center bg-primary/5 rounded-2xl p-3 border-2 border-primary/25 min-w-[104px]">
                  <span className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-[#b83a2d] text-white mb-1.5">
                    완성 소전
                  </span>
                  <div
                    className="w-14 h-14 rounded-xl border border-[#b83a2d]/25 flex items-center justify-center mb-1.5"
                    style={HANJI_GRID_STYLE}
                  >
                    <SealGlyph glyph={activeDetail.glyph} label={activeChar} size={42} />
                  </div>
                  <span className="text-base font-bold text-primary" style={KAISHU_FONT_STYLE}>
                    {activeChar}
                  </span>
                  <span className="text-[12px] text-foreground/60 font-medium line-clamp-1">
                    {activeDetail.hun.split(",")[0]}
                  </span>
                </div>
              </div>

              {/* 하루소전 81자 연결 배지 + 540부수 분해표 */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {activeDetail.haruNo && (
                  <Link
                    href={`/haru-sojeon#no-${activeDetail.haruNo}`}
                    className="px-4 py-2 rounded-xl bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold transition-all"
                  >
                    🌟 기초자 81 해당! 하루소전 제{activeDetail.haruNo}강에서 더 깊이 보기 →
                  </Link>
                )}
                {activeRad540 && (
                  <button
                    type="button"
                    onClick={() => setShowChart540((v) => !v)}
                    className="px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold cursor-pointer"
                  >
                    {showChart540
                      ? "▾ 540부수 원본 분해표 닫기"
                      : `▸ 540부수 원본 분해표 (부수 ${String(activeRad540.num).padStart(3, "0")} ${activeRad540.ch})`}
                  </button>
                )}
              </div>

              {showChart540 && activeRad540 && (
                <figure>
                  <div className="overflow-x-auto rounded-2xl bg-[#f4f0e8] p-2.5 border border-primary/15">
                    <div
                      role="img"
                      aria-label={`${activeRad540.ch} 자형 분해표`}
                      className="w-full min-w-[480px] bg-no-repeat bg-[length:100%_auto]"
                      style={{
                        aspectRatio: `${activeRad540.w} / ${activeRad540.h}`,
                        backgroundImage: `url(${SOJEON_CHART_BASE}${String(activeRad540.sheet).padStart(2, "0")}.webp)`,
                        backgroundPosition: `0 ${
                          activeRad540.sheetH > activeRad540.h
                            ? (activeRad540.sy / (activeRad540.sheetH - activeRad540.h)) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <figcaption className="text-[12px] text-foreground/45 mt-1 text-right">
                    최규화, 『설문해자 540부수의 자형 분해』 {activeRad540.page}쪽 · 부수 {activeRad540.num} {activeRad540.ch}
                  </figcaption>
                </figure>
              )}

              {!charViewAll && (
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCharStep(2)}
                    className="px-4 py-2.5 rounded-full bg-foreground/5 text-foreground/70 text-xs font-bold cursor-pointer"
                  >
                    ← 이전
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharStep(4)}
                    className="px-6 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    기본 의미로 뜻 연결하기 →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: 기본 자형 의미 & 뜻 연결 */}
          {canShowCharStep(4) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 space-y-5">
              <div className="text-center">
                <span className="text-xs font-black text-emerald-900">
                  STEP 4 · 최선생 기본자형 재료와 뜻의 발전
                </span>
              </div>

              {activeDetail.basicLeaves.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeDetail.basicLeaves.map((leaf, li) => (
                    <div
                      key={`${leaf.code}-${li}`}
                      className="p-3.5 rounded-2xl bg-[#faf6ee]/70 border border-primary/10 flex items-start gap-3"
                    >
                      <div
                        className="w-12 h-12 rounded-xl border border-[#b83a2d]/20 flex items-center justify-center shrink-0"
                        style={HANJI_GRID_STYLE}
                      >
                        {leaf.glyph ? (
                          <SealGlyph glyph={leaf.glyph} label={leaf.code} size={36} />
                        ) : (
                          <span className="text-lg font-bold text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                            {leaf.code}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-base font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                            {leaf.code}
                          </span>
                          <span className="text-xs font-bold text-primary">{leaf.hun}</span>
                          {leaf.haruNo && (
                            <Link
                              href={`/haru-sojeon#no-${leaf.haruNo}`}
                              className="text-[12px] font-bold px-2 py-0.5 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] hover:underline"
                            >
                              제{leaf.haruNo}강 ↗
                            </Link>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {leaf.meanings.map((m, mi) => (
                            <span
                              key={mi}
                              className="px-2 py-0.5 rounded-full bg-white border border-[#b83a2d]/20 text-[12px] font-bold text-[#9c2f24]"
                            >
                              #{m}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 의미 발전 단계 */}
              <div className="space-y-2.5">
                {activeDetail.storySteps.map((st, si) => (
                  <div
                    key={si}
                    className="p-4 rounded-2xl bg-primary/[0.04] border-l-4 border-primary/40 text-sm text-foreground/85 leading-relaxed"
                  >
                    <span className="font-black text-primary mr-1.5">{si + 1}.</span>
                    {st}
                  </div>
                ))}
              </div>

              {!charViewAll && (
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCharStep(3)}
                    className="px-4 py-2.5 rounded-full bg-foreground/5 text-foreground/70 text-xs font-bold cursor-pointer"
                  >
                    ← 이전
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharStep(5)}
                    className="px-6 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    소전 ↔ 해서 겹쳐 보며 연상하기 →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 5: 소전 ↔ 해서 겹쳐 보기 연상 훈련 */}
          {canShowCharStep(5) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 text-center space-y-5">
              <span className="text-xs font-black text-[#9c2f24]">
                STEP 5 · 소전 ↔ 해서 겹쳐 보기 (해서를 보면 소전이 떠오르게!)
              </span>

              <div className="flex justify-center">
                <div
                  className="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl border-2 border-[#b83a2d]/25 relative flex items-center justify-center overflow-hidden shadow-inner"
                  style={HANJI_GRID_STYLE}
                >
                  <div
                    className="absolute inset-0 flex items-center justify-center"
                    style={{ opacity: Math.max(0, 1 - morphValue / 100) }}
                  >
                    <SealGlyph
                      glyph={activeDetail.glyph}
                      label={activeChar}
                      size={152}
                      tone={morphValue > 12 && morphValue < 88 ? "seal-red" : "ink"}
                    />
                  </div>
                  <div
                    className="absolute inset-0 flex items-center justify-center pointer-events-none"
                    style={{ opacity: morphValue / 100 }}
                  >
                    <span
                      className="text-[136px] sm:text-[152px] font-bold text-foreground leading-none select-none"
                      style={KAISHU_FONT_STYLE}
                    >
                      {activeChar}
                    </span>
                  </div>
                </div>
              </div>

              <div className="max-w-sm mx-auto space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-[#9c2f24]">소전</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={morphValue}
                    onChange={(e) => {
                      setAutoMorph(false);
                      setMorphValue(Number(e.target.value));
                    }}
                    className="w-full accent-[#b83a2d] h-2 cursor-pointer"
                  />
                  <span className="text-xs font-bold text-primary">해서</span>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAutoMorph(false);
                      setMorphValue(50);
                    }}
                    className="px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-xl bg-amber-500/15 text-amber-900 text-xs font-bold cursor-pointer"
                  >
                    👁 겹쳐 보기 (50%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoMorph((v) => !v)}
                    className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      autoMorph ? "bg-rose-600 text-white" : "bg-primary/15 text-primary"
                    }`}
                  >
                    {autoMorph ? "⏸ 멈춤" : "▶ 천천히 자동 변신"}
                  </button>
                </div>
                <p className="text-xs text-foreground/65 bg-primary/[0.04] rounded-xl p-3">
                  💡 {activeDetail.morphHint}
                </p>
              </div>

              {!charViewAll && (
                <div className="flex justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCharStep(4)}
                    className="px-4 py-2.5 rounded-full bg-foreground/5 text-foreground/70 text-xs font-bold cursor-pointer"
                  >
                    ← 이전
                  </button>
                  <button
                    type="button"
                    onClick={() => setCharStep(6)}
                    className="px-6 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    거꾸로 확인하기 →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 6: 해서 → 소전 거꾸로 확인 & 다음 글자로 */}
          {canShowCharStep(6) && (
            <div className="p-5 sm:p-7 rounded-3xl bg-white/80 border border-primary/10 text-center space-y-5">
              <span className="text-xs font-black text-emerald-900">
                STEP 6 · 해서에서 소전으로 거꾸로 떠올려 확인하기
              </span>

              <div className="max-w-xs mx-auto">
                <button
                  type="button"
                  onClick={() => {
                    const next = !reverseFlipped;
                    setReverseFlipped(next);
                    if (next) markCharMastered(activeChar);
                  }}
                  className="w-full p-7 rounded-3xl border-2 border-primary/25 bg-white shadow-sm hover:shadow-md transition-all cursor-pointer active:scale-95 flex flex-col items-center justify-center min-h-[220px]"
                  style={reverseFlipped ? HANJI_GRID_STYLE : undefined}
                >
                  {!reverseFlipped ? (
                    <>
                      <span className="text-[12px] font-bold text-primary/60 mb-2">
                        머릿속에 소전체를 먼저 떠올려 보세요
                      </span>
                      <span className="text-7xl font-bold text-foreground leading-none" style={KAISHU_FONT_STYLE}>
                        {activeChar}
                      </span>
                      <span className="text-sm font-bold text-primary mt-3">{activeDetail.hun}</span>
                      <span className="mt-4 px-3.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold">
                        👆 눌러서 소전체 확인
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-[12px] font-bold text-[#9c2f24] mb-2">정답 소전체 (小篆)</span>
                      <SealGlyph glyph={activeDetail.glyph} label={activeChar} size={120} />
                      <span className="mt-3 px-3 py-1 rounded-full bg-emerald-600/15 text-emerald-800 text-xs font-bold">
                        ✓ 「{activeChar}」 깨우치기 완료!
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* 다음 글자 / 다음 사자성어 이동 */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {activeCharPos < 3 ? (
                  <button
                    type="button"
                    onClick={() => {
                      markCharMastered(activeChar);
                      selectStudyChar(activeCharPos + 1);
                    }}
                    className="px-6 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-md shadow-primary/20 cursor-pointer active:scale-95"
                  >
                    다음 글자 「{answerChars[activeCharPos + 1]} ({readingChars[activeCharPos + 1]})」 공부하기 →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      markCharMastered(activeChar);
                      selectIdiom(selectedIdx + 1);
                    }}
                    className="px-6 py-3 rounded-full bg-[#b83a2d] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#b83a2d]/20 cursor-pointer active:scale-95"
                  >
                    🎉 4글자 모두 완료! 다음 사자성어 도전하기 ▶
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 모달: 365 사자성어 진도표 & 분류별 선택                                  */}
      {/* ===================================================================== */}
      {showListModal && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowListModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[86vh] bg-[#fdfdfc] rounded-[28px] border border-primary/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-6 border-b border-primary/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-serif font-black text-foreground">
                  📚 365 소전 사자성어 진도표
                </h3>
                <p className="text-xs text-foreground/55 mt-0.5">
                  완료 {solvedNos.length}편 / {total}편 · 원하는 사자성어를 눌러 바로 거꾸로 퀴즈에 도전하세요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="w-9 h-9 rounded-full bg-foreground/5 hover:bg-foreground/15 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="px-4 sm:px-6 py-3 border-b border-primary/5 bg-primary/[0.02] space-y-2.5">
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="사자성어 한글(예: 온고지신), 한자, 뜻으로 검색..."
                className="w-full rounded-full bg-white border border-primary/15 px-4 py-2 text-sm outline-none focus:border-primary"
              />
              <ScrollHintRow innerClassName="flex items-center gap-1.5 pb-0.5" fadeColor="#ffffff">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setListCategory(cat)}
                    className={`px-3 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      listCategory === cat
                        ? "bg-primary text-white"
                        : "bg-primary/10 text-primary/80 hover:bg-primary/20"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </ScrollHintRow>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredIdioms.map((it) => {
                const idx = idioms.findIndex((x) => x.no === it.no);
                const done = solvedNos.includes(it.no);
                const isCur = idx === selectedIdx;
                const isToday = idx === todayIdx;
                return (
                  <button
                    key={it.no}
                    type="button"
                    onClick={() => selectIdiom(idx)}
                    className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      isCur
                        ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                        : "border-primary/10 bg-white hover:border-[#b83a2d]/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[12px] font-bold">
                        <span className="text-foreground/45">#{String(it.no).padStart(3, "0")}</span>
                        <span className="text-primary">{it.category}</span>
                        {isToday && (
                          <span className="px-1.5 py-0.2 rounded bg-primary text-white text-[12px]">오늘</span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-foreground mt-0.5 truncate">
                        {done ? `${it.hanja} (${it.chars})` : `「${it.meaning}」`}
                      </div>
                      <div className="text-xs text-foreground/55 truncate mt-0.5">
                        {done ? it.meaning : it.detail}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                        done ? "bg-[#b83a2d] text-white" : "bg-foreground/5 text-foreground/35"
                      }`}
                    >
                      {done ? "完" : "?"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
