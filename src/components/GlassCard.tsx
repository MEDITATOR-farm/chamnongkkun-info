"use client";
import Link from "next/link";
import { ReactNode } from "react";

// 카드 공통 컨테이너
export function GlassCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass-nature rounded-[32px] p-6 transition-all duration-500 hover:shadow-2xl hover:shadow-primary/5 ${className}`}>
      {children}
    </div>
  );
}

// 네비게이션 링크
export function NavLinks() {
  const links = [
    { name: "기록", href: "/" },
    { name: "실질농사", href: "/farming" },
    { name: "거제지도", href: "/#map" },
    { name: "오늘의시", href: "/#wisdom" },
    { name: "현판이야기", href: "/signboards" },
    { name: "하루소전", href: "/haru-sojeon" },
    { name: "소전성어", href: "/sojeon-idiom" },
    { name: "소전자판", href: "/sojeon-keyboard" },
    { name: "소전도장", href: "/sojeon-stamp" },
    { name: "블로그", href: "/blog" },
    { name: "행사", href: "/events" },
    { name: "생활정보", href: "/tips", desktopOnly: true },
    { name: "앱 놀이터", href: "/apps" },
    { name: "소개", href: "/about" },
  ];

  return (
    <div className="hidden md:flex gap-4 lg:gap-6 items-center">
      {links.map((link) => (
        <Link
          key={link.name}
          href={link.href}
          className={`text-sm font-semibold text-foreground/70 hover:text-primary transition-colors relative group whitespace-nowrap ${
            // 「생활정보」는 메뉴가 늘어나 768px에서 겹치지 않도록 넓은 화면에서만 보입니다. (푸터·모바일 더보기에는 항상 있음)
            "desktopOnly" in link && link.desktopOnly ? "hidden lg:inline" : ""
          }`}
        >
          {link.name}
          <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-primary transition-all group-hover:w-full"></span>
        </Link>
      ))}
    </div>
  );
}

// HeroButton ← 나중에 스토어 활성화 예정
export function HeroButton() {
  return null;
}

// 콘텐츠 제목 (섹션 헤더)
export function SectionHeader({ title, subtitle, icon }: { title: string; subtitle?: string; icon?: string }) {
  return (
    <div className="mb-10 reveal-up">
      <div className="flex items-center gap-2 mb-2">
        {icon && <span className="text-xl">{icon}</span>}
        <span className="text-xs font-black tracking-[0.2em] text-secondary-ink uppercase">{subtitle || "HERITAGE"}</span>
      </div>
      <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground">{title}</h2>
    </div>
  );
}
