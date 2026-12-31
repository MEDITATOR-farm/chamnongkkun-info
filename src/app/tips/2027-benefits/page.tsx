"use client";

import { useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import PageHeader from "@/components/PageHeader";
import ScrollToTop from "@/components/ScrollToTop";
import KakaoShareButton from "@/components/KakaoShareButton";

type CategoryId = "all" | "gyeongnam" | "welfare" | "family" | "farm" | "work" | "geoje";

interface BenefitItem {
  id: string;
  category: Exclude<CategoryId, "all">;
  categoryLabel: string;
  icon: string;
  badge: string;
  title: string;
  highlight: string;
  target: string;
  summary: string;
  points: string[];
  when: string;
  contact: string;
}

const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: "all", label: "전체 보기" },
  { id: "gyeongnam", label: "🏛️ 경남도 시책" },
  { id: "welfare", label: "👴 어르신·복지" },
  { id: "family", label: "👶 결혼·출산·양육" },
  { id: "farm", label: "🌾 농업인·농촌" },
  { id: "work", label: "💼 청년·직장인·세금" },
  { id: "geoje", label: "🌊 거제시 혜택" },
];

const BUDGET_HIGHLIGHTS = [
  {
    label: "2027년 국가 본예산",
    value: "825조 원",
    sub: "전년 대비 13.3% 증가 (사상 최대)",
  },
  {
    label: "2027년 거제시 본예산",
    value: "1조 4,152억 원",
    sub: "전년 대비 5.8% · 770억 원 증액",
  },
  {
    label: "기준중위소득 인상",
    value: "+6.70%",
    sub: "역대 최대 인상 · 복지 대상 확대",
  },
  {
    label: "2027년 최저임금",
    value: "시급 10,700원",
    sub: "월 223만 6,300원 (주 40시간 기준)",
  },
];

