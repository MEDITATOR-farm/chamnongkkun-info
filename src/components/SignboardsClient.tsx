"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";

export interface SignboardItem {
  id: number;
  title: string;
  meaning?: string;
  content: string;
  location?: string;
  author?: string;
  category?: string;
  imageUrl?: string;
  imageUrls?: string[];
  date: string;
}

const CATEGORIES = ["전체", "현판", "주련", "서예·액자", "비석/기타"];

export default function SignboardsClient({ signboards: initialSignboards }: { signboards: SignboardItem[] }) {
  const [signboards, setSignboards] = useState<SignboardItem[]>(initialSignboards || []);
  const [isLoading, setIsLoading] = useState(true);
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [searchQuery, setSearchQuery] = useState("");
  const [activePhotoIndexMap, setActivePhotoIndexMap] = useState<Record<number, number>>({});
  const [lightbox, setLightbox] = useState<{
    images: string[];
    index: number;
    title: string;
    meaning?: string;
  } | null>(null);

  // 실시간 서버(Cloudflare KV)에서 최신 현판 목록 불러오기 (등록 즉시 반영!)
  useEffect(() => {
    let active = true;
    const loadLiveSignboards = async () => {
      try {
        const res = await fetch(`/api/signboards?_t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.signboards)) {
          setSignboards(data.signboards);
        }
      } catch {
        // 로컬 개발 환경 등에서는 초기 데이터 유지
      } finally {
        if (active) setIsLoading(false);
      }
    };
    loadLiveSignboards();
    return () => {
      active = false;
    };
  }, []);

  // 공유 링크(#sb-아이디)로 접속했을 때 해당 현판 위치로 자동 이동 & 강조
  useEffect(() => {
    if (isLoading || !signboards.length) return;
    const hash = window.location.hash;
    if (!hash.startsWith("#sb-")) return;
    const targetId = Number(hash.replace("#sb-", ""));
    if (!targetId) return;

    const timer = window.setTimeout(() => {
      const el = document.getElementById(`sb-${targetId}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightedId(targetId);
        window.setTimeout(() => setHighlightedId(null), 3500);
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [isLoading, signboards]);

  // ESC 및 화살표 키로 확대 보기 조작
  useEffect(() => {
    if (!lightbox) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightbox(null);
      } else if (e.key === "ArrowLeft" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev
            ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
            : null
        );
      } else if (e.key === "ArrowRight" && lightbox.images.length > 1) {
        setLightbox((prev) =>
          prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightbox]);

  const getImages = (item: SignboardItem): string[] => {
    if (item.imageUrls && item.imageUrls.length > 0) return item.imageUrls;
    if (item.imageUrl) return [item.imageUrl];
    return [];
  };

  // 분류별 개수 계산
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 전체: signboards.length };
    for (const item of signboards) {
      const cat = item.category || "현판";
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [signboards]);

  // 분류 + 검색 필터링
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return signboards.filter((item) => {
      const itemCat = item.category || "현판";
      const matchCategory = selectedCategory === "전체" || itemCat === selectedCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        (item.title || "").toLowerCase().includes(q) ||
        (item.meaning || "").toLowerCase().includes(q) ||
        (item.content || "").toLowerCase().includes(q) ||
        (item.location || "").toLowerCase().includes(q) ||
        (item.author || "").toLowerCase().includes(q)
      );
    });
  }, [signboards, selectedCategory, searchQuery]);

  // 불러오는 중 화면 (초기 목록이 비어 있을 때만 표시)
  if (isLoading && (!signboards || signboards.length === 0)) {
    return (
      <div className="glass-nature rounded-[32px] p-12 md:p-16 text-center border border-primary/10">
        <div className="text-4xl mb-4 animate-pulse">🖌️</div>
        <p className="text-sm md:text-base text-foreground/70 font-medium">
          현판 이야기를 불러오고 있습니다...
        </p>
      </div>
    );
  }

  // 아직 등록된 글이 없을 때 안내 화면
  if (!signboards || signboards.length === 0) {
    return (
      <div className="glass-nature rounded-[32px] p-12 md:p-16 text-center border border-primary/10">
        <div className="text-5xl mb-5">🖌️</div>
        <h2
          className="text-2xl md:text-3xl font-serif font-bold text-foreground mb-3"
          style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
        >
          아직 등록된 현판 이야기가 없습니다
        </h2>
        <p className="text-sm md:text-base text-foreground/70 max-w-md mx-auto leading-relaxed mb-8">
          길 위에서 만난 멋진 현판이나 주련, 서예 글씨를 사진으로 찍어
          관리자 페이지에서 첫 번째 이야기를 남겨보세요.
        </p>
        <Link
          href="/admin#signboard"
          className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-primary text-white font-bold text-sm hover:opacity-90 transition-all shadow-lg shadow-primary/20"
        >
          <span>✍️ 첫 현판 등록하러 가기</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── 분류 필터 & 검색 바 (모바일 기본 최적화) ── */}
      <div className="glass-nature rounded-[22px] sm:rounded-[28px] p-3.5 sm:p-5 border border-primary/10 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-wrap gap-1.5 sm:gap-2">
          {CATEGORIES.map((cat) => {
            const count = categoryCounts[cat] || 0;
            const isActive = selectedCategory === cat;
            // 글이 없는 분류는 칩을 내보이지 않아 모바일에서 줄바꿈만 되고 공간을 비우지 않게 합니다.
            if (cat !== "전체" && count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 min-h-[44px] inline-flex items-center rounded-full text-xs sm:text-sm font-bold whitespace-nowrap flex-shrink-0 transition-all active:scale-95 ${
                  isActive
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-primary/5 text-foreground/70 hover:bg-primary/10 hover:text-foreground"
                }`}
              >
                {cat}
                <span className={`ml-1 text-[12px] ${isActive ? "text-white/80" : "text-foreground/70"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative md:w-64">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="현판 글씨, 뜻, 장소 검색..."
            className="w-full rounded-full bg-white/90 border border-primary/15 px-4 py-2.5 pr-9 text-base sm:text-sm outline-none focus:border-primary transition-all"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/70 hover:text-foreground text-xs font-bold"
              title="검색어 지우기"
            >
              ✕
            </button>
          ) : (
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-foreground/70 text-sm pointer-events-none">
              🔍
            </span>
          )}
        </div>
      </div>

      {/* ── 검색 결과 없음 안내 ── */}
      {filteredItems.length === 0 ? (
        <div className="glass-nature rounded-[28px] p-12 text-center border border-primary/10">
          <p className="text-foreground/70 text-base font-medium mb-4">
            조건에 맞는 현판 이야기가 없습니다.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("전체");
              setSearchQuery("");
            }}
            className="px-5 py-2.5 rounded-full bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-all"
          >
            전체 목록 보기
          </button>
        </div>
      ) : (
        /* ── 현판 카드 목록 (모바일 기본 최적화) ── */
        <div className="space-y-6 sm:space-y-10">
          {filteredItems.map((item) => {
            const images = getImages(item);
            const activeIdx = Math.min(activePhotoIndexMap[item.id] || 0, Math.max(images.length - 1, 0));
            const currentImg = images[activeIdx];

            return (
              <article
                key={item.id}
                id={`sb-${item.id}`}
                className={`glass-nature rounded-[24px] sm:rounded-[32px] overflow-hidden border shadow-sm hover:shadow-xl hover:shadow-primary/5 transition-all duration-500 scroll-mt-24 ${
                  highlightedId === item.id
                    ? "border-amber-500 ring-4 ring-amber-400/30"
                    : "border-primary/10"
                }`}
              >
                {/* 1. 현판 사진 영역 (가로로 긴 글씨가 잘리지 않도록 원본 비율 유지) */}
                {currentImg && (
                  <div className="bg-[#f6f1e7] sm:bg-transparent relative group">
                    <div
                      onClick={() =>
                        setLightbox({
                          images,
                          index: activeIdx,
                          title: item.title,
                          meaning: item.meaning,
                        })
                      }
                      className="w-full min-h-[170px] sm:min-h-[240px] max-h-[56vh] sm:max-h-[440px] flex items-center justify-center p-3 sm:p-4 cursor-zoom-in overflow-hidden"
                      title="클릭하면 사진을 크게 볼 수 있습니다"
                    >
                      <img
                        src={currentImg}
                        alt={item.title}
                        className="max-h-[50vh] sm:max-h-[400px] w-auto max-w-full object-contain rounded-lg sm:rounded-xl shadow-lg transition-transform duration-500 group-hover:scale-[1.01]"
                        loading="lazy"
                        decoding="async"
                      />
                    </div>

                    {/* 크게 보기 안내 배지 */}
                    <button
                      type="button"
                      onClick={() =>
                        setLightbox({
                          images,
                          index: activeIdx,
                          title: item.title,
                          meaning: item.meaning,
                        })
                      }
                      className="absolute bottom-3 right-3 min-h-[40px] bg-black/65 hover:bg-black/85 text-white text-[12px] font-bold px-4 rounded-full backdrop-blur-sm transition-all flex items-center gap-1"
                    >
                      <span>🔍</span>
                      <span>크게 보기</span>
                    </button>

                    {/* 여러 장일 때 좌우 넘김 버튼 & 장수 표시 */}
                    {images.length > 1 && (
                      <>
                        <div className="absolute top-3 right-3 bg-black/60 text-white text-[12px] font-bold px-3 py-1 rounded-full backdrop-blur-sm">
                          {activeIdx + 1} / {images.length}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePhotoIndexMap((prev) => ({
                              ...prev,
                              [item.id]: (activeIdx - 1 + images.length) % images.length,
                            }));
                          }}
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all"
                          aria-label="이전 사진"
                        >
                          ❮
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActivePhotoIndexMap((prev) => ({
                              ...prev,
                              [item.id]: (activeIdx + 1) % images.length,
                            }));
                          }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition-all"
                          aria-label="다음 사진"
                        >
                          ❯
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* 여러 장일 때 아래 작은 미리보기(썸네일) 목록 */}
                {images.length > 1 && (
                  <div className="flex gap-2 px-5 py-3 bg-primary/[0.03] border-b border-primary/5 overflow-x-auto">
                    {images.map((url, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setActivePhotoIndexMap((prev) => ({ ...prev, [item.id]: idx }))
                        }
                        className={`w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all ${
                          idx === activeIdx
                            ? "border-primary scale-105 shadow-sm"
                            : "border-transparent opacity-55 hover:opacity-90"
                        }`}
                      >
                        <img src={url} alt={`${item.title} 사진 ${idx + 1}`} className="w-full h-full object-cover" loading="lazy" decoding="async" />
                      </button>
                    ))}
                  </div>
                )}

                {/* 2. 현판 정보 & 설명 영역 (모바일 기본 여백) */}
                <div className="p-4 sm:p-8 md:p-10 space-y-4 sm:space-y-5">
                  {/* 상단 배지 & 날짜 */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-[13px] font-bold">
                      🖌️ {item.category || "현판"}
                    </span>
                    <span className="text-[13px] font-semibold text-foreground/70">{item.date}</span>
                  </div>

                  {/* 현판 글씨 / 제목 */}
                  <div>
                    <h2
                      className="text-xl sm:text-3xl font-serif font-black text-foreground leading-snug tracking-tight text-balance"
                      style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
                    >
                      {item.title}
                    </h2>

                    {/* 한 줄 뜻풀이 */}
                    {item.meaning && (
                      <p
                        className="mt-2.5 sm:mt-3 pl-3.5 sm:pl-4 border-l-4 border-primary/40 text-sm sm:text-lg text-primary font-semibold leading-relaxed"
                        style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
                      >
                        “{item.meaning}”
                      </p>
                    )}
                  </div>

                  {/* 상세 설명 및 감상 */}
                  <div className="text-[16px] sm:text-base text-foreground/80 leading-[1.85] sm:leading-[1.95] whitespace-pre-wrap pt-2 border-t border-primary/5">
                    {item.content}
                  </div>

                  {/* 하단 부가 정보 (장소, 글쓴이) & 카카오톡 공유 버튼 */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-primary/5">
                    <div className="flex flex-wrap gap-2 text-[13px] sm:text-sm text-foreground/70 font-medium">
                      {item.location && (
                        <span className="inline-flex items-center gap-1.5 bg-primary/5 px-3 py-1.5 rounded-full">
                          <span>📍</span>
                          <span>{item.location}</span>
                        </span>
                      )}
                      {item.author && (
                        <span className="inline-flex items-center gap-1.5 bg-primary/5 px-3 py-1.5 rounded-full">
                          <span>✍️</span>
                          <span>{item.author}</span>
                        </span>
                      )}
                    </div>

                    <KakaoShareButton
                      title={`[현판과 글씨 이야기] ${item.title}`}
                      text={
                        item.meaning
                          ? `“${item.meaning}”${item.location ? ` (${item.location})` : ""}`
                          : item.content.slice(0, 80)
                      }
                      url={`/api/signboards/share/${item.id}`}
                      imageUrl={currentImg}
                      label="이 현판 공유하기"
                      compact
                      className="self-start sm:self-auto"
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ── 사진 크게 보기(확대) 팝업 ── */}
      {lightbox && (
        <div
          className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div className="w-full max-w-5xl flex items-center justify-between text-white mb-3 px-2">
            <div>
              <p className="font-serif font-bold text-base sm:text-lg">{lightbox.title}</p>
              {lightbox.meaning && (
                <p className="text-xs sm:text-sm text-white/65">{lightbox.meaning}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/25 text-white flex items-center justify-center text-xl transition-all"
              aria-label="닫기"
            >
              ✕
            </button>
          </div>

          <div
            className="relative w-full max-w-5xl flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightbox.images[lightbox.index]}
              alt={lightbox.title}
              className="max-h-[78vh] max-w-full object-contain rounded-xl shadow-2xl"
              loading="lazy"
              decoding="async"
            />

            {lightbox.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev
                        ? { ...prev, index: (prev.index - 1 + prev.images.length) % prev.images.length }
                        : null
                    )
                  }
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center text-lg"
                >
                  ❮
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightbox((prev) =>
                      prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null
                    )
                  }
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-black/85 text-white flex items-center justify-center text-lg"
                >
                  ❯
                </button>
              </>
            )}
          </div>

          {lightbox.images.length > 1 && (
            <p className="text-white/70 text-xs font-bold mt-3">
              {lightbox.index + 1} / {lightbox.images.length}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
