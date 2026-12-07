import type { Metadata } from "next";

const TITLE = "거제시 맞춤형 복지 서비스";
const DESCRIPTION =
  "거제시민의 행복한 삶을 위해 제공되는 연령별·대상별 복지 혜택을 모았습니다. 놓치기 쉬운 복지 사각지대 지원과 신청 방법을 확인하세요.";
const URL = "https://www.chamnongkkun.com/welfare";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/welfare" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-welfare.png", width: 1200, height: 630, alt: "거제시 맞춤형 복지 서비스" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-welfare.png"],
  },
};

export default function WelfareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
