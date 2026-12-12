import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import SignboardsClient, { SignboardItem } from "@/components/SignboardsClient";
import KakaoShareButton from "@/components/KakaoShareButton";

export const metadata: Metadata = {
  title: "현판과 글씨 이야기 | 참농꾼",
  description: "길 위에서 만난 옛 현판, 주련, 서예 글씨를 사진과 쉬운 설명으로 기록한 공간입니다.",
  alternates: {
    canonical: "/signboards",
  },
  openGraph: {
    title: "현판과 글씨 이야기 | 참농꾼",
    description: "길 위에서 만난 옛 현판, 주련, 서예 글씨를 사진과 쉬운 설명으로 기록한 공간입니다.",
    url: "https://www.chamnongkkun.com/signboards",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "현판과 글씨 이야기",
      },
    ],
  },
};

function readSignboards(): SignboardItem[] {
  const filePath = path.join(process.cwd(), "public/data/signboards.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default function SignboardsPage() {
  const signboards = readSignboards();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      {/* ── 본문 영역 (모바일 기본 여백) ── */}
      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-20 sm:pt-28 pb-16">
        {/* 페이지 헤더 */}
        <header className="text-center mb-8 sm:mb-12 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[12px] sm:text-xs font-bold tracking-widest mb-3 sm:mb-5 uppercase">
            SIGNBOARD &amp; CALLIGRAPHY · 먹향의 기록
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-3 sm:mb-5"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            현판과 글씨 이야기
          </h1>
          <p
            className="text-sm sm:text-lg text-foreground/70 max-w-xl mx-auto leading-relaxed px-2"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            사찰과 서원, 오래된 집 처마 아래 걸린 현판과 글씨들을
            <br className="hidden sm:block" /> 사진과 함께 차곡차곡 기록해 둡니다.
          </p>

          <div className="mt-5 sm:mt-6 flex items-center justify-center gap-2 sm:gap-3">
            <Link
              href="/admin#signboard"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 active:scale-[0.99] transition-all"
            >
              <span>🖌️</span>
              <span>현판 올리기</span>
            </Link>
            <KakaoShareButton
              title="현판과 글씨 이야기 | 참농꾼"
              text="사찰과 서원, 오래된 집 처마 아래 걸린 현판과 글씨 이야기를 함께 보실래요?"
              url="/signboards"
              label="이 페이지 공유하기"
              compact
            />
          </div>
        </header>

        {/* 현판 갤러리 */}
        <SignboardsClient signboards={signboards} />
      </main>

      {/* ── 푸터 ── */}
      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/70 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 현판과 글씨 이야기
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
