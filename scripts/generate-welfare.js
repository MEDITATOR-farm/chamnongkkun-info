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

  const prompt = `${today} 기준 거제시 복지혜택과 건강보험료 절감방법을 JSON으로 생성해줘. 마크다운 없이 순수 JSON만 출력해.
형식:
{
  "updatedAt": "${today} 자동 업데이트",
  "summary": "거제시민을 위한 맞춤형 복지 혜택 한줄요약",
  "welfare": [
    {
      "title": "혜택명",
      "desc": "쉬운 설명 1~2문장",
      "target": "영유아/아동",
      "amount": "지원내용",
      "how": "신청방법",
      "tag": "의료"
    }
  ],
  "insuranceTips": [
    {
      "title": "절감방법",
      "desc": "설명",
      "savings": "절감액"
    }
  ],
  "tips": ["팁1", "팁2"]
}
복지혜택 6개 이상, 보험절감 3개 이상 실제 제도로 작성해줘.`;

  const result = await model.generateContent(prompt);
  const text = result.response.text().replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(text);

  if (!parsed || !Array.isArray(parsed.welfare) || parsed.welfare.length === 0) {
    throw new Error("유효한 복지 데이터 형식이 아닙니다.");
  }

  parsed.updatedAt = `${today} 자동 업데이트`;
  fs.writeFileSync(
    path.join(process.cwd(), "public/data/welfare.json"),
    JSON.stringify(parsed, null, 2),
    "utf-8"
  );
  console.log("welfare.json 업데이트 완료:", parsed.welfare.length, "개 항목");
}

main().catch((err) => {
  console.error("welfare.json 업데이트 실패:", err.message);
  process.exit(1);
});
