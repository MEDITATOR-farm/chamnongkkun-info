"use client";

import { useState } from "react";

export interface PublicNoticeItem {
  id: string;
  source: string;
  category: string;
  title: string;
  summary: string;
  date: string;
  target?: string;
  link: string;
}

export interface PublicNoticesData {
  updatedAt?: string;
  checkedAt?: string;
  sources?: string[];
  notices?: PublicNoticeItem[];
}

const FILTER_TABS = [
  "전체",
  "거제·지역",
  "복지·건강",
  "농업·농촌",
  "청년·일자리",
  "생활·제도",
] as const;

const SOURCE_STYLE: Record<string, string> = {
  거제시: "bg-emerald-50 text-emerald-800 border-emerald-200",
  경상남도: "bg-sky-50 text-sky-800 border-sky-200",
  농림축산식품부: "bg-lime-50 text-lime-800 border-lime-200",
  보건복지부: "bg-rose-50 text-rose-800 border-rose-200",
  "대한민국 정책브리핑": "bg-amber-50 text-amber-800 border-amber-200",
};

const CATEGORY_ICON: Record<string, string> = {
  "거제·지역": "🌊",
  "복지·건강": "🏥",
  "농업·농촌": "🌾",
  "청년·일자리": "💼",
  "생활·제도": "📢",
};

function isRecentDate(dateStr: string, baseDateStr?: string): boolean {
  if (!dateStr) return false;
  const base = baseDateStr ? new Date(`${baseDateStr}T00:00:00+09:00`) : new Date();
  const target = new Date(`${dateStr}T00:00:00+09:00`);
  if (Number.isNaN(base.getTime()) || Number.isNaN(target.getTime())) return false;
  const diffDays = Math.round((base.getTime() - target.getTime()) / 86400000);
  return diffDays >= 0 && diffDays <= 7;
}

export default function PublicNoticesSection({
  initialData,
}: {
  initialData: PublicNoticesData;
}) {
  const notices = Array.isArray(initialData?.notices) ? initialData.notices : [];
  const [activeTab, setActiveTab] = useState<string>("전체");
  const [showAll, setShowAll] = useState(false);

  const filtered =
    activeTab === "전체"
      ? notices
      : notices.filter((n) => n.category === activeTab);

  const visible = showAll ? filtered : filtered.slice(0, 6);

  return (
    <section
      id="public-notices"
      className="mb-10 sm:mb-14 scroll-mt-20"
      aria-labelledby="public-notices-heading"
    >
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-primary/15 shadow-sm">
        {/* 상단 헤더 */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-extrabold mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span>공공기관 공고 자동 모니터링</span>
            </div>
            <h2
              id="public-notices-heading"
              className="text-lg sm:text-xl font-serif font-black text-foreground tracking-tight"
            >
              🏛️ 공공기관 최신 공고 · 혜택 속보
            </h2>
            <p className="t-caption text-foreground/65 mt-1">
              거제시·경상남도·농식품부·보건복지부·정부 정책브리핑·정부24의 새 공고를 주기적으로 확인해 자동 업데이트합니다.
            </p>
          </div>
          {initialData?.updatedAt && (
            <div className="text-[11px] sm:text-xs font-bold text-foreground/50 shrink-0">
              최근 확인: {initialData.updatedAt}
            </div>
          )}
        </div>

        {/* 분야별 필터 탭 */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-hide"
          role="tablist"
          aria-label="공공기관 공고 분야 선택"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab;
            const count =
              tab === "전체"
                ? notices.length
                : notices.filter((n) => n.category === tab).length;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab);
                  setShowAll(false);
                }}
                className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? "bg-primary text-white shadow-xs"
                    : "bg-[#f7f6f0] text-foreground/70 hover:text-primary hover:bg-primary/8"
                }`}
              >
                {tab !== "전체" && (
                  <span className="mr-1" aria-hidden="true">
                    {CATEGORY_ICON[tab]}
                  </span>
                )}
                {tab}
                <span className={`ml-1 ${active ? "text-white/80" : "text-foreground/45"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 공고 리스트 */}
        {visible.length === 0 ? (
          <div className="py-10 text-center text-sm text-foreground/55 bg-[#fbfaf5] rounded-2xl">
            해당 분야의 최근 공고가 아직 없습니다. 다음 자동 확인 시 새 공고가 올라오면 바로 표시됩니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {visible.map((item) => {
              const sourceClass =
                SOURCE_STYLE[item.source] ||
                "bg-slate-50 text-slate-700 border-slate-200";
              const isNew = isRecentDate(item.date, initialData?.checkedAt);

              return (
                <a
                  key={item.id}
                  href={item.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block group rounded-2xl p-4 bg-[#fbfaf5] hover:bg-primary/[0.04] border border-primary/10 hover:border-primary/25 transition-all"
                >
                  <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                    <span
                      className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border ${sourceClass}`}
                    >
                      {item.source}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white text-foreground/65 border border-gray-200/80">
                      {CATEGORY_ICON[item.category] || "📌"} {item.category}
                    </span>
                    {isNew && (
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500 text-white">
                        NEW
                      </span>
                    )}
                    <span className="ml-auto text-[11px] font-semibold text-foreground/45">
                      {item.date}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors leading-snug">
                    {item.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-foreground/70 mt-1.5 leading-relaxed">
                    {item.summary}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
                    {item.target ? (
                      <span className="font-semibold text-[#8b5a2b]">
                        👤 대상: {item.target}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="font-bold text-primary group-hover:underline">
                      공식 공고 보기 →
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {/* 더 보기 / 접기 버튼 */}
        {filtered.length > 6 && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 rounded-full bg-primary/8 hover:bg-primary/15 text-xs sm:text-sm font-bold text-primary transition-colors cursor-pointer"
            >
              {showAll
                ? "간단히 보기 ▲"
                : `최근 공고 ${filtered.length - 6}건 더 보기 ▼`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
