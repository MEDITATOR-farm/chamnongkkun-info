import Link from "next/link";
import { NavLinks } from "@/components/GlassCard";
import { WeatherWidgetCompact } from "@/components/WeatherWidget";

// 블로그 상세처럼 자체 레이아웃을 가진 페이지에서도 같은 상단 메뉴를 보여주기 위한 공통 헤더입니다.
// 모바일에서는 높이 56px · 사실상 불투명 배경으로 두어, 스크롤할 때 아래 글자가 비쳐 보이지 않게 합니다.
export default function SiteHeader() {
  return (
    <nav className="fixed top-0 inset-x-0 z-50 h-14 sm:h-20 px-4 sm:px-6 md:px-12 flex items-center justify-between bg-background/98 md:bg-background/90 backdrop-blur-xl border-b border-primary/10 md:border-primary/5">
      <Link href="/" className="flex items-center gap-2 sm:gap-3 group -mx-1 px-1 min-h-[44px]">
        <img
          src="/logo-128.webp"
          alt="참농꾼 로고"
          width={128}
          height={128}
          className="h-7 sm:h-10 w-auto object-contain transition-transform group-hover:scale-110 duration-300"
        />
        <span className="text-lg sm:text-xl font-serif font-black tracking-tighter text-foreground group-hover:text-primary transition-colors">
          참농꾼
        </span>
      </Link>
      <div className="flex items-center gap-2.5 sm:gap-4">
        <NavLinks />
        <WeatherWidgetCompact />
        <Link
          href="/admin"
          className="md:hidden w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-foreground/70 active:bg-primary/5"
          aria-label="관리자 모드"
        >
          <span className="text-lg" aria-hidden="true">⚙️</span>
        </Link>
      </div>
    </nav>
  );
}
