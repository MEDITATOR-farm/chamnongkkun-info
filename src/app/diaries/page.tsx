"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { webImageUrl } from "@/lib/webImage";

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

  useEffect(() => {
    const loadDiaries = async () => {
      try {
        const res = await fetch("/api/content/diaries?_t=" + Date.now(), { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.items)) {
            setDiaries(sortDiaries(data.items));
            setLoading(false);
            return;
          }
        }
      } catch {
        /* fallback */
      }
      try {
        const res = await fetch("/data/diaries.json?t=" + Date.now());
        const data = await res.json();
        setDiaries(Array.isArray(data) ? sortDiaries(data) : []);
      } catch (err) {
        console.error("일기 로드 실패:", err);
      } finally {
        setLoading(false);
      }
    };
    loadDiaries();
  }, []);

  return (
    <main style={containerStyle}>
      <header style={headerStyle}>
        <Link href="/" style={backLinkStyle}>← 홈으로</Link>
        <h1 style={titleStyle}>🧑‍🌾 참농꾼의 농부 일기</h1>
        <p style={subtitleStyle}>흙과 땀으로 적어 내려간 농부님의 소중한 기록입니다.</p>
        <Link href="/admin#diary" style={writeButtonStyle}>✍️ 새 일기 쓰기</Link>
      </header>

      {loading ? (
        <p style={{ textAlign: "center", padding: "100px", color: "#888" }}>일기를 불러오는 중입니다... 🌱</p>
      ) : (
        <div style={gridStyle}>
          {diaries.map((diary) => (
            <div key={diary.id} style={diaryCard}>
              <div style={dateStyle}>{diary.date}</div>
              <h3 style={diaryTitle}>{diary.title}</h3>

              {/* 이미지 출력 */}
              {(diary.image || (diary.images && diary.images[0])) && (
                <div style={mediaContainer}>
                  <img src={webImageUrl(diary.image || diary.images[0])} alt={diary.title} style={mediaImage} />
                </div>
              )}

              {/* 영상 출력 */}
              {diary.video && (
                <div style={mediaContainer}>
                  <video src={diary.video} controls style={mediaImage} />
                </div>
              )}

              <p style={diaryContent}>{diary.content}</p>
            </div>
          ))}

          {diaries.length === 0 && (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "100px 0" }}>
              <p style={{ fontSize: 20, color: "#aaa", marginBottom: 20 }}>아직 기록된 일기가 없습니다. 🌾</p>
              <Link href="/admin#diary" style={{ color: "#4a7c59", fontWeight: "bold" }}>첫 일기 쓰러 가기</Link>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

const containerStyle: any = { maxWidth: 900, margin: "0 auto", padding: "80px 24px", fontFamily: "'Pretendard', sans-serif" };
const headerStyle: any = { textAlign: "center", marginBottom: 80 };
const backLinkStyle: any = { color: "#888", textDecoration: "none", fontSize: 14, display: "inline-block", marginBottom: 20 };
const titleStyle: any = { fontSize: 40, fontWeight: "900", color: "#2d241e", marginBottom: 15 };
const subtitleStyle: any = { color: "#888", fontSize: 18, marginBottom: 30 };
const writeButtonStyle: any = { 
  display: "inline-block", padding: "12px 24px", borderRadius: 30, background: "#4a7c59", 
  color: "#fff", textDecoration: "none", fontSize: 16, fontWeight: "bold", boxShadow: "0 4px 15px rgba(74, 124, 89, 0.2)"
};

const gridStyle: any = { display: "flex", flexDirection: "column", gap: 40 };

const diaryCard: any = { 
  background: "#fff", padding: "40px", borderRadius: 16,
  boxShadow: "0 10px 30px rgba(0,0,0,0.03)", border: "1px solid #f0eee0",
  position: "relative", transition: "0.3s",
  fontFamily: "'Noto Serif KR', serif"
};

const dateStyle: any = { fontSize: 14, color: "#8b4513", opacity: 0.6, marginBottom: 12 };
const diaryTitle: any = { fontSize: 24, fontWeight: "bold", color: "#3d3228", marginBottom: 20 };
const diaryContent: any = { fontSize: 17, lineHeight: 1.9, color: "#5d5248", whiteSpace: "pre-wrap" };
const mediaContainer: any = { marginBottom: 24, borderRadius: 12, overflow: "hidden", border: "1px solid #f0eee0" };
const mediaImage: any = { width: "100%", maxHeight: 500, objectFit: "contain", display: "block" };
