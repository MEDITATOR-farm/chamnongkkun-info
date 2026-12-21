// PC ↔ 모바일 양방향 소전 한자 키보드 작품·필기장 저장소
// - 로컬(localStorage)에 즉시 저장되고, Cloudflare Pages KV(/api/keyboard-notes)와 자동 동기화됩니다.
// - 소전 도장(직인함)과 동일한 공유 코드(기본값: chamnongkkun)를 함께 사용합니다.

import { getStampSyncCode, setStampSyncCode, type SealKind } from "./stampVault";
import { ADMIN_HEADER, readAdminPassword } from "./adminSession";

// 저장된 관리자 세션의 비밀번호를 x-admin-password 헤더로 붙입니다. (쓰기·삭제는 관리자만)
function adminHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const pw = readAdminPassword();
  return pw ? { ...extra, [ADMIN_HEADER]: pw } : extra;
}

export type SealGroupKey = "main" | "head" | "leisure" | "opp";
export type SealItemKey = SealKind | "default";

export interface SealPosCoord {
  x: number; // 0 ~ 1 (족자 가로 대비 중심 비율)
  y: number; // 0 ~ 1 (족자 세로 대비 중심 비율)
}

export interface KeyboardNoteConfig {
  viewMode: "seal" | "both" | "kaishu";
  writingDir: "horizontal" | "vertical";
  paperBg: "hanji" | "white" | "transparent";
  frameStyle: "scroll" | "plaque" | "plain";
  inkTone: "ink" | "seal-red";
  glyphSize: number;
  exportSize: "compact" | "medium" | "large";
  scrollWidthPct: number;
  showKaishuSubtitle: boolean;
  showCommentary: boolean;
  commentaryText: string;
  commentaryScalePct?: number;
  stampEnabled: boolean;
  sealSlots: Record<SealKind, string>;
  stampPosition: "auto" | "br" | "bl" | "tr" | "below";
  stampSize: "xs" | "sm" | "md" | "lg";
  stampScalePct?: number;
  sealPositions?: Partial<Record<SealGroupKey, SealPosCoord>>;
  sealGroupScales?: Partial<Record<SealGroupKey, number>>;
  sealItemPositions?: Partial<Record<SealItemKey, SealPosCoord>>;
  sealItemScales?: Partial<Record<SealItemKey, number>>;
  colophonText: string;
}

export interface SavedKeyboardNote {
  id: string;
  title: string;
  text: string;
  savedAt?: string;
  updatedAt: string;
  config?: KeyboardNoteConfig;
}

export const NOTES_STORAGE_KEY = "sojeon-keyboard-notes-v1";
const SYNCED_NOTE_IDS_KEY = "chamnongkkun-notes-synced-ids-v1";
const MAX_NOTES = 30;
const API_BASE = "/api/keyboard-notes";

export { getStampSyncCode as getNotesSyncCode, setStampSyncCode as setNotesSyncCode };

export function formatNoteDateLabel(raw?: string): string {
  if (!raw) return "";
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return raw;
  return new Date(ms).toLocaleDateString("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getSyncedNoteIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(SYNCED_NOTE_IDS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function saveSyncedNoteIds(list: SavedKeyboardNote[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SYNCED_NOTE_IDS_KEY, JSON.stringify(list.map((n) => n.id)));
  } catch {
    /* ignore */
  }
}

export function loadKeyboardNotes(): SavedKeyboardNote[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedKeyboardNote =>
        Boolean(item && typeof item.id === "string" && typeof item.text === "string")
    );
  } catch {
    return [];
  }
}

export function saveKeyboardNotesLocal(list: SavedKeyboardNote[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_NOTES)));
  } catch {
    /* 용량 초과 등 무시 */
  }
}

