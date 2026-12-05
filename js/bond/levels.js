/* ============================================================
   bond/levels.js — 모으기 가르기 문제 + 판 짜기 + 판정
   ------------------------------------------------------------
   그림책 "가르기·모으기" 쪽을 옮긴 놀이. 위에 큰 상자 하나(모은 것),
   아래에 작은 상자 둘(가른 것)이 Y 자 길로 이어져 있다 — 다람쥐가
   생각한 밤 3개를 굴 두 칸에 나눠 담는 그림과 같은 모양이다.
   한 칸이 비어 있고(점선 ?), 아래 숫자 카드(숫자 + 주사위 점) 중
   알맞은 것을 끌어다(또는 콕 짚어) 넣는다. 맞으면 그 칸이 채워진다.

   화면(index.js)과 자가 점검(tools/selftest-bond.js)이 이 파일의
   판 짜기·판정을 같이 쓴다.

   단계 하나 = 문제 3~4개를 차례로 (그림책 한 쪽에 여러 개가 있듯이).

   난이도 (만 3~6세):
     하 (3~4세)  2·3(·4) 가르기 · 가른 한쪽 찾기 · 카드 1~3(4)
     중 (4~5세)  4·5 가르기 · 5가 되는 짝 · 빈칸이 왼쪽에도 · 카드 1~5
     상 (5~6세)  모으기(모은 수 찾기) · 그림 대신 숫자(주사위)로 나온 칸 · 카드 1~5

   문제 적는 법 — '모은 수=왼쪽+오른쪽' 문자열:
     '3=1+?'   3 을 1 과 ? 로 가르기 (? 가 빈칸)
     '?=3+2'   3 과 2 를 모으기
     '#5=?+1'  # 붙은 칸은 그림 대신 숫자로 보여 준다 (상)
   ============================================================ */

export const VIEW = { w: 1000, h: 700 };

/* 배치 둘 — 화면이 판을 더 크게 그리는 쪽을 고른다 (가로 화면 → wide, 세로 → tall).
   box 는 fitPaper 에 넘길 내용 상자이자 바탕 판이다. */
export const GEO = {
  wide: {
    box: { x: 10, y: 10, w: 980, h: 680 },
    whole: { x: 360, y: 40, w: 280, h: 200 },
    parts: [{ x: 150, y: 300, w: 290, h: 190 }, { x: 560, y: 300, w: 290, h: 190 }],
    hero: { x: 235, y: 150, size: 130 },
    card: { y: 530, w: 110, h: 140, gap: 24, cx: 500 },
    dots: { x: 952, y: 46, align: 'right' }
  },
  tall: {
    box: { x: 10, y: 10, w: 680, h: 930 },
    whole: { x: 210, y: 110, w: 280, h: 200 },
    parts: [{ x: 40, y: 390, w: 290, h: 240 }, { x: 370, y: 390, w: 290, h: 240 }],
    hero: { x: 108, y: 215, size: 110 },
    card: { y: 720, w: 110, h: 150, gap: 18, cx: 350 },
    dots: { x: 350, y: 52, align: 'center' }
  }
};

/* 숫자마다 제 색 — 글자를 못 읽어도 색으로 같은 수를 알아본다 (카드 · 숫자 칸 공용) */
export const NUM_COLOR = ['#ef4b4b', '#ff8a2a', '#3fae55', '#3f86e0', '#9b62d9', '#e0559a'];

