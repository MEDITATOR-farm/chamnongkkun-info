"use client";

import React, { useEffect, useState } from "react";
import KakaoShareButton from "@/components/KakaoShareButton";
import DailyPhotoUploadModal from "@/components/DailyPhotoUploadModal";
import AdminModeBar, { AdminPrivateFilter, PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";
import { webImageUrl } from "@/lib/webImage";
import { videoPosterUrl, videoSrc } from "@/lib/videoMedia";

interface PhotoEntry {
  id: number | string;
  title?: string;
  content?: string;
  imageUrl?: string;
  imageUrls?: string[];
  date?: string;
  location?: string;
  video?: string;
  isPrivate?: boolean;
}

export default function DailyArchiveClient({ initialPhotos }: { initialPhotos: PhotoEntry[] }) {
  // 정적 JSON(initialPhotos)에 비공개 표시가 있는 항목이 있으면 일반 화면에는 내보내지 않습니다.
  const [photos, setPhotos] = useState<PhotoEntry[]>((initialPhotos || []).filter((p) => !isPrivateItem(p)));
  const [uploadOpen, setUploadOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "private">("all");
  const { status, isAdmin, adminPassword } = useAdminSession();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [lightbox, setLightbox] = useState<{
    urls: string[];
    idx: number;
    title: string;
    meta: string;
    content?: string;
  } | null>(null);

  useEffect(() => {
    // 관리자 여부를 확인한 뒤 목록을 불러옵니다. (관리자만 비공개 글 포함)
    if (status === "checking") return;
    let active = true;
    fetch(`/api/content/photos?_t=${Date.now()}`, {
      cache: "no-store",
      headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.items)) {
          // 서버 응답이 기준 — 비공개 글만 남아 빈 목록이어도 이전 목록을 그대로 두지 않습니다.
          setPhotos(data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status, isAdmin, adminPassword]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowLeft") {
        setLightbox((prev) =>
          prev ? { ...prev, idx: (prev.idx - 1 + prev.urls.length) % prev.urls.length } : null
        );
      }
      if (e.key === "ArrowRight") {
        setLightbox((prev) =>
          prev ? { ...prev, idx: (prev.idx + 1) % prev.urls.length } : null
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const toggleExpand = (key: string) => {
    setExpandedIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const privateCount = photos.filter((p) => isPrivateItem(p)).length;
  const effectiveFilter = isAdmin ? filter : "all";
  const visiblePhotos =
    effectiveFilter === "private" ? photos.filter((p) => isPrivateItem(p)) : photos;

  return (
    <>
      {/* 관리자 인증 상태 (비로그인 방문자에게는 작은 로그인 링크만 보입니다) */}
      <AdminModeBar status={status} className="mb-1" />

      {/* 나의 일상에서 바로 사진과 글을 올리는 버튼 */}
      <div className="flex flex-col items-center gap-3 mb-7 sm:mb-9">
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-full bg-primary text-white t-caption font-bold shadow-md shadow-primary/15 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
        >
          <span aria-hidden="true">🎬</span>
          <span>사진 · 영상 · 글 바로 올리기</span>
        </button>
        {isAdmin && (
          <AdminPrivateFilter
            value={effectiveFilter}
            onChange={setFilter}
            allCount={photos.length}
            privateCount={privateCount}
          />
        )}
      </div>

      {!photos || photos.length === 0 ? (
        <div className="rounded-3xl bg-white/80 border border-primary/10 p-12 text-center">
          <p className="text-base font-serif font-bold text-foreground/70 mb-4">
            아직 등록된 오늘의 일상이 없습니다.
          </p>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-5 rounded-full bg-primary/10 text-primary text-sm font-bold hover:bg-primary/15 transition-colors cursor-pointer"
          >
            📸 첫 일상 올리기
          </button>
        </div>
      ) : visiblePhotos.length === 0 ? (
        <div className="rounded-3xl bg-white/80 border border-primary/10 p-12 text-center">
          <p className="text-base font-serif font-bold text-foreground/70">
            비공개로 설정된 나의 일상이 아직 없습니다.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {visiblePhotos.map((photo, index) => {
            const rawUrls =
              photo.imageUrls && photo.imageUrls.length > 0
                ? photo.imageUrls
                : photo.imageUrl
                  ? [photo.imageUrl]
                  : [];
            const urls = rawUrls.map((u) => webImageUrl(u));
            const videoUrl = videoSrc(photo.video);
            const posterUrl = videoPosterUrl(photo.video);
            if (urls.length === 0 && !videoUrl) return null;
            const title = photo.title?.trim() || "거제도의 하루";
            const content = photo.content?.trim() || "";
            const meta = [photo.location ? `📍 ${photo.location}` : "", photo.date || ""]
              .filter(Boolean)
              .join(" · ");
            const cardKey = String(photo.id || index);
            const isPrivate = isPrivateItem(photo);
            const isLongContent = content.length > 120 || content.split("\n").length > 3;
            const isExpanded = !!expandedIds[cardKey];

            return (
              <article
                key={cardKey}
                className="rounded-3xl bg-white border border-primary/10 shadow-sm overflow-hidden flex flex-col hover:shadow-xl hover:shadow-primary/5 transition-all"
              >
                {urls.length > 0 && (
                <div className="aspect-[4/3] w-full bg-stone-100 relative overflow-hidden group/slider">
                  {urls.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="이전 사진"
                        onClick={(e) => {
                          const container = e.currentTarget.parentElement?.querySelector(".scroll-container");
                          if (container) container.scrollBy({ left: -container.clientWidth, behavior: "smooth" });
                        }}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 bg-black/45 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 cursor-pointer"
                      >
                        ❮
                      </button>
                      <button
                        type="button"
                        aria-label="다음 사진"
                        onClick={(e) => {
                          const container = e.currentTarget.parentElement?.querySelector(".scroll-container");
                          if (container) container.scrollBy({ left: container.clientWidth, behavior: "smooth" });
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-black/45 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 cursor-pointer"
                      >
                        ❯
                      </button>
                    </>
                  )}

                  <div className="scroll-container flex overflow-x-auto snap-x snap-mandatory h-full w-full scrollbar-hide">
                    {urls.map((src, imgIdx) => (
                      <button
                        key={imgIdx}
                        type="button"
                        onClick={() => setLightbox({ urls, idx: imgIdx, title, meta, content })}
                        className="w-full h-full flex-shrink-0 snap-center relative cursor-zoom-in block"
                      >
                        <img
                          src={src}
                          alt={title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                        {urls.length > 1 && (
                          <span className="absolute top-3 right-3 bg-black/60 text-white text-xs font-bold px-2.5 py-1 rounded-full backdrop-blur-xs">
                            {imgIdx + 1} / {urls.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                )}

                {/* 여러 장일 때 한눈에 보는 썸네일 스트립 */}
                {urls.length > 1 && (
                  <div className="px-3.5 py-2 bg-stone-50/90 border-t border-primary/5 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                    {urls.slice(0, 6).map((src, thumbIdx) => (
                      <button
                        key={`${src}-${thumbIdx}`}
                        type="button"
                        onClick={() => setLightbox({ urls, idx: thumbIdx, title, meta, content })}
                        aria-label={`${thumbIdx + 1}번째 사진 크게 보기`}
                        className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-primary/15 hover:border-primary transition-all cursor-zoom-in"
                      >
                        <img src={src} alt={`${title} ${thumbIdx + 1}`} className="w-full h-full object-cover" loading="lazy" />
                        {thumbIdx === 5 && urls.length > 6 && (
                          <span className="absolute inset-0 bg-black/55 text-white text-xs font-black flex items-center justify-center">
                            +{urls.length - 6}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* 동영상이 있으면 카드 안에서 바로 재생할 수 있게 보여 줍니다 */}
                {videoUrl && (
                  <div className="w-full bg-black border-t border-primary/10">
                    <video
                      src={videoUrl}
                      poster={posterUrl || undefined}
                      controls
                      playsInline
                      preload="metadata"
                      aria-label={`${title} 영상`}
                      className="w-full max-h-[70vh] object-contain block bg-black"
                    />
                  </div>
                )}

                <div className="p-4 sm:p-5 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="t-h2 text-foreground truncate">{title}</h2>
                        {isPrivate && <PrivateBadge />}
                      </div>
                      {meta && (
                        <p className="t-caption text-foreground/65 font-medium mt-1 truncate">
                          {meta}
                        </p>
                      )}
                    </div>
                    {!isPrivate && (
                      <div className="shrink-0">
                        <KakaoShareButton
                          title={`[참농꾼 오늘의 일상] ${title}`}
                          text={content ? content.slice(0, 70) : meta || "거제도 농부의 소소한 하루 기록"}
                          url="/daily"
                          imageUrl={urls[0]}
                          label="공유"
                          compact
                        />
                      </div>
                    )}
                  </div>

                  {content && (
                    <div className="mt-3 pt-3 border-t border-primary/10">
                      <p
                        className={`t-body text-[#4d4238] whitespace-pre-wrap ${
                          !isExpanded && isLongContent ? "line-clamp-3" : ""
                        }`}
                      >
                        {content}
                      </p>
                      {isLongContent && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(cardKey)}
                          className="mt-1.5 text-xs font-bold text-primary hover:underline cursor-pointer"
                        >
                          {isExpanded ? "접기 ▲" : "글 더 보기 ▼"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 나의 일상 바로 올리기 모달 */}
      <DailyPhotoUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(items) => setPhotos(items as PhotoEntry[])}
      />

      {/* 사진 크게 보기 라이트박스 */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="사진 크게 보기"
          className="fixed inset-0 z-[130] bg-black/85 backdrop-blur-xs flex flex-col items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="닫기"
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white text-xl font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>

          <div
            className="relative max-w-4xl w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {lightbox.urls.length > 1 && (
              <button
                type="button"
                aria-label="이전 사진"
                onClick={() =>
                  setLightbox((prev) =>
                    prev ? { ...prev, idx: (prev.idx - 1 + prev.urls.length) % prev.urls.length } : null
                  )
                }
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl flex items-center justify-center mr-2 sm:mr-4 shrink-0 cursor-pointer"
              >
                ❮
              </button>
            )}

            <img
              src={lightbox.urls[lightbox.idx]}
              alt={lightbox.title}
              className="max-h-[70vh] max-w-[82vw] object-contain rounded-2xl shadow-2xl"
            />

            {lightbox.urls.length > 1 && (
              <button
                type="button"
                aria-label="다음 사진"
                onClick={() =>
                  setLightbox((prev) =>
                    prev ? { ...prev, idx: (prev.idx + 1) % prev.urls.length } : null
                  )
                }
                className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/30 text-white text-xl flex items-center justify-center ml-2 sm:ml-4 shrink-0 cursor-pointer"
              >
                ❯
              </button>
            )}
          </div>

          <div
            className="mt-4 text-center text-white/90 max-w-2xl px-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-serif font-bold text-base sm:text-lg">{lightbox.title}</div>
            <div className="text-xs sm:text-sm text-white/70 mt-1">
              {lightbox.meta}
              {lightbox.urls.length > 1 ? ` · ${lightbox.idx + 1} / ${lightbox.urls.length}` : ""}
            </div>
            {lightbox.content && (
              <p className="mt-2.5 text-xs sm:text-sm text-white/85 whitespace-pre-wrap leading-relaxed max-h-28 overflow-y-auto">
                {lightbox.content}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
