"use client";
import { useEffect, useRef, useState } from "react";

declare global {
  interface Window { adsbygoogle: any[]; }
}

export default function AdBanner() {
  const adsenseId = process.env.NEXT_PUBLIC_ADSENSE_ID;
  const adPushed = useRef(false);
  const insRef = useRef<HTMLModElement>(null);
  const [adLoaded, setAdLoaded] = useState(false);

  useEffect(() => {
    if (!adsenseId || adsenseId === "나중에_입력" || adsenseId === "나중애_입력") return;
    if (adPushed.current) return;

    const ins = insRef.current;
    // 너비가 0인 상태(숨김)에서 호출하면 AdSense availableWidth=0 오류가 발생하므로 실제 너비가 있을 때만 요청
    if (!ins || ins.offsetWidth === 0) return;

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      adPushed.current = true;
    } catch (err) {
      if (err instanceof Error && !err.message.includes("already have ads")) {
        console.error("AdSense error:", err);
      }
    }

    // 1.5초 후 실제로 광고가 채워졌는지 확인
    const timer = setTimeout(() => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "filled") {
        setAdLoaded(true);
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [adsenseId]);

  // adsenseId 없으면 아무것도 렌더링 안 함
  if (!adsenseId || adsenseId === "나중에_입력" || adsenseId === "나중애_입력") {
    return null;
  }

  return (
    <div
      className={
        adLoaded
          ? "my-16 flex justify-center w-full max-w-6xl mx-auto overflow-hidden min-h-[280px] bg-white rounded-3xl items-center relative shadow-sm border border-slate-50"
          : "w-full max-w-6xl mx-auto overflow-hidden h-0 opacity-0 pointer-events-none"
      }
    >
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block", width: "100%", height: "280px" }}
        data-ad-client={adsenseId}
        data-ad-slot="auto"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}