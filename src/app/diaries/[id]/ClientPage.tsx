"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import KakaoShareButton from "@/components/KakaoShareButton";
import { webImageUrl } from "@/lib/webImage";

export default function ClientPage({
  id: idProp,
  sharePath,
}: {
  // 정적 상세(/diaries/[id])에서는 주소의 id를, 공용 상세(/diaries/view?id=...)에서는 넘겨받은 id를 씁니다.
  id?: string;
  sharePath?: string;
} = {}) {
  const params = useParams();
  const id = idProp ?? (params as { id?: string } | null)?.id;
  const [diary, setDiary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentImgIdx, setCurrentImgIdx] = useState(0);

  useEffect(() => {
    if (!id) return;

    const loadDiary = async () => {
      try {
        const res = await fetch("/api/content/diaries?_t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            const found = data.items.find((d: any) => d.id.toString() === id.toString());
            if (found) {
              setDiary(found);
              setLoading(false);
              return;
            }
          }
        }
      } catch {
        /* fallback */
      }
      try {
        const res = await fetch("/data/diaries.json?t=" + Date.now());
        const data = await res.json();
        const found = data.find((d: any) => d.id.toString() === id.toString());
        setDiary(found);
      } catch (err) {
        console.error("해당 글 로드 실패:", err);
      } finally {
        setLoading(false);
      }
    };
    loadDiary();
  }, [id]);

  if (loading) {
    return (
      <main style={containerStyle}>
        <p style={{ textAlign: "center", padding: "100px", color: "#888" }}>
          글을 불러오는 중입니다... 🌱
        </p>
      </main>
    );
  }

  if (!diary) {
    return (
      <main style={containerStyle}>
        <p style={{ textAlign: "center", padding: "100px", color: "#888" }}>
          해당 일기를 찾을 수 없습니다. 😢
        </p>
        <div style={{ textAlign: "center" }}>
          <Link href="/diaries" style={backLinkStyle}>
            ← 전체 목록으로 돌아가기
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-3.5 sm:px-6 py-6 sm:py-14 pb-28">
      <header className="mb-4 sm:mb-7 flex items-center justify-between gap-2">
        <Link href="/diaries" style={backLinkStyle}>← 목록으로 돌아가기</Link>
        <Link href="/" style={backLinkStyle}>🏡 홈</Link>
      </header>

      <div className="bg-white p-5 sm:p-10 rounded-[22px] sm:rounded-[28px] shadow-[0_10px_40px_rgba(0,0,0,0.05)] border border-[#f0eee0] font-serif">
        <div className="text-xs sm:text-[13px] text-[#8b4513]/60 mb-2 sm:mb-3 tracking-wider font-sans font-bold">{diary.date}</div>
        <h1 className="text-xl sm:text-3xl font-black text-[#2d241e] mb-5 sm:mb-7 leading-snug">{diary.title}</h1>

        {/* 이미지가 있을 경우 (슬라이드 구현) */}
        {((diary.images && diary.images.length > 0) || diary.image) && (
          <div style={mediaContainer}>
            <div style={{ position: "relative", width: "100%", aspectRatio: "4/3", background: "#000", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {/* 이미지 목록 */}
              <div style={{ display: "flex", transform: `translateX(-${currentImgIdx * 100}%)`, transition: "transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)", width: "100%", height: "100%" }}>
                {(diary.images && diary.images.length > 0 
                  ? diary.images 
                  : (diary.image ? [diary.image] : [])
                ).filter(Boolean).map((img: string, idx: number) => (
                  <div key={idx} style={{ flex: "0 0 100%", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img src={webImageUrl(img)} alt={`${diary.title} - ${idx + 1}`} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} loading={idx === 0 ? "eager" : "lazy"} decoding="async" />
                  </div>
                ))}
              </div>

              {/* 좌우 버튼 (2장 이상일 때만) */}
              {(diary.images && diary.images.length > 1) && (
                <>
                  <button 
                    onClick={() => setCurrentImgIdx(prev => (prev > 0 ? prev - 1 : diary.images.length - 1))}
                    style={navButtonStyle("left")}
                  >
                    ‹
                  </button>
                  <button 
                    onClick={() => setCurrentImgIdx(prev => (prev < diary.images.length - 1 ? prev + 1 : 0))}
                    style={navButtonStyle("right")}
                  >
                    ›
                  </button>
                  
                  {/* 페이지 번호 표시 */}
                  <div style={{ position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)", background: "rgba(0,0,0,0.4)", color: "#fff", padding: "4px 12px", borderRadius: "20px", fontSize: "12px", fontWeight: "bold", backdropFilter: "blur(4px)" }}>
                    {currentImgIdx + 1} / {diary.images.length}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* 영상이 있을 경우 */}
        {diary.video && (
          <div style={mediaContainer}>
            <video src={diary.video} controls style={mediaImage} />
          </div>
        )}

        <p className="text-[15px] sm:text-[17px] leading-[1.9] sm:leading-[2] text-[#4d4238] whitespace-pre-wrap">{diary.content}</p>

        <div className="mt-7 pt-5 border-t border-[#f0eee0] flex justify-end">
          <KakaoShareButton
            title={`[참농꾼 일기] ${diary.title}`}
            text={diary.content ? diary.content.slice(0, 80) : "거제도 참농꾼의 농부일기입니다."}
            url={sharePath || `/diaries/${diary.id}`}
            imageUrl={webImageUrl((diary.images && diary.images[0]) || diary.image)}
            label="이 일기 카톡으로 공유하기"
            className="w-full sm:w-auto py-2.5 sm:py-1.5"
          />
        </div>
      </div>
    </main>
  );
}

// 스타일 정의
const containerStyle: any = { maxWidth: 800, margin: "0 auto", padding: "60px 24px", fontFamily: "'Pretendard', sans-serif" };
const headerStyle: any = { marginBottom: 30 };
const backLinkStyle: any = { 
  display: "inline-block", padding: "10px 18px", background: "#f5f5f5", color: "#555", 
  borderRadius: "20px", textDecoration: "none", fontSize: "14px", fontWeight: "bold",
  transition: "0.2s"
};
const diaryCard: any = { 
  background: "#fff", padding: "40px", borderRadius: 20,
  boxShadow: "0 10px 40px rgba(0,0,0,0.05)", border: "1px solid #f0eee0",
  fontFamily: "'Noto Serif KR', serif"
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
