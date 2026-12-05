/* ============================================================
   pattern/levels.js — 규칙 찾기 문제 + 판 짜기 + 판정
   ------------------------------------------------------------
   그림책 "규칙 찾아 완성하기" 쪽을 옮긴 놀이. 한 줄에 그림이 규칙대로
   늘어서 있고(AB AB … · ABC ABC …), 한 칸이 점선 ? 로 비어 있다.
   아래 그림 카드 중 알맞은 것을 끌어다(또는 콕 짚어) 넣는다.

   단계 하나 = 줄 4개 (그림책 한 쪽에 줄이 넷 있듯이). 위에서부터 한 줄씩 —
   지금 줄만 또렷하고 남은 줄은 흐리다(어디를 볼지 놓치지 않게).

   화면(index.js)과 자가 점검(tools/selftest-pattern.js)이 이 파일의
   판 짜기·판정을 같이 쓴다.

   난이도 (만 3~6세):
     하 (3~4세)  AB · 빈칸은 맨 끝 · 카드 2장 (그 줄의 두 그림)
     중 (4~5세)  ABC · AAB · ABB · 빈칸은 맨 끝 · 카드는 그 줄의 그림
     상 (5~6세)  AABB · ABCD · ABAC · 색만 다른 규칙 · 빈칸이 가운데에도 ·
                 그 줄에 없는 헷갈리는 카드 하나 더

   줄 적는 법 — R(규칙, [그림들], 빈칸 자리):
     R('AB', ['panda', 'mouse'])           판다 쥐 판다 쥐 판다 ?
     R('ABC', ['bug', 'snail', 'bee'])     6칸(두 바퀴) — 벌레 달팽이 벌 벌레 달팽이 ?
     R('ABB', ['taxi', 'bus'], 4)          빈칸을 다섯째(0부터 4)에
   ============================================================ */

export const VIEW = { w: 1000, h: 700 };

/* 배치 둘 — 가로 화면 → wide, 세로 → tall. box 는 fitPaper 의 내용 상자이자 바탕 판 */
export const GEO = {
  wide: {
    box: { x: 10, y: 10, w: 980, h: 680 },
    rows: { x: 30, y: 26, w: 940, h: 116, gap: 10 },
    card: { y: 548, w: 120, h: 124, gap: 22, cx: 500 }
  },
  tall: {
    box: { x: 10, y: 10, w: 680, h: 930 },
    rows: { x: 24, y: 30, w: 652, h: 150, gap: 14 },
    card: { y: 720, w: 112, h: 140, gap: 16, cx: 350 }
  }
};

/** 줄 하나: 규칙 · 그림(A, B, C, D 순) · 빈칸 자리(생략하면 맨 끝) */
const R = (pat, items, blank = -1) => {
  const len = { 2: 6, 3: 6, 4: 8 }[pat.length];          // 두 바퀴 — 마지막이 C·B 라 '처음으로 돌아가기' 만 묻지 않는다
  return { pat, items, len, blank: blank < 0 ? len - 1 : blank };
};

/* id · 이름(칩 · 영어로 읽기) · 난이도 · 칩 그림 · 바탕색 · 줄 4개 · (상) 헷갈리는 카드 후보 더 */
const L = (id, name, hard, chip, bg, rows, decoys = []) => ({ id, name, hard, chip, bg, rows, decoys });

export const LEVELS = [
  /* 하 — AB, 빈칸은 맨 끝 */
  L('p1', '동물', 1, 'panda', '#e2f1d2', [
    R('AB', ['panda', 'mouse']), R('AB', ['pig', 'rabbit']),
    R('AB', ['monkey', 'cat']), R('AB', ['tiger', 'lion'])]),
  L('p2', '마을', 1, 'house', '#e7f3dc', [
    R('AB', ['house', 'hut']), R('AB', ['castle', 'garden']),
    R('AB', ['hut', 'castle']), R('AB', ['garden', 'house'])]),
  L('p3', '가족', 1, 'oldwoman', '#f6ecdf', [
    // 그림이 작으면 할머니·할아버지, 남자·여자아이가 서로 닮아 보인다 — 나이가 먼 둘을 짝짓는다
    R('AB', ['oldwoman', 'girl']), R('AB', ['oldman', 'boy']),
    R('AB', ['woman', 'oldman']), R('AB', ['girl', 'man'])]),
  /* 중 — ABC · AAB · ABB */
  L('p4', '벌레', 2, 'snail', '#dff0f7', [
    R('AB', ['bug', 'snail']), R('AB', ['ant', 'ladybug']),
    R('ABC', ['bug', 'snail', 'bee']), R('ABC', ['ladybug', 'ant', 'snail'])]),
  L('p5', '하늘', 2, 'airplane', '#dcecfa', [
    R('AB', ['airplane', 'balloon']), R('ABC', ['airplane', 'balloon', 'rocket']),
    R('ABC', ['helicopter', 'cloud', 'sun']), R('ABC', ['rocket', 'airplane', 'helicopter'])]),
  L('p6', '과일', 2, 'strawberry', '#fdebd8', [
    R('AAB', ['apple', 'pear']), R('ABB', ['strawberry', 'lemon']),
    R('AAB', ['lemon', 'apple']), R('ABB', ['pear', 'strawberry'])]),
  /* 상 — AABB · ABCD · ABAC · 색만 다름 · 빈칸이 가운데에도 · 헷갈리는 카드 */
  L('p7', '하트', 3, 'heart', '#fbe3ec', [
    R('ABC', ['heart', 'yheart', 'bheart']), R('AABB', ['gheart', 'pheart']),
    R('ABB', ['pheart', 'heart'], 4), R('ABCD', ['heart', 'yheart', 'gheart', 'bheart'])]),
  L('p8', '바닷속', 3, 'octopus', '#d4ecf6', [
    R('AABB', ['fish', 'crab']), R('ABC', ['crab', 'shell', 'octopus'], 4),
    R('ABAC', ['fish', 'octopus', 'shell']), R('ABCD', ['octopus', 'fish', 'shell', 'crab'], 5)],
    ['coral']),
  L('p9', '탈것', 3, 'bus', '#ecebf6', [
    R('ABC', ['car', 'bus', 'taxi'], 3), R('AABB', ['train', 'car'], 5),
    R('ABCD', ['bus', 'taxi', 'train', 'car'], 2), R('ABB', ['taxi', 'bus'], 4)],
    ['boat'])
];

