"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import KakaoShareButton from "@/components/KakaoShareButton";
import { PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";
import { webImageUrl } from "@/lib/webImage";
import { ogImageUrl } from "@/lib/ogImage";
import { videoPosterUrl, videoSrc } from "@/lib/videoMedia";

export default function ClientPage({
  id: idProp,
}: {
  // 정적 상세(/diaries/[id])에서는 주소의 id를, 공용 상세(/diaries/view?id=...)에서는 넘겨받은 id를 씁니다.
  id?: string;
} = {}) {
  const params = useParams();
  const id = idProp ?? (params as { id?: string } | null)?.id;
  const [diary, setDiary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentImgIdx, setCurrentImgIdx] = useState(0);
  const { status, isAdmin, adminPassword } = useAdminSession();

  useEffect(() => {
    if (!id) return;
    if (status === "checking") return;
    let active = true;

    const loadDiary = async () => {
      try {
        const res = await fetch("/api/content/diaries?_t=" + Date.now(), {
          cache: "no-store",
          headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            // 서버 응답이 기준입니다. 비공개 일기는 일반 요청 응답에 아예 없으므로
            // 여기서 못 찾으면 정적 JSON으로 대신 보여 주지 않고 "찾을 수 없음"으로 끝냅니다.
            const found = data.items.find((d: any) => String(d.id) === String(id));
            if (active) {
              setDiary(found || null);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        /* API 실패 시에만 정적 JSON 보조 */
      }
      if (!active) return;
      try {
        const res = await fetch("/data/diaries.json?t=" + Date.now());
        const data = await res.json();
        const list = Array.isArray(data) ? data.filter((d: any) => !isPrivateItem(d)) : [];
        const found = list.find((d: any) => String(d.id) === String(id));
        if (active) setDiary(found || null);
      } catch (err) {
        console.error("해당 글 로드 실패:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadDiary();
    return () => {
      active = false;
    };
  }, [id, status, isAdmin, adminPassword]);

  if (loading) {
    return (
      <>
        <SiteHeader />
        <main className="max-w-3xl mx-auto px-4 pt-24 pb-24">
          <p className="text-center py-24 text-foreground/70">글을 불러오는 중입니다... 🌱</p>
        </main>
      </>
    );
  }

  if (!diary) {
    return (
      <>
        <SiteHeader />
        <main className="max-w-3xl mx-auto px-4 pt-24 pb-24">
          <p className="text-center pt-20 pb-8 text-foreground/70">해당 일기를 찾을 수 없습니다. 😢</p>
          <div className="text-center">
            <Link href="/diaries" style={backLinkStyle}>
              ← 전체 목록으로 돌아가기
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
    <SiteHeader />
    <main className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-20 sm:pt-28 pb-20">
      <header className="mb-4 sm:mb-6 flex items-center justify-between gap-2">
        <Link href="/diaries" style={backLinkStyle}>← 목록으로</Link>
      </header>

      <div className="bg-white p-5 sm:p-10 rounded-[22px] sm:rounded-3xl shadow-[0_10px_40px_rgba(0,0,0,0.05)] border border-[#f0eee0] font-serif">
        <div className="t-meta text-[#8b4513] mb-2 sm:mb-3 tracking-wider font-sans font-bold flex items-center gap-2 flex-wrap">
          <span>{diary.date}</span>
          {isPrivateItem(diary) && <PrivateBadge />}
        </div>
        <h1 className="t-h1 text-[#2d241e] mb-4 sm:mb-6">{diary.title}</h1>

        {/* 이미지가 있을 경우 (슬라이드 구현) */}
        {((diary.images && diary.images.length > 0) || diary.image) && (() => {
          const photos: string[] = (diary.images && diary.images.length > 0
            ? diary.images
            : (diary.image ? [diary.image] : [])
          ).filter(Boolean);
          const current = photos[currentImgIdx] || photos[0];
          return (
          <div className="mb-6 rounded-2xl overflow-hidden border border-[#e8e0cf] bg-[#f6f1e7]">
            <div className="relative flex items-center justify-center min-h-[140px] p-1.5 sm:p-2">
              {/* 사진은 원본 비율 그대로: 세로 사진은 세로로 길게, 가로 사진은 가로로 넓게 보입니다. */}
              <img
                src={webImageUrl(current)}
                alt={`${diary.title} - ${currentImgIdx + 1}`}
                className="block w-auto max-w-full h-auto max-h-[70vh] object-contain rounded-xl"
                loading="eager"
                decoding="async"
              />

              {/* 좌우 버튼 (2장 이상일 때만) — 사진 위에 겹쳐 두어 검은 여백 위에 뜨지 않습니다. */}
              {photos.length > 1 && (
                <>
                  <button
                    onClick={() => setCurrentImgIdx(prev => (prev > 0 ? prev - 1 : photos.length - 1))}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/85 text-foreground shadow-md backdrop-blur-sm flex items-center justify-center text-2xl leading-none active:scale-95"
                    aria-label="이전 사진"
                  >
                    ‹
                  </button>
                  <button
                    onClick={() => setCurrentImgIdx(prev => (prev < photos.length - 1 ? prev + 1 : 0))}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/85 text-foreground shadow-md backdrop-blur-sm flex items-center justify-center text-2xl leading-none active:scale-95"
                    aria-label="다음 사진"
                  >
                    ›
                  </button>

                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-foreground/55 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
                    {currentImgIdx + 1} / {photos.length}
                  </div>
                </>
              )}
            </div>
          </div>
          );
        })()}

        {/* 영상이 있을 경우 */}
        {diary.video && (
          <div style={mediaContainer}>
            <video
              src={videoSrc(diary.video)}
              poster={videoPosterUrl(diary.video, diary.poster)}
              controls
              playsInline
              preload="metadata"
              style={mediaImage}
            />
          </div>
        )}

        <p className="t-body text-[#3f362d] whitespace-pre-wrap">{diary.content}</p>

        <div className="mt-7 pt-5 border-t border-[#f0eee0] flex justify-end">
          {!isPrivateItem(diary) && (
            <KakaoShareButton
              title={`[참농꾼 일기] ${diary.title}`}
              text={diary.content ? diary.content.slice(0, 80) : "거제도 참농꾼의 농부일기입니다."}
              /* 공유 주소는 일기별 OG 셸입니다. 카톡 카드에 제목·사진이 뜨고, 누르면 이 일기로 이동합니다. */
              url={`/api/diaries/share/${diary.id}`}
              imageUrl={ogImageUrl((diary.images && diary.images[0]) || diary.image)}
              label="이 일기 공유하기"
              className="w-auto"
            />
          )}
        </div>
      </div>
    </main>
    </>
  );
}

// 스타일 정의
const containerStyle: any = { maxWidth: 800, margin: "0 auto", padding: "60px 24px", fontFamily: "var(--font-sans-stack)" };
const headerStyle: any = { marginBottom: 30 };
const backLinkStyle: any = { 
  display: "inline-block", padding: "10px 18px", background: "#f5f5f5", color: "#555", 
  borderRadius: "20px", textDecoration: "none", fontSize: "var(--fs-caption)", fontWeight: "bold",
  transition: "0.2s"
};
const diaryCard: any = { 
  background: "#fff", padding: "40px", borderRadius: 20,
  boxShadow: "0 10px 40px rgba(0,0,0,0.05)", border: "1px solid #f0eee0",
  fontFamily: "var(--font-serif-stack)"
};
const dateStyle: any = { fontSize: 13, color: "#8b4513", opacity: 0.6, marginBottom: 15, letterSpacing: 1 };
const diaryTitle: any = { fontSize: 26, fontWeight: "900", color: "#2d241e", marginBottom: 30 };
const diaryContent: any = { fontSize: 17, lineHeight: 2.0, color: "#4d4238", whiteSpace: "pre-wrap" };
const mediaContainer: any = { marginBottom: 30, borderRadius: 16, overflow: "hidden", border: "1px solid #f4f4f4", background: "#000" };
const mediaImage: any = { width: "100%", maxHeight: 600, objectFit: "contain", display: "block" };

const navButtonStyle = (side: "left" | "right"): any => ({
  position: "absolute",
  top: "50%",
  [side]: "12px",
  transform: "translateY(-50%)",
  width: "40px",
  height: "40px",
  borderRadius: "50%",
  background: "rgba(255, 255, 255, 0.2)",
  backdropFilter: "blur(8px)",
  color: "#fff",
  border: "1px solid rgba(255, 255, 255, 0.3)",
  fontSize: "24px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  transition: "0.2s",
  zIndex: 10,
});
