"use client";

import React from "react";
import Link from "next/link";
import type { AdminStatus } from "@/hooks/useAdminSession";
import { clearAdminSession } from "@/lib/adminSession";

/**
 * 목록 화면 상단에 붙는 작고 단정한 관리자 인증 상태 막대.
 * - 비로그인: 작은 "관리자 로그인" 링크만 보입니다. (비공개 글은 전혀 보이지 않음)
 * - 관리자 로그인(30일 세션): 비공개 글도 표시 중임을 알리고 로그아웃을 할 수 있습니다.
 */
export default function AdminModeBar({
  status,
  className = "",
}: {
  status: AdminStatus;
  className?: string;
}) {
  if (status === "checking") {
    return (
      <div className={`flex justify-end ${className}`}>
        <span className="t-meta font-bold text-foreground/45 min-h-[44px] inline-flex items-center px-1">
          관리자 상태 확인 중…
        </span>
      </div>
    );
  }

  if (status === "admin") {
    return (
      <div className={`flex justify-end ${className}`}>
        <span className="inline-flex items-center gap-1.5 min-h-[44px] pl-3 pr-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 t-meta font-bold">
          <span aria-hidden="true">🔓</span>
          <span>관리자 모드 · 비공개 글 표시 중</span>
          <button
            type="button"
            onClick={() => {
              clearAdminSession();
              window.location.reload();
            }}
            className="min-h-[36px] px-3 ml-0.5 rounded-full bg-white/80 hover:bg-white text-amber-900 t-meta font-bold border border-amber-200/80 cursor-pointer"
          >
            로그아웃
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className={`flex justify-end ${className}`}>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 min-h-[44px] px-3 rounded-full text-foreground/55 hover:text-primary hover:bg-primary/5 t-meta font-bold transition-colors"
        title="관리자 로그인"
      >
        <span aria-hidden="true">🔒</span>
        <span>관리자 로그인</span>
      </Link>
    </div>
  );
}

/**
 * 관리자로 로그인했을 때만 보이는 목록 필터 꼭지 — "전체" / "🔒 나만 보기".
 */
export function AdminPrivateFilter({
  value,
  onChange,
  allCount,
  privateCount,
  className = "",
}: {
  value: "all" | "private";
  onChange: (next: "all" | "private") => void;
  allCount: number;
  privateCount: number;
  className?: string;
}) {
  const base =
    "inline-flex items-center justify-center gap-1 min-h-[44px] px-4 rounded-full t-caption font-bold transition-colors cursor-pointer";
  return (
    <div className={`flex items-center gap-2 flex-wrap ${className}`} role="group" aria-label="비공개 글 필터">
      <button
        type="button"
        aria-pressed={value === "all"}
        onClick={() => onChange("all")}
        className={`${base} ${
          value === "all"
            ? "bg-primary text-white shadow-sm shadow-primary/15"
            : "bg-white/80 text-foreground/70 border border-primary/15 hover:bg-primary/5"
        }`}
      >
        전체 <span className={value === "all" ? "text-white/75" : "text-foreground/45"}>{allCount}</span>
      </button>
      <button
        type="button"
        aria-pressed={value === "private"}
        onClick={() => onChange("private")}
        className={`${base} ${
          value === "private"
            ? "bg-amber-600 text-white shadow-sm shadow-amber-200"
            : "bg-amber-50 text-amber-800 border border-amber-200/80 hover:bg-amber-100"
        }`}
      >
        <span aria-hidden="true">🔒</span> 나만 보기 <span className={value === "private" ? "text-white/75" : "text-amber-700/60"}>{privateCount}</span>
      </button>
    </div>
  );
}

/** 카드 위에 붙는 "🔒 나만 보기" 배지 */
export function PrivateBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 px-2 py-0.5 t-meta font-bold whitespace-nowrap ${className}`}
    >
      <span aria-hidden="true">🔒</span> 나만 보기
    </span>
  );
}
