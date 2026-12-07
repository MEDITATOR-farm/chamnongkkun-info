import type { Metadata } from "next";

// 정보센터 첫 화면. 공유하면 이 페이지의 제목·설명·카드가 뜨도록 메타데이터를 지정합니다.
const TITLE = "생활정보 센터 | 거제 생활 혜택 모음";
const DESCRIPTION =
  "거제에서 살아가는 데 바로 쓸모 있는 생활 정보를 한곳에 모았습니다. 건강보험료 절감, 복지 혜택, 부동산 시세, 농업직불금과 귀농귀촌·청년 지원까지 정리했습니다.";
const URL = "https://www.chamnongkkun.com/tips";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tips" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og/og-info.png", width: 1200, height: 630, alt: "참농꾼 생활정보 센터" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-info.png"],
  },
};

export default function TipsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
