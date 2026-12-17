import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import PageHeader from "@/components/PageHeader";
import CheonjamunClient, {
  type CheonjamunDataset,
  type CheonjamunState,
} from "@/components/CheonjamunClient";

export const metadata: Metadata = {
  title: "오늘의 천자문 · 하루 한 절 소전체 8자 | 참농꾼",
  description:
    "매주 평일 아침 6시 30분(공휴일 제외), 천자문 1,000자를 하루 8글자(1절)씩 실제 소전체·해서체·훈음·쉬운 풀이와 함께 갤러리 카드로 만나보는 코너입니다.",
  alternates: {
    canonical: "/cheonjamun",
  },
  openGraph: {
    title: "오늘의 천자문 · 하루 한 절 소전체 8자 | 참농꾼",
    description:
      "소전체 8글자 → 해서체·훈음 → 쉬운 풀이까지 카드 한 장에! 평일 아침마다 순서대로 이어지는 소전체 천자문 125절.",
    url: "https://www.chamnongkkun.com/cheonjamun",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 오늘의 천자문 - 소전체 하루 8자",
      },
    ],
  },
};

function readCheonjamunData(): CheonjamunDataset {
  const filePath = path.join(process.cwd(), "public/data/cheonjamun-125.json");
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as CheonjamunDataset;
}

function readCheonjamunState(): CheonjamunState {
  const filePath = path.join(process.cwd(), "public/data/cheonjamun-state.json");
  if (!fs.existsSync(filePath)) {
    return { nextVerse: 1, lastSentDate: null, lastSentVerse: null, totalSent: 0, updatedAt: null };
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8")) as CheonjamunState;
  } catch {
    return { nextVerse: 1, lastSentDate: null, lastSentVerse: null, totalSent: 0, updatedAt: null };
  }
}

export default function CheonjamunPage() {
  const dataset = readCheonjamunData();
  const state = readCheonjamunState();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-20 sm:pt-28 pb-24 sm:pb-36">
        <PageHeader
          kicker="Daily Cheonjamun"
          title="오늘의 천자문"
          tone="accent"
          className="!mb-5 sm:!mb-8"
        >
          평일 아침 6시 30분(공휴일 제외), 천자문 8글자를 소전체·해서체·쉬운 풀이와 함께 갤러리 카드로 만나보세요.
        </PageHeader>

        <CheonjamunClient dataset={dataset} initialState={state} />
      </main>

      <footer className="bg-primary/5 border-t border-primary/5 py-10 pb-24 md:pb-12 text-center">
        <p className="text-foreground/30 text-xs font-bold tracking-widest uppercase">
          © 2026 Chamnongkkun · 오늘의 천자문
        </p>
      </footer>

      <ScrollToTop />
    </div>
  );
}
