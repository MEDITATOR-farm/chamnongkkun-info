import fs from "fs";
import path from "path";
import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";
import DailyArchiveClient from "@/components/DailyArchiveClient";
import PageHeader from "@/components/PageHeader";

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
    // 🔒 나만 보기(비공개) 표시가 있는 항목은 일반 화면 초기 목록에서도 제외합니다.
    return Array.isArray(data) ? data.filter((p: any) => p && p.isPrivate !== true) : [];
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
        <div className="text-center mb-6">
          <Link
            href="/"
            className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
          >
            ← 홈으로 돌아가기
          </Link>
        </div>
        <PageHeader kicker="Daily Moments" title="오늘의 일상" icon="📸">
          거제도 농장과 바닷가, 하루의 소소한 풍경을 사진과 영상, 글로 남긴 기록입니다. 사진을 누르면 크게 보실 수 있고 영상은 화면에서 바로 재생됩니다.
        </PageHeader>

        <DailyArchiveClient initialPhotos={photos} />
      </main>

      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
