import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import FarmingPlanClient, { FarmingPlanData } from "@/components/FarmingPlanClient";

export const metadata: Metadata = {
  title: "실질농사 프로젝트 · 매주 할 일 알림 · 노지 시나리오 | 참농꾼",
  description:
    "거제도 논 복토 토양과 강한 바람, 주말농부 환경에 맞춘 작물 추천(엄나무·복분자·대파·방풍 과실수)과 매주 할 일 알림·영농 기록장입니다.",
  alternates: {
    canonical: "/farming",
  },
  openGraph: {
    title: "실질농사 프로젝트 · 참농꾼 주말농사 비서",
    description:
      "261205 비닐하우스 현황과 노지 3가지 시나리오별 매주 할 일 체크리스트, 캘린더 알림, 토양·작물 정밀 진단까지.",
    url: "https://www.chamnongkkun.com/farming",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 실질농사 프로젝트",
      },
    ],
  },
};

function readFarmingPlan(): FarmingPlanData {
  const filePath = path.join(process.cwd(), "public/data/farming-plan.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as FarmingPlanData;
}

export default function FarmingPage() {
  const data = readFarmingPlan();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-24 sm:pt-32 pb-24 sm:pb-36">
        {/* 페이지 헤더 */}
        <header className="text-center mb-8 sm:mb-10 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[12px] sm:text-xs font-bold tracking-widest mb-3 uppercase">
            REAL FARMING PLAN · 거제도 주말농부 실전 설계
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-2.5 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            실질농사 프로젝트
          </h1>
          <p
            className="text-sm sm:text-base text-foreground/60 max-w-2xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            비닐하우스(261205) 현황과 논 복토·거제 바람·주말 관리 조건을 반영한
            <br className="hidden sm:block" />
            맞춤 작물 추천, 3가지 노지 시나리오, 그리고 매주 할 일 알림·기록장입니다.
          </p>

          <div className="mt-4 flex items-center justify-center gap-2 flex-wrap">
            <Link
              href="/diaries"
              className="px-4 min-h-[44px] inline-flex items-center rounded-full bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold transition-all"
            >
              🌾 농부일기 모아보기
            </Link>
            <Link
              href="/support/farm"
              className="px-4 min-h-[44px] inline-flex items-center rounded-full bg-foreground/5 hover:bg-foreground/10 text-foreground/70 text-xs font-bold transition-all"
            >
              💰 농업 지원금 안내
            </Link>
          </div>
        </header>

        {/* 실질농사 통합 관리 클라이언트 */}
        <FarmingPlanClient data={data} />
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 실질농사 프로젝트
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
