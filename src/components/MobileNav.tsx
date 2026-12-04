"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const NAV_ITEMS = [
  { href: "/",      icon: "🏡", label: "홈" },
  { href: "/#map",  icon: "🗺️", label: "거제지도" },
  { href: "/#diary", icon: "🌾", label: "농부일기" },
  { href: "/blog",  icon: "📰", label: "거제소식" },
  { href: "/events", icon: "🎪", label: "행사" },
  { href: "/signboards", icon: "🖌️", label: "현판" },
  { href: "/apps",  icon: "🧩", label: "놀이터" },
  { href: "/#daily-photo", icon: "📸", label: "나의일상" },
  { href: "/#wisdom", icon: "📖", label: "오늘의시" },
];

export default function MobileNav() {
  const pathname = usePathname();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showMoreHint, setShowMoreHint] = useState(false);

  // 오른쪽으로 더 넘길 메뉴가 남아 있을 때만 안내(페이드+화살표)를 보여 줍니다.
  const updateHint = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const overflow = el.scrollWidth - el.clientWidth > 4;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setShowMoreHint(overflow && !atEnd);
  }, []);

  useEffect(() => {
    updateHint();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateHint, { passive: true });
    window.addEventListener("resize", updateHint);
    return () => {
      el.removeEventListener("scroll", updateHint);
      window.removeEventListener("resize", updateHint);
    };
  }, [updateHint, pathname]);

  if (pathname.startsWith("/admin")) return null;

  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed bottom-0 inset-x-0 z-[100] md:hidden bg-background/95 backdrop-blur-xl border-t border-primary/10 pb-[env(safe-area-inset-bottom,10px)] pt-2 shadow-[0_-4px_20px_rgba(0,0,0,0.04)]"
    >
      <div className="relative">
        <div
          ref={scrollRef}
          className="flex items-center gap-1 px-2 overflow-x-auto scrollbar-hide"
        >
          {NAV_ITEMS.map(({ href, icon, label }) => {
            const isActive = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center justify-center gap-1 shrink-0 min-w-[54px] py-1 px-1 rounded-xl transition-all active:scale-90"
              >
                <span className={`text-lg leading-none transition-all ${isActive ? 'scale-110 drop-shadow-md' : 'opacity-55 grayscale'}`}>{icon}</span>
                <span className={`text-[10px] leading-tight font-bold tracking-tight whitespace-nowrap transition-colors ${isActive ? 'text-primary' : 'text-foreground/50'}`}>
                  {label}
                </span>
              </Link>
            );
          })}
        </div>

        {/* 가로로 넘길 수 있다는 안내: 오른쪽 페이드 + 화살표 (끝까지 넘기면 사라짐) */}
        <button
          type="button"
          aria-label="메뉴 더 보기"
          onClick={() => scrollRef.current?.scrollBy({ left: 200, behavior: "smooth" })}
          className={`absolute inset-y-0 right-0 flex items-center justify-end pl-10 pr-1 bg-gradient-to-l from-background via-background/90 to-transparent transition-opacity duration-300 ${
            showMoreHint ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        >
          <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 border border-primary/25 text-primary text-sm font-black leading-none shadow-sm">
            ›
          </span>
        </button>
      </div>
    </nav>
  );
}
