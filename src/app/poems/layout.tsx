import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "지난 시 모음 | 참농꾼",
  description: "거제도 참농꾼이 모아 둔 시 모음입니다.",
  alternates: {
    canonical: "/poems",
  },
  openGraph: {
    title: "지난 시 모음 | 참농꾼",
    description: "거제도 참농꾼이 모아 둔 시 모음입니다.",
    url: "https://www.chamnongkkun.com/poems",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 지난 시 모음",
      },
    ],
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
