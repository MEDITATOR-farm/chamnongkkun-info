// 참농꾼 사이트 공통 메뉴표 (단일 소스)
// PC 상단(NavLinks) · 모바일 하단 탭/전체메뉴 시트(MobileNav) · 푸터(SiteFooter)가
// 모두 이 파일을 참조합니다. 메뉴 순서·이름·아이콘·설명은 여기서만 고칩니다.
//
// 4개 그룹 순서 (개인 블로그 기준 — 자주 가는 곳 앞으로, 덜 찾는 곳 후면)
// 1. 기록·일상  2. 소전·서예  3. 거제·소식  4. 자료·소개

export interface SiteNavItem {
  name: string;
  href: string;
  icon: string;
  desc: string;
  /** 외부 링크(새 탭으로 열림) */
  external?: boolean;
}

export interface SiteNavGroup {
  id: string;
  name: string;
  items: SiteNavItem[];
}

export const SITE_NAV_GROUPS: SiteNavGroup[] = [
  {
    id: "record",
    name: "기록·일상",
    items: [
      { name: "농부일기", href: "/diaries", icon: "🌾", desc: "거제도 농장 현장 기록" },
      { name: "오늘의 일상", href: "/daily", icon: "📸", desc: "하루하루 사진 기록" },
      { name: "오늘의 시 · 고전", href: "/#wisdom", icon: "📖", desc: "시 · 사자성어 · 논어 · 도덕경" },
      { name: "지난 시 모음", href: "/poems", icon: "🕊️", desc: "차곡차곡 모아둔 시집" },
      { name: "영상 · 유튜브", href: "/videos", icon: "🎬", desc: "瞑想家 유튜브 영상 모아보기" },
    ],
  },
  {
    id: "sojeon",
    name: "소전·서예",
    items: [
      { name: "오늘의 천자문", href: "/cheonjamun", icon: "📜", desc: "평일 8자 소전 천자문" },
      { name: "현판이야기", href: "/signboards", icon: "🖌️", desc: "전국 현판과 서예 해설" },
      { name: "소전 한자 키보드", href: "/sojeon-keyboard", icon: "⌨️", desc: "해서→소전 입력·공유" },
      { name: "소전 전각 도장", href: "/sojeon-stamp", icon: "🏮", desc: "6종 전통 직인 만들기" },
      { name: "하루소전 81자", href: "/haru-sojeon", icon: "篆", desc: "기초 소전체 8단계 학습" },
      { name: "소전 사자성어", href: "/sojeon-idiom", icon: "四", desc: "거꾸로 사자성어 퀴즈" },
      { name: "궁금해결", href: "/curiosity", icon: "🧐", desc: "소전체·한자 궁금증 풀이" },
    ],
  },
  {
    id: "geoje",
    name: "거제·소식",
    items: [
      { name: "거제 소식", href: "/blog", icon: "📰", desc: "거제 생활 뉴스와 기록" },
      { name: "거제 행사", href: "/events", icon: "🎪", desc: "지역 축제와 문화 일정" },
      { name: "생활정보", href: "/tips", icon: "💡", desc: "보험·복지·지원금" },
      { name: "거제 지도", href: "/#map", icon: "🗺️", desc: "직접 가본 맛집·명소 지도" },
    ],
  },
  {
    id: "archive",
    name: "자료·소개",
    items: [
      { name: "실질농사", href: "/farming", icon: "🌱", desc: "매주 할 일 · 노지 시나리오" },
      { name: "앱 놀이터", href: "/apps", icon: "🧩", desc: "작은 앱 모음" },
      { name: "참농꾼 소개", href: "/about", icon: "🌿", desc: "농장과 주인장 이야기" },
      {
        name: "네이버 스토어",
        href: "https://smartstore.naver.com/chamnongkkun",
        icon: "↗",
        desc: "참농꾼 공식 스마트스토어",
        external: true,
      },
    ],
  },
];

function findNavItem(href: string): SiteNavItem {
  const found = SITE_NAV_GROUPS.flatMap((g) => g.items).find((item) => item.href === href);
  if (!found) throw new Error(`siteNav: unknown href ${href}`);
  return found;
}

// 모바일 하단 탭 5칸 중 4칸(나머지 1칸은 「전체메뉴」 시트 버튼).
// 라벨은 360px에서도 줄바꿈 없이 들어가도록 짧게 유지합니다.
export interface MobileTab {
  href: string;
  icon: string;
  label: string;
}

export const MOBILE_TABS: MobileTab[] = [
  { href: "/", icon: "🏡", label: "홈" },
  { href: "/diaries", icon: findNavItem("/diaries").icon, label: "농부일기" },
  { href: "/daily", icon: findNavItem("/daily").icon, label: "오늘일상" },
  { href: "/signboards", icon: findNavItem("/signboards").icon, label: "현판이야기" },
];

/** pathname이 해당 메뉴 항목과 일치하는지 (해시·외부 링크 제외) */
export function isNavItemActive(item: SiteNavItem, pathname: string): boolean {
  if (item.external || item.href.includes("#")) return false;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** 그룹 안의 항목 중 현재 pathname에 해당하는 것이 있는지 */
export function isNavGroupActive(group: SiteNavGroup, pathname: string): boolean {
  return group.items.some((item) => isNavItemActive(item, pathname));
}
