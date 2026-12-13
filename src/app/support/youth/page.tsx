import fs from "fs";
import path from "path";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";

const categoryColor: Record<string, string> = {
  주거: "#e37400", 일자리: "#e37400", 자산형성: "#e37400",
  창업: "#e37400", 농업: "#e37400", 복지: "#e37400",
};

export default function YouthSupportPage() {
  let data: any = null;
  try {
    data = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/youth-support.json"), "utf-8"));
  } catch(e) {}

  const supports = data?.supports || [];

  return (
    <div className="min-h-screen bg-background px-4 pt-[76px] pb-12 sm:pt-[112px]">
      <SiteHeader />
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
        >
          ← 홈으로 돌아가기
        </Link>
        <PageHeader kicker="Youth Support" title="거제 청년 지원금 총정리" icon="💰" className="!mb-6">
          거제 청년이라면 꼭 챙겨야 할 정부 및 지자체 혜택을 모았습니다.
        </PageHeader>
        {data?.updatedAt && (
          <p className="t-meta text-foreground/50 -mt-4 mb-6">업데이트: {data.updatedAt}</p>
        )}

        <div style={{
          background: "var(--primary)",
          padding: "24px", borderRadius: "24px", color: "#fff",
          marginBottom: "2rem", boxShadow: "0 10px 20px rgba(245,124,0,0.2)"
        }}>
          <h2 className="t-h3" style={{ marginBottom: "6px" }}>📢 필독 사항</h2>
          <p className="t-body" style={{ opacity: 0.92 }}>
            일부 지원 사업은 조기에 마감될 수 있으므로, 각 사업의 상세 공고를 반드시 확인하시기 바랍니다.
            궁금한 점은 거제시 청년센터 '거제청년다온'으로 문의하세요!
          </p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {supports.map((item: any, index: number) => (
            <div key={index} style={{
              background: "#fff", borderRadius: "24px", padding: "24px",
              border: "1px solid #fee6c1", boxShadow: "0 4px 12px rgba(0,0,0,0.02)"
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                <span style={{
                  background: "#fff3e0", color: "#e37400",
                  padding: "4px 10px", borderRadius: "8px", fontSize: "var(--fs-meta)", lineHeight: "var(--lh-meta)", fontWeight: "800"
                }}>{item.category || item.tag || "청년지원"}</span>
                <span className="t-h3" style={{ color: "var(--secondary-ink)", fontWeight: "800" }}>{item.amount}</span>
              </div>
              <h3 className="t-h3" style={{ margin: "0 0 6px 0", color: "#1a1a1a" }}>{item.title}</h3>
              <p className="t-caption" style={{ color: "#b53a2a", fontWeight: "700", marginBottom: "6px" }}>대상: {item.target}</p>
              <p className="t-body" style={{ color: "#555", margin: 0 }}>{item.desc || item.how}</p>
              {item.link && (
                <a href={item.link} target="_blank" rel="noopener noreferrer" style={{
                  display: "inline-flex", alignItems: "center", minHeight: "44px", marginTop: "16px",
                  background: "#f1f1f1", border: "none", padding: "10px 16px",
                  borderRadius: "10px", fontWeight: "700", fontSize: "var(--fs-caption)",
                  color: "#666", textDecoration: "none"
                }}>상세공고 보기 →</a>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginTop: "3rem", textAlign: "center", paddingBottom: "4rem" }}>
          <p className="t-caption" style={{ color: "#8a8f98" }}>
            본 서비스는 거제YOUth 청년정보플랫폼 데이터를 기반으로 매주 자동 업데이트됩니다.<br/>
            정확한 정보는 <a href="https://www.geoje.go.kr/youth/index.geoje" target="_blank" rel="noopener noreferrer" style={{ color: "var(--primary)" }}>거제YOUth</a>를 참고하세요.
          </p>
        </div>
      </div>
    </div>
  );
}
