import type { Metadata } from "next";
import Link from "next/link";
import { getSortedPostsData } from "@/lib/posts";
import { NavLinks } from "@/components/GlassCard";
import { WeatherWidgetCompact } from "@/components/WeatherWidget";
import ScrollToTop from "@/components/ScrollToTop";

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
      {/* ── 상단 네비게이션 ── */}
      <nav className="fixed top-0 inset-x-0 z-50 h-16 sm:h-20 px-4 sm:px-6 md:px-12 flex items-center justify-between bg-background/90 backdrop-blur-xl border-b border-primary/5">
        <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
          <img
            src="/logo.png"
            alt="참농꾼 로고"
            className="h-8 sm:h-10 w-auto object-contain transition-transform group-hover:scale-110 duration-300"
          />
          <span className="text-lg sm:text-xl font-serif font-black tracking-tighter text-foreground group-hover:text-primary transition-colors">
            참농꾼
          </span>
        </Link>
        <div className="flex items-center gap-2.5 sm:gap-4">
          <NavLinks />
          <WeatherWidgetCompact />
        </div>
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-24 sm:pt-36 pb-32">
        <header className="text-center mb-12 sm:mb-16 reveal-up">
          <span className="inline-block px-3.5 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-[11px] sm:text-xs font-bold tracking-widest mb-4 uppercase">
            GEOJE NEWS &amp; STORIES
          </span>
          <h1
            className="text-3xl sm:text-5xl font-serif font-black tracking-tight mb-4"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제 소식 · 지난 이야기
          </h1>
          <p
            className="text-sm sm:text-lg text-foreground/55 max-w-xl mx-auto leading-relaxed"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제의 축제와 행사, 지원금과 귀농 소식을
            <br className="hidden sm:block" /> 차곡차곡 모아 두었습니다.
          </p>
        </header>

        {posts.length === 0 ? (
          <p className="text-center text-foreground/40 font-serif italic py-20">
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
                    <div className="w-full aspect-[16/9] bg-gradient-to-br from-primary/15 via-accent/20 to-secondary/15 flex items-center justify-center text-5xl">
                      {CATEGORY_EMOJI[post.category] || "🌿"}
                    </div>
                  )}
                </Link>
                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center gap-2.5 mb-3 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                      {post.category}
                    </span>
                    <time className="text-foreground/35 font-medium">{post.date}</time>
                  </div>
                  <h2 className="text-lg sm:text-xl font-serif font-bold leading-snug mb-3">
                    <Link href={`/blog/${post.slug}`} className="hover:text-primary transition-colors">
                      {post.title}
                    </Link>
                  </h2>
                  <p className="text-sm text-foreground/50 leading-relaxed line-clamp-3 mb-4">
                    {post.summary}
                  </p>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="mt-auto inline-flex items-center gap-1.5 text-xs font-bold text-primary/80 hover:text-primary transition-colors"
                  >
                    글 읽기 <span>→</span>
                  </Link>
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
