/* ============================================================
   count/levels.js — 세어보기 문제
   ------------------------------------------------------------
   물건들을 흩어 놓고 "몇 개?" 를 묻는다. 씨앗 난수라 같은 씨앗이면
   언제나 같은 문제다. 화면과 자가 점검이 같이 쓴다.
   **하 난이도는 열 때마다 새 씨앗으로 새로 낸다** (isFresh) — 문제를 손으로
   늘리지 않고 가짓수를 늘리는 가장 싼 길이다. 같은 단계를 다시 열 때(마지막
   단계에서 다음으로 넘어갈 때 포함)도 새 씨앗이다. 그래서 정답 읽기
   ("사과 세 개!")는 그 단계의 개수 범위 전부를 음성 클립으로 만들어 둔다 (answerSays).

   그림 이름(ico · decoys)은 `core/icons.js` 의 picIcon 키다 — 칩과
   스테이지가 **같은 그림**을 쓴다. 이모지를 쓰지 않는 이유는 홈 아이콘과
   같다: 기기마다 그림이 다르고 색을 맞출 수 없다.

   난이도:
     하  1~5개, 한 종류, 큼        — 손가락으로 짚으며 세기 입문
     중  6~10개, 한 종류
     상  4~9개 + 방해꾼 2~4개 섞임 — "사과만" 골라 세어야 한다
   ============================================================ */

import { rng } from '../core/pen.js';

export const VIEW = { w: 1000, h: 700 };
export const AREA = { x: 50, y: 156, w: 900, h: 344 };           // 물건 흩는 곳
// (위쪽 156 은 질문 글자 자리 — count/index.js 가 y 120 에 적는다)
export const CARDS = [{ x: 260, y: 615 }, { x: 500, y: 615 }, { x: 740, y: 615 }];
export const CARD_W = 180, CARD_H = 130;

/* 세는 소리(고유어)와 "N 개" — 화면과 음성 팩 생성기가 같이 쓴다 */
export const COUNT_SAY = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열하나', '열둘'];
export const GAE = ['한 개', '두 개', '세 개', '네 개', '다섯 개', '여섯 개',
                    '일곱 개', '여덟 개', '아홉 개', '열 개', '열한 개', '열두 개'];

const PARAM = {
  1: { min: 1, max: 5, size: 104 },
  2: { min: 6, max: 10, size: 76 },
  3: { min: 4, max: 9, size: 74 }
};

/* 받침이 있으면 '이', 없으면 '가'.
   조사를 손으로 쓰면 "별가 몇 개일까?" 같은 게 나온다 — 실제로 나왔고
   음성 클립까지 그대로 녹음됐다. 이름만 넣으면 되게 계산해 준다. */
const josa = (word) => {
  const c = word.charCodeAt(word.length - 1) - 0xac00;
  return (c >= 0 && c < 11172 && c % 28 !== 0) ? '이' : '가';
};

/** 하 난이도 — 열 때마다 새로 낸다 */
export const isFresh = (level) => level.hard === 1;
/** 정답 읽기 ("사과 세 개!" · 상은 "사과만" 에서 '만' 을 뗀다) — 화면과 음성 생성기가 같이 쓴다 */
export const answerSay = (level, n) => `${level.name.replace(/만$/, '')} ${GAE[n - 1]}!`;
/** 이 단계에서 나올 수 있는 정답 읽기 전부 (새 씨앗으로 다시 내도 클립이 있게) */
export const answerSays = (level) => {
  const P = PARAM[level.hard], out = [];
  for (let n = P.min; n <= P.max; n++) out.push(answerSay(level, n));
  return out;
};

const L = (id, name, ico, hard, seed, decoys = []) =>
  ({ id, name, ico, hard, seed, decoys,
     // 상 난이도의 name 은 '사과만' 처럼 이미 '만' 으로 끝나 조사가 필요 없다
     ask: hard === 3 ? `${name} 세어 보자!` : `${name}${josa(name)} 몇 개일까?` });

export const LEVELS = [
  /* 하 */
  L('c1', '사과',   'apple', 1, 11),
  L('c2', '오리',   'duck', 1, 23),
  L('c3', '별',     'star', 1, 37),
  L('c4', '꽃',     'flower', 1, 49),
  L('c5', '공',     'ball', 1, 58),
  /* 중 */
  L('c6', '딸기',   'strawberry', 2, 67),
  L('c7', '물고기', 'fish', 2, 79),
  L('c8', '풍선',   'balloon', 2, 83),
  L('c9', '나비',   'butterfly', 2, 91),
  L('c10', '자동차', 'car', 2, 97),
  /* 상 — 방해꾼을 섞는다. ico 만 세어야 한다 */
  L('c11', '사과만',   'apple', 3, 103, ['pear', 'lemon']),
  L('c12', '오리만',   'duck', 3, 113, ['chick', 'bird']),
  L('c13', '별만',     'star', 3, 127, ['moon', 'cloud']),
  L('c14', '물고기만', 'fish', 3, 131, ['octopus', 'crab']),
  L('c15', '쿠키만',   'cookie', 3, 139, ['donut', 'cupcake'])
];

/**
 * @returns {{ items, answer, choices, size }}
 *   items   : [{x, y, e, target}] — target 이 셀 대상
 *   answer  : 정답 개수
 *   choices : 숫자 카드 3개 (정답 포함, 섞여 있음)
 */
export function buildCount(level, seed = level.seed) {
  const P = PARAM[level.hard];
  const rnd = rng(seed);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const answer = P.min + Math.floor(rnd() * (P.max - P.min + 1));
  const decoyN = level.decoys.length ? 2 + Math.floor(rnd() * 3) : 0;

  // 격자(5×3)를 섞어 뽑고 칸 안에서 살짝 흔든다 — 겹치지 않는다
  const COLS = 5, ROWS = 3;
  const cw = AREA.w / COLS, ch = AREA.h / ROWS;
  const cells = shuffle([...Array(COLS * ROWS).keys()]).slice(0, answer + decoyN);
  const items = cells.map((c, i) => ({
    x: AREA.x + (c % COLS + 0.5) * cw + (rnd() - 0.5) * cw * 0.34,
    y: AREA.y + (Math.floor(c / COLS) + 0.5) * ch + (rnd() - 0.5) * ch * 0.34,
    e: i < answer ? level.ico : level.decoys[Math.floor(rnd() * level.decoys.length)],
    target: i < answer
  }));

  // 숫자 카드: 정답 + 가까운 오답 둘 (1 미만이 되지 않게)
  const set = new Set([answer]);
  while (set.size < 3) {
    const d = (1 + Math.floor(rnd() * 2)) * (rnd() < 0.5 ? -1 : 1);
    const cand = answer + d;
    if (cand >= 1 && cand <= 12) set.add(cand);
  }
  return { items, answer, choices: shuffle([...set]), size: P.size };
}
