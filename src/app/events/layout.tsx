import type { Metadata } from "next";

// 거제 행사·공연 일정은 매일 공개 자료로 갱신되는 실제 운영 페이지입니다.
export const metadata: Metadata = {
  title: "거제 행사 · 공연 일정 | 참농꾼",
  description:
    "거제시문화예술재단 등 공개 자료로 매일 정리하는 거제의 공연·축제·문화 행사 일정입니다. 날짜와 장소, 관람 정보를 한눈에 확인하세요.",
  alternates: {
    canonical: "/events",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "거제 행사 · 공연 일정 | 참농꾼",
    description:
      "거제에서 열리는 공연·축제·문화 행사 일정을 날짜·장소와 함께 정리했습니다.",
    url: "https://www.chamnongkkun.com/events",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-event.png",
        width: 1200,
        height: 630,
        alt: "거제 행사 · 공연 일정",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "거제 행사 · 공연 일정 | 참농꾼",
    description:
      "거제에서 열리는 공연·축제·문화 행사 일정을 날짜·장소와 함께 정리했습니다.",
    images: ["/og/og-event.png"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
