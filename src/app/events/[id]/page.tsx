import Link from "next/link";
import type { Metadata } from "next";
import fs from "fs";
import path from "path";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkFixLooseStrong from "@/lib/remark-fix-loose-strong";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";
import RecentViewTracker from "@/components/RecentViewTracker";
import KakaoShareButton from "@/components/KakaoShareButton";

interface InfoItem {
  id: number;
  name: string;
  category: string;
  startDate: string;
  endDate: string;
  location: string;
  target: string;
  summary: string;
  link: string;
  image?: string;
  source?: string;
  detailContent?: string;
  notice?: string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// 공유·검색 카드에 들어갈 절대 주소의 기준입니다. (OG 이미지는 public/og/ 아래에 있습니다)
const BASE_URL = "https://www.chamnongkkun.com";
const EVENT_OG_FALLBACK = `${BASE_URL}/og/og-event.png`;

// 행사 포스터가 상대 경로로 들어와도 공유 카드에서는 절대 주소로 보내야 합니다.
function toAbsoluteUrl(url?: string) {
  if (!url) return "";
  if (/^https?:\/\//.test(url)) return url;
  return `${BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

// 원본 사이트의 '이미지 없음(img_no.gif)' 그림은 포스터가 없는 것으로 처리합니다.
function validEventImage(url?: string) {
  const raw = String(url || "").trim();
  if (!raw || /img_no\.(gif|png|jpe?g|webp)/i.test(raw)) return "";
  return raw;
}

function todayKst() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

function isOngoing(endDate: string, today: string) {
  const raw = String(endDate || "").trim();
  if (!raw || raw === "상시") return true;
  return raw >= today;
}

function formatKoreanDate(dateStr?: string) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "일정 미정";
  const [y, m, d] = dateStr.split("-").map(Number);
  // 날짜 문자열의 요일은 실행 환경 타임존(UTC 빌드 등)과 무관하게 UTC 달력 기준으로 계산한다.
  const day = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}년 ${m}월 ${d}일 (${day})`;
}

function formatShortDate(dateStr?: string) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr || "";
  const [, m, d] = dateStr.split("-").map(Number);
  const y = Number(dateStr.slice(0, 4));
  const day = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}(${day})`;
}

function formatPeriod(startDate?: string, endDate?: string) {
  if (!startDate) return "일정 미정";
  if (!endDate || startDate === endDate) return formatKoreanDate(startDate);
  return `${formatKoreanDate(startDate)} ~ ${formatKoreanDate(endDate)}`;
}

// 제목·요약에서 쓰는 짧은 기간 표기 (같은 날이면 한 번만)
function formatPlainPeriod(startDate?: string, endDate?: string) {
  const start = String(startDate || "").trim();
  const end = String(endDate || "").trim();
  if (!start) return "일정 미정";
  if (!end || start === end) return start;
  return `${start} ~ ${end}`;
}

// 수집 데이터 요약문에 같은 날짜가 "2026-12-05~2026-12-05"처럼 중복된 경우 한 번만 남깁니다.
function tidySummary(summary?: string) {
  return String(summary || "").replace(/(\d{4}-\d{2}-\d{2})~\1/g, "$1");
}

function readEvents(): InfoItem[] {
  const filePath = path.join(process.cwd(), "public", "data", "chamnongkkun-info.json");
  const jsonData = fs.readFileSync(filePath, "utf-8");
  const data = JSON.parse(jsonData);
  return Array.isArray(data.events) ? data.events : [];
}

function getDdayBadge(startDate: string, endDate: string, today: string) {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { label: "예정", tone: "bg-primary text-white" };
  }
  if (today >= startDate && (!endDate || today <= endDate)) {
    return { label: "진행중", tone: "bg-rose-600 text-white" };
  }
  const t0 = new Date(`${today}T00:00:00+09:00`).getTime();
  const t1 = new Date(`${startDate}T00:00:00+09:00`).getTime();
  const diff = Math.round((t1 - t0) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return { label: "오늘", tone: "bg-rose-600 text-white" };
  if (diff <= 7) return { label: `D-${diff}`, tone: "bg-amber-500 text-white" };
  return { label: `D-${diff}`, tone: "bg-primary text-white" };
}

function extractFee(summary?: string) {
  const match = String(summary || "").match(/관람료\s*:\s*([^)）]+)/);
  if (!match) return { label: "공식 사이트 확인", isFree: false, hasValue: false };
  const fee = match[1].trim();
  return {
    label: fee,
    isFree: fee.includes("무료"),
    hasValue: true,
  };
}

export async function generateStaticParams() {
  const today = todayKst();

  return readEvents()
    .filter((event: InfoItem) => isOngoing(event.endDate, today))
    .map((event: InfoItem) => ({
      id: event.id.toString(),
    }));
}

// 행사마다 다른 <title>을 만들기 위해 상세 데이터에서 행사명을 읽어 옵니다.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const event = readEvents().find((e) => e.id === parseInt(id, 10));

  if (!event) {
    return {
      title: "행사 안내 | 참농꾼",
      description: "거제에서 열리는 행사의 날짜·장소·관람 정보를 정리한 안내입니다.",
      robots: { index: false, follow: true },
    };
  }

  const period = formatPlainPeriod(event.startDate, event.endDate);
  const description = `${event.name} · ${period} · ${event.location || "거제"}. 거제에서 열리는 행사의 날짜·장소·관람 정보를 정리한 안내입니다.`;
  const pageUrl = `${BASE_URL}/events/${event.id}`;

  // 포스터가 없으면 사이트 공통 행사 OG 이미지(1200×630)를 씁니다. 실제 파일은 public/og/og-event.png 입니다.
  const posterUrl = validEventImage(event.image);
  const ogImage = posterUrl
    ? { url: toAbsoluteUrl(posterUrl), alt: `${event.name} 포스터` }
    : { url: EVENT_OG_FALLBACK, width: 1200, height: 630, alt: `${event.name} · 거제 행사 안내` };

  return {
    title: `${event.name} | 거제 행사 · 참농꾼`,
    description,
    // 종료된 행사는 목록에서 빠지므로 검색 노출은 막아 두되, 공유 링크는 그대로 동작하게 합니다.
    robots: { index: false, follow: true },
    alternates: { canonical: pageUrl },
    openGraph: {
      title: `${event.name} | 거제 행사 · 참농꾼`,
      description,
      url: pageUrl,
      siteName: "참농꾼",
      locale: "ko_KR",
      type: "article",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${event.name} | 거제 행사 · 참농꾼`,
      description,
      images: [ogImage.url],
    },
  };
}

