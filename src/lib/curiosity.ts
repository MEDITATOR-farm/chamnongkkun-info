// 궁금해결(/curiosity) 페이지 데이터 — src/data/curiosity.json 한 곳만 고치면 됩니다.
// 새 글은 posts 배열에 글 하나를 더합니다. 글이 여러 개가 되면 최신 글이 맨 위(첫 화면)에 나옵니다.
// 각 글의 본문은 sections 배열이며, kind에 따라 아래 네 가지 블록으로 그려집니다.
//   verdict  : 한눈에 보는 결론 (두 갈래 카드)
//   seal     : 소전체 비교 (큰 자형 3개 + 구성 자형 카드)
//   dict     : 《說文解字》·《訓蒙字會》 풀이 (글자별 사전 카드)
//   history  : 왜 이런 뜻이 되었나 (연표 단계 + 맺음말)
import raw from "@/data/curiosity.json";

export type CuriosityTone = "salty" | "sour";

export interface CuriosityVerdictCard {
  word: string;
  hanja: string;
  tag: string;
  tone: CuriosityTone;
  desc: string;
}

export interface CuriosityVerdictSection {
  kind: "verdict";
  no: string;
  heading: string;
  intro: string;
  cards: CuriosityVerdictCard[];
}

export interface CuriositySealTrio {
  hanja: string;
  /** 개원소전(開元小篆) 유니코드 코드포인트(16진수 문자열) */
  seal: string;
  reading: string;
  role: string;
}

export interface CuriositySealChar {
  hanja: string;
  seal: string;
  reading: string;
}

export interface CuriositySealGroup {
  title: string;
  tone: CuriosityTone;
  note: string;
  chars: CuriositySealChar[];
}

export interface CuriositySealSection {
  kind: "seal";
  no: string;
  heading: string;
  intro: string;
  trio: CuriositySealTrio[];
  groupsTitle: string;
  groups: CuriositySealGroup[];
}

export interface CuriosityDictEntry {
  hanja: string;
  seal: string;
  reading: string;
  strokes: string;
  source: string;
  quote: string;
  meaning: string;
  tone: CuriosityTone;
}

export interface CuriosityDictSection {
  kind: "dict";
  no: string;
  heading: string;
  intro?: string;
  entries: CuriosityDictEntry[];
  footnote?: string;
}

export interface CuriosityHistoryStep {
  label: string;
  text: string;
}

export interface CuriosityHistorySection {
  kind: "history";
  no: string;
  heading: string;
  intro: string;
  steps: CuriosityHistoryStep[];
  outro: string;
}

export type CuriositySection =
  | CuriosityVerdictSection
  | CuriositySealSection
  | CuriosityDictSection
  | CuriosityHistorySection;

export interface CuriosityPost {
  slug: string;
  date: string;
  category: string;
  title: string;
  lead: string;
  summary: string;
  ogImage: string;
  hero: {
    src: string;
    alt: string;
    caption: string;
    width: number;
    height: number;
  };
  sections: CuriositySection[];
  sources: string[];
}

const posts = (Array.isArray(raw.posts) ? raw.posts : []) as CuriosityPost[];

/** 최신 글이 맨 앞에 오도록 날짜 내림차순 */
export function getCuriosityPosts(): CuriosityPost[] {
  return [...posts].sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/** 첫 화면에 보여 줄 대표 글 (가장 최근 글) */
export function getLatestCuriosityPost(): CuriosityPost | null {
  return getCuriosityPosts()[0] ?? null;
}

/** 2027-01-01 → 2027.01.01 */
export function formatCuriosityDate(date: string): string {
  return String(date || "").trim().replaceAll("-", ".");
}

/** 개원소전 코드포인트(예: "3FC29")를 실제 소전 글자로 바꿉니다. */
export function sealCharFromHex(hex: string): string {
  try {
    return String.fromCodePoint(parseInt(String(hex).trim(), 16));
  } catch {
    return "";
  }
}