/** 줄의 칸마다 그림 키 — 'ABAC' 처럼 글자가 겹쳐도 된다 (글자 → items 순번) */
export function seqOf(row) {
  const letters = [...new Set(row.pat)];
  return [...Array(row.len)].map((_, i) => row.items[letters.indexOf(row.pat[i % row.pat.length])]);
}

/** 고를 카드 — 그 줄의 그림 전부(+ 상은 그 단계 다른 줄의 그림 하나), 줄마다 정해진 순서로 섞는다.
    난수가 아니라 줄 번호로 돌려서, 정답이 늘 같은 자리에 오지 않게만 한다. */
export function choicesOf(level, ri) {
  const row = level.rows[ri];
  const out = [...new Set(row.items)];
  if (level.hard === 3) {
    const pool = [...new Set([...level.rows.flatMap(r => r.items), ...level.decoys])].filter(k => !out.includes(k));
    if (pool.length) out.push(pool[(ri * 3 + 1) % pool.length]);
  }
  const k = (ri * 2 + level.id.length + 1) % out.length;
  return [...out.slice(k), ...out.slice(0, k)];
}

/** 단계 전체의 판 — 줄 4개와 지금 줄(ri)의 카드. 난수가 없다.
 *  @returns {{ rows:[{x,y,w,h,cells:[{x,y,size,key,blank}],answer}], cards:[{x,y,w,h,key}],
 *              box, bg }} */
export function buildPattern(level, ri = 0, tall = false) {
  const G = GEO[tall ? 'tall' : 'wide'], RW = G.rows;
  const rows = level.rows.map((row, i) => {
    const y = RW.y + i * (RW.h + RW.gap);
    const seq = seqOf(row);
    const cw = Math.min(RW.h * 1.05, (RW.w - 36) / row.len);
    const size = Math.min(cw, RW.h) * 0.74;
    const x0 = RW.x + RW.w / 2 - (row.len * cw) / 2 + cw / 2;
    const cells = seq.map((key, j) => ({ x: x0 + j * cw, y: y + RW.h / 2, size, key, blank: j === row.blank }));
    return { x: RW.x, y, w: RW.w, h: RW.h, cells, answer: seq[row.blank] };
  });
  const C = G.card, keys = choicesOf(level, ri);
  const total = keys.length * C.w + (keys.length - 1) * C.gap;
  const cards = keys.map((key, i) => ({ x: C.cx - total / 2 + i * (C.w + C.gap), y: C.y, w: C.w, h: C.h, key }));
  return { rows, cards, box: G.box, bg: level.bg };
}

/** 빈칸 상자 — 그림보다 조금 크게 (바탕을 칠하고 테두리를 두른다) */
export const blankBox = (cell) => {
  const s = cell.size * 1.22;
  return { x: cell.x - s / 2, y: cell.y - s / 2, w: s, h: s };
};

const inRect = (r, x, y, pad = 0) =>
  x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** (x,y) 의 카드 번호, 없으면 -1 */
export function cardAt(board, x, y) {
  for (let k = board.cards.length - 1; k >= 0; k--) if (inRect(board.cards[k], x, y, 8)) return k;
  return -1;
}

/** 카드 가운데를 (x,y) 에 놓았다 — ri 번째 줄의 빈칸 근처인가 */
export const dropAt = (board, ri, x, y) => {
  const cell = board.rows[ri].cells.find(c => c.blank);
  return inRect(blankBox(cell), x, y, 40);
};

/** 카드 k 가 ri 번째 줄 빈칸에 맞는가 */
export const fits = (board, ri, k) => board.cards[k].key === board.rows[ri].answer;
