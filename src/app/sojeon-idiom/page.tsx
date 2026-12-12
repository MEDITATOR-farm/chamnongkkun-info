import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import SojeonIdiomClient, { IdiomItem } from "@/components/SojeonIdiomClient";

export const metadata: Metadata = {
  title: "거꾸로 소전 사자성어 · 매일 한 편 퀴즈와 한자 깨우치기 | 참농꾼",
  description:
    "사자성어 뜻을 보고 소전체 4글자를 끌어다 맞추는 거꾸로 퀴즈! 소전↔해서 변환과 한 글자씩 6단계 순차 빌드업으로 매일 한 편씩 깨우쳐 보세요.",
  alternates: {
    canonical: "/sojeon-idiom",
  },
  openGraph: {
    title: "거꾸로 소전 사자성어 · 매일 한 편 | 참농꾼",
    description:
      "뜻을 보고 소전체 4자를 끌어다 맞추고, 소전↔해서 변환과 한 글자씩 6단계 빌드업으로 스스로 깨우치는 매일 사자성어 코너입니다.",
    url: "https://www.chamnongkkun.com/sojeon-idiom",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 거꾸로 소전 사자성어",
      },
    ],
  },
};

function readInitialIdioms(): IdiomItem[] {
  const filePath = path.join(process.cwd(), "public/data/idioms-365.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export default function SojeonIdiomPage() {
  const initialIdioms = readInitialIdioms();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-24 sm:pt-32 pb-24 sm:pb-36">
        {/* 페이지 헤더 */}
        <header className="text-center mb-8 sm:mb-10 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-[#b83a2d]/25 bg-[#b83a2d]/5 text-[#9c2f24] text-[11px] sm:text-xs font-bold tracking-widest mb-3 uppercase">
            REVERSE SOJEON IDIOM · 매일 한 편 거꾸로 사자성어
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-2.5 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거꾸로 소전 사자성어
          </h1>
          <p
            className="text-sm sm:text-base text-foreground/60 max-w-xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            뜻을 먼저 보고 소전체 4자를 끌어다 맞춘 뒤,
            <br className="hidden sm:block" />
            소전 ↔ 해서 변환과 한 글자씩 6단계 풀이로 스스로 깨우쳐 가는 매일 공부방입니다.
          </p>
        </header>

        {/* 거꾸로 퀴즈 + 양방향 변환 + 글자별 6단계 빌드업 */}
        <SojeonIdiomClient initialIdioms={initialIdioms} />

        {/* 출처 및 저작권 안내 */}
        <section className="mt-12 p-5 sm:p-6 rounded-3xl bg-primary/[0.03] border border-primary/10 text-[11px] sm:text-xs text-foreground/55 leading-relaxed space-y-2">
          <div className="font-bold text-foreground/75 flex items-center justify-between flex-wrap gap-2">
            <span>📚 자료 출처 및 연결 코너</span>
            <div className="flex items-center gap-3">
              <Link href="/haru-sojeon" className="text-[#9c2f24] hover:underline font-bold">
                篆 하루소전 81자 →
              </Link>
              <Link href="/#wisdom" className="text-primary hover:underline font-bold">
                오늘의 인사이트(홈) →
              </Link>
            </div>
          </div>
          <p>
            • <strong>소전체 글꼴/그림 · 자형 분해 · 540부수 분해표</strong>: 崇羲篆體(《說文解字》, 中央研究院 小學堂, CC BY-ND 3.0 TW), 開元小篆(SIL OFL 1.1), 최규화 『한자해례 1800+』 및 『설문해자 540부수의 자형 분해』(저자 허락 게시), shuowen.org(Apache 2.0), libhangul 한자 사전(BSD-3-Clause).
          </p>
        </section>
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 거꾸로 소전 사자성어
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