/* 장면 — 바탕·상자·길 색과 물건(art 키). hero 는 위 상자 옆에 서서 "생각하는" 친구 */
export const THEMES = {
  chip:     { item: 'chestnut', hero: 'chipmunk', bubble: true,
              bg: '#e4f1d4', whole: '#ffffff', part: '#f6e2b8', road: '#d9b47c', edge: '#c39a5e' },
  frog:     { item: 'frog',
              bg: '#cfe8f7', whole: '#e8f39e', part: '#e8f39e', road: '#79c26a', edge: '#a6c64a' },
  snack:    { item: 'donut', hero: 'bear',
              bg: '#fde8d0', whole: '#ffffff', part: '#ffffff', road: '#f0b67e', edge: '#e09c66' },
  pond:     { item: 'duck',
              bg: '#d2ecf2', whole: '#ffffff', part: '#ffffff', road: '#8fcbe0', edge: '#6fb2cc' },
  sandwich: { item: 'sandwich',
              bg: '#fff0c7', whole: '#fbe2ad', part: '#fbe2ad', road: '#e6bd72', edge: '#d3a456' },
  flower:   { item: 'tulip', hero: 'bee',
              bg: '#e6f3cf', whole: '#ffffff', part: '#ffffff', road: '#9fd06c', edge: '#7fb64e' },
  cinema:   { item: 'panda',
              bg: '#dcd6f2', whole: '#c6d6fb', part: '#c6d6fb', road: '#a497d8', edge: '#7d8fd6' },
  popcorn:  { item: 'popcorn',
              bg: '#f6dada', whole: '#ffffff', part: '#ffffff', road: '#e79a9a', edge: '#d77a7a' },
  party:    { item: 'cupcake',
              bg: '#fde3ee', whole: '#ffffff', part: '#ffffff', road: '#f2a6c4', edge: '#e283aa' }
};

/** 문제 하나. items 를 주면 그 그림으로 (왼쪽, 오른쪽 — 모은 칸은 둘을 다 담는다) */
const B = (expr, a = null, b = a) => ({ expr, items: a && [a, b] });

/* id · 이름(칩 · 영어로 읽기) · 난이도 · 장면 · 칩 그림 · 카드 수 · 문제들 */
const L = (id, name, hard, theme, chip, cards, bonds) =>
  ({ id, name, hard, theme, chip, cards, bonds: bonds.map(x => typeof x === 'string' ? B(x) : x) });

export const LEVELS = [
  /* 하 — 2·3 가르기, 가른 한쪽 찾기 */
  L('g1', '다람쥐', 1, 'chip', 'chipmunk', 3, ['2=1+?', '3=2+?', '3=1+?']),
  L('g2', '개구리', 1, 'frog', 'frog', 3, ['3=1+?', '2=?+1', '3=?+1']),
  L('g3', '간식', 1, 'snack', 'donut', 4,
    [B('2=1+?', 'donut'), B('3=1+?', 'lollipop'), B('4=1+?', 'cookie')]),
  /* 중 — 4·5 가르기, 5가 되는 짝, 빈칸이 왼쪽에도 */
  L('g4', '연못', 2, 'pond', 'duck', 5, ['4=1+?', '4=2+?', '4=3+?']),
  L('g5', '샌드위치', 2, 'sandwich', 'sandwich', 5, ['5=1+?', '5=2+?', '5=3+?', '5=4+?']),
  L('g6', '꽃밭', 2, 'flower', 'tulip', 5, ['5=?+1', '4=?+2', '5=?+3']),
  /* 상 — 모으기, 숫자로 나온 칸 */
  L('g7', '영화관', 3, 'cinema', 'panda', 5,
    [B('?=3+2', 'tiger', 'panda'), B('?=1+3', 'rabbit', 'bear'), B('?=2+2', 'cat', 'dog')]),
  L('g8', '팝콘', 3, 'popcorn', 'popcorn', 5, ['?=2+3', '#5=?+1', '#4=2+?']),
  L('g9', '생일', 3, 'party', 'cake', 5, ['?=#1+4', '#5=?+#3', '?=#2+#3', '#4=#1+?'])
];

/** '#5=?+1' → [{n, num, ask}] × 3 (모은 칸 · 왼쪽 · 오른쪽) */
export function parse(expr) {
  const [w, rest] = expr.split('=');
  const cell = (s) => ({ num: s.startsWith('#'), ask: s === '?', n: s === '?' ? null : +s.replace('#', '') });
  const box = [w, ...rest.split('+')].map(cell);
  const ask = box.findIndex(c => c.ask);
  if (ask === 0) box[0].n = box[1].n + box[2].n;
  else box[ask].n = box[0].n - box[3 - ask].n;
  return { box, ask, answer: box[ask].n };
}

