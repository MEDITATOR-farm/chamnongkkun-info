"use client";

import { useEffect } from "react";
import Link from "next/link";

// 블로그 섹션은 제거되었습니다. 예전 주소로 들어오면 홈으로 보냅니다.
export default function BlogPage() {
  useEffect(() => {
    window.location.replace("/");
  }, []);

  return (
    <main className="min-h-screen bg-background text-foreground font-sans flex items-center justify-center px-6">
      <div className="text-center">
        <p className="text-5xl mb-6">🌾</p>
        <h1 className="text-2xl font-black mb-3" style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}>
          지난 이야기는 홈으로 옮겼습니다
        </h1>
        <p className="text-sm text-foreground/50 mb-8">잠시 후 홈으로 이동합니다.</p>
        <Link
          href="/"
          className="inline-block px-6 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-md hover:bg-primary/90 transition-all"
        >
          🏡 홈으로 가기
        </Link>
      </div>
    </main>
  );
}
