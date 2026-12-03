import type { Metadata } from "next";

// 더 이상 운영하는 공개 페이지가 아니어서 검색엔진 노출을 막습니다.
export const metadata: Metadata = {
  title: "지난 행사 상세 | 참농꾼",
  description: "예전에 정리했던 지역 행사 안내입니다.",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
