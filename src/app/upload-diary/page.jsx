"use client";

// 이 화면은 예전에 쓰던 일기 작성 페이지입니다.
// 정적 배포(output: export)에서는 /api/save-diary 저장 핸들러가 동작하지 않아
// 여기서 글을 쓰면 내용이 저장되지 않고 사라졌습니다.
// 이제는 실제로 저장되는 관리자 일기 탭(/admin#diary)으로 바로 안내합니다.

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function UploadDiaryPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin#diary");
  }, [router]);

  return (
    <main className="min-h-screen bg-aura py-24 px-6 flex items-center justify-center">
      <div className="max-w-xl mx-auto text-center glass-card p-10 rounded-[32px]">
        <div className="text-4xl mb-4">🧑‍🌾</div>
        <h1 className="text-2xl font-black text-slate-800 mb-3">일기 쓰기는 관리자 화면으로 옮겼습니다</h1>
        <p className="text-slate-500 font-bold leading-relaxed mb-6">
          이전 화면은 저장이 되지 않아 작성한 글이 사라질 수 있었습니다.
          <br />
          잠시 후 <strong className="text-cyan-600">관리자 · 일기 탭</strong>으로 이동합니다.
        </p>
        <Link
          href="/admin#diary"
          className="inline-flex items-center gap-2 bg-cyan-600 text-white font-black px-6 py-3 rounded-2xl hover:bg-cyan-700 transition-all"
        >
          관리자 일기 쓰기로 가기 →
        </Link>
      </div>
    </main>
  );
}
