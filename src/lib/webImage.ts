// GitHub raw 저장소에 올라가 있던 원본 사진(4000×3000, 장당 3~7MB)을 웹용으로 경량화한
// 1200px WebP 사본(public/images/w1200)으로 바꿔 주는 도우미입니다.
//
// 관리자 페이지에서 등록된 사진 URL은 아직 raw.githubusercontent.com 원본을 가리키고 있고
// Cloudflare KV에 저장된 목록도 그대로 남아 있기 때문에, 화면에서 그릴 때 이 함수를 거쳐
// 경량 사본으로 연결합니다. 원본 파일과 데이터는 그대로 보존됩니다.
//
// 경량 사본이 아직 없는 사진(새로 올린 사진 등)은 원래 주소를 그대로 써서 화면이 깨지지 않게 합니다.

import OPTIMIZED from "./webImageMap.json";

const RAW_PREFIX =
  "https://raw.githubusercontent.com/MEDITATOR-farm/chamnongkkun-info/main/public/uploads/";

// 경량 사본이 만들어져 있지 않은 형식(영상 등)은 원래 주소를 그대로 씁니다.
const SKIP_EXT = /\.(mp4|mov|webm|m4v)$/i;

const OPTIMIZED_SET = new Set(OPTIMIZED as string[]);

/** 파일 이름을 public/images/w1200 안의 이름과 같은 규칙으로 맞춥니다. */
function safeBaseName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]/g, "_");
}

export function webImageUrl(url?: string | null): string {
  if (!url) return "";
  const clean = url.split("?")[0];
  if (!clean.startsWith(RAW_PREFIX)) return url;

  const name = clean.slice(RAW_PREFIX.length);
  if (!name || SKIP_EXT.test(name)) return url;

  const base = safeBaseName(name.replace(/\.[^./]+$/, ""));
  if (!OPTIMIZED_SET.has(base)) return url;
  return `/images/w1200/${base}.webp`;
}
