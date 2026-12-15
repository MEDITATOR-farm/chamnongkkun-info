import fs from "fs";
import path from "path";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import PublicNoticesSection, { PublicNoticesData } from "@/components/PublicNoticesSection";

function loadPublicNotices(): PublicNoticesData {
  const filePath = path.join(process.cwd(), "public/data/public-notices.json");
  if (!fs.existsSync(filePath)) return { notices: [] };
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return { notices: [] };
  }
}

const categories = [
  {
    icon: "🏠",
    title: "거제 부동산 시세",
    desc: "거제시 주요 지역의 아파트, 상가, 토지 실거래가 및 최신 부동산 동향을 확인하세요.",
    tag: "부동산",
    color: "#e8f4fd",
    tagColor: "#1a73e8",
    href: "/realestate",
  },
  {
    icon: "💰",
    title: "청년 지원금 총정리",
    desc: "사회에 첫발을 내딛는 거제 청년들을 위한 정부와 시의 다양한 지원금 혜택을 모았습니다.",
    tag: "지원금",
    color: "#fef3e2",
    tagColor: "#e37400",
    href: "/support/youth",
  },
  {
    icon: "🌾",
    title: "농업직불금 신청",
    desc: "2026년 공익직불금 신청 기간부터 자격 요건, 준수 사항까지 꼼꼼하게 안내해 드립니다.",
    tag: "농업",
    color: "#e6f4ea",
    tagColor: "#1e8e3e",
    href: "/support/farm",
  },
  {
    icon: "🏡",
    title: "귀농귀촌 지원금",
    desc: "거제로의 새로운 도전을 꿈꾸는 귀농귀촌인을 위한 정착 자금 및 주택 수리비 지원 가이드입니다.",
    tag: "귀농",
    color: "#fce8e6",
    tagColor: "#c5221f",
    href: "/support/return-farm",
  },
  {
    icon: "🏥",
    title: "건강보험료 절감",
    desc: "지역가입자 보험료 부과 기준 개편안과 보험료를 줄일 수 있는 합법적인 꿀팁을 정리했습니다.",
    tag: "절약",
    color: "#f3e8fd",
    tagColor: "#7b1fa2",
    href: "/tips/insurance",
  },
  {
    icon: "📋",
    title: "거제시 복지 혜택",
    desc: "아이부터 어르신까지, 거제시민이라면 누구나 누릴 수 있는 풍성한 복지 서비스를 확인하세요.",
    tag: "복지",
    color: "#e8f5e9",
    tagColor: "#2e7d32",
    href: "/welfare",
  },
];

export default function TipsHubPage() {
  const publicNotices = loadPublicNotices();

  return (
    <div className="min-h-screen bg-background px-4 pt-[76px] pb-12 sm:pt-[112px]">
      <SiteHeader />
      <div style={{ maxWidth: "900px", margin: "0 auto" }}>
        {/* 헤더 */}
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
        >
          ← 홈으로 돌아가기
        </Link>
        <PageHeader
          kicker="Life Info"
          title={<>알면 돈이 되는 <span className="text-primary">정보 센터</span></>}
          icon="💡"
        >
          거제 생활의 품격을 높여주는 핵심 혜택들을 모두 모았습니다.
        </PageHeader>

        {/* 🔥 2027년 예산 확대 · 달라지는 제도 특집 홍보 배너 */}
        <Link href="/tips/2027-benefits" className="block group mb-6 sm:mb-8">
          <div className="relative overflow-hidden rounded-3xl bg-primary text-white p-5 sm:p-7 shadow-lg shadow-primary/15 border border-primary/20 transition-transform duration-200 group-hover:-translate-y-0.5">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-300 text-[#2b2114] text-xs font-black tracking-wide">
                🔥 2027 신년 특집 · 미리 챙기는 혜택
              </span>
              <span className="text-xs font-bold text-white/80">
                국회 확정 예산 기준
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-serif font-black leading-snug tracking-tight">
              2027년 예산 확대! 달라지는 제도와 혜택 총정리
            </h2>
            <p className="t-body text-white/85 mt-2">
              국가 예산 825조 원, 거제시 예산 1조 4,152억 원 시대에 새로 생기거나 크게 늘어나는 지원금·복지·농업 혜택을 한곳에 모았습니다.
            </p>

            <div className="flex flex-wrap gap-2 mt-4">
              <span className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold">
                👴 기초연금 최대 38만 · 거제 치매검사비 전면지원
              </span>
              <span className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold">
                👶 아동기본수당 · 혼인지원금
              </span>
              <span className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold">
                🌾 밭직불금 인상 · 가격안정제
              </span>
              <span className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-bold">
                💵 최저임금 10,700원 · 월세공제 1,400만
              </span>
            </div>

            <div className="mt-5 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white text-primary text-xs sm:text-sm font-black shadow-sm group-hover:bg-amber-50 transition-colors">
              <span>2027년 달라지는 혜택 자세히 보기</span>
              <span aria-hidden="true">→</span>
            </div>
          </div>
        </Link>

        {/* 🏛️ 공공기관 최신 공고 자동 업데이트 섹션 */}
        <PublicNoticesSection initialData={publicNotices} />

        {/* 리스트 — 모바일에서는 아이콘·배지를 위에 두고 제목·설명을 전폭으로 읽습니다. */}
        <div className="grid grid-cols-1 gap-4 mb-16 sm:mb-20">
          {categories.map((item, index) => (
            <Link key={index} href={item.href} className="block group">
              <div className="bg-white rounded-3xl p-4 sm:p-5 border border-primary/10 shadow-sm transition-colors group-hover:border-primary/25">
                <div className="flex items-center gap-2.5 mb-3">
                  <div
                    className="w-11 h-11 rounded-2xl grid place-items-center text-xl shrink-0"
                    style={{ background: item.color }}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </div>
                  <span
                    className="t-meta font-bold px-2.5 py-1 rounded-full"
                    style={{ color: item.tagColor, background: item.color }}
                  >
                    {item.tag}
                  </span>
                  <span className="ml-auto text-foreground/25 text-lg leading-none" aria-hidden="true">›</span>
                </div>
                <h2 className="t-h2 text-foreground">{item.title}</h2>
                <p className="t-body text-foreground/65 mt-1">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>

        {/* 하단 푸터 느낌의 안내 */}
        <div className="t-caption" style={{ textAlign: "center", color: "#8a8f98", paddingBottom: "4rem" }}>
          <p>내용은 정기적으로 업데이트됩니다. 더 궁금한 점이 있다면 각 상세 페이지의 문의처를 확인하세요.</p>
        </div>
      </div>
    </div>
  );
}
