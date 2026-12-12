// 홈 화면 내 앵커(#map, #wisdom, #diary, #daily-photo 등)로 이동할 때
// 1) 모바일 전체메뉴 시트의 overflow:hidden 잠금을 즉시 해제하고,
// 2) 상단 고정 헤더 높이(모바일 56px / PC 80px)를 정확히 빼서 제목이 가리지 않게 맞추며,
// 3) 위쪽 사진·지도가 늦게 펼쳐져 밀려나더라도(layout shift) 사용자가 직접 스크롤하지 않았다면
//    자동으로 정확한 섹션 시작점에 다시 맞춰 주는 유틸리티입니다.

export const PENDING_HASH_KEY = "chamnongkkun-pending-hash";

let cancelActiveSchedule: (() => void) | null = null;

function getHeaderOffsetPx(): number {
  if (typeof window === "undefined") return 72;
  // SiteHeader: h-14 (56px) on mobile, sm:h-20 (80px) on >= 640px
  return window.innerWidth < 640 ? 64 : 88;
}

export function scrollToAnchorId(rawId: string, smooth = true): boolean {
  if (typeof window === "undefined") return false;
  const id = rawId.replace(/^#/, "").trim();
  if (!id) return false;

  // 모바일 전체메뉴 시트가 닫히는 직후 남아있을 수 있는 body 스크롤 잠금 즉시 해제
  if (document.body.style.overflow === "hidden") {
    document.body.style.overflow = "";
  }

  const el = document.getElementById(id);
  if (!el) return false;

  const offset = getHeaderOffsetPx();
  const rect = el.getBoundingClientRect();
  const targetTop = Math.max(0, Math.round(rect.top + window.scrollY - offset));
  window.scrollTo({ top: targetTop, behavior: smooth ? "smooth" : "auto" });
  return true;
}

export function scheduleAccurateHashScroll(rawId: string): void {
  if (typeof window === "undefined") return;
  const id = rawId.replace(/^#/, "").trim();
  if (!id) return;

  if (cancelActiveSchedule) {
    cancelActiveSchedule();
    cancelActiveSchedule = null;
  }

  let cancelled = false;
  const timers: number[] = [];

  const cleanup = () => {
    cancelled = true;
    timers.forEach((t) => window.clearTimeout(t));
    window.removeEventListener("touchstart", onUserInteract);
    window.removeEventListener("wheel", onUserInteract);
    window.removeEventListener("keydown", onUserInteract);
    if (cancelActiveSchedule === cleanup) cancelActiveSchedule = null;
  };

  // 사용자가 직접 화면을 만지거나 휠을 돌리면 자동 재보정을 즉시 중단
  const onUserInteract = () => {
    cleanup();
  };

  cancelActiveSchedule = cleanup;
  window.addEventListener("touchstart", onUserInteract, { passive: true });
  window.addEventListener("wheel", onUserInteract, { passive: true });
  window.addEventListener("keydown", onUserInteract, { passive: true });

  // 1차: 다음 프레임에 즉시 이동 (시트 닫힘 & DOM 렌더 직후)
  window.requestAnimationFrame(() => {
    if (cancelled) return;
    scrollToAnchorId(id, true);
  });

  // 2~4차: 위쪽 사진·갤러리·지도가 늦게 펼쳐지며 밀린 경우에만 조용히 재보정
  const checkDelays = [180, 480, 950];
  checkDelays.forEach((delay, idx) => {
    const t = window.setTimeout(() => {
      if (cancelled) return;
      const el = document.getElementById(id);
      if (!el) return;
      const offset = getHeaderOffsetPx();
      const diff = Math.abs(el.getBoundingClientRect().top - offset);
      if (diff > 20) {
        scrollToAnchorId(id, idx === 0);
      }
      if (idx === checkDelays.length - 1) {
        cleanup();
      }
    }, delay);
    timers.push(t);
  });
}

export function markPendingHashScroll(rawId: string): void {
  if (typeof window === "undefined") return;
  const id = rawId.replace(/^#/, "").trim();
  if (!id) return;
  try {
    sessionStorage.setItem(PENDING_HASH_KEY, id);
  } catch {
    /* ignore */
  }
}

export function consumePendingHashScroll(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const val = sessionStorage.getItem(PENDING_HASH_KEY);
    if (val) sessionStorage.removeItem(PENDING_HASH_KEY);
    return val;
  } catch {
    return null;
  }
}
