import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";

export const metadata: Metadata = {
  title: "이용약관 | 참농꾼",
  description:
    "참농꾼(chamnongkkun.com) 이용약관입니다. 콘텐츠 저작권, 정보의 정확성, 외부 링크와 제휴 광고에 대한 안내를 담았습니다.",
  alternates: { canonical: "/terms" },
  robots: { index: true, follow: true },
};

const EFFECTIVE_DATE = "2026년 12월 4일";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-5 sm:px-6 pt-24 sm:pt-32 pb-24">
        <Link href="/" className="inline-flex items-center t-caption font-bold text-foreground/60 hover:text-primary transition-colors mb-6">
          ← 홈으로
        </Link>

        <p className="flex items-center gap-2.5 mb-2.5">
          <span className="h-px w-5 shrink-0 bg-primary/25" aria-hidden="true" />
          <span className="t-kicker text-secondary-ink">Terms</span>
        </p>
        <h1 className="t-h1 mb-2">이용약관</h1>
        <p className="t-meta text-foreground/60 mb-8">시행일: {EFFECTIVE_DATE}</p>

        <div className="prose prose-neutral max-w-none prose-headings:font-serif prose-headings:text-foreground prose-p:text-foreground/70 prose-li:text-foreground/70 prose-a:text-primary">
          <h2>1. 목적</h2>
          <p>
            이 약관은 참농꾼(이하 “사이트”, <strong>https://www.chamnongkkun.com</strong>)이 제공하는 농부일기,
            거제 지역 소식, 지도·맛집 안내, 현판 이야기 등의 콘텐츠를 이용할 때 지켜야 할 조건을 정합니다.
          </p>

          <h2>2. 용어의 뜻</h2>
          <ul>
            <li>“사이트”는 참농꾼이 운영하는 인터넷 홈페이지를 말합니다.</li>
            <li>“이용자”는 사이트에 접속해 콘텐츠를 보는 모든 분을 말합니다.</li>
            <li>“콘텐츠”는 사이트에 올라온 글, 사진, 영상, 지도 정보, 파일 등을 말합니다.</li>
          </ul>

          <h2>3. 약관의 효력과 변경</h2>
          <p>
            이 약관은 사이트에 게시함으로써 효력이 생깁니다. 내용이 바뀌면 시행 7일 전부터 사이트에 알리며,
            바뀐 약관은 공지한 시점부터 적용됩니다.
          </p>

          <h2>4. 콘텐츠의 저작권</h2>
          <ul>
            <li>
              사이트가 직접 쓰고 찍은 글과 사진의 저작권은 운영자에게 있습니다. 출처와 링크를 밝히고 짧게
              인용하는 것은 환영합니다.
            </li>
            <li>
              사진과 글을 통째로 복사해 다른 사이트·블로그·상업적 매체에 올리거나, 인공지능 학습용 자료로
              대량 수집하는 것은 허락하지 않습니다. 사용을 원하시면 먼저 문의해 주세요.
            </li>
            <li>
              거제시, 공공데이터포털, 거제시문화예술재단 등 외부 기관이 공개한 자료를 정리한 부분은 해당
              기관의 이용 조건을 함께 따릅니다.
            </li>
          </ul>

          <h2>5. 정보의 정확성과 책임의 한계</h2>
          <ul>
            <li>
              행사 일정, 지원금 신청 기한, 부동산 시세, 날씨 등은 공개 자료를 정리해 전하는 정보입니다. 공연
              시간·관람료·신청 기한은 기관 사정으로 바뀔 수 있습니다.
            </li>
            <li>
              신청이나 방문 전에 반드시 원문 기관의 안내를 확인해 주세요. 사이트는 정리 과정에서 생길 수 있는
              오류를 바로잡기 위해 노력하지만, 정보의 완전한 정확성을 보증하지는 않습니다.
            </li>
            <li>
              사이트 정보를 믿고 한 결정으로 생긴 손해에 대해 운영자는 고의나 중대한 과실이 없는 한 책임을
              지지 않습니다.
            </li>
          </ul>

          <h2>6. 외부 링크와 광고</h2>
          <ul>
            <li>
              사이트에는 원문 출처, 지도, 쇼핑 등 외부 사이트로 가는 링크가 있습니다. 외부 사이트의 내용과
              개인정보 처리, 거래 조건은 그 사업자가 책임집니다.
            </li>
            <li>
              사이트는 Google AdSense 광고와 쿠팡 파트너스 등 제휴 링크를 게재합니다. 제휴 링크를 통해
              구매하시면 사이트가 일정액의 수수료를 받을 수 있으며, 이용자가 내는 가격은 달라지지 않습니다.
              자세한 내용은{" "}
              <Link href="/privacy">개인정보처리방침</Link>에서 확인하실 수 있습니다.
            </li>
          </ul>

          <h2>7. 이용자의 의무</h2>
          <ul>
            <li>사이트를 불법적인 목적으로 이용하거나 다른 사람의 권리를 침해해서는 안 됩니다.</li>
            <li>
              사이트 전체를 자동으로 긁어 가는 프로그램(크롤러)으로 과도한 부하를 주는 행위는 삼가 주세요.
              필요한 경우 미리 알려 주시면 협의하겠습니다.
            </li>
          </ul>

          <h2>8. 서비스의 변경과 중단</h2>
          <p>
            사이트는 개인의 기록 공간으로 운영되며, 사정에 따라 콘텐츠를 고치거나 페이지를 정리하고, 서비스를
            잠시 멈출 수 있습니다. 이로 인해 생긴 불편에 대해서는 미리 알리도록 노력합니다.
          </p>

          <h2>9. 준거법과 분쟁</h2>
          <p>
            이 약관은 대한민국 법률에 따라 해석됩니다. 사이트 이용과 관련해 다툼이 생기면 민사소송법이 정한
            관할 법원에서 해결합니다.
          </p>

          <h2>10. 문의처</h2>
          <p>
            약관과 사이트 이용에 관한 문의는 네이버 스마트스토어{" "}
            <a href="https://smartstore.naver.com/chamnongkkun" target="_blank" rel="noopener noreferrer">
              ‘참농꾼’
            </a>{" "}
            의 1:1 문의로 보내 주시기 바랍니다.
          </p>

          <p className="t-caption text-foreground/70">부칙: 이 약관은 {EFFECTIVE_DATE}부터 시행합니다.</p>
        </div>

        <div className="mt-16 pt-8 border-t border-primary/10 flex flex-wrap gap-4 text-sm font-bold">
          <Link href="/privacy" className="text-primary hover:underline">개인정보처리방침 보기 →</Link>
          <Link href="/" className="text-foreground/70 hover:text-primary transition-colors">홈으로</Link>
        </div>
      </main>
      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
