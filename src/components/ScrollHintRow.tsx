"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 가로 스크롤 행에 "더 볼 내용이 있다"는 힌트(양끝 페이드)를 붙이는 래퍼.
 * 스크롤 위치에 따라 왼쪽/오른쪽 페이드를 켜고 끄므로, 끝까지 밀었을 때는
 * 마지막 글자 위에 그라데이션이 남지 않습니다.
 */
export default function ScrollHintRow({
  children,
  innerClassName = "",
  className = "",
  fadeColor = "#ffffff",
  label,
}: {
  children: React.ReactNode;
  innerClassName?: string;
  className?: string;
  fadeColor?: string;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      setEdges({
        left: el.scrollLeft > 4,
        right: max > 4 && el.scrollLeft < max - 4,
      });
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      {edges.left && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 z-10"
          style={{ backgroundImage: `linear-gradient(to right, ${fadeColor}, transparent)` }}
        />
      )}
      <div
        ref={ref}
        className={`overflow-x-auto scrollbar-hide ${edges.right ? "pr-7" : ""} ${innerClassName}`}
        {...(label ? { role: "group", "aria-label": label } : {})}
      >
        {children}
      </div>
      {edges.right && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 bottom-0 w-7 z-10"
          style={{ backgroundImage: `linear-gradient(to left, ${fadeColor}, transparent)` }}
        />
      )}
    </div>
  );
}
