// 저장된 관리자 세션의 비밀번호를 x-admin-password 헤더로 붙입니다. (관리자만 직인함 서버 동기화 가능)
import { ADMIN_HEADER, readAdminPassword } from "./adminSession";

function adminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const pw = readAdminPassword();
  return pw ? { ...extra, [ADMIN_HEADER]: pw } : extra;
}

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

// 기존 저장된 도장을 그대로 불러와 수정할 수 있도록 모든 편집 설정을 함께 보관
export interface StampConfig {
  text: string;
  sealKind: SealKind;
  shape: string;
  frameWidth: number;
  frameHeight: number;
  lockAspect: boolean;
  glyphStretchX: number;
  direction: string;
  colMode: "auto" | 1 | 2;
  carveStyle: "yang" | "yin";
  inkHex: string;
  fontScale: number;
  strokeWeight: number;
  borderThick: number;
  innerMargin: number;
  spacingPct: number;
  shapeWarp: number;
  cornerRadius: number;
  textureLevel: "clean" | "mild" | "classic";
  textureSeed: number;
  cornerChipLevel: number;
  chipCorners: { tl: boolean; tr: boolean; bl: boolean; br: boolean };
  chipSeed: number;
}

export interface SavedSealStamp {
  id: string;
  label: string;
  kind?: SealKind;
  shape: string;
  aspect: number;
  dataUrl: string;
  savedAt: string;
  updatedAt?: string;
  config?: StampConfig;
}

const LEGACY_KEY = "chamnongkkun-my-seal-stamp-v1";
const VAULT_KEY = "chamnongkkun-stamp-vault-v2";
const SYNC_CODE_KEY = "chamnongkkun-stamp-sync-code-v1";
const SYNCED_IDS_KEY = "chamnongkkun-stamp-synced-ids-v1";
export const DEFAULT_STAMP_SYNC_CODE = "chamnongkkun";
export const MAX_STAMPS = 20;

export function normalizeSyncCode(raw?: string): string {
  const cleaned = String(raw || DEFAULT_STAMP_SYNC_CODE)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣_-]/g, "")
    .slice(0, 32);
  return cleaned || DEFAULT_STAMP_SYNC_CODE;
}

export function getStampSyncCode(): string {
  if (typeof window === "undefined") return DEFAULT_STAMP_SYNC_CODE;
  try {
    return normalizeSyncCode(localStorage.getItem(SYNC_CODE_KEY) || DEFAULT_STAMP_SYNC_CODE);
  } catch {
    return DEFAULT_STAMP_SYNC_CODE;
  }
}

export function setStampSyncCode(code: string): string {
  const normalized = normalizeSyncCode(code);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(SYNC_CODE_KEY, normalized);
      // 공유 방을 바꾸면 이전 방의 synced ID 추적 목록은 초기화
      localStorage.removeItem(SYNCED_IDS_KEY);
    } catch {
      /* 무시 */
    }
  }
  return normalized;
}

function readSyncedIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(SYNCED_IDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.filter((x) => typeof x === "string"));
    }
  } catch {
    /* 무시 */
  }
  return new Set();
}

function writeSyncedIds(ids: string[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SYNCED_IDS_KEY, JSON.stringify(ids));
  } catch {
    /* 무시 */
  }
}

function persistLocalVault(stamps: SavedSealStamp[]) {
  if (typeof window === "undefined") return;
  const trimmed = stamps.slice(0, MAX_STAMPS);
  try {
    localStorage.setItem(VAULT_KEY, JSON.stringify(trimmed));
    if (trimmed[0]) localStorage.setItem(LEGACY_KEY, JSON.stringify(trimmed[0]));
    else localStorage.removeItem(LEGACY_KEY);
  } catch {
    // 저장 공간 부족 시 최근 8개만 로컬 캐시 유지
    try {
      const small = trimmed.slice(0, 8);
      localStorage.setItem(VAULT_KEY, JSON.stringify(small));
    } catch {
      /* 무시 */
    }
  }
}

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
        persistLocalVault([migrated]);
        return [migrated];
      }
    }
  } catch {
    /* 브라우저 저장소 접근 불가 무시 */
  }
  return [];
}

