"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  markPendingHashScroll,
  scheduleAccurateHashScroll,
} from "@/lib/scrollToHash";

// 카드 공통 컨테이너 (둥글기 24px·여백 한 단계로 통일)
export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass-nature rounded-3xl p-5 sm:p-6 transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/5 ${className}`}>
      {children}
    </div>
  );
}

interface NavChildItem {
  icon: string;
  name: string;
  desc: string;
  href: string;
}

interface NavGroupItem {
  name: string;
  href?: string;
  children?: NavChildItem[];
}

const NAV_GROUPS: NavGroupItem[] = [
  {
    name: "농사·일상",
    children: [
      { icon: "🌾", name: "농부일기", desc: "거제도 농장 현장 기록", href: "/diaries" },
      { icon: "📸", name: "오늘의 일상", desc: "하루하루 사진 기록", href: "/daily" },
      { icon: "🌱", name: "실질농사", desc: "매주 할 일 · 노지 시나리오", href: "/farming" },
      { icon: "🌿", name: "참농꾼 소개", desc: "농장과 주인장 이야기", href: "/about" },
    ],
  },
  {
    name: "소전·글씨",
    children: [
      { icon: "📜", name: "오늘의 천자문", desc: "매일 평일 8자 · 소전체 천자문", href: "/cheonjamun" },
      { icon: "🖌️", name: "현판과 글씨 이야기", desc: "전국 현판과 서예 해설", href: "/signboards" },
      { icon: "篆", name: "하루소전 81자", desc: "기초 소전체 8단계 학습", href: "/haru-sojeon" },
      { icon: "四", name: "소전 사자성어", desc: "거꾸로 사자성어 365 퀴즈", href: "/sojeon-idiom" },
      { icon: "⌨️", name: "소전 한자 키보드", desc: "해서 선택 → 소전 입력·공유", href: "/sojeon-keyboard" },
      { icon: "🏮", name: "소전 전각 도장", desc: "6종 전통 직인 만들기", href: "/sojeon-stamp" },
    ],
  },
  {
    name: "시·고전",
    children: [
      { icon: "📖", name: "오늘의 시 · 고전", desc: "오늘의 시 · 사자성어 · 논어 · 도덕경", href: "/#wisdom" },
      { icon: "🕊️", name: "지난 시 모음", desc: "차곡차곡 모아둔 시집", href: "/poems" },
    ],
  },
  {
    name: "거제·소식",
    children: [
      { icon: "🗺️", name: "거제 맛집·명소 지도", desc: "직접 가본 현지인 추천 지도", href: "/#map" },
      { icon: "📰", name: "거제 소식 · 블로그", desc: "거제 생활 뉴스와 칼럼", href: "/blog" },
      { icon: "🎪", name: "거제 행사 · 공연", desc: "지역 축제와 문화 일정", href: "/events" },
    ],
  },
  { name: "생활정보", href: "/tips" },
  { name: "앱 놀이터", href: "/apps" },
];

// PC 상단 네비게이션 (6개 깔끔한 그룹 드롭다운 — 모든 꼭지 누락 없이 표시)
export function NavLinks() {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const handleEnter = (name: string) => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpenMenu(name);
  };

  const handleLeave = () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => setOpenMenu(null), 160);
  };

  const isGroupActive = (group: NavGroupItem) => {
    if (group.href) return pathname === group.href || pathname.startsWith(`${group.href}/`);
    return (group.children || []).some(
      (c) => !c.href.includes("#") && (pathname === c.href || pathname.startsWith(`${c.href}/`))
    );
  };

  return (
    <div ref={navRef} className="hidden md:flex items-center gap-1 lg:gap-2">
      {NAV_GROUPS.map((group) => {
        const active = isGroupActive(group);
        if (!group.children) {
          return (
            <Link
              key={group.name}
              href={group.href!}
              className={`px-3 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors ${
                active
                  ? "text-primary bg-primary/8 font-bold"
                  : "text-foreground/75 hover:text-primary hover:bg-primary/5"
              }`}
            >
              {group.name}
            </Link>
          );
        }

        const isOpen = openMenu === group.name;
        return (
          <div
            key={group.name}
            className="relative"
            onMouseEnter={() => handleEnter(group.name)}
            onMouseLeave={handleLeave}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-haspopup="menu"
              onClick={() => setOpenMenu((prev) => (prev === group.name ? null : group.name))}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                isOpen || active
                  ? "text-primary bg-primary/8 font-bold"
                  : "text-foreground/75 hover:text-primary hover:bg-primary/5"
              }`}
            >
              <span>{group.name}</span>
              <span
                className={`text-xs transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              >
                ▾
              </span>
            </button>

            {isOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full pt-2 z-[90] min-w-[240px]"
              >
                <div className="rounded-2xl bg-background/98 backdrop-blur-xl border border-primary/15 shadow-xl shadow-primary/10 p-1.5 space-y-0.5">
                  {group.children.map((item) => {
                    const itemActive =
                      !item.href.includes("#") &&
                      (pathname === item.href || pathname.startsWith(`${item.href}/`));
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={(e) => {
                          setOpenMenu(null);
                          if (item.href.startsWith("/#")) {
                            const hashId = item.href.slice(2);
                            if (pathname === "/") {
                              e.preventDefault();
                              window.history.replaceState(null, "", item.href);
                              scheduleAccurateHashScroll(hashId);
                            } else {
                              markPendingHashScroll(hashId);
                            }
                          }
                        }}
                        className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl transition-colors ${
                          itemActive
                            ? "bg-primary/10 text-primary"
                            : "hover:bg-primary/6 text-foreground"
                        }`}
                      >
                        <span className="text-base leading-none mt-0.5 w-5 text-center shrink-0" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold leading-snug">{item.name}</span>
                          <span className="block text-xs text-foreground/60 leading-snug mt-0.5">
                            {item.desc}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// HeroButton ← 나중에 스토어 활성화 예정
export function HeroButton() {
  return null;
}

// 콘텐츠 제목 (섹션 헤더 — 모바일에서도 페이지 제목보다 한 단계만 작게, 같은 리듬으로)
export function SectionHeader({ title, subtitle, icon, align = "left" }: { title: string; subtitle?: string; icon?: string; align?: "left" | "center" }) {
  return (
    <div className={`mb-5 sm:mb-8 reveal-up ${align === "center" ? "text-center" : ""}`}>
      <div className={`flex items-center gap-2 mb-1.5 ${align === "center" ? "justify-center" : ""}`}>
        {icon && <span className="text-base sm:text-lg leading-none">{icon}</span>}
        <span className="t-kicker text-secondary-ink">{subtitle || "HERITAGE"}</span>
      </div>
      <h2 className="t-h2 text-foreground">{title}</h2>
    </div>
  );
}
