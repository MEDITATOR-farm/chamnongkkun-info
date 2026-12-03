import type { Metadata } from "next";

// 더 이상 운영하는 공개 페이지가 아니어서 검색엔진 노출을 막습니다.
export const metadata: Metadata = {
  title: "행사 업데이트 | 참농꾼",
  description: "행사 정보를 갱신하는 관리자용 페이지입니다.",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
