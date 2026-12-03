/* ============================================================
   stack/levels.js — 블록 쌓기 문제 + 판 짜기 + 판정
   ------------------------------------------------------------
   숫자 블록이 순서대로 쌓여 있고 한 칸이 비어 있다(점선). 옆 상자의
   하얀 블록 중 알맞은 것을 끌어다(또는 콕 짚어) 빈칸에 넣는다 — 들어가면
   탑 색으로 칠해진다 (그림책 "차곡차곡 블록 쌓기" 쪽과 같은 놀이).

   화면(index.js)과 자가 점검(tools/selftest-stack.js)이 이 파일의
   판 짜기·판정을 같이 쓴다.

   난이도 (만 3~7세):
     하 (3~4세)  탑 하나 · 1씩 커짐 · 10까지 · 맨 위가 빈칸 · 블록 2~3개 중 고르기
     중 (5세)    탑 둘 · 1씩 커짐 · 20까지 · 뒤 다섯은 빈칸이 가운데
     상 (6~7세)  탑 둘 · 거꾸로 세기 · 2·5·10씩 뛰어 세기 · 100까지 · 블록 3개
   ============================================================ */

import { rng } from '../core/pen.js';

export const VIEW = { w: 1000, h: 700 };
export const FLOOR = 650;                                  // 탑이 서는 바닥
export const BW = 120, BH = 80, TOP = 22;                  // 블록 앞면 · 윗면 깊이
export const PANEL = { w: 220, y: 176, h: 474 };           // 가로 배치: 고를 블록 상자 (탑 옆)
export const PANEL_T = { w: 320, y: 690, h: 270 };         // 세로 배치: 탑 아래 (그림책 쪽과 같은 모양)

/** 탑 하나: 시작 수 · 몇씩 · 블록 수 · 빈칸 자리(0 = 맨 아래, 생략하면 맨 위) */
const T = (start, step, len, gap = len - 1) => ({ start, step, len, gap });

/* 탑 옆에 서 있는 동물 — 첫 탑의 동물이 단계 이름이 된다 */
export const ANIMALS = {
  monkey: '원숭이', sheep: '양', dog: '강아지', cat: '고양이', rabbit: '토끼',
  bear: '곰', penguin: '펭귄', frog: '개구리', tiger: '호랑이', elephant: '코끼리'
};
const ZOO = Object.keys(ANIMALS);

/* 탑 색 — 블록마다 두 색을 번갈아 (그림책처럼) */
export const TOWER_COLORS = [
  ['#f39a45', '#e4593c'],     // 주황·빨강
  ['#79c450', '#3f9e45'],     // 초록
  ['#62b0ea', '#3a7fd0'],     // 파랑
  ['#f491bb', '#d9628f'],     // 분홍
  ['#ad8fe3', '#7f63c9']      // 보라
];
export const PANEL_BG = ['#f5cfe0', '#cfe3f5', '#e3f1c9', '#fde6b8'];

/* id · 난이도 · 씨앗 · 탑들 · 탑마다 고를 블록 수 */
const L = (n, hard, seed, towers, pick) => {
  const who = ZOO[(n - 1) % 10];
  return { id: 'b' + n, hard, seed, towers, pick, who, name: ANIMALS[who] };
};

export const LEVELS = [
  /* 하 — 탑 하나, 1씩, 맨 위가 빈칸 */
  L(1,  1, 11, [T(1, 1, 4)], 2),
  L(2,  1, 12, [T(2, 1, 4)], 2),
  L(3,  1, 13, [T(1, 1, 5)], 2),
  L(4,  1, 14, [T(3, 1, 4)], 2),
  L(5,  1, 15, [T(5, 1, 4)], 2),
  L(6,  1, 16, [T(4, 1, 5)], 3),
  L(7,  1, 17, [T(2, 1, 5)], 3),
  L(8,  1, 18, [T(6, 1, 5)], 3),
  L(9,  1, 19, [T(5, 1, 5)], 3),
  L(10, 1, 20, [T(7, 1, 4)], 3),
  /* 중 — 탑 둘, 1씩, 20까지. 뒤 다섯은 빈칸이 가운데에도 */
  L(11, 2, 21, [T(1, 1, 5), T(6, 1, 5)], 2),
  L(12, 2, 22, [T(3, 1, 5), T(8, 1, 5)], 2),
  L(13, 2, 23, [T(5, 1, 5), T(10, 1, 5)], 2),
  L(14, 2, 24, [T(7, 1, 5), T(11, 1, 5)], 2),
  L(15, 2, 25, [T(9, 1, 6), T(12, 1, 5)], 2),
  L(16, 2, 26, [T(2, 1, 5, 2), T(10, 1, 5)], 3),
  L(17, 2, 27, [T(11, 1, 5, 1), T(14, 1, 5)], 3),
  L(18, 2, 28, [T(4, 1, 6, 3), T(13, 1, 6, 4)], 3),
  L(19, 2, 29, [T(12, 1, 5, 2), T(15, 1, 6)], 3),
  L(20, 2, 30, [T(14, 1, 6, 1), T(16, 1, 5, 3)], 3),
  /* 상 — 거꾸로 세기 · 뛰어 세기 · 100까지 */
  L(21, 3, 31, [T(9, -1, 5), T(2, 2, 5)], 3),
  L(22, 3, 32, [T(15, -1, 5), T(1, 2, 5)], 3),
  L(23, 3, 33, [T(20, -1, 5, 2), T(10, 2, 5)], 3),
  L(24, 3, 34, [T(5, 5, 5), T(12, -1, 5)], 3),
  L(25, 3, 35, [T(10, 10, 5), T(2, 2, 6, 3)], 3),
  L(26, 3, 36, [T(30, -1, 5, 1), T(5, 5, 6, 4)], 3),
  L(27, 3, 37, [T(20, -2, 5), T(10, 10, 6, 2)], 3),
  L(28, 3, 38, [T(25, -5, 5), T(41, 1, 5, 3)], 3),
  L(29, 3, 39, [T(100, -10, 5), T(15, 5, 6, 2)], 3),
  L(30, 3, 40, [T(50, -5, 6, 2), T(60, 10, 5, 1)], 3)
];

