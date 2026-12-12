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
import SiteFooter from "@/components/SiteFooter";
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

          {/* 메인 타이틀: 화면 폭에 맞춰 자동 조절되는 명조체 */}
          <h1 className="font-serif mb-5 sm:mb-6 leading-[1.3] tracking-tight">
            <span className="block text-[clamp(15px,4.2vw,38px)] text-foreground/65 font-normal mb-1.5 sm:mb-2"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif", letterSpacing: "0.04em" }}
            >
              자급자족을 꿈꾸는
            </span>
            <span className="block text-[clamp(28px,8.6vw,68px)] font-black text-foreground"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif" }}
            >
              "게으른 농부"의{" "}
            </span>
            <span className="block text-[clamp(17px,4.8vw,30px)] text-primary font-normal mt-2 sm:mt-3"
              style={{ fontFamily: "var(--font-nanum-myeongjo), serif", letterSpacing: "0.02em" }}
            >
              삶의 이야기
            </span>
          </h1>

          <p className="text-[0.95rem] sm:text-lg text-foreground/70 max-w-xl mx-auto mb-7 sm:mb-10 leading-[1.85] sm:leading-[2] font-medium"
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
        <section id="diary" className="mb-16 sm:mb-24 pt-2 sm:pt-6 scroll-mt-16 sm:scroll-mt-24">
          <SectionHeader 
            title="게으른 농부의 게으른 시간들.." 
            subtitle="THE CHRONICLE" 
            icon="🌿" 
          />
          <div className="reveal-up reveal-delay-1">
            <FarmGallery diaries={diaries} initialLimit={4} />
          </div>
        </section>

        {/* ② 오늘의 일상 (독립 섹션 · 최신 일상 사진 + 지난 일상 모아보기 연결) */}
        {photos && photos.length > 0 && (
          <section id="daily-photo" className="mb-16 sm:mb-24 pt-2 sm:pt-6 scroll-mt-16 sm:scroll-mt-24">
            <div className="max-w-3xl mx-auto">
              <div className="flex items-end justify-between gap-4 mb-2">
                <SectionHeader
                  title="오늘의 일상"
                  subtitle="DAILY MOMENTS"
                  icon="📸"
                />
                <Link
                  href="/daily"
                  className="mb-10 shrink-0 inline-flex items-center gap-1 min-h-[44px] px-4 rounded-full bg-primary/5 hover:bg-primary/10 text-primary text-xs sm:text-sm font-bold transition-colors"
                >
                  <span>지난 일상 보기</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
              <GlassCard className="!p-0 overflow-hidden border border-primary/10 reveal-up">
                <DailyPhotoClient photos={photos} />
              </GlassCard>
            </div>
          </section>
        )}

        {/* ③ 거제 마스터 가이드 (Maps) */}
        <section id="map" className="mb-16 sm:mb-24 pt-2 sm:pt-6 scroll-mt-16 sm:scroll-mt-24">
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

        {/* ④ 오늘의 인사이트 (시 · 사자성어 · 논어 · 도덕경) */}
        <section id="wisdom" className="pt-2 sm:pt-6 scroll-mt-16 sm:scroll-mt-24">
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
            </div>
          </div>

          {/* 고전 세 카드는 세 칸으로 나누어 보여야 해서, 시 카드보다 조금 넓은 축(최대 1024px)을 씁니다. */}
          <div className="max-w-5xl mx-auto mt-8 reveal-up reveal-delay-3">
            <DailyClassics idioms={idioms365} analects={analects} daodejing={daodejing} />

            <p className="mt-4 text-center text-[12px] font-semibold tracking-[0.08em] text-foreground/70">
              사자성어 · 논어 · 도덕경은 매일 새벽 5시에 다음 글로 바뀝니다.
            </p>
          </div>
        </section>

      </main>

      {/* ── 공통 푸터 ── */}
      <SiteFooter />

      <ScrollToTop />
    </div>
  );
}
