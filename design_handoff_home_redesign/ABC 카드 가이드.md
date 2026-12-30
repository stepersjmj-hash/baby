# ABC 카드 디자인 가이드 (구현 기준)

> 시안 없이 코드로 먼저 만든 화면이다. 2026-12-30 구현(캐시 v120)에서 값을 되읽어 적었다. 코드와 다르면 코드가 맞다 — 이 문서를 고친다.
> 기획은 저장소 `docs/기획.md` 8.3 (S23 알파벳 사운드 카드).

![카드 듣기 — 가로](screens/abc.webp)

![그림 찾기](screens/abc-pic.webp)

![글자 찾기](screens/abc-letter.webp)

![세로](screens/abc-tall.webp)

## 이번 업데이트 요약 (옵시디언용)

### 2026-12-30
- **ABC 카드**(쓰기 준비 갈래 · 4세): 알파벳 글자 ↔ 이름 ↔ 그 글자로 시작하는 낱말을 귀로 잇는다. 영어 쓰기(획순) 앞 단계.
- **글자 하나 = 단계 하나(26단계), 단계 하나 = 판 셋**: 카드 듣기 → 그림 찾기 → 글자 찾기.
- 칩은 영어 쓰기와 같은 **짝 칩**(위 A · 아래 a, `.lvl.pair`). 난이도 띠는 없다.
- 판은 DOM, 조작은 전부 탭(click), 크기는 `vmin`. 공용 러너 `core/quiz.js` — 스피커·그림 고르기는 소리 놀이 듣고 찾기의 CSS(`.ph-speaker` · `.ph-choices`)를 그대로 쓴다.
- **글자는 주황**(`#ff8a3d`) — 글자 카드의 Aa 와 낱말 안의 그 글자(`apple` 의 a)가 같은 색이다. X 만 낱말의 끝 글자(`fox`)를 칠한다.
- 틀렸다는 소리는 없다. 흔들기(`.is-no`) + 중립음 `sfx.again`, 그리고 짚은 것의 이름을 읽어 준다.

## 화면 구조
대상: `#screen-abc.qz`. 종이 안은 위에서부터 진행 점(셋) → 안내말 → 판(`.qz-body`).

카드 듣기(`data-mode="card"`) — 가로·세로 같은 배치:
```
┌ tray-top ─ 짝 칩 26개 (A/a … Z/z, 넘치면 옆으로 민다) ───────┐
├ stage ─ paper.qz-paper ────────────────────────────────────┤
│                       ● ○ ○   (진행 점)                     │
│                   카드를 눌러 들어 보자                      │
│             ┌─────────┐  ┌──────────┐                      │
│             │         │  │  (그림)  │                      │
│             │   A a   │  │          │                      │
│             │         │  │  apple   │                      │
│             └─────────┘  └──────────┘                      │
├ tray-bottom ─ 홈 · 다시 | ◀ A ▶ | 손 쉼터 ──────────────────┤
```

그림 찾기(`"pic"`) · 글자 찾기(`"letter"`) — 위아래 두 단:
```
│              (스피커)                 (스피커) [ ? ][그림 apple] │
│                                                                │
│        [그림] [그림] [그림]            [G g] [B b] [A a]        │
```

## 상단 트레이 — 짝 칩
`#abc-strip`(`.tools`). 공용 `.lvl`(64×68, r16, bg `#f6efe2`, 선택 `#fff3df` + `#ff8a3d`)에 `.pair` 가 붙는다 — 위 대문자(`.ico` 23px) · 아래 소문자(`.lbl` 19px, opacity .75). 기기 글꼴이다(영어 쓰기 칩과 같다). 좁은 화면(≤820px)에서도 소문자를 숨기지 않는다(17px). 난이도 띠 없음, 완료 별 `STAR`.

## 스테이지
공용(`.qz-paper` · `.qz-steps` · `.qz-ask` · `.qz-fx`)은 `수 감각 가이드.md` 의 "공용" 표와 같다. `data-mode="pic"` · `"letter"` 는 세로 flex · gap 4vmin.

### 카드 (`.ab-card`) — 세 판 공용
| 요소 | 값 |
|---|---|
| 카드 `.ab-card` | bg `#fff`, border 4px `#f0e4cc`, r 28px, 그림자 `0 5px 0 #eadcc0`, padding 2vmin 2.4vmin, 안은 가운데 정렬(세로 flex · gap 1vmin) |
| 눌림 `button.ab-card:active` | `translateY(3px)` + 그림자 `0 2px 0` |
| 글자 카드 `.ab-letter` | 가로 flex(대문자 · 소문자, gap .06em), 주아 `--u`, 색 `#ff8a3d`, min-width `--u × 1.7`, line-height 1.1 |
| 그림 카드 `.ab-word` | 그림 `--p` 정사각 + 낱말 `.ab-en` |
| 낱말 `.ab-en` | 주아 `--p × 0.3`, `#3a2f22`, 소문자, 줄바꿈 없음. 그 글자(`<b>`)만 `#ff8a3d` |
| 짝 `.ab-pair` | 가로 flex, `align-items:stretch`(두 카드 높이가 같다), gap 3vmin |

