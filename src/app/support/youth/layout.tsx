import type { Metadata } from "next";

const TITLE = "청년 지원 정보 | 거제 청년 지원금";
const DESCRIPTION =
  "사회에 첫발을 내딛는 거제 청년들을 위한 정부와 시의 다양한 지원금 혜택을 모았습니다. 신청 자격과 시기, 준비 서류를 확인하세요.";
const URL = "https://www.chamnongkkun.com/support/youth";

// 예전에 정리한 참고 페이지라 검색엔진 노출은 막아 두되, 공유할 때는 이 페이지의 카드가 뜨도록 합니다.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false, follow: true },
  alternates: { canonical: "/support/youth" },
  openGraph: {
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    url: URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "article",
    images: [{ url: "/og/og-support.png", width: 1200, height: 630, alt: "거제 청년 지원 정보" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | 참농꾼`,
    description: DESCRIPTION,
    images: ["/og/og-support.png"],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
