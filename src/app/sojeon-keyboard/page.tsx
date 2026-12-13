import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import SojeonKeyboardClient from "@/components/SojeonKeyboardClient";

export const metadata: Metadata = {
  title: "소전 한자 키보드 · 해서체 선택으로 소전체 입력 | 참농꾼",
  description:
    "한글을 치고 한자(漢) 키를 눌러 해서체 한자를 선택하면 실제 소전체 글자가 입력되는 하이브리드 소전 한자 키보드입니다. 카카오톡 이미지 공유, 공부 필기, 유니코드 18.0 소전 복사까지 지원합니다.",
  alternates: {
    canonical: "/sojeon-keyboard",
  },
  openGraph: {
    title: "소전 한자 키보드 · 해서체 선택 → 소전체 입력 | 참농꾼",
    description:
      "한자 키를 눌러 해서체 한자를 고르면 소전체로 입력! 카카오톡 이미지 공유, 필기장 저장, 유니코드 18.0 소전 복사까지 한 번에.",
    url: "https://www.chamnongkkun.com/sojeon-keyboard",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 소전 한자 키보드",
      },
    ],
  },
};

export default function SojeonKeyboardPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-3 sm:px-6 pt-16 sm:pt-28 pb-24 sm:pb-36">
        <header className="text-center mb-2 sm:mb-7 reveal-up">
          <span className="hidden sm:inline-block px-3.5 py-1 rounded-full border border-[#b83a2d]/25 bg-[#b83a2d]/5 text-[#9c2f24] text-xs font-bold tracking-widest mb-3 uppercase">
            SOJEON KEYBOARD · 하이브리드 소전 한자 입력기
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-1 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            소전 한자 키보드
          </h1>
          <p
            className="hidden sm:block text-sm sm:text-base text-foreground/65 max-w-xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            한글 입력 → <strong>漢 한자</strong> 키로 해서체 선택 → <strong>소전체</strong>로 바로 출력!
          </p>
        </header>

        <SojeonKeyboardClient />
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 소전 한자 키보드
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
