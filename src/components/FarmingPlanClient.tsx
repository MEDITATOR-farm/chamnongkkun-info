"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import KakaoShareButton from "@/components/KakaoShareButton";
import ScrollHintRow from "@/components/ScrollHintRow";
import { useAdminSession } from "@/hooks/useAdminSession";

export interface FarmingTask {
  id: string;
  zone: string;
  scenarios: string[];
  priority: "필수" | "권장" | "여유";
  title: string;
  tip: string;
}

export interface WeeklyBlock {
  id: string;
  weekLabel: string;
  dateRange: string;
  month: number;
  weekOfMonth: number;
  season: string;
  headline: string;
  tasks: FarmingTask[];
}

export interface ScenarioZone {
  area: string;
  crops: string;
  color: string;
}

export interface FarmingScenario {
  id: "A" | "B" | "C";
  badge: string;
  name: string;
  subtitle: string;
  summary: string;
  weekendEffort: string;
  firstHarvest: string;
  pros: string[];
  watchouts: string[];
  zones: ScenarioZone[];
}

export interface CropInfo {
  name: string;
  group: string;
  verdict: string;
  wetScore: number;
  windScore: number;
  easyScore: number;
  plantTime: string;
  harvestTime: string;
  reason: string;
  tip: string;
}

export interface FarmingPlanData {
  meta: {
    title: string;
    farmLocation: string;
    baseDate: string;
    diaryRef: string;
  };
  diagnosis: {
    headline: string;
    summary: string;
    currentStatus: {
      zone: string;
      icon: string;
      items: string[];
      caution: string;
    }[];
    threeRules: {
      no: number;
      title: string;
      desc: string;
    }[];
  };
  scenarios: FarmingScenario[];
  crops: CropInfo[];
  weeklyPlan: WeeklyBlock[];
}

interface CustomTask extends FarmingTask {
  weekId: string;
}

interface WorkLogEntry {
  id: number;
  date: string;
  zone: string;
  weather: string;
  content: string;
}

const STORAGE_SCENARIO = "farming-scenario-v1";
const STORAGE_DONE = "farming-done-tasks-v1";
const STORAGE_CUSTOM = "farming-custom-tasks-v1";
const STORAGE_LOGS = "farming-work-logs-v1";

const ZONES = ["전체", "비닐하우스", "노지·배수", "기존과수", "엄나무·복분자", "대파", "신규과수"];

const ZONE_BADGE_CLASS: Record<string, string> = {
  비닐하우스: "bg-sky-500/12 text-sky-900 border-sky-500/20",
  "노지·배수": "bg-amber-600/12 text-amber-950 border-amber-600/20",
  기존과수: "bg-emerald-600/12 text-emerald-950 border-emerald-600/20",
  "엄나무·복분자": "bg-rose-600/12 text-rose-950 border-rose-600/20",
  대파: "bg-teal-600/12 text-teal-950 border-teal-600/20",
  신규과수: "bg-purple-600/12 text-purple-950 border-purple-600/20",
  기타: "bg-foreground/8 text-foreground/75 border-foreground/15",
};

// 현재 날짜 기준 가장 가까운 주차 블록 인덱스 계산
function findCurrentWeekIndex(blocks: WeeklyBlock[]): number {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const wom = Math.min(4, Math.ceil(d / 7));

  let exact = blocks.findIndex((b) => b.month === m && b.weekOfMonth === wom);
  if (exact >= 0) return exact;

  // 같은 달 블록 중 가장 가까운 주차 찾기
  const sameMonth = blocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => b.month === m);
  if (sameMonth.length > 0) {
    sameMonth.sort((a, b) => Math.abs(a.b.weekOfMonth - wom) - Math.abs(b.b.weekOfMonth - wom));
    return sameMonth[0].i;
  }
  return 0;
}

