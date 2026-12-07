// scripts/build-og-image-map.js
// public/images/og1200 안의 카카오톡용 JPEG(og:image) 목록을 두 곳에 씁니다.
//   1) src/lib/ogImageMap.json  → Next.js 메타데이터(generateMetadata)가 빌드 때 읽습니다.
//   2) public/data/og-images.json → Cloudflare Pages Function(공유 셸)이 실행 중에 읽습니다.
// 사진을 추가하고 scripts/make-og-image.py 로 JPEG를 만들면 다음 빌드에서 자동으로 반영됩니다.

const fs = require("fs");
const path = require("path");

const root = process.cwd();
const dir = path.join(root, "public", "images", "og1200");

let names = [];
try {
  names = fs
    .readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith(".jpg"))
    .map((name) => name.replace(/\.jpg$/i, ""))
    .sort();
} catch {
  names = [];
}

const json = JSON.stringify(names, null, 0) + "\n";
fs.writeFileSync(path.join(root, "src", "lib", "ogImageMap.json"), json);
fs.writeFileSync(path.join(root, "public", "data", "og-images.json"), json);
console.log(`og 이미지 목록: ${names.length}장`);
