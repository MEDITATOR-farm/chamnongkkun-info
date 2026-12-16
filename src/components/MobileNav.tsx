"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  markPendingHashScroll,
  scheduleAccurateHashScroll,
} from "@/lib/scrollToHash";

// 하단 탭은 5개만 두고, 나머지 메뉴는 「더보기」 시트에서 주제별로 엽니다.
// (360px 화면에서도 가로 스크롤·라벨 가림 없이 한 줄에 들어갑니다.)
const MAIN_TABS = [
  { href: "/",         icon: "🏡", label: "홈",      match: (p: string) => p === "/" },
  { href: "/diaries",  icon: "🌾", label: "농부일기", match: (p: string) => p.startsWith("/diaries") },
  { href: "/daily",    icon: "📸", label: "오늘일상", match: (p: string) => p.startsWith("/daily") },
  { href: "/blog",     icon: "📰", label: "거제소식", match: (p: string) => p.startsWith("/blog") },
];

const MORE_GROUPS = [
  {
    title: "농사 · 일상",
    items: [
      { href: "/diaries",  icon: "🌾", label: "농부일기",  desc: "현장 기록 모음" },
      { href: "/daily",    icon: "📸", label: "오늘의 일상", desc: "하루 사진 기록" },
      { href: "/farming",  icon: "🌱", label: "실질농사",  desc: "매주 할 일 · 시나리오" },
    ],
  },
  {
    title: "소전 · 글씨",
    items: [
      { href: "/cheonjamun",     icon: "📜", label: "오늘천자문", desc: "평일 8자 소전 천자문" },
      { href: "/signboards",     icon: "🖌️", label: "현판이야기", desc: "현판과 글씨 해설" },
      { href: "/haru-sojeon",    icon: "篆", label: "하루소전",   desc: "소전체 81자 공부" },
      { href: "/sojeon-idiom",   icon: "四", label: "소전성어",   desc: "사자성어 퀴즈" },
      { href: "/sojeon-keyboard",icon: "⌨️", label: "소전자판",   desc: "해서→소전 입력" },
      { href: "/sojeon-stamp",   icon: "🏮", label: "소전도장",   desc: "전각 도장 만들기" },
    ],
  },
  {
    title: "시 · 고전 · 거제",
    items: [
      { href: "/#wisdom", icon: "📖", label: "오늘의 시", desc: "시 · 논어 · 도덕경" },
      { href: "/poems",   icon: "🕊️", label: "지난 시",   desc: "지난 시 모음" },
      { href: "/#map",    icon: "🗺️", label: "거제지도",  desc: "맛집 · 명소 지도" },
      { href: "/events",  icon: "🎪", label: "거제행사",  desc: "축제 · 공연 일정" },
      { href: "/tips",    icon: "💡", label: "생활정보",  desc: "보험·복지·지원금" },
      { href: "/apps",    icon: "🧩", label: "앱 놀이터", desc: "작은 앱 모음" },
      { href: "/about",   icon: "🌿", label: "농장소개",  desc: "참농꾼 이야기" },
    ],
  },
];

export default function MobileNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // 메뉴를 옮기면 시트를 닫고, 열려 있는 동안에는 뒤 배경 스크롤을 막습니다.
  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [moreOpen]);

  if (pathname.startsWith("/admin")) return null;

  const handleSheetLinkClick = (
    href: string,
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    // body 스크롤 잠금을 React 리렌더 전에 즉시 해제해 #map/#wisdom 점프가 씹히지 않게!
    document.body.style.overflow = "";
    setMoreOpen(false);

    if (href.startsWith("/#")) {
      const hashId = href.slice(2);
      if (pathname === "/") {
        e.preventDefault();
        window.history.replaceState(null, "", href);
        scheduleAccurateHashScroll(hashId);
      } else {
        markPendingHashScroll(hashId);
      }
      return;
    }

    if (href === "/" && pathname === "/") {
      e.preventDefault();
      window.history.replaceState(null, "", "/");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <>
      {/* 더보기 시트 (세로 스크롤 지원으로 작은 화면에서도 모든 꼭지 잘림 없음!) */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-[110] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="전체 메뉴"
        >
          <div
            className="absolute inset-0 bg-foreground/40 backdrop-blur-[2px]"
            onClick={() => setMoreOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[82vh] flex flex-col rounded-t-[26px] bg-background border-t border-primary/10 shadow-[0_-10px_40px_rgba(0,0,0,0.12)] pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
            <div className="shrink-0 flex items-center justify-between px-5 pt-3 pb-1">
              <span className="mx-auto h-1 w-10 rounded-full bg-foreground/15" aria-hidden="true" />
            </div>
            <div className="shrink-0 flex items-center justify-between px-5 pb-2 border-b border-primary/5">
              <h2 className="t-h3 text-foreground">전체 메뉴</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full text-foreground/70 active:bg-foreground/5"
                aria-label="메뉴 닫기"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto px-3 pt-3 pb-2 space-y-4">
              {MORE_GROUPS.map((group) => (
                <div key={group.title}>
                  <h3 className="px-2 mb-1.5 text-xs font-black tracking-wider text-primary/80">
                    {group.title}
                  </h3>
                  <ul className="grid grid-cols-3 gap-1">
                    {group.items.map(({ href, icon, label, desc }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={(e) => handleSheetLinkClick(href, e)}
                          className="flex min-h-[74px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-center active:bg-primary/5"
                        >
                          <span className="text-xl leading-none" aria-hidden="true">{icon}</span>
                          <span className="text-xs font-bold text-foreground">{label}</span>
                          <span className="text-xs leading-tight text-foreground/65 line-clamp-1">{desc}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="shrink-0 px-4 pt-2 pb-1 border-t border-primary/5">
              <Link
                href="/"
                onClick={(e) => handleSheetLinkClick("/", e)}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary/5 text-xs font-bold text-primary"
              >
                🏡 홈으로
              </Link>
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="주요 메뉴"
        className="fixed bottom-0 inset-x-0 z-[100] md:hidden bg-background/98 backdrop-blur-xl border-t border-primary/10 pb-[env(safe-area-inset-bottom,8px)] pt-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]"
      >
        <div className="flex items-stretch px-1">
          {MAIN_TABS.map(({ href, icon, label, match }) => {
            const isActive = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                onClick={(e) => {
                  if (moreOpen) {
                    document.body.style.overflow = "";
                    setMoreOpen(false);
                  }
                  if (href === "/" && pathname === "/") {
                    e.preventDefault();
                    window.history.replaceState(null, "", "/");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                aria-current={isActive ? "page" : undefined}
                className="flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 min-h-[52px] py-1 rounded-xl transition-all active:scale-95"
              >
                <span
                  className={`text-lg leading-none transition-all ${
                    isActive ? "scale-110 drop-shadow-sm" : "opacity-70 grayscale"
                  }`}
                  aria-hidden="true"
                >
                  {icon}
                </span>
                <span
                  className={`text-xs leading-tight font-bold tracking-tight whitespace-nowrap transition-colors ${
                    isActive ? "text-primary" : "text-foreground/70"
                  }`}
                >
                  {label}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className="flex flex-1 min-w-0 flex-col items-center justify-center gap-0.5 min-h-[52px] py-1 rounded-xl transition-all active:scale-95"
          >
            <span
              className={`text-lg leading-none ${moreOpen ? "" : "opacity-70 grayscale"}`}
              aria-hidden="true"
            >
              ⋯
            </span>
            <span className="text-xs leading-tight font-bold tracking-tight text-foreground/70">
              전체메뉴
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
