const { GoogleGenerativeAI } = require("@google/generative-ai");
const fs = require("fs");
const path = require("path");

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY가 없습니다.");
    return;
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
  const today = new Date().toISOString().split("T")[0];

  const prompt = `${today} 기준 거제시 주요 지역별 부동산 시세 정보를 아래 JSON 형식으로 생성해줘. 마크다운 없이 순수 JSON만 출력:
{
  "updatedAt": "${today}",
  "summary": "거제 부동산 시장 한줄요약",
  "areas": [
    {"name":"고현동","avgPrice":"가격범위","trend":"보합","trendIcon":"→","highlight":"특징"},
    {"name":"장승포동","avgPrice":"가격범위","trend":"상승","trendIcon":"↑","highlight":"특징"},
    {"name":"옥포동","avgPrice":"가격범위","trend":"보합","trendIcon":"→","highlight":"특징"},
    {"name":"아주동","avgPrice":"가격범위","trend":"하락","trendIcon":"↓","highlight":"특징"},
    {"name":"거제면","avgPrice":"가격범위","trend":"상승","trendIcon":"↑","highlight":"특징"}
  ],
  "tips": ["팁1", "팁2", "팁3"]
}`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(text);

  if (!parsed || !Array.isArray(parsed.areas) || parsed.areas.length === 0) {
    throw new Error("유효한 부동산 데이터 형식이 아닙니다.");
  }

  parsed.updatedAt = `${today} 자동 업데이트`;
  fs.writeFileSync(
    path.join(process.cwd(), "public/data/realestate.json"),
    JSON.stringify(parsed, null, 2),
    "utf-8"
  );
  console.log("realestate.json 업데이트 완료:", parsed.areas.length, "개 지역");
}

main().catch((err) => {
  console.error("realestate.json 업데이트 실패:", err.message);
  process.exit(1);
});
