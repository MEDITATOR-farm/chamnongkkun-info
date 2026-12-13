"use client";

import React, { useState, useEffect, useMemo } from "react";
import SealGlyph, { SealGlyphData } from "@/components/SealGlyph";
import KakaoShareButton from "@/components/KakaoShareButton";
import ScrollHintRow from "@/components/ScrollHintRow";

export interface HaruPart {
  code: string;
  hun: string;
  kind: string;
  sealDesc: string;
  meanings: string[];
  roleNote: string;
  glyph: SealGlyphData;
}

export interface HaruRelatedChar {
  ch: string;
  hun: string;
  glyph: SealGlyphData;
}

export interface HaruWord {
  hanja: string;
  reading: string;
  meaning: string;
  glyphs: { ch: string; glyph: SealGlyphData }[];
}

export interface HaruChart540 {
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

export interface HaruLesson {
  no: number;
  char: string;
  chars: string[];
  displayKaishu: string;
  isSpecialBeast: boolean;
  hun: string;
  glyph: SealGlyphData;
  secondaryChars: { ch: string; hun: string; glyph: SealGlyphData }[];
  titleImg: string | null;
  decompImg: string | null;
  chart540: HaruChart540 | null;
  summary: string;
  formulaText: string;
  parts: HaruPart[];
  evolutionSteps: string[];
  keywords: string[];
  shuowenNote: string;
  extraNote: string;
  morphHint: string;
  relatedChars: HaruRelatedChar[];
  words: HaruWord[];
}

export interface HaruPrinciples {
  directions: {
    say: string[];
    rows: [string, string, string][];
  };
  intro: string;
  buhoItems: {
    ch: string;
    seal: string;
    hun: string;
    kind: string;
    mean: string[];
    ex: string;
    say: string;
    glyph: SealGlyphData;
  }[];
  yiSummary: { title: string; desc: string }[];
}

export interface HaruSojeonData {
  meta: {
    title: string;
    totalCount: number;
    sourceBaseUrl: string;
    updatedAt: string;
  };
  principles: HaruPrinciples;
  lessons: HaruLesson[];
}

const STEP_LIST = [
  { id: 1, short: "1. 소전", title: "소전체 글자 만나기" },
  { id: 2, short: "2. 해서", title: "해서로 변환하기" },
  { id: 3, short: "3. 분해", title: "최선생 분해코드" },
  { id: 4, short: "4. 의미", title: "분해코드 기본 의미" },
  { id: 5, short: "5. 발전", title: "의미 확대·발전" },
  { id: 6, short: "6. 연상", title: "소전 ↔ 해서 변신" },
  { id: 7, short: "7. 확인", title: "해서 → 소전 거꾸로" },
  { id: 8, short: "8. 확장", title: "이어지는 글자·낱말" },
];

const COMPLETED_STORAGE_KEY = "haru-sojeon-completed-v1";
const SOJEON_CHART_BASE = "https://meditator-farm.github.io/sojeon/bunhae/s/";

// 한국 시간(KST) 기준 오늘의 글자 번호 계산 (매일 자정 자동 변경)
function getTodayLessonIndex(total: number): number {
  const now = new Date();
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kstDay = Math.floor(kstMs / (1000 * 60 * 60 * 24));
  // 2026-01-01 기준 일수 (UTC day 20454)
  const offset = kstDay - 20454;
  return ((offset % total) + total) % total;
}

// 미자격(田) 연습 칸 배경 스타일
const HANJI_GRID_STYLE: React.CSSProperties = {
  backgroundColor: "#faf6ee",
  backgroundImage:
    "linear-gradient(to right, rgba(184, 58, 45, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(184, 58, 45, 0.12) 1px, transparent 1px)",
  backgroundSize: "50% 50%",
};

const KAISHU_FONT_STYLE: React.CSSProperties = {
  fontFamily: '"Noto Serif TC", var(--font-nanum-myeongjo), serif',
};

export default function HaruSojeonClient({ data }: { data: HaruSojeonData }) {
  const { lessons, principles } = data;
  const total = lessons.length;

  const [todayIdx, setTodayIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [step, setStep] = useState(1);
  const [viewAll, setViewAll] = useState(false);

  // 3단계: 540부수 분해표 & 영상 도판 토글
  const [showChart540, setShowChart540] = useState(false);
  const [showVideoImgs, setShowVideoImgs] = useState(false);

  // 6단계: 소전 ↔ 해서 겹쳐보기 슬라이더 (0 = 소전, 100 = 해서)
  const [morphValue, setMorphValue] = useState(0);
  const [autoMorph, setAutoMorph] = useState(false);

  // 7단계: 거꾸로 확인 (퀴즈 / 뒤집기)
  const [checkMode, setCheckMode] = useState<"quiz" | "flip">("quiz");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizSeed, setQuizSeed] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  // 학습 완료 기록 (로컬 저장)
  const [completedNos, setCompletedNos] = useState<number[]>([]);

  // 팝업 (전체 목록 / 분해코드 원리 사전 / 파생 글자 확대)
  const [showListModal, setShowListModal] = useState(false);
  const [listSearch, setListSearch] = useState("");
  const [showPrincipleModal, setShowPrincipleModal] = useState(false);
  const [zoomedRelated, setZoomedRelated] = useState<HaruRelatedChar | null>(null);

  // 초기 로드: 오늘의 글자 + URL 해시(#no-XX) + 학습 완료 기록 불러오기
  useEffect(() => {
    const idx = getTodayLessonIndex(total);
    setTodayIdx(idx);

    const hash = window.location.hash;
    if (hash.startsWith("#no-")) {
      const targetNo = Number(hash.replace("#no-", ""));
      const found = lessons.findIndex((l) => l.no === targetNo);
      if (found >= 0) {
        setSelectedIdx(found);
      } else {
        setSelectedIdx(idx);
      }
    } else {
      setSelectedIdx(idx);
    }

    try {
      const raw = localStorage.getItem(COMPLETED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCompletedNos(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, [lessons, total]);

  const lesson = lessons[selectedIdx] || lessons[0];
  const isCompleted = completedNos.includes(lesson.no);

  // 글자 변경 시 단계별 인터랙션 상태 초기화
  const selectLesson = (idx: number) => {
    const safeIdx = ((idx % total) + total) % total;
    setSelectedIdx(safeIdx);
    setStep(1);
    setShowChart540(false);
    setShowVideoImgs(false);
    setMorphValue(0);
    setAutoMorph(false);
    setQuizChoice(null);
    setIsCardFlipped(false);
    setShowListModal(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#no-${lessons[safeIdx].no}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // 학습 완료 도장 찍기
  const markCompleted = (no: number) => {
    setCompletedNos((prev) => {
      if (prev.includes(no)) return prev;
      const next = [...prev, no];
      try {
        localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // 6단계: 천천히 자동 변신 재생 효과
  useEffect(() => {
    if (!autoMorph) return;
    let direction = 1;
    let current = morphValue;
    const timer = window.setInterval(() => {
      current += direction * 2;
      if (current >= 100) {
        current = 100;
        direction = -1;
      } else if (current <= 0) {
        current = 0;
        direction = 1;
      }
      setMorphValue(current);
    }, 55);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoMorph]);

  // 7단계: 4지선다 퀴즈 보기 생성 (정답 1 + 오답 3)
  const quizOptions = useMemo(() => {
    const candidates = lessons.filter((l) => l.no !== lesson.no && l.glyph !== null);
    const picked: HaruLesson[] = [];
    const base = lesson.no * 13 + quizSeed * 17;
    for (let i = 0; picked.length < 3 && i < candidates.length; i++) {
      const idx = (base + i * 19) % candidates.length;
      const item = candidates[idx];
      if (!picked.some((p) => p.no === item.no)) {
        picked.push(item);
      }
    }
    const all = [lesson, ...picked];
    // 결정적 셔플 (seed에 따라 위치 바뀜)
    const rotated: HaruLesson[] = [];
    const shift = (lesson.no + quizSeed) % 4;
    for (let i = 0; i < all.length; i++) {
      rotated.push(all[(i + shift) % all.length]);
    }
    return rotated;
  }, [lesson, lessons, quizSeed]);

  // 81자 목록 검색 필터
  const filteredLessons = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter(
      (l) =>
        l.displayKaishu.toLowerCase().includes(q) ||
        l.hun.toLowerCase().includes(q) ||
        l.keywords.some((k) => k.toLowerCase().includes(q)) ||
        String(l.no) === q
    );
  }, [lessons, listSearch]);

  const progressPct = Math.round((completedNos.length / total) * 100);
  const canShow = (id: number) => viewAll || step === id;

  const goStep = (nextStep: number) => {
    const clamped = Math.max(1, Math.min(8, nextStep));
    setStep(clamped);
    setAutoMorph(false);
    if (typeof window !== "undefined") {
      const anchor = document.getElementById("haru-stage-top");
      if (anchor) {
        anchor.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── 상단 컨트롤 바: 오늘의 글자 · 이전/다음 · 전체 목록 · 원리 사전 ── */}
      <section className="glass-nature rounded-[24px] sm:rounded-3xl p-4 sm:p-6 border border-primary/10 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* 인주 도장 스타일 배지 */}
            <div className="min-w-[3.75rem] sm:min-w-[4.25rem] h-[3.5rem] sm:h-14 px-1.5 rounded-2xl bg-[#b83a2d] text-[#fdfdfc] flex flex-col items-center justify-center shadow-md shadow-[#b83a2d]/20 shrink-0 rotate-[-3deg]">
              <span className="text-xs sm:text-xs font-bold opacity-90 leading-none whitespace-nowrap">제 {String(lesson.no).padStart(2, "0")} 강</span>
              <span className="text-xl sm:text-2xl font-serif font-black leading-tight mt-0.5" style={KAISHU_FONT_STYLE}>
                {lesson.isSpecialBeast ? "篆" : lesson.char}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedIdx === todayIdx ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-primary text-white text-xs font-bold">
                    오늘의 자동 소전
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectLesson(todayIdx)}
                    className="px-2.5 min-h-[44px] md:min-h-0 inline-flex items-center py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-xs font-bold hover:bg-amber-500/25 transition-colors cursor-pointer"
                  >
                    ↺ 오늘의 글자(제 {lessons[todayIdx]?.no}강)로 돌아가기
                  </button>
                )}
                {isCompleted && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-800 text-xs font-bold">
                    ✓ 학습 완료
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-foreground/55 mt-1 font-medium">
                {step === 1 && !viewAll
                  ? `기본 소전체 81자 체계 (${lesson.no} / ${total}강) · 먼저 소전체를 살펴보세요`
                  : `${lesson.displayKaishu} (${lesson.hun}) · ${lesson.no} / ${total}강`}
              </p>
            </div>
          </div>

          {/* 이전/다음 & 도구 버튼 */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => selectLesson(selectedIdx - 1)}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/5 hover:bg-primary/10 text-foreground/75 text-xs font-bold transition-all active:scale-95 cursor-pointer"
            >
              ◀ 이전
            </button>
            <button
              type="button"
              onClick={() => selectLesson(selectedIdx + 1)}
              className="px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/5 hover:bg-primary/10 text-foreground/75 text-xs font-bold transition-all active:scale-95 cursor-pointer"
            >
              다음 ▶
            </button>
            <button
              type="button"
              onClick={() => setShowListModal(true)}
              className="px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-all active:scale-95 cursor-pointer"
            >
              📚 81자 진도표 ({completedNos.length}/{total})
            </button>
            <button
              type="button"
              onClick={() => setShowPrincipleModal(true)}
              className="px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold transition-all active:scale-95 cursor-pointer"
            >
              🧭 최선생 분해코드 사전
            </button>
          </div>
        </div>

        {/* 전체 진도 바 */}
        <div className="mt-4 pt-3.5 border-t border-primary/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex-1 flex items-center gap-3">
            <span className="t-meta font-bold text-foreground/50 whitespace-nowrap">
              나의 공부 진도
            </span>
            <div className="flex-1 h-2 rounded-full bg-primary/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-[#b83a2d] rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="t-meta font-black text-primary whitespace-nowrap">
              {completedNos.length} / {total} ({progressPct}%)
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 w-full sm:w-auto sm:self-auto">
            <button
              type="button"
              onClick={() => setViewAll((v) => !v)}
              className={`px-3 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full t-meta font-bold transition-all cursor-pointer whitespace-nowrap ${
                viewAll
                  ? "bg-primary text-white shadow-sm"
                  : "bg-foreground/5 text-foreground/65 hover:bg-foreground/10"
              }`}
            >
              {viewAll ? "📑 단계별로 하나씩 보기" : "📜 8단계 한눈에 쭉 보기"}
            </button>
            <KakaoShareButton
              title={`[참농꾼 하루소전 제${lesson.no}강] ${lesson.displayKaishu} (${lesson.hun})`}
              text={`최선생 분해코드로 배우는 하루 한 자 소전체 공부! 오늘의 글자: ${lesson.displayKaishu} (${lesson.hun})`}
              url={`/haru-sojeon#no-${lesson.no}`}
              label="카톡 공유"
              compact
            />
          </div>
        </div>
      </section>

      {/* ── 8단계 진행 네비게이션 바 ── */}
      <div id="haru-stage-top" className="scroll-mt-24">
        {!viewAll && (
          <ScrollHintRow innerClassName="flex items-center gap-1.5 pb-1" fadeColor="#ffffff">
            {STEP_LIST.map((s) => {
              const active = step === s.id;
              const passed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goStep(s.id)}
                  className={`px-3.5 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95 ${
                    active
                      ? "bg-primary text-white shadow-md shadow-primary/20"
                      : passed
                      ? "bg-primary/12 text-primary hover:bg-primary/20"
                      : "bg-white/75 border border-primary/10 text-foreground/55 hover:text-foreground"
                  }`}
                >
                  {s.short}
                </button>
              );
            })}
          </ScrollHintRow>
        )}
      </div>

      {/* ===================================================================== */}
      {/* 1단계: 소전체 글자 하나 만나기                                           */}
      {/* ===================================================================== */}
      {canShow(1) && (
        <section className="glass-nature rounded-3xl p-5 sm:p-9 border border-primary/10 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#b83a2d]/8 text-[#9c2f24] t-meta font-bold mb-4 whitespace-nowrap">
            <span className="t-kicker">STEP 1</span>
            <span className="opacity-30">|</span>
            <span>소전체 글자 만나기</span>
          </div>
          <h2 className="t-h2 text-foreground mb-2">
            먼저 소전체 모양만 가만히 살펴보세요
          </h2>
          <p className="t-caption text-foreground/60 mb-6 max-w-md mx-auto">
            뜻이나 해서를 보기 전에, 선이 어디로 뻗고 어디가 열려 있는지 그림처럼 느껴 보세요.
          </p>

          {/* 커다란 한지 미자격 액자 */}
          <div className="flex justify-center">
            <div
              className="w-52 h-52 sm:w-64 sm:h-64 rounded-3xl border-2 border-[#b83a2d]/25 shadow-inner flex items-center justify-center relative"
              style={HANJI_GRID_STYLE}
            >
              <SealGlyph
                glyph={lesson.glyph}
                label={lesson.displayKaishu}
                size={168}
                fallbackImg={lesson.titleImg}
              />
              <span className="absolute bottom-2.5 right-3 text-xs font-bold text-[#b83a2d]/50 tracking-widest">
                小篆 · 제{String(lesson.no).padStart(2, "0")}강
              </span>
            </div>
          </div>

          {lesson.secondaryChars.length > 0 && (
            <div className="mt-5 flex items-center justify-center gap-3">
              <span className="text-xs text-foreground/50 font-semibold">함께 익히는 짝 소전:</span>
              {lesson.secondaryChars.map((sc) => (
                <div
                  key={sc.ch}
                  className="w-16 h-16 rounded-2xl border border-[#b83a2d]/20 flex items-center justify-center"
                  style={HANJI_GRID_STYLE}
                >
                  <SealGlyph glyph={sc.glyph} label={sc.ch} size={46} />
                </div>
              ))}
            </div>
          )}

          {!viewAll && (
            <div className="mt-8">
              <button
                type="button"
                onClick={() => goStep(2)}
                className="px-7 py-3.5 rounded-full bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 transition-all active:scale-95 cursor-pointer"
              >
                ✨ 해서(楷書)로 변환해 보기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 2단계: 해서로 변환하기                                                   */}
      {/* ===================================================================== */}
      {canShow(2) && (
        <section className="glass-nature rounded-3xl p-5 sm:p-9 border border-primary/10 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-primary/8 text-primary t-meta font-bold mb-4 whitespace-nowrap">
            <span className="t-kicker">STEP 2</span>
            <span className="opacity-30">|</span>
            <span>해서(楷書)로 변환</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground mb-6">
            이 소전체는 오늘날의 「{lesson.displayKaishu}」입니다
          </h2>

          {/* 소전 → 해서 대조 카드 */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-8">
            {/* 소전 */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-bold text-[#9c2f24] tracking-wider">소전체 (小篆)</span>
              <div
                className="w-40 h-40 sm:w-48 sm:h-48 rounded-3xl border-2 border-[#b83a2d]/25 flex items-center justify-center shadow-inner"
                style={HANJI_GRID_STYLE}
              >
                <SealGlyph
                  glyph={lesson.glyph}
                  label={lesson.displayKaishu}
                  size={132}
                  fallbackImg={lesson.titleImg}
                />
              </div>
            </div>

            {/* 변환 화살표 */}
            <div className="flex flex-col items-center text-primary">
              <span className="text-2xl sm:text-3xl font-black rotate-90 sm:rotate-0">➔</span>
              <span className="text-xs font-bold text-foreground/45 mt-1">해서 변환</span>
            </div>

            {/* 해서 */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-bold text-primary tracking-wider">해서체 (楷書)</span>
              <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-3xl border-2 border-primary/25 bg-white flex flex-col items-center justify-center shadow-sm">
                <span
                  className={`${
                    lesson.isSpecialBeast ? "text-3xl sm:text-4xl px-3" : "text-7xl sm:text-8xl"
                  } font-bold text-foreground leading-none`}
                  style={KAISHU_FONT_STYLE}
                >
                  {lesson.isSpecialBeast ? lesson.hun : lesson.displayKaishu}
                </span>
                {lesson.isSpecialBeast && (
                  <span className="text-xs text-foreground/50 mt-2">{lesson.displayKaishu}</span>
                )}
              </div>
            </div>
          </div>

          {/* 훈음 & 핵심 한 줄 */}
          <div className="mt-7 max-w-xl mx-auto p-5 rounded-2xl bg-primary/[0.04] border border-primary/10">
            <div className="text-xl sm:text-2xl font-serif font-black text-primary">
              {lesson.hun}
            </div>
            <p className="text-sm sm:text-base text-foreground/75 mt-2 leading-relaxed">
              {lesson.summary}
            </p>
          </div>

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(1)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(3)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                왜 이런 모양일까? 분해코드 보기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 3단계: 최선생의 분해코드에 맞게 분해하기                                  */}
      {/* ===================================================================== */}
      {canShow(3) && (
        <section className="glass-nature rounded-3xl p-6 sm:p-10 border border-primary/10 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-500/15 text-amber-900 t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 3</span>
              <span className="opacity-30">|</span>
              <span>최선생의 분해코드</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
              소전체를 최선생의 분해코드로 쪼개 보면?
            </h2>
            <p className="text-xs sm:text-sm text-foreground/55 mt-1.5">
              한자는 그림이 아니라 약속된 고유부호와 기초자의 조합입니다.
            </p>
          </div>

          {/* 분해 수식 블록 */}
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 p-5 rounded-3xl bg-[#faf6ee]/80 border border-secondary/25">
            {lesson.parts.map((part, idx) => (
              <React.Fragment key={`${part.code}-${idx}`}>
                {idx > 0 && (
                  <span className="text-2xl font-black text-[#b83a2d]">+</span>
                )}
                <div className="flex flex-col items-center bg-white rounded-2xl p-3.5 sm:p-4 border border-primary/15 shadow-sm min-w-[116px] sm:min-w-[134px]">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary mb-2">
                    {part.kind}
                  </span>
                  <div
                    className="w-16 h-16 rounded-xl border border-[#b83a2d]/20 flex items-center justify-center mb-2"
                    style={HANJI_GRID_STYLE}
                  >
                    {part.glyph ? (
                      <SealGlyph glyph={part.glyph} label={part.code} size={48} />
                    ) : (
                      <span className="text-2xl font-serif font-black text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                        {part.code}
                      </span>
                    )}
                  </div>
                  <div className="text-lg font-serif font-black text-foreground" style={KAISHU_FONT_STYLE}>
                    {part.code}
                  </div>
                  <div className="text-xs font-bold text-foreground/60">{part.hun}</div>
                </div>
              </React.Fragment>
            ))}

            <span className="text-2xl font-black text-primary">=</span>

            {/* 완성 글자 */}
            <div className="flex flex-col items-center bg-primary/5 rounded-2xl p-3.5 sm:p-4 border-2 border-primary/30 min-w-[116px] sm:min-w-[134px]">
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#b83a2d] text-white mb-2">
                완성 소전
              </span>
              <div
                className="w-16 h-16 rounded-xl border border-[#b83a2d]/25 flex items-center justify-center mb-2"
                style={HANJI_GRID_STYLE}
              >
                <SealGlyph
                  glyph={lesson.glyph}
                  label={lesson.displayKaishu}
                  size={48}
                  fallbackImg={lesson.titleImg}
                />
              </div>
              <div className="text-lg font-serif font-black text-primary" style={KAISHU_FONT_STYLE}>
                {lesson.isSpecialBeast ? lesson.hun : lesson.displayKaishu}
              </div>
              <div className="text-xs font-bold text-foreground/60">{lesson.hun}</div>
            </div>
          </div>

          {/* 구성 원문 설명 */}
          <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-white/80 border border-primary/10">
            <div className="text-xs font-black text-primary mb-1.5">📌 최선생 구성 풀이</div>
            <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
              {lesson.formulaText}
            </p>
          </div>

          {/* 영상 해체 도판 & 설문해자 540부수 분해표 펼치기 */}
          {(lesson.decompImg || lesson.titleImg || lesson.chart540) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {(lesson.decompImg || lesson.titleImg) && (
                <button
                  type="button"
                  onClick={() => setShowVideoImgs((v) => !v)}
                  className="px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 text-xs font-bold transition-all cursor-pointer"
                >
                  {showVideoImgs ? "▾ 기초자 영상 해체 그림 닫기" : "▸ 기초자 영상 해체 그림 보기"}
                </button>
              )}
              {lesson.chart540 && (
                <button
                  type="button"
                  onClick={() => setShowChart540((v) => !v)}
                  className="px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-all cursor-pointer"
                >
                  {showChart540
                    ? "▾ 540부수 원본 분해표 닫기"
                    : `▸ 540부수 원본 분해표 보기 (부수 ${String(lesson.chart540.num).padStart(3, "0")})`}
                </button>
              )}
            </div>
          )}

          {showVideoImgs && (lesson.decompImg || lesson.titleImg) && (
            <div className="mt-4 p-4 rounded-2xl bg-[#1a1714] text-white/90 space-y-3">
              {lesson.titleImg && (
                <img
                  src={lesson.titleImg}
                  alt={`${lesson.displayKaishu} 기초자 영상 제목`}
                  className="max-w-full rounded-lg mx-auto"
                  loading="lazy"
                />
              )}
              {lesson.decompImg && (
                <img
                  src={lesson.decompImg}
                  alt={`${lesson.displayKaishu} 소전 해체 그림`}
                  className="max-w-[260px] w-full rounded-lg mx-auto"
                  loading="lazy"
                />
              )}
              <p className="text-xs text-white/55 text-center">
                출처: 한자해례 채널 「기초자81」 영상 (최규화 · 저자 허락 게시)
              </p>
            </div>
          )}

          {showChart540 && lesson.chart540 && (
            <figure className="mt-4">
              <div className="overflow-x-auto rounded-2xl bg-[#f4f0e8] p-2.5 border border-primary/15">
                <div
                  role="img"
                  aria-label={`${lesson.chart540.ch} 자형 분해표`}
                  className="w-full min-w-[500px] bg-no-repeat bg-[length:100%_auto]"
                  style={{
                    aspectRatio: `${lesson.chart540.w} / ${lesson.chart540.h}`,
                    backgroundImage: `url(${SOJEON_CHART_BASE}${String(lesson.chart540.sheet).padStart(2, "0")}.webp)`,
                    backgroundPosition: `0 ${
                      lesson.chart540.sheetH > lesson.chart540.h
                        ? (lesson.chart540.sy / (lesson.chart540.sheetH - lesson.chart540.h)) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
              <figcaption className="text-xs text-foreground/45 mt-1.5 text-right">
                최규화, 『설문해자 540부수의 자형 분해』 {lesson.chart540.page}쪽 · 說文 {lesson.chart540.juan} · 부수{" "}
                {String(lesson.chart540.num).padStart(3, "0")} {lesson.chart540.ch}
              </figcaption>
            </figure>
          )}

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(2)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(4)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                분해코드의 기본 의미 나열하기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 4단계: 최선생의 분해코드 기본 의미 나열하기                                */}
      {/* ===================================================================== */}
      {canShow(4) && (
        <section className="glass-nature rounded-3xl p-6 sm:p-10 border border-primary/10 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-600/10 text-emerald-900 t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 4</span>
              <span className="opacity-30">|</span>
              <span>분해코드의 기본 의미</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
              분해된 각 코드가 가진 본래 뜻
            </h2>
            <p className="text-xs sm:text-sm text-foreground/55 mt-1.5">
              이 기본 의미들이 재료가 되어 다음 단계에서 글자의 뜻으로 자라납니다.
            </p>
          </div>

          <div className="space-y-4">
            {lesson.parts.map((part, idx) => (
              <div
                key={`meaning-${part.code}-${idx}`}
                className="p-4 sm:p-5 rounded-2xl bg-white/85 border border-primary/12 flex flex-col sm:flex-row sm:items-start gap-4"
              >
                <div className="flex items-center gap-3 shrink-0">
                  <div
                    className="w-16 h-16 rounded-2xl border border-[#b83a2d]/20 flex items-center justify-center shrink-0"
                    style={HANJI_GRID_STYLE}
                  >
                    {part.glyph ? (
                      <SealGlyph glyph={part.glyph} label={part.code} size={48} />
                    ) : (
                      <span className="text-2xl font-serif font-black text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                        {part.code}
                      </span>
                    )}
                  </div>
                  <div className="sm:hidden">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                      {part.kind}
                    </span>
                    <div className="text-lg font-serif font-black text-foreground mt-0.5" style={KAISHU_FONT_STYLE}>
                      {part.code} · {part.hun}
                    </div>
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="hidden sm:flex items-center gap-2 mb-1.5">
                    <span className="text-xl font-serif font-black text-foreground" style={KAISHU_FONT_STYLE}>
                      {part.code}
                    </span>
                    <span className="text-sm font-bold text-primary">{part.hun}</span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                      {part.kind}
                    </span>
                  </div>

                  {part.sealDesc && (
                    <p className="text-xs text-foreground/50 mb-2">모양: {part.sealDesc}</p>
                  )}

                  {/* 기본 의미 칩 나열 */}
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {part.meanings.map((m, mi) => (
                      <span
                        key={mi}
                        className="px-3 py-1 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] text-xs sm:text-sm font-bold"
                      >
                        # {m}
                      </span>
                    ))}
                  </div>

                  {/* 이 글자에서의 역할 */}
                  <p className="text-sm text-foreground/75 leading-relaxed bg-primary/[0.03] rounded-xl px-3.5 py-2.5 border-l-3 border-primary/40">
                    <strong className="text-primary">이 글자에서:</strong> {part.roleNote}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowPrincipleModal(true)}
              className="inline-flex min-h-[44px] md:min-h-0 inline-flex items-center items-center gap-1.5 px-4 py-2 rounded-full bg-[#b83a2d]/10 hover:bg-[#b83a2d]/20 text-[#9c2f24] text-xs font-bold transition-all cursor-pointer"
            >
              <span>🧭</span>
              <span>최선생 고유부호 9개 · 동서남북 방향 원리 전체 보기</span>
            </button>
          </div>

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(3)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(5)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                의미가 확대·발전하는 모습 보기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 5단계: 나열된 의미에서 글자의 의미가 확대 발전해 나가는 모습                 */}
      {/* ===================================================================== */}
      {canShow(5) && (
        <section className="glass-nature rounded-3xl p-6 sm:p-10 border border-primary/10 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-primary/10 text-primary t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 5</span>
              <span className="opacity-30">|</span>
              <span>의미 확대 · 발전 지도</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
              기본 의미가 이렇게 넓어지며 발전합니다
            </h2>
            <p className="text-xs sm:text-sm text-foreground/55 mt-1.5">
              최선생의 풀이처럼 한자는 하나의 장면(동영상)에서 출발해 여러 뜻으로 뻗어 나갑니다.
            </p>
          </div>

          {/* 씨앗(기본 분해코드) 배지 */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            <span className="text-xs font-bold text-foreground/50">출발 재료:</span>
            {lesson.parts.map((p, i) => (
              <span
                key={i}
                className="px-3 py-1 rounded-full bg-[#faf6ee] border border-[#b83a2d]/25 text-xs font-bold text-[#9c2f24]"
              >
                {p.code} ({p.meanings.slice(0, 2).join("·")})
              </span>
            ))}
          </div>

          {/* 세로 의미 발전 흐름도 */}
          <div className="max-w-2xl mx-auto">
            {lesson.evolutionSteps.map((stepText, idx) => {
              const stageLabels = ["1단계 · 원형 장면", "2단계 · 의미 확장", "3단계 · 상징과 발전", "4단계 · 깊은 쓰임"];
              return (
                <div key={idx} className="flex flex-col items-center">
                  <div className="text-primary/40 text-lg font-black my-1">↓</div>
                  <div className="w-full p-5 rounded-2xl bg-white/90 border border-primary/15 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full bg-primary text-white text-xs font-black flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-black text-primary tracking-wide">
                        {stageLabels[idx] || `${idx + 1}단계 · 의미 발전`}
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-foreground/85 leading-[1.85]">
                      {stepText}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 확장된 핵심 뜻 키워드 */}
          {lesson.keywords.length > 0 && (
            <div className="mt-6 max-w-2xl mx-auto p-5 rounded-2xl bg-primary/[0.04] border border-primary/12">
              <div className="text-xs font-black text-primary mb-2.5">🌱 이렇게 넓어진 핵심 뜻</div>
              <div className="flex flex-wrap gap-2">
                {lesson.keywords.map((kw, i) => (
                  <span
                    key={i}
                    className="px-3.5 py-1.5 rounded-full bg-white border border-primary/15 text-xs sm:text-sm font-bold text-foreground/80 shadow-xs"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 설문해자 기존 풀이 비교 & 참고 */}
          {(lesson.shuowenNote || lesson.extraNote) && (
            <div className="mt-4 max-w-2xl mx-auto space-y-2.5 text-xs sm:text-sm text-foreground/65">
              {lesson.shuowenNote && (
                <div className="p-3.5 rounded-xl bg-foreground/[0.03] border border-foreground/10">
                  <strong className="text-foreground/80">📖 《설문해자》 기존 풀이 비교:</strong> {lesson.shuowenNote}
                </div>
              )}
              {lesson.extraNote && (
                <div className="p-3.5 rounded-xl bg-amber-500/[0.06] border border-amber-500/20">
                  <strong className="text-amber-900">💡 최선생 참고 노트:</strong> {lesson.extraNote}
                </div>
              )}
            </div>
          )}

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(4)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(6)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                소전 ↔ 해서 겹쳐 보며 각인하기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 6단계: 소전체 → 해서 변환 겹쳐보기 (해서를 보면 소전체가 떠오르게!)          */}
      {/* ===================================================================== */}
      {canShow(6) && (
        <section className="glass-nature rounded-3xl p-5 sm:p-9 border border-primary/10 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 6</span>
              <span className="opacity-30">|</span>
              <span>해서를 보면 소전이 떠오르게</span>
            </div>
          <h2 className="t-h2 text-foreground mb-2">
            소전체가 해서로 변하는 순간을 겹쳐 보세요
          </h2>
          <p className="text-xs sm:text-sm text-foreground/55 mb-6 max-w-lg mx-auto">
            아래 막대를 천천히 움직여 <strong>붉은 소전체</strong>와 <strong>검은 해서체</strong>를 겹쳐 보면,
            해서의 획 속에 숨은 소전의 원형이 자연스럽게 머릿속에 새겨집니다.
          </p>

          {/* 겹쳐보기 훈련 상자 */}
          <div className="flex justify-center">
            <div
              className="w-56 h-56 sm:w-64 sm:h-64 rounded-3xl border-2 border-[#b83a2d]/25 shadow-inner relative flex items-center justify-center overflow-hidden"
              style={HANJI_GRID_STYLE}
            >
              {/* 소전 레이어 (0%일 때 100% 선명, 50%일 때 붉은 인주빛 겹침, 100%일 때 투명) */}
              <div
                className="absolute inset-0 flex items-center justify-center transition-transform duration-150"
                style={{
                  opacity: Math.max(0, 1 - morphValue / 100),
                  transform: `scale(${1 - (morphValue / 100) * 0.06})`,
                }}
              >
                <SealGlyph
                  glyph={lesson.glyph}
                  label={lesson.displayKaishu}
                  size={172}
                  tone={morphValue > 12 && morphValue < 88 ? "seal-red" : "ink"}
                  fallbackImg={lesson.titleImg}
                />
              </div>

              {/* 해서 레이어 (0%일 때 투명, 50%일 때 겹침, 100%일 때 100% 선명) */}
              <div
                className="absolute inset-0 flex items-center justify-center transition-transform duration-150 pointer-events-none"
                style={{
                  opacity: morphValue / 100,
                  transform: `scale(${0.94 + (morphValue / 100) * 0.06})`,
                }}
              >
                <span
                  className={`${
                    lesson.isSpecialBeast ? "text-4xl px-4" : "text-[148px] sm:text-[168px]"
                  } font-bold text-foreground leading-none select-none`}
                  style={KAISHU_FONT_STYLE}
                >
                  {lesson.isSpecialBeast ? lesson.hun : lesson.char}
                </span>
              </div>

              {/* 현재 비율 배지 */}
              <span className="absolute top-2.5 left-3 text-xs font-black px-2 py-0.5 rounded-full bg-white/85 text-[#9c2f24] border border-[#b83a2d]/15">
                소전 {100 - morphValue}%
              </span>
              <span className="absolute top-2.5 right-3 text-xs font-black px-2 py-0.5 rounded-full bg-white/85 text-primary border border-primary/15">
                해서 {morphValue}%
              </span>
            </div>
          </div>

          {/* 슬라이더 조작 영역 */}
          <div className="max-w-md mx-auto mt-6 space-y-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-[#9c2f24] shrink-0">소전</span>
              <input
                type="range"
                min={0}
                max={100}
                value={morphValue}
                onChange={(e) => {
                  setAutoMorph(false);
                  setMorphValue(Number(e.target.value));
                }}
                aria-label="소전체에서 해서체로 변환 슬라이더"
                className="w-full accent-[#b83a2d] h-2.5 rounded-lg cursor-pointer"
              />
              <span className="text-xs font-bold text-primary shrink-0">해서</span>
            </div>

            {/* 원클릭 버튼 */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoMorph(false);
                  setMorphValue(0);
                }}
                className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  morphValue === 0 && !autoMorph
                    ? "bg-[#b83a2d] text-white"
                    : "bg-foreground/5 text-foreground/70 hover:bg-foreground/10"
                }`}
              >
                소전 (0%)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoMorph(false);
                  setMorphValue(50);
                }}
                className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  morphValue === 50 && !autoMorph
                    ? "bg-amber-600 text-white"
                    : "bg-amber-500/15 text-amber-900 hover:bg-amber-500/25"
                }`}
              >
                👁 겹쳐 보기 (50%)
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoMorph(false);
                  setMorphValue(100);
                }}
                className={`px-3.5 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  morphValue === 100 && !autoMorph
                    ? "bg-primary text-white"
                    : "bg-foreground/5 text-foreground/70 hover:bg-foreground/10"
                }`}
              >
                해서 (100%)
              </button>
              <button
                type="button"
                onClick={() => setAutoMorph((v) => !v)}
                className={`px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  autoMorph
                    ? "bg-rose-600 text-white shadow-sm"
                    : "bg-primary/15 text-primary hover:bg-primary/25"
                }`}
              >
                {autoMorph ? "⏸ 멈춤" : "▶ 천천히 자동 변신"}
              </button>
            </div>
          </div>

          {/* 연상 포인트 */}
          <div className="mt-6 max-w-lg mx-auto p-4 rounded-2xl bg-primary/[0.04] border border-primary/15 text-left">
            <div className="text-xs font-black text-primary mb-1">💡 해서를 보면 소전을 떠올리는 포인트</div>
            <p className="text-sm text-foreground/80 leading-relaxed">
              <strong>「{lesson.displayKaishu}」</strong>를 볼 때 →{" "}
              <span className="text-[#9c2f24] font-semibold">{lesson.morphHint}</span> 구조를 머릿속에 겹쳐 그려 보세요!
            </p>
          </div>

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(5)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(7)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                해서 → 소전 거꾸로 확인하기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 7단계: 해서에서 소전으로 거꾸로 확인하는 작업                               */}
      {/* ===================================================================== */}
      {canShow(7) && (
        <section className="glass-nature rounded-3xl p-5 sm:p-9 border border-primary/10 shadow-sm text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-600/15 text-emerald-900 t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 7</span>
              <span className="opacity-30">|</span>
              <span>거꾸로 확인하기 (해서 → 소전)</span>
            </div>
          <h2 className="t-h2 text-foreground mb-2">
            해서를 보고 소전체를 떠올려 맞춰 보세요!
          </h2>
          <p className="text-xs sm:text-sm text-foreground/55 mb-5">
            거꾸로 떠올릴 수 있으면 오늘 글자는 완전히 내 것이 됩니다.
          </p>

          {/* 모드 선택 탭 (날짐승 등 스프라이트가 없는 특수 항목은 뒤집기 전용) */}
          {lesson.glyph && (
            <div className="inline-flex p-1 rounded-full bg-primary/10 mb-6">
              <button
                type="button"
                onClick={() => setCheckMode("quiz")}
                className={`px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  checkMode === "quiz" ? "bg-primary text-white shadow-sm" : "text-primary/70"
                }`}
              >
                🎯 4지선다 소전 찾기
              </button>
              <button
                type="button"
                onClick={() => setCheckMode("flip")}
                className={`px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  checkMode === "flip" ? "bg-primary text-white shadow-sm" : "text-primary/70"
                }`}
              >
                🃏 거꾸로 카드 뒤집기
              </button>
            </div>
          )}

          {/* 모드 A: 4지선다 소전 맞히기 */}
          {lesson.glyph && checkMode === "quiz" ? (
            <div className="max-w-lg mx-auto">
              {/* 문제: 해서 글자 */}
              <div className="p-6 rounded-3xl bg-white border-2 border-primary/20 shadow-sm mb-5">
                <div className="text-xs font-bold text-foreground/45 mb-2">문제 · 이 해서의 소전체는?</div>
                <div className="text-6xl sm:text-7xl font-bold text-foreground leading-none" style={KAISHU_FONT_STYLE}>
                  {lesson.isSpecialBeast ? lesson.hun : lesson.displayKaishu}
                </div>
                <div className="text-base font-serif font-bold text-primary mt-3">{lesson.hun}</div>
              </div>

              {/* 보기 4개 (소전체) */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {quizOptions.map((opt) => {
                  const picked = quizChoice === opt.no;
                  const isCorrectOpt = opt.no === lesson.no;
                  const showResult = quizChoice !== null;

                  let borderClass = "border-[#b83a2d]/20 hover:border-primary/60";
                  if (showResult && picked && isCorrectOpt) {
                    borderClass = "border-emerald-600 ring-4 ring-emerald-500/25 bg-emerald-50/70";
                  } else if (showResult && picked && !isCorrectOpt) {
                    borderClass = "border-rose-500 ring-4 ring-rose-500/20 bg-rose-50/70";
                  } else if (showResult && isCorrectOpt) {
                    borderClass = "border-emerald-500/70";
                  }

                  return (
                    <button
                      key={opt.no}
                      type="button"
                      onClick={() => {
                        setQuizChoice(opt.no);
                        if (opt.no === lesson.no) {
                          markCompleted(lesson.no);
                        }
                      }}
                      className={`p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${borderClass}`}
                      style={HANJI_GRID_STYLE}
                    >
                      <SealGlyph glyph={opt.glyph} label="보기 소전체" size={96} />
                      {showResult && (picked || isCorrectOpt) && (
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            isCorrectOpt
                              ? "bg-emerald-600 text-white"
                              : "bg-rose-600 text-white"
                          }`}
                        >
                          {isCorrectOpt ? `정답! ${opt.displayKaishu}` : `이건 ${opt.displayKaishu} (${opt.hun})`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 판정 피드백 */}
              {quizChoice !== null && (
                <div
                  className={`mt-5 p-4 rounded-2xl text-sm font-medium ${
                    quizChoice === lesson.no
                      ? "bg-emerald-600/10 border border-emerald-600/25 text-emerald-900"
                      : "bg-rose-600/10 border border-rose-600/25 text-rose-900"
                  }`}
                >
                  {quizChoice === lesson.no ? (
                    <div className="space-y-1.5">
                      <div className="font-black text-base">🎉 정확합니다! 학습 완료 도장이 찍혔어요!</div>
                      <p className="text-xs sm:text-sm opacity-85">
                        분해코드: {lesson.parts.map((p) => `${p.code}(${p.hun})`).join(" + ")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="font-bold">조금 아쉬워요! 다시 한 번 찾아볼까요?</div>
                      <p className="text-xs sm:text-sm">
                        💡 힌트: <strong>{lesson.morphHint}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setQuizChoice(null);
                          setQuizSeed((s) => s + 1);
                        }}
                        className="px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold cursor-pointer"
                      >
                        ↺ 보기 섞어서 다시 도전
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* 모드 B: 거꾸로 카드 뒤집기 */
            <div className="max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => {
                  const next = !isCardFlipped;
                  setIsCardFlipped(next);
                  if (next) markCompleted(lesson.no);
                }}
                className="w-full p-8 rounded-3xl border-2 border-primary/25 bg-white shadow-md hover:shadow-xl transition-all active:scale-[0.98] cursor-pointer flex flex-col items-center justify-center min-h-[270px]"
                style={isCardFlipped ? HANJI_GRID_STYLE : undefined}
              >
                {!isCardFlipped ? (
                  <>
                    <span className="text-xs font-bold text-primary/60 mb-3">
                      해서를 보고 머릿속으로 소전을 떠올려 보세요
                    </span>
                    <div
                      className={`${
                        lesson.isSpecialBeast ? "text-4xl" : "text-7xl sm:text-8xl"
                      } font-bold text-foreground leading-none`}
                      style={KAISHU_FONT_STYLE}
                    >
                      {lesson.isSpecialBeast ? lesson.hun : lesson.displayKaishu}
                    </div>
                    <div className="text-base font-serif font-bold text-primary mt-4">{lesson.hun}</div>
                    <span className="mt-6 px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
                      👆 카드를 눌러 소전체 정답 확인하기
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-bold text-[#9c2f24] mb-3">정답 소전체 (小篆)</span>
                    <SealGlyph
                      glyph={lesson.glyph}
                      label={lesson.displayKaishu}
                      size={140}
                      fallbackImg={lesson.titleImg}
                    />
                    <div className="text-xs font-bold text-foreground/65 mt-4">
                      {lesson.parts.map((p) => `${p.code}(${p.hun})`).join(" + ")}
                    </div>
                    <span className="mt-4 px-3.5 py-1 rounded-full bg-emerald-600/15 text-emerald-800 text-xs font-bold">
                      ✓ 확인 완료! (다시 누르면 해서로)
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {!viewAll && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => goStep(6)}
                className="px-5 py-3 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                ← 이전
              </button>
              <button
                type="button"
                onClick={() => goStep(8)}
                className="px-7 py-3 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                이어지는 소전체·낱말 확장하기 →
              </button>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* 8단계: 소전체 글자와 이어지는 글자 · 낱말 · 늘어나는 소전체 확장하기         */}
      {/* ===================================================================== */}
      {canShow(8) && (
        <section className="glass-nature rounded-3xl p-6 sm:p-10 border border-primary/10 shadow-sm space-y-8">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] t-meta font-bold mb-3 whitespace-nowrap">
              <span className="t-kicker">STEP 8</span>
              <span className="opacity-30">|</span>
              <span>글자 · 낱말 · 소전체 확장</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-foreground">
              「{lesson.displayKaishu}」에서 가지를 뻗어 늘어나는 소전체와 낱말
            </h2>
            <p className="text-xs sm:text-sm text-foreground/55 mt-1.5">
              오늘 배운 기본 소전체 하나를 알면, 이렇게 많은 소전체 글자와 일상 낱말이 한꺼번에 열립니다!
            </p>
          </div>

          {/* 8-1. 이어지는 파생 소전체 글자들 */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm sm:text-base font-serif font-black text-foreground flex items-center gap-2">
                <span>🌳</span>
                <span>이어지는 소전체 글자들 ({lesson.relatedChars.length}자)</span>
              </h3>
              <span className="text-xs text-foreground/45 font-semibold">
                글자를 누르면 크게 비교할 수 있어요
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3">
              {lesson.relatedChars.map((rc) => (
                <button
                  key={rc.ch}
                  type="button"
                  onClick={() => setZoomedRelated(rc)}
                  className="p-3 rounded-2xl bg-white/90 hover:bg-[#faf6ee] border border-primary/12 hover:border-[#b83a2d]/40 transition-all flex flex-col items-center gap-1.5 shadow-xs hover:shadow-md active:scale-95 cursor-pointer"
                >
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center border border-[#b83a2d]/15"
                    style={HANJI_GRID_STYLE}
                  >
                    <SealGlyph glyph={rc.glyph} label={rc.ch} size={46} />
                  </div>
                  <div className="text-lg font-bold text-foreground leading-none" style={KAISHU_FONT_STYLE}>
                    {rc.ch}
                  </div>
                  <div className="text-xs text-foreground/60 font-medium text-center leading-tight line-clamp-1">
                    {rc.hun}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 8-2. 의미가 확대되어 쓰이는 생활 낱말 */}
          <div>
            <h3 className="text-sm sm:text-base font-serif font-black text-foreground flex items-center gap-2 mb-3">
              <span>💬</span>
              <span>의미가 넓어져 쓰이는 생활 낱말</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {lesson.words.map((w, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white/90 border border-primary/12 flex items-center gap-3.5 shadow-xs"
                >
                  {/* 낱말의 소전체 나란히 */}
                  <div
                    className="px-2.5 py-2 rounded-xl border border-[#b83a2d]/20 flex items-center gap-1 shrink-0"
                    style={HANJI_GRID_STYLE}
                  >
                    {w.glyphs.map((g, gi) => (
                      <SealGlyph key={gi} glyph={g.glyph} label={g.ch} size={34} />
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-lg font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                        {w.hanja}
                      </span>
                      <span className="text-xs font-black text-primary">{w.reading}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-foreground/70 mt-0.5 leading-snug">
                      {w.meaning}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 학습 마무리 & 다음 글자 / sojeon 변환기 연결 */}
          <div className="pt-4 border-t border-primary/10 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap justify-center">
              {!viewAll && (
                <button
                  type="button"
                  onClick={() => goStep(7)}
                  className="px-4 py-2.5 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold cursor-pointer"
                >
                  ← 7단계 복습
                </button>
              )}
              <button
                type="button"
                onClick={() => markCompleted(lesson.no)}
                className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer ${
                  isCompleted
                    ? "bg-emerald-600/15 text-emerald-800 border border-emerald-600/30"
                    : "bg-[#b83a2d] text-white shadow-md shadow-[#b83a2d]/20 hover:opacity-95"
                }`}
              >
                {isCompleted ? "✓ 오늘의 도장 완료!" : "💮 오늘 공부 완료 도장 찍기"}
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-center">
              <a
                href="https://meditator-farm.github.io/sojeon/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 text-xs font-bold transition-all"
              >
                🔍 소전 변환기에서 더 찾기 ↗
              </a>
              <button
                type="button"
                onClick={() => selectLesson(selectedIdx + 1)}
                className="px-5 py-2.5 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-md shadow-primary/20 hover:opacity-95 active:scale-95 cursor-pointer"
              >
                다음 글자 미리 보기 ▶
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* 모달 1: 기본 소전체 81자 진도표 (전체 목록 선택)                            */}
      {/* ===================================================================== */}
      {showListModal && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowListModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[86vh] bg-[#fdfdfc] rounded-3xl border border-primary/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-6 border-b border-primary/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-serif font-black text-foreground">
                  📚 기본 소전체 81자 진도표 (총 {total}강)
                </h3>
                <p className="text-xs text-foreground/55 mt-0.5">
                  완료 {completedNos.length}강 · 원하는 글자를 누르면 바로 공부할 수 있습니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowListModal(false)}
                className="w-9 h-9 rounded-full bg-foreground/5 hover:bg-foreground/15 text-foreground flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="px-4 sm:px-6 py-3 border-b border-primary/5 bg-primary/[0.02]">
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="한자, 뜻(예: 해, 물, 나무), 번호로 검색..."
                className="w-full rounded-full bg-white border border-primary/15 px-4 py-2 text-sm outline-none focus:border-primary"
              />
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2.5">
              {filteredLessons.map((item) => {
                const idx = lessons.findIndex((l) => l.no === item.no);
                const done = completedNos.includes(item.no);
                const isCurrent = idx === selectedIdx;
                const isToday = idx === todayIdx;
                return (
                  <button
                    key={item.no}
                    type="button"
                    onClick={() => selectLesson(idx)}
                    className={`p-2.5 rounded-2xl border text-center flex flex-col items-center gap-1 transition-all cursor-pointer relative ${
                      isCurrent
                        ? "border-primary bg-primary/10 ring-2 ring-primary/25"
                        : "border-primary/10 bg-white hover:border-[#b83a2d]/40"
                    }`}
                  >
                    <div className="w-full flex items-center justify-between text-xs font-bold">
                      <span className="text-foreground/40">{String(item.no).padStart(2, "0")}</span>
                      {done ? (
                        <span className="text-[#b83a2d] font-black">完</span>
                      ) : isToday ? (
                        <span className="text-primary">오늘</span>
                      ) : null}
                    </div>
                    <SealGlyph
                      glyph={item.glyph}
                      label={item.displayKaishu}
                      size={40}
                      fallbackImg={item.titleImg}
                    />
                    <div className="text-sm font-bold text-foreground leading-none" style={KAISHU_FONT_STYLE}>
                      {item.isSpecialBeast ? item.hun : item.displayKaishu}
                    </div>
                    <div className="text-xs text-foreground/55 line-clamp-1">{item.hun}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 모달 2: 최선생 분해코드 원리 사전 (방향 + 고유부호 9개)                     */}
      {/* ===================================================================== */}
      {showPrincipleModal && (
        <div
          className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setShowPrincipleModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[86vh] bg-[#fdfdfc] rounded-3xl border border-primary/15 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-6 border-b border-primary/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-serif font-black text-foreground">
                  🧭 최선생 분해코드 원리 사전
                </h3>
                <p className="text-xs text-foreground/55 mt-0.5">
                  최규화 『한자해례 1800+』 「한자 원리」 — 방향과 고유부호 9개
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrincipleModal(false)}
                className="w-9 h-9 rounded-full bg-foreground/5 hover:bg-foreground/15 text-foreground flex items-center justify-center font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-left">
              {/* 1. 동서남북 방향 원리 */}
              <div>
                <h4 className="text-sm font-black text-primary mb-2">1. 한자의 방향 원리 (해가 기준!)</h4>
                <p className="text-xs sm:text-sm text-foreground/75 leading-relaxed mb-3">
                  {principles.directions.say[1]}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {principles.directions.rows.map(([dir, pos, meanings]) => (
                    <div key={dir} className="p-3 rounded-xl bg-primary/[0.04] border border-primary/10">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-serif font-black text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                          {dir}
                        </span>
                        <span className="text-xs font-bold text-primary">({pos})</span>
                      </div>
                      <p className="text-xs text-foreground/70 mt-1 leading-snug">{meanings}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. 고유부호 9개 */}
              <div>
                <h4 className="text-sm font-black text-primary mb-1.5">2. 기본 고유부호 9개 (소전 1획 · 언제나 같은 뜻)</h4>
                <p className="text-xs text-foreground/60 mb-3">{principles.intro}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {principles.buhoItems.map((b) => (
                    <div
                      key={b.ch}
                      className="p-3.5 rounded-2xl bg-white border border-primary/12 flex items-start gap-3"
                    >
                      <div
                        className="w-12 h-12 rounded-xl border border-[#b83a2d]/20 flex items-center justify-center shrink-0"
                        style={HANJI_GRID_STYLE}
                      >
                        {b.glyph ? (
                          <SealGlyph glyph={b.glyph} label={b.ch} size={34} />
                        ) : (
                          <span className="text-xl font-bold text-[#9c2f24]" style={KAISHU_FONT_STYLE}>
                            {b.ch}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-base font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                            {b.ch}
                          </span>
                          <span className="text-xs font-bold text-primary">{b.hun}</span>
                          <span className="text-xs text-foreground/45">· {b.kind}</span>
                        </div>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {b.mean.map((m, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-full bg-[#b83a2d]/10 text-[#9c2f24] text-xs font-bold"
                            >
                              {m}
                            </span>
                          ))}
                        </div>
                        <p className="text-xs text-foreground/65 mt-1.5 leading-relaxed line-clamp-3">
                          {b.say}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 모달 3: 8단계 파생 소전체 크게 비교하기                                   */}
      {/* ===================================================================== */}
      {zoomedRelated && (
        <div
          className="fixed inset-0 z-[200] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomedRelated(null)}
        >
          <div
            className="w-full max-w-md bg-[#fdfdfc] rounded-3xl p-6 border border-primary/15 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-primary/10 text-primary">
                「{lesson.displayKaishu}」에서 이어진 소전체
              </span>
              <button
                type="button"
                onClick={() => setZoomedRelated(null)}
                className="w-8 h-8 rounded-full bg-foreground/5 hover:bg-foreground/15 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-center gap-5 my-4">
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs font-bold text-[#9c2f24]">소전체</span>
                <div
                  className="w-32 h-32 rounded-2xl border-2 border-[#b83a2d]/20 flex items-center justify-center"
                  style={HANJI_GRID_STYLE}
                >
                  <SealGlyph glyph={zoomedRelated.glyph} label={zoomedRelated.ch} size={104} />
                </div>
              </div>
              <span className="text-xl font-black text-primary">↔</span>
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-xs font-bold text-primary">해서체</span>
                <div className="w-32 h-32 rounded-2xl border-2 border-primary/20 bg-white flex items-center justify-center">
                  <span className="text-6xl font-bold text-foreground" style={KAISHU_FONT_STYLE}>
                    {zoomedRelated.ch}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-xl font-serif font-black text-foreground mt-2">
              {zoomedRelated.ch} · {zoomedRelated.hun}
            </div>
            <p className="text-xs text-foreground/60 mt-1.5">
              오늘 배운 <strong>{lesson.displayKaishu}({lesson.hun})</strong>의 소전 모양이 이 글자 안에 어떻게 녹아 있는지 찾아보세요!
            </p>

            <div className="mt-5 flex items-center justify-center gap-2">
              <a
                href="https://meditator-farm.github.io/sojeon/"
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-full bg-primary text-white text-xs font-bold hover:opacity-90"
              >
                소전 변환기에서 깊이 풀기 ↗
              </a>
              <button
                type="button"
                onClick={() => setZoomedRelated(null)}
                className="px-4 min-h-[44px] md:min-h-0 inline-flex items-center py-2 rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold cursor-pointer"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