/** 판을 짠다. 같은 level 이면 언제나 같은 판이다.
 *  @returns {{ towers:[{x, values, gap, answer, shape, colors, who, slot:{x,y,w,h}}],
 *              cands:[{x, y, w, h, value, t}], panels:[{x,y,w,h,bg}] }} */
export function buildStack(level, li = LEVELS.indexOf(level), tall = false) {
  const rnd = rng(level.seed);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const two = level.towers.length === 2;
  // 탑과 그 옆 상자의 자리 — 둘이면 왼쪽·오른쪽 절반, 하나면 가운데
  //   세로 화면이면 탑은 위에 나란히, 고를 블록은 그 아래 상자에 (탑 옆 동물은 탑 곁에)
  const SPOTS = tall
    ? (two ? [{ tx: 175 }, { tx: 525 }] : [{ tx: 350 }])
    : (two ? [{ tx: 140, px: 250 }, { tx: 610, px: 720 }] : [{ tx: 360, px: 470 }]);
  const towers = [], cands = [], panels = [];

  level.towers.forEach((spec, t) => {
    const { tx, px } = SPOTS[t];
    // ★ 난수를 쓰는 순서는 배치와 상관없이 같아야 한다 — 화면을 돌려도 같은 문제다
    const values = [...Array(spec.len)].map((_, i) => spec.start + spec.step * i);
    const answer = values[spec.gap];
    const shape = (two ? t : li) % 2 ? 'can' : 'cube';
    const colors = TOWER_COLORS[(li + t * 2) % TOWER_COLORS.length];
    const who = ZOO[(ZOO.indexOf(level.who) + t * 3) % ZOO.length];
    const slot = { x: tx - BW / 2, y: FLOOR - (spec.gap + 1) * BH, w: BW, h: BH };
    towers.push({ x: tx, values, gap: spec.gap, answer, shape, colors, who, slot, step: spec.step });

    // 고를 블록: 정답 + 헷갈리는 수 (바로 앞뒤 · 한 걸음 더 · 1 차이)
    // 하·중은 그 난이도의 수 범위(10·20) 안에서만 헷갈리게 한다 — 세 살에게 16 은 문제가 아니라 소음이다
    const step = Math.abs(spec.step);
    const top = { 1: 10, 2: 20, 3: 100 }[level.hard];
    const near = level.hard < 3
      ? [answer + 1, answer - 1, answer + 2, answer - 2]
      : [answer + 1, answer - 1, answer + step, answer - step,
         answer + 2 * step, answer + spec.step * 2, answer + 10, answer - 10];
    const pool = shuffle(near.filter(v => v > 0 && v <= top && v !== answer));
    const pick = [answer];
    for (const v of pool) if (pick.length < level.pick && !pick.includes(v)) pick.push(v);
    shuffle(pick);

    const bg = PANEL_BG[(li + t) % PANEL_BG.length];
    // 블록 가운데 자리(윗면까지 친 높이의 가운데) → 앞면 왼쪽 위
    const at = (cx, cy) => ({ x: cx - BW / 2, y: cy - BH / 2 + TOP / 2 });
    let panel, spots, animal;
    if (tall) {
      panel = { x: tx - PANEL_T.w / 2, y: PANEL_T.y, w: PANEL_T.w, h: PANEL_T.h, bg };
      const cx = tx, y = PANEL_T.y;
      spots = pick.length === 2 ? [at(cx - 80, y + 135), at(cx + 80, y + 135)]
                                : [at(cx - 80, y + 78), at(cx + 80, y + 78), at(cx, y + 195)];
      animal = { x: tx + 115, y: FLOOR - 45, size: 90 };
    } else {
      panel = { x: px, y: PANEL.y, w: PANEL.w, h: PANEL.h, bg };
      const cx = px + PANEL.w / 2;
      const ys = pick.length === 2 ? [0.36, 0.74] : [0.25, 0.52, 0.79];
      spots = ys.map(f => at(cx, PANEL.y + PANEL.h * f));
      animal = { x: cx, y: PANEL.y - 50, size: 100 };
    }
    panels.push({ ...panel, animal });
    pick.forEach((value, k) => cands.push({ ...spots[k], w: BW, h: BH, value, t }));
  });
  return { towers, cands, panels };
}

const inRect = (r, x, y, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad - TOP && y <= r.y + r.h + pad;

/** (x,y) 의 고를 블록 번호 (이미 넣은 것은 빼고) */
export function candAt(board, x, y, used = new Set()) {
  for (let k = board.cands.length - 1; k >= 0; k--)
    if (!used.has(k) && inRect(board.cands[k], x, y, 10)) return k;
  return -1;
}

/** 블록 k 를 (x,y) 에 놓았다. 빈칸 근처면 그 탑 번호, 아니면 -1 */
export function slotAt(board, x, y) {
  for (let t = 0; t < board.towers.length; t++)
    if (inRect(board.towers[t].slot, x, y, 46)) return t;
  return -1;
}

/** 블록 k 가 탑 t 의 빈칸에 맞는가 — 제 탑(같은 모양)의 정답이어야 한다 */
export const fits = (board, k, t) =>
  board.cands[k].t === t && board.cands[k].value === board.towers[t].answer;
