#!/usr/bin/env python3
"""일기 사진 → 카카오톡·페이스북 미리보기용 JPEG(og:image) 만들기

카카오톡 스크래퍼는 WebP 미리보기를 그리지 않아, og:image 가 .webp 이면
카드에 그림이 빠질 수 있습니다. 그래서 화면용 1200px WebP(public/images/w1200)와
별도로, 같은 사진을 1200px JPEG(public/images/og1200)로 한 장 더 만들어 둡니다.

- 휴대폰 사진의 EXIF Orientation(회전)을 픽셀에 반영합니다.
- 결과 이름은 src/lib/webImage.ts 의 base 이름 규칙과 같습니다.
  (예: /api/media/diary_123_abcd_20261205_124738.jpg → diary_123_abcd_20261205_124738.jpg)

사용법
    python3 scripts/make-og-image.py --list og-sources.json
        og-sources.json = [{"base": "사본이름", "src": "로컬경로 또는 http(s) 주소"}, ...]
    python3 scripts/make-og-image.py --url /api/media/xxx.jpg   # 사이트 안 주소 하나
"""

import argparse
import io
import json
import os
import re
import sys
import urllib.request

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "public", "images", "og1200")
SITE = "https://www.chamnongkkun.com"
MAX_WIDTH = 1200
MAX_BYTES = 480 * 1024  # 카카오톡 미리보기는 500KB 안팎을 권장합니다.
QUALITY = 80


def safe_base_name(name):
    return re.sub(r"[^A-Za-z0-9._-]", "_", name)


def base_from_url(url):
    """/api/media/키, /uploads/..., raw.githubusercontent .../uploads/... → 사본 이름."""
    clean = url.split("?")[0].split("#")[0]
    mark = "/api/media/" if "/api/media/" in clean else "/uploads/"
    rel = clean.split(mark, 1)[1]
    return safe_base_name(os.path.splitext(rel)[0])


def open_image(src):
    if src.startswith("http://") or src.startswith("https://"):
        req = urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=60) as res:
            data = res.read()
        return Image.open(io.BytesIO(data))
    return Image.open(src)


def convert(src, base):
    im = ImageOps.exif_transpose(open_image(src))
    if im.mode not in ("RGB", "L"):
        im = im.convert("RGB")
    if im.width > MAX_WIDTH:
        height = round(im.height * MAX_WIDTH / im.width)
        im = im.resize((MAX_WIDTH, height), Image.LANCZOS)
    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, base + ".jpg")

    def save(img, quality):
        img.save(out, "JPEG", quality=quality, optimize=True, progressive=True)

    save(im, QUALITY)
    # 세로 사진처럼 큰 파일은 조금 더 줄여 500KB 아래로 맞춥니다.
    if os.path.getsize(out) > MAX_BYTES and im.width > 900:
        scale = 900 / im.width
        smaller = im.resize((900, round(im.height * scale)), Image.LANCZOS)
        save(smaller, QUALITY)
        if os.path.getsize(out) > MAX_BYTES:
            save(smaller, 70)
    print(f"{base}.jpg  {im.width}x{im.height}  ({os.path.getsize(out) // 1024}KB)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--list", help="[{'base','src'}] JSON 파일")
    ap.add_argument("--url", action="append", default=[], help="사이트 안 사진 주소")
    args = ap.parse_args()

    jobs = []
    if args.list:
        with open(args.list, encoding="utf-8") as f:
            jobs += [(item["base"], item["src"]) for item in json.load(f)]
    for url in args.url:
        jobs.append((base_from_url(url), SITE + url if url.startswith("/") else url))

    if not jobs:
        ap.print_help()
        sys.exit(2)

    for base, src in jobs:
        convert(src, base)


if __name__ == "__main__":
    main()
