// 업로드 원본 사진(4000×3000, 장당 3~7MB)을 웹용으로 경량화한 1200px WebP 사본
// (public/images/w1200)으로 바꿔 주는 도우미입니다.
//
// 경로는 네 가지 모양이 섞여 있습니다.
//   - https://raw.githubusercontent.com/MEDITATOR-farm/chamnongkkun-info/main/public/uploads/...
//     (관리자 페이지에서 등록된 옛 사진 URL, Cloudflare KV 목록에 그대로 남아 있음)
//   - /uploads/diaries/images/... 처럼 사이트 안 상대 경로로 저장된 사진
//   - https://www.chamnongkkun.com/uploads/... 처럼 도메인이 붙은 주소
//   - /api/media/diary_....jpg 처럼 저장소(KV)에서 내려주는 새 사진 (2026-12-07 추가)
// 모두에서 파일 이름을 뽑아 사본 이름을 만들고, 사본이 있으면 그리로 연결합니다.
// 원본 파일과 데이터는 그대로 보존되고, 사본이 아직 없는 사진(새로 올린 사진 등)은 원래 주소를 그대로 써서
// 화면이 깨지지 않게 합니다.

import OPTIMIZED from "./webImageMap.json";

const UPLOAD_MARK = "/uploads/";
const MEDIA_MARK = "/api/media/";
const W1200_MARK = "/images/w1200/";

// 경량 사본이 만들어져 있지 않은 형식(영상 등)은 원래 주소를 그대로 씁니다.
const SKIP_EXT = /\.(mp4|mov|webm|m4v|gif)$/i;

const OPTIMIZED_SET = new Set(OPTIMIZED as string[]);

// 2026-12-05: EXIF 회전이 반영되지 않아 가로로 누워 있던 사진들을 바로잡았습니다.
// 파일 이름은 그대로라 예전 사진을 보고 있던 브라우저 캐시에는 옛 그림이 남으므로,
// 다시 만든 사진에만 버전을 붙여 새 그림을 받아가게 합니다.
const REFRESHED: Record<string, string> = {
  "diary_1779927143488_0_20260520_190345": "2",
  "diary_1779927148926_1_20260520_190356": "2",
  "diary_1779927153310_2_20260520_190411": "2",
  "diary_1783295237586_1_20260705_152410": "2",
};

/** 파일 이름을 public/images/w1200 안의 이름과 같은 규칙으로 맞춥니다. ('/' 도 '_' 가 됩니다) */
function safeBaseName(name: string) {
  return name.replace(/[^A-Za-z0-9._-]/g, "_");
}

/** 업로드·저장소 주소에서 '/uploads/' 또는 '/api/media/' 뒤의 상대 경로를 뽑습니다. 아니면 null. */
export function uploadRelPath(url?: string | null): string | null {
  if (!url) return null;
  const clean = url.split("?")[0].split("#")[0];
  const atUpload = clean.indexOf(UPLOAD_MARK);
  const atMedia = clean.indexOf(MEDIA_MARK);
  if (atUpload < 0 && atMedia < 0) return null;
  // '/api/media/diaries/..' 처럼 겹쳐도 먼저 나오는 표시를 기준으로 자릅니다.
  const at = atUpload < 0 ? atMedia : atMedia < 0 ? atUpload : Math.min(atUpload, atMedia);
  const mark = at === atMedia ? MEDIA_MARK : UPLOAD_MARK;
  const rel = clean.slice(at + mark.length);
  return rel || null;
}

/** 사진 주소에 해당하는 경량 사본 이름(base). 사본 이름 규칙은 scripts/optimize-images.py 와 같습니다. */
export function webImageBase(url?: string | null): string | null {
  if (!url) return null;
  const clean = String(url).split("?")[0].split("#")[0];
  // 이미 경량 사본(/images/w1200/<base>.webp)을 가리키는 경우에도 이름을 그대로 뽑습니다.
  const atCopy = clean.indexOf(W1200_MARK);
  if (atCopy >= 0) {
    const name = clean.slice(atCopy + W1200_MARK.length);
    return name ? safeBaseName(name.replace(/\.[^./]+$/, "")) : null;
  }
  const rel = uploadRelPath(url);
  if (!rel || SKIP_EXT.test(rel)) return null;
  return safeBaseName(rel.replace(/\.[^./]+$/, ""));
}

export function webImageUrl(url?: string | null): string {
  if (!url) return "";
  const base = webImageBase(url);
  if (!base || !OPTIMIZED_SET.has(base)) return url;
  const version = REFRESHED[base];
  return `/images/w1200/${base}.webp${version ? `?v=${version}` : ""}`;
}
