import type { Metadata } from "next";

const TITLE = "2027년 예산 확대 · 달라지는 제도와 혜택 총정리";
const DESCRIPTION =
  "2027년 정부 예산 825조 원, 거제시 예산 1조 4,152억 원 시대에 달라지는 생활 혜택을 한눈에 모았습니다. 기초연금·아동기본수당·혼인지원금·밭직불금·최저임금·거제 치매검사비 확대까지 미리 확인하세요.";
const URL = "https://www.chamnongkkun.com/tips/2027-benefits";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tips/2027-benefits" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [
      {
        url: "/og/og-info.png",
        width: 1200,
        height: 630,
        alt: "2027년 달라지는 제도와 혜택 총정리",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-info.png"],
  },
};

export default function Benefits2027Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
