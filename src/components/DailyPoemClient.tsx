"use client";

import { useState, useEffect } from "react";
import KakaoShareButton from "@/components/KakaoShareButton";
import { PrivateBadge } from "@/components/AdminModeBar";
import { useAdminSession } from "@/hooks/useAdminSession";
import { contentFetchHeaders, isPrivateItem } from "@/lib/adminSession";

export default function DailyPoemClient({ poems: initialPoems }: { poems: any[] }) {
  // 정적 JSON에 비공개 표시가 있는 시는 일반 화면에 내보내지 않습니다.
  const [poems, setPoems] = useState<any[]>((initialPoems || []).filter((p) => !isPrivateItem(p)));
  const [currentIndex, setCurrentIndex] = useState(0);
  const { status, isAdmin, adminPassword } = useAdminSession();

  useEffect(() => {
    if (status === "checking") return;
    let active = true;
    fetch(`/api/content/poems?_t=${Date.now()}`, {
      cache: "no-store",
      headers: contentFetchHeaders(isAdmin ? adminPassword : ""),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.items)) {
          setPoems(data.items);
          setCurrentIndex(0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status, isAdmin, adminPassword]);

  if (!poems || poems.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-foreground/70 font-serif text-lg">소중한 시가 준비 중입니다.</p>
      </div>
    );
  }

  const poem = poems[currentIndex];
  const opacity = poem.opacity ?? 35;
  const hasBg = !!(poem.imageUrl && !poem.imageUrl.startsWith("data:"));
  const poemIsPrivate = isPrivateItem(poem);

  return (
    <div className="flex flex-col gap-0">
      {poemIsPrivate && (
        <div className="flex justify-end mb-2 px-1">
          <PrivateBadge />
        </div>
      )}

      {/* ── 시 카드 ──
          · 그림 시(완성 이미지)는 그림을 잘라내지 않고 원본 비율 그대로 보여 줍니다.
            그림 안에 날짜·출처가 이미 들어 있어 사이트 배지를 덧그리지 않습니다(겹침 방지).
          · 글 시는 지금처럼 어두운 배경 위에 본문과 날짜·출처 배지를 얹습니다. */}
      {hasBg ? (
        <div
          className="relative w-full"
          style={{ borderRadius: "20px", overflow: "hidden" /* 모서리 둥글리기 */ }}
        >
          <img
            src={poem.imageUrl}
            alt={`${poem.date ? poem.date + " " : ""}${poem.author || "거제의 시인"}의 시 그림`}
            className="block w-full h-auto"
            loading="lazy"
            decoding="async"
          />
          {opacity > 0 && (
            <div
              className="absolute inset-0"
              style={{ backgroundColor: `rgba(0,0,0,${opacity / 100})` }}
            />
          )}
          {/* 그림 안에 인쇄된 날짜·출처(흰 글씨)가 밝은 잎사귀 위에 묻히지 않도록
              위쪽에만 부드러운 어두운 스크림을 덧입혀 대비를 확보합니다. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32"
            style={{
              backgroundImage:
                "linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.50) 35%, rgba(0,0,0,0.18) 72%, transparent 100%)",
            }}
          />
        </div>
      ) : (
        <div
          className="relative w-full"
          style={{
            borderRadius: "20px",
            overflow: "hidden",
            background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)",
          }}
        >
          {/* 날짜 + 출처 (글 시에서만 배지로 표시) */}
          <div className="absolute top-3.5 left-3.5 bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-full text-xs text-white font-semibold tracking-wider z-10">
            {poem.date}
          </div>
          <div className="absolute top-3.5 right-3.5 bg-black/55 backdrop-blur-sm px-2.5 py-1 rounded-full text-xs text-white font-semibold tracking-wider z-10 max-w-[58%] truncate">
            출처 : {poem.author || "거제의 시인"}
          </div>

          {/* 시 본문 — 모바일 화면 폭에 맞춰 시 글자 크기도 자동 조절(clamp)해 줄바꿈이 깔끔하게! */}
          <div className="relative z-10 flex flex-col items-center justify-center px-5 sm:px-8 pt-12 sm:pt-14 pb-10 sm:pb-12 text-center text-white min-h-[48vh] md:min-h-[500px]">
            <div className="space-y-2.5 sm:space-y-3 w-full">
              {(poem.content || "").split("\n").map((line: string, idx: number) => (
                <p
                  key={idx}
                  className="font-bold leading-relaxed drop-shadow-xl"
                  style={{
                    minHeight: "1.4rem",
                    wordBreak: "keep-all",
                    fontSize: `clamp(15px, 4.3vw, ${Number(poem.fontSize) || 24}px)`,
                    color: poem.fontColor || "#ffffff",
                    fontFamily: poem.fontFamily || "var(--font-nanum-myeongjo), serif"
                  }}
                >
                  {line || "\u00A0"}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── 이전 / 다음 네비게이션 + 카톡 공유 (모바일 기본 최적화) ── */}
      <div className="flex flex-col gap-2.5 mt-4 px-2 pb-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => currentIndex > 0 && setCurrentIndex(currentIndex - 1)}
            disabled={currentIndex === 0}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
              currentIndex === 0
                ? "bg-foreground/5 text-foreground/15 cursor-not-allowed"
                : "bg-primary/8 text-primary hover:bg-primary/15 active:scale-95"
            }`}
          >
            ◀ 이전 시
          </button>

          <span className="text-xs font-bold text-foreground/70 whitespace-nowrap px-1">
            {currentIndex + 1} / {poems.length}
          </span>

          <button
            onClick={() => currentIndex < poems.length - 1 && setCurrentIndex(currentIndex + 1)}
            disabled={currentIndex === poems.length - 1}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${
              currentIndex === poems.length - 1
                ? "bg-foreground/5 text-foreground/15 cursor-not-allowed"
                : "bg-primary/8 text-primary hover:bg-primary/15 active:scale-95"
            }`}
          >
            다음 시 ▶
          </button>
        </div>

        {!poemIsPrivate && (
          <div className="flex justify-end">
            <KakaoShareButton
              title={poem.title ? `[오늘의 시] ${poem.title}` : `[오늘의 시] ${poem.author || "거제의 시인"}`}
              text={
                poem.content
                  ? String(poem.content).replace(/\s+/g, " ").slice(0, 90)
                  : `${poem.author || "참농꾼"} · ${poem.date || "오늘"} · 참농꾼이 전하는 시 한 편`
              }
              url={`/api/poems/share/${poem.id}`}
              imageUrl={hasBg && !/\.webp(\?|$)/i.test(poem.imageUrl) ? poem.imageUrl : "/og/og-poem.png"}
              label="이 시 공유하기"
            />
          </div>
        )}
      </div>

    </div>
  );
}
