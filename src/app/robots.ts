import { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // 관리자 화면과 글쓰기 도구는 검색에 노출하지 않습니다.
      disallow: ['/admin', '/admin/', '/upload', '/upload-diary', '/upload-event', '/update-events'],
    },
    sitemap: 'https://www.chamnongkkun.com/sitemap.xml',
  };
}
