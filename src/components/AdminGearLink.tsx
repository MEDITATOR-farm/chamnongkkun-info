"use client";

import Link from "next/link";
import { useAdminSession } from "@/hooks/useAdminSession";

/**
 * 우상단 ⚙️ 관리자(설정) 아이콘 — 서버에서 관리자 세션을 확인한 뒤(isAdmin === true)에만 렌더링합니다.
 * 로그아웃 방문자에게는 DOM 자체가 없습니다.
 * - variant="header": 공통 SiteHeader (모바일에서만 보이던 기존 모양)
 * - variant="home": 홈 화면 자체 상단 메뉴 (모바일·PC 모두 보이던 기존 모양)
 */
export default function AdminGearLink({ variant = "header" }: { variant?: "header" | "home" }) {
  const { isAdmin } = useAdminSession();
  if (!isAdmin) return null;

  if (variant === "home") {
    return (
      <Link
        href="/admin"
        className="w-11 h-11 -mr-1 md:mr-0 md:w-10 md:h-10 rounded-full bg-primary/5 border border-primary/10 flex items-center justify-center hover:bg-primary/10 transition-all group"
        title="관리자 모드"
      >
        <span className="text-lg group-hover:rotate-45 transition-transform duration-300">⚙️</span>
      </Link>
    );
  }

  return (
    <Link
      href="/admin"
      className="md:hidden w-11 h-11 -mr-1.5 rounded-full flex items-center justify-center text-foreground/70 active:bg-primary/5"
      aria-label="관리자 모드"
    >
      <span className="text-lg" aria-hidden="true">⚙️</span>
    </Link>
  );
}
