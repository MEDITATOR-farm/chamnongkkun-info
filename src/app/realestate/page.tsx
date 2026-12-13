import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import fs from "fs"; import path from "path";
export default function Page() {
  let data: any = null;
  try { data = JSON.parse(fs.readFileSync(path.join(process.cwd(),"public/data/realestate.json"),"utf-8")); } catch(e) {}
  if (!data) return <div className="p-8 text-center text-slate-400">데이터 준비 중입니다...</div>;
  return (
    <div className="min-h-screen bg-background px-4 pt-[76px] pb-12 sm:pt-[112px]">
      <SiteHeader />
      <div className="max-w-3xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
        >
          ← 홈으로 돌아가기
        </Link>
        <PageHeader kicker="Real Estate" title="거제 부동산 시세" icon="🏠" className="!mb-6">
          {data.summary}
        </PageHeader>
        <p className="t-meta text-foreground/50 mb-6">업데이트: {data.updatedAt}</p>
        <div className="grid grid-cols-1 gap-4 mb-10">
          {data.areas?.map((a: any, i: number) => (
            <div key={i} className="bg-white rounded-2xl p-4 sm:p-5 border border-primary/10 shadow-sm flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="t-h3 text-foreground">{a.name}</div>
                <div className="t-caption text-foreground/60 mt-1">{a.highlight}</div>
              </div>
              <div className="text-right shrink-0">
                <div className="t-caption font-black text-foreground/85">{a.avgPrice}</div>
                <div className={`t-caption font-bold mt-1 ${a.trend==="상승"?"text-red-500":a.trend==="하락"?"text-blue-500":"text-foreground/50"}`}>{a.trendIcon} {a.trend}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-secondary/10 rounded-2xl p-4 sm:p-5 border border-secondary/25">
          <div className="t-h3 text-secondary-ink mb-3">💡 알아두면 좋은 팁</div>
          <ul className="space-y-2">{data.tips?.map((t: string, i: number) => <li key={i} className="t-caption text-foreground/75 flex gap-2"><span aria-hidden="true">•</span><span>{t}</span></li>)}</ul>
        </div>
      </div>
    </div>
  );
}
