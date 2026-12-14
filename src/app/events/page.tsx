import Link from "next/link";
import fs from "fs";
import path from "path";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";
import KakaoShareButton from "@/components/KakaoShareButton";
import PageHeader from "@/components/PageHeader";

interface EventItem {
  id: number;
  name: string;
  category: string;
  location: string;
  target?: string;
  summary: string;
  startDate: string;
  endDate: string;
  link?: string;
  image?: string;
  source?: string;
  notice?: string;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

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
  return `${y}. ${String(m).padStart(2, "0")}. ${String(d).padStart(2, "0")} (${day})`;
}

function formatPeriod(startDate?: string, endDate?: string) {
  if (!startDate) return "일정 미정";
  if (!endDate || startDate === endDate) return formatKoreanDate(startDate);
  // 같은 해에 끝나면 끝 날짜의 연도를 반복하지 않아 기간이 한 줄에 들어가기 쉽습니다.
  const end =
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) && startDate.slice(0, 4) === endDate.slice(0, 4)
      ? formatKoreanDate(endDate).replace(/^\d{4}\.\s*/, "")
      : formatKoreanDate(endDate);
  return `${formatKoreanDate(startDate)} ~ ${end}`;
}

function getDdayBadge(startDate: string, endDate: string, today: string) {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return { label: "예정", tone: "bg-primary/90 text-white" };
  }
  if (today >= startDate && (!endDate || today <= endDate)) {
    return { label: "진행중", tone: "bg-rose-600 text-white" };
  }
  const t0 = new Date(`${today}T00:00:00+09:00`).getTime();
  const t1 = new Date(`${startDate}T00:00:00+09:00`).getTime();
  const diff = Math.round((t1 - t0) / (1000 * 60 * 60 * 24));
  if (diff <= 0) return { label: "오늘", tone: "bg-rose-600 text-white" };
  if (diff <= 7) return { label: `D-${diff}`, tone: "bg-amber-500 text-white" };
  return { label: `D-${diff}`, tone: "bg-primary/90 text-white" };
}

function extractFee(summary?: string) {
  const match = String(summary || "").match(/관람료\s*:\s*([^)）]+)/);
  if (!match) return null;
  const fee = match[1].trim();
  if (fee.includes("무료")) return { label: "무료", style: "bg-emerald-600/90 text-white" };
  if (fee.includes("유료")) return { label: "유료", style: "bg-slate-900/80 text-white" };
  return { label: fee, style: "bg-slate-900/80 text-white" };
}

// 원본 사이트의 '이미지 없음(img_no.gif)' 그림은 포스터가 없는 것으로 처리합니다.
function validEventImage(url?: string) {
  const raw = String(url || "").trim();
  if (!raw || /img_no\.(gif|png|jpe?g|webp)/i.test(raw)) return "";
  return raw;
}

function getEvents(): EventItem[] {
  const filePath = path.join(process.cwd(), "public/data/chamnongkkun-info.json");
  if (!fs.existsSync(filePath)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const today = todayKst();
    return (data.events || [])
      .filter((event: EventItem) => isOngoing(event.endDate, today))
      .sort((a: EventItem, b: EventItem) =>
        String(a.startDate || "").localeCompare(String(b.startDate || ""))
      );
  } catch {
    return [];
  }
}

