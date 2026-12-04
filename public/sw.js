// 참농꾼 서비스 워커
// - GET 이면서 /api/ 가 아닌 정적 페이지·에셋만 다룹니다.
// - POST/PUT/DELETE(글 등록·수정·삭제)와 /api/ 요청은 절대 가로채지 않습니다.
// - 전략은 Network-First: 항상 서버의 최신 내용을 먼저 받고, 오프라인일 때만 저장해 둔 사본을 씁니다.

const CACHE_NAME = "chamnongkkun-cache-v3";

// 캐시해도 되는 응답 종류 (화면, 스타일, 스크립트, 이미지, 글꼴)
const CACHEABLE_DESTINATIONS = ["document", "style", "script", "image", "font"];

self.addEventListener("install", () => {
  self.skipWaiting(); // 새 워커를 바로 활성화
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) return caches.delete(cacheName); // 옛 캐시 정리
            return undefined;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  // 1) 읽기(GET) 요청만 다룹니다. 등록·수정·삭제 요청은 브라우저가 그대로 보내게 둡니다.
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // 2) 우리 사이트의 정적 주소만 다룹니다. (외부 지도 타일·GitHub 원본 사진 등은 건드리지 않음)
  if (url.origin !== self.location.origin) return;

  // 3) 서버 API(글 목록·저장·로그인 등)는 절대 가로채지 않습니다.
  if (url.pathname.startsWith("/api/")) return;

  // 4) 서비스 워커 자신은 캐시하지 않습니다.
  if (url.pathname === "/sw.js") return;

  // 5) 화면·에셋 성격의 요청만 캐시 대상으로 둡니다.
  if (!CACHEABLE_DESTINATIONS.includes(request.destination)) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const fallback = await caches.match("/");
          if (fallback) return fallback;
        }
        throw error;
      }
    })()
  );
});
