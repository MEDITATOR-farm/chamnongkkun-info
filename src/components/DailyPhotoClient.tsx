"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";
import DailyPhotoUploadModal, { DailyPhotoItem } from "@/components/DailyPhotoUploadModal";
import AdminModeBar, { PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";
import { webImageUrl } from "@/lib/webImage";
import { videoPosterUrl, videoSrc } from "@/lib/videoMedia";

function DailyPhotoCard({
  photo,
  onOpenLightbox,
}: {
  photo: DailyPhotoItem;
  onOpenLightbox: (urls: string[], idx: number, title: string, meta: string, content: string) => void;
}) {
  const rawUrls =
    photo.imageUrls && photo.imageUrls.length > 0
      ? photo.imageUrls
      : photo.imageUrl
        ? [photo.imageUrl]
        : [];
  const urls = rawUrls.map((u) => webImageUrl(u));
  const videoUrl = videoSrc(photo.video);
  const posterUrl = videoPosterUrl(photo.video);
  const [activeIdx, setActiveIdx] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const safeIdx = Math.min(activeIdx, Math.max(0, urls.length - 1));
  const currentUrl = urls[safeIdx] || "";
  const title = photo.title?.trim() || "";
  const content = photo.content?.trim() || "";
  const isPrivate = isPrivateItem(photo);
  const isLongContent = content.length > 160 || content.split("\n").length > 4;
  const meta = [photo.location ? `📍 ${photo.location}` : "", photo.date || ""]
    .filter(Boolean)
    .join(" · ");

  if (urls.length === 0 && !videoUrl) return null;

  const shareButton = isPrivate ? null : (
    <KakaoShareButton
      title={`[참농꾼 오늘의 일상] ${title || "거제도의 하루"}`}
      text={
        content
          ? content.slice(0, 75)
          : photo.location
            ? `📍 ${photo.location} (${photo.date})`
            : photo.date || ""
      }
      url="/daily"
      imageUrl={urls[0]}
      label="공유"
      compact
    />
  );

  return (
    <div className="w-full bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100">
      {/* 사진이 없고 동영상만 있는 글: 영상 위에 제목·위치·날짜·공유 버튼을 둡니다 */}
      {urls.length === 0 && videoUrl && (
        <div className="px-5 sm:px-7 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {title && (
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-serif font-black text-xl sm:text-2xl text-foreground">
                    {title}
                  </h3>
                  {isPrivate && <PrivateBadge />}
                </div>
              )}
              {!title && isPrivate && <PrivateBadge />}
            </div>
            <div className="shrink-0">{shareButton}</div>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-bold text-foreground/70 tracking-wide">
            {photo.location ? (
              <>
                <span className="flex items-center gap-1 whitespace-nowrap">📍 {photo.location}</span>
                <span className="opacity-50">·</span>
              </>
            ) : null}
            <span className="whitespace-nowrap">{photo.date}</span>
          </div>
        </div>
      )}

      {urls.length > 0 && (
      <div className="aspect-square sm:aspect-video w-full overflow-hidden bg-stone-100 relative group/slider">
        {urls.length > 1 && (
          <>
            <button
              type="button"
              aria-label="이전 사진"
              onClick={() => setActiveIdx((prev) => (prev - 1 + urls.length) % urls.length)}
              className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/45 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 shadow-lg cursor-pointer"
            >
              ❮
            </button>
            <button
              type="button"
              aria-label="다음 사진"
              onClick={() => setActiveIdx((prev) => (prev + 1) % urls.length)}
              className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/45 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 shadow-lg cursor-pointer"
            >
              ❯
            </button>
            <div className="absolute top-3.5 right-3.5 bg-black/60 text-white text-xs font-black px-3 py-1 rounded-full backdrop-blur-xs z-10 shadow border border-white/20">
              📷 {safeIdx + 1} / {urls.length}
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => onOpenLightbox(urls, safeIdx, title || "오늘의 일상", meta, content)}
          className="w-full h-full block cursor-zoom-in"
          aria-label="사진 크게 보기"
        >
          <img
            src={currentUrl}
            alt={title || "오늘의 일상"}
            className="w-full h-full object-cover transition-transform duration-500 group-hover/slider:scale-[1.02]"
            loading="lazy"
            decoding="async"
          />
        </button>

        {/* 텍스트 정보 오버레이 (사진 하단) */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 sm:p-7 flex items-end justify-between gap-3 text-white pointer-events-none">
          <div className="flex flex-col justify-end min-w-0">
            {title && (
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                <h3 className="font-serif font-black text-xl sm:text-2xl drop-shadow-md">
                  {title}
                </h3>
                {isPrivate && <PrivateBadge />}
              </div>
            )}
            {!title && isPrivate && <PrivateBadge className="mb-1.5" />}
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold opacity-90 tracking-wide drop-shadow-md">
              {photo.location ? (
                <>
                  <span className="flex items-center gap-1">📍 {photo.location}</span>
                  <span className="opacity-50">·</span>
                </>
              ) : null}
              <span>{photo.date}</span>
            </div>
          </div>
          <div className="pointer-events-auto flex-shrink-0">
            {shareButton}
          </div>
        </div>
      </div>
      )}

      {/* 여러 장일 때 한눈에 보고 눌러서 바꾸는 썸네일 바 */}
      {urls.length > 1 && (
        <div className="px-3.5 py-2.5 bg-stone-50/90 border-t border-gray-100 flex items-center gap-2 overflow-x-auto scrollbar-hide">
          {urls.map((src, idx) => (
            <button
              key={`${src}-${idx}`}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-label={`${idx + 1}번째 사진 보기`}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                idx === safeIdx
                  ? "border-primary ring-2 ring-primary/25 scale-[1.03]"
                  : "border-transparent opacity-70 hover:opacity-100"
              }`}
            >
              <img src={src} alt={`미리보기 ${idx + 1}`} className="w-full h-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}

      {/* 동영상이 있으면 카드 안에서 바로 재생할 수 있게 보여 줍니다 */}
      {videoUrl && (
        <div className={urls.length > 0 ? "border-t border-gray-100 bg-black" : "bg-black"}>
          <video
            src={videoUrl}
            poster={posterUrl || undefined}
            controls
            playsInline
            preload="metadata"
            aria-label={title ? `${title} 영상` : "일상 영상"}
            className="w-full max-h-[70vh] object-contain block bg-black"
          />
        </div>
      )}

      {/* 사진과 함께 쓴 글이 있을 때 카드 아래에 보여줍니다 */}
      {content && (
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-t border-gray-100 bg-[#fdfcf9]">
          <p
            className={`text-[15px] sm:text-base leading-relaxed text-[#4d4238] whitespace-pre-wrap ${
              !expanded && isLongContent ? "line-clamp-4" : ""
            }`}
          >
            {content}
          </p>
          {isLongContent && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-2 text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              {expanded ? "접기 ▲" : "글 더 보기 ▼"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function DailyPhotoClient({ photos: initialPhotos }: { photos: DailyPhotoItem[] }) {
  // 정적 JSON에 비공개 표시가 있는 항목은 일반 화면에 내보내지 않습니다.
  const [photos, setPhotos] = useState<DailyPhotoItem[]>((initialPhotos || []).filter((p) => !isPrivateItem(p)));
  const [uploadOpen, setUploadOpen] = useState(false);
  const { status, isAdmin, adminPassword } = useAdminSession();
  const [lightbox, setLightbox] = useState<{
    urls: string[];
    idx: number;
    title: string;
    meta: string;
    content?: string;
  } | null>(null);

  useEffect(() => {
    if (status === "checking") return;
    let active = true;
    fetch(`/api/content/photos?_t=${Date.now()}`, {
      cache: "no-store",
      headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.items)) {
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

  // 가장 최근 날짜의 일상 사진들을 모두 표시
  const latestDate = photos && photos.length > 0 ? photos[0].date : "";
  const todaysPhotos = photos && photos.length > 0 ? photos.filter((photo) => photo.date === latestDate) : [];

  return (
    <>
      <div className="w-full flex flex-col gap-4 p-4">
        <AdminModeBar status={status} className="!p-0 -mb-2" />
        <div className="flex items-center justify-between gap-2 flex-wrap px-1">
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-sm shadow-primary/15 hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
          >
            <span aria-hidden="true">🎬</span>
            <span>사진 · 영상 · 글 바로 올리기</span>
          </button>
          <Link
            href="/daily"
            className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-full bg-primary/8 hover:bg-primary/15 text-xs sm:text-sm text-primary font-bold transition-colors"
          >
            <span>지난 일상 모아보기</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        {todaysPhotos.map((photo, index) => (
          <DailyPhotoCard
            key={photo.id || index}
            photo={photo}
            onOpenLightbox={(urls, idx, title, meta, content) =>
              setLightbox({ urls, idx, title, meta, content })
            }
          />
        ))}
      </div>

      <DailyPhotoUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onUploaded={(items) => setPhotos(items)}
      />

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
