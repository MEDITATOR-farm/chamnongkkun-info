import Link from "next/link";
import type { Metadata } from "next";
import { NavLinks, GlassCard, SectionHeader } from "@/components/GlassCard";
import fs from "fs";
import path from "path";
import MapLoader from "@/components/MapLoader";
import SpotMapLoader from "@/components/SpotMapLoader";
import FarmGallery from "@/components/FarmGallery";
import DailyClassics from "@/components/DailyClassics";
import DailyPoemClient from "@/components/DailyPoemClient";
import DailyPhotoClient from "@/components/DailyPhotoClient";
import { WeatherWidgetCompact } from "@/components/WeatherWidget";
import ScrollToTop from "@/components/ScrollToTop";

function readJson(filePath: string, fallback: any = []) {
  if (!fs.existsSync(filePath)) return fallback;
  try { return JSON.parse(fs.readFileSync(filePath, "utf-8")); } catch { return fallback; }
}

// 홈은 사이트의 대표 페이지이므로 canonical을 자기 주소로 둡니다.
export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};


export default function Home() {
  let diaries = readJson(path.join(process.cwd(), "public/data/diaries.json"));
  diaries = diaries.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  const poems = readJson(path.join(process.cwd(), "public/data/poems.json"));
  const photos = readJson(path.join(process.cwd(), "public/data/photos.json"));
  const idioms365 = readJson(path.join(process.cwd(), "public/data/idioms-365.json"));
  const analects = readJson(path.join(process.cwd(), "public/data/analects.json"));
  const daodejing = readJson(path.join(process.cwd(), "public/data/daodejing.json"));

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      
      {/* ── 네비게이션 ── */}
      <nav className="fixed top-0 inset-x-0 z-50 h-14 sm:h-20 px-4 sm:px-6 md:px-12 flex items-center justify-between bg-background/98 md:bg-background/90 backdrop-blur-xl border-b border-primary/10 md:border-primary/5">
        <Link href="/" className="flex items-center gap-3 group min-h-[44px]">
          <img src="/logo-128.webp" alt="참농꾼 로고" width={128} height={128} className="h-7 sm:h-10 w-auto object-contain transition-transform group-hover:scale-110 duration-300" />
          <span className="text-xl font-serif font-black tracking-tighter text-foreground group-hover:text-primary transition-colors">참농꾼</span>
        </Link>
        <div className="flex items-center gap-2.5 sm:gap-4">
          <NavLinks />
          <WeatherWidgetCompact />
          <Link 
            href="/admin" 
            className="w-11 h-11 -mr-1 md:mr-0 md:w-10 md:h-10 rounded-full bg-primary/5 border border-primary/10 flex items-center justify-center hover:bg-primary/10 transition-all group"
            title="관리자 모드"
          >
            <span className="text-lg group-hover:rotate-45 transition-transform duration-300">⚙️</span>
          </Link>
        </div>
      </nav>

      {/* ── 히어로 ── */}
      <header className="relative pt-24 pb-12 sm:pt-36 sm:pb-20 px-5 sm:px-6 overflow-hidden">
        {/* 히어로 배경 이미지 */}
        <div className="absolute inset-0 z-0 scale-105 opacity-20">
          <img 
            src="/images/header-bg.png" 
            alt="Nature Background" 
            className="w-full h-full object-cover blur-[2px]" 
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background z-1"></div>

        <div className="relative z-10 max-w-4xl mx-auto text-center reveal-up">
          <span className="inline-block px-4 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-bold tracking-widest mb-6 sm:mb-8 uppercase">
            ESTABLISHED 2024 · 거제도 참농꾼
          </span>

          {/* 메인 타이틀: 나눔명조체 감성 폰트 */}
          <h1 className="font-serif mb-6 leading-[1.3] tracking-tight">
            <span className="block text-[clamp(17px,5vw,44px)] text-foreground/65 font-normal mb-2"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif", letterSpacing: "0.05em" }}
            >
              자급자족을 꿈꾸는
            </span>
            <span className="block text-[clamp(34px,11vw,72px)] font-black text-foreground"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
            >
              "게으른 농부"의{" "}
            </span>
            <span className="block text-[clamp(20px,5.9vw,32px)] text-primary font-normal mt-3"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif", letterSpacing: "0.03em" }}
            >
              삶의 이야기
            </span>
          </h1>

          <p className="text-[15px] sm:text-lg text-foreground/70 max-w-xl mx-auto mb-8 sm:mb-10 leading-[1.9] sm:leading-[2] font-medium"
            style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
          >
            거제도 한쪽에서 땅 파고 씨 뿌리고 사는 농부입니다. <br />
            별거 없는 하루하루를 그냥 기록합니다.
          </p>
          <a href="#diary" className="inline-flex items-center gap-2 min-h-[44px] px-2 text-sm font-bold text-primary hover:text-primary/80 transition-colors">
            <span>기록 살펴보기</span>
            <span className="animate-bounce">↓</span>
          </a>
        </div>
      </header>

      {/* ── 메인 콘텐츠 ── */}
      <main className="max-w-6xl mx-auto px-5 sm:px-6 pb-16 sm:pb-24">
        
        {/* ① 농부일기 & 현장소식 (Timeline · 최신 4건만 먼저 노출) */}
        <section id="diary" className="mb-16 sm:mb-24 pt-2 sm:pt-6 scroll-mt-20">
          <SectionHeader 
            title="게으른 농부의 게으른 시간들.." 
            subtitle="THE CHRONICLE" 
            icon="🌿" 
          />
          <div className="reveal-up reveal-delay-1">
            <FarmGallery diaries={diaries} initialLimit={4} />
          </div>
        </section>

        {/* ② 거제 마스터 가이드 (Maps) */}
        <section id="map" className="mb-16 sm:mb-24 pt-2 sm:pt-6 scroll-mt-20">
          <SectionHeader 
            title="거제의 숨은 보석" 
            subtitle="CURATED MAP" 
            icon="📍" 
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 reveal-up reveal-delay-2">
            <GlassCard className="!p-0 overflow-hidden border-2 border-primary/5">
              <div className="p-6 border-b border-primary/5 bg-primary/5">
                <h3 className="font-serif font-bold text-xl flex items-center gap-2">🍽️ 현지인 추천 맛집</h3>
                <p className="text-sm text-foreground/70 mt-1">직접 먹어보고 엄선한 맛집 지도입니다.</p>
              </div>
              <MapLoader />
            </GlassCard>
            <GlassCard className="!p-0 overflow-hidden border-2 border-primary/5">
              <div className="p-6 border-b border-primary/5 bg-primary/5">
                <h3 className="font-serif font-bold text-xl flex items-center gap-2">🏞️ 테마별 여행 코스</h3>
                <p className="text-sm text-foreground/70 mt-1">거제의 숨겨진 명소들을 안내합니다.</p>
              </div>
              <SpotMapLoader />
            </GlassCard>
          </div>
        </section>

        {/* ③ 오늘의 인사이트 (시 · 사자성어 · 논어 · 도덕경) */}
        <section id="wisdom" className="pt-2 sm:pt-6 scroll-mt-20">
          {/* 카드 폭(최대 768px)을 1104px 컨테이너 가운데에 두어 오른쪽만 비어 보이지 않게 합니다.
              제목도 같은 가운데 축에 두어 카드 좌측선과 어긋나지 않게 맞춥니다. */}
          <div className="max-w-3xl mx-auto">
            <SectionHeader 
              title="오늘의 인사이트" 
              subtitle="DAILY CLASSICS" 
              icon="✨" 
            />
            <div className="space-y-8 reveal-up reveal-delay-3">
              <GlassCard className="!p-0 overflow-hidden border border-primary/10">
                <DailyPoemClient poems={poems} />
              </GlassCard>

              {photos && photos.length > 0 && (
                <div id="daily-photo" className="scroll-mt-24">
                  <GlassCard className="!p-0 overflow-hidden border border-primary/10 reveal-up">
                    <div className="p-5 border-b border-primary/5 bg-primary/5">
                      <h3 className="font-serif font-bold text-lg flex items-center gap-2 text-foreground/80">📸 나의 일상</h3>
                    </div>
                    <DailyPhotoClient photos={photos} />
                  </GlassCard>
                </div>
              )}
            </div>
          </div>

          {/* 고전 세 카드는 세 칸으로 나누어 보여야 해서, 시·사진 카드보다 조금 넓은 축(최대 1024px)을 씁니다. */}
          <div className="max-w-5xl mx-auto mt-8 reveal-up reveal-delay-3">
            <DailyClassics idioms={idioms365} analects={analects} daodejing={daodejing} />

            <p className="mt-4 text-center text-[12px] font-semibold tracking-[0.08em] text-foreground/70">
              사자성어 · 논어 · 도덕경은 매일 새벽 5시에 다음 글로 바뀝니다.
            </p>
          </div>
        </section>

      </main>

      {/* ── 푸터 ── */}
      <footer className="bg-primary text-white/90 pt-12 pb-24 md:py-20 px-6 border-t-8 border-secondary text-center md:text-left">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between gap-10 md:gap-12">
          
          <div className="max-w-sm mx-auto md:mx-0">
            <h2 className="text-2xl md:text-3xl font-serif font-bold mb-3 md:mb-4">참농꾼</h2>
            <p className="text-white/80 leading-relaxed font-serif text-base md:text-lg">
              "자연과 함께 숨 쉬고, <br />
              정직한 땀방울로 거제의 삶을 기록합니다."
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 md:gap-12 mt-6 md:mt-0 w-full md:w-auto">
            <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
              <h4 className="font-bold mb-4 md:mb-6 text-[#e8cbab] uppercase tracking-widest text-xs">Menu</h4>
              <ul className="space-y-0.5 text-sm font-medium">
                <li><a href="/" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">홈</a></li>
                <li><a href="/farming" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">실질농사 · 매주 할 일</a></li>
                <li><a href="/#map" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제지도</a></li>
                <li><a href="/#wisdom" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">지혜/인사이트</a></li>
                <li><a href="/signboards" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">현판과 글씨 이야기</a></li>
                <li><a href="/haru-sojeon" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">하루소전 · 소전체 81자</a></li>
                <li><a href="/sojeon-idiom" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거꾸로 소전 사자성어</a></li>
                <li><a href="/blog" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제 소식 · 블로그</a></li>
                <li><a href="/events" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">거제 행사 · 공연 일정</a></li>
              </ul>
            </div>
            <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
              <h4 className="font-bold mb-4 md:mb-6 text-[#e8cbab] uppercase tracking-widest text-xs">Family</h4>
              <ul className="space-y-0.5 text-sm font-medium">
                <li><a href="https://smartstore.naver.com/chamnongkkun" target="_blank" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">네이버 스토어</a></li>
                <li><a href="/about" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">참농꾼 소개</a></li>
              </ul>
            </div>
            <div className="border-t border-white/10 md:border-none pt-6 md:pt-0">
              <h4 className="font-bold mb-4 md:mb-6 text-[#e8cbab] uppercase tracking-widest text-xs">Philosophy</h4>
              <p className="text-xs text-white/70 leading-loose">
                우리는 매일의 기록을 통해 <br />
                누적된 신뢰의 가치를 믿습니다.
              </p>
            </div>
          </div>
          
        </div>
        
        <div className="max-w-6xl mx-auto mt-12 md:mt-20 pt-8 md:pt-10 md:pr-14 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-3 text-[12px] uppercase tracking-widest font-bold text-white/75">
          <p>© 2026 CHAMNONGKKUN INFO. ALL RIGHTS RESERVED.</p>
          <div className="flex items-center gap-4 normal-case tracking-normal text-[12px] font-semibold text-white/70">
            <a href="/privacy" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">개인정보처리방침</a>
            <span className="text-white/20">·</span>
            <a href="/terms" className="inline-flex items-center min-h-[44px] hover:text-secondary transition-colors">이용약관</a>
          </div>
          <p>THE BEST GUIDE TO GEOJE ISLAND 🐬</p>
        </div>
      </footer>

      <ScrollToTop />
    </div>
  );
}
