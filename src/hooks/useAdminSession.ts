"use client";

import { useEffect, useState } from "react";
import { resolveAdminPassword } from "@/lib/adminSession";

export type AdminStatus = "checking" | "guest" | "admin";

/**
 * 일반 화면에서 관리자 로그인 상태를 확인합니다.
 * - localStorage의 30일 세션(CHAMNONG_ADMIN_SESSION)을 서버에 다시 확인해 정합니다.
 * - status === "checking" 동안은 아직 판단 전이므로, 목록 요청은 status가 정해진 뒤에 보냅니다.
 */
export function useAdminSession() {
  const [status, setStatus] = useState<AdminStatus>("checking");
  const [adminPassword, setAdminPassword] = useState("");

  useEffect(() => {
    let active = true;
    resolveAdminPassword()
      .then((pw) => {
        if (!active) return;
        if (pw) {
          setAdminPassword(pw);
          setStatus("admin");
        } else {
          setStatus("guest");
        }
      })
      .catch(() => {
        if (active) setStatus("guest");
      });
    return () => {
      active = false;
    };
  }, []);

  return {
    status,
    isAdmin: status === "admin",
    adminPassword,
  };
}
