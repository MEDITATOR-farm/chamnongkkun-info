const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
const path = require("path");

const OUTPUT_PATH = path.join(process.cwd(), "public/data/farm-support.json");
const REFRESH_INTERVAL_DAYS = 7;

// 최근 7일 안에 이미 갱신된 파일이면 불필요한 AI 재작성을 건너뜁니다. (--force 옵션으로 강제 실행 가능)
function isRecentlyUpdated(filePath, todayStr) {
  if (process.argv.includes("--force") || !fs.existsSync(filePath)) return false;
  try {
    const existing = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const match = String(existing.updatedAt || "").match(/(\d{4}-\d{2}-\d{2})/);
    if (!match) return false;
    const diffDays = (new Date(todayStr) - new Date(match[1])) / (1000 * 60 * 60 * 24);
    return diffDays >= 0 && diffDays < REFRESH_INTERVAL_DAYS;
  } catch {
    return false;
  }
}

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY가 없습니다.");
    return;
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  if (isRecentlyUpdated(OUTPUT_PATH, today)) {
    console.log(`farm-support.json은 최근 ${REFRESH_INTERVAL_DAYS}일 내 갱신되어 건너뜁니다.`);
    return;
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `${today} 기준 농업직불금 및 거제·경남 귀농귀촌 지원금 정보를 JSON으로 생성해줘. 마크다운 없이 순수 JSON만 출력해.
형식:
{
  "updatedAt": "${today} 기준",
  "summary": "거제 농업인과 귀농귀촌인을 위한 지원금 한줄요약",
  "supports": [
    {
      "title": "사업명",
      "tag": "직불금",
      "amount": "금액",
      "target": "대상",
      "deadline": "기한",
      "how": "신청 방법 및 문의처",
      "link": "https://www.mafra.go.kr"
    }
  ],
  "tips": ["팁1", "팁2", "팁3"]
}
tag는 직불금, 귀농, 귀촌, 시설, 교육 중 하나를 사용해. 실제 사업 6개 이상 작성해줘.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(text);

  if (!parsed || !Array.isArray(parsed.supports) || parsed.supports.length === 0) {
    throw new Error("유효한 농업 지원금 데이터 형식이 아닙니다.");
  }

  parsed.updatedAt = `${today} 자동 업데이트`;
  fs.writeFileSync(
    path.join(process.cwd(), "public/data/farm-support.json"),
    JSON.stringify(parsed, null, 2),
    "utf-8"
  );
  console.log("farm-support.json 업데이트 완료:", parsed.supports.length, "개 항목");
}

main().catch((err) => {
  console.error("farm-support.json 업데이트 실패:", err.message);
  process.exit(1);
});
