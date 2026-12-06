# 사이트 서체(fonts) 관리 메모

사이트는 next/font의 나눔명조 대신, `public/fonts/`에 직접 만든 서브셋 파일을 씁니다.
(2026-12-06 교체 — 예전에는 페이지마다 쓰지도 않는 한글 조각 188개·3.0MB를 미리 받았습니다.)

## 지금 쓰는 파일

| 파일 | 서체 | 담긴 글자 | 크기 |
|---|---|---|---|
| `chamnong-serif-subset-400/700/800.woff2` | 나눔명조(Nanum Myeongjo) | 한글 2,351자(KS X 1001 + 사이트에 나온 음절), 라틴·문장부호 | 200/231/314KB |
| `chamnong-hanja-subset.woff2` | Noto Serif KR (가변, 굵기 400~900) | 사이트에 나오는 한자 1,814자 | 654KB |

- `src/app/globals.css`의 `@font-face`에서 불러오고, `--font-serif-stack`이 `"Chamnong Serif", "Chamnong Hanja"` 순서로 이어집니다.
  → 한글은 나눔명조, 한자는 Noto Serif KR로 그려져 한 줄 안에서 같은 명조 흐름이 됩니다.
- `public/_headers`가 `/fonts/*`를 1년 immutable로 캐시합니다.
- 라이선스: 같은 폴더의 `OFL-NanumMyeongjo.txt`, `OFL-NotoSerifKR.txt` (OFL). 이름을 `Chamnong ...`으로 바꿔 재배포합니다.

## 새 한자·한글이 사이트에 추가될 때

서브셋에 없는 글자는 기기 기본 글꼴(한자는 고딕)로 떨어집니다. 드물게 보이면 아래 순서로 다시 만들어 올립니다.

```bash
# 1) 원본 서체 받기 (없을 때만)
curl -o NanumMyeongjo-Regular.ttf   https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-Regular.ttf
curl -o NanumMyeongjo-Bold.ttf      https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-Bold.ttf
curl -o NanumMyeongjo-ExtraBold.ttf https://raw.githubusercontent.com/google/fonts/main/ofl/nanummyeongjo/NanumMyeongjo-ExtraBold.ttf
curl -o NotoSerifKR-var.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifkr/NotoSerifKR%5Bwght%5D.ttf"

# 2) 사이트에 쓰인 글자 모으기 (src/·public/data/ 전체에서 한자·한글 추출)
python3 - <<'PY'
import os
hanja, hangul = set(), set()
for root in ("src", "public/data"):
    for dp, _, fs in os.walk(root):
        for f in fs:
            if os.path.splitext(f)[1].lower() in {".tsx", ".ts", ".json", ".md", ".css", ".js"}:
                for ch in open(os.path.join(dp, f), encoding="utf-8", errors="ignore").read():
                    o = ord(ch)
                    if 0x4E00 <= o <= 0x9FFF or 0x3400 <= o <= 0x4DBF or 0xF900 <= o <= 0xFAFF: hanja.add(ch)
                    elif 0xAC00 <= o <= 0xD7A3: hangul.add(ch)
open("txt-hanja.txt", "w").write("".join(sorted(hanja)))
open("txt-hangul.txt", "w").write("".join(sorted(hangul)))
PY

# 3) 한글 서브셋 (KS X 1001 2,350자 + 위 음절 + 라틴·문장부호)
#    pyftsubset ... --flavor=woff2 --layout-features='' --no-hinting --drop-tables+=DSIG,FFTM

# 4) 한자 서브셋은 가변 파일로: pyftsubset 후 fonttools varLib.instancer 로 wght 400:800 클램프
```

`pip install fonttools brotli`가 필요합니다. 만든 파일은 이름을 그대로 두고 덮어쓰면 되고,
기기 캐시를 확실히 비우려면 파일 이름 뒤에 `-2` 같은 버전을 붙이고 `globals.css`·`layout.tsx`(preload) 두 곳을 함께 고칩니다.
