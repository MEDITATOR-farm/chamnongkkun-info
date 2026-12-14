"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";

/**
 * 오늘의 고전 세 가지(사자성어 · 논어 · 도덕경).
 *
 * 교체 기준은 한국 시간(KST) 새벽 5시입니다. KST 05:00은 UTC 20:00(전날)이므로
 * UTC+4 달력으로 날짜를 세면 정확히 새벽 5시에 날짜가 바뀝니다.
 * (정적 배포라 화면에서 계산해, 다시 빌드하지 않아도 매일 새 항목으로 넘어갑니다.)
 */
const DAY_SHIFT_MS = 4 * 60 * 60 * 1000;

function calendarDayIndex() {
  const now = new Date(Date.now() + DAY_SHIFT_MS);
  const start = Date.UTC(now.getUTCFullYear(), 0, 1);
  return Math.floor((now.getTime() - start) / 86400000);
}

type Idiom = {
  no: number;
  hanja: string;
  chars: string;
  meaning: string;
  detail: string;
  category: string;
};

type Analect = {
  no: number;
  id: string;
  bookTitle: string;
  chapter: number;
  original: string;
  reading: string;
  comment: string;
};

type DaoChapter = {
  no: number;
  chapter: number;
  part: string;
  title: string;
  original: string;
  reading: string;
  comment: string;
  translation?: string;
};

function CardHead({
  badge,
  label,
  meta,
  share,
}: {
  badge: string;
  label: string;
  meta: string;
  share: { title: string; text: string };
}) {
  return (
    <div className="flex items-start justify-between gap-2 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          aria-hidden="true"
          className="shrink-0 w-8 h-8 rounded-full bg-primary/5 border border-primary/15 flex items-center justify-center font-serif text-sm font-black text-primary"
        >
          {badge}
        </span>
        <div className="min-w-0">
          <p className="text-xs font-black tracking-[0.16em] uppercase text-secondary-ink">{label}</p>
          <p className="text-xs font-semibold text-foreground/70 truncate">{meta}</p>
        </div>
      </div>
      <KakaoShareButton title={share.title} text={share.text} url="/#wisdom" label="공유" compact />
    </div>
  );
}

/** 원문·독음이 길면 접어 두고 '전문 보기'로 펼칩니다. */
function ClassicText({ original, reading }: { original: string; reading: string }) {
  const [open, setOpen] = useState(false);
  const isLong = original.replace(/[^\u4e00-\u9fff]/g, "").length > 48;

  return (
    <div>
      <p
        className={`font-serif text-base leading-[1.85] text-foreground/90 ${
          isLong && !open ? "line-clamp-4" : ""
        }`}
      >
        {original}
      </p>
      <p
        className={`mt-3 text-base leading-[1.85] text-foreground/70 break-keep ${
          isLong && !open ? "line-clamp-3" : ""
        }`}
      >
        {reading}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-1 inline-flex items-center gap-1 min-h-[44px] text-xs font-bold text-primary hover:text-primary/80 transition-colors"
        >
          {open ? "접기" : "전문 보기"} <span aria-hidden="true">{open ? "↑" : "↓"}</span>
        </button>
      )}
    </div>
  );
}

/**
 * 도덕경 전문 번역. 구절마다 줄을 나눠 두었으므로 줄바꿈을 그대로 살립니다.
 * 긴 장은 앞부분만 보여 주고 '전문 보기'로 펼쳐, 모바일에서 카드가 지나치게 길어지지 않게 합니다.
 */
function TranslationText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const isLong = text.length > 200;

  return (
    <div>
      <p className="text-xs font-black text-secondary-ink">전문 번역</p>
      <div
        className={`mt-2 whitespace-pre-line t-body text-foreground/80 break-keep ${
          isLong && !open ? "line-clamp-7" : ""
        }`}
      >
        {text}
      </div>
      {isLong && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "번역 전문 접기" : "번역 전문 보기"}
          className="mt-1 inline-flex items-center gap-1 min-h-[44px] text-xs font-bold text-primary hover:text-primary/80 transition-colors"
        >
          {open ? "접기" : "전문 보기"} <span aria-hidden="true">{open ? "↑" : "↓"}</span>
        </button>
      )}
    </div>
  );
}

