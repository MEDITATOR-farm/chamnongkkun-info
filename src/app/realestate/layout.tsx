import type { Metadata } from "next";

const TITLE = "거제 부동산 시세 | 아파트·상가·토지 실거래가";
const DESCRIPTION =
  "거제시 주요 지역의 아파트, 상가, 토지 실거래가와 최신 부동산 동향을 정리했습니다. 거제 이사를 준비하거나 집을 알아볼 때 참고하세요.";
const URL = "https://www.chamnongkkun.com/realestate";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/realestate" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-estate.png", width: 1200, height: 630, alt: "거제 부동산 시세" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-estate.png"],
  },
};

export default function RealEstateLayout({ children }: { children: React.ReactNode }) {
  return children;
}
