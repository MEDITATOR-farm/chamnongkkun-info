import type { Metadata } from "next";

const TITLE = "건강보험료 절감 방법 | 거제 농촌 주민";
const DESCRIPTION =
  "거제 농촌 주민이 활용할 수 있는 건강보험료 절감 제도를 정리했습니다. 지역가입자 보험료 경감, 농어업인 지원, 환급 신청까지 한눈에 확인하세요.";
const URL = "https://www.chamnongkkun.com/tips/insurance";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tips/insurance" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-info.png", width: 1200, height: 630, alt: "건강보험료 절감 방법" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-info.png"],
  },
};

export default function InsuranceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