const BENEFITS: BenefitItem[] = [
  // ── 경남도 시책 ──
  {
    id: "gyeongnam-2027",
    category: "gyeongnam",
    categoryLabel: "경남도 시책",
    icon: "🏛️",
    badge: "경남도 2027 시책 82개",
    title: "경남도 2027년 달라지는 제도·시책 82개 — 출산·양육·복지 확대",
    highlight: "아이맞이 최대 2,000만 원 · 통합돌봄 300만 원",
    target: "경상남도민 (출산·양육 가정·취약계층·청년·농업인)",
    summary:
      "경상남도가 2026년 12월 27일 결혼·출산·양육, 복지, 안전, 청년, 농업 등 8개 분야 82개 제도와 시책을 새로 시행하거나 확대한다고 발표했습니다. 경남형 아이맞이지원금·아동기본수당·통합돌봄 확대처럼 도 자체 기준으로 늘어난 지원이 담겼습니다.",
    points: [
      "경남형 아이맞이지원금: 첫째 1,500만 · 둘째 1,700만 · 셋째 이상 2,000만 원 (7월 시행 · 출생 후 1년간 4회 분할 지급)",
      "경남형 아동기본수당: 2027년 출생아부터 매월 30만 원 (현금 15만 + 지역사랑상품권 15만) · 24개월 미만 어린이집 미이용 영유아 가정양육가산금 30만 원 추가",
      "경남형 통합돌봄·긴급복지: 통합돌봄 지원 한도 1인당 150만 → 300만 원으로 확대 · 긴급복지 지원 결정 전 생계가 어려운 가구에 30만 원 우선 지급",
      "도민안전보험 보장 확대: 땅꺼짐 · 대중교통 · 농기계 사고 · 강력·폭력 범죄 피해 추가",
      "청년월세 지원: 소득기준 완화 · 차상위계층 지원 기간 최대 24 → 48개월로 확대",
      "농업: 농작물재해보험 대상 품목 확대 및 농작물 준보험 도입",
      "함께 보기: 거제시 2027년 새해농업인 실용교육 신청 마감 2026.12.31 (면·동 주민센터 또는 네이버 밴드 '거제시 농업인 교육')",
    ],
    when: "2027년부터 순차 시행 (아이맞이지원금 7월 · 아동기본수당 2027년 출생아부터)",
    contact: "경상남도청 · 경남공감 · 거제시청 · 읍·면·동 주민센터",
  },

  // ── 거제시 혜택 ──
  {
    id: "geoje-dementia",
    category: "geoje",
    categoryLabel: "거제시 혜택",
    icon: "🧠",
    badge: "거제시 2027년 신규 확대",
    title: "60세 이상 치매 검사비, 소득 상관없이 전 시민 지원",
    highlight: "소득 제한 전면 폐지",
    target: "거제시 거주 만 60세 이상 모든 시민",
    summary:
      "그동안 기준중위소득 120% 이하만 받을 수 있던 치매 진단검사비 지원을, 2027년 1월부터 거제시 자체 예산으로 소득 기준 없이 60세 이상 모든 어르신께 확대합니다. 지원 한도는 국가 지원사업과 같습니다.",
    points: [
      "기존 중위소득 120% 초과 어르신도 동일하게 검사비 지원 가능",
      "진단검사 최대 15만 원 / 감별검사 의원·병원·종합병원급 최대 8만 원, 상급종합병원 최대 11만 원 (본인부담금 실비 지원)",
      "조기 검진으로 치매 예방 및 치료 부담 대폭 경감",
      "거제시 치매안심센터(보건소) 통해 간편 신청",
    ],
    when: "2027년 1월부터 시행",
    contact: "거제시 치매안심센터 055-639-7422 / 주소지 면·동 주민센터",
  },
  {
    id: "geoje-local-currency",
    category: "geoje",
    categoryLabel: "거제시 혜택",
    icon: "💳",
    badge: "거제 본예산 통과 · 상품권 최우수",
    title: "거제사랑상품권 발행 2,340억 원 & 어르신 일자리 261억 원",
    highlight: "발행 규모 2,340억 원 · 지원 예산 246억 원",
    target: "거제시민·소상공인·어르신 및 취약계층",
    summary:
      "거제시는 2027년 거제사랑상품권 발행 규모를 2,340억 원으로 늘리기 위해 246억 원을 편성했습니다. 246억 원은 발행을 지원하는 예산으로, 발행액 2,340억 원 전부를 시 재정에서 직접 지출하는 것은 아닙니다. 노인일자리 261억 원, 기초연금 1,035억 원, 농어업인수당 57억 원 등 시민 체감 예산도 함께 편성했습니다. 거제시의회는 12월 21일 제267회 정례회 제3차 본회의에서 2027년 본예산안을 수정 가결했습니다(예결위 삭감 4억 6,000만 원 복원).",
    points: [
      "거제시의회 12월 21일 2027년 본예산안 수정 가결 (제267회 정례회 제3차 본회의 · 예결위 삭감 4억 6,000만 원 복원)",
      "거제사랑상품권, 행안부 '2026년 지역사랑상품권 발행·운영 평가' 최우수 기관 선정 — 특교세 3억 5,000만 원 확보, 2026년 2,140억 원 발행",
      "거제사랑상품권 발행 규모 2,340억 원 (발행 지원 예산 246억 원) · 소상공인 지원 49억 원 · 전통시장 개선 31억 원",
      "상권활성화 사업 21억 원 · 소상공인 육성자금 융자 345억 원",
      "노인일자리 261억 원 · 공공근로 27억 원 · 장애인 일자리 22억 원 · 신중장년 일자리 14억 원",
      "출산·돌봄(보육료 427억·학교급식 317억·아이맞이지원금 29억·출산장려금 19억)",
    ],
    when: "2027년 1월부터 본예산 집행 · 연중 순차 시행",
    contact: "거제시청 홈페이지 및 읍·면·동 행정복지센터",
  },
  {
    id: "geoje-visiting-doctor",
    category: "geoje",
    categoryLabel: "거제시 혜택",
    icon: "🚑",
    badge: "거제시 2027년 신규·확대",
    title: "9개 면 지역 '농촌 왕진버스' 신규 운영 & 생활 밀착 지원 확대",
    highlight: "찾아가는 진료 + 경로당 급식·아동 체험까지",
    target: "거제시 면 지역 주민·어르신·아동·취약계층",
    summary:
      "의료기관이 멀어 진료를 받기 어려웠던 면 지역에 찾아가는 진료 차량인 '농촌 왕진버스'가 새로 운행합니다. 경로당 급식, 어르신 의료비, 아동 체험, 위생용품 지원도 함께 넓어집니다.",
    points: [
      "의료 취약 9개 면 지역에 '농촌 왕진버스' 신규 운영 (방문 진료·건강 상담)",
      "경로당 급식 부식비를 월 20만 원까지 단계 인상",
      "어르신 안질환·관절수술·대상포진 예방접종·임플란트 지원 강화",
      "거제 아동 문화·관광 체험카드 지원을 고등학생까지 확대",
      "공공 생리대 지원 신규 시행",
    ],
    when: "2027년 1월부터 순차 시행",
    contact: "거제시청 홈페이지 · 읍·면·동 행정복지센터",
  },

  // ── 어르신·복지 ──
  {
    id: "basic-pension",
    category: "welfare",
    categoryLabel: "어르신·복지",
    icon: "👴",
    badge: "법사위 통과 · 본회의 상정 불발",
    title: "기초연금 월 최대 38만 원 인상 & 부부 감액 축소",
    highlight: "하위 30% 월 38만 원 · 부부감액 10%로 완화",
    target: "만 65세 이상 소득 하위 70% 어르신",
    summary:
      "기초연금이 소득 구간별로 개편되어 저소득 어르신의 수령액이 오르고, 부부가 함께 받을 때 깎이던 감액률도 절반으로 줄어듭니다. 개정안은 2026년 12월 7일 국회 보건복지위원회에 이어 12월 21일 법제사법위원회를 통과했지만, 12월 29일 본회의에서는 일몰법 5건 필리버스터 대치로 상정되지 못해 연내 처리 여부가 불투명합니다(임시국회 회기 2027년 1월 8일까지). 연내 통과되지 않으면 현행법(제5조)에 따라 2027년 1월부터 물가상승률(전망 2.6%, 월 약 358,790원·+9,090원)을 먼저 반영해야 해, 4월 차등 개편 때 소득 45~70% 구간의 혼선 우려가 보도되고 있습니다. 12월 31일 정부 「2027년부터 이렇게 달라집니다」 책자에도 '4월부터 소득 구간별 차등 지급' 정부안 기준으로 소개됐지만, 법안은 12월 31일 현재도 국회 본회의 계류 중이라 확정된 내용이 아닙니다.",
    points: [
      "2027년 4월부터 소득 구간별 3단계 차등 지급(개정안 통과 시): 하위 30% 월 최대 38만 원 (기존 대비 3만 원 인상)",
      "소득 하위 30~45%: 월 35만 9,000원 / 하위 45~70%: 월 34만 9,700원 동결",
      "하위 45% 이하 부부 감액률 20% → 10%로 완화 (하위 30% 부부 합산 월 최대 68만 4,000원)",
      "2026년 12월 21일 국회 법제사법위원회 통과 · 12월 29일 본회의 상정 불발 (일몰법 5건 필리버스터 대치 · 임시국회 2027년 1월 8일까지)",
      "연내 미통과 시 현행법(제5조)상 2027년 1월부터 물가상승률(전망 2.6%)을 반영해 월 약 358,790원(+9,090원) 선반영 → 4월 차등 개편 시 45~70% 구간 혼선 우려",
      "2027년 1~3월 물가연동 인상분(1인당 9,090원, 3개월 약 2만 7,270원) 소급 지원 예산 1,010억 원 확정",
      "12월 31일 정부 책자에는 정부안 기준으로 소개됐을 뿐, 기초연금법 개정안은 국회 본회의 계류 중 (임시국회 2027년 1월 8일까지 · 본회의 통과 전까지 확정 아님)",
    ],
    when: "국회 통과 시 2027년 4월 시행 예정 (미통과 시 1월부터 물가연동 인상분 선반영 · 1~3월분 소급 지원)",
    contact: "국민연금공단(1355) · 읍·면·동 주민센터 · 복지로",
  },
  {
    id: "livelihood-benefit",
    category: "welfare",
    categoryLabel: "어르신·복지",
    icon: "🤝",
    badge: "기준중위소득 6.70% 인상 확정",
    title: "기준중위소득 6.70% 인상 · 생계급여 문턱 완화",
    highlight: "1인 월 87만 6,000원 · 4인 월 221만 7,000원",
    target: "기초생활보장 수급자 및 저소득 가구",
    summary:
      "복지 제도의 기준이 되는 기준중위소득이 역대 최대폭(6.70%)으로 오르면서, 더 많은 가구가 복지 혜택을 받고 지원 금액도 함께 늘어납니다. 2027년 기준중위소득은 4인 가구 6,929,885원이며, 이에 따라 생계급여 선정기준과 월 최대지급액이 인상됩니다.",
    points: [
      "생계급여 선정기준·최대지급액 인상: 1인 가구 82만 1,000원 → 87만 6,000원 / 4인 가구 월 최대지급액 207만 8,000원 → 221만 7,000원",
      "2027년 기준중위소득 4인 가구 6,929,885원 (6.70% 인상 · 2015년 이후 최대폭) · 생계급여는 중위소득 32% 이하 (1인 월 최대 875,533원 / 4인 월 최대 2,217,563원)",
      "청년내일저축계좌: 신규 가입 2만 5,000명 → 3만 5,000명 (40% 확대) · 저소득 청년이 월 10만 원 저축 시 정부가 30만 원 매칭",
      "한부모가족 지원 소득요건 완화: 기준중위소득 65% → 66% 이하",
      "중증장애인이 포함된 가구는 생계·의료급여 부양의무자 기준 전면 폐지",
      "부모와 따로 사는 20대 청년 4,335명에게 본인 몫 생계급여 분리 지급 (210억 원 확정)",
      "66세 이상 의료급여 수급자 건강검진 5개 항목 추가 · 만성질환 다제약물관리 사업 신규 도입",
      "주거급여·교육급여·긴급복지 등 연계 복지 선정 기준도 함께 상향",
    ],
    when: "2027년 1월부터 적용",
    contact: "보건복지상담센터(129) · 읍·면·동 주민센터",
  },
  {
    id: "emergency-welfare-priority",
    category: "welfare",
    categoryLabel: "어르신·복지",
    icon: "🚨",
    badge: "2027.1.1 시행 확정",
    title: "긴급복지 '우선드림' 시행 — 위기가구에 당일 30만 원 즉시 지원",
    highlight: "읍·면·동 현장 확인 후 당일 30만 원",
    target: "폐업·실직 등으로 갑자기 생계가 어려워진 위기가구",
    summary:
      "2027년 1월 1일부터 폐업·실직 등으로 위기에 처한 가구에 읍·면·동 공무원이 현장을 확인한 뒤 30만 원을 당일 바로 지급하는 '긴급복지 우선드림'이 시행됩니다. 기존 긴급복지지원은 시·군·구 심사를 거쳐 약 3일이 걸렸지만, 우선드림은 현장 확인 후 당일 지원해 위기 초기의 공백을 줄입니다.",
    points: [
      "2027년 1월 1일 시행 — 폐업·실직 등 위기가구에 30만 원 우선 지급",
      "읍·면·동 현장 확인 후 당일 지급 (기존 시·군·구 심사 약 3일 소요 → 당일로 단축)",
      "긴급복지 지원 결정 전 위기 초기 공백을 메우는 우선 지급",
      "부정수급이 확인되면 환수 처리",
      "출처: 재정경제부·보건복지부 「2027년부터 이렇게 달라집니다」(2026.12.31 발간)",
    ],
    when: "2027년 1월 1일 시행",
    contact: "보건복지상담센터(129) · 읍·면·동 주민센터",
  },
  {
    id: "agrifood-voucher",
    category: "welfare",
    categoryLabel: "어르신·복지",
    icon: "🥬",
    badge: "12.21 신청 개시 · 25% 인상",
    title: "농식품 바우처 25% 인상 & 국산 수산물까지 구매",
    highlight: "1인 월 5만 원 · 4인 월 12만 5,000원 · 수산물 추가",
    target: "생계급여 수급 가구 중 임산부·영유아·아동·34세 이하 청년이 포함된 가구",
    summary:
      "농림축산식품부가 2026년 12월 21일부터 2027년 농식품 바우처 신청을 받습니다. 지원금을 평균 25% 올리고, 구매 품목에 국산 어류·패류·갑각류·해조류 같은 수산물을 추가하며, 쓰지 못한 잔액의 다음 달 이월 한도도 20%로 넓어집니다.",
    points: [
      "지원금 평균 25% 인상: 1인 가구 월 4만 → 5만 원 / 2인 6만 5,000 → 8만 1,000원 / 4인 10만 → 12만 5,000원",
      "국산 수산물 추가: 어류·패류·갑각류·해조류 등 구매 가능 (기존 과일·채소·육류·잡곡·임산물 중심)",
      "이월 한도 확대: 월 지원금의 10% 미만 → 20%까지 (잔액이 한도를 넘어도 20%까지 다음 달 이월)",
      "신청 기간 2026년 12월 21일 ~ 2027년 12월 10일 (주소지 행정복지센터·농식품바우처 누리집·ARS 1551-0857)",
      "2026년 이용 가구는 별도 신청 없이 자격 확인 후 자동 지급 · 예산 866억 원, 대상 약 18만 가구",
      "출처: 농림축산식품부 2026.12.21 보도자료 · 재정경제부·보건복지부 「2027년부터 이렇게 달라집니다」(2026.12.31 발간)",
    ],
    when: "신청 2026.12.21~2027.12.10 · 2027년 1월부터 지급",
    contact: "농식품 바우처 ARS 1551-0857 · foodvoucher.go.kr · 읍·면·동 행정복지센터",
  },

  {
    id: "culture-nuri",
    category: "welfare",
    categoryLabel: "어르신·복지",
    icon: "🎟️",
    badge: "문화누리카드 2027 확정",
    title: "문화누리카드 1인 연 15만 원 · 자동재충전 기준 5만 원",
    highlight: "기본 15만 원(+추가 최대 6만 원) · 1월 15~19일 자동재충전",
    target: "6세 이상 기초생활수급자·차상위계층 등 문화누리카드 발급자",
    summary:
      "2026년 12월 21일 문화누리카드 공식 안내로 2027년 지원금과 일정이 확정됐습니다. 기본 지원금은 1인당 연 15만 원(동결)이며, 2026년 카드로 5만 원 이상 사용하고 수급자격을 유지하면 별도 신청 없이 자동 재충전됩니다.",
    points: [
      "기본 지원금 1인당 연 15만 원 (청소년기 2009~2014년생·준고령기 1963~1967년생 +1만 원, 인구감소지역 +5만 원 / 추가지원금은 예산 소진 시 조기 마감 가능)",
      "2026년 카드 사용 마감: 12월 31일(목) 23:59 (기존 3만 원 → 5만 원 이상 사용해야 2027년 자동재충전 대상)",
      "자동재충전 기간: 2027년 1월 15일(금) ~ 1월 19일(화) (완료 시 1월 말 순차 문자 안내)",
      "신규 발급·재충전: 2027년 1월 28일(목) ~ 11월 30일(화) 18시 (이용기간: 발급일~2027년 12월 31일)",
    ],
    when: "자동재충전 2027.1.15~1.19 · 신규 발급 1.28~11.30 (2026.12.21 공지 기준)",
    contact: "문화누리카드 누리집(mnuri.kr) · 고객지원센터(1544-3412) · 읍·면·동 주민센터",
  },

  // ── 결혼·출산·양육 ──
  {
    id: "child-basic-allowance",
    category: "family",
    categoryLabel: "결혼·출산·양육",
    icon: "🍼",
    badge: "법사위 통과 · 본회의 상정 불발",
    title: "아동기본수당 신설 & 지급 연령 13세 미만으로 확대",
    highlight: "월 20만~30만 원 + 가정보육 30만 원 추가",
    target: "만 13세 미만 아동 양육 가정",
    summary:
      "기존 아동수당이 '아동기본수당' 체제로 확대 개편되어 지급 연령이 9세 미만에서 13세 미만으로 늘어나고, 지원 금액도 크게 오릅니다. 「아동기본수당법」 개정안은 12월 21일 국회 법제사법위원회를 통과했으나, 12월 29일 본회의에서는 일몰법 5건 필리버스터 대치로 상정되지 못해 연내 처리 여부가 불투명합니다(임시국회 회기 2027년 1월 8일까지). 12월 31일 정부 「2027년부터 이렇게 달라집니다」 책자에도 '7월 시행' 정부안 기준으로 소개됐지만, 법안은 12월 31일 현재도 국회 본회의 계류 중이라 확정된 내용이 아닙니다. 통과 시 2027년 7월부터 시행되고 2027년 1월 1일 이후 출생아는 소급 적용, 상반기 출생아는 기존 급여를 먼저 지급한 뒤 차액을 정산합니다.",
    points: [
      "일반 지역 월 20만 원(현금 10만 + 지역사랑상품권 10만) 지급 (개정안 기준)",
      "인구감소 등 우대 지역 월 30만 원(현금 15만 + 지역상품권 15만) 지급",
      "0~1세 아동을 집에서 직접 돌보면 가정보육 가산금 월 30만 원 추가 지원",
      "13세 생일이 도래하는 달의 전달까지 매월 지급",
      "2026년 12월 21일 국회 법제사법위원회 통과 · 12월 29일 본회의 상정 불발 (일몰법 5건 필리버스터 대치 · 임시국회 2027년 1월 8일까지)",
      "법안 통과 시 2027년 7월 시행·2027년 1월 1일 출생아부터 적용 (상반기 출생아는 기존 급여 우선 지급 후 차액 정산 · 통과 전 미확정)",
      "12월 31일 정부 책자에는 '7월 시행' 정부안 기준으로 소개됐을 뿐, 아동수당법(아동기본수당법) 개정안은 국회 본회의 계류 중 (본회의 통과 전까지 확정 아님)",
    ],
    when: "법안 통과 시 2027년 7월 시행 (2027년 1월 1일 출생아부터 적용 · 상반기 출생아 차액 정산 · 통과 전 미확정)",
    contact: "복지로(bokjiro.go.kr) · 읍·면·동 주민센터",
  },
  {
    id: "marriage-birth-support",
    category: "family",
    categoryLabel: "결혼·출산·양육",
    icon: "💐",
    badge: "결혼·출산 통합 지원",
    title: "혼인지원금(부부 100만 원) & 아이맞이지원금 신설",
    highlight: "혼인 부부 100만 원 · 출산 최대 2,000만 원",
    target: "신혼부부 및 출산 가정",
    summary:
      "복잡하게 흩어져 있던 결혼·출산 현금 지원을 한눈에 체감할 수 있도록 통합·확대해 초기 가계 부담을 덜어줍니다. 혼인지원금은 중앙정부 안(1인당 50만 원, 부부 합 100만 원)과 경남도 발표(가구당 100만 원, 생애 1회) 모두 부부 100만 원으로, 지급 기준 표기가 달라 함께 안내합니다.",
    points: [
      "혼인지원금: 2027년 1월 1일 이후 혼인신고한 부부 대상 — 중앙정부(인구전략위원회) 안은 1인당 50만 원(부부 합 100만 원), 경남도 발표는 가구당 100만 원(생애 1회)",
      "중앙정부 혼인지원금은 관계 법령 개정과 세부 지급 절차를 거쳐 2027년 하반기부터 신청·지급 예정",
      "1세 미만 아이맞이지원금: 첫째 1,000만 · 둘째 1,200만 · 셋째 이상 1,500만 원 (우대지역 +500만 원, 분기별 분할 지급)",
      "아이맞이지원금은 첫만남이용권·부모급여 등을 통합·재구조화한 것으로, 우대지역 셋째 이상은 최대 2,000만 원",
      "0~2세 보육료 인상 및 어린이집 급·간식비 지원 예산도 국회에서 추가 증액",
      "아이맞이지원금·중앙정부 혼인지원금 모두 법령 개정 전 확정 전 안 — 국회 법령 개정과 세부 지급 절차에 따라 시행 시기·요건이 달라질 수 있음",
    ],
    when: "법령 개정 전 확정 전 안 · 아이맞이지원금 2027년 7월 시행 예정(2027년 1월 1일 출생아부터) · 혼인지원금 2027년 하반기 신청·지급 예정 · 세부 신청 기준 연초 공고",
    contact: "보건복지상담센터(129) · 복지로 · 거제시청",
  },
  {
    id: "welfare-auto-payment",
    category: "family",
    categoryLabel: "결혼·출산·양육",
    icon: "📬",
    badge: "2027.1.21 시행 확정",
    title: "아동수당·부모급여·첫만남이용권, 신청 없이 자동 지급",
    highlight: "출생한 달부터 자동 지급 · 원치 않으면 미지급 의사 표시",
    target: "2027년 1월 21일 시행 이후 출생아 보호자 · 2017년생 이후 아동(아동수당)",
    summary:
      "「복지급여 신청주의 개선 6법」(2026년 10월 20일 공포, 법률 제22101호 등)이 2027년 1월 21일 시행됩니다. 이날부터 아동수당·부모급여·첫만남이용권은 보호자가 신청하지 않아도 출생한 달부터 자동으로 지급되고, 현행 아동수당은 2027년부터 만 10세 미만(2017년생 이후)으로 대상이 넓어집니다.",
    points: [
      "2026년 10월 20일 공포(법률 제22101호 등) · 2027년 1월 21일 시행 확정",
      "아동수당·부모급여·첫만남이용권: 신청 없이 출생한 달부터 자동 지급",
      "보호자가 원하지 않으면 미지급 의사를 표시할 수 있음",
      "현행 아동수당 대상 연령: 2027년부터 만 10세 미만(2017년생 이후)으로 확대",
      "아동기본수당법이 국회를 통과하면 만 13세 미만·월 20만~30만 원 체계로 한 번 더 개편 예정 (법안 통과 전·본회의 상정 불발)",
    ],
    when: "2027년 1월 21일 시행 확정",
    contact: "보건복지상담센터(129) · 복지로(bokjiro.go.kr) · 읍·면·동 주민센터",
  },

  // ── 농업인·농촌 ──
  {
    id: "farm-direct-payment",
    category: "farm",
    categoryLabel: "농업인·농촌",
    icon: "🌾",
    badge: "공익직불 3조 원 시대",
    title: "밭직불금 대폭 인상 & 농산물 가격안정제 신규 도입",
    highlight: "공익직불 3조 615억 원 · 밭 단가 현실화",
    target: "농업경영체 등록 농업인",
    summary:
      "농림축산식품부 예산이 역대 최대 수준으로 편성되면서, 논보다 낮았던 밭직불금 단가가 크게 오르고 농산물 가격 하락 시 보전해 주는 가격안정제가 새로 도입됩니다. 양파·마늘 농가는 12월 31일까지 재배면적 신고기간이 연장됐습니다.",
    points: [
      "밭 비진흥지역 직불금 지급단가를 논 수준에 가깝게 대폭 인상 추진",
      "농산물 가격안정제(양파·마늘): 평년 도매가 80% 보장, 1,000㎡ 이상 재배 농가 대상",
      "재배면적 신고기간 2026년 12월 31일까지 연장 (자조금 미납 시 20% 차감)",
      "전략작물직불제 단가 인상·신규 품목 확대, 농업 외 종합소득 제외 기준(기존 3,700만 원) 완화 추진",
    ],
    when: "2027년 농정 사업 일정에 따라 신청 (직불금 봄철 접수 · 가격안정제 재배면적 신고 2026년 12월 31일까지)",
    contact: "거제시 농업기술센터 · 국립농산물품질관리원 · 읍·면사무소",
  },
  {
    id: "farm-direct-payment-fertilizer",
    category: "farm",
    categoryLabel: "농업인·농촌",
    icon: "🧪",
    badge: "2027.1.1 시행 확정",
    title: "기본형 공익직불제 '비료 사용기준' 준수의무 강화 — 2개 이상 부적합 시 10% 감액",
    highlight: "비료 사용기준 4항목 중 2개 이상 부적합 → 직불금 10% 감액",
    target: "기본형 공익직불금을 받는 농업경영체",
    summary:
      "농촌진흥청이 2026년 12월 28일 공식 보도자료로 발표한 '기본형 공익직불제 비료 사용기준' 개정에 따라 2027년 1월 1일부터 비료 사용기준 준수 의무가 강화됩니다. 산도(pH)·유기물·유효인산·교환성 칼륨 4개 점검 항목 중 2개 이상이 부적합하면 기본형 공익직불금이 10% 감액됩니다.",
    points: [
      "점검 항목 4개(산도 pH·유기물·유효인산·교환성 칼륨) 중 2개 이상 부적합 시 기본형 공익직불금 10% 감액",
      "기존 1·2·3차 판정 중 3차 개선 판정 폐지 → 2차 검사 결과만으로 최종 적합·감액 확정",
      "경과조치: 개정 시행 전 1차 부적합 필지 및 2026년 9월 1일~12월 31일 채취 시료는 종전 3차 판정 적용",
      "개정 규정에 따른 실질 감액 대상은 2028년부터 발생",
      "출처: 농촌진흥청 2026년 12월 28일 공식 보도자료",
    ],
    when: "2027년 1월 1일 시행 확정 (실질 감액 대상은 2028년부터)",
    contact: "농촌진흥청 · 거제시 농업기술센터 · 국립농산물품질관리원 · 읍·면사무소",
  },
  {
    id: "farm-insurance-rural",
    category: "farm",
    categoryLabel: "농업인·농촌",
    icon: "🚜",
    badge: "기후·농촌 안전망",
    title: "농업재해보험 80개 품목 확대 & 농어촌 기본소득 36개 군 확대",
    highlight: "재해보험 80개 품목 · 농어촌 기본소득 월 15만 원",
    target: "농업인·청년농 및 시범사업 지역 주민",
    summary:
      "이상기후에 대비해 농작물재해보험과 수입안정보험 품목이 넓어지고, 인구소멸 농어촌 기본소득 시범지역도 전국 36개 군으로 대폭 확대되며 국고보조율도 40%에서 50%로 상향됩니다.",
    points: [
      "농작물재해보험 80개 품목 · 수입안정보험 30개 품목으로 보장 범위 확대",
      "청년농 영농정착지원금·공공임대 농지 공급 확대 및 노후 농기계 저금리 정책자금 보강",
      "농어촌 기본소득 시범사업 17개→36개 군 확대 (주민 1인당 월 15만 원 지역사랑상품권 · 국고보조율 40%→50% 상향 / 경남 산청 등 신규 포함, ※ 거제시는 시범 군 제외)",
    ],
    when: "2027년 1월부터 순차 시행",
    contact: "지역 농협(재해보험) · 농식품부 · 거제시 농업기술센터",
  },

  // ── 청년·직장인·세금 ──
  {
    id: "wage-and-insurance",
    category: "work",
    categoryLabel: "청년·직장인·세금",
    icon: "💵",
    badge: "임금·4대보험 변화",
    title: "최저임금 10,700원 · 건강보험료율 7.19% 동결",
    highlight: "월 223만 6,300원 · 건보료 동결",
    target: "근로자·자영업자·건강보험 및 국민연금 가입자",
    summary:
      "2027년 최저임금이 3.7% 오르고 건강보험료율은 동결됩니다. 다만 국민연금 보험료율은 개편 일정에 따라 0.5%p 인상되므로 급여 명세서 변화를 미리 알아두면 좋습니다.",
    points: [
      "2027년 최저임금: 시급 10,700원 (2026년 10,320원 대비 380원↑ / 주 40시간 월 2,236,300원)",
      "건강보험료율: 직장·지역 모두 7.19% 동결 (농어업인 22% 경감 혜택 별도 유지)",
      "국민연금 보험료율: 9.5% → 10.0% 단계 인상 (직장인은 본인 5% · 회사 5% 분담)",
    ],
    when: "2027년 1월 1일부터 적용",
    contact: "고용노동부(1350) · 건강보험공단(1577-1000) · 국민연금(1355)",
  },
  {
    id: "pension-youth-credit",
    category: "work",
    categoryLabel: "청년·직장인·세금",
    icon: "🏦",
    badge: "2027년 국민연금 개편",
    title: "청년 생애 첫 연금보험료 국가 지원 & 군복무·출산크레딧 확대",
    highlight: "첫 연금보험료 1개월분 전액 지원 · 출산크레딧 둘째 15개월",
    target: "2027년 만 18세가 되는 청년(2009년생부터) · 군 복무자 · 다자녀 국민연금 가입자",
    summary:
      "2027년부터 만 18세가 되는 청년의 생애 첫 국민연금 보험료 1개월분을 국가가 전액 지원합니다. 군복무크레딧은 최대 12개월에서 복무기간 전체로, 출산크레딧은 둘째아 기준 12개월에서 15개월로 늘어납니다.",
    points: [
      "청년 생애 첫 연금보험료 지원: 2027년 1월 1일 이후 만 18세가 되는 청년(2009년생부터)이 27세 생일 전까지 신청하면 기준소득월액 하한액에 해당하는 연금보험료 1개월분(약 4만 1,000~4만 2,000원)을 국가가 전액 지원",
      "신청은 본인 또는 부모(법정대리인)가 국민연금공단 누리집·모바일 앱 '내 곁에 국민연금'·전화·방문으로 가능 (소득이 없어도 신청 가능 · 2009년생은 2026년 10월부터 사전신청)",
      "군복무크레딧: 최대 12개월 → 복무기간 전체로 확대 (육군·해병대 18개월, 해군 20개월, 공군·사회복무요원 21개월 · 2027년 제대자부터, 6개월 미만 복무도 인정)",
      "출산크레딧: 둘째아 12개월 → 15개월 확대 (첫째 12개월·셋째 이상 18개월 유지 · 2027년 이후 얻는 둘째 자녀부터)",
      "출처: 재정경제부·보건복지부 「2027년부터 이렇게 달라집니다」(2026.12.31 발간)",
    ],
    when: "2027년 1월 1일 시행 (군복무크레딧은 2027년 제대자부터)",
    contact: "국민연금공단(1355) · 내 곁에 국민연금 앱 · nps.or.kr",
  },
  {
    id: "youth-and-tax",
    category: "work",
    categoryLabel: "청년·직장인·세금",
    icon: "🏠",
    badge: "청년·세제 절약",
    title: "월세 세액공제 한도 1,400만 원 & 청년미래적금 소득 제한 폐지",
    highlight: "월세 공제 400만 원↑ · 만 19~34세 누구나 가입",
    target: "무주택 세입자·직장인·만 18~34세 청년",
    summary:
      "월세 세액공제 한도가 연 1,000만 원에서 1,400만 원으로 넓어지고, 청년 자산 형성과 주거비·첫 연금 지원 문턱도 크게 낮아집니다.",
    points: [
      "월세 세액공제 한도 연 1,000만 원 → 1,400만 원 확대, 인적공제 소득 요건 완화",
      "청년미래적금: 일반형 소득 요건 전면 폐지(만 19~34세 누구나 가입), 우대형 정부 기여금 확대",
      "2009년생(만 18세) 생애 첫 국민연금 보험료 1개월분(약 4만 1,000원) 국가 지원 · 청년월세지원 연령·요건 완화",
      "군복무크레딧 복무기간 전체 인정·출산크레딧 둘째아 15개월 확대는 '청년 생애 첫 연금보험료·크레딧' 카드 참고",
    ],
    when: "2027년 1월부터 시행",
    contact: "국세청(126) · 온통청년(youthcenter.go.kr) · 거제시청",
  },
];