// 휴대폰/PC 캘린더용 .ics 파일 생성 (선택한 시나리오의 1년 치 매주 주말 농사 알림!)
function buildIcsFile(scenario: FarmingScenario, blocks: WeeklyBlock[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Chamnongkkun//Siljil Farming Plan//KO",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:참농꾼 실질농사 (${scenario.id}안)`,
  ];

  const nowYear = new Date().getFullYear();

  blocks.forEach((b, idx) => {
    const activeTasks = b.tasks.filter(
      (t) => t.scenarios.includes("ALL") || t.scenarios.includes(scenario.id)
    );
    if (!activeTasks.length) return;

    const year = b.month === 12 ? nowYear : nowYear + 1;
    const dayStart = Math.min(25, Math.max(1, (b.weekOfMonth - 1) * 7 + 5));
    const dt = new Date(year, b.month - 1, dayStart);
    // 해당 주의 토요일로 맞추기
    const diffToSat = (6 - dt.getDay() + 7) % 7;
    dt.setDate(dt.getDate() + diffToSat);

    const yStr = String(dt.getFullYear());
    const mStr = String(dt.getMonth() + 1).padStart(2, "0");
    const dStr = String(dt.getDate()).padStart(2, "0");

    const summary = `[참농꾼 농사] ${b.weekLabel} - ${b.headline}`;
    const desc = activeTasks
      .map((t, ti) => `${ti + 1}. [${t.zone}/${t.priority}] ${t.title}`)
      .join("\\n");

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:chamnongkkun-farming-${scenario.id}-${idx}@chamnongkkun.com`);
    lines.push(`DTSTART;VALUE=DATE:${yStr}${mStr}${dStr}`);
    lines.push(`SUMMARY:${summary}`);
    lines.push(`DESCRIPTION:${desc}`);
    lines.push("BEGIN:VALARM");
    lines.push("TRIGGER:-PT14H");
    lines.push("ACTION:DISPLAY");
    lines.push(`DESCRIPTION:${summary}`);
    lines.push("END:VALARM");
    lines.push("END:VEVENT");
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-16 text-foreground/60 font-semibold shrink-0">{label}</span>
      <div className="flex-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className={`h-2 flex-1 rounded-full ${
              n <= score
                ? score >= 4
                  ? "bg-emerald-600"
                  : score === 3
                  ? "bg-amber-500"
                  : "bg-rose-500"
                : "bg-foreground/10"
            }`}
          />
        ))}
      </div>
      <span className="w-7 text-right font-black text-foreground/75">{score}/5</span>
    </div>
  );
}

export default function FarmingPlanClient({ data }: { data: FarmingPlanData }) {
  // 운영자 기능(시나리오·개인 할 일 체크·기록장)은 서버에서 관리자 세션을 확인한 뒤에만 보여 줍니다.
  // 방문자(그리고 확인 중)에게는 공개 정보인 토양 진단·작물 추천만 렌더링합니다.
  const { isAdmin } = useAdminSession();
  const [activeTab, setActiveTabState] = useState<"weekly" | "scenarios" | "crops">("weekly");
  const effectiveTab = isAdmin ? activeTab : "crops";
  const setActiveTab = setActiveTabState;
  const [scenarioId, setScenarioId] = useState<"A" | "B" | "C">("A");
  const [selectedZone, setSelectedZone] = useState("전체");
  const [currentWeekIdx, setCurrentWeekIdx] = useState(0);
  const [expandedWeekIds, setExpandedWeekIds] = useState<Record<string, boolean>>({});

  // 완료 체크 (taskId -> 완료 날짜 문자열)
  const [doneMap, setDoneMap] = useState<Record<string, string>>({});
  // 나만의 할 일 추가
  const [customTasks, setCustomTasks] = useState<CustomTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskZone, setNewTaskZone] = useState("비닐하우스");
  const [newTaskWeekId, setNewTaskWeekId] = useState(data.weeklyPlan[0]?.id || "");
  const [newTaskPriority, setNewTaskPriority] = useState<"필수" | "권장" | "여유">("필수");

  // 주말 영농 작업 기록장
  const [workLogs, setWorkLogs] = useState<WorkLogEntry[]>([]);
  const [logDate, setLogDate] = useState(data.meta.baseDate);
  const [logZone, setLogZone] = useState("비닐하우스");
  const [logWeather, setLogWeather] = useState("맑음 · 바람 보통");
  const [logContent, setLogContent] = useState("");
  const [copyToast, setCopyToast] = useState("");

  // 작물 도감 필터
  const [cropFilter, setCropFilter] = useState<"전체" | "강력 추천" | "희망 작물" | "기존 보유" | "주의">("전체");

  // 초기 복원
  useEffect(() => {
    const idx = findCurrentWeekIndex(data.weeklyPlan);
    setCurrentWeekIdx(idx);
    const curWeek = data.weeklyPlan[idx];
    if (curWeek) {
      setNewTaskWeekId(curWeek.id);
      setExpandedWeekIds({
        [curWeek.id]: true,
        ...(data.weeklyPlan[idx + 1] ? { [data.weeklyPlan[idx + 1].id]: true } : {}),
      });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    setLogDate(todayStr);

    try {
      const savedSc = localStorage.getItem(STORAGE_SCENARIO);
      if (savedSc === "A" || savedSc === "B" || savedSc === "C") setScenarioId(savedSc);

      const savedDone = localStorage.getItem(STORAGE_DONE);
      if (savedDone) setDoneMap(JSON.parse(savedDone));

      const savedCustom = localStorage.getItem(STORAGE_CUSTOM);
      if (savedCustom) setCustomTasks(JSON.parse(savedCustom));

      const savedLogs = localStorage.getItem(STORAGE_LOGS);
      if (savedLogs) setWorkLogs(JSON.parse(savedLogs));
    } catch {
      // ignore
    }
  }, [data.weeklyPlan]);

  const currentScenario = data.scenarios.find((s) => s.id === scenarioId) || data.scenarios[0];

  const changeScenario = (id: "A" | "B" | "C") => {
    setScenarioId(id);
    try {
      localStorage.setItem(STORAGE_SCENARIO, id);
    } catch {
      // ignore
    }
  };

  const toggleDone = (taskId: string) => {
    setDoneMap((prev) => {
      const next = { ...prev };
      if (next[taskId]) {
        delete next[taskId];
      } else {
        next[taskId] = new Date().toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit" });
      }
      try {
        localStorage.setItem(STORAGE_DONE, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const addCustomTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const item: CustomTask = {
      id: `custom-${Date.now()}`,
      weekId: newTaskWeekId || data.weeklyPlan[currentWeekIdx]?.id || "",
      zone: newTaskZone,
      scenarios: ["ALL"],
      priority: newTaskPriority,
      title: trimmed,
      tip: "내가 직접 등록한 농장 할 일입니다.",
    };
    const next = [item, ...customTasks];
    setCustomTasks(next);
    setNewTaskTitle("");
    try {
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const removeCustomTask = (id: string) => {
    const next = customTasks.filter((t) => t.id !== id);
    setCustomTasks(next);
    try {
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addWorkLog = (e: React.FormEvent) => {
    e.preventDefault();
    const text = logContent.trim();
    if (!text) return;
    const entry: WorkLogEntry = {
      id: Date.now(),
      date: logDate,
      zone: logZone,
      weather: logWeather,
      content: text,
    };
    const next = [entry, ...workLogs];
    setWorkLogs(next);
    setLogContent("");
    try {
      localStorage.setItem(STORAGE_LOGS, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const deleteWorkLog = (id: number) => {
    if (!window.confirm("이 작업 기록을 삭제할까요?")) return;
    const next = workLogs.filter((l) => l.id !== id);
    setWorkLogs(next);
    try {
      localStorage.setItem(STORAGE_LOGS, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const downloadIcs = () => {
    const ics = buildIcsFile(currentScenario, data.weeklyPlan);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chamnongkkun-farming-scenario-${currentScenario.id}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setCopyToast("📅 1년 치 주말 농사 알림 파일(.ics)을 내려받았습니다! 파일을 열면 휴대폰 캘린더에 자동 등록됩니다.");
    window.setTimeout(() => setCopyToast(""), 5000);
  };

  const copyWorkLogs = async () => {
    if (!workLogs.length) return;
    const text = workLogs
      .map((l) => `[${l.date}] (${l.zone} · ${l.weather})\n${l.content}`)
      .join("\n\n---\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopyToast("📋 작업 기록을 클립보드에 복사했습니다! 카톡이나 농부일기에 바로 붙여넣으세요.");
      window.setTimeout(() => setCopyToast(""), 4000);
    } catch {
      setCopyToast("복사에 실패했습니다. 화면에서 직접 선택해 복사해 주세요.");
      window.setTimeout(() => setCopyToast(""), 3500);
    }
  };

  // 현재 시나리오에 맞는 주차별 할 일 합치기
  const mergedWeekly = useMemo(() => {
    return data.weeklyPlan.map((block) => {
      const baseTasks = block.tasks.filter(
        (t) => t.scenarios.includes("ALL") || t.scenarios.includes(scenarioId)
      );
      const extras = customTasks.filter((c) => c.weekId === block.id);
      const all = [...extras, ...baseTasks];
      const filtered =
        selectedZone === "전체" ? all : all.filter((t) => t.zone === selectedZone);
      return { ...block, allTasks: all, tasks: filtered };
    });
  }, [data.weeklyPlan, scenarioId, customTasks, selectedZone]);

  const currentWeek = mergedWeekly[currentWeekIdx] || mergedWeekly[0];
  const thisWeekRemaining = currentWeek
    ? currentWeek.allTasks.filter((t) => !doneMap[t.id])
    : [];

  const totalTasksCount = mergedWeekly.reduce((sum, w) => sum + w.allTasks.length, 0);
  const doneTasksCount = mergedWeekly.reduce(
    (sum, w) => sum + w.allTasks.filter((t) => Boolean(doneMap[t.id])).length,
    0
  );
  const overallPct = totalTasksCount ? Math.round((doneTasksCount / totalTasksCount) * 100) : 0;

  const filteredCrops = useMemo(() => {
    if (cropFilter === "전체") return data.crops;
    if (cropFilter === "강력 추천") return data.crops.filter((c) => c.verdict === "강력 추천");
    if (cropFilter === "희망 작물") return data.crops.filter((c) => c.group.includes("희망"));
    if (cropFilter === "기존 보유") return data.crops.filter((c) => c.group.includes("기존"));
    return data.crops.filter((c) => c.verdict.includes("비추천") || c.verdict.includes("조건부"));
  }, [data.crops, cropFilter]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* ── 알림 토스트 ── */}
      {copyToast && (
        <div className="fixed bottom-20 md:bottom-8 left-1/2 -translate-x-1/2 z-[200] max-w-md w-[92%] px-5 py-3.5 rounded-2xl bg-primary text-white text-xs sm:text-sm font-bold shadow-2xl text-center">
          {copyToast}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 최상단: 🔔 이번 주 해야 할 일 자동 알림 배너 + 시나리오 선택 + 캘린더 알림  */}
      {/* (운영자 전용 — 관리자 세션 확인 후에만 렌더링)                              */}
      {/* ===================================================================== */}
      {isAdmin && (
      <section className="rounded-3xl p-5 sm:p-8 bg-gradient-to-br from-[#1d3b31] to-[#2d5a4c] text-white shadow-xl border border-white/10 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-amber-300/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 relative">
          <div className="space-y-2.5 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-black">
                <span>🔔</span>
                <span>이번 주 농사 알림 · {currentWeek?.weekLabel}</span>
              </span>
              <span className="text-xs text-white/70 font-semibold">
                {currentWeek?.season} ({currentWeek?.dateRange})
              </span>
            </div>

            <h2 className="t-h2">
              {currentWeek?.headline}
            </h2>

            {thisWeekRemaining.length > 0 ? (
              <div className="pt-1 space-y-1.5">
                <p className="text-xs sm:text-sm text-amber-200 font-bold">
                  이번 주말에 남은 할 일 {thisWeekRemaining.length}건:
                </p>
                <ul className="space-y-1 text-xs sm:text-sm text-white/90">
                  {thisWeekRemaining.slice(0, 3).map((t) => (
                    <li key={t.id} className="flex items-start gap-2">
                      <span className="text-amber-300 shrink-0">•</span>
                      <span>
                        <strong className="text-amber-200">[{t.zone}]</strong> {t.title}
                      </span>
                    </li>
                  ))}
                  {thisWeekRemaining.length > 3 && (
                    <li className="text-xs text-white/65 pl-4">
                      외 {thisWeekRemaining.length - 3}건 더 있습니다.
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-emerald-200 font-bold pt-1">
                🎉 이번 주 할 일을 모두 완료하셨습니다! 아래 작업 기록장에 오늘의 흔적을 남겨보세요.
              </p>
            )}
          </div>

          {/* 우측: 적용 시나리오 & 휴대폰 캘린더 알림 내보내기 */}
          <div className="flex flex-col gap-2.5 md:w-64 shrink-0 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15">
            <div className="text-xs font-bold text-white/70">현재 적용 중인 노지 시나리오</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(["A", "B", "C"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => changeScenario(id)}
                  className={`min-h-[44px] py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    scenarioId === id
                      ? "bg-amber-400 text-[#1a2a24] shadow-sm"
                      : "bg-white/10 text-white/80 hover:bg-white/20"
                  }`}
                >
                  {id}안
                </button>
              ))}
            </div>
            <p className="text-xs text-white/85 leading-snug">
              {currentScenario.name.replace(/^시나리오 [ABC] · /, "")}
            </p>

            <button
              type="button"
              onClick={downloadIcs}
              className="mt-1 w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-white text-[#1d3b31] hover:bg-amber-50 text-xs font-black transition-all active:scale-95 cursor-pointer shadow-sm"
            >
              📅 휴대폰 캘린더 매주 알림 (.ics)
            </button>
            <div className="flex items-center justify-between text-xs text-white/75 pt-1">
              <span>연간 완료 {doneTasksCount}/{totalTasksCount} ({overallPct}%)</span>
              <KakaoShareButton
                title={`[참농꾼 실질농사] ${currentWeek?.weekLabel} 할 일`}
                text={`${currentWeek?.headline} — ${currentScenario.name}`}
                url="/farming"
                label="공유"
                compact
              />
            </div>
          </div>
        </div>
      </section>
      )}

      {/* ── 메인 3개 탭 바 (운영자 전용) ── */}
      {isAdmin && (
      <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-primary/8 border border-primary/10">
        {(
          [
            ["weekly", "📅 매주 할 일 · 기록"],
            ["scenarios", "🗺️ 노지 시나리오 3안"],
            ["crops", "🌱 토양진단 · 작물추천"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`py-3 px-2 rounded-xl text-xs sm:text-sm font-black transition-all cursor-pointer active:scale-95 ${
              activeTab === id
                ? "bg-primary text-white shadow-md"
                : "text-foreground/70 hover:text-foreground hover:bg-white/60"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      )}

      {/* ===================================================================== */}
      {/* 탭 1: 매주 할 일 목록 & 주말 작업 기록장 (운영자 전용)                      */}
      {/* ===================================================================== */}
      {effectiveTab === "weekly" && (
        <div className="space-y-6">
          {/* 구역 필터 칩 */}
          <ScrollHintRow innerClassName="flex items-center gap-1.5 pb-1" fadeColor="#ffffff">
            {ZONES.map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setSelectedZone(z)}
                className={`px-3.5 min-h-[44px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  selectedZone === z
                    ? "bg-primary text-white shadow-sm"
                    : "bg-white border border-primary/12 text-foreground/65 hover:text-foreground"
                }`}
              >
                {z}
              </button>
            ))}
          </ScrollHintRow>

          {/* 1년 주차별 할 일 카드 목록 */}
          <div className="space-y-4">
            {mergedWeekly.map((week, idx) => {
              const isThisWeek = idx === currentWeekIdx;
              const isOpen = Boolean(expandedWeekIds[week.id]);
              const doneInWeek = week.allTasks.filter((t) => Boolean(doneMap[t.id])).length;

              return (
                <article
                  key={week.id}
                  className={`glass-nature rounded-[24px] sm:rounded-3xl border overflow-hidden transition-all ${
                    isThisWeek
                      ? "border-primary/40 ring-2 ring-primary/15 shadow-md"
                      : "border-primary/10"
                  }`}
                >
                  {/* 주차 헤더 (누르면 펼치기/접기) */}
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedWeekIds((prev) => ({ ...prev, [week.id]: !prev[week.id] }))
                    }
                    className="w-full p-4 sm:p-6 text-left flex items-center justify-between gap-3 hover:bg-primary/[0.02] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {isThisWeek && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-black">
                            이번 주!
                          </span>
                        )}
                        <span className="text-sm sm:text-base font-serif font-black text-primary">
                          {week.weekLabel}
                        </span>
                        <span className="text-xs font-semibold text-foreground/45">
                          {week.dateRange} · {week.season}
                        </span>
                      </div>
                      <p className="text-sm sm:text-base font-bold text-foreground mt-1">
                        {week.headline}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-black ${
                          doneInWeek === week.allTasks.length && week.allTasks.length > 0
                            ? "bg-emerald-600/15 text-emerald-800"
                            : "bg-primary/10 text-primary"
                        }`}
                      >
                        {doneInWeek}/{week.allTasks.length}
                      </span>
                      <span className="text-foreground/40 text-sm font-bold">
                        {isOpen ? "▴" : "▾"}
                      </span>
                    </div>
                  </button>

                  {/* 펼쳤을 때 할 일 목록 */}
                  {isOpen && (
                    <div className="px-4 sm:px-6 pb-5 sm:pb-6 pt-1 border-t border-primary/8 space-y-2.5">
                      {week.tasks.length === 0 ? (
                        <p className="text-xs text-foreground/45 py-3 text-center">
                          선택한 구역({selectedZone})에 해당하는 할 일이 이 주에는 없습니다.
                        </p>
                      ) : (
                        week.tasks.map((task) => {
                          const doneDate = doneMap[task.id];
                          const isCustom = task.id.startsWith("custom-");
                          const badgeCls =
                            ZONE_BADGE_CLASS[task.zone] || ZONE_BADGE_CLASS["기타"];

                          return (
                            <label
                              key={task.id}
                              className={`p-3.5 sm:p-4 rounded-2xl border transition-all flex items-start gap-3 min-h-[44px] cursor-pointer ${
                                doneDate
                                  ? "bg-emerald-500/[0.05] border-emerald-600/20 opacity-75"
                                  : "bg-white/90 border-primary/10"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(doneDate)}
                                onChange={() => toggleDone(task.id)}
                                aria-label={task.title}
                                className="mt-0.5 w-6 h-6 accent-primary rounded cursor-pointer shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold border ${badgeCls}`}>
                                    {task.zone}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs font-black ${
                                      task.priority === "필수"
                                        ? "bg-rose-600/12 text-rose-800"
                                        : task.priority === "권장"
                                        ? "bg-amber-500/15 text-amber-900"
                                        : "bg-foreground/8 text-foreground/60"
                                    }`}
                                  >
                                    {task.priority}
                                  </span>
                                  {doneDate && (
                                    <span className="text-xs font-bold text-emerald-700">
                                      ✓ {doneDate} 완료
                                    </span>
                                  )}
                                </div>
                                <p
                                  className={`text-sm sm:text-base font-bold leading-snug ${
                                    doneDate ? "line-through text-foreground/45" : "text-foreground"
                                  }`}
                                >
                                  {task.title}
                                </p>
                                <p className="t-caption text-foreground/65 mt-1.5 bg-primary/[0.03] rounded-xl px-3 py-2">
                                  💡 {task.tip}
                                </p>
                              </div>
                              {isCustom && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    removeCustomTask(task.id);
                                  }}
                                  className="text-xs text-rose-500 hover:text-rose-700 font-bold w-9 h-9 -mr-1 flex items-center justify-center cursor-pointer"
                                  title="할 일 삭제"
                                >
                                  ✕
                                </button>
                              )}
                            </label>
                          );
                        })
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* ➕ 나만의 할 일 직접 추가하기 */}
          <section className="glass-nature rounded-3xl p-5 sm:p-7 border border-primary/10">
            <h3 className="t-h3 text-foreground mb-3 flex items-center gap-2">
              <span>➕</span>
              <span>나만의 주간 할 일 직접 추가</span>
            </h3>
            <form onSubmit={addCustomTask} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  value={newTaskWeekId}
                  onChange={(e) => setNewTaskWeekId(e.target.value)}
                  className="min-h-[44px] rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-xs sm:text-sm font-semibold outline-none focus:border-primary"
                >
                  {data.weeklyPlan.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.weekLabel} ({w.dateRange})
                    </option>
                  ))}
                </select>
                <select
                  value={newTaskZone}
                  onChange={(e) => setNewTaskZone(e.target.value)}
                  className="min-h-[44px] rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-xs sm:text-sm font-semibold outline-none focus:border-primary"
                >
                  {ZONES.filter((z) => z !== "전체").map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as "필수" | "권장" | "여유")}
                  className="min-h-[44px] rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-xs sm:text-sm font-semibold outline-none focus:border-primary"
                >
                  <option value="필수">필수 작업</option>
                  <option value="권장">권장 작업</option>
                  <option value="여유">여유 작업</option>
                </select>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="예: 정미소에서 왕겨 5포대 받아오기, 점적호스 피팅 점검..."
                  className="flex-1 rounded-xl bg-white border border-primary/15 px-4 py-2.5 text-sm outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-95 active:scale-95 cursor-pointer shrink-0"
                >
                  할 일 추가
                </button>
              </div>
            </form>
          </section>

          {/* 📝 주말 영농 작업 기록 남기기 */}
          <section className="glass-nature rounded-3xl p-5 sm:p-7 border border-primary/15 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="t-h3 text-foreground flex items-center gap-2">
                  <span>📝</span>
                  <span>주말 농사 작업 기록장</span>
                </h3>
                <p className="text-xs text-foreground/55 mt-0.5">
                  밭에서 한 일과 작물 상태를 짧게 남겨두면 내년 농사의 가장 귀한 교과서가 됩니다.
                </p>
              </div>
              {workLogs.length > 0 && (
                <button
                  type="button"
                  onClick={copyWorkLogs}
                  className="px-3.5 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold cursor-pointer self-start sm:self-auto"
                >
                  📋 기록 전체 복사
                </button>
              )}
            </div>

            <form onSubmit={addWorkLog} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                />
                <select
                  value={logZone}
                  onChange={(e) => setLogZone(e.target.value)}
                  className="rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-sm font-semibold outline-none focus:border-primary"
                >
                  {ZONES.filter((z) => z !== "전체").map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                  <option value="기타">기타</option>
                </select>
                <input
                  type="text"
                  value={logWeather}
                  onChange={(e) => setLogWeather(e.target.value)}
                  placeholder="날씨·바람 (예: 맑음, 북서풍 강함)"
                  className="rounded-xl bg-white border border-primary/15 px-3 py-2.5 text-sm outline-none focus:border-primary"
                />
              </div>
              <textarea
                rows={3}
                value={logContent}
                onChange={(e) => setLogContent(e.target.value)}
                placeholder="오늘 밭에서 한 일, 물 고임 상태, 묘목 상태, 다음에 챙길 자재 등을 편하게 기록하세요..."
                className="w-full rounded-2xl bg-white border border-primary/15 p-3.5 text-sm outline-none focus:border-primary resize-y"
              />
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <Link
                  href="/admin"
                  className="text-xs font-bold text-primary/75 hover:text-primary hover:underline"
                >
                  📷 사진 포함 공개 농부일기 쓰러 가기 →
                </Link>
                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#b83a2d] text-white text-sm font-bold shadow-sm hover:opacity-95 active:scale-95 cursor-pointer"
                >
                  기록 남기기
                </button>
              </div>
            </form>

            {/* 저장된 기록 목록 */}
            {workLogs.length === 0 ? (
              <div className="py-6 text-center text-xs text-foreground/45 bg-primary/[0.02] rounded-2xl border border-dashed border-primary/15">
                아직 저장된 작업 기록이 없습니다. 이번 주말 첫 기록을 남겨보세요!
              </div>
            ) : (
              <div className="space-y-2.5 pt-2">
                {workLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl bg-white/90 border border-primary/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black text-primary">{log.date}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold border ${
                            ZONE_BADGE_CLASS[log.zone] || ZONE_BADGE_CLASS["기타"]
                          }`}
                        >
                          {log.zone}
                        </span>
                        <span className="text-xs text-foreground/50">{log.weather}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteWorkLog(log.id)}
                        className="text-xs text-foreground/35 hover:text-rose-600 font-bold cursor-pointer"
                      >
                        삭제
                      </button>
                    </div>
                    <p className="text-sm text-foreground/85 whitespace-pre-wrap leading-relaxed">
                      {log.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 탭 2: 노지 시나리오 3종 비교 & 구역 배치도 (운영자 전용)                    */}
      {/* ===================================================================== */}
      {effectiveTab === "scenarios" && (
        <div className="space-y-6">
          <div className="p-4 sm:p-5 rounded-2xl bg-primary/[0.04] border border-primary/12 text-xs sm:text-sm text-foreground/75 leading-relaxed">
            💡 <strong>시나리오 선택 방법:</strong> 3가지 노지 운영 계획 중 마음에 드는 안의{" "}
            <strong>「이 시나리오로 적용하기」</strong>를 누르면, <strong>「매주 할 일」</strong> 탭의 1년 치 작업 일정과 캘린더 알림이 선택한 시나리오에 맞춰 자동으로 바뀝니다!
          </div>

          {data.scenarios.map((sc) => {
            const isActive = sc.id === scenarioId;
            return (
              <section
                key={sc.id}
                className={`glass-nature rounded-3xl p-5 sm:p-8 border-2 transition-all space-y-5 ${
                  isActive ? "border-primary shadow-lg" : "border-primary/10"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="px-3 py-0.5 rounded-full bg-[#b83a2d] text-white text-xs font-black">
                        {sc.badge}
                      </span>
                      {isActive && (
                        <span className="px-3 py-0.5 rounded-full bg-emerald-600/15 text-emerald-800 text-xs font-black">
                          ✓ 현재 적용 중
                        </span>
                      )}
                    </div>
                    <h3 className="t-h3 text-foreground">
                      {sc.name}
                    </h3>
                    <p className="text-sm font-bold text-primary mt-0.5">{sc.subtitle}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      changeScenario(sc.id);
                      setActiveTab("weekly");
                    }}
                    className={`px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold shrink-0 transition-all cursor-pointer active:scale-95 ${
                      isActive
                        ? "bg-emerald-600/15 text-emerald-900 border border-emerald-600/30"
                        : "bg-primary text-white shadow-md shadow-primary/20 hover:opacity-95"
                    }`}
                  >
                    {isActive ? "✓ 적용 중 · 할 일 보기" : "이 시나리오로 적용하기 →"}
                  </button>
                </div>

                <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
                  {sc.summary}
                </p>

                {/* 핵심 지표 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-primary/10">
                    <span className="text-foreground/50 font-bold block mb-0.5">⏱ 주말 예상 노동 강도</span>
                    <span className="font-bold text-foreground">{sc.weekendEffort}</span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-white/85 border border-primary/10">
                    <span className="text-foreground/50 font-bold block mb-0.5">🧺 예상 수확 시기</span>
                    <span className="font-bold text-foreground">{sc.firstHarvest}</span>
                  </div>
                </div>

                {/* 시각적 노지+하우스 구역 배치도 */}
                <div>
                  <h4 className="text-xs font-black text-primary uppercase tracking-wider mb-2.5">
                    🗺️ 추천 구역 배치도 (5개 구역)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {sc.zones.map((z, zi) => (
                      <div
                        key={zi}
                        className="p-3.5 rounded-2xl bg-[#faf6ee]/80 border border-secondary/25"
                      >
                        <div className="text-xs font-black text-[#9c2f24]">{z.area}</div>
                        <div className="text-sm font-bold text-foreground mt-1 leading-snug">
                          {z.crops}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 장점 & 주의점 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs sm:text-sm">
                  <div className="p-4 rounded-2xl bg-emerald-600/[0.06] border border-emerald-600/15 space-y-1.5">
                    <div className="font-black text-emerald-900">👍 이 시나리오의 강점</div>
                    {sc.pros.map((p, pi) => (
                      <p key={pi} className="text-foreground/80">• {p}</p>
                    ))}
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-500/[0.08] border border-amber-500/20 space-y-1.5">
                    <div className="font-black text-amber-950">⚠️ 성공을 위한 주의점</div>
                    {sc.watchouts.map((w, wi) => (
                      <p key={wi} className="text-foreground/80">• {w}</p>
                    ))}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* 탭 3: 토양·역병 정밀 진단 & 맞춤 작물 추천 도감 (12종) — 공개 정보           */}
      {/* ===================================================================== */}
      {effectiveTab === "crops" && (
        <div className="space-y-6">
          {/* 1. 현장 정밀 진단 (261205 일기 + 두릅 역병 원인) */}
          <section className="glass-nature rounded-3xl p-5 sm:p-8 border border-rose-500/20 space-y-5">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-rose-600/12 text-rose-900 text-xs font-black mb-2">
                🔬 참농꾼 농장 정밀 진단 ({data.meta.diaryRef})
              </span>
              <h3 className="t-h3 text-foreground">
                {data.diagnosis.headline}
              </h3>
              <p className="text-sm sm:text-base text-foreground/80 mt-2.5 leading-relaxed">
                {data.diagnosis.summary}
              </p>
            </div>

            {/* 현재 농장 3대 구역 현황 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {data.diagnosis.currentStatus.map((st, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white/90 border border-primary/12 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="text-sm font-black text-foreground flex items-center gap-1.5 mb-2">
                      <span>{st.icon}</span>
                      <span>{st.zone}</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-foreground/75 leading-relaxed">
                      {st.items.map((it, ii) => (
                        <li key={ii}>• {it}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-xs font-bold text-amber-950 leading-snug">
                    ⚠️ {st.caution}
                  </div>
                </div>
              ))}
            </div>

            {/* 성공 3대 철칙 */}
            <div className="pt-2">
              <h4 className="text-sm font-black text-primary mb-3">
                🛡️ 논 복토 + 거제 강풍 + 주말농부를 이기는 3대 핵심 처방
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {data.diagnosis.threeRules.map((rule) => (
                  <div
                    key={rule.no}
                    className="p-4 rounded-2xl bg-primary/[0.05] border border-primary/15 space-y-1.5"
                  >
                    <span className="inline-flex w-6 h-6 rounded-full bg-primary text-white text-xs font-black items-center justify-center">
                      {rule.no}
                    </span>
                    <div className="text-sm font-black text-foreground">{rule.title}</div>
                    <p className="text-xs text-foreground/75 leading-relaxed">{rule.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 2. 다각도 작물 추천 도감 (12종) */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="t-h2 text-foreground">
                  🌱 다각도 작물 적합성 분석 ({data.crops.length}종)
                </h2>
                <p className="text-xs text-foreground/55 mt-0.5">
                  논 복토 습해 저항 · 거제 바람 저항 · 주말농부 저관리 3가지 기준으로 점수를 매겼습니다.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["전체", "강력 추천", "희망 작물", "기존 보유", "주의"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCropFilter(f)}
                    className={`px-3 min-h-[44px] rounded-full text-xs font-bold cursor-pointer transition-all ${
                      cropFilter === f
                        ? "bg-primary text-white"
                        : "bg-white border border-primary/15 text-foreground/65 hover:text-foreground"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCrops.map((crop, idx) => {
                const isWarning = crop.verdict.includes("비추천");
                const isConditional = crop.verdict.includes("조건부");
                return (
                  <article
                    key={idx}
                    className={`glass-nature rounded-[24px] p-5 border space-y-3.5 flex flex-col justify-between ${
                      isWarning
                        ? "border-rose-500/30 bg-rose-50/40"
                        : isConditional
                        ? "border-amber-500/30"
                        : "border-primary/12"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-foreground/50">{crop.group}</span>
                          <h4 className="text-lg font-serif font-black text-foreground">
                            {crop.name}
                          </h4>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-black shrink-0 ${
                            isWarning
                              ? "bg-rose-600 text-white"
                              : isConditional
                              ? "bg-amber-500/20 text-amber-950"
                              : "bg-emerald-600/15 text-emerald-900"
                          }`}
                        >
                          {crop.verdict}
                        </span>
                      </div>

                      {/* 3대 적합도 점수 바 */}
                      <div className="p-3 rounded-2xl bg-white/85 border border-primary/8 space-y-1.5">
                        <ScoreBar label="습해 저항" score={crop.wetScore} />
                        <ScoreBar label="바람 저항" score={crop.windScore} />
                        <ScoreBar label="주말 손쉬움" score={crop.easyScore} />
                      </div>

                      <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed">
                        {crop.reason}
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-primary/8 text-xs">
                      {crop.plantTime !== "-" && (
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-foreground/65">
                          <span>🌱 <strong>심기:</strong> {crop.plantTime}</span>
                          <span>🧺 <strong>수확:</strong> {crop.harvestTime}</span>
                        </div>
                      )}
                      <div className="p-3 rounded-xl bg-primary/[0.04] text-foreground/80 leading-relaxed">
                        <strong className="text-primary">📌 참농꾼 처방:</strong> {crop.tip}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
