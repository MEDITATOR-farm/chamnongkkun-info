"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import KakaoShareButton from "@/components/KakaoShareButton";
import AdminModeBar, { AdminPrivateFilter, PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";

export default function PoemsPage() {
  const [poems, setPoems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLocal, setIsLocal] = useState(false);
  const [filter, setFilter] = useState<"all" | "private">("all");
  const { status, isAdmin, adminPassword } = useAdminSession();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // 시 목록 가져오기 (클라이언트 측에서 실시간 KV 우선, 로컬은 정적 JSON 보조)
  useEffect(() => {
    setIsLocal(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
  }, []);

  useEffect(() => {
    // 관리자 여부를 확인한 뒤 불러옵니다. (관리자만 비공개 시 포함)
    if (status === "checking") return;
    let active = true;

    const loadPoems = async () => {
      try {
        const res = await fetch("/api/content/poems?_t=" + Date.now(), {
          cache: "no-store",
          headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
        });
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data.items)) {
            // 서버 응답이 기준 — 비공개 시만 남아 빈 목록이어도 정적 JSON으로 대신하지 않습니다.
            setPoems([...data.items].sort((a: any, b: any) => b.id - a.id));
            setLoading(false);
            return;
          }
        }
      } catch {
        /* fallback */
      }
      if (!active) return;
      try {
        const res = await fetch("/data/poems.json?t=" + Date.now());
        const data = await res.json();
        // 정적 JSON 보조 경로에서도 비공개 표시가 있는 시는 빼고 보여 줍니다.
        setPoems([...data].filter((p: any) => !isPrivateItem(p)).sort((a: any, b: any) => b.id - a.id));
      } catch (err) {
        console.error("데이터 로드 실패:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPoems();
    return () => {
      active = false;
    };
  }, [status, isAdmin, adminPassword]);

  const privateCount = poems.filter((p) => isPrivateItem(p)).length;
  const effectiveFilter = isAdmin ? filter : "all";
  const visiblePoems =
    effectiveFilter === "private" ? poems.filter((p) => isPrivateItem(p)) : poems;

  // 현재 선택된 시 객체
  const selectedPoem = selectedIndex !== null ? visiblePoems[selectedIndex] : null;

  // 카톡 공유용 주소 — /api/poems/share/:id 가 그 시의 그림·작가·날짜로 미리보기 카드를 만들어 줍니다.
  // 그림 시는 제목 없이 '박노해 시인'만 있어 카드 제목이 모두 같아지므로, 날짜를 붙여 구분합니다.
  const shortDate = (date?: string) => {
    const raw = String(date || "").trim();
    const m = raw.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!m) return raw;
    return `${Number(m[2])}월 ${Number(m[3])}일`;
  };

  const shareProps = (poem: any) => ({
    title: poem.title
      ? `[오늘의 시] ${poem.title}`
      : `[오늘의 시] ${poem.author || "거제의 시인"} · ${shortDate(poem.date) || "오늘"}`,
    text: poem.content
      ? String(poem.content).replace(/\s+/g, " ").slice(0, 90)
      : `${poem.author || "참농꾼"} · ${poem.date || "오늘"} · 참농꾼이 전하는 시 한 편`,
    url: `/api/poems/share/${poem.id}`,
    imageUrl: poem.imageUrl && !/\.webp(\?|$)/i.test(poem.imageUrl) ? poem.imageUrl : "/og/og-poem.png",
  });

  // 공유 링크(/poems#poem-:id)로 들어오면 그 시를 바로 펼칩니다.
  useEffect(() => {
    if (!visiblePoems.length) return;
    const match = window.location.hash.match(/^#poem-(.+)$/);
    if (!match) return;
    const targetId = decodeURIComponent(match[1]);
    const idx = visiblePoems.findIndex((p) => String(p.id) === targetId);
    if (idx >= 0) setSelectedIndex(idx);
  }, [poems, effectiveFilter, isAdmin]);

  // 이전 시로 이동
  const goPrev = useCallback(() => {
    if (selectedIndex === null) return;
    setSelectedIndex(prev => (prev! > 0 ? prev! - 1 : visiblePoems.length - 1));
  }, [selectedIndex, visiblePoems.length]);

  // 다음 시로 이동
  const goNext = useCallback(() => {
    if (selectedIndex === null) return;
    setSelectedIndex(prev => (prev! < visiblePoems.length - 1 ? prev! + 1 : 0));
  }, [selectedIndex, visiblePoems.length]);

  // 키보드 방향키로도 이동 가능하게
  useEffect(() => {
    if (selectedIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
      if (e.key === "Escape") setSelectedIndex(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedIndex, goPrev, goNext]);

  return (
    <>
    <SiteHeader />
    <main style={containerStyle}>
      <header style={headerStyle}>
        <Link href="/" style={backLinkStyle}>← 홈으로 돌아가기</Link>
        <p className="flex items-center justify-center gap-2.5 mb-2.5">
          <span className="h-px w-5 shrink-0 bg-primary/25" aria-hidden="true" />
          <span className="t-kicker text-secondary-ink">Poems</span>
          <span className="h-px w-5 shrink-0 bg-primary/25" aria-hidden="true" />
        </p>
        <h1 className="t-h1" style={{ color: "#3d3228" }}>지난 시 모음</h1>
        <p className="t-body" style={{ color: "#5a5a5a", marginTop: 12 }}>지금까지 참농꾼이 모아 둔 소중한 시들입니다.</p>

        {/* 관리자 인증 상태 (비로그인 방문자에게는 작은 로그인 링크만 보입니다) */}
        <AdminModeBar status={status} className="mt-4" />

        {isAdmin && (
          <div className="mt-3">
            <AdminPrivateFilter
              value={effectiveFilter}
              onChange={(next) => { setFilter(next); setSelectedIndex(null); }}
              allCount={poems.length}
              privateCount={privateCount}
            />
          </div>
        )}

        {/* 관리자 시 등록 페이지 바로가기 */}
        {isLocal && (
          <div style={{ marginTop: 24 }}>
            <Link href="/admin#poem" style={{
              display: "inline-block",
              padding: "10px 24px",
              background: "#f97316", /* 주황색 포인트 */
              color: "white",
              borderRadius: "30px",
              textDecoration: "none",
              fontWeight: "bold",
              fontSize: "var(--fs-caption)",
              boxShadow: "0 4px 12px rgba(249, 115, 22, 0.25)",
            }}>
              ✨ 새로운 시 올리기
            </Link>
          </div>
        )}
      </header>

      {loading ? (
        <p style={{ textAlign: "center", padding: "50px" }}>시를 불러오는 중입니다... ☕</p>
      ) : (
        <div style={gridStyle}>
          {visiblePoems.map((poem, index) => {
            // 배경색이 없거나 흰색인 경우 기본 크림색 배경 적용
            const bg = poem.bgColor && poem.bgColor !== "#ffffff" && poem.bgColor !== "#FFFFFF"
              ? poem.bgColor
              : "#fdf6ee";
            const textCol = poem.textColor || "#3d3228";
            const poemIsPrivate = isPrivateItem(poem);

            // 사진 시는 높이를 자동으로, 글 시는 고정 높이 사용
            const isImagePoem = !!(poem.type === "image" || poem.imageUrl);

            return (
              <div key={poem.id} style={{
                ...cardStyle,
                height: isImagePoem ? "auto" : "380px",  // 사진 시는 높이 자동
                background: bg,
                color: textCol,
                position: "relative",
                border: `1px solid ${bg === "#fdf6ee" ? "#e8d5b7" : "transparent"}`,
              }} onClick={() => setSelectedIndex(index)}>
                {poemIsPrivate && (
                  <div style={{ position: "absolute", top: 14, right: 14 }}>
                    <PrivateBadge />
                  </div>
                )}
                <div style={{ fontSize: 12, letterSpacing: 2, marginBottom: 8, opacity: 0.7 }}>
                  {poem.mood || "오늘의 시집"}
                </div>
                <h2 style={{ fontSize: 18, lineHeight: 1.35, marginBottom: 4, fontWeight: "bold" }}>{poem.title}</h2>
                {poem.author && <p style={{ fontSize: 13, lineHeight: 1.45, marginBottom: 14, opacity: 0.75 }}>— {poem.author}</p>}

                {(poem.type === "image" || poem.imageUrl) ? (
                  <div style={{ width: "100%", marginBottom: 16 }}>
                    <img
                      src={poem.imageUrl}
                      alt={poem.title}
                      style={{ width: "100%", height: "auto", objectFit: "contain", borderRadius: "12px", display: "block" }}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                ) : (
                  <p style={{
                    fontSize: 15,
                    lineHeight: 1.65,
                    whiteSpace: "pre-wrap",
                    display: "-webkit-box",
                    WebkitLineClamp: 5,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    marginBottom: 16,
                    flex: 1,
                  }}>
                    {poem.content}
                  </p>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
                  <div style={{ fontSize: 12, opacity: 0.5 }}>{poem.date}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    {!poemIsPrivate && (
                      <KakaoShareButton
                        {...shareProps(poem)}
                        label={`${poem.title || poem.author || "이 시"} 공유하기`}
                        compact
                      />
                    )}
                    <div style={{ fontSize: 13, fontWeight: "bold", opacity: 0.75, display: "inline-flex", alignItems: "center", minHeight: 32 }}>크게 보기 🔍</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && visiblePoems.length === 0 && (
        <p style={{ textAlign: "center", color: "#888", padding: "100px 0" }}>
          {effectiveFilter === "private" ? "🔒 비공개로 설정된 시가 아직 없습니다." : "아직 등록된 시가 없네요. 📖"}
        </p>
      )}

      {/*
        팝업(모달) 창: 시를 클릭했을 때 나타납니다.
        이전 / 다음 버튼으로 시를 넘길 수 있습니다.
      */}
      {selectedPoem && (
        <div
          style={{
            position: "fixed", inset: 0, zIndex: 120, /* 하단 탭바(z-100)·더보기 시트(z-110)보다 위에 두어 팝업이 가려지지 않게 */
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "rgba(0,0,0,0.6)",
            backdropFilter: "blur(4px)",
            padding: "16px",
          }}
          onClick={() => setSelectedIndex(null)}
        >
          {/* 이전 버튼 — 모바일에서는 화면 폭을 차지하지 않도록 숨기고 하단 버튼만 쓴다 */}
          <button
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            className="hidden sm:flex"
            style={navBtnStyle}
            title="이전 시"
            aria-label="이전 시"
          >
            ‹
          </button>

          {/* 시 본문 카드 - 항상 같은 크기 */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "580px",
              height: "80vh",
              maxHeight: "680px",
              background: "#fdfbf7",
              borderRadius: "24px",
              boxShadow: "0 32px 80px rgba(0,0,0,0.25)",
              border: "1px solid rgba(249,115,22,0.15)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            {/* 닫기 버튼 */}
            <button
              style={{
                position: "absolute", top: 16, right: 16,
                background: "white",
                border: "none",
                borderRadius: "50%",
                width: 40, height: 40,
                fontSize: 20, cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                color: "#888",
                zIndex: 10,
                transition: "color 0.2s"
              }}
              onMouseOver={e => (e.currentTarget.style.color = "#f97316")}
              onMouseOut={e => (e.currentTarget.style.color = "#888")}
              onClick={() => setSelectedIndex(null)}
            >
              ×
            </button>

            {/* 시 번호 표시 */}
            <div style={{
              textAlign: "center",
              padding: "20px 20px 0",
              fontSize: 12,
              color: "#f97316",
              fontWeight: "bold",
              letterSpacing: 2,
              opacity: 0.8,
            }}>
              {selectedIndex! + 1} / {visiblePoems.length}
            </div>

            {/* 스크롤 가능한 본문 영역 — 모바일은 좌우 여백을 줄여 그림이 화면 폭에 맞게 크게 보이도록 */}
            <div className="px-4 sm:px-10" style={{ flex: 1, overflowY: "auto", paddingTop: 16, paddingBottom: 24 }}>
              {/* 제목 */}
              <h2 className="text-[1.3rem] sm:text-[1.6rem]" style={{
                fontFamily: "var(--font-serif-stack)",
                fontWeight: "bold",
                color: "#3d3228",
                textAlign: "center",
                marginBottom: "24px",
                paddingBottom: "20px",
                borderBottom: "2px solid #fde8d0",
                position: "relative",
              }}>
                {selectedPoem.title}
                <span style={{
                  position: "absolute", bottom: -2,
                  left: "50%", transform: "translateX(-50%)",
                  width: 48, height: 2,
                  background: "#f97316", display: "block"
                }} />
              </h2>

              {/* 이미지 시 */}
              {(selectedPoem.type === "image" || selectedPoem.imageUrl) ? (
                <div style={{ textAlign: "center" }}>
                  <img
                    src={selectedPoem.imageUrl}
                    alt={selectedPoem.title}
                    style={{ maxWidth: "100%", height: "auto", borderRadius: "12px", boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }}
                    loading="lazy"
                    decoding="async"
                  />
                </div>
              ) : (
                /* 텍스트 시 */
                <div style={{ padding: "0 8px" }}>
                  {(selectedPoem.content || "").split("\n").map((line: string, idx: number) => (
                    <p key={idx} style={{
                      fontFamily: "var(--font-serif-stack)",
                      color: "#4a3f35",
                      lineHeight: 2,
                      fontSize: "1rem",
                      textAlign: "center",
                      minHeight: "1.5rem",
                      margin: 0,
                    }}>
                      {line || "\u00A0"}
                    </p>
                  ))}
                </div>
              )}

              {/* 작가 & 날짜 */}
              <div style={{ marginTop: 32, textAlign: "right" }}>
                <p style={{ fontFamily: "var(--font-serif-stack)", fontWeight: "bold", color: "#5a4a3a", fontSize: "1rem" }}>
                  — {selectedPoem.author || "거제의 시인"}
                </p>
                {selectedPoem.date && (
                  <p style={{ color: "#aaa", fontSize: "0.8rem", marginTop: 6 }}>{selectedPoem.date}</p>
                )}
              </div>
            </div>

            {/* 하단 이전/다음 버튼 바 — 모바일에서는 두 버튼이 나란히 폭을 나눠 쓰고, 키보드 안내는 숨긴다 */}
            <div
              className="flex items-center justify-between gap-2 px-3 py-3 sm:px-6"
              style={{
                borderTop: "1px solid #f5e8d8",
                background: "#fdf6ee",
              }}
            >
              <button onClick={goPrev} className="flex-1 sm:flex-none" style={bottomNavBtn}>
                ← 이전 시
              </button>
              {!isPrivateItem(selectedPoem) && (
                <KakaoShareButton
                  {...shareProps(selectedPoem)}
                  label="이 시 공유하기"
                  compact
                />
              )}
              <span className="hidden sm:inline whitespace-nowrap" style={{ fontSize: 12, color: "#ccc", flexShrink: 0 }}>
                ← → 방향키로도 이동
              </span>
              <button onClick={goNext} className="flex-1 sm:flex-none" style={bottomNavBtn}>
                다음 시 →
              </button>
            </div>
          </div>

          {/* 다음 버튼 — 모바일에서는 숨김 */}
          <button
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            className="hidden sm:flex"
            style={navBtnStyle}
            title="다음 시"
            aria-label="다음 시"
          >
            ›
          </button>
        </div>
      )}
    </main>
    </>
  );
}

const containerStyle: any = { maxWidth: 1000, margin: "0 auto", padding: "76px 18px 48px", fontFamily: "var(--font-sans-stack)" };
const headerStyle: any = { textAlign: "center", marginBottom: 40 };
const backLinkStyle: any = { color: "#4b4b4b", textDecoration: "none", fontSize: 13, fontWeight: 700, display: "inline-flex", alignItems: "center", minHeight: 44, marginBottom: 8 };
const subtitleStyle: any = { color: "#5a5a5a", fontSize: 16 };
const gridStyle: any = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
  gap: 24,
  alignItems: "start",
};
const cardStyle: any = {
  borderRadius: 24,
  padding: "28px 24px",
  boxShadow: "0 8px 32px rgba(0,0,0,0.06)",
  height: "380px",       /* ← 모든 카드 고정 높이 */
  display: "flex",
  flexDirection: "column",
  fontFamily: "var(--font-serif-stack)",
  transition: "transform 0.2s, box-shadow 0.2s",
  cursor: "pointer",
  overflow: "hidden",
};
const navBtnStyle: any = {
  background: "rgba(255,255,255,0.15)",
  border: "none",
  color: "white",
  fontSize: 48,
  width: 56, height: 56,
  borderRadius: "50%",
  cursor: "pointer",
  /* display 는 className(hidden sm:flex)으로 제어한다 */
  alignItems: "center", justifyContent: "center",
  flexShrink: 0,
  margin: "0 8px",
  transition: "background 0.2s",
  lineHeight: 1,
};
const bottomNavBtn: any = {
  background: "none",
  border: "1px solid #e8d5b7",
  borderRadius: 30,
  padding: "10px 14px",
  cursor: "pointer",
  fontSize: 13,
  color: "#8a6a4a",
  fontFamily: "var(--font-sans-stack)",
  transition: "background 0.2s, color 0.2s",
  whiteSpace: "nowrap",   /* 좁은 화면에서 '이\n전\n시'처럼 세로로 갈라지지 않게 */
  minHeight: 40,
};
