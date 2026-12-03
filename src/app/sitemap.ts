import { MetadataRoute } from "next";
import fs from "fs";
import path from "path";

export const dynamic = "force-static";

const BASE_URL = "https://www.chamnongkkun.com";

type DiaryRecord = {
  id: number | string;
  date?: string;
};

// 실제로 운영 중인 공개 페이지: 홈, 소개, 현판 이야기, 앱 놀이터, 그리고 농부일기 상세.
// 예전 블로그(/blog), 지난 행사(/events), 옛 일기 목록(/diaries), 업로드용 페이지 등은
// 더 이상 검색에 노출하지 않기 위해 사이트맵에서 제외합니다.
function getDiaries(): DiaryRecord[] {
  try {
    const filePath = path.join(process.cwd(), "public/data/diaries.json");
    if (!fs.existsSync(filePath)) return [];
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  const diaryEntries: MetadataRoute.Sitemap = getDiaries().map((diary) => ({
    url: `${BASE_URL}/diaries/${diary.id}`,
    lastModified: diary.date ? new Date(diary.date) : new Date(),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  const now = new Date();

  return [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${BASE_URL}/signboards`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/apps`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...diaryEntries,
  ];
}
