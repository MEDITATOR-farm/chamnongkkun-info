export type SealKind =
  | "name"         // 성명인 (姓名印)
  | "pen"          // 아호인 (雅號印)
  | "head"         // 두인 (頭印 · 引首印)
  | "leisure"      // 유인 (遊印 · 閑印)
  | "collector"    // 수장인 (收藏印)
  | "appreciation"; // 감상인 (鑑賞印)

export interface SealKindMeta {
  id: SealKind;
  label: string;
  shortLabel: string;
  hanja: string;
  desc: string;
  scrollPosDesc: string;
  badgeColor: string;
}

export const SEAL_KINDS: SealKindMeta[] = [
  {
    id: "name",
    label: "성명인",
    shortLabel: "성명",
    hanja: "姓名印",
    desc: "본명 도장 · 전통 정사각 음각(白文)",
    scrollPosDesc: "낙관 아래 1번",
    badgeColor: "bg-[#b83a2d] text-white",
  },
  {
    id: "pen",
    label: "아호인",
    shortLabel: "아호",
    hanja: "雅號印",
    desc: "호(號) 도장 · 전통 정사각 양각(朱文)",
    scrollPosDesc: "성명인 아래 2번(쌍인)",
    badgeColor: "bg-amber-700 text-white",
  },
  {
    id: "head",
    label: "두인",
    shortLabel: "두인",
    hanja: "頭印",
    desc: "첫머리 장식 · 세로 직사각/타원",
    scrollPosDesc: "첫 글자 시작 위쪽",
    badgeColor: "bg-emerald-700 text-white",
  },
  {
    id: "leisure",
    label: "유인",
    shortLabel: "유인",
    hanja: "遊印",
    desc: "뜻·경구 도장 · 원형/팔각/타원",
    scrollPosDesc: "상단 반대 여백",
    badgeColor: "bg-indigo-700 text-white",
  },
  {
    id: "collector",
    label: "수장인",
    shortLabel: "수장",
    hanja: "收藏印",
    desc: "소장자 도장 · 세로 직사각/정사각 양각",
    scrollPosDesc: "하단 반대 모서리",
    badgeColor: "bg-stone-700 text-white",
  },
  {
    id: "appreciation",
    label: "감상인",
    shortLabel: "감상",
    hanja: "鑑賞印",
    desc: "감상·찬탄 도장 · 타원/팔각/정사각",
    scrollPosDesc: "수장인 위/옆",
    badgeColor: "bg-rose-700 text-white",
  },
];

export const SEAL_KIND_MAP: Record<SealKind, SealKindMeta> = Object.fromEntries(
  SEAL_KINDS.map((k) => [k.id, k])
) as Record<SealKind, SealKindMeta>;

export interface SavedSealStamp {
  id: string;
  label: string;
  kind?: SealKind;
  shape: string;
  aspect: number;
  dataUrl: string;
  savedAt: string;
}

const LEGACY_KEY = "chamnongkkun-my-seal-stamp-v1";
const VAULT_KEY = "chamnongkkun-stamp-vault-v2";
const MAX_STAMPS = 12;

export function loadStampVault(): SavedSealStamp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => x && x.dataUrl);
    }
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.dataUrl) {
        const migrated: SavedSealStamp = {
          id: `stamp-${Date.now()}`,
          label: legacy.label || "내 직인",
          kind: legacy.kind || "pen",
          shape: legacy.shape || "square",
          aspect: typeof legacy.aspect === "number" ? legacy.aspect : 1,
          dataUrl: legacy.dataUrl,
          savedAt: legacy.savedAt || new Date().toISOString(),
        };
        localStorage.setItem(VAULT_KEY, JSON.stringify([migrated]));
        return [migrated];
      }
    }
  } catch {
    /* 브라우저 저장소 접근 불가 무시 */
  }
  return [];
}

export function addStampToVault(
  entry: Omit<SavedSealStamp, "id" | "savedAt">
): SavedSealStamp[] {
  const current = loadStampVault();
  const item: SavedSealStamp = {
    ...entry,
    id: `stamp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const next = [item, ...current].slice(0, MAX_STAMPS);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    localStorage.setItem(LEGACY_KEY, JSON.stringify(item));
  } catch {
    const trimmed = next.slice(0, 5);
    localStorage.setItem(VAULT_KEY, JSON.stringify(trimmed));
    return trimmed;
  }
  return next;
}

export function removeStampFromVault(id: string): SavedSealStamp[] {
  const next = loadStampVault().filter((s) => s.id !== id);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(next));
    if (next[0]) localStorage.setItem(LEGACY_KEY, JSON.stringify(next[0]));
    else localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* 무시 */
  }
  return next;
}
