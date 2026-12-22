import Link from "next/link";

// 사이트 공통 푸터 (홈과 모든 하위 페이지에서 동일하게 모든 꼭지를 연결)
export default function SiteFooter() {
  return (
    <footer className="bg-primary text-white/90 pt-12 pb-24 md:py-20 px-6 border-t-8 border-secondary text-center md:text-left mt-14">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between gap-10 md:gap-12">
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

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 md:gap-12 mt-4 md:mt-0 w-full md:w-auto">
          <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
            <h4 className="t-kicker mb-3 md:mb-5 text-[#e8cbab]">농사 · 일상 · 시</h4>
            <ul className="space-y-0.5 t-caption font-medium">
              <li><Link href="/" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">홈</Link></li>
              <li><Link href="/diaries" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">농부일기</Link></li>
              <li><Link href="/daily" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">오늘의 일상</Link></li>
              <li><Link href="/farming" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">실질농사 · 매주 할 일</Link></li>
              <li><Link href="/#wisdom" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">오늘의 시 · 고전</Link></li>
              <li><Link href="/poems" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">지난 시 모음</Link></li>
            </ul>
          </div>

          <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
            <h4 className="t-kicker mb-3 md:mb-5 text-[#e8cbab]">소전 · 글씨</h4>
            <ul className="space-y-0.5 t-caption font-medium">
              <li><Link href="/signboards" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">현판과 글씨 이야기</Link></li>
              <li><Link href="/haru-sojeon" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">하루소전 · 소전체 81자</Link></li>
              <li><Link href="/sojeon-idiom" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거꾸로 소전 사자성어</Link></li>
              <li><Link href="/sojeon-keyboard" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">소전 한자 키보드</Link></li>
              <li><Link href="/sojeon-stamp" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">소전 전각 도장</Link></li>
            </ul>
          </div>

          <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
            <h4 className="t-kicker mb-3 md:mb-5 text-[#e8cbab]">거제 · 정보 · 가족</h4>
            <ul className="space-y-0.5 t-caption font-medium">
              <li><Link href="/#map" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제 맛집·명소 지도</Link></li>
              <li><Link href="/blog" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제 소식 · 블로그</Link></li>
              <li><Link href="/events" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제 행사 · 공연 일정</Link></li>
              <li><Link href="/tips" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">생활정보 센터</Link></li>
              <li><Link href="/apps" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">앱 놀이터</Link></li>
              <li><Link href="/about" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">참농꾼 소개</Link></li>
              <li><a href="https://smartstore.naver.com/chamnongkkun" target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">네이버 스토어 ↗</a></li>
            </ul>
          </div>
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
        <p>THE BEST GUIDE TO GEOJE ISLAND 🐬</p>
      </div>
    </footer>
  );
}
