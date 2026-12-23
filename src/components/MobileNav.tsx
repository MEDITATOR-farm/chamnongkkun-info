"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  markPendingHashScroll,
  scheduleAccurateHashScroll,
} from "@/lib/scrollToHash";
import { MOBILE_TABS, SITE_NAV_GROUPS } from "@/lib/siteNav";

// 하단 탭은 5칸(홈·농부일기·오늘일상·현판이야기·전체메뉴)만 두고,
// 나머지 메뉴는 「전체메뉴」 시트에서 공통 메뉴표(siteNav)의 4개 그룹으로 엽니다.
// (360px 화면에서도 가로 스크롤·라벨 가림 없이 한 줄에 들어갑니다.)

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

  const closeSheet = () => {
    // body 스크롤 잠금을 React 리렌더 전에 즉시 해제해 #map/#wisdom 점프가 씹히지 않게!
    document.body.style.overflow = "";
    setMoreOpen(false);
  };

  const handleSheetLinkClick = (
    href: string,
    e: React.MouseEvent<HTMLAnchorElement>
  ) => {
    closeSheet();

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
      {/* 전체메뉴 시트 (세로 스크롤 지원으로 작은 화면에서도 모든 꼭지 잘림 없음!) */}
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
              {SITE_NAV_GROUPS.map((group) => (
                <div key={group.id}>
                  <h3 className="px-2 mb-1.5 text-xs font-black tracking-wider text-primary/80">
                    {group.name}
                  </h3>
                  <ul className="grid grid-cols-3 gap-1">
                    {group.items.map((item) => {
                      const inner = (
                        <>
                          <span className="text-xl leading-none" aria-hidden="true">{item.icon}</span>
                          <span className="text-xs font-bold leading-tight text-foreground break-keep">{item.name}</span>
                          <span className="text-xs leading-tight text-foreground/65 line-clamp-1">{item.desc}</span>
                        </>
                      );
                      const itemClass =
                        "flex w-full min-h-[74px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-center active:bg-primary/5";

                      if (item.external) {
                        return (
                          <li key={item.href}>
                            <a
                              href={item.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={closeSheet}
                              className={itemClass}
                            >
                              {inner}
                            </a>
                          </li>
                        );
                      }

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={(e) => handleSheetLinkClick(item.href, e)}
                            className={itemClass}
                          >
                            {inner}
                          </Link>
                        </li>
                      );
                    })}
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
          {MOBILE_TABS.map(({ href, icon, label }) => {
            const isActive =
              href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={(e) => {
                  if (moreOpen) closeSheet();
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
            <span className="text-xs leading-tight font-bold tracking-tight whitespace-nowrap text-foreground/70">
              전체메뉴
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
