/**
 * 닫히지 않은 `**`(굵게) 표시를 보정하는 remark 플러그인.
 *
 * CommonMark 규칙상 닫는 `**` 가 문장부호(〉, ", ' 등) 바로 뒤에 오고 그 다음에 한글 조사가
 * 붙으면(예: `**〈고고다이노 곤충탐험대〉**가`) 오른쪽 경계(right-flanking) 조건을 만족하지 못해
 * 강조가 닫히지 않고 별표가 본문에 그대로 남는다. AI가 생성한 글에서 흔히 나오는 형태라
 * 렌더링 직전에 남은 `**...**` 짝을 찾아 <strong> 으로 바꿔 준다.
 *
 * 마크다운 파서가 이미 강조로 해석한 부분은 텍스트 노드에 남지 않으므로 건드리지 않고,
 * 파서가 문자로 남긴 짝만 변환한다. 코드 블록·인라인 코드는 value 만 있고 children 이 없어
 * 대상에서 빠진다.
 */

type MdNode = {
  type: string;
  value?: string;
  children?: MdNode[];
};

const STRONG_PAIR = /\*\*(?![ \t])([^\n]*?[^ \t])\*\*/g;

/** 텍스트 한 덩어리를 텍스트/strong 노드 목록으로 쪼갠다. */
function splitLooseStrong(value: string): MdNode[] {
  const parts: MdNode[] = [];
  let cursor = 0;
  STRONG_PAIR.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = STRONG_PAIR.exec(value)) !== null) {
    const inner = match[1];
    if (!inner.trim()) continue;

    if (match.index > cursor) {
      parts.push({ type: 'text', value: value.slice(cursor, match.index) });
    }
    parts.push({ type: 'strong', children: [{ type: 'text', value: inner }] });
    cursor = match.index + match[0].length;
  }

  if (parts.length === 0) return [{ type: 'text', value }];
  if (cursor < value.length) parts.push({ type: 'text', value: value.slice(cursor) });
  return parts;
}

function walk(node: MdNode): void {
  if (!Array.isArray(node.children)) return;

  const next: MdNode[] = [];
  for (const child of node.children) {
    if (child.type === 'text' && typeof child.value === 'string' && child.value.includes('**')) {
      next.push(...splitLooseStrong(child.value));
    } else {
      walk(child);
      next.push(child);
    }
  }
  node.children = next;
}

export default function remarkFixLooseStrong() {
  // mdast 노드 타입은 파서마다 미세하게 달라 any 로 받는다(런타임에는 text/strong 만 다룸).
  return (tree: any) => {
    walk(tree as MdNode);
  };
}
