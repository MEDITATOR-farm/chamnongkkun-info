import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import fs from "fs"; import path from "path";

// 신청 종류별 배지 색 — 사이트 팔레트(숲색·모래색) 안에서만 구분합니다.
const tagColors: Record<string, string> = {
  "직불금": "bg-green-50 text-green-700",
  "귀농": "bg-primary/10 text-primary",
  "귀촌": "bg-secondary/15 text-secondary-ink",
  "시설": "bg-amber-50 text-amber-700",
  "교육": "bg-slate-100 text-slate-600",
};

export default function Page() {
  let data: any = null;
  try { data = JSON.parse(fs.readFileSync(path.join(process.cwd(),"public/data/farm-support.json"),"utf-8")); } catch(e) {}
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
        <PageHeader kicker="Farm Support" title="농업직불금 · 귀농 지원금" icon="🌾" className="!mb-6">
          {data.summary}
        </PageHeader>
        <p className="t-meta text-foreground/50 mb-6">업데이트: {data.updatedAt}</p>
        <div className="grid grid-cols-1 gap-4 mb-10">
          {data.supports?.map((s: any, i: number) => (
            <div key={i} className="bg-white rounded-2xl p-4 sm:p-5 border border-primary/10 shadow-sm">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="t-h3 text-foreground">{s.title}</div>
                <span className={`t-meta px-2.5 py-1 rounded-full font-bold shrink-0 ${tagColors[s.tag]||"bg-slate-100 text-slate-600"}`}>{s.tag}</span>
              </div>
              <div className="t-h3 font-black text-green-700 mb-2">{s.amount}</div>
              <div className="t-caption text-foreground/65 space-y-1">
                <div>👤 {s.target}</div><div>📅 {s.deadline}</div><div>📋 {s.how}</div>
              </div>
              {s.link && <a href={s.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center min-h-[44px] t-caption font-bold text-primary hover:underline">자세히 보기 →</a>}
            </div>
          ))}
        </div>
        <div className="bg-primary/[0.04] rounded-2xl p-4 sm:p-5 border border-primary/10">
          <div className="t-h3 text-primary mb-2.5">💡 꿀팁</div>
          <ul className="space-y-2">{data.tips?.map((t: string, i: number) => <li key={i} className="t-caption text-foreground/70 flex gap-2"><span aria-hidden="true">•</span><span>{t}</span></li>)}</ul>
        </div>
      </div>
    </div>
  );
}
