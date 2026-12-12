import fs from "fs";
import path from "path";
import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";
import DailyArchiveClient from "@/components/DailyArchiveClient";

export const metadata: Metadata = {
  title: "오늘의 일상 · 거제도 농부의 하루 사진 기록 | 참농꾼",
  description: "거제도 참농꾼이 매일 기록한 농장과 일상의 소소한 순간들을 사진으로 모아봅니다.",
  alternates: {
    canonical: "/daily",
  },
  openGraph: {
    title: "오늘의 일상 · 참농꾼 사진 기록",
    description: "거제도 참농꾼이 매일 기록한 농장과 일상의 소소한 순간들을 사진으로 모아봅니다.",
    url: "https://www.chamnongkkun.com/daily",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 오늘의 일상",
      },
    ],
  },
};

function loadPhotos() {
  const filePath = path.join(process.cwd(), "public/data/photos.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default function DailyPage() {
  const photos = loadPhotos();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-16 sm:pb-24">
        <header className="text-center mb-10 sm:mb-14 reveal-up">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] text-sm font-bold text-foreground/60 hover:text-primary mb-2"
          >
            ← 홈으로 돌아가기
          </Link>
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-bold tracking-widest mb-3 uppercase">
              DAILY MOMENTS · 오늘의 일상
            </span>
          </div>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black text-foreground tracking-tight mb-2.5 sm:mb-3"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            📸 오늘의 일상
          </h1>
          <p
            className="text-sm sm:text-base text-foreground/70 max-w-xl mx-auto leading-relaxed"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제도 농장과 바닷가, 하루의 소소한 풍경을 사진으로 남긴 기록입니다.
            <br className="hidden sm:block" />
            사진을 누르면 크게 보실 수 있습니다.
          </p>
        </header>

        <DailyArchiveClient initialPhotos={photos} />
      </main>

      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
