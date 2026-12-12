import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import HaruSojeonClient, { HaruSojeonData } from "@/components/HaruSojeonClient";

export const metadata: Metadata = {
  title: "하루소전 · 기본 소전체 81자 공부 | 참농꾼",
  description:
    "최규화 선생님의 분해코드와 기본 소전체 81자를 바탕으로 하루에 한 글자씩 소전↔해서 변환, 의미 확장, 거꾸로 확인까지 익히는 학습 코너입니다.",
  alternates: {
    canonical: "/haru-sojeon",
  },
  openGraph: {
    title: "하루소전 · 기본 소전체 81자 공부 | 참농꾼",
    description:
      "기본 소전체 81자를 하루에 한 자씩! 소전 만나기부터 최선생 분해코드, 의미 발전, 거꾸로 확인, 파생 낱말까지.",
    url: "https://www.chamnongkkun.com/haru-sojeon",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 하루소전 - 기본 소전체 81자",
      },
    ],
  },
};

function readHaruSojeonData(): HaruSojeonData {
  const filePath = path.join(process.cwd(), "public/data/haru-sojeon.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw) as HaruSojeonData;
}

export default function HaruSojeonPage() {
  const data = readHaruSojeonData();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-24 sm:pt-32 pb-24 sm:pb-36">
        {/* 페이지 헤더 */}
        <header className="text-center mb-8 sm:mb-10 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-[#b83a2d]/25 bg-[#b83a2d]/5 text-[#9c2f24] text-[11px] sm:text-xs font-bold tracking-widest mb-3 uppercase">
            HARU SOJEON · 하루 한 자 소전체 공부
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-2.5 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            하루소전 · 기본 소전체 81자
          </h1>
          <p
            className="text-sm sm:text-base text-foreground/60 max-w-xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            소전체 한 글자를 만나 해서로 바꾸고, 최선생의 분해코드로 풀어
            <br className="hidden sm:block" />
            거꾸로 확인하고 파생 글자까지 넓혀 가는 매일 한 자 학습 코너입니다.
          </p>
        </header>

        {/* 8단계 하루소전 학습 컴포넌트 */}
        <HaruSojeonClient data={data} />

        {/* 출처 및 저작권 안내 (meditator-farm.github.io/sojeon THIRD_PARTY_NOTICES 준수) */}
        <section className="mt-12 p-5 sm:p-6 rounded-3xl bg-primary/[0.03] border border-primary/10 text-[11px] sm:text-xs text-foreground/55 leading-relaxed space-y-2">
          <div className="font-bold text-foreground/75 flex items-center justify-between flex-wrap gap-2">
            <span>📚 자료 출처 및 저작권 안내</span>
            <Link
              href="/apps"
              className="text-primary hover:underline font-bold"
            >
              해서 → 소전 변환기 앱 보기 →
            </Link>
          </div>
          <p>
            • <strong>기초자 81 · 분해코드 · 한자 원리 · 540부수 분해표</strong>: 최규화, 『한자해례 1800+』 및 『설문해자 540부수의 자형 분해』(도서출판 한자해례), 한자해례 채널 「기초자81」 영상 — 저작권은 저자에게 있으며, 저자의 허락을 받아{" "}
            <a
              href="https://meditator-farm.github.io/sojeon/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline"
            >
              meditator-farm.github.io/sojeon
            </a>
            에 게시된 자료를 바탕으로 구성했습니다.
          </p>
          <p>
            • <strong>소전체 글꼴/그림</strong>: 崇羲篆體(《說文解字》, 中央研究院 小學堂, CC BY-ND 3.0 TW, 글자 모양 수정 없이 표시) 및 開元小篆(SIL OFL 1.1), 훈음 사전(libhangul BSD-3-Clause / Unicode Unihan).
          </p>
        </section>
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 하루소전
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
