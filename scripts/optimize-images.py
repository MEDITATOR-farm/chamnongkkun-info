#!/usr/bin/env python3
"""public/uploads 원본 사진 → public/images/w1200 WebP 경량 사본 만들기

- public/uploads 아래 **하위 폴더까지** 훑습니다. (예: public/uploads/diaries/images/*.jpg)
- 휴대폰 사진의 EXIF Orientation(회전) 값을 **픽셀에 반영**한 뒤 줄입니다.
  (예전 변환은 이 단계가 빠져 있어 세로로 찍은 사진이 가로로 누워 있었습니다.)
- 폭 1200px 기준으로 줄이고(세로 사진은 1200x1600처럼 세로 비율 유지), 비율은 절대 바꾸지 않습니다.
- 결과 이름은 src/lib/webImage.ts 의 규칙(업로드 경로에서 확장자를 뺀 이름의 영문·숫자·._- 외 문자는 _)과 같습니다.
  예) uploads/diaries/images/1774614770050-KakaoTalk_...jpg → images/w1200/diaries_images_1774614770050-KakaoTalk_....webp

사용법
    python3 scripts/optimize-images.py --audit          # 지금 사본 중 비율이 어긋난 것만 검사
    python3 scripts/optimize-images.py --missing        # 아직 사본이 없는 원본만 만들기
    python3 scripts/optimize-images.py --only 이름...    # 지정한 원본만 다시 만들기
    python3 scripts/optimize-images.py --all            # 원본 전체 다시 만들기 (오래 걸림)

Pillow 가 필요합니다 (pip install pillow).
"""

import argparse
import json
import os
import re
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "public", "uploads")
OUT_DIR = os.path.join(ROOT, "public", "images", "w1200")
MAP_PATH = os.path.join(ROOT, "src", "lib", "webImageMap.json")

MAX_WIDTH = 1200
QUALITY = 82
SKIP_EXT = (".mp4", ".mov", ".webm", ".m4v")
IMAGE_EXT = (".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tif", ".tiff", ".heic", ".heif")


def safe_base_name(name):
    """webImage.ts 의 safeBaseName 과 같은 규칙 ('/' 도 '_' 가 됩니다)."""
    return re.sub(r"[^A-Za-z0-9._-]", "_", name)


def rel_key(rel_path):
    """업로드 폴더 기준 상대 경로(확장자 제외) → WebP 사본 이름(base)."""
    return safe_base_name(os.path.splitext(rel_path.replace(os.sep, "/"))[0])


def iter_sources():
    """(base, 상대 경로) 를 public/uploads 전체에서 하위 폴더까지 찾는다."""
    for dirpath, dirnames, filenames in os.walk(SRC_DIR):
        dirnames.sort()
        for filename in sorted(filenames):
            lower = filename.lower()
            if lower.endswith(SKIP_EXT):
                continue
            if not lower.endswith(IMAGE_EXT):
                continue
            path = os.path.join(dirpath, filename)
            rel = os.path.relpath(path, SRC_DIR)
            yield rel_key(rel), rel


def source_map():
    """webp 사본 이름(base) → 원본 상대 경로."""
    found = {}
    for base, rel in iter_sources():
        found.setdefault(base, rel)
    return found


def load_oriented(path):
    """EXIF 회전을 픽셀에 반영한 이미지."""
    with Image.open(path) as im:
        return ImageOps.exif_transpose(im)


def convert(src_path, out_path):
    im = load_oriented(src_path)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGB")
    if im.width > MAX_WIDTH:
        height = round(im.height * MAX_WIDTH / im.width)
        im = im.resize((MAX_WIDTH, height), Image.LANCZOS)
    im.save(out_path, "WEBP", quality=QUALITY, method=6)
    return im.size


def audit(verbose=True):
    """사본과 원본(EXIF 반영 후)의 비율이 2% 넘게 다른 사본을 찾는다."""
    originals = source_map()
    bad = []
    checked = 0
    for name in sorted(os.listdir(OUT_DIR)):
        if not name.endswith(".webp"):
            continue
        base = os.path.splitext(name)[0]
        src = originals.get(base)
        if not src:
            continue
        checked += 1
        with Image.open(os.path.join(OUT_DIR, name)) as im:
            got = im.size
        want = load_oriented(os.path.join(SRC_DIR, src)).size
        if abs(got[0] / got[1] - want[0] / want[1]) / (want[0] / want[1]) > 0.02:
            bad.append((base, got, want))
            if verbose:
                print(f"비율 어긋남: {base}  사본 {got[0]}x{got[1]}  원본(회전 반영) {want[0]}x{want[1]}")
    if verbose:
        print(f"검사 완료 · 사본 {checked}장 · 문제 {len(bad)}건")
    return bad


def update_map(add_bases):
    with open(MAP_PATH, encoding="utf-8") as f:
        names = json.load(f)
    changed = False
    for base in add_bases:
        if base not in names:
            names.append(base)
            changed = True
    if changed:
        names = sorted(set(names))
        with open(MAP_PATH, "w", encoding="utf-8") as f:
            json.dump(names, f, ensure_ascii=False, indent=0)
            f.write("\n")
        print(f"webImageMap.json 갱신: {len(names)}개")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--audit", action="store_true", help="비율이 어긋난 사본만 검사")
    ap.add_argument("--all", action="store_true", help="원본 전체를 다시 만든다")
    ap.add_argument("--missing", action="store_true", help="아직 사본이 없는 원본만 만든다")
    ap.add_argument("--only", nargs="*", default=[], help="이 원본(업로드 기준 상대 경로 또는 사본 이름)만 다시 만든다")
    args = ap.parse_args()

    if args.audit:
        sys.exit(1 if audit() else 0)

    originals = source_map()
    targets = []
    if args.all:
        targets = sorted(originals.values())
    elif args.missing:
        os.makedirs(OUT_DIR, exist_ok=True)
        for base, rel in sorted(originals.items(), key=lambda kv: kv[1]):
            if not os.path.exists(os.path.join(OUT_DIR, base + ".webp")):
                targets.append(rel)
    elif args.only:
        for want in args.only:
            key = rel_key(want)
            src = originals.get(key)
            if not src:
                print(f"원본을 찾지 못함: {want}")
                continue
            targets.append(src)
    else:
        ap.print_help()
        sys.exit(2)

    os.makedirs(OUT_DIR, exist_ok=True)
    made = []
    for src in targets:
        base = rel_key(src)
        out = os.path.join(OUT_DIR, base + ".webp")
        size = convert(os.path.join(SRC_DIR, src), out)
        made.append(base)
        print(f"{base}.webp  {size[0]}x{size[1]}  ({os.path.getsize(out) // 1024}KB)")
    update_map(made)
    print(f"완료 · {len(made)}장")


if __name__ == "__main__":
    main()
