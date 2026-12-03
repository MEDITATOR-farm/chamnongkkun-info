import type { Metadata } from "next";

// 더 이상 운영하는 공개 페이지가 아니어서 검색엔진 노출을 막습니다.
export const metadata: Metadata = {
  title: "청년 지원 정보 | 참농꾼",
  description: "예전에 정리했던 청년 지원 정보입니다.",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
