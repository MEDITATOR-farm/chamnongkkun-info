"use client";

import { useSearchParams } from "next/navigation";
import ClientPage from "../[id]/ClientPage";

// 관리자에서 새로 올린 일기는 정적 빌드에 페이지가 없으므로(재배포 전),
// /diaries/view?id=번호 로 열어 저장소(KV)의 최신 목록에서 바로 찾아 보여 줍니다.
export default function DiaryViewClient() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") || "";
  const sharePath = id ? `/diaries/view?id=${encodeURIComponent(id)}` : undefined;

  return <ClientPage id={id} sharePath={sharePath} />;
}
