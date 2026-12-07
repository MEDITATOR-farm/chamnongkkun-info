import type { Metadata } from "next";

const TITLE = "농업직불금·귀농 지원금 | 2026년 신청 안내";
const DESCRIPTION =
  "2026년 공익직불금 신청 기간부터 자격 요건, 준수 사항까지 꼼꼼하게 안내합니다. 거제에서 농사를 짓거나 귀농을 준비한다면 챙겨야 할 지원금을 확인하세요.";
const URL = "https://www.chamnongkkun.com/support/farm";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/support/farm" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-support.png", width: 1200, height: 630, alt: "농업직불금·귀농 지원금" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-support.png"],
  },
};

export default function FarmSupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
