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
