# 교회 연말 시상식 영상

`data/awards.json`에 적은 부문과 수상자로 시상식 영상을 만듭니다.
1920×1080, 30fps, 예시 데이터 기준 2분 19.5초입니다. 내레이션이 없으므로 사회자가 말하면서 틀 수 있습니다.

흐름: 여는 장면 → 부문별 시상(부문 소개, 뜸 들이기, 한 박자 정적, 공개) → 대상 → 전체 수상자와 축하 장면

## 직접 만들어 보기

**[PROMPT.md](PROMPT.md)** 한 장을 통째로 복사해 Claude Code 같은 코딩 에이전트에 붙여 넣으면 됩니다.

## 어떻게 만들었나

Claude Sonnet 5.5

## 필요한 것

- [Node.js](https://nodejs.org) 22 이상 (`npm install`은 필요 없습니다)
- Google Chrome 또는 Chromium
- [ffmpeg](https://ffmpeg.org) (libx264 포함, `ffmpeg` 명령이 실행되어야 합니다)
- Blender: 트로피 모양을 바꿀 때만 필요합니다 (5.2에서 확인)

## 영상 만들기

이 폴더에서 실행합니다.

```sh
node src/render.mjs
```

결과는 `out/ceremony.mp4`입니다. 컴퓨터에 따라 다르지만 몇 분이면 됩니다.

Chrome을 찾지 못한다는 메시지가 나오면 환경 변수 `CHROME`에 Chrome 실행 파일 위치를 넣어 주세요.

```sh
CHROME="Chrome 실행 파일 위치" node src/render.mjs
```

자주 쓰는 옵션:

```sh
node src/render.mjs --stills 24,42,121          # 24초, 42초, 121초 화면을 JPEG로만 저장 (빠른 확인)
node src/render.mjs --from 10.5 --to 28.5       # 첫 번째 시상만 영상으로
node src/render.mjs --out out/rehearsal.mp4     # 다른 이름으로 저장
node src/render.mjs --data data/other.json      # 다른 명단 사용 (이 폴더 안의 파일)
node src/render.mjs --workers 1                 # 컴퓨터가 버거울 때
```

## 이름, 사진, 로고 바꾸기

### 명단: `data/awards.json`

| 항목 | 뜻 |
|---|---|
| `title` | 시상식 이름 |
| `church` | 교회 이름 |
| `logo`, `emblem` | 교회 로고, 시상식 엠블럼 파일 |
| `logoIncludesName` | 로고 그림에 교회 이름이 들어 있으면 `true` (이름을 따로 쓰지 않습니다) |
| `opening.line1`, `line2` | 여는 인사 |
| `awards[]` | 부문 목록. 늘리거나 줄이면 영상 길이가 부문당 18초씩 바뀝니다 |
| `grand` | 대상 |
| `finale.line1`, `line2` | 마지막 축하 문구 |

부문 하나는 이렇게 생겼습니다.

| 항목 | 뜻 |
|---|---|
| `title` | 부문 이름 |
| `tagline` | 부문 소개 한 줄 |
| `icon` | `calendar` `heart` `door` `music` `book` `star` |
| `effect` | 뜸 들이는 연출 (아래 표) |
| `clue` | 힌트 한 줄. `\n`으로 두 줄 |
| `message` | 수상자에게 건네는 한마디. `\n`으로 두 줄 |
| `winners[]` | `name`, `role`(직분), `photo`, `focus` |

| `effect` | 화면 |
|---|---|
| `calendar` | 주일 창이 하나씩 켜집니다. `count`(개수), `countUnit`(뒤에 붙는 말) |
| `spotlight` | 두 조명이 무대를 훑다가 한 곳에서 만납니다 |
| `door` | 문이 천천히 열리며 빛이 새어 나옵니다 |
| `sound` | 둥근 소리 막대가 점점 커집니다 |
| `letters` | 종이비행기 편지가 모여듭니다 |

대상은 `title`, `subtitle`, `clues`(힌트 세 개), `message`, `winners`를 씁니다.
첫 번째 힌트를 쉼표로 나누면 조각마다 조명이 하나씩 켜집니다.

공동 수상은 `winners`에 두 사람을 넣으면 사진이 나란히 놓이고 이름이 두 줄이 됩니다.
마지막 전체 수상자 화면에서는 공동 수상자의 직분 없이 이름만 나란히 씁니다.
긴 이름과 긴 문구는 자리에 맞게 글자가 줄어듭니다. 그래도 바꾼 뒤에는 `--stills`로 화면을 확인해 주세요.

### 사진: `assets/photos/`

- 세로 사진을 권합니다 (예시는 1024×1536).
- `focus`는 사진에서 얼굴 가운데의 위치입니다. 왼쪽 위가 `[0, 0]`, 오른쪽 아래가 `[1, 1]`입니다.
- 예시 사진의 인물은 실존 인물이 아닙니다. 실제 사진을 쓸 때는 본인 동의를 받아 주세요.

### 로고: `assets/logo/`

SVG 또는 투명 배경 PNG를 넣고 `data/awards.json`의 `logo`, `emblem` 경로를 바꿉니다.
어두운 남색 배경 위에 올라가므로 밝은 색 로고가 잘 보입니다.

## 사회자용 시간표 (예시 데이터)

| 장면 | 시작 | 힌트 등장 | 수상자 공개 |
|---|---|---|---|
| 여는 장면 | 0:00 | | |
| 첫 번째 시상 | 0:10 | 0:15 | 0:19 |
| 두 번째 시상 | 0:28 | 0:33 | 0:37 |
| 세 번째 시상 | 0:46 | 0:51 | 0:55 |
| 네 번째 시상 | 1:04 | 1:09 | 1:13 |
| 다섯 번째 시상 | 1:22 | 1:27 | 1:31 |
| 대상 | 1:40 | 1:45 | 1:55 |
| 전체 수상자와 축하 | 2:07 | | |

사회자가 더 길게 말해야 하면 공개 화면에서 영상을 잠시 멈추면 됩니다.

## 길이와 타이밍 바꾸기

`src/timeline.mjs`의 숫자를 바꾸면 화면과 소리가 함께 따라갑니다.
음악이 1박 0.75초(분당 80박)이므로 0.75의 배수를 권합니다.

## 폴더

```
data/awards.json     명단과 문구
assets/              로고, 사진, 글꼴, 소리, 트로피 프레임
src/stage/           화면 (브라우저 캔버스)
src/audio.mjs        소리 믹스 (-14 LUFS)
src/render.mjs       영상 만들기
tools/trophy.py      트로피 3D 렌더 (Blender)
```

트로피를 다시 렌더하려면:

```sh
blender -b -P tools/trophy.py -- turn assets/trophy/turn
blender -b -P tools/trophy.py -- rise assets/trophy/rise
blender -b -P tools/trophy.py -- macro assets/trophy/macro
```

## 출처와 라이선스

코드는 [MIT](LICENSE)입니다. 음원, 글꼴, 그림의 출처와 라이선스는 [CREDITS.md](CREDITS.md)를 봐 주세요. 배경 음악은 CC BY 4.0이라 영상을 공유할 때 출처 표시가 필요합니다.
