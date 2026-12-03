import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "페이지를 찾을 수 없습니다 | 참농꾼",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background text-foreground font-sans flex items-center justify-center px-6 py-24">
      <div className="max-w-lg w-full text-center">
        <div className="mb-8 text-6xl md:text-7xl">🌾</div>

        <span className="inline-block px-4 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-bold tracking-widest mb-6 uppercase">
          404 · Page Not Found
        </span>

        <h1
          className="text-3xl md:text-4xl font-black leading-snug mb-4"
          style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
        >
          페이지를 찾을 수 없습니다
        </h1>

        <p className="text-base text-foreground/60 leading-relaxed mb-10">
          주소가 바뀌었거나, 지금은 내려간 페이지입니다.{" "}
          <br />
          괜찮습니다. 흙 묻은 길이라 조금 헤맸을 뿐이니까요.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-white text-sm font-bold shadow-md hover:bg-primary/90 transition-all active:scale-95"
          >
            🏡 홈으로 돌아가기
          </Link>
          <Link
            href="/#diary"
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-primary/20 bg-primary/5 text-primary text-sm font-bold hover:bg-primary/10 transition-all active:scale-95"
          >
            🌿 농부일기 보러 가기
          </Link>
        </div>

        <p className="mt-12 text-xs text-foreground/30">참농꾼 · chamnongkkun.com</p>
      </div>
    </main>
  );
}
