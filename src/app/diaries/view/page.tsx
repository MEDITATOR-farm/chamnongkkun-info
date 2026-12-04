import { Suspense } from "react";
import type { Metadata } from "next";
import ViewClient from "./ViewClient";

// 재배포 전에 올린 새 일기도 바로 열 수 있는 공용 상세 화면입니다.
// 정적 상세(/diaries/[id])와 같은 내용을 보여 주며, 검색 중복을 막기 위해 noindex로 둡니다.
export const metadata: Metadata = {
  title: "농부 일기 | 참농꾼",
  description: "거제도 참농꾼의 농부 일기입니다.",
  robots: { index: false, follow: true },
};

export default function DiaryViewPage() {
  return (
    <Suspense
      fallback={
        <main style={{ maxWidth: 800, margin: "0 auto", padding: "60px 24px" }}>
          <p style={{ textAlign: "center", padding: "100px", color: "#888" }}>
            글을 불러오는 중입니다... 🌱
          </p>
        </main>
      }
    >
      <ViewClient />
    </Suspense>
  );
}
