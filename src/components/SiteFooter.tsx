import Link from "next/link";
import { SITE_NAV_GROUPS } from "@/lib/siteNav";

// 사이트 공통 푸터 — /admin을 뺀 모든 공개 페이지 맨 아래에 GlobalFooter로 한 번만 렌더링합니다.
// 메뉴는 공통 메뉴표(src/lib/siteNav.ts)의 4개 그룹을 그대로 씁니다.
// 2026-12-23 사용자 지시("심플하게 해서 디자인")로 브랜드 소개는 한 줄·링크 간격은 촘촘하게 줄였습니다.
export default function SiteFooter() {
  return (
    <footer className="bg-primary text-white/90 border-t-2 border-secondary pt-8 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:py-10 px-6">
      <div className="max-w-6xl mx-auto">
        {/* 브랜드 한 줄 */}
        <div className="flex flex-col md:flex-row md:items-baseline md:justify-between gap-1 md:gap-6">
          <h2 className="t-h3 text-white">참농꾼</h2>
          <p className="t-caption text-white/70">거제의 삶과 서예, 농사를 기록하는 개인 블로그</p>
        </div>

        {/* 4개 그룹 링크 */}
        <div className="mt-5 md:mt-6 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5 md:gap-y-6">
          {SITE_NAV_GROUPS.map((group) => (
            <div key={group.id}>
              <h3 className="t-kicker mb-1 text-[#e8cbab]">{group.name}</h3>
              <ul className="t-caption font-medium">
                {group.items.map((item) => {
                  const linkClass =
                    "inline-flex items-center min-h-[40px] md:min-h-[28px] py-0.5 hover:text-secondary transition-colors";
                  return (
                    <li key={item.href}>
                      {item.external ? (
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={linkClass}
                        >
                          {item.name} ↗
                        </a>
                      ) : (
                        <Link href={item.href} className={linkClass}>
                          {item.name}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* 하단 카피라이트 바 */}
        <div className="mt-5 md:mt-7 pt-3 md:pt-4 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-1 md:gap-4 t-meta font-semibold text-white/70 md:pr-14">
          <p className="text-white/80">© 2026 참농꾼</p>
          <div className="flex items-center gap-2">
            <Link href="/privacy" className="inline-flex items-center min-h-[36px] md:min-h-[24px] hover:text-secondary transition-colors">
              개인정보처리방침
            </Link>
            <span className="text-white/25" aria-hidden="true">·</span>
            <Link href="/terms" className="inline-flex items-center min-h-[36px] md:min-h-[24px] hover:text-secondary transition-colors">
              이용약관
            </Link>
            <span className="text-white/25" aria-hidden="true">·</span>
            <Link
              href="/admin"
              rel="nofollow"
              className="inline-flex items-center min-h-[36px] md:min-h-[24px] text-white/55 hover:text-secondary transition-colors"
            >
              관리자
            </Link>
          </div>
          <p className="uppercase tracking-[0.14em] font-bold text-white/65">
            CHAMNONGKKUN · PERSONAL ARCHIVE
          </p>
        </div>
      </div>
    </footer>
  );
}
