import fs from "fs";
import path from "path";
import type { Metadata } from "next";
import ClientPage from "./ClientPage";
import { ogImageUrl } from "@/lib/ogImage";

const BASE_URL = "https://www.chamnongkkun.com";
const DEFAULT_OG_IMAGE = `${BASE_URL}/og/og-farm.png`;

type DiaryRecord = {
  id: number | string;
  date?: string;
  title?: string;
  content?: string;
  image?: string;
  images?: string[];
};

function readDiaries(): DiaryRecord[] {
  try {
    const filePath = path.join(process.cwd(), "public/data/diaries.json");
    if (!fs.existsSync(filePath)) return [];
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    // 🔒 나만 보기(비공개) 표시가 있는 일기는 정적 페이지·매타데이터에서도 제외합니다.
    return Array.isArray(data) ? data.filter((d: any) => d && d.isPrivate !== true) : [];
  } catch {
    return [];
  }
}

function absoluteImage(image?: string) {
  if (!image) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(image)) return image;
  return `${BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
}

// 카카오톡 미리보기는 WebP를 그리지 못하므로, 사진은 JPEG 사본(public/images/og1200)을 먼저 씁니다.
function previewImage(image?: string) {
  return absoluteImage(ogImageUrl(image));
}

// 카카오톡·검색 미리보기용: 해당 일기의 제목과 본문 요약을 그대로 메타데이터로 사용합니다.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const diary = readDiaries().find((d) => String(d.id) === String(id));

  if (!diary) {
    return {
      title: "일기를 찾을 수 없습니다 | 참농꾼",
      description: "요청하신 농부 일기를 찾을 수 없습니다.",
      robots: { index: false, follow: true },
    };
  }

  const title = `${diary.title || "농부 일기"} | 참농꾼의 농부 일기`;
  const raw = String(diary.content || "").replace(/\s+/g, " ").trim();
  const description = raw.length > 130 ? `${raw.slice(0, 130)}…` : raw || "거제도 참농꾼의 농부 일기입니다.";
  const image = previewImage(diary.images?.[0] || diary.image);

  return {
    title,
    description,
    alternates: {
      canonical: `/diaries/${diary.id}`,
    },
    openGraph: {
      title,
      description,
      url: `${BASE_URL}/diaries/${diary.id}`,
      siteName: "참농꾼",
      locale: "ko_KR",
      type: "article",
      publishedTime: diary.date,
      images: [
        {
          url: image,
          alt: diary.title || "참농꾼의 농부 일기",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

// 정적 사이트 배포(output: export)를 위해, 미리 어떤 일기 번호(id)들이 있는지 파악하는 함수입니다.
export function generateStaticParams() {
  return readDiaries().map((d) => ({
    id: String(d.id),
  }));
}

export default function DiaryDetailPage() {
  // 실제 화면 역할을 하는 ClientPage를 불러와서 뿌려줍니다.
  return <ClientPage />;
}
