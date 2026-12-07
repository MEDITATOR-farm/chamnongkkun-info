import OG_BASES from "./ogImageMap.json";
import { webImageBase } from "./webImage";

// 카카오톡용 JPEG 사본(public/images/og1200) 목록. scripts/build-og-image-map.js 가 빌드 때 갱신합니다.
const OG_SET = new Set(OG_BASES as string[]);

/** 사진 주소에 해당하는 카카오톡용 JPEG 경로. 없으면 null. */
export function ogImagePath(url?: string | null): string | null {
  const base = webImageBase(url);
  if (!base || !OG_SET.has(base)) return null;
  return `/images/og1200/${base}.jpg`;
}

/**
 * og:image 로 쓸 주소.
 * 카카오톡은 WebP 미리보기를 그리지 않으므로, JPEG 사본이 있으면 그것을 쓰고,
 * 없을 때만(원본이 JPEG·PNG일 때) 원본을 씁니다. 둘 다 아니면 사이트 기본 카드로 대체합니다.
 */
export function ogImageUrl(
  url?: string | null,
  fallback: string = "/og/og-farm.png"
): string {
  const jpg = ogImagePath(url);
  if (jpg) return jpg;
  const raw = String(url || "").trim();
  if (raw && !/\.webp(\?|$)/i.test(raw)) return raw;
  return fallback;
}
