import { ReactNode } from "react";

/**
 * 공개 페이지 머리글 — 모든 페이지가 같은 순서(키커 → h1 → 설명)와 같은 글자 단계를 씁니다.
 * 키커는 한 줄에 들어가는 짧은 영문 라벨만 두고, 긴 한글 풀이는 설명문으로 내립니다.
 * (알약 안에서 영문+한글이 두 줄로 꺾이던 문제를 없애기 위해서입니다.)
 */
export default function PageHeader({
  kicker,
  title,
  icon,
  tone = "default",
  centered = true,
  className = "",
  introOn = "all",
  extra,
  children,
}: {
  kicker: string;
  title: ReactNode;
  icon?: string;
  tone?: "default" | "accent";
  centered?: boolean;
  className?: string;
  introOn?: "all" | "desktop";
  extra?: ReactNode;
  children?: ReactNode;
}) {
  const accent = tone === "accent" ? "text-[#9c2f24]" : "text-secondary-ink";
  const rule = tone === "accent" ? "bg-[#b83a2d]/30" : "bg-primary/25";

  return (
    <header className={`${centered ? "text-center" : "text-left"} mb-8 sm:mb-12 reveal-up ${className}`}>
      <p className={`flex items-center gap-2.5 mb-2.5 ${centered ? "justify-center" : "justify-start"}`}>
        <span className={`h-px w-5 shrink-0 ${rule}`} aria-hidden="true" />
        <span className={`t-kicker whitespace-nowrap ${accent}`}>{kicker}</span>
        <span className={`h-px w-5 shrink-0 ${rule}`} aria-hidden="true" />
      </p>
      <h1 className="t-h1 text-foreground">
        {icon && (
          <span className="block text-xl sm:text-2xl leading-none mb-2" aria-hidden="true">
            {icon}
          </span>
        )}
        {title}
      </h1>
      {children && (
        <p
          className={`t-body text-foreground/65 mt-3 ${centered ? "max-w-xl mx-auto px-2" : "max-w-2xl"} ${
            introOn === "desktop" ? "hidden sm:block" : ""
          }`}
        >
          {children}
        </p>
      )}
      {extra && <div className={`mt-4 flex items-center gap-2 flex-wrap ${centered ? "justify-center" : "justify-start"}`}>{extra}</div>}
    </header>
  );
}
