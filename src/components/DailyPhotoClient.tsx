"use client";

import React, { useState, useEffect } from "react";
import KakaoShareButton from "@/components/KakaoShareButton";
import { webImageUrl } from "@/lib/webImage";

export default function DailyPhotoClient({ photos: initialPhotos }: { photos: any[] }) {
  const [photos, setPhotos] = useState<any[]>(initialPhotos || []);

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

  if (!photos || photos.length === 0) return null;
  
  // 첫 번째(가장 최근) 사진의 날짜를 기준으로 같은 날짜의 사진들만 필터링
  const latestDate = photos[0].date;
  const todaysPhotos = photos.filter(photo => photo.date === latestDate);

  return (
    <div className="w-full flex flex-col gap-4 p-4">
      {todaysPhotos.map((photo, index) => (
        <div key={photo.id || index} className="w-full relative bg-white group rounded-3xl overflow-hidden shadow-sm border border-gray-100">
          <div className="aspect-square sm:aspect-video w-full overflow-hidden bg-gray-50 relative group/slider">
            
            {/* 좌우 스크롤 버튼 (웹 환경 고려) */}
            {photo.imageUrls && photo.imageUrls.length > 1 && (
              <>
                <button 
                  onClick={(e) => {
                    const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                    if (container) container.scrollBy({ left: -window.innerWidth * 0.8, behavior: 'smooth' });
                  }}
                  className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/40 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-80 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto"
                >
                  ❮
                </button>
                <button 
                  onClick={(e) => {
                    const container = e.currentTarget.parentElement?.querySelector('.scroll-container');
                    if (container) container.scrollBy({ left: window.innerWidth * 0.8, behavior: 'smooth' });
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/40 text-white w-11 h-11 rounded-full z-20 flex items-center justify-center opacity-80 md:opacity-0 md:group-hover/slider:opacity-100 transition-opacity hover:bg-black/60 shadow-lg pointer-events-auto"
                >
                  ❯
                </button>
              </>
            )}

            <div className="scroll-container flex overflow-x-auto snap-x snap-mandatory h-full w-full scrollbar-hide">
              {photo.imageUrls && photo.imageUrls.length > 0 ? (
                photo.imageUrls.map((url: string, imgIdx: number) => (
                  <div key={imgIdx} className="w-full h-full flex-shrink-0 snap-center relative">
                    <img 
                      src={webImageUrl(url)} 
                      alt={photo.title || "나의 일상"} 
                      className="w-full h-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                    {photo.imageUrls.length > 1 && (
                      <div className="absolute top-4 right-4 bg-black/60 text-white text-[11px] font-black px-3 py-1.5 rounded-full backdrop-blur-sm z-10 shadow-lg border border-white/20">
                        {imgIdx + 1} / {photo.imageUrls.length}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="w-full h-full flex-shrink-0 snap-center">
                  <img 
                    src={webImageUrl(photo.imageUrl)} 
                    alt={photo.title || "나의 일상"} 
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              )}
            </div>
          </div>
          
          {/* 텍스트 정보 오버레이 (사진 하단) */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-6 sm:p-8 flex items-end justify-between gap-3 text-white pointer-events-none">
            <div className="flex flex-col justify-end min-w-0">
              {photo.title && (
                <h3 className="font-serif font-black text-xl sm:text-2xl mb-2 drop-shadow-md">
                  {photo.title}
                </h3>
              )}
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold opacity-90 uppercase tracking-widest drop-shadow-md">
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
              <KakaoShareButton
                title={`[참농꾼 나의 일상] ${photo.title || "거제도의 하루"}`}
                text={photo.location ? `📍 ${photo.location} (${photo.date})` : photo.date}
                url="/#daily-photo"
                imageUrl={webImageUrl(photo.imageUrl)}
                label="공유"
                compact
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
