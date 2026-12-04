import type { Metadata } from "next";

// 행사 상세는 종료되면 목록에서 빠지므로(정적 생성 대상에서도 제외) 검색 노출은 막아 둡니다.
export const metadata: Metadata = {
  title: "행사 안내 | 참농꾼",
  description: "거제에서 열리는 행사의 날짜·장소·관람 정보를 정리한 안내입니다.",
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
