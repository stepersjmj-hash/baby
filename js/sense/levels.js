/* ============================================================
   sense/levels.js — 수 감각 문제 (세기 앞 단계)
   ------------------------------------------------------------
   세어보기는 세고 바로 숫자 카드로 간다. 그 앞에 오는 감각 셋:

     많다 적다(more)  두 접시 중 더 많은(상은 가끔 더 적은) 쪽을 누른다.
                      상은 많은 쪽 그림을 작게, 적은 쪽을 크게 그려 "넓어 보이는 쪽"
                      에 속지 않게 한다 (수 보존).
     한눈에(sub)      점이 잠깐 보였다 사라진다 — 세지 말고 한눈에(직산).
                      하·중은 주사위 모양, 상은 흩어 놓는다. 숫자 카드로 답한다.
     크기 순서(order) 같은 그림 여럿을 작은 것부터 차례로 누른다 (기획 C5).

   단계를 열 때마다 새 씨앗으로 다시 낸다 (core/quiz.js).
   ============================================================ */

import { rng, shuffle } from '../core/pen.js';

export const ASK = {
  more: '더 많은 쪽을 눌러 보자',
  less: '더 적은 쪽을 눌러 보자',
  sub: '점이 몇 개였을까?',
  order: '작은 것부터 차례로 눌러 보자'
};

const L = (id, name, hard, mode) => ({ id, name, hard, mode, ask: ASK[mode] });
export const LEVELS = [
  L('nm1', '많다 적다', 1, 'more'), L('ns1', '한눈에', 1, 'sub'), L('no1', '크기 순서', 1, 'order'),
  L('nm2', '많다 적다', 2, 'more'), L('ns2', '한눈에', 2, 'sub'), L('no2', '크기 순서', 2, 'order'),
  L('nm3', '많다 적다', 3, 'more'), L('ns3', '한눈에', 3, 'sub'), L('no3', '크기 순서', 3, 'order')
];

export const ROUNDS = 4;

/* 그림 — 세어보기와 같은 Fluent Color art 키 */
export const MORE_ART = ['apple', 'strawberry', 'duck', 'fish', 'star', 'ball', 'car', 'cookie', 'chick', 'flower', 'bee', 'heart'];
export const ORDER_ART = ['bear', 'apple', 'star', 'car', 'fish', 'tree', 'rocket', 'duck', 'balloon', 'house', 'penguin', 'cake'];

/* 난이도
   많다 적다 — 하: 1~8개 · 3 이상 차이 / 중: 2~9개 · 1~2 차이 / 상: 3~9개 · 1~2 차이 ·
              "적은 쪽" 이 둘 · 넷 중 둘은 많은 쪽 그림이 작고 적은 쪽이 크다
   한눈에   — 하: 1~3 주사위 · 2초 / 중: 1~5 주사위 · 1.5초 / 상: 2~6 흩어 놓음 · 1초
   크기 순서 — 하: 3개(크기 차이 큼) / 중: 4개 / 상: 5개(차이 작음 · 빈칸이 다 같은 크기) */
export const MORE = { 1: { lo: 1, hi: 8, d0: 3, d1: 7 }, 2: { lo: 2, hi: 9, d0: 1, d1: 2 }, 3: { lo: 3, hi: 9, d0: 1, d1: 2 } };
export const SUB = { 1: { lo: 1, hi: 3, dice: true, ms: 2000 }, 2: { lo: 1, hi: 5, dice: true, ms: 1500 },
                     3: { lo: 2, hi: 6, dice: false, ms: 1000 } };
export const ORDER = { 1: [0.45, 0.72, 1], 2: [0.42, 0.6, 0.8, 1], 3: [0.5, 0.62, 0.75, 0.88, 1] };

/** 판 안 자리 — 3×3 칸에서 n 칸을 골라 칸 안에서 조금 흔든다 (0~1 좌표, 겹치지 않는다) */
export function spots(n, rnd, cols = 3, rows = 3) {
  const cells = shuffle([...Array(cols * rows).keys()], rnd).slice(0, n);
  return cells.map((c) => ({
    x: ((c % cols) + 0.5 + (rnd() - 0.5) * 0.3) / cols,
    y: ((Math.floor(c / cols)) + 0.5 + (rnd() - 0.5) * 0.3) / rows
  }));
}

