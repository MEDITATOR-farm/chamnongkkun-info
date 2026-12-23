"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  markPendingHashScroll,
  scheduleAccurateHashScroll,
} from "@/lib/scrollToHash";
import { SITE_NAV_GROUPS, isNavGroupActive, isNavItemActive } from "@/lib/siteNav";

// 카드 공통 컨테이너 (둥글기 24px·여백 한 단계로 통일)
export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass-nature rounded-3xl p-5 sm:p-6 transition-shadow duration-300 hover:shadow-xl hover:shadow-primary/5 ${className}`}>
      {children}
    </div>
  );
}

// PC 상단 네비게이션 (공통 메뉴표 siteNav의 4개 그룹 드롭다운 — 모든 꼭지 누락 없이 표시)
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

  return (
    <div ref={navRef} className="hidden md:flex items-center gap-1 lg:gap-2">
      {SITE_NAV_GROUPS.map((group, groupIndex) => {
        const active = isNavGroupActive(group, pathname);
        const isOpen = openMenu === group.name;
        const alignRight = groupIndex >= SITE_NAV_GROUPS.length - 1;
        return (
          <div
            key={group.id}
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
                className={`absolute top-full pt-2 z-[90] min-w-[260px] max-w-[calc(100vw-2rem)] ${
                  alignRight ? "right-0" : "left-0"
                }`}
              >
                <div className="rounded-2xl bg-background/98 backdrop-blur-xl border border-primary/15 shadow-xl shadow-primary/10 p-1.5 space-y-0.5">
                  {group.items.map((item) => {
                    const itemActive = isNavItemActive(item, pathname);
                    const itemClass = `flex items-start gap-2.5 px-3 py-2.5 rounded-xl transition-colors ${
                      itemActive
                        ? "bg-primary/10 text-primary"
                        : "hover:bg-primary/6 text-foreground"
                    }`;
                    const itemBody = (
                      <>
                        <span className="text-base leading-none mt-0.5 w-5 text-center shrink-0" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold leading-snug">{item.name}</span>
                          <span className="block text-xs text-foreground/60 leading-snug mt-0.5">
                            {item.desc}
                          </span>
                        </span>
                      </>
                    );

                    if (item.external) {
                      return (
                        <a
                          key={item.href}
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          role="menuitem"
                          onClick={() => setOpenMenu(null)}
                          className={itemClass}
                        >
                          {itemBody}
                        </a>
                      );
                    }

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
                        className={itemClass}
                      >
                        {itemBody}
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