크기 변수: 카드 듣기 `--u 17vmin · --p 24vmin` / 글자 찾기 위쪽 짝 `--u 11vmin · --p 15vmin`(gap 2vmin) / 고를 글자 카드 `.ab-picks` `--u 11vmin`(gap 4vmin).

### 그림 찾기
소리 놀이 듣고 찾기 그대로다 — 스피커 `.ph-speaker`(24vmin 원, bg `#fff3df`, border 5px `#ff8a3d`), 그림 `.qz-pic.ph-c`(그림 17vmin), 이름표 `.qz-word.ab-en`(주아 5.4vmin, 소문자). 그림은 늘 셋(`data-n="3"`).

### 글자 찾기
| 요소 | 값 |
|---|---|
| 위 줄 `.ab-top` | 가로 flex, 가운데 정렬, gap 4vmin — 스피커 + 짝(빈칸 · 그림 카드) |
| 스피커 `.ph-speaker.ab-spk` | 17vmin 원(아이콘 11vmin) — 듣고 찾기보다 작다 |
| 빈칸 `.ab-slot` | 글자 카드 자리에 점선(4px dashed `#d9c8a6`), 배경·그림자 없음, 가운데 "?"(`#d9c8a6`) |
| 고를 카드 `.ab-pick` | 글자 카드 셋 |

## 상태
| 상태 | 표시 |
|---|---|
| 카드를 들었다 `.is-heard` | border `#7fd18a` |
| 눌렀다 `.is-tap` | `ab-tap` .22s — `scale(.94)` → 제 크기 |
| 아직 안 들은 카드 (카드 듣기) | `ab-nudge` 5s — 3초 뒤부터 5초마다 살짝 커지며 좌우로 까딱(±2.5°). 그림 카드는 5.5초 뒤부터라 두 장이 번갈아 까딱인다 |
| 붙었다 `.ab-pair.is-joined` | gap 0, 두 카드 border `#3fb950` · bg `#eaf8e3` · 그림자 `0 5px 0 #bfe3b4`, 맞닿는 쪽 모서리와 테를 없애 한 장으로 |
| 빈칸이 채워짐 `.is-in` | 글자가 `qz-pop` .28s 로 나온다 |
| 틀림 `.is-no` | `qz-no` .42s — 좌우 ±9px 흔들기. 그림이면 회색 이름표(`.is-soft` `#b3a283`) |
| 맞음 | 그림 `.ph-c.is-right` · 글자 `.ab-pick.is-right` — border `#3fb950`, bg `#eaf8e3`. 나머지는 `.is-dim`(opacity .3) |
| 스피커가 읽는 중 `.is-on` | 물결(`ph-ring` · `ph-wave` .9s). 가만히 두면 5초마다 까딱(`ph-nudge`) |
| 단계 완료 | 진행 점 셋이 `#7fd18a`, 색종이, 토스트 "다 했어요! 🎉", 칩에 별 |

## 하단 트레이
`홈(#btn-abc-home) · 다시(#btn-abc-again) | 구분선 | ◀ · 단계 이름(#abc-name) · ▶ | 손 쉼터` — 공용 `.rbtn`(서브 화면 공통 가이드).
- 다시: 같은 글자를 카드 듣기부터 새 씨앗으로.
- 단계 이름(글자)을 누르면 **지금 판의 안내말**을 다시 읽는다.

## 손잡이 · 세로 화면
- 판은 가운데 정렬에 탭뿐이라 손잡이로 뒤집을 것이 없다. 트레이만 `.palm` 규칙을 탄다.
- 크기가 `vmin` 이라 가로·세로에서 같은 크기다. **세로에서도 두 카드는 좌우로 나란히**다(기획은 위아래였는데, 폭에 들어가고 붙을 때 "A apple" 로 읽히는 쪽이 낫다).
- 가장 넓은 짝(U · umbrella)이 아이패드 미니 가로(1133×744)에서 499×280px, 판은 1069×450px.

## 동작 · 소리
공용(러너): 칩 · ◀ ▶ `sfx.tap`, 판을 맞히면 `sfx.pair(판 번호, 3)` 뒤 **1.5초** 에 다음 판, 셋을 다 하면 `sfx.cheer()` + 색종이 + 토스트, **2.3초** 뒤 다음 글자(Z 면 그 자리에서 다시). 별 `abcDone`, 하던 글자 `abcDone:at`. 단계 이름을 영어로 읽지 않는다(`en` 없음).

