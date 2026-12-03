/* ============================================================
   link/levels.js — 세어서 잇기 문제 + 판 짜기 + 판정
   ------------------------------------------------------------
   왼쪽 상자마다 같은 물건이 몇 개씩 모여 있다. 세어 보고 오른쪽의
   알맞은 숫자 카드로 선을 긋는다 (그림책 "귀여운 곤충" 쪽과 같은 놀이).

   씨앗 난수라 같은 문제는 언제나 같은 판이다. 화면(index.js)과
   자가 점검(tools/selftest-link.js)이 이 파일의 판정을 같이 쓴다 —
   점검이 좌표를 따로 짐작하면 화면이 어긋나도 못 잡는다.

   그림 이름은 art 키다 (assets/art/<키>.svg — 세어보기와 같은 그림).

   난이도 (만 3~7세):
     하 (3~4세)  상자 3개 · 1~5개 · 가지런히 한 줄 · 숫자 카드 3장
     중 (5세)    상자 4개 · 1~9개 · 가지런히 두 줄 · 숫자 카드 4장
     상 (6~7세)  상자 4개 · 4~10개 · 흩어 놓음 · 숫자 카드 5장(남는 카드 하나)
   ============================================================ */

import { rng } from '../core/pen.js';

export const VIEW = { w: 1000, h: 700 };
/* 배치 둘 — 화면이 판을 더 크게 볼 수 있는 쪽을 고른다 (같은 색 칠하기와 같은 요령).
   a = 상자들이 늘어선 방향, c = 상자 → 카드로 건너가는 방향.
     wide (가로 화면) — 상자는 왼쪽에 위아래로, 카드는 오른쪽
     tall (세로 화면) — 상자는 위에 나란히, 카드는 아래 (그림책 쪽과 같은 모양) */
export const GEO = {
  wide: { tall: false, lane: [28, 672], gbox: [40, 520], gdot: 552, ncard: [790, 920], ndot: 742 },
  tall: { tall: true,  lane: [24, 676], gbox: [24, 600], gdot: 634, ncard: [770, 900], ndot: 728 }
};
export const DOT_R = 13;
export const GRAB = 62;                                   // 점에서 이만큼이면 그 점으로 친다

/* 테마 — 같은 갈래의 물건 4~5종. 이름은 칩·영어 읽기에 쓴다 */
export const THEMES = {
  bugs:    { name: '곤충',   ico: 'ladybug',   kinds: ['ladybug', 'bee', 'butterfly', 'ant', 'snail'] },
  fruit:   { name: '과일',   ico: 'apple',     kinds: ['apple', 'strawberry', 'pear', 'lemon'] },
  sea:     { name: '바다',   ico: 'fish',      kinds: ['fish', 'octopus', 'crab', 'shell', 'fishb'] },
  pets:    { name: '동물',   ico: 'dog',       kinds: ['dog', 'cat', 'rabbit', 'mouse'] },
  farm:    { name: '농장',   ico: 'cow',       kinds: ['cow', 'horse', 'chick', 'duck'] },
  ride:    { name: '탈것',   ico: 'car',       kinds: ['car', 'bus', 'taxi', 'boat', 'rocket'] },
  snack:   { name: '간식',   ico: 'cupcake',   kinds: ['cookie', 'donut', 'cupcake', 'lollipop'] },
  flowers: { name: '꽃밭',   ico: 'tulip',     kinds: ['tulip', 'sunflower', 'blossom', 'hibiscus'] },
  sky:     { name: '하늘',   ico: 'star',      kinds: ['star', 'moon', 'sun', 'cloud', 'planet'] },
  zoo:     { name: '동물원', ico: 'lion',      kinds: ['lion', 'tiger', 'elephant', 'giraffe'] }
};
const ORDER = ['bugs', 'fruit', 'sea', 'pets', 'farm', 'ride', 'snack', 'flowers', 'sky', 'zoo'];

const PARAM = {
  1: { groups: 3, min: 1, max: 5,  extra: 0, scatter: false },
  2: { groups: 4, min: 1, max: 9,  extra: 0, scatter: false },
  3: { groups: 4, min: 4, max: 10, extra: 1, scatter: true }
};

/* 상자 바탕(파스텔) · 이은 선 색(같은 계열 진하게) — 그림책처럼 상자마다 색이 다르다 */
export const BOX_BG = ['#b5dcc0', '#b3d3ee', '#f4c2da', '#f6df98'];
export const LINE   = ['#2f9e7a', '#2f7fc8', '#cf4f8f', '#d0921a'];
/* 숫자 카드: 바탕 · 글자 */
export const CARD_BG = ['#7b6fd6', '#6cc04a', '#ff9a4d', '#4fb3e8', '#ef6fa0'];
export const CARD_FG = ['#e3f56e', '#ff4f9a', '#3446c8', '#fff27a', '#ffffff'];

const L = (id, theme, hard, seed) => ({ id, theme, hard, seed, name: THEMES[theme].name, ico: THEMES[theme].ico });

/* 난이도마다 테마 열 개를 한 바퀴 — 칩은 같은 그림이어도 난이도 띠로 갈린다 */
export const LEVELS = [1, 2, 3].flatMap(h =>
  ORDER.map((t, i) => L('k' + ((h - 1) * 10 + i + 1), t, h, 1000 * h + 37 * i + 11)));

/** 판을 짠다. 같은 level 이면 언제나 같은 판이다.
 *  @returns {{ groups:[{x,y,w,h,dot:{x,y},kind,count,items:[{x,y}],size,color}],
 *              numbers:[{x,y,w,h,dot:{x,y},value,color}] }} */
