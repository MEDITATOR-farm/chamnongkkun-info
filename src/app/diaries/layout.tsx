import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "참농꾼의 농부 일기 | 거제도 농사 기록",
  description:
    "거제도 참농꾼이 흙과 땀으로 적어 내려간 농부 일기입니다. 비닐하우스 작물부터 두릅, 감나무까지 계절마다의 농사 기록을 사진과 함께 남깁니다.",
  // 사이트의 핵심 콘텐츠이므로 검색엔진에 노출합니다.
  alternates: {
    canonical: "/diaries",
  },
  openGraph: {
    title: "참농꾼의 농부 일기 | 거제도 농사 기록",
    description:
      "거제도 참농꾼이 흙과 땀으로 적어 내려간 농부 일기입니다.",
    url: "https://www.chamnongkkun.com/diaries",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-farm.png",
        width: 1200,
        height: 630,
        alt: "참농꾼의 농부 일기",
      },
    ],
  },
};

export default function DiariesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
