"use client";

import React, { useState } from "react";

interface KakaoShareButtonProps {
  title: string;
  text?: string;
  url: string;
  imageUrl?: string;
  label?: string;
  compact?: boolean;
  className?: string;
}

const SITE_ORIGIN = "https://www.chamnongkkun.com";

export default function KakaoShareButton({
  title,
  text = "",
  url,
  imageUrl,
  label = "공유",
  compact = false,
  className = "",
}: KakaoShareButtonProps) {
  const [statusMessage, setStatusMessage] = useState<string>("");

  const buildFullUrl = (rawUrl: string) => {
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) return rawUrl;
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_ORIGIN;
    return `${origin}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
  };

  const copyFallback = async (content: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(content);
        return true;
      }
    } catch {
      /* 아래 보조 복사 방식 시도 */
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      return true;
    } catch {
      return false;
    }
  };

  const showTempMessage = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(""), 2600);
  };

  const handleShare = async (e: React.MouseEvent) => {
    // 카드 전체가 링크인 곳에서도 공유 버튼이 페이지만 넘기지 않도록 합니다.
    e.preventDefault();
    e.stopPropagation();

    const fullUrl = buildFullUrl(url);
    const cleanText = text.trim();

    // 1) 카카오 SDK가 설정된 경우 카카오톡 리치 카드로 바로 공유
    const win = window as any;
    if (win.Kakao && win.Kakao.isInitialized && win.Kakao.isInitialized() && win.Kakao.Share) {
      try {
        const fullImageUrl = imageUrl
          ? buildFullUrl(imageUrl)
          : `${SITE_ORIGIN}/images/daebyeongdaedo_lined.png`;
        win.Kakao.Share.sendDefault({
          objectType: "feed",
          content: {
            title,
            description: cleanText || "참농꾼에서 공유한 이야기입니다.",
            imageUrl: fullImageUrl,
            link: {
              mobileWebUrl: fullUrl,
              webUrl: fullUrl,
            },
          },
          buttons: [
            {
              title: "자세히 보기",
              link: {
                mobileWebUrl: fullUrl,
                webUrl: fullUrl,
              },
            },
          ],
        });
        return;
      } catch {
        // 실패 시 기본 공유로 자연스럽게 이어감
      }
    }

    // 2) 스마트폰/지원 브라우저: 기본 공유 시트 열기 (카카오톡 바로 선택 가능!)
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text: cleanText ? `${title}\n${cleanText}` : title,
          url: fullUrl,
        });
        return;
      } catch (err: any) {
        if (err && err.name === "AbortError") return; // 사용자가 취소한 경우
      }
    }

    // 3) PC 브라우저: 제목 + 설명 + 주소를 예쁘게 복사해서 카톡에 바로 붙여넣기(Ctrl+V)
    const shareBundle = cleanText
      ? `${title}\n${cleanText}\n${fullUrl}`
      : `${title}\n${fullUrl}`;

    const copied = await copyFallback(shareBundle);
    if (copied) {
      showTempMessage(compact ? "복사됨!" : "복사됨! 카톡에 붙여넣기");
    } else {
      window.prompt("아래 내용을 복사해서 카카오톡에 붙여넣어 주세요:", shareBundle);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full font-bold transition-all active:scale-95 cursor-pointer select-none ${
        statusMessage
          ? "bg-emerald-600 text-white shadow-sm"
          : compact
            ? "bg-white/85 text-foreground/75 hover:text-foreground border border-primary/15 shadow-sm"
            : "bg-[#FEE500] hover:bg-[#F7DC00] text-[#191919] shadow-sm border border-[#E5CE00]/60"
      } ${
        compact ? "w-11 h-11 shrink-0" : "px-4 min-h-[44px] py-2 text-xs sm:text-sm"
      } ${className}`}
    >
      <span aria-hidden="true" className="inline-flex items-center justify-center">
        {statusMessage ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={compact ? "w-5 h-5" : "w-4 h-4"}
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={compact ? "w-5 h-5" : "w-4 h-4"}
          >
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" x2="15.42" y1="13.51" y2="17.49" />
            <line x1="15.41" x2="8.59" y1="6.51" y2="10.49" />
          </svg>
        )}
      </span>
      {compact ? (
        <span className="sr-only">{statusMessage || label}</span>
      ) : (
        <span>{statusMessage || label}</span>
      )}
    </button>
  );
}
