# 사이트 서체(fonts) 관리 메모

사이트는 next/font의 나눔명조 대신, `public/fonts/`에 직접 만든 서브셋 파일을 씁니다.
(2026-12-06 교체 — 예전에는 페이지마다 쓰지도 않는 한글 조각 188개·3.0MB를 미리 받았습니다.)

## 지금 쓰는 파일

| 파일 | 서체 | 담긴 글자 | 크기 | 받는 때 |
|---|---|---|---|---|
| `chamnong-serif-400/700/800.woff2` | 나눔명조(Nanum Myeongjo) | 한글 2,351자(KS X 1001 + 사이트에 나온 음절), 라틴·문장부호 | 200/231/314KB | 항상(preload) |
| `chamnong-hanja-core.woff2` | Noto Serif KR (가변 400~900) | 사이트에 지금 나오는 한자 1,805자 | 669KB | 항상(preload) |
| `chamnong-hanja-rare-v2-400/700/800.woff2` | Noto Serif CJK KR (400·700·900) | Noto Serif KR에 없는 드문 한자 85자(論語·道德經·현판 57자 + 천자문 core·ext 누락 28자) | 26~27KB씩 | 그 글자가 나올 때만 |
| `chamnong-hanja-ext.woff2` | Noto Serif CJK KR (400) | KS X 1001 한자 중 아직 안 쓰인 2,949자 | 643KB | 그 글자가 처음 나올 때만 |

- `src/app/globals.css`의 `@font-face`에서 불러오고, `--font-serif-stack`이
  `"Chamnong Serif", "Chamnong Hanja", "Chamnong Hanja Rare", "Chamnong Hanja Ext"` 순서로 이어집니다.
  → 한글은 나눔명조, 한자는 Noto Serif KR로 그려져 한 줄 안에서 같은 명조 흐름이 됩니다.
- `public/_headers`가 `/fonts/*`를 1년 immutable로 캐시합니다. **파일 내용을 바꿀 때는 이름도 바꾸세요**
  (`-2` 등). 이름을 그대로 두면 이미 받아 둔 기기에는 옛 파일이 남습니다.
- 라이선스: 같은 폴더의 `OFL-NanumMyeongjo.txt`, `OFL-NotoSerifKR.txt` (OFL). 이름을 `Chamnong ...`으로 바꿔 재배포합니다.

## 새 한자·한글이 사이트에 추가될 때

`core`에 없는 한자는 `ext`(KS X 1001 범위)가 받아 주고, 그마저 없으면 기기 기본 글꼴로 떨어집니다.
새 글자가 자주 보이면 아래처럼 core를 다시 만들어 올립니다.

```bash
# 1) 원본 서체 받기 (처음 한 번)
curl -o NanumMyeongjo-Regular.ttf   https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-Regular.ttf
curl -o NanumMyeongjo-Bold.ttf      https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-Bold.ttf
curl -o NanumMyeongjo-ExtraBold.ttf https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-ExtraBold.ttf
curl -o NotoSerifKR-var.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifkr/NotoSerifKR%5Bwght%5D.ttf"

# 2) 사이트에 쓰인 글자 모으기 — 저장소(src·public/data) + 라이브 API(/api/signboards, /api/content/*)
#    + 화면에 보이는 글자까지 합칩니다. (관리자에서 등록한 현판·시는 저장소 파일에 없습니다)
python3 - <<'PY'
import os, json, urllib.request
hanja, hangul = set(), set()
for root in ("src", "public/data"):
    for dp, _, fs in os.walk(root):
        for f in fs:
            if os.path.splitext(f)[1].lower() in {".tsx", ".ts", ".json", ".md", ".css", ".js"}:
                blob = open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read()
                for c in blob:
                    o = ord(c)
                    if 0x3400 <= o <= 0x4DBF or 0x4E00 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF: hanja.add(c)
                    elif 0xAC00 <= o <= 0xD7A3: hangul.add(c)
for u in ("api/signboards", "api/content/poems", "api/content/diaries", "api/content/photos"):
    blob = urllib.request.urlopen("https://www.chamnongkkun.com/" + u, timeout=30).read().decode("utf-8", "ignore")
    for c in blob:
        o = ord(c)
        if 0x3400 <= o <= 0x4DBF or 0x4E00 <= o <= 0x9FFF or 0xF900 <= o <= 0xFAFF: hanja.add(c)
        elif 0xAC00 <= o <= 0xD7A3: hangul.add(c)
open("txt-hanja.txt", "w").write("".join(sorted(hanja)))
open("txt-hangul.txt", "w").write("".join(sorted(hangul)))
PY

# 3) 한글: KS X 1001 2,350자 ∪ 위 음절 + 라틴·문장부호
#    pyftsubset NanumMyeongjo-*.ttf --text-file=txt-hangul.txt --flavor=woff2 \
#      --layout-features='' --no-hinting --drop-tables+=DSIG,FFTM --output-file=chamnong-serif-400.woff2

# 4) 한자 core: Noto Serif KR 가변 파일을 서브셋한 뒤 축을 400~800으로 자릅니다
#    (Noto Serif KR에 없는 드문 한자는 Noto SerifCJKkr-400/700/900.otf에서 따로 담아 rare 파일로)
#    pyftsubset NotoSerifKR-var.ttf --text-file=txt-hanja.txt --flavor=woff2 ... --output-file=tmp.woff2
#    fonttools varLib.instancer tmp.woff2 wght=400:800 -o chamnong-hanja-core-2.woff2
```

`pip install fonttools brotli`가 필요합니다. 이름을 바꿨다면 `globals.css`와 `layout.tsx`(preload) 두 곳의
주소를 함께 고치고, `chamnong-hanja-ext.woff2`는 core에 든 글자를 빼고 다시 만듭니다.

## 2026-12-18 보완 — 천자문 누락 한자 28자

천자문 1,000자 중 28자(`昃 絜 凊 縻 隸 迴 虢 翦 俶 沉 慼 翳 颻 鵾 霄 輶 飫 煒 讌 顙 涼 騾 驤 嵇 顰 妍 劭 誚`)가
core·ext·rare 어디에도 없어 카드·홈페이지에서 빈칸으로 나오던 문제를 고쳐, 기존 rare 57자에 더해 85자로
`chamnong-hanja-rare-v2-{400,700,800}.woff2`를 새로 만들었습니다. 기존 `chamnong-hanja-rare-*.woff2`(57자)는
옛 CSS를 캐시한 기기에 남겨 둡니다. 원본 `NotoSerifCJKkr-Regular/Bold/Black.otf`에서 기존 rare와 같은 방식
(`pyftsubset`: `--layout-features='' --no-hinting --desubroutinize`, `unicodes`에 85자)으로 서브셋하고
이름표만 `Chamnong Hanja Rare`로 바꿨습니다.
이미지 카드 렌더러(`scripts/render-cheonjamun-card.js`)의 본문 글꼴 스택에도 ChamnongHanja·Ext·Rare를
넣어 블록 머리 한자와 인용·해설 속 한자가 러너의 시스템 글꼴 없이도 명조로 그려지게 했습니다.
