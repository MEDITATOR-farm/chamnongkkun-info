import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import KakaoShareButton from "@/components/KakaoShareButton";
import CuriositySealGlyph from "@/components/CuriositySealGlyph";
import {
  formatCuriosityDate,
  getLatestCuriosityPost,
  type CuriosityDictSection,
  type CuriosityHistorySection,
  type CuriositySealSection,
  type CuriosityTone,
  type CuriosityVerdictSection,
} from "@/lib/curiosity";
import "./curiosity.css";

const SITE_URL = "https://www.chamnongkkun.com";
const PAGE_URL = `${SITE_URL}/curiosity`;

const post = getLatestCuriosityPost();

export const metadata: Metadata = post
  ? {
      title: `${post.title} | 궁금해결 · 참농꾼`,
      description: post.summary,
      alternates: {
        canonical: "/curiosity",
      },
      openGraph: {
        title: `🧐 궁금해결 — ${post.title}`,
        description: post.summary,
        url: PAGE_URL,
        siteName: "참농꾼",
        locale: "ko_KR",
        type: "article",
        publishedTime: post.date,
        images: [
          {
            url: `${SITE_URL}${post.ogImage}`,
            width: 1200,
            height: 630,
            alt: post.title,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `🧐 궁금해결 — ${post.title}`,
        description: post.summary,
        images: [`${SITE_URL}${post.ogImage}`],
      },
    }
  : {
      title: "궁금해결 · 참농꾼",
      description: "소전체(小篆)와 한자에 얽힌 궁금증을 하나씩 풀어 보는 참농꾼의 물음표 노트입니다.",
      alternates: { canonical: "/curiosity" },
    };

// 두 갈래(짠 젓갈 / 신맛 발효액) 색 — 본문 비교 카드에서 씁니다.
const TONE: Record<CuriosityTone, { ink: string; soft: string; border: string; badge: string }> = {
  salty: {
    ink: "#9c2f24",
    soft: "rgba(156,47,36,0.055)",
    border: "rgba(156,47,36,0.18)",
    badge: "rgba(156,47,36,0.10)",
  },
  sour: {
    ink: "#2d5a4c",
    soft: "rgba(45,90,76,0.055)",
    border: "rgba(45,90,76,0.18)",
    badge: "rgba(45,90,76,0.10)",
  },
};

function SectionShell({
  no,
  heading,
  children,
}: {
  no: string;
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-primary/10 bg-white p-4 sm:p-7 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <span className="t-kicker text-[#9c2f24]" aria-hidden="true">
          {no}
        </span>
        <h3 className="t-h2 text-foreground">{heading}</h3>
      </div>
      {children}
    </section>
  );
}

function VerdictBlock({ section }: { section: CuriosityVerdictSection }) {
  return (
    <SectionShell no={section.no} heading={section.heading}>
      <p className="t-body text-foreground/75 break-keep">{section.intro}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {section.cards.map((c) => {
          const t = TONE[c.tone];
          return (
            <div
              key={c.word}
              className="rounded-2xl border p-4 sm:p-5"
              style={{ background: t.soft, borderColor: t.border }}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-baseline gap-2 flex-wrap">
                  <span className="t-h3 text-foreground">{c.word}</span>
                  <span
                    className="font-serif font-black text-[22px] leading-none"
                    style={{ color: t.ink }}
                  >
                    {c.hanja}
                  </span>
                </p>
                <span
                  className="t-meta font-bold px-2.5 py-1 rounded-full shrink-0"
                  style={{ background: t.badge, color: t.ink }}
                >
                  {c.tag}
                </span>
              </div>
              <p className="t-body text-foreground/75 mt-2 break-keep">{c.desc}</p>
            </div>
          );
        })}
      </div>
    </SectionShell>
  );
}

function SealBlock({ section }: { section: CuriositySealSection }) {
  return (
    <SectionShell no={section.no} heading={section.heading}>
      <p className="t-body text-foreground/75 break-keep">{section.intro}</p>

      {/* 食 · 醢 · 醯 — 소전체 큰 자형 3개 */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4">
        {section.trio.map((g) => (
          <div
            key={g.hanja}
            className="flex flex-col items-center rounded-2xl border border-primary/10 bg-primary/[0.025] px-1 py-4 sm:py-6 text-center"
          >
            <CuriositySealGlyph
              hex={g.seal}
              hanja={g.hanja}
              className="text-[56px] sm:text-[84px] h-[68px] sm:h-[100px] text-foreground"
            />
            <span className="mt-2 font-serif font-bold text-[18px] sm:text-[22px] leading-none text-foreground">
              {g.hanja}
            </span>
            <span className="mt-2 t-caption font-bold text-foreground/80 break-keep leading-tight">
              {g.reading}
            </span>
            <span className="mt-1 t-meta text-foreground/55 break-keep leading-tight">
              {g.role}
            </span>
          </div>
        ))}
      </div>

      {/* 구성 자형 — 酉·有·皿 / 酒·酸·皿 */}
      <h4 className="mt-8 mb-3 t-h3 text-foreground flex items-center gap-2">
        <span className="h-px w-4 bg-primary/30" aria-hidden="true" />
        {section.groupsTitle}
      </h4>
      <div className="grid gap-3 sm:grid-cols-2">
        {section.groups.map((grp) => {
          const t = TONE[grp.tone];
          return (
            <div
              key={grp.title}
              className="rounded-2xl border p-4"
              style={{ background: t.soft, borderColor: t.border }}
            >
              <p className="t-h3 break-keep" style={{ color: t.ink }}>
                {grp.title}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                {grp.chars.map((c, i) => (
                  <div
                    key={`${grp.title}-${i}`}
                    className="flex flex-col items-center rounded-xl bg-white/75 border border-primary/10 px-1 py-2.5 text-center"
                  >
                    <CuriositySealGlyph
                      hex={c.seal}
                      hanja={c.hanja}
                      className="text-[38px] sm:text-[44px] h-[48px] sm:h-[56px] text-foreground"
                    />
                    <span className="mt-1 font-serif font-bold text-[16px] leading-none text-foreground">
                      {c.hanja}
                    </span>
                    <span className="mt-1.5 t-meta text-foreground/70 break-keep leading-tight">
                      {c.reading}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-3 t-caption text-foreground/70 break-keep">{grp.note}</p>
            </div>
          );
        })}
      </div>
    </SectionShell>
  );
}

function DictBlock({ section }: { section: CuriosityDictSection }) {
  return (
    <SectionShell no={section.no} heading={section.heading}>
      {section.intro && <p className="t-body text-foreground/75 break-keep">{section.intro}</p>}
      <div className="mt-4 space-y-4">
        {section.entries.map((e) => {
          const t = TONE[e.tone];
          return (
            <article
              key={e.hanja}
              className="rounded-2xl border border-primary/10 bg-background p-4 sm:p-5"
            >
              <div className="flex items-center gap-3">
                <span
                  className="inline-flex shrink-0 items-center justify-center rounded-2xl border w-[72px] h-[72px] sm:w-[88px] sm:h-[88px]"
                  style={{ background: t.soft, borderColor: t.border, color: t.ink }}
                >
                  <CuriositySealGlyph
                    hex={e.seal}
                    hanja={e.hanja}
                    className="text-[46px] sm:text-[58px]"
                  />
                </span>
                <div className="min-w-0">
                  <p className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-serif font-black text-[28px] leading-none text-foreground">
                      {e.hanja}
                    </span>
                    <span className="t-h3 text-foreground">{e.reading}</span>
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 flex-wrap">
                    <span
                      className="t-meta font-bold px-2 py-0.5 rounded-full"
                      style={{ background: t.badge, color: t.ink }}
                    >
                      {e.strokes}
                    </span>
                    <span className="t-meta text-foreground/60">{e.source}</span>
                  </p>
                </div>
              </div>
              <blockquote
                className="mt-3 border-l-2 pl-3 font-serif text-[19px] sm:text-[22px] font-bold text-foreground leading-snug"
                style={{ borderColor: t.ink }}
              >
                {e.quote}
              </blockquote>
              <p className="mt-2 t-body text-foreground/75 break-keep">{e.meaning}</p>
            </article>
          );
        })}
      </div>
      {section.footnote && (
        <p className="mt-4 t-caption text-foreground/65 break-keep">※ {section.footnote}</p>
      )}
    </SectionShell>
  );
}

function HistoryBlock({ section }: { section: CuriosityHistorySection }) {
  return (
    <SectionShell no={section.no} heading={section.heading}>
      <p className="t-body text-foreground/75 break-keep">{section.intro}</p>
      <ol className="mt-4 space-y-3">
        {section.steps.map((s, i) => (
          <li
            key={s.label}
            className="flex gap-3 rounded-2xl border border-primary/10 bg-primary/[0.025] p-3.5 sm:p-4"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-white t-meta font-black">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="t-caption font-bold text-primary break-keep">{s.label}</p>
              <p className="t-body text-foreground/80 mt-0.5 break-keep">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 t-body text-foreground/80 break-keep">{section.outro}</p>
    </SectionShell>
  );
}

function SectionBlock({ section }: { section: CuriosityVerdictSection | CuriositySealSection | CuriosityDictSection | CuriosityHistorySection }) {
  switch (section.kind) {
    case "verdict":
      return <VerdictBlock section={section} />;
    case "seal":
      return <SealBlock section={section} />;
    case "dict":
      return <DictBlock section={section} />;
    case "history":
      return <HistoryBlock section={section} />;
    default:
      return null;
  }
}

export default function CuriosityPage() {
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
          kicker="Curiosity"
          title="궁금해결"
          icon="🧐"
          tone="accent"
        >
          소전체(小篆)와 한자에 얽힌 궁금증을 하나씩 풀어 보는 참농꾼의 물음표 노트입니다.
        </PageHeader>

        {post ? (
          <div className="curiosity-prose">
            <article>
              <header className="text-center mb-6 sm:mb-8 reveal-up">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <span
                    className="t-meta inline-block px-2.5 py-1 rounded-full font-bold"
                    style={{ background: "rgba(156,47,36,0.08)", color: "#9c2f24" }}
                  >
                    {post.category}
                  </span>
                  <time dateTime={post.date} className="t-meta text-foreground/60">
                    {formatCuriosityDate(post.date)}
                  </time>
                </div>
                <h2 className="t-h1 text-foreground text-balance">{post.title}</h2>
                <p className="t-body text-foreground/70 mt-3 max-w-2xl mx-auto break-keep">
                  {post.lead}
                </p>
              </header>

              <figure className="reveal-up">
                <div className="rounded-3xl overflow-hidden border border-primary/10 bg-white shadow-sm">
                  <img
                    src={post.hero.src}
                    alt={post.hero.alt}
                    width={post.hero.width}
                    height={post.hero.height}
                    className="block w-full h-auto"
                    loading="eager"
                    decoding="async"
                  />
                </div>
                <figcaption className="mt-2 text-center t-meta text-foreground/55 break-keep">
                  {post.hero.caption}
                </figcaption>
              </figure>

              <div className="mt-6 sm:mt-8 space-y-4 sm:space-y-5">
                {post.sections.map((section) => (
                  <SectionBlock key={`${section.kind}-${section.no}`} section={section} />
                ))}
              </div>

              <div className="mt-6 flex items-center justify-center">
                <KakaoShareButton
                  title={`[궁금해결] ${post.title}`}
                  text={post.summary}
                  url="/curiosity"
                  imageUrl={post.ogImage}
                  label="이 글 공유하기"
                />
              </div>

              <section className="mt-6 rounded-3xl bg-primary/[0.03] border border-primary/10 p-4 sm:p-6 space-y-1.5">
                <p className="t-caption font-bold text-foreground/75">📚 자료 출처</p>
                {post.sources.map((src) => (
                  <p key={src} className="t-meta text-foreground/55 leading-relaxed break-keep">
                    {src}
                  </p>
                ))}
              </section>
            </article>
          </div>
        ) : (
          <p className="text-center t-body text-foreground/70 py-16">
            아직 올라온 궁금해결 글이 없습니다. 🧐
          </p>
        )}
      </main>
    </div>
  );
}