export default function EventsPage() {
  const today = todayKst();
  const events = getEvents();

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-20 sm:pt-32 pb-16">
        <PageHeader
          kicker="Geoje Stage"
          title="거제 행사 · 공연 일정"
          extra={
            events.length > 0 && (
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/8 text-primary t-caption font-bold">
                <span aria-hidden="true">🎪</span>
                <span>진행 · 예정 행사 총 {events.length}건</span>
              </span>
            )
          }
        >
          거제시문화예술재단 등 공개 자료를 바탕으로 곧 열리는 공연과 문화 행사를 날짜순으로 정리했습니다.
        </PageHeader>

        {events.length === 0 ? (
          <div className="glass-nature rounded-3xl py-24 px-6 text-center border border-primary/10">
            <p className="text-4xl mb-4">🎪</p>
            <p className="text-foreground/70 text-base sm:text-lg font-serif font-bold">
              현재 예정된 거제 행사 일정이 없습니다.
            </p>
            <p className="text-xs sm:text-sm text-foreground/70 mt-2">
              새로운 공연·축제 소식이 올라오면 자동으로 업데이트됩니다.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const dday = getDdayBadge(event.startDate, event.endDate, today);
              const fee = extractFee(event.summary);
              const posterUrl = validEventImage(event.image);

              return (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  className="glass-nature group rounded-3xl overflow-hidden border border-primary/10 flex flex-col hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10 transition-all duration-300"
                >
                  {/* 포스터 이미지 영역 — 세로 포스터가 좌우 빈 판에 갇히지 않게 이미지 높이에 맞춥니다. */}
                  <div className="relative bg-[#f3f0e8] flex items-center justify-center overflow-hidden px-3 py-4 sm:h-[400px]">
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={event.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="block w-auto max-w-full max-h-[340px] sm:max-h-[368px] object-contain rounded-lg shadow-md transition-transform duration-500 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="flex h-52 sm:h-full w-full flex-col items-center justify-center gap-2 rounded-2xl border border-primary/10 bg-gradient-to-br from-[#f8f5ec] via-[#f1ebe0] to-[#e8dfd0] px-6 text-center">
                        <span className="text-5xl opacity-85" aria-hidden="true">🎭</span>
                        <span className="t-meta font-bold text-primary/80">
                          {event.source || event.category || "거제 행사"}
                        </span>
                        <span className="t-caption text-foreground/60">포스터 준비 중 · 일정 안내</span>
                      </div>
                    )}

                    {/* 좌상단 D-Day 배지 */}
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full t-meta font-black tracking-wide shadow-sm ${dday.tone}`}
                    >
                      {dday.label}
                    </span>

                    {/* 우상단 관람료 배지 */}
                    {fee && (
                      <span
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full t-meta font-bold backdrop-blur-sm shadow-sm ${fee.style}`}
                      >
                        {fee.label}
                      </span>
                    )}
                  </div>

                  {/* 본문 영역 */}
                  <div className="p-5 flex flex-col flex-1">
                    {/* 좁은 화면(360px)에서는 출처 배지와 기간이 한 줄에 다 들어가지 않으므로 기간만 다음 줄로 내립니다. */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-2">
                      <span className="t-meta font-bold text-primary bg-primary/8 px-2.5 py-1 rounded-full">
                        {event.source || event.category || "행사"}
                      </span>
                      <span className="t-meta ml-auto font-semibold text-foreground/70 text-right">
                        {formatPeriod(event.startDate, event.endDate)}
                      </span>
                    </div>

                    <h2 className="t-h2 text-foreground group-hover:text-primary transition-colors line-clamp-3 mb-3">
                      {event.name}
                    </h2>

                    <div className="space-y-1 t-caption text-foreground/70 font-medium mb-4">
                      <div className="flex items-start gap-2">
                        <span className="shrink-0">📍</span>
                        <span className="line-clamp-2">{event.location}</span>
                      </div>
                      {event.notice && (
                        <div className="flex items-start gap-2 pt-0.5 font-bold text-amber-700">
                          <span className="shrink-0">🔔</span>
                          <span className="line-clamp-2">{event.notice}</span>
                        </div>
                      )}
                    </div>

                    {/* 카드 하단: 상세 보기 안내 + 이 행사만 바로 공유 (공유 버튼은 클릭 시 상세로 넘어가지 않습니다) */}
                    <div className="mt-auto pt-3 border-t border-primary/8 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 t-caption font-bold text-primary">
                        행사 안내 보기
                        <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                          →
                        </span>
                      </span>
                      <KakaoShareButton
                        title={`[거제 행사] ${event.name}`}
                        text={`📅 ${formatPeriod(event.startDate, event.endDate)} · 📍 ${event.location || "거제"}`}
                        url={`/events/${event.id}`}
                        imageUrl={posterUrl || "/og/og-event.png"}
                        label={`${event.name} 공유하기`}
                        compact
                      />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="mt-12 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-background border-2 border-primary/20 text-primary font-bold hover:bg-primary hover:text-white transition-all shadow-lg shadow-primary/5"
          >
            🏡 홈으로 돌아가기
          </Link>
        </div>
      </main>

      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
