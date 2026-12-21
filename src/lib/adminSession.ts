// 관리자 로그인 세션(localStorage) 공용 도우미
// - /admin 로그인, 나의 일상 바로 올리기 모달과 같은 키(CHAMNONG_ADMIN_SESSION)를 씁니다.
// - 비공개(🔒 나만 보기) 글을 일반 화면에서도 관리자에게만 보여 줄 때 사용합니다.

export const ADMIN_SESSION_KEY = "CHAMNONG_ADMIN_SESSION";
export const ADMIN_HEADER = "x-admin-password";

/** 저장된 관리자 세션(30일)에서 비밀번호를 읽습니다. 만료·오류면 빈 문자열. */
export function readAdminPassword(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    if (parsed?.expires && Date.now() < parsed.expires && parsed?.pw) {
      return String(parsed.pw).trim();
    }
  } catch {
    /* ignore */
  }
  return "";
}

export function clearAdminSession() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

/** 서버(/api/admin/verify)에서 관리자 비밀번호를 확인합니다. */
export async function verifyAdminPassword(pw: string): Promise<boolean> {
  const trimmed = String(pw || "").trim();
  if (!trimmed) return false;
  const res = await fetch("/api/admin/verify", {
    method: "POST",
    headers: { [ADMIN_HEADER]: trimmed },
  });
  return res.ok;
}

/** 저장된 세션이 서버 검증을 통과하면 그 비밀번호를, 아니면 빈 문자열을 돌려줍니다. */
export async function resolveAdminPassword(): Promise<string> {
  const pw = readAdminPassword();
  if (!pw) return "";
  try {
    const ok = await verifyAdminPassword(pw);
    if (ok) return pw;
    clearAdminSession();
  } catch {
    /* 네트워크 오류 — 이번 요청에서는 비관리자로 취급 */
  }
  return "";
}

/** 관리자일 때만 x-admin-password 헤더를 붙입니다. */
export function contentFetchHeaders(adminPassword?: string): Record<string, string> {
  return adminPassword ? { [ADMIN_HEADER]: adminPassword } : {};
}

export const isPrivateItem = (item: any): boolean => !!item && item.isPrivate === true;