/** 주사위 점 자리 (0~1) */
export const DICE = {
  1: [[.5, .5]],
  2: [[.28, .28], [.72, .72]],
  3: [[.25, .25], [.5, .5], [.75, .75]],
  4: [[.28, .28], [.72, .28], [.28, .72], [.72, .72]],
  5: [[.26, .26], [.74, .26], [.5, .5], [.26, .74], [.74, .74]],
  6: [[.28, .22], [.72, .22], [.28, .5], [.72, .5], [.28, .78], [.72, .78]]
};

function buildMore(level, rnd) {
  const P = MORE[level.hard];
  const arts = shuffle(MORE_ART, rnd);
  // 상: 넷 중 둘은 "적은 쪽" · 넷 중 둘은 크기 속임수
  const asks = level.hard === 3 ? shuffle(['more', 'more', 'less', 'less'], rnd) : ['more', 'more', 'more', 'more'];
  const tricks = level.hard === 3 ? shuffle([true, true, false, false], rnd) : [false, false, false, false];
  const out = [];
  let lastBig = -1;
  for (let r = 0; r < ROUNDS; r++) {
    let a, b;
    do {
      a = P.lo + Math.floor(rnd() * (P.hi - P.lo + 1));
      b = P.lo + Math.floor(rnd() * (P.hi - P.lo + 1));
    } while (Math.abs(a - b) < P.d0 || Math.abs(a - b) > P.d1);
    const big = a > b ? 0 : 1;
    if (big === lastBig && rnd() < 0.6) [a, b] = [b, a];   // 정답이 한쪽에 몰리지 않게
    lastBig = a > b ? 0 : 1;
    const ask = asks[r];
    const answer = ask === 'more' ? (a > b ? 0 : 1) : (a < b ? 0 : 1);
    const trick = tricks[r];
    const size = (n, other) => !trick ? 1 : (n > other ? 0.72 : 1.25);
    out.push({
      mode: 'more', ask, answer,
      sides: [{ key: arts[r], n: a, size: size(a, b), at: spots(a, rnd) },
              { key: arts[r], n: b, size: size(b, a), at: spots(b, rnd) }]
    });
  }
  return out;
}

function buildSub(level, rnd) {
  const P = SUB[level.hard];
  const range = [];
  for (let n = P.lo; n <= P.hi; n++) range.push(n);
  // 넷이 다 같은 수면 지루하다 — 범위를 돌아가며 섞는다
  const ns = shuffle([...range, ...range], rnd).slice(0, ROUNDS);
  return ns.map((n) => {
    const at = P.dice ? DICE[n].map(([x, y]) => ({ x, y })) : spots(n, rnd, 3, 3);
    const others = shuffle(range.length >= 3 ? range.filter(m => m !== n)
                                              : [1, 2, 3, 4].filter(m => m !== n), rnd).slice(0, 2);
    const choices = [n, ...others].sort((p, q) => p - q);
    return { mode: 'sub', n, at, ms: P.ms, choices, answer: choices.indexOf(n) };
  });
}

function buildOrder(level, rnd) {
  const sizes = ORDER[level.hard];
  const arts = shuffle(ORDER_ART, rnd);
  return Array.from({ length: ROUNDS }, (_, r) => {
    // 흩어 놓는 순서 — 처음부터 작은 순서면 문제가 아니다
    let order;
    do order = shuffle(sizes.map((_, k) => k), rnd);
    while (order.every((v, k) => v === k));
    return { mode: 'order', key: arts[r], sizes, order, even: level.hard === 3 };
  });
}

export function buildSense(level, seed) {
  const rnd = rng(seed);
  if (level.mode === 'more') return buildMore(level, rnd);
  if (level.mode === 'sub') return buildSub(level, rnd);
  return buildOrder(level, rnd);
}

