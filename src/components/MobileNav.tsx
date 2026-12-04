"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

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
  
  if (pathname.startsWith("/admin")) return null;

  return (
    <nav className="fixed bottom-0 inset-x-0 z-[100] md:hidden bg-background/95 backdrop-blur-xl border-t border-primary/10 pb-[env(safe-area-inset-bottom,10px)] pt-2 px-2 flex items-center gap-1 overflow-x-auto scrollbar-hide shadow-[0_-4px_20px_rgba(0,0,0,0.04)]">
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
    </nav>
  );
}
