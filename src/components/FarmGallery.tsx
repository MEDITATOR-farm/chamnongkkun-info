"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";
import { PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";
import { webImageUrl } from "@/lib/webImage";
import { ogImageUrl } from "@/lib/ogImage";
import { videoPosterUrl, videoSrc } from "@/lib/videoMedia";

export default function FarmGallery({
  diaries: initialDiaries,
  initialLimit,
}: {
  diaries: any[];
  initialLimit?: number;
}) {
  const [diaries, setDiaries] = useState<any[]>((initialDiaries || []).filter((d) => !isPrivateItem(d)));
  const { status, isAdmin, adminPassword } = useAdminSession();
  // 홈 화면에서는 최신 몇 건만 먼저 보여주고 "일기 더 보기"로 펼칩니다. (초기 로딩·페이지 길이 절감)
  const [expanded, setExpanded] = useState(false);
  // 사진 캐러셀은 처음 2장만 그리고, 옆으로 넘길 때 나머지를 이어서 불러옵니다.
  const [loadedMap, setLoadedMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (status === "checking") return;
    let active = true;
    fetch(`/api/content/diaries?_t=${Date.now()}`, {
      cache: "no-store",
      headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.items)) {
          const sorted = [...data.items].sort(
            (a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()
          );
          setDiaries(sorted);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status, isAdmin, adminPassword]);

  if (!diaries || diaries.length === 0) return null;

  // 배포 시점에 상세 페이지가 미리 만들어진 일기 번호들입니다.
  // 그 밖의 번호(관리자에서 새로 올린 일기)는 공용 상세(/diaries/view?id=...)로 연결합니다.
  const staticIds = new Set((initialDiaries || []).map((d: any) => String(d.id)));
  const diaryHref = (diary: any) => {
    if (!diary || !diary.id) return "/#diary";
    const id = String(diary.id);
    return staticIds.has(id) ? `/diaries/${id}` : `/diaries/view?id=${encodeURIComponent(id)}`;
  };

  const limit = initialLimit && initialLimit > 0 ? initialLimit : diaries.length;
  const visibleDiaries = expanded ? diaries : diaries.slice(0, limit);
  const hiddenCount = diaries.length - visibleDiaries.length;

  // 날짜별로 그룹화 (연-월 기준)
  const groupedDiaries: { [key: string]: any[] } = {};
  visibleDiaries.forEach(diary => {
    const date = new Date(diary.date);
    const key = `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
    if (!groupedDiaries[key]) groupedDiaries[key] = [];
    groupedDiaries[key].push(diary);
  });

  const monthKeys = Object.keys(groupedDiaries);

  return (
    <div className="relative">
      {/* 중앙 수직선 - 모바일에서는 숨김 */}
      <div className="absolute hidden md:block left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-primary/30 via-primary/10 to-transparent -translate-x-1/2" />

      <div className="space-y-14 md:space-y-24">
        {monthKeys.map((monthKey) => (
          <div key={monthKey} className="relative">

            {/* 월별 배지 — 스크롤해도 따라오지 않게 두어 아래 일기 날짜를 가리지 않습니다. */}
            <div className="mb-6 md:mb-10 flex items-center justify-center gap-4">
              <span className="hidden md:block h-px flex-1 max-w-[160px] bg-gradient-to-r from-transparent to-primary/20" />
              <div className="bg-primary text-white px-4 py-1.5 rounded-full font-serif font-bold shadow-md shadow-primary/20 flex items-center gap-2 t-caption">
                🗓️ {monthKey}
              </div>
              <span className="hidden md:block h-px flex-1 max-w-[160px] bg-gradient-to-l from-transparent to-primary/20" />
            </div>

            <div className="space-y-10 md:space-y-16">
              {groupedDiaries[monthKey].map((diary, index) => {
                const globalIndex = diaries.indexOf(diary);
                const isRight = globalIndex % 2 === 1;

                const images: string[] = diary.images && diary.images.length > 0
                  ? diary.images
                  : diary.image ? [diary.image] : [];
                const diaryKey = String(diary.id || index);
                const loadedCount = Math.min(loadedMap[diaryKey] || 2, images.length);
                const visibleImages = images.slice(0, Math.max(loadedCount, 1));

                return (
                  <div
                    key={diary.id || index}
                    className={`relative flex flex-col md:flex-row items-start gap-6 md:gap-10 ${isRight ? "md:flex-row-reverse" : ""}`}
                  >
                    {/* 타임라인 점 - 모바일에서는 숨김 */}
                    <div className="absolute left-1/2 top-2 w-4 h-4 rounded-full bg-white border-4 border-secondary -translate-x-1/2 z-10 hidden md:block shadow-sm" />

                    <Link
                      href={diaryHref(diary)}
                      aria-label={`${diary.title} 일기 보기`}
                      className="block w-full md:w-[calc(50%-40px)] rounded-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <div className="mb-4">
                        <div className="flex items-center justify-between md:block">
                          <span className="text-secondary-ink t-kicker">
                            RECORD No.{diaries.length - globalIndex}
                          </span>
                          <div className="text-foreground/70 font-bold t-meta md:mt-0.5">{diary.date}</div>
                        </div>
                        <h3 className="t-h3 text-foreground mt-1.5">
                          {diary.title}
                        </h3>
                        {isPrivateItem(diary) && <PrivateBadge className="mt-1.5" />}
                      </div>

                      {/* 사진/영상 렌더링 */}
                      {diary.video ? (
                        <div className="rounded-[24px] overflow-hidden shadow-xl border border-primary/5 mt-4">
                          <video
                            src={videoSrc(diary.video)}
                            poster={videoPosterUrl(diary.video, diary.poster)}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full object-contain bg-black"
                          />
                        </div>
                      ) : images.length > 0 ? (
                        <div className="relative mt-4 group/slider">
                          {images.length > 1 && (
                            <>
                              <button 
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                                  if (container) container.scrollBy({ left: -300, behavior: 'smooth' });
                                }}
                                className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 bg-black/40 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-80 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto" aria-label="이전 사진"
                              >
                                ❮
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                                  if (container) container.scrollBy({ left: 300, behavior: 'smooth' });
                                }}
                                className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 bg-black/40 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-80 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto" aria-label="다음 사진"
                              >
                                ❯
                              </button>
                            </>
                          )}
                          <div
                            className="scroll-container flex overflow-x-auto snap-x snap-mandatory rounded-[20px] shadow-lg border border-primary/5 bg-primary/5 scrollbar-hide"
                            onScroll={(e) => {
                              const el = e.currentTarget;
                              if (!el.clientWidth) return;
                              const shownIndex = Math.round(el.scrollLeft / el.clientWidth) + 1;
                              const needed = Math.min(shownIndex + 2, images.length);
                              if (needed > (loadedMap[diaryKey] || 2)) {
                                setLoadedMap((prev) => ({ ...prev, [diaryKey]: needed }));
                              }
                            }}
                          >
                            {visibleImages.map((img, idx) => (
                              <div key={idx} className="w-full flex-shrink-0 snap-center relative">
                                <img
                                  src={webImageUrl(img)}
                                  alt={`${diary.title} ${idx + 1}`}
                                  className="w-full object-cover"
                                  loading="lazy"
                                  decoding="async"
                                />
                                {images.length > 1 && (
                                  <div className="absolute top-3 right-3 bg-black/60 text-white t-meta font-black px-2.5 py-1 rounded-full backdrop-blur-sm z-10 shadow-lg border border-white/20">
                                    {idx + 1} / {images.length}
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="w-full mt-4 aspect-[4/3] bg-primary/5 rounded-[24px] flex items-center justify-center text-4xl">
                          🌱
                        </div>
                      )}

                      {diary.content && (
                        <p className="mt-3.5 t-body text-foreground/70 line-clamp-3">
                          {diary.content}
                        </p>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 t-meta font-bold text-primary">
                          일기 읽기 <span aria-hidden="true">→</span>
                        </span>
                        {!isPrivateItem(diary) && (
                          <KakaoShareButton
                            title={`[참농꾼 일기] ${diary.title}`}
                            text={diary.content ? diary.content.slice(0, 80) : "거제도 참농꾼의 농부일기입니다."}
                            url={`/api/diaries/share/${diary.id}`}
                            imageUrl={ogImageUrl(images[0])}
                            label="이 일기 공유하기"
                            compact
                          />
                        )}
                      </div>
                    </Link>

                    <div className="hidden md:block w-[calc(50%-40px)]" />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-16 flex flex-col sm:flex-row items-center justify-center gap-3">
        {hiddenCount > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-white font-bold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
          >
            🌾 일기 더 보기 <span className="text-white/70 text-sm">({hiddenCount}건)</span>
          </button>
        ) : isAdmin ? (
          <Link
            href="/admin#diary"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-background border-2 border-primary/20 text-primary font-bold hover:bg-primary hover:text-white transition-all shadow-lg shadow-primary/5"
          >
            + 현장 소식 더 기록하기
          </Link>
        ) : null}
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-background border border-primary/15 text-foreground/70 font-bold hover:text-primary hover:border-primary/30 transition-all"
        >
          📰 거제 소식 보러가기
        </Link>
      </div>
    </div>
  );
}
