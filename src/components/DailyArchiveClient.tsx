"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";
import { webImageUrl } from "@/lib/webImage";

interface PhotoEntry {
  id: number | string;
  title?: string;
  imageUrl?: string;
  imageUrls?: string[];
  date?: string;
  location?: string;
}

export default function DailyArchiveClient({ initialPhotos }: { initialPhotos: PhotoEntry[] }) {
  const [photos, setPhotos] = useState<PhotoEntry[]>(initialPhotos || []);
  const [lightbox, setLightbox] = useState<{ urls: string[]; idx: number; title: string; meta: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/content/photos?_t=${Date.now()}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.items) && data.items.length > 0) {
          setPhotos(data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  if (!photos || photos.length === 0) {
    return (
      <div className="rounded-3xl bg-white/80 border border-primary/10 p-12 text-center">
        <p className="text-base font-serif font-bold text-foreground/70 mb-2">
          아직 등록된 오늘의 일상 사진이 없습니다.
        </p>
        <Link href="/admin" className="text-sm font-bold text-primary hover:underline">
          관리자에서 사진 올리기 →
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {photos.map((photo, index) => {
          const rawUrls =
            photo.imageUrls && photo.imageUrls.length > 0
              ? photo.imageUrls
              : photo.imageUrl
                ? [photo.imageUrl]
                : [];
          const urls = rawUrls.map((u) => webImageUrl(u));
          const title = photo.title?.trim() || "거제도의 하루";
          const meta = [photo.location ? `📍 ${photo.location}` : "", photo.date || ""]
            .filter(Boolean)
            .join(" · ");

          return (
            <article
              key={photo.id || index}
              className="rounded-[28px] bg-white border border-primary/10 shadow-sm overflow-hidden flex flex-col hover:shadow-xl hover:shadow-primary/5 transition-all"
            >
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
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 bg-black/45 text-white w-10 h-10 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 cursor-pointer"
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
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-black/45 text-white w-10 h-10 rounded-full z-20 flex items-center justify-center opacity-85 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/65 cursor-pointer"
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
                      onClick={() => setLightbox({ urls, idx: imgIdx, title, meta })}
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

              {/* 여러 장일 때 한눈에 보는 썸네일 스트립 */}
              {urls.length > 1 && (
                <div className="px-3.5 py-2 bg-stone-50/90 border-t border-primary/5 flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                  {urls.slice(0, 6).map((src, thumbIdx) => (
                    <button
                      key={`${src}-${thumbIdx}`}
                      type="button"
                      onClick={() => setLightbox({ urls, idx: thumbIdx, title, meta })}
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

              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-serif font-bold text-lg text-foreground truncate">{title}</h2>
                  {meta && (
                    <p className="text-xs sm:text-sm text-foreground/65 font-medium mt-1 truncate">
                      {meta}
                    </p>
                  )}
                </div>
                <div className="shrink-0">
                  <KakaoShareButton
                    title={`[참농꾼 오늘의 일상] ${title}`}
                    text={meta || "거제도 농부의 소소한 하루 기록"}
                    url="/daily"
                    imageUrl={urls[0]}
                    label="공유"
                    compact
                  />
                </div>
              </div>
            </article>
          );
        })}
      </div>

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
              className="max-h-[75vh] max-w-[82vw] object-contain rounded-2xl shadow-2xl"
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

          <div className="mt-4 text-center text-white/90">
            <div className="font-serif font-bold text-base sm:text-lg">{lightbox.title}</div>
            <div className="text-xs sm:text-sm text-white/70 mt-1">
              {lightbox.meta}
              {lightbox.urls.length > 1 ? ` · ${lightbox.idx + 1} / ${lightbox.urls.length}` : ""}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
