"use client";

import { ReactNode } from "react";
import { useAdminSession } from "@/hooks/useAdminSession";

/**
 * 서버에서 관리자 세션을 확인한 뒤(isAdmin === true)에만 자식을 렌더링합니다.
 * 로그아웃 방문자에게는 DOM 자체가 남지 않습니다. (운영자 전용 링크·버튼 감싸기용)
 */
export default function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useAdminSession();
  return isAdmin ? <>{children}</> : null;
}