const RELATED_LINKS = [
  { href: "/welfare", icon: "📋", label: "거제시 복지 혜택" },
  { href: "/support/farm", icon: "🌾", label: "농업직불금 안내" },
  { href: "/support/youth", icon: "💰", label: "청년 지원금 모음" },
  { href: "/tips/insurance", icon: "🏥", label: "건강보험료 절감" },
];

export default function Benefits2027Page() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");

  const filteredBenefits =
    selectedCategory === "all"
      ? BENEFITS
      : BENEFITS.filter((item) => item.category === selectedCategory);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-[76px] sm:pt-[112px] pb-16 sm:pb-24">
        <div className="flex items-center justify-between gap-3 mb-2">
          <Link
            href="/tips"
            className="inline-flex items-center min-h-[44px] t-caption font-bold text-foreground/60 hover:text-primary"
          >
            ← 생활정보 센터로 돌아가기
          </Link>
          <KakaoShareButton
            title="[참농꾼 생활정보] 2027년 예산 확대 · 달라지는 제도 & 혜택 총정리"
            text="국가예산 825조·거제예산 1.4조! 기초연금·아동기본수당·밭직불금·최저임금·거제 치매검사비 확대까지 미리 확인하세요."
            url="/tips/2027-benefits"
            imageUrl="/og/og-info.png"
            label="이웃에게 공유하기"
          />
        </div>

        <PageHeader
          kicker="2027 Special Guide"
          title={
            <>
              2027년 달라지는 제도와{" "}
              <span className="text-primary">예산 확대 혜택</span>
            </>
          }
          icon="📢"
          className="!mb-6 sm:!mb-8"
        >
          2027년 정부 예산(825조 원)과 거제시 예산(1조 4,152억 원)이 크게 늘어난 만큼,
          우리 생활과 농사에 꼭 필요한 새로운 지원금과 달라지는 제도를 미리 정리해 드립니다.
        </PageHeader>

        {/* 한눈에 보는 2027 핵심 숫자 배너 */}
        <section className="rounded-3xl bg-primary text-white p-5 sm:p-7 mb-7 sm:mb-9 shadow-lg shadow-primary/15">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-extrabold tracking-wide">
              ✨ 2026년 12월 국회 확정 예산 기준
            </span>
            <span className="text-xs text-white/75 font-medium">
              2026.12.31 업데이트
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {BUDGET_HIGHLIGHTS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl bg-white/10 border border-white/15 p-3.5 sm:p-4"
              >
                <div className="text-xs text-white/80 font-semibold">
                  {stat.label}
                </div>
                <div className="text-lg sm:text-xl font-serif font-black mt-1 tracking-tight">
                  {stat.value}
                </div>
                <div className="t-meta text-white/75 mt-1">
                  {stat.sub}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 분야별 빠른 필터 버튼 */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 sm:mb-8 scrollbar-hide"
          role="tablist"
          aria-label="혜택 분야 선택"
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[42px] px-4 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                  active
                    ? "bg-primary text-white shadow-sm"
                    : "bg-white text-foreground/75 border border-primary/15 hover:border-primary/35 hover:text-primary"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* 혜택 상세 카드 리스트 */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 mb-10">
          {filteredBenefits.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-3xl p-5 sm:p-6 border border-primary/12 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                <div className="flex items-center gap-2">
                  <span
                    className="w-9 h-9 rounded-xl bg-primary/8 grid place-items-center text-lg shrink-0"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="t-meta font-extrabold px-2.5 py-1 rounded-full bg-primary/10 text-primary">
                    {item.categoryLabel}
                  </span>
                  <span className="t-meta font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800">
                    {item.badge}
                  </span>
                </div>
              </div>

              <h2 className="t-h2 text-foreground leading-snug">{item.title}</h2>

              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-sm sm:text-base font-black">
                <span aria-hidden="true">🎯</span>
                <span>{item.highlight}</span>
              </div>

              <p className="t-caption font-bold text-[#9c4221] mt-3">
                대상: {item.target}
              </p>

              <p className="t-body text-foreground/75 mt-2">{item.summary}</p>

              <ul className="mt-3.5 space-y-1.5 rounded-2xl bg-[#fbfaf5] border border-primary/8 p-3.5 sm:p-4">
                {item.points.map((pt, idx) => (
                  <li
                    key={idx}
                    className="t-caption text-foreground/80 flex items-start gap-2 leading-relaxed"
                  >
                    <span className="text-primary font-black mt-0.5" aria-hidden="true">
                      ✓
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3.5 pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-xs text-foreground/60 font-medium">
                <span>📅 시행 시기: {item.when}</span>
                <span>☎️ 문의·신청: {item.contact}</span>
              </div>
            </article>
          ))}
        </div>

        {/* 공유 & 관련 생활정보 바로가기 */}
        <section className="rounded-3xl bg-primary/[0.05] border border-primary/12 p-5 sm:p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 pb-5 border-b border-primary/10">
            <div>
              <h3 className="t-h3 text-foreground">
                가족·이웃에게도 미리 알려주세요!
              </h3>
              <p className="t-caption text-foreground/65 mt-1">
                모르면 놓치기 쉬운 2027년 지원금과 혜택을 카카오톡으로 바로 전할 수 있어요.
              </p>
            </div>
            <KakaoShareButton
              title="[참농꾼 생활정보] 2027년 예산 확대 · 달라지는 제도 & 혜택 총정리"
              text="2027년 기초연금·아동기본수당·혼인지원금·밭직불금·최저임금·거제 60세 이상 치매검사비 지원까지 한눈에 보기!"
              url="/tips/2027-benefits"
              imageUrl="/og/og-info.png"
              label="카카오톡 공유하기"
            />
          </div>

          <h4 className="t-caption font-extrabold text-primary mb-3">
            함께 보면 좋은 생활정보
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {RELATED_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="flex items-center justify-center gap-1.5 min-h-[46px] px-3 rounded-2xl bg-white border border-primary/12 text-xs sm:text-sm font-bold text-foreground hover:border-primary/35 hover:text-primary transition-colors text-center"
              >
                <span aria-hidden="true">{link.icon}</span>
                <span>{link.label}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* 안내 문구 */}
        <div className="rounded-2xl bg-white/80 border border-gray-200/80 p-4 sm:p-5 text-xs sm:text-sm text-foreground/65 leading-relaxed">
          <p className="font-bold text-foreground/80 mb-1">
            💡 신청 전 꼭 확인해 주세요
          </p>
          <p>
            이 안내는 2026년 12월 확정된 2027년도 정부 본예산(825조 원) 및 거제시 본예산(1조 4,152억 원),
            경상남도 시책 발표, 관계 부처 발표와 재정경제부·보건복지부 「2027년부터 이렇게 달라집니다」(2026.12.31) 내용을 바탕으로 미리 정리한 정보입니다. 일부 사업은 연초 시행령 및 지자체 세부 지침에 따라
            신청 시기와 세부 요건이 달라질 수 있으므로, 실제 신청 전 <strong>복지로·정부24·거제시청 홈페이지</strong> 또는
            가까운 <strong>면·동 주민센터</strong> 공고를 함께 확인해 주세요.
          </p>
        </div>
      </main>

      <ScrollToTop />
    </div>
  );
}