export function buildLink(level, tall = false) {
  const P = PARAM[level.hard];
  const G = tall ? GEO.tall : GEO.wide;
  // (a, c) → 화면 좌표. 가로 배치는 a 가 y, 세로 배치는 a 가 x 다
  const pt = (a, c) => (tall ? { x: a, y: c } : { x: c, y: a });
  const rect = (a, c, al, cl) => (tall ? { x: a, y: c, w: al, h: cl } : { x: c, y: a, w: cl, h: al });
  const rnd = rng(level.seed);
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // ★ 난수를 쓰는 순서는 배치와 상관없이 같아야 한다 — 화면을 돌려도 같은 문제다
  const n = P.groups;
  const span = G.lane[1] - G.lane[0];

  // 개수: 서로 다르게 (같으면 어느 카드로 가도 맞아서 세는 의미가 없다)
  const counts = shuffle([...Array(P.max - P.min + 1)].map((_, i) => P.min + i)).slice(0, n);
  const kinds = shuffle([...THEMES[level.theme].kinds]).slice(0, n);

  const gap = 16, gl = (span - gap * (n - 1)) / n;          // 상자 하나의 a 길이
  const cl = G.gbox[1] - G.gbox[0];                          // 상자의 c 길이 (긴 쪽)
  const groups = counts.map((count, g) => {
    const a = G.lane[0] + g * (gl + gap);
    // 상자 안: 긴 쪽(c)으로 늘어서고, 6개부터 두 줄
    const lines = count <= 5 ? 1 : 2;
    const per = Math.ceil(count / lines);
    // 흩을 때는 5×2 칸을 섞어 뽑는다 (개수가 칸 수보다 적어도 같은 크기)
    const gc = P.scatter ? 5 : per, gr = P.scatter ? 2 : lines;
    const pad = 10;
    const cw = (cl - pad * 2) / gc, ch = (gl - pad * 2) / gr;
    const size = Math.min(110, Math.min(cw, ch) * (P.scatter ? 0.8 : 0.86));
    let cells;
    if (P.scatter) cells = shuffle([...Array(gc * gr).keys()]).map(k => ({ c: k % gc, r: Math.floor(k / gc) })).slice(0, count);
    else {
      cells = [];
      for (let k = 0; k < count; k++) {
        const r = Math.floor(k / per), c = k % per;
        // 뒷줄이 덜 찼으면 가운데로 모은다
        const inRow = r === lines - 1 ? count - per * (lines - 1) : per;
        cells.push({ c: c + (per - inRow) / 2, r });
      }
    }
    const items = cells.map(({ c, r }) => {
      // 흩을 때는 칸 안에서 남는 만큼만 흔든다 — 이웃 칸·상자 밖으로 안 나간다
      const jc = P.scatter ? (rnd() - 0.5) * Math.max(0, cw - size) : 0;
      const ja = P.scatter ? (rnd() - 0.5) * Math.max(0, ch - size) : 0;
      return pt(a + pad + (r + 0.5) * ch + ja, G.gbox[0] + pad + (c + 0.5) * cw + jc);
    });
    return { ...rect(a, G.gbox[0], gl, cl), dot: pt(a + gl / 2, G.gdot), kind: kinds[g], count, items,
             size, color: g };
  });

  // 숫자 카드: 개수들 + (상) 남는 카드 하나. 섞어서 세운다
  const vals = [...counts];
  while (vals.length < n + P.extra) {
    const v = 3 + Math.floor(rnd() * 8);                 // 3~10
    if (!vals.includes(v)) vals.push(v);
  }
  shuffle(vals);
  const m = vals.length, ngap = 18;
  const nl = Math.min(120, (span - ngap * (m - 1)) / m);
  const top = G.lane[0] + (span - (nl * m + ngap * (m - 1))) / 2;
  const ncl = G.ncard[1] - G.ncard[0];
  const numbers = vals.map((value, k) => {
    const a = top + k * (nl + ngap);
    return { ...rect(a, G.ncard[0], nl, ncl), dot: pt(a + nl / 2, G.ndot), value, color: k };
  });
  return { groups, numbers };
}

const inRect = (r, x, y, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** (x,y) 가 어느 상자/카드인가. 상자·카드 안이거나 그 점 근처면 그것으로 친다.
 *  @returns {{side:'g'|'n', i:number}|null} */
export function hitLink(board, x, y) {
  let best = null, bd = Infinity;
  const look = (list, side) => list.forEach((r, i) => {
    const d = Math.hypot(x - r.dot.x, y - r.dot.y);
    if (d <= GRAB && d < bd) { bd = d; best = { side, i }; }
  });
  look(board.groups, 'g'); look(board.numbers, 'n');
  if (best) return best;
  for (let i = 0; i < board.groups.length; i++)
    if (inRect(board.groups[i], x, y, 8)) return { side: 'g', i };
  for (let i = 0; i < board.numbers.length; i++)
    if (inRect(board.numbers[i], x, y, 14)) return { side: 'n', i };
  return null;
}

/** 상자 g 와 카드 k 가 짝인가 */
export const linkOk = (board, g, k) => board.groups[g].count === board.numbers[k].value;

/** (x,y) 의 물건 — 탭해서 셀 때. @returns {{g, k}|null} */
export function itemAt(board, x, y) {
  for (let g = 0; g < board.groups.length; g++) {
    const G = board.groups[g];
    for (let k = 0; k < G.items.length; k++)
      if (Math.hypot(x - G.items[k].x, y - G.items[k].y) <= G.size * 0.58) return { g, k };
  }
  return null;
}
