// 영상 · 유튜브(/videos) 페이지 데이터 — src/data/videos.json 한 곳만 고치면 됩니다.
// 새 영상은 videos 배열에 아래 항목을 더하면 됩니다:
//   id · title · duration · publishedAt(YYYY-MM-DD) · description · url · featured(선택)
import raw from "@/data/videos.json";

export interface VideoItem {
  id: string;
  title: string;
  duration: string;
  publishedAt: string;
  description: string;
  url: string;
  featured?: boolean;
}

export interface VideoChannel {
  name: string;
  url: string;
}

export interface VideoData {
  channel: VideoChannel;
  videos: VideoItem[];
  /** 대표 영상 (featured: true인 첫 영상, 없으면 첫 영상) */
  featured: VideoItem | null;
  /** 대표 영상 이후의 나머지 영상 (최신 게시일 순) */
  others: VideoItem[];
}

export function getVideoData(): VideoData {
  const channel = raw.channel as VideoChannel;
  const videos = Array.isArray(raw.videos) ? (raw.videos as VideoItem[]) : [];
  const featured = videos.find((v) => v.featured) ?? videos[0] ?? null;
  const others = videos
    .filter((v) => v !== featured)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));

  return { channel, videos, featured, others };
}

/** 2026-12-31 → 2026.12.31 */
export function formatVideoDate(date: string): string {
  return String(date || "").trim().replaceAll("-", ".");
}

/** YouTube 썸네일 주소 (썸네일을 직접 올리지 않는 한 이 주소를 씁니다) */
export function youtubeThumbnail(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** 개인정보 최소 수집 설정인 youtube-nocookie 임베드 주소 */
export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
}
