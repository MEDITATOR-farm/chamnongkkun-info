import Link from "next/link";
import { NavLinks } from "@/components/GlassCard";
import { WeatherWidgetCompact } from "@/components/WeatherWidget";

// 블로그 상세처럼 자체 레이아웃을 가진 페이지에서도 같은 상단 메뉴를 보여주기 위한 공통 헤더입니다.
export default function SiteHeader() {
  return (
    <nav className="fixed top-0 inset-x-0 z-50 h-16 sm:h-20 px-4 sm:px-6 md:px-12 flex items-center justify-between bg-background/90 backdrop-blur-xl border-b border-primary/5">
      <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
        <img
          src="/logo.png"
          alt="참농꾼 로고"
          className="h-8 sm:h-10 w-auto object-contain transition-transform group-hover:scale-110 duration-300"
        />
        <span className="text-lg sm:text-xl font-serif font-black tracking-tighter text-foreground group-hover:text-primary transition-colors">
          참농꾼
        </span>
      </Link>
      <div className="flex items-center gap-2.5 sm:gap-4">
        <NavLinks />
        <WeatherWidgetCompact />
      </div>
    </nav>
  );
}
