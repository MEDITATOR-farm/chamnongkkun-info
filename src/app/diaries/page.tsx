"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import KakaoShareButton from "@/components/KakaoShareButton";
import PageHeader from "@/components/PageHeader";
import AdminModeBar, { AdminPrivateFilter, PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";
import { webImageUrl } from "@/lib/webImage";
import { ogImageUrl } from "@/lib/ogImage";
import { videoPosterUrl, videoSrc } from "@/lib/videoMedia";

// 일기 목록은 날짜(date) 내림차순, 같은 날이면 등록 id 내림차순으로 보여 줍니다.
function sortDiaries(list: any[]) {
  return [...list].sort((a: any, b: any) => {
    const ta = Date.parse(String(a.date || "")) || 0;
    const tb = Date.parse(String(b.date || "")) || 0;
    if (tb !== ta) return tb - ta;
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });
}

export default function DiariesPage() {
  const [diaries, setDiaries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "private">("all");
  const { status, isAdmin, adminPassword } = useAdminSession();
  // 배포 시점에 정적 상세 페이지가 만들어진 일기 번호 (그 밖의 새 일기는 /diaries/view?id= 로 엽니다)
  const [staticIds, setStaticIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    // 관리자 여부를 확인한 뒤 불러옵니다. (관리자만 비공개 일기 포함)
    if (status === "checking") return;
    let active = true;

    const loadDiaries = async () => {
      try {
        const res = await fetch("/api/content/diaries?_t=" + Date.now(), {
          cache: "no-store",
          headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
        });
        if (res.ok && active) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            // 서버 응답이 기준 — 비공개 일기만 남아 빈 목록이어도 정적 JSON을 대신 보여주지 않습니다.
            setDiaries(sortDiaries(data.items));
            setLoading(false);
            return;
          }
        }
      } catch {
        /* fallback */
      }
      if (!active) return;
      try {
        const res = await fetch("/data/diaries.json?t=" + Date.now());
        const data = await res.json();
        // 정적 JSON 보조 경로에서도 비공개 표시가 있는 일기는 빼고 보여 줍니다.
        setDiaries(Array.isArray(data) ? sortDiaries(data.filter((d: any) => !isPrivateItem(d))) : []);
      } catch (err) {
        console.error("일기 로드 실패:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDiaries();

    fetch("/data/diaries.json")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setStaticIds(new Set(data.map((d: any) => String(d.id))));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status, isAdmin, adminPassword]);

  const diaryHref = (diary: any) => {
    const id = String(diary.id);
    return staticIds.has(id) ? `/diaries/${encodeURIComponent(id)}` : `/diaries/view?id=${encodeURIComponent(id)}`;
  };

  const privateCount = diaries.filter((d) => isPrivateItem(d)).length;
  const effectiveFilter = isAdmin ? filter : "all";
  const visibleDiaries =
    effectiveFilter === "private" ? diaries.filter((d) => isPrivateItem(d)) : diaries;

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <SiteHeader />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-20 sm:pt-28 pb-16">
        <PageHeader
          kicker="Farm Diary"
          title="참농꾼의 농부일기"
          icon="🧑‍🌾"
          className="!mb-7 sm:!mb-10"
          extra={
            isAdmin ? (
              <Link
                href="/admin#diary"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-full bg-primary text-white t-caption font-bold shadow-md shadow-primary/15 active:scale-[0.99] transition-colors"
              >
                ✍️ 새 일기 쓰기
              </Link>
            ) : undefined
          }
        >
          흙과 땀으로 적어 내려간 농부의 소중한 기록입니다.
        </PageHeader>

        {/* 관리자 인증 상태 (비로그인 방문자에게는 작은 로그인 링크만 보입니다) */}
        <AdminModeBar status={status} className="-mt-3 sm:-mt-5 mb-3" />

        {isAdmin && (
          <div className="mb-4 sm:mb-5">
            <AdminPrivateFilter
              value={effectiveFilter}
              onChange={setFilter}
              allCount={diaries.length}
              privateCount={privateCount}
            />
          </div>
        )}

        {loading ? (
          <p className="text-center py-24 text-foreground/70">일기를 불러오는 중입니다... 🌱</p>
        ) : visibleDiaries.length === 0 ? (
          <div className="text-center py-20">
            {effectiveFilter === "private" ? (
              <p className="text-lg text-foreground/70 mb-4">🔒 비공개로 설정된 일기가 아직 없습니다.</p>
            ) : (
              <>
                <p className="text-lg text-foreground/70 mb-4">아직 기록된 일기가 없습니다. 🌾</p>
                {isAdmin && (
                  <Link href="/admin#diary" className="inline-flex min-h-[44px] items-center px-4 rounded-full bg-primary/10 text-primary font-bold">
                    첫 일기 쓰러 가기
                  </Link>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {visibleDiaries.map((diary) => {
              const thumb = diary.image || (diary.images && diary.images[0]);
              const isPrivate = isPrivateItem(diary);
              return (
                <Link
                  key={diary.id}
                  href={diaryHref(diary)}
                  className="block rounded-2xl bg-white border border-[#f0eee0] shadow-[0_8px_24px_rgba(0,0,0,0.035)] p-[18px] sm:p-7 active:scale-[0.995] transition-transform"
                >
                  <div className="flex items-center gap-2 flex-wrap t-caption font-sans font-bold tracking-wide text-[#8b5a2b]/85 mb-1.5">
                    <span>{diary.date}</span>
                    {isPrivate && <PrivateBadge />}
                  </div>
                  <h2 className="t-h2 text-[#3d3228]">
                    {diary.title}
                  </h2>

                  {thumb && (
                    <div className="mt-3.5 rounded-xl overflow-hidden bg-[#f6f1e7] flex justify-center">
                      {/* 사진은 잘라내지 않고 원래 비율 그대로: 세로 사진은 세로로, 가로 사진은 가로로 보입니다. */}
                      <img
                        src={webImageUrl(thumb)}
                        alt={diary.title}
                        className="block w-full h-auto max-h-[560px] object-contain"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>
                  )}

                  {diary.video && (
                    <div className="mt-3.5 rounded-xl overflow-hidden bg-black">
                      <video
                        src={videoSrc(diary.video)}
                        poster={videoPosterUrl(diary.video, diary.poster)}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[420px] object-contain"
                      />
                    </div>
                  )}

                  <p className="mt-3.5 t-body text-[#4d4238] whitespace-pre-wrap line-clamp-4">
                    {diary.content}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1 t-caption font-bold text-primary">
                      일기 읽기 <span aria-hidden="true">→</span>
                    </span>
                    {/* 이 일기만 바로 공유 — 공유 버튼은 클릭해도 상세로 넘어가지 않습니다. 비공개 일기는 공유 버튼을 숨깁니다. */}
                    {!isPrivate && (
                      <KakaoShareButton
                        title={`[참농꾼 일기] ${diary.title}`}
                        text={`${diary.date || ""}${diary.date ? " · " : ""}${String(diary.content || "").slice(0, 60)}`}
                        url={`/api/diaries/share/${diary.id}`}
                        imageUrl={ogImageUrl(thumb)}
                        label={`${diary.title} 공유하기`}
                        compact
                      />
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