export default async function EventDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const today = todayKst();
  const allEvents = readEvents();

  const event = allEvents.find((e) => e.id === parseInt(id, 10));

  if (!event) {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans">
        <SiteHeader />
        <main className="max-w-3xl mx-auto px-6 pt-36 pb-24 text-center">
          <p className="text-4xl mb-4">🎪</p>
          <h1 className="t-h2 mb-3">해당 행사 정보를 찾을 수 없습니다.</h1>
          <p className="text-sm text-foreground/70 mb-8">일정이 변경되었거나 삭제된 행사일 수 있습니다.</p>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-white text-sm font-bold hover:opacity-90 transition-all"
          >
            ← 거제 행사 목록으로 돌아가기
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!isOngoing(event.endDate, today)) {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans">
        <SiteHeader />
        <main className="max-w-3xl mx-auto px-6 pt-36 pb-24 text-center">
          <p className="text-4xl mb-4">📅</p>
          <h1 className="t-h2 mb-3">이미 종료된 행사입니다.</h1>
          <p className="text-sm text-foreground/70 mb-8">
            {event.name} · {formatPeriod(event.startDate, event.endDate)}
          </p>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-white text-sm font-bold hover:opacity-90 transition-all"
          >
            ← 진행 중인 거제 행사 보기
          </Link>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const dday = getDdayBadge(event.startDate, event.endDate, today);
  const fee = extractFee(event.summary);
  const posterUrl = validEventImage(event.image);
  const otherEvents = allEvents
    .filter((e) => e.id !== event.id && isOngoing(e.endDate, today))
    .sort((a, b) => String(a.startDate || "").localeCompare(String(b.startDate || "")))
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-20 sm:pt-28 pb-16">
        {/* 상단 경로 이동 */}
        <div className="mb-5 flex items-center justify-between gap-2">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-full bg-primary/8 text-primary text-xs sm:text-sm font-bold hover:bg-primary/15 transition-all"
          >
            <span>←</span>
            <span>거제 행사 · 공연 목록</span>
          </Link>
          <span className="text-xs font-bold text-foreground/70 uppercase tracking-widest hidden sm:inline">
            EVENT GUIDE
          </span>
        </div>

        <article className="space-y-8">
          {/* ① 포스터 + 핵심 정보 메인 카드 */}
          <section className="glass-nature rounded-3xl sm:rounded-3xl p-5 sm:p-8 md:p-10 border border-primary/10 shadow-xl shadow-primary/5">
            <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 sm:gap-8 items-start">
              {/* 포스터 — 모바일에서는 첫 화면을 덮지 않게 높이를 줄이고, 정보 카드 뒤에 둡니다. */}
              <div className="order-2 md:order-1 w-full rounded-[18px] bg-[#f3f0e8] p-2 flex items-center justify-center overflow-hidden">
                {posterUrl ? (
                  <img
                    src={posterUrl}
                    alt={`${event.name} 포스터`}
                    referrerPolicy="no-referrer"
                    className="block w-auto max-w-full max-h-[42vh] sm:max-h-[360px] object-contain rounded-[14px] shadow-md"
                  />
                ) : (
                  <div className="flex w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-primary/10 bg-gradient-to-br from-[#f8f5ec] via-[#f1ebe0] to-[#e8dfd0] px-5 py-14 text-center">
                    <span className="text-5xl opacity-85" aria-hidden="true">🎭</span>
                    <span className="text-xs font-bold text-primary/80">
                      {event.source || event.category || "거제 행사"}
                    </span>
                    <span className="text-xs text-foreground/60">포스터 준비 중 · 일정 안내</span>
                  </div>
                )}
              </div>

              {/* 우측 제목 + 핵심 정보 표 + 버튼 (모바일에서는 포스터보다 먼저) */}
              <div className="order-1 md:order-2 flex flex-col">
                {/* 배지 줄 */}
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-black shadow-sm ${dday.tone}`}>
                    {dday.label}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                    🎪 {event.category || "행사"}
                  </span>
                  {fee.hasValue && (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
                        fee.isFree
                          ? "bg-emerald-500/15 text-emerald-700"
                          : "bg-secondary/20 text-foreground/80"
                      }`}
                    >
                      🎟️ {fee.label}
                    </span>
                  )}
                </div>

                {/* 일정 변경 안내 (손으로 정정한 일정 등) */}
                {event.notice && (
                  <p className="mb-5 rounded-2xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-bold text-amber-800 leading-relaxed">
                    🔔 {event.notice}
                  </p>
                )}

                {/* 행사 제목 */}
                <h1 className="t-h1 text-foreground mb-5">
                  {event.name}
                </h1>

                {/* 핵심 정보 표 */}
                <dl className="divide-y divide-primary/8 rounded-2xl bg-white/75 border border-primary/10 px-4 sm:px-5 mb-6 text-sm">
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <dt className="w-24 shrink-0 text-sm font-bold text-foreground/70">📅 일시</dt>
                    <dd className="font-bold text-foreground">
                      {formatPeriod(event.startDate, event.endDate)}
                    </dd>
                  </div>
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <dt className="w-24 shrink-0 text-sm font-bold text-foreground/70">📍 장소</dt>
                    <dd className="font-semibold text-foreground/85">{event.location}</dd>
                  </div>
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <dt className="w-24 shrink-0 text-sm font-bold text-foreground/70">🎟️ 관람료</dt>
                    <dd className="font-semibold text-foreground/85">{fee.label}</dd>
                  </div>
                  <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                    <dt className="w-24 shrink-0 text-sm font-bold text-foreground/70">👥 대상</dt>
                    <dd className="font-semibold text-foreground/85">
                      {event.target || "거제 시민 · 관광객"}
                    </dd>
                  </div>
                  {event.source && (
                    <div className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
                      <dt className="w-24 shrink-0 text-sm font-bold text-foreground/70">🏛️ 안내 출처</dt>
                      <dd className="font-semibold text-foreground/85">{event.source}</dd>
                    </div>
                  )}
                </dl>

              </div>
            </div>

            {/* 주요 행동 버튼 — 모바일에서는 포스터 아래, PC에서는 카드 하단 */}
            <div className="mt-6 flex items-center gap-3">
              <a
                href={event.link}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-2 px-6 min-h-[52px] rounded-2xl bg-primary text-white text-sm font-bold shadow-lg shadow-primary/20 hover:opacity-90 active:scale-[0.99] transition-all"
              >
                <span>예매 · 공식 안내 바로가기</span>
                <span aria-hidden="true">↗</span>
              </a>
              <KakaoShareButton
                title={`[거제 행사] ${event.name}`}
                text={`📅 ${formatPeriod(event.startDate, event.endDate)} · 📍 ${event.location}`}
                url={`/events/${event.id}`}
                imageUrl={posterUrl || "/og/og-event.png"}
                label="이 행사 공유하기"
                compact
              />
            </div>
          </section>

          {/* ② 행사 소개 및 방문 전 체크 안내 */}
          <section className="glass-nature rounded-3xl sm:rounded-3xl p-6 sm:p-9 border border-primary/10 space-y-6">
            <div>
              <span className="text-xs font-black tracking-[0.2em] text-secondary-ink uppercase block mb-1.5">
                OVERVIEW
              </span>
              <h2 className="t-h2 text-foreground">
                한눈에 보는 행사 소개
              </h2>
            </div>

            {event.detailContent ? (
              <div className="prose prose-slate max-w-none prose-headings:font-serif prose-headings:font-bold prose-p:leading-relaxed prose-img:rounded-2xl">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkFixLooseStrong]}>
                  {event.detailContent}
                </ReactMarkdown>
              </div>
            ) : (
              <p className="text-sm sm:text-base text-foreground/75 leading-relaxed bg-primary/[0.04] border border-primary/10 rounded-2xl p-5">
                {tidySummary(event.summary)}
              </p>
            )}

            {/* 방문 전 체크사항 3가지 */}
            <div className="pt-4 border-t border-primary/8">
              <h3 className="t-h3 text-primary mb-3 flex items-center gap-1.5">
                <span>✅</span>
                <span>방문 전 확인해 두면 좋은 사항</span>
              </h3>
              <ul className="grid gap-3 sm:grid-cols-3 text-sm sm:text-sm text-foreground/70">
                <li className="rounded-2xl bg-white/75 border border-primary/8 p-4 leading-relaxed">
                  <strong className="block text-foreground mb-1">1. 예매 · 입장 시간</strong>
                  공연 시간과 잔여 좌석, 티켓 수령 방법은 공식 홈페이지에서 출발 전 확인하세요.
                </li>
                <li className="rounded-2xl bg-white/75 border border-primary/8 p-4 leading-relaxed">
                  <strong className="block text-foreground mb-1">2. 주차 · 여유 도착</strong>
                  공연 시작 직전에는 행사장 주변 주차가 혼잡할 수 있어 20~30분 여유 있게 도착하면 편합니다.
                </li>
                <li className="rounded-2xl bg-white/75 border border-primary/8 p-4 leading-relaxed">
                  <strong className="block text-foreground mb-1">3. 일정 변동 확인</strong>
                  주최 측 사정이나 기상 상황에 따라 세부 일정이 변경될 수 있습니다.
                </li>
              </ul>
            </div>
          </section>

          {/* ③ 다가오는 다른 거제 행사 추천 */}
          {otherEvents.length > 0 && (
            <section className="pt-4">
              <div className="flex items-center justify-between mb-5">
                <h2 className="t-h2 text-foreground">
                  🎪 다가오는 다른 거제 행사
                </h2>
                <Link
                  href="/events"
                  className="text-sm font-bold text-primary hover:underline inline-flex items-center min-h-[44px]"
                >
                  전체 보기 →
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                {otherEvents.map((other) => (
                  <Link
                    key={other.id}
                    href={`/events/${other.id}`}
                    className="glass-nature rounded-2xl p-4 border border-primary/10 hover:-translate-y-1 hover:shadow-lg transition-all flex gap-3.5 items-center"
                  >
                    <div className="w-16 h-20 rounded-xl bg-primary/5 flex items-center justify-center shrink-0 overflow-hidden p-1">
                      {validEventImage(other.image) ? (
                        <img
                          src={validEventImage(other.image)}
                          alt={other.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain rounded-lg"
                        />
                      ) : (
                        <span className="text-2xl">🎭</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-bold text-primary">
                        {formatShortDate(other.startDate)}
                      </span>
                      <p className="text-sm font-serif font-bold text-foreground line-clamp-2 leading-snug mt-0.5">
                        {other.name}
                      </p>
                      <p className="text-xs text-foreground/70 truncate mt-1">
                        {other.location}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </main>

      <RecentViewTracker
        item={{
          id: event.id.toString(),
          title: event.name,
          url: `/events/${event.id}`,
          category: event.category,
        }}
      />

      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