export function addStampToVault(
  entry: Omit<SavedSealStamp, "id" | "savedAt">,
  existingId?: string
): { item: SavedSealStamp; list: SavedSealStamp[] } {
  const current = loadStampVault();
  const nowIso = new Date().toISOString();
  const prev = existingId ? current.find((s) => s.id === existingId) : undefined;
  const item: SavedSealStamp = {
    ...entry,
    id: prev ? prev.id : `stamp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: prev ? prev.savedAt : nowIso,
    updatedAt: prev ? nowIso : undefined,
  };
  const next = [item, ...current.filter((s) => s.id !== item.id)].slice(0, MAX_STAMPS);
  persistLocalVault(next);
  return { item, list: next };
}

export function removeStampFromVault(id: string): SavedSealStamp[] {
  const next = loadStampVault().filter((s) => s.id !== id);
  persistLocalVault(next);
  return next;
}

export function removeStampsFromVault(ids: string[]): SavedSealStamp[] {
  const idSet = new Set(ids.filter(Boolean));
  if (idSet.size === 0) return loadStampVault();
  const next = loadStampVault().filter((s) => !idSet.has(s.id));
  persistLocalVault(next);
  return next;
}

// PC ↔ 모바일 양방향 클라우드 동기화:
// 1) 클라우드 최신 도장 불러오기
// 2) 이 기기에만 아직 안 올라간 미동기화 도장이 있으면 클라우드에 자동 병합
// 3) 다른 기기에서 삭제된 도장은 로컬에서도 깔끔히 정리
export async function syncStampVaultWithCloud(
  customCode?: string
): Promise<{ stamps: SavedSealStamp[]; synced: boolean; code: string }> {
  const code = normalizeSyncCode(customCode ?? getStampSyncCode());
  const local = loadStampVault();
  if (typeof window === "undefined") return { stamps: local, synced: false, code };

  try {
    const res = await fetch(`/api/stamps?code=${encodeURIComponent(code)}&_t=${Date.now()}`, {
      cache: "no-store",
      headers: adminHeaders(),
    });
    if (!res.ok) return { stamps: local, synced: false, code };
    const data = await res.json();
    const remote: SavedSealStamp[] = Array.isArray(data?.stamps) ? data.stamps : [];

    const remoteIds = new Set(remote.map((s) => s.id));
    const prevSyncedIds = readSyncedIds();

    // 로컬에만 있고, 예전에 동기화된 적도 없는 도장 (= 이 기기에서 만든 새 도장 / 구버전 로컬 도장)
    const unsyncedLocal = local.filter((s) => !remoteIds.has(s.id) && !prevSyncedIds.has(s.id));

    let finalList = remote;
    if (unsyncedLocal.length > 0) {
      const mergeRes = await fetch("/api/stamps", {
        method: "POST",
        headers: adminHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ code, mode: "merge", stamps: unsyncedLocal }),
      });
      if (mergeRes.ok) {
        const mergedData = await mergeRes.json();
        if (Array.isArray(mergedData?.stamps)) {
          finalList = mergedData.stamps;
        }
      }
    }

    persistLocalVault(finalList);
    writeSyncedIds(finalList.map((s) => s.id));
    return { stamps: finalList, synced: true, code };
  } catch {
    return { stamps: local, synced: false, code };
  }
}

export async function saveStampToCloudAndLocal(
  entry: Omit<SavedSealStamp, "id" | "savedAt">,
  existingId?: string,
  customCode?: string
): Promise<{ item: SavedSealStamp; stamps: SavedSealStamp[]; synced: boolean }> {
  const code = normalizeSyncCode(customCode ?? getStampSyncCode());
  const { item, list } = addStampToVault(entry, existingId);

  try {
    const res = await fetch("/api/stamps", {
      method: "POST",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ code, stamp: item }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.stamps)) {
        persistLocalVault(data.stamps);
        writeSyncedIds(data.stamps.map((s: SavedSealStamp) => s.id));
        return { item: data.stamp || item, stamps: data.stamps, synced: true };
      }
    }
  } catch {
    /* 로컬 저장 유지 */
  }
  return { item, stamps: list, synced: false };
}

export async function deleteStampFromCloudAndLocal(
  id: string,
  customCode?: string
): Promise<{ stamps: SavedSealStamp[]; synced: boolean }> {
  const code = normalizeSyncCode(customCode ?? getStampSyncCode());
  const localNext = removeStampFromVault(id);

  try {
    const res = await fetch(
      `/api/stamps?code=${encodeURIComponent(code)}&id=${encodeURIComponent(id)}`,
      { method: "DELETE", headers: adminHeaders() }
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.stamps)) {
        persistLocalVault(data.stamps);
        writeSyncedIds(data.stamps.map((s: SavedSealStamp) => s.id));
        return { stamps: data.stamps, synced: true };
      }
    }
  } catch {
    /* 로컬 삭제 유지 */
  }
  return { stamps: localNext, synced: false };
}

export async function deleteStampsFromCloudAndLocal(
  ids: string[],
  customCode?: string
): Promise<{ stamps: SavedSealStamp[]; synced: boolean }> {
  const cleanIds = Array.from(new Set(ids.map((x) => x.trim()).filter(Boolean)));
  if (cleanIds.length === 0) {
    return { stamps: loadStampVault(), synced: true };
  }
  if (cleanIds.length === 1) {
    return deleteStampFromCloudAndLocal(cleanIds[0], customCode);
  }

  const code = normalizeSyncCode(customCode ?? getStampSyncCode());
  const localNext = removeStampsFromVault(cleanIds);

  try {
    const res = await fetch(`/api/stamps?code=${encodeURIComponent(code)}`, {
      method: "DELETE",
      headers: adminHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ code, ids: cleanIds }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.stamps)) {
        persistLocalVault(data.stamps);
        writeSyncedIds(data.stamps.map((s: SavedSealStamp) => s.id));
        return { stamps: data.stamps, synced: true };
      }
    }
  } catch {
    /* 로컬 삭제 유지 */
  }
  return { stamps: localNext, synced: false };
}
