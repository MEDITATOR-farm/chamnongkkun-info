import type { Metadata } from "next";
import Link from "next/link";
import { getSortedPostsData } from "@/lib/posts";
import SiteHeader from "@/components/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import KakaoShareButton from "@/components/KakaoShareButton";

const BASE_URL = "https://www.chamnongkkun.com";

export const metadata: Metadata = {
  title: "거제 소식 · 지난 이야기 | 참농꾼",
  description:
    "거제도 참농꾼이 전하는 거제 소식과 지난 이야기를 모았습니다. 축제·행사·지원금·귀농 정보를 한눈에 확인하세요.",
  alternates: { canonical: `${BASE_URL}/blog` },
  openGraph: {
    title: "거제 소식 · 지난 이야기 | 참농꾼",
    description: "거제도 참농꾼이 전하는 거제 소식과 지난 이야기를 모았습니다.",
    url: `${BASE_URL}/blog`,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: [
      {
        url: `${BASE_URL}/og/og-home.jpg`,
        width: 1200,
        height: 630,
        alt: "참농꾼 거제 소식",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "거제 소식 · 지난 이야기 | 참농꾼",
    description: "거제도 참농꾼이 전하는 거제 소식과 지난 이야기를 모았습니다.",
    images: [`${BASE_URL}/og/og-home.jpg`],
  },
};

const CATEGORY_EMOJI: Record<string, string> = {
  정보: "📰",
  행사: "🎪",
  농업: "🌾",
  복지: "🤝",
  지원금: "💰",
  귀농: "🚜",
  부동산: "🏡",
};

export default function BlogIndexPage() {
  const posts = getSortedPostsData();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-20 sm:pt-32 pb-16">
        <header className="text-center mb-12 sm:mb-16 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[12px] sm:text-xs font-bold tracking-widest mb-4 uppercase">
            GEOJE NEWS &amp; STORIES
          </span>
          <h1
            className="text-2xl sm:text-4xl md:text-5xl font-serif font-black tracking-tight mb-3 sm:mb-4"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제 소식 · 지난 이야기
          </h1>
          <p
            className="text-sm sm:text-lg text-foreground/70 max-w-xl mx-auto leading-relaxed"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제의 축제와 행사, 지원금과 귀농 소식을
            <br className="hidden sm:block" /> 차곡차곡 모아 두었습니다.
          </p>
        </header>

        {posts.length === 0 ? (
          <p className="text-center text-foreground/70 font-serif py-20">
            아직 정리된 이야기가 없습니다.
          </p>
        ) : (
          <div className="grid gap-6 sm:gap-8 sm:grid-cols-2">
            {posts.map((post) => (
              <article
                key={post.slug}
                className="glass-nature rounded-[28px] overflow-hidden flex flex-col hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5 transition-all duration-500"
              >
                <Link href={`/blog/${post.slug}`} className="block">
                  {post.thumbnail ? (
                    <img
                      src={post.thumbnail}
                      alt={post.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full aspect-[16/9] object-cover"
                    />
                  ) : (
                    /* 썸네일이 없는 글: 카테고리는 아래 메타 줄 배지에서 한 번만 보여 주고,
                       상단 띠는 이모지만 둔 장식용으로 비워 둡니다(같은 카테고리 두 번 표시 방지). */
                    <div
                      className="w-full h-20 border-b border-primary/5 flex items-center justify-center"
                      style={{ background: "linear-gradient(135deg, rgba(45,90,76,0.10) 0%, rgba(45,90,76,0.04) 55%, rgba(232,203,171,0.16) 100%)" }}
                    >
                      <span className="text-[32px] leading-none" aria-hidden="true">
                        {CATEGORY_EMOJI[post.category] || "🌿"}
                      </span>
                    </div>
                  )}
                </Link>
                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center gap-2.5 mb-3 text-[12px] font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                      {post.category}
                    </span>
                    <time className="text-foreground/70 font-medium">{post.date}</time>
                  </div>
                  <h2 className="text-lg sm:text-xl font-serif font-bold leading-snug text-balance mb-3">
                    <Link href={`/blog/${post.slug}`} className="hover:text-primary transition-colors">
                      {post.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-foreground/70 leading-relaxed line-clamp-3 mb-4">
                    {post.summary}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-3">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-bold text-primary/80 hover:text-primary transition-colors"
                    >
                      글 읽기 <span>→</span>
                    </Link>
                    <KakaoShareButton
                      title={`[거제 소식] ${post.title}`}
                      text={post.summary ? post.summary.slice(0, 110) : "거제도 참농꾼이 전하는 거제 소식입니다."}
                      url={`/blog/${post.slug}`}
                      imageUrl={post.thumbnail || `${BASE_URL}/og/og-info.png`}
                      label={`${post.title} 공유하기`}
                      compact
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-16 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-background border-2 border-primary/20 text-primary font-bold hover:bg-primary hover:text-white transition-all shadow-lg shadow-primary/5"
          >
            🏡 홈으로 돌아가기
          </Link>
        </div>
      </main>

      <ScrollToTop />
    </div>
  );
}
