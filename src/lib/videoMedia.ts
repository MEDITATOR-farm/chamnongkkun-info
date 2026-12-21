// 일기 영상 도우미.
//
// 2026-12-05: 「양수기 수리」 영상(diary_vid_1787990773809_20260829_103906.mp4)을
// 휴대폰 원본(HEVC 10bit HDR, 31MB)에서 웹 표준 H.264 + AAC(1280×720, 9MB)로 다시 만들었습니다.
// 파일 이름은 그대로 두어 저장된 주소가 깨지지 않게 하고, 바뀐 파일을 새로 받도록 버전만 붙입니다.
//
// 영상에는 대표 정지화면(poster)을 함께 올려 두어, 재생 전에도 어떤 영상인지 보이게 합니다.

const VERSIONS: Record<string, string> = {
  "diary_vid_1787990773809_20260829_103906": "2",
};

const POSTERS: Record<string, string> = {
  "diary_vid_1787990773809_20260829_103906": "/images/video/diary_vid_1787990773809_20260829_103906.webp",
};

// 2026-12-21: 나의 일상·농부일기에서 관리자가 올린 영상은 /api/media/photo_vid_... 주소를 씁니다.
// VERSIONS/POSTERS에 없는 주소는 아래 함수들이 손대지 않고 그대로 통과시키므로 별도 처리가 필요 없습니다.

/** 영상 주소에서 확장자를 뺀 파일 이름을 뽑습니다. */
function videoBaseName(url?: string | null): string {
  if (!url) return "";
  const clean = url.split("?")[0].split("#")[0];
  const file = clean.slice(clean.lastIndexOf("/") + 1);
  return file.replace(/\.[^./]+$/, "");
}

/** 다시 만든 영상은 주소에 버전을 붙여 예전 파일 캐시가 남지 않게 합니다. */
export function videoSrc(url?: string | null): string {
  if (!url) return "";
  const version = VERSIONS[videoBaseName(url)];
  if (!version) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${version}`;
}

/** 영상의 대표 정지화면 주소. 없으면 빈 문자열. */
export function videoPosterUrl(url?: string | null, explicit?: string | null): string {
  if (explicit) return explicit;
  return POSTERS[videoBaseName(url)] || "";
}
