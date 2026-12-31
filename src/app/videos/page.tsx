import Link from "next/link";
import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import KakaoShareButton from "@/components/KakaoShareButton";
import {
  formatVideoDate,
  getVideoData,
  youtubeEmbedUrl,
  youtubeThumbnail,
} from "@/lib/videos";

const SITE_URL = "https://www.chamnongkkun.com";
const PAGE_URL = `${SITE_URL}/videos`;
const TITLE = "영상 · 유튜브 | 참농꾼";
const DESCRIPTION =
  "瞑想家 유튜브 채널에 올린 영상을 참농꾼이 한곳에 모았습니다. 충무공 이순신 32전32승 최종합본을 바로 볼 수 있습니다.";

const { channel, videos, featured, others } = getVideoData();

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: {
    canonical: "/videos",
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    siteName: "참농꾼",
    locale: "ko_KR",
    type: "website",
    images: featured
      ? [
          {
            url: youtubeThumbnail(featured.id),
            width: 480,
            height: 360,
            alt: featured.title,
          },
        ]
      : undefined,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: featured ? [youtubeThumbnail(featured.id)] : undefined,
  },
};

export default function VideosPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <main className="max-w-[820px] mx-auto px-4 sm:px-6 pt-[76px] sm:pt-28 pb-16">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
        >
          ← 홈으로 돌아가기
        </Link>

        <PageHeader
          kicker="Videos"
          title="영상 · 유튜브"
          icon="🎬"
          extra={
            <a
              href={channel.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-primary text-white t-caption font-bold shadow-sm hover:bg-primary/90 transition-colors"
            >
              <span aria-hidden="true">▶</span>
              <span>
                <span className="font-normal">{channel.name}</span> 유튜브 채널 바로가기
              </span>
              <span aria-hidden="true">↗</span>
            </a>
          }
        >
          {channel.name} 유튜브 채널에 올린 영상을 한곳에 모았습니다. 채널에 새 영상이 올라오면 이
          페이지에도 차례로 더해집니다.
        </PageHeader>

        {featured && (
          <section aria-labelledby="featured-video-title" className="reveal-up">
            <article className="rounded-3xl overflow-hidden bg-white border border-primary/10 shadow-sm">
              {/* 16:9 반응형 YouTube 플레이어 (youtube-nocookie: 개인정보 최소 수집) */}
              <div className="relative w-full aspect-video bg-foreground">
                <iframe
                  src={youtubeEmbedUrl(featured.id)}
                  title={featured.title}
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>

              <div className="p-5 sm:p-8">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2.5">
                  <span
                    className="t-meta inline-block px-2.5 py-1 rounded-full font-bold"
                    style={{ background: "rgba(45,90,76,0.08)", color: "var(--primary)" }}
                  >
                    대표 영상
                  </span>
                  <span className="t-meta text-foreground/70">
                    재생시간 <span className="font-bold">{featured.duration}</span>
                  </span>
                  <span aria-hidden="true" className="t-meta text-foreground/70">
                    ·
                  </span>
                  <time dateTime={featured.publishedAt} className="t-meta text-foreground/70">
                    {formatVideoDate(featured.publishedAt)} 게시
                  </time>
                </div>

                <h2 id="featured-video-title" className="t-h2 text-foreground">
                  {featured.title}
                </h2>
                <p className="t-body text-foreground/75 mt-2">{featured.description}</p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <a
                    href={featured.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 rounded-full bg-[#9c2f24] hover:bg-[#b83a2d] text-white t-caption font-bold shadow-sm transition-colors"
                  >
                    <span aria-hidden="true">▶</span>
                    YouTube에서 보기
                    <span aria-hidden="true">↗</span>
                  </a>
                  <KakaoShareButton
                    title={`[영상] ${featured.title}`}
                    text={featured.description}
                    url="/videos"
                    imageUrl={youtubeThumbnail(featured.id)}
                    label="이 영상 공유하기"
                  />
                </div>
              </div>
            </article>
          </section>
        )}

        {/* 영상 목록 — 대표 영상 외에 영상이 2편 이상이면 자동으로 카드 목록이 나옵니다. */}
        {others.length > 0 && (
          <section aria-labelledby="video-list-title" className="mt-10 sm:mt-14">
            <div className="flex items-baseline justify-between gap-3 mb-4">
              <h2 id="video-list-title" className="t-h2 text-foreground">
                영상 목록
              </h2>
              <p className="t-meta text-foreground/70">전체 {videos.length}편</p>
            </div>

            <div className="grid gap-4 sm:gap-5 sm:grid-cols-2">
              {others.map((video) => (
                <a
                  key={video.id}
                  href={video.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col rounded-3xl overflow-hidden bg-white border border-primary/10 shadow-sm hover:-translate-y-1 hover:shadow-md transition-all"
                >
                  <div className="relative aspect-video bg-foreground/5 overflow-hidden">
                    <img
                      src={youtubeThumbnail(video.id)}
                      alt=""
                      width={480}
                      height={360}
                      loading="lazy"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <span className="absolute right-2 bottom-2 rounded-md bg-black/80 px-1.5 py-0.5 t-meta font-bold text-white">
                      {video.duration}
                    </span>
                  </div>
                  <div className="p-4 sm:p-5 flex flex-col gap-1.5">
                    <h3 className="t-h3 text-foreground line-clamp-2">{video.title}</h3>
                    <p className="t-caption text-foreground/75 line-clamp-2">
                      {video.description}
                    </p>
                    <p className="t-meta text-foreground/70 mt-1">
                      <time dateTime={video.publishedAt}>
                        {formatVideoDate(video.publishedAt)}
                      </time>{" "}
                      · YouTube에서 보기 ↗
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {!featured && (
          <p className="text-center t-body text-foreground/70 py-16">
            아직 올라온 영상이 없습니다. 🎬
          </p>
        )}
      </main>
    </div>
  );
}
