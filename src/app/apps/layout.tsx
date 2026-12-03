import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "참농꾼 앱 놀이터 | 직접 만든 웹앱 모음",
  description:
    "참농꾼이 직접 만든 미니 웹앱과 웹 게임을 브라우저에서 바로 실행해 보세요. 해서를 소전으로 바꾸는 변환기 등 유용한 도구를 모아 두었습니다.",
  alternates: {
    canonical: "/apps",
  },
  openGraph: {
    title: "참농꾼 앱 놀이터 | 직접 만든 웹앱 모음",
    description:
      "참농꾼이 직접 만든 미니 웹앱과 웹 게임을 브라우저에서 바로 실행해 보세요.",
    url: "https://www.chamnongkkun.com/apps",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 앱 놀이터",
      },
    ],
  },
};

export default function AppsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
