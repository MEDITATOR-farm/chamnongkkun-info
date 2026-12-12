import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Outfit } from "next/font/google";
import "./globals.css";
import CursorEffect from "@/components/CursorEffect";
import MobileNav from "@/components/MobileNav";
import HashScrollFixer from "@/components/HashScrollFixer";
// import RecentViewsDrawer from "@/components/RecentViewsDrawer"; ← 나중에 활성화 예정
import Script from "next/script";
import { preload } from "react-dom";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
// 명조(한글·한자)는 next/font 대신 public/fonts의 서브셋 파일을 globals.css에서 직접 불러옵니다.
// (next/font로 나눔명조를 쓰면 페이지마다 쓰지도 않는 한글 조각 188개·3MB를 미리 받았습니다.)
const PRELOAD_FONTS = [
  "/fonts/chamnong-serif-400.woff2",
  "/fonts/chamnong-serif-700.woff2",
  "/fonts/chamnong-serif-800.woff2",
  "/fonts/chamnong-hanja-core.woff2",
];

export const viewport: Viewport = {
  themeColor: "#0d3528",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.chamnongkkun.com"),
  manifest: "/manifest.json",
  title: "참농꾼 | 자급자족을 꿈꾸는 게으른 농부의 삶의 이야기",
  description: "거제도 참농꾼의 정직한 농부일기와 직접 발로 뛴 거제 맛집·명소 가이드를 만나보세요.",
  // canonical은 페이지마다 따로 지정합니다. (루트에 두면 모든 하위 페이지가 홈을 가리키게 됨)
  openGraph: {
    title: "참농꾼 | 자급자족을 꿈꾸는 게으른 농부의 삶의 이야기",
    description: "거제도 참농꾼의 정직한 농부일기와 직접 발로 뛴 거제 맛집·명소 가이드를 만나보세요.",
    url: "https://www.chamnongkkun.com",
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: "/og/og-home.jpg",
        width: 1200,
        height: 630,
        alt: "참농꾼 - 거제도 게으른 농부의 기록",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "참농꾼 | 자급자족을 꿈꾸는 게으른 농부의 삶의 이야기",
    description: "거제도 참농꾼의 정직한 농부일기와 직접 발로 뛴 거제 맛집·명소 가이드",
    images: ["/og/og-home.jpg"],
  },
  verification: { 
    google: "f106dc695fea681f",
    other: {
      "naver-site-verification": "479afcc045529b9dd97cc736d086c8a383a15a19",
    }
  },
};

// import ChatBot from "@/components/ChatBot"; // 나중에 활성화 예정

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // 첫 화면에서 제목·본문 서체가 바뀌어 보이지 않도록 명조 서브셋을 먼저 받아 둡니다.
  // (React 19의 preload는 <head>에 한 번만 찍힙니다 — <link>를 직접 그리면 같은 태그가 두 번 나옵니다)
  PRELOAD_FONTS.forEach((href) => preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" }));

  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&family=Noto+Serif+KR:wght@400;600;700;900&family=Noto+Serif+TC:wght@400;700&display=swap"
          rel="stylesheet"
        />
        {process.env.NEXT_PUBLIC_ADSENSE_ID ? (
          <Script
            async
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${process.env.NEXT_PUBLIC_ADSENSE_ID}`}
            crossOrigin="anonymous"
            strategy="lazyOnload"
          />
        ) : null}
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} ${outfit.variable} antialiased font-sans pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-0`}>
        <CursorEffect />
        {children}
        {/* <RecentViewsDrawer /> ← 나중에 활성화 예정 */}
        <HashScrollFixer />
        <MobileNav />
        {/* <ChatBot /> ← 나중에 활성화 예정 */}
        <Script id="sw-register" strategy="afterInteractive">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js');
              });
            }
          `}
        </Script>
      </body>
    </html>
  );
}
