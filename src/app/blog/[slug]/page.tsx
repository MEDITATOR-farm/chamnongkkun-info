import { getSortedPostsData, getPostData } from '@/lib/posts';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkFixLooseStrong from '@/lib/remark-fix-loose-strong';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import AdBanner from '@/components/AdBanner';
import CoupangBanner from '@/components/CoupangBanner';
import RecentViewTracker from '@/components/RecentViewTracker';
import KakaoShareButton from '@/components/KakaoShareButton';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ScrollToTop from '@/components/ScrollToTop';

const BASE_URL = 'https://www.chamnongkkun.com';

// 카테고리별 OG 이미지 (썸네일 없을 때 기본값)
const CATEGORY_OG_IMAGE: Record<string, string> = {
  정보: `${BASE_URL}/og/og-info.png`,
  행사: `${BASE_URL}/og/og-event.png`,
  농업: `${BASE_URL}/og/og-farm.png`,
  복지: `${BASE_URL}/og/og-welfare.png`,
  지원금: `${BASE_URL}/og/og-support.png`,
  귀농: `${BASE_URL}/og/og-rural.png`,
  부동산: `${BASE_URL}/og/og-estate.png`,
};

const DEFAULT_OG_IMAGE = `${BASE_URL}/images/daebyeongdaedo_lined.webp`;

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const postData = await getPostData(slug);
  if (!postData) return {};

  const rawImage = postData.thumbnail
    || CATEGORY_OG_IMAGE[postData.category]
    || DEFAULT_OG_IMAGE;
  // 썸네일이 상대 경로여도 공유 카드에는 절대 주소로 나가야 합니다.
  const ogImage = /^https?:\/\//.test(rawImage)
    ? rawImage
    : `${BASE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`;
  // 사이트가 직접 만든 1200×630 카드에만 규격을 적고, 외부 썸네일은 원본 비율을 따릅니다.
  const isOwnCard = ogImage.startsWith(`${BASE_URL}/og/`);

  return {
    title: `${postData.title} | 참농꾼`,
    description: postData.summary,
    alternates: { canonical: `${BASE_URL}/blog/${slug}` },
    robots: { index: true, follow: true },
    openGraph: {
      title: postData.title,
      description: postData.summary,
      type: 'article',
      url: `${BASE_URL}/blog/${slug}`,
      siteName: '참농꾼',
      locale: 'ko_KR',
      publishedTime: postData.date,
      tags: postData.tags,
      images: [
        {
          url: ogImage,
          ...(isOwnCard ? { width: 1200, height: 630 } : {}),
          alt: postData.title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: postData.title,
      description: postData.summary,
      images: [ogImage],
    },
  };
}

export async function generateStaticParams() {
  const posts = getSortedPostsData();
  return posts.map((post) => ({ slug: post.slug }));
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const postData = await getPostData(slug);

  if (!postData) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": postData.title,
    "datePublished": postData.date,
    "description": postData.summary,
    "url": `${BASE_URL}/blog/${slug}`,
    "author": {
      "@type": "Organization",
      "name": "참농꾼"
    },
    "publisher": {
      "@type": "Organization",
      "name": "참농꾼"
    }
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "홈", "item": BASE_URL },
      { "@type": "ListItem", "position": 2, "name": "블로그", "item": `${BASE_URL}/blog` },
      { "@type": "ListItem", "position": 3, "name": postData.title, "item": `${BASE_URL}/blog/${slug}` }
    ]
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />
      <article className="max-w-3xl mx-auto px-4 pt-24 sm:pt-32 pb-12">
        <div className="flex items-center gap-2 mb-6 text-sm text-neutral-600">
          <Link href="/" className="inline-flex items-center min-h-[44px] px-2 hover:text-cyan-600 transition-colors">
            <span className="mr-1">🏠</span> 홈으로
          </Link>
          <span className="opacity-30">|</span>
          <Link href="/blog" className="inline-flex items-center min-h-[44px] px-2 hover:text-primary transition-colors">
            <span className="mr-1">📋</span> 목록으로
          </Link>
        </div>

        <header className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="px-3 py-1 bg-primary/10 text-primary text-sm font-medium rounded-full">
              {postData.category}
            </span>
            <time className="text-sm text-neutral-500">최종 업데이트: {postData.date}</time>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-5xl font-serif font-extrabold text-neutral-900 leading-[1.32] mb-4 sm:mb-6">
            {postData.title}
          </h1>
          <p className="text-[0.96rem] sm:text-lg text-neutral-600 border-l-4 border-accent pl-3.5 sm:pl-4 leading-relaxed">
            {postData.summary}
          </p>
        </header>

        <div className="prose prose-base lg:prose-lg max-w-none prose-neutral mb-16 prose-headings:font-serif">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkFixLooseStrong]}
            components={{
              // 모바일 390px에서 표(시간·관람료·신청기한 등)가 잘리지 않도록 가로 스크롤 영역으로 감쌈
              table: ({ node: _node, ...props }) => (
                <div className="my-6 -mx-4 overflow-x-auto sm:mx-0">
                  <table {...props} className="w-full" />
                </div>
              ),
            }}
          >
            {postData.content}
          </ReactMarkdown>
        </div>

        <KakaoShareButton
          title={`[거제 소식] ${postData.title}`}
          text={postData.summary}
          url={`/blog/${slug}`}
          imageUrl={postData.thumbnail || CATEGORY_OG_IMAGE[postData.category] || DEFAULT_OG_IMAGE}
          label="이 소식 이웃에게 공유하기"
          className="w-full rounded-2xl"
        />

        <div className="mt-8">
          <AdBanner />
          <CoupangBanner />
        </div>

        <footer className="space-y-8 pt-8 border-t border-neutral-100">
          <div className="text-neutral-400">
            태그: {postData.tags.join(', ')}
          </div>

          {postData.source_link && postData.source_link !== '#' && (
            <div className="bg-neutral-50 p-6 rounded-2xl border border-neutral-100">
              <h4 className="text-sm font-bold text-neutral-900 mb-2 flex items-center gap-2">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.823a4 4 0 015.656 0l4 4a4 4 0 01-5.656 5.656l-1.102-1.101" />
                </svg>
                원문 출처
              </h4>
              <a
                href={postData.source_link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline break-all text-sm"
              >
                {postData.source_link}
              </a>
            </div>
          )}

          <div className="bg-amber-50 p-6 rounded-2xl border border-amber-100 text-sm text-amber-800 leading-relaxed">
            <p className="flex items-start gap-2">
              <span className="text-lg">🤖</span>
              <span>
                이 글은 AI의 도움을 받아 정리했습니다. 참고한 자료: <strong>{postData.source_name || '공공기관·지자체 공개 자료'}</strong>. 일정·금액·날씨는 바뀔 수 있으니 정확한 내용은 위 원문 링크에서 확인해 주세요.
              </span>
            </p>
          </div>
        </footer>
      </article>

      <SiteFooter />
      <ScrollToTop />
      </div>

      <RecentViewTracker 
        item={{
          id: slug,
          title: postData.title,
          url: `/blog/${slug}`,
          category: postData.category || '블로그'
        }}
      />
    </>
  );
}
