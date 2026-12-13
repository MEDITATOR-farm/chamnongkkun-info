import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import SojeonKeyboardClient from "@/components/SojeonKeyboardClient";
import PageHeader from "@/components/PageHeader";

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
        <PageHeader
          kicker="Sojeon Keyboard"
          title="소전 한자 키보드"
          tone="accent"
          introOn="desktop"
          className="!mb-3 sm:!mb-8"
        >
          한글 입력 → 漢 한자 키로 해서체 선택 → 소전체로 바로 출력!
        </PageHeader>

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
