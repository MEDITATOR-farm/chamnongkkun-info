import Link from "next/link";
import { SITE_NAV_GROUPS } from "@/lib/siteNav";

// 사이트 공통 푸터 (홈과 모든 하위 페이지에서 동일하게 모든 꼭지를 연결)
// 메뉴는 공통 메뉴표(src/lib/siteNav.ts)의 4개 그룹을 그대로 씁니다.
export default function SiteFooter() {
  return (
    <footer className="bg-primary text-white/90 pt-12 pb-24 md:py-20 px-6 border-t-8 border-secondary text-center md:text-left mt-14">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-sm mx-auto md:mx-0">
          <h2 className="t-h2 mb-3 md:mb-4">참농꾼</h2>
          <p className="t-body text-white/80 font-serif md:text-lg">
            &quot;자연과 함께 숨 쉬고, <br />
            정직한 땀방울로 거제의 삶을 기록합니다.&quot;
          </p>
          <p className="mt-3 t-caption text-white/65">
            우리는 매일의 기록을 통해 <br />
            누적된 신뢰의 가치를 믿습니다.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8 md:gap-10">
          {SITE_NAV_GROUPS.map((group) => (
            <div key={group.id} className="border-t border-white/10 pt-5">
              <h4 className="t-kicker mb-2 md:mb-4 text-[#e8cbab]">{group.name}</h4>
              <ul className="space-y-0.5 t-caption font-medium">
                {group.items.map((item) =>
                  item.external ? (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors"
                      >
                        {item.name} ↗
                      </a>
                    </li>
                  ) : (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors"
                      >
                        {item.name}
                      </Link>
                    </li>
                  )
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="max-w-6xl mx-auto mt-10 md:mt-16 pt-6 md:pt-10 md:pr-14 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-3 t-meta uppercase tracking-[0.14em] font-bold text-white/75">
        <p>© 2026 CHAMNONGKKUN INFO. ALL RIGHTS RESERVED.</p>
        <div className="flex items-center gap-4 normal-case tracking-normal t-meta font-semibold text-white/70">
          <Link href="/privacy" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">개인정보처리방침</Link>
          <span className="text-white/20">·</span>
          <Link href="/terms" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">이용약관</Link>
          <span className="text-white/20">·</span>
          <Link href="/admin" rel="nofollow" className="inline-flex items-center min-h-[44px] text-white/40 hover:text-secondary transition-colors">관리자</Link>
        </div>
        <p>CHAMNONGKKUN · PERSONAL ARCHIVE</p>
      </div>
    </footer>
  );
}
