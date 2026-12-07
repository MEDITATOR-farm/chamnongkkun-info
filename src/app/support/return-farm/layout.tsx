import type { Metadata } from "next";

const TITLE = "귀농귀촌 지원금 | 거제로 이사 준비";
const DESCRIPTION =
  "거제로의 새로운 도전을 꿈꾸는 귀농귀촌인을 위한 정착 자금과 주택 수리비 지원 가이드입니다. 귀농 절차와 신청 시기, 준비물을 함께 정리했습니다.";
const URL = "https://www.chamnongkkun.com/support/return-farm";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/support/return-farm" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-rural.png", width: 1200, height: 630, alt: "귀농귀촌 지원금" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-rural.png"],
  },
};

export default function ReturnFarmLayout({ children }: { children: React.ReactNode }) {
  return children;
}
