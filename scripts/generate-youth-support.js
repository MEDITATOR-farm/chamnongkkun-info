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

  const prompt = `${today} 기준 경남 거제시 청년(만19~39세) 지원금 정보를 JSON으로 생성해줘. 마크다운 없이 순수 JSON만 출력해.
형식:
{
  "updatedAt": "${today} 자동 업데이트",
  "source": "거제YOUth 청년정보플랫폼 및 정부 청년정책 안내",
  "summary": "거제 청년이 챙겨야 할 핵심 지원 정책 한줄요약",
  "supports": [
    {
      "title": "지원금명",
      "category": "주거",
      "amount": "지원 금액",
      "target": "지원 대상",
      "deadline": "신청 기한",
      "desc": "지원 내용과 신청 방법 1~2문장 설명",
      "link": "https://www.geoje.go.kr/youth/index.geoje"
    }
  ],
  "tips": ["팁1", "팁2", "팁3"]
}
category는 주거, 일자리, 자산형성, 창업, 농업, 복지 중 하나를 사용해. 실제 정부·지자체 사업 6개 이상 작성해줘.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(text);

  if (!parsed || !Array.isArray(parsed.supports) || parsed.supports.length === 0) {
    throw new Error("유효한 청년 지원금 데이터 형식이 아닙니다.");
  }

  parsed.updatedAt = `${today} 자동 업데이트`;
  fs.writeFileSync(
    path.join(process.cwd(), "public/data/youth-support.json"),
    JSON.stringify(parsed, null, 2),
    "utf-8"
  );
  console.log("youth-support.json 업데이트 완료:", parsed.supports.length, "개 항목");
}

main().catch((err) => {
  console.error("youth-support.json 업데이트 실패:", err.message);
  process.exit(1);
});