export function upsertKeyboardNoteLocal(
  entry: { title: string; text: string; config?: KeyboardNoteConfig },
  existingId?: string | null
): { item: SavedKeyboardNote; list: SavedKeyboardNote[] } {
  const current = loadKeyboardNotes();
  const nowIso = new Date().toISOString();
  const existing = existingId ? current.find((n) => n.id === existingId) : undefined;

  const item: SavedKeyboardNote = {
    id: existing ? existing.id : `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: entry.title,
    text: entry.text,
    savedAt: existing?.savedAt || nowIso,
    updatedAt: nowIso,
    config: entry.config,
  };

  const next = [item, ...current.filter((n) => n.id !== item.id)].slice(0, MAX_NOTES);
  saveKeyboardNotesLocal(next);
  return { item, list: next };
}

export function removeKeyboardNoteLocal(id: string): SavedKeyboardNote[] {
  const next = loadKeyboardNotes().filter((n) => n.id !== id);
  saveKeyboardNotesLocal(next);
  return next;
}

// PC ↔ 모바일 양방향 동기화
// - 로컬에만 있던 미동기화 작품은 클라우드로 자동 병합
// - 다른 기기에서 삭제된 작품은 되살아나지 않게 정리
export async function syncKeyboardNotesWithCloud(
  customCode?: string
): Promise<{ notes: SavedKeyboardNote[]; synced: boolean; code: string }> {
  const code = customCode ? setStampSyncCode(customCode) : getStampSyncCode();
  const local = loadKeyboardNotes();
  const prevSyncedIds = getSyncedNoteIds();

  try {
    const res = await fetch(`${API_BASE}?code=${encodeURIComponent(code)}`, {
      method: "GET",
      cache: "no-store",
    });
    if (!res.ok) return { notes: local, synced: false, code };
    const data = await res.json();
    const remote: SavedKeyboardNote[] = Array.isArray(data.notes) ? data.notes : [];
    const remoteIds = new Set(remote.map((n) => n.id));

    const unsyncedLocal = local.filter((n) => !remoteIds.has(n.id) && !prevSyncedIds.has(n.id));

    if (unsyncedLocal.length > 0) {
      const mergeRes = await fetch(API_BASE, {
        method: "POST",
        headers: adminHeaders({ "content-type": "application/json" }),
        body: JSON.stringify({ code, mode: "merge", notes: unsyncedLocal }),
      });
      if (mergeRes.ok) {
        const mergeData = await mergeRes.json();
        const merged: SavedKeyboardNote[] = Array.isArray(mergeData.notes) ? mergeData.notes : remote;
        saveKeyboardNotesLocal(merged);
        saveSyncedNoteIds(merged);
        return { notes: merged, synced: true, code };
      }
      // 병합 거부(로그아웃 상태의 쓰기 차단 등) — 이 기기의 작품을 잃지 않도록 로컬 목록을 그대로 둡니다.
      return { notes: local, synced: false, code };
    }

    saveKeyboardNotesLocal(remote);
    saveSyncedNoteIds(remote);
    return { notes: remote, synced: true, code };
  } catch {
    return { notes: local, synced: false, code };
  }
}

export async function saveKeyboardNoteToCloudAndLocal(
  entry: { title: string; text: string; config?: KeyboardNoteConfig },
  existingId?: string | null
): Promise<{ item: SavedKeyboardNote; list: SavedKeyboardNote[]; synced: boolean }> {
  const { item, list } = upsertKeyboardNoteLocal(entry, existingId);
  const code = getStampSyncCode();

  try {
    const res = await fetch(API_BASE, {
      method: "POST",
      headers: adminHeaders({ "content-type": "application/json" }),
      body: JSON.stringify({ code, note: item }),
    });
    if (!res.ok) return { item, list, synced: false };
    const data = await res.json();
    const remote: SavedKeyboardNote[] = Array.isArray(data.notes) ? data.notes : list;
    saveKeyboardNotesLocal(remote);
    saveSyncedNoteIds(remote);
    return { item: data.note || item, list: remote, synced: true };
  } catch {
    return { item, list, synced: false };
  }
}

export async function deleteKeyboardNoteFromCloudAndLocal(
  id: string
): Promise<{ list: SavedKeyboardNote[]; synced: boolean }> {
  const localNext = removeKeyboardNoteLocal(id);
  const code = getStampSyncCode();

  try {
    const res = await fetch(
      `${API_BASE}?code=${encodeURIComponent(code)}&id=${encodeURIComponent(id)}`,
      { method: "DELETE", headers: adminHeaders() }
    );
    if (!res.ok) return { list: localNext, synced: false };
    const data = await res.json();
    const remote: SavedKeyboardNote[] = Array.isArray(data.notes) ? data.notes : localNext;
    saveKeyboardNotesLocal(remote);
    saveSyncedNoteIds(remote);
    return { list: remote, synced: true };
  } catch {
    return { list: localNext, synced: false };
  }
}
