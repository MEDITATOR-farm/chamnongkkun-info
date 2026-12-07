"use client";

import { useEffect, useState } from "react";

// 맨 위로(↑) 버튼
// 카드 오른쪽 글자·배지를 가리지 않도록, 아래로 읽으며 내려갈 때는 숨기고
// 위로 되돌아볼 때(스크롤을 올릴 때)만 나타납니다. 맨 위 근처에서는 숨깁니다.
export default function ScrollToTop() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let lastY = typeof window !== "undefined" ? window.pageYOffset : 0;

    const onScroll = () => {
      const y = window.pageYOffset;
      const movedUp = y < lastY - 2;
      const movedDown = y > lastY + 2;

      if (y < 320) {
        setIsVisible(false);
      } else if (movedUp) {
        setIsVisible(true);
      } else if (movedDown) {
        setIsVisible(false);
      }
      lastY = y;
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!isVisible) return null;

  return (
    <button
      onClick={scrollToTop}
      // 하단 탭 바로 위에 두되, 스크롤 방향에 따라 나타나므로 읽는 중인 글자를 가리지 않습니다. 크기는 44px 터치 영역.
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-3 md:bottom-7 md:right-6 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white/95 backdrop-blur-md border border-primary/15 text-primary shadow-lg hover:bg-primary hover:text-white transition-all duration-300 group active:scale-95 cursor-pointer"
      aria-label="맨 위로 이동"
    >
      <svg
        className="w-5 h-5 transition-transform group-hover:scale-110"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={3}
          d="M5 10l7-7m0 0l7 7m-7-7v18"
        />
      </svg>
    </button>
  );
}
