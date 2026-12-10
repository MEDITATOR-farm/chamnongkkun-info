export interface SavedSealStamp {
  id: string;
  label: string;
  shape: string;
  aspect: number;
  dataUrl: string;
  savedAt: string;
}

const LEGACY_KEY = "chamnongkkun-my-seal-stamp-v1";
const VAULT_KEY = "chamnongkkun-stamp-vault-v2";
const MAX_STAMPS = 8;

export function loadStampVault(): SavedSealStamp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => x && x.dataUrl);
    }
    // 기존 단일 직인 자동 마이그레이션
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.dataUrl) {
        const migrated: SavedSealStamp = {
          id: `stamp-${Date.now()}`,
          label: legacy.label || "내 직인",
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
    // 최신 1번 직인을 레거시 키에도 동기화
    localStorage.setItem(LEGACY_KEY, JSON.stringify(item));
  } catch {
    // 용량 부족 시 오래된 항목을 줄여 재시도
    const trimmed = next.slice(0, 3);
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
