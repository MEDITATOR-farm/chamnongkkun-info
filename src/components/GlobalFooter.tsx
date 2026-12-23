"use client";

import { usePathname } from "next/navigation";
import SiteFooter from "@/components/SiteFooter";

// 모든 공개 페이지 맨 아래에 공통 푸터를 한 번만 붙입니다.
// 관리자 화면(/admin)만 제외합니다 — MobileNav와 같은 기준입니다.
export default function GlobalFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return <SiteFooter />;
}