function CardShell({ children }: { children: React.ReactNode }) {
  return (
    <article className="glass-nature rounded-[24px] border-t-4 border-t-primary p-5 sm:p-6 flex flex-col">
      {children}
    </article>
  );
}

function CardSkeleton({ badge, label }: { badge: string; label: string }) {
  return (
    <CardShell>
      <CardHead badge={badge} label={label} meta="—" share={{ title: label, text: "" }} />
      <div className="space-y-2.5" aria-hidden="true">
        <div className="h-3.5 rounded bg-primary/10 w-full" />
        <div className="h-3.5 rounded bg-primary/10 w-11/12" />
        <div className="h-3 rounded bg-primary/5 w-10/12" />
        <div className="h-3 rounded bg-primary/5 w-9/12" />
      </div>
    </CardShell>
  );
}

export default function DailyClassics({
  idioms,
  analects,
  daodejing,
}: {
  idioms: Idiom[];
  analects: Analect[];
  daodejing: DaoChapter[];
}) {
  const [day, setDay] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setDay(calendarDayIndex());
    update();
    const timer = window.setInterval(update, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (day === null) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <CardSkeleton badge="四" label="오늘의 사자성어" />
        <CardSkeleton badge="論" label="오늘의 논어" />
        <CardSkeleton badge="道" label="오늘의 도덕경" />
      </div>
    );
  }

  const idiom = idioms.length > 0 ? idioms[day % idioms.length] : null;
  const analect = analects.length > 0 ? analects[day % analects.length] : null;
  const dao = daodejing.length > 0 ? daodejing[day % daodejing.length] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5 items-stretch">
      {/* ── 오늘의 사자성어 ── */}
      {idiom && (
        <CardShell>
          <CardHead
            badge="四"
            label="오늘의 사자성어"
            meta={idiom.category}
            share={{ title: `[오늘의 사자성어] ${idiom.hanja} (${idiom.chars})`, text: idiom.meaning }}
          />
          <div className="flex-1 flex flex-col justify-center">
            <h3 className="font-serif text-[30px] sm:text-[32px] font-black text-primary leading-tight tracking-tight">
              {idiom.hanja}
            </h3>
            <p className="mt-2 font-serif text-sm font-bold text-foreground/70">[{idiom.chars}]</p>
            <p className="mt-4 font-serif text-base font-medium text-foreground/90 leading-relaxed border-l-2 border-secondary/30 pl-3">
              {idiom.meaning}
            </p>
            <p className="mt-2 text-base text-foreground/70 leading-relaxed pl-3">{idiom.detail}</p>
          </div>
          <div className="mt-4 pt-3 border-t border-primary/10">
            <Link
              href={`/sojeon-idiom#no-${idiom.no}`}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#b83a2d]/10 hover:bg-[#b83a2d]/18 text-[#9c2f24] text-xs font-bold transition-colors"
            >
              <span>🧩</span>
              <span>소전체로 거꾸로 맞춰보기 →</span>
            </Link>
          </div>
        </CardShell>
      )}

      {/* ── 오늘의 논어 ── */}
      {analect && (
        <CardShell>
          <CardHead
            badge="論"
            label="오늘의 논어"
            meta={`${analect.bookTitle} ${analect.chapter}장`}
            share={{ title: `[오늘의 논어] ${analect.bookTitle} ${analect.chapter}장`, text: analect.comment }}
          />
          <ClassicText original={analect.original} reading={analect.reading} />
          <div className="mt-auto pt-4">
            <p className="text-base leading-[1.75] text-foreground/75 border-t border-primary/10 pt-3">
              {analect.comment}
            </p>
          </div>
        </CardShell>
      )}

      {/* ── 오늘의 도덕경 ── */}
      {dao && (
        <CardShell>
          <CardHead
            badge="道"
            label="오늘의 도덕경"
            meta={dao.title}
            share={{ title: `[오늘의 도덕경] ${dao.title}`, text: dao.comment }}
          />
          <ClassicText original={dao.original} reading={dao.reading} />
          <div className="mt-auto pt-4">
            <div className="border-t border-primary/10 pt-3">
              <TranslationText text={dao.translation || dao.comment} />
            </div>
          </div>
        </CardShell>
      )}
    </div>
  );
}
