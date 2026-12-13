import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import SojeonStampClient from "@/components/SojeonStampClient";

export const metadata: Metadata = {
  title: "소전체 도장 만들기 · 전각 인장·낙관 생성기 | 참농꾼",
  description:
    "원형·세로 타원형·정사각형·직사각형 도장 모양과 방향을 고르고 소전체 한자를 입력하면, 종이에 찍힌 모양과 실제 도장에 새길 좌우 반전 모양 2가지를 투명 PNG로 바로 만들어 줍니다.",
  alternates: {
    canonical: "/sojeon-stamp",
  },
  openGraph: {
    title: "소전체 도장 만들기 · 찍힌 모양 & 새길 모양(좌우반전) | 참농꾼",
    description:
      "원형·타원·정사각·직사각 소전체 전각 도장 제작기! 양각(주문)·음각(백문)·돌질감·투명 PNG 저장까지 무료로 바로 만들어 보세요.",
    url: "https://www.chamnongkkun.com/sojeon-stamp",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 소전체 도장 만들기",
      },
    ],
  },
};

export default function SojeonStampPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-16 sm:pt-28 pb-24 sm:pb-36">
        <header className="text-center mb-2.5 sm:mb-8 reveal-up">
          <span className="hidden sm:inline-block px-3.5 py-1 rounded-full border border-[#b83a2d]/25 bg-[#b83a2d]/5 text-[#9c2f24] text-xs font-bold tracking-widest mb-3 uppercase">
            SOJEON STAMP · 소전체 전각 도장 제작기
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-1 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            소전체 도장 만들기
          </h1>
          <p
            className="hidden sm:block text-sm sm:text-base text-foreground/65 max-w-xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            도장 모양과 방향을 고르고 소전체를 입력하면{" "}
            <strong>찍힌 모양</strong>과 <strong>도장에 새길 모양(좌우 반전)</strong>을 한 번에 만들어 드립니다!
          </p>
        </header>

        <SojeonStampClient />
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 소전체 도장 만들기
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
