import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ScrollToTop from "@/components/ScrollToTop";

export const metadata: Metadata = {
  title: "개인정보처리방침 | 참농꾼",
  description:
    "참농꾼(chamnongkkun.com)이 어떤 정보를 받고 어떻게 쓰는지, 쿠키와 Google AdSense 맞춤 광고, 쿠팡 파트너스 제휴 링크에 대한 안내입니다.",
  alternates: { canonical: "/privacy" },
  robots: { index: true, follow: true },
};

const EFFECTIVE_DATE = "2026년 12월 4일";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent selection:text-white">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-5 sm:px-6 pt-24 sm:pt-32 pb-24">
        <Link href="/" className="inline-flex items-center t-caption font-bold text-foreground/60 hover:text-primary transition-colors mb-6">
          ← 홈으로
        </Link>

        <p className="flex items-center gap-2.5 mb-2.5">
          <span className="h-px w-5 shrink-0 bg-primary/25" aria-hidden="true" />
          <span className="t-kicker text-secondary-ink">Policy</span>
        </p>
        <h1 className="t-h1 mb-2">개인정보처리방침</h1>
        <p className="t-meta text-foreground/60 mb-8">시행일: {EFFECTIVE_DATE}</p>

        <div className="prose prose-neutral max-w-none prose-headings:font-serif prose-headings:text-foreground prose-p:text-foreground/70 prose-li:text-foreground/70 prose-a:text-primary">
          <p>
            참농꾼(이하 “사이트”, <strong>https://www.chamnongkkun.com</strong>)은 거제도에서 농사를 지으며
            매일의 기록과 지역 소식을 남기는 개인 운영 사이트입니다. 사이트는 이용자의 개인정보를 소중하게
            다루며, 「개인정보 보호법」 등 관련 법령을 지키기 위해 다음과 같이 처리 방침을 밝힙니다.
          </p>

          <h2>1. 수집하는 정보와 수집 방법</h2>
          <ul>
            <li>
              사이트에는 회원가입, 댓글, 게시판 기능이 없습니다. 이름·주민등록번호·주소·전화번호 같은 정보를
              가입 절차를 통해 받지 않습니다.
            </li>
            <li>
              <strong>자동으로 만들어지는 정보</strong>: 접속 IP 주소, 브라우저와 기기 정보, 방문 일시, 접속한
              페이지, 쿠키. 호스팅 사업자(Cloudflare)와 광고·통계 도구가 서비스 제공과 보안을 위해 자동으로
              기록합니다.
            </li>
            <li>
              <strong>이용자가 직접 보내는 정보</strong>: 문의를 남기실 때 적어 주신 문의 내용과 회신에 필요한
              연락처. 이 정보는 문의에 답하기 위해서만 씁니다.
            </li>
          </ul>

          <h2>2. 정보를 쓰는 목적</h2>
          <ul>
            <li>글·사진·지도 등 콘텐츠를 제공하고 사이트를 유지·개선하기 위해</li>
            <li>접속 통계와 오류를 확인해 페이지 품질을 높이기 위해</li>
            <li>광고를 게재하고 광고 성과를 측정하기 위해</li>
            <li>문의에 답변하기 위해</li>
          </ul>
          <p>위 목적과 무관하게 정보를 팔거나 대여하지 않습니다.</p>

          <h2>3. 쿠키와 맞춤형 광고 (Google AdSense)</h2>
          <ul>
            <li>
              사이트는 쿠키를 사용합니다. 쿠키는 이용자의 브라우저에 저장되는 작은 파일로, 같은 기기에서 다시
              방문했을 때 편의를 돕고 광고 노출 빈도를 조절하는 데 쓰입니다.
            </li>
            <li>
              사이트는 <strong>Google AdSense</strong>(게시자 ID <strong>ca-pub-3630759373800293</strong>)를 통해
              광고를 게재합니다. Google을 포함한 제3자 광고 사업자는 쿠키를 사용해 이용자가 이 사이트나 다른
              사이트를 방문한 기록을 바탕으로 광고를 보여 줄 수 있습니다.
            </li>
            <li>
              Google의 광고 쿠키 사용에 따라 이용자는 맞춤 광고를 보게 될 수 있습니다. 맞춤 광고를 원하지
              않으시면{" "}
              <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer">
                Google 광고 설정
              </a>
              에서 끌 수 있습니다. 제3자 광고 사업자의 쿠키 사용은{" "}
              <a href="https://www.aboutads.info" target="_blank" rel="noopener noreferrer">
                www.aboutads.info
              </a>
              에서 거부할 수 있습니다.
            </li>
            <li>
              쿠키는 브라우저 설정에서 직접 거부하거나 삭제할 수 있습니다. 다만 쿠키를 모두 막으면 지도나
              날씨 위젯처럼 일부 화면이 정상적으로 보이지 않을 수 있습니다.
            </li>
            <li>
              광고 사업자가 수집한 정보의 처리는 해당 사업자의 방침을 따르며, 사이트 운영자는 그 처리에 직접
              관여하지 않습니다.
            </li>
          </ul>

          <h2>4. 제휴(어필리에이트) 링크 안내</h2>
          <p>
            사이트는 쿠팡 파트너스 등 제휴 프로그램에 참여하고 있습니다. 글에 있는 제휴 링크를 통해 상품을
            구매하시면 사이트가 일정액의 수수료를 받을 수 있습니다. <strong>이용자가 내는 가격은 달라지지
            않습니다.</strong> 제휴 링크가 있는 글에는 그 사실을 함께 적어 두고 있습니다.
          </p>

          <h2>5. 보유 기간과 파기</h2>
          <ul>
            <li>문의 기록: 답변이 끝난 뒤 1년간 보관 후 파기하며, 이용자가 삭제를 요청하면 바로 파기합니다.</li>
            <li>접속 기록 등 자동 수집 정보: 호스팅 사업자의 보관 기간(최대 90일)이 지나면 파기됩니다.</li>
            <li>전자적 파일은 복구할 수 없는 방법으로 삭제합니다.</li>
          </ul>

          <h2>6. 제3자 제공과 처리위탁</h2>
          <p>
            사이트는 원칙적으로 이용자의 정보를 제3자에게 제공하지 않습니다. 법령에 따라 수사기관 등이 적법하게
            요청하는 경우에만 예외로 합니다. 서비스 운영을 위해 아래 사업자에게 처리를 맡기고 있습니다.
          </p>
          <ul>
            <li>Cloudflare, Inc. — 사이트 호스팅, 캐시, 보안</li>
            <li>Google LLC — 광고 게재(AdSense), 웹폰트 제공</li>
          </ul>

          <h2>7. 이용자의 권리</h2>
          <p>
            이용자는 자신의 개인정보에 대해 열람·정정·삭제·처리정지를 요구할 수 있습니다. 아래 문의처로
            알려 주시면 법령이 정한 기간 안에 처리해 드립니다.
          </p>

          <h2>8. 아동의 개인정보</h2>
          <p>
            사이트는 만 14세 미만 아동의 개인정보를 의도적으로 수집하지 않습니다. 보호자가 이를 알게 되면
            문의처로 알려 주시기 바랍니다.
          </p>

          <h2>9. 방침의 변경</h2>
          <p>
            내용이 바뀌면 시행 7일 전부터 이 페이지에 알립니다. 중요한 변경은 사이트 첫 화면에서도 안내할 수
            있습니다.
          </p>

          <h2>10. 문의처</h2>
          <p>
            개인정보와 관련한 문의는 네이버 스마트스토어{" "}
            <a href="https://smartstore.naver.com/chamnongkkun" target="_blank" rel="noopener noreferrer">
              ‘참농꾼’
            </a>{" "}
            의 1:1 문의로 보내 주시기 바랍니다.
          </p>
        </div>

        <div className="mt-16 pt-8 border-t border-primary/10 flex flex-wrap gap-4 text-sm font-bold">
          <Link href="/terms" className="text-primary hover:underline">이용약관 보기 →</Link>
          <Link href="/" className="text-foreground/70 hover:text-primary transition-colors">홈으로</Link>
        </div>
      </main>
      <SiteFooter />
      <ScrollToTop />
    </div>
  );
}
