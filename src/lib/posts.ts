import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';

const postsDirectory = path.join(process.cwd(), 'src/content/posts');

export interface PostData {
  slug: string;
  title: string;
  date: string;
  summary: string;
  category: string;
  tags: string[];
  content: string;
  source_link?: string;
  source_name?: string;
  thumbnail?: string;
}

export function getSortedPostsData(): PostData[] {
  if (!fs.existsSync(postsDirectory)) {
    return [];
  }

  const fileNames = fs.readdirSync(postsDirectory);
  const allPostsData = fileNames
    .filter((fileName) => fileName.endsWith('.md'))
    .map((fileName) => {
      const slug = fileName.replace(/\.md$/, '');
      const fullPath = path.join(postsDirectory, fileName);
      const fileContents = fs.readFileSync(fullPath, 'utf8');
      const { data, content } = matter(fileContents);

      let date = data.date;
      if (date instanceof Date) {
        date = date.toISOString().split('T')[0];
      } else if (typeof date !== 'string') {
        date = '';
      }

      return {
        slug,
        title: data.title || 'Untitled',
        date,
        summary: data.summary || '',
        category: data.category || '전체',
        tags: data.tags || [],
        content,
        source_link: data.source_link || '',
        source_name: data.source_name || '',
        thumbnail: data.thumbnail || '',
      };
    })
    // 본문이 비어 있거나 형식이 깨진 글은 목록에서 자동으로 제외합니다.
    .filter((post) => post.content.trim().length > 0 && post.date.length > 0);

  return allPostsData.sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function getPostData(slug: string): PostData | null {
  const fullPath = path.join(postsDirectory, `${slug}.md`);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  const fileContents = fs.readFileSync(fullPath, 'utf8');
  const { data, content } = matter(fileContents);

  let date = data.date;
  if (date instanceof Date) {
    date = date.toISOString().split('T')[0];
  } else if (typeof date !== 'string') {
    date = '';
  }

  return {
    slug,
    title: data.title || 'Untitled',
    date,
    summary: data.summary || '',
    category: data.category || '전체',
    tags: data.tags || [],
    content,
    source_link: data.source_link || '',
    source_name: data.source_name || '',
    thumbnail: data.thumbnail || '',
  };
}