/* 물건 n 개를 상자 안에 줄 맞춰 — 3개까지 한 줄, 4 = 2+2, 5 = 3+2, 6 = 3+3 */
const ROWS = { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3] };
function placeItems(r, keys) {
  const rows = ROWS[keys.length] || [keys.length];
  const cols = Math.max(...rows);
  const cell = Math.min((r.w - 24) / cols, (r.h - 24) / rows.length);
  const size = Math.min(96, cell * 0.86);
  const out = [];
  let k = 0;
  rows.forEach((m, j) => {
    const y = r.y + r.h / 2 + (j - (rows.length - 1) / 2) * cell;
    for (let i = 0; i < m; i++)
      out.push({ key: keys[k++], x: r.x + r.w / 2 + (i - (m - 1) / 2) * cell, y, size });
  });
  return out;
}

/** 단계의 ri 번째 문제로 판을 짠다. 난수가 없다 — 같은 입력이면 언제나 같은 판이다.
 *  @returns {{ boxes:[{x,y,w,h,n,num,ask,items}], ask, answer, cards:[{x,y,w,h,v}],
 *              roads:[[x1,y1,x2,y2]], hero, dots:[{x,y}], theme, box }} */
export function buildBond(level, ri = 0, tall = false) {
  const G = GEO[tall ? 'tall' : 'wide'];
  const th = THEMES[level.theme];
  const bond = level.bonds[ri];
  const { box: cells, ask, answer } = parse(bond.expr);
  const [ka, kb] = bond.items || [th.item, th.item];
  const rects = [G.whole, ...G.parts];
  // 답을 넣은 칸은 그림으로 채운다 — 아는 칸이 전부 숫자일 때만 숫자로
  const allNum = cells.every((c, i) => i === ask || c.num);
  const boxes = cells.map((c, i) => {
    const keys = i === 0 ? [...Array(cells[1].n).fill(ka), ...Array(cells[2].n).fill(kb)]
                         : Array(c.n).fill(i === 1 ? ka : kb);
    return { ...rects[i], n: c.n, num: i === ask ? allNum : c.num, ask: i === ask,
             items: placeItems(rects[i], keys) };
  });
  const W = G.whole;
  const roads = G.parts.map(P => [W.x + W.w / 2, W.y + W.h - 10, P.x + P.w / 2, P.y + 10]);
  const C = G.card, total = level.cards * C.w + (level.cards - 1) * C.gap;
  const cards = [...Array(level.cards)].map((_, i) =>
    ({ x: C.cx - total / 2 + i * (C.w + C.gap), y: C.y, w: C.w, h: C.h, v: i + 1 }));
  const n = level.bonds.length, D = G.dots;
  const x0 = D.align === 'right' ? D.x - (n - 1) * 36 : D.x - (n - 1) * 18;
  const dots = [...Array(n)].map((_, i) => ({ x: x0 + i * 36, y: D.y }));
  const hero = th.hero ? { key: th.hero, ...G.hero } : null;
  return { boxes, ask, answer, cards, roads, hero, dots, theme: th, box: G.box, bubble: !!th.bubble };
}

const inRect = (r, x, y, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** (x,y) 의 카드 번호, 없으면 -1 */
export function cardAt(board, x, y) {
  for (let k = board.cards.length - 1; k >= 0; k--) if (inRect(board.cards[k], x, y, 8)) return k;
  return -1;
}

/** 카드 가운데를 (x,y) 에 놓았다 — 빈칸 근처인가 */
export const dropAt = (board, x, y) => inRect(board.boxes[board.ask], x, y, 40);

/** 카드 k 가 빈칸에 맞는가 */
export const fits = (board, k) => board.cards[k].v === board.answer;

/** 주사위 점 자리 (0~1 정사각 안) — 카드와 숫자 칸이 같이 쓴다 */
export function pips(n) {
  const a = 0.2, m = 0.5, z = 0.8;
  return ({
    1: [[m, m]],
    2: [[a, a], [z, z]],
    3: [[a, a], [m, m], [z, z]],
    4: [[a, a], [z, a], [a, z], [z, z]],
    5: [[a, a], [z, a], [m, m], [a, z], [z, z]],
    6: [[a, a], [z, a], [a, m], [z, m], [a, z], [z, z]]
  })[n] || [];
}