- **안내말**은 화면에 들어와 판마다 **처음 한 번만** 소리로 읽는다(글자는 늘 적는다) — "카드를 눌러 들어 보자" · "잘 듣고 그림을 찾아 보자" · "잘 듣고 글자를 찾아 보자". 26단계 내내 같은 말을 세 번씩 들으면 낱말이 안 들린다.
- **글자 이름**은 설정 "읽어 주는 말 · 알파벳"을 따른다(영어 "A" / 한글 "에이"). **낱말은 늘 영어**(`en-US`). 전부 음성 클립이다.

카드 듣기:
- 글자 카드 → 글자 이름, 그림 카드 → 낱말. 누른 카드는 초록 테.
- 둘 다 들으면: 방금 말이 끝나기를 기다려(적어도 0.45초) 두 카드가 붙고 **"A … Apple"**(글자 이름 → `sayAfter` 낱말) + 색종이(50%, 45%). 그 말이 끝나면(적어도 0.9초) 판을 맞힌 것으로 친다.
- 붙은 카드를 누르면 "A … Apple" 을 다시.

그림 찾기:
- 판이 열리면 스피커가 낱말을 읽는다(안내말을 읽었으면 그 뒤에). 스피커를 누르면 다시.
- 다른 그림: `sfx.again` + 흔들기 + 회색 이름표 + 그 낱말을 읽고, 찾을 낱말을 한 번 더.
- 맞는 그림: 초록 + 이름표(그 글자 주황) + 낱말 + 색종이(50%, 30%).

글자 찾기:
- 판이 열리면 스피커가 글자 이름을 읽는다. 그림 카드를 누르면 낱말.
- 다른 글자: `sfx.again` + 흔들기 + 그 글자 이름을 읽고, 찾을 글자를 한 번 더.
- 맞는 글자: 빈칸이 채워지고 그림 카드와 붙는다 + "A … Apple" + 색종이(50%, 30%). 말이 끝나면 맞힌 것으로.

"말이 끝나면"은 `whenQuiet` — 최소 시간 뒤 `api.busy()` 가 풀릴 때까지 0.15초씩 더 기다린다(길어야 4초).

## 콘텐츠 구성
- 대표 낱말 26개(`js/words/vocab.js` 의 `ABC`): apple · ball · cat · dog · egg · fish · gift · house · ice cream · juice · koala · lion · moon · nest · octopus · pig · queen · rabbit · sun · tiger · umbrella · volcano · whale · **fox(X — 끝소리)** · yarn · zebra.
- 그림 찾기의 그림 셋 = 정답 + 다른 글자의 대표 낱말 둘. 닮은 그림은 같이 안 낸다(`lookAlike` — 고양이·여우·호랑이, 그리고 소리 놀이의 닮은 그림 표).
- 글자 찾기의 글자 셋 = 정답 + 다른 글자 둘. 같이 안 내는 글자(`LETTER_ALIKE`): 모양 b·d·p·q / m·n·w / i·l·j / c·o·e / u·v, 이름 B·P·D / M·N / G·J. 낱말의 첫 글자도 뺀다(fox 의 F).
- 단계를 열 때마다 새 씨앗이라 헷갈리는 그림·글자가 달라진다.
- ★ 주아 글꼴은 **대문자 I 와 소문자 l 이 둘 다 막대**다. I·L·J 는 한 판에 같이 안 나오게 해 두었다.

## 파일
- `index.html` — `#screen-abc`(`#abc-strip` · `#abc-paper` · `#abc-steps` · `#abc-ask` · `#abc-body` · `#abc-fx` · 하단 버튼)
- `js/core/quiz.js` — `createQuiz` (짝 칩 `level.lbl` · `api.setAsk` 가 단계 이름 누르기의 안내말도 바꾼다)
- `js/words/index.js` — `initAbc`, `card` · `pic` · `letter`, `intro`(안내말 한 번), `hearBoth`, `letterSay`
- `js/words/levels.js` — `ABC_LEVELS`, `ABC_ASK`, `buildAbc`, `LETTER_ALIKE`, `lookAlike`, `markAt`
- `js/words/vocab.js` — `VOCAB`, `ABC`, `ABC_END`
- `js/core/listen.js`(`SPEAKER` · `ringer` · `whenQuiet` · `hearFind` — 그림 찾기 판은 소리 놀이·낱말 카드와 공용) · `js/core/art.js`(`artHtml`) · `js/core/icons.js`(`ACT_ICON.abc` — 카드 한 장에 A + 소리 물결)
- `css/app.css` — "ABC 카드" 구획(`.ab-…`, `ab-tap`, `ab-nudge`)
- `tools/selftest-words.js` — 자가 점검
