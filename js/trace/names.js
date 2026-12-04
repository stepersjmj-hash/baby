/* ============================================================
   trace/names.js — 이름 쓰기 (미리 등록된 가족 이름 따라 쓰기)
   ------------------------------------------------------------
   한글 쓰기(hangul.js)의 자모 획 데이터를 재사용한다. 음절 하나는
   자모들을 블록 안 상자에 끼워 넣은 것이다:

     주 = ㅈ(위) + ㅜ(아래)      하 = ㅎ(왼쪽) + ㅏ(오른쪽)
     진 = ㅈ + ㅣ + ㄴ(받침)     최 = ㅊ + ㅗ + ㅣ (ㅚ)

   상자 좌표는 블록(정사각형) 안 비율 [x0, y0, x1, y1] 이고,
   자모의 원래 획을 상자에 맞춰 눌러 넣는다(비균등 스케일 —
   실제 한글 조판도 자모를 눌러 쓴다). ㅣ·ㅡ 처럼 두께가 없는
   자모는 상자 가운데 정렬한다.

   화면은 3c "한 글자씩" 이다 (design_handoff_home_redesign/
   이름쓰기 3c 가이드.md). 세 글자를 나란히 놓지 않고 **지금 쓸 글자
   하나만 큰 판 가운데에** 그린다 — 3~6세는 세 칸 중 어디를
   쓰는지 자주 놓친다. 그래서 이름 하나 = 음절(syllables) 셋이고,
   음절마다 같은 큰 블록에 따로 획을 만들어 둔다. 러너가 음절 단위로
   판을 바꾸고, 다 쓴 글자는 왼쪽 진행 기둥의 작은 칸으로 들어간다.
   (세 칸을 나란히 놓던 판은 git 히스토리에.)
   ============================================================ */

import { HANGUL, jamoKind } from './hangul.js';

const JAMO = Object.fromEntries(HANGUL.map(L => [L.id, { strokes: L.strokes, say: L.say }]));

/* 자모의 원래 획 범위(1000×700 좌표)를 실측한다 */
const bboxCache = new Map();
function bboxOf(id) {
  if (bboxCache.has(id)) return bboxCache.get(id);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const fn of JAMO[id].strokes)
    for (let i = 0; i <= 48; i++) {
      const p = fn(i / 48);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
  const b = { x0, y0, x1, y1 };
  bboxCache.set(id, b);
  return b;
}

/* 4b "글자 짜임 다듬기" 규칙 4 — 자모별 모양 제한 */
const SQUAREISH = new Set(['m', 'ng']);        // ㅁ·ㅇ: 세로/가로 0.8~1 (납작한 ㅁ 금지)
const LEGGED = { j: [1, 2], ch: [2, 3] };       // ㅈ·ㅊ 다리 획 번호
const TICKED = { ch: [0, 1], h: [0, 1] };       // ㅊ·ㅎ [꼭지, 가로획] 획 번호
const RINGED = { h: [1, 2] };                   // ㅎ [가로획, 동그라미] — 줄 사이 ≥ 1.4R (규칙 3)

/** 상자를 자모 모양 제한에 맞춘다 — 넓거나 긴 쪽을 가운데로 줄인다 */
function clampBox(id, box) {
  if (!SQUAREISH.has(id)) return box;
  let [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0;
  if (h < 0.8 * w) { const nw = h / 0.8; x0 += (w - nw) / 2; x1 = x0 + nw; }
  else if (h > w)  { y0 += (h - w) / 2; y1 = y0 + w; }
  return [x0, y0, x1, y1];
}

/** 자모 획들을 블록 안 상자에 맞춰 옮긴 새 획 함수들을 만든다.
    R 은 그 블록 좌표의 길 굵기 — ㅈ·ㅊ 다리와 ㅊ·ㅎ 꼭지를 R 기준으로 다듬는다 */
function place(id, box0, blk, R = 0) {
  const box = clampBox(id, box0);
  const b = bboxOf(id);
  const tx0 = blk.x + box[0] * blk.s, ty0 = blk.y + box[1] * blk.s;
  const tw = (box[2] - box[0]) * blk.s, th = (box[3] - box[1]) * blk.s;
  const sw = b.x1 - b.x0, sh = b.y1 - b.y0;
  // 두께 없는 자모(ㅣ·ㅡ)는 그 축에서 가운데 정렬
  const kx = sw < 40 ? 0 : tw / sw;
  const ky = sh < 40 ? 0 : th / sh;
  const ox = sw < 40 ? tx0 + tw / 2 : tx0;
  const oy = sh < 40 ? ty0 + th / 2 : ty0;
  const out = JAMO[id].strokes.map(fn => t => {
    const p = fn(t);
    return { x: ox + (p.x - b.x0) * kx, y: oy + (p.y - b.y0) * ky };
  });
  if (!R) return out;
  // ㅈ·ㅊ 다리는 가로획 가운데가 아니라 그 아래 0.3R 에서 시작한다 — 번호가
  // 가로획 번호·서로와 덜 포개지고, 길로는 여전히 가로획에 붙어 보인다
  for (const k of LEGGED[id] ?? []) {
    const fn = out[k], dy = fn(1).y - fn(0).y;
    const t0 = dy > 0 ? Math.min(0.5, 0.3 * R / dy) : 0;
    out[k] = t => fn(t0 + t * (1 - t0));
  }
  // ㅎ 동그라미는 가로획과 1.4R 이상 — 모자라면 아래끝을 두고 줄인다 (세로/가로 0.8~1)
  if (RINGED[id]) {
    const [bi, ci] = RINGED[id], ring = out[ci], barY = out[bi](0).y;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i <= 64; i++) {
      const p = ring(i / 64);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const top = Math.max(y0, barY + 1.4 * R), h = y1 - top, w0 = x1 - x0;
    const w = Math.min(w0, h / 0.8), cx = (x0 + x1) / 2;
    if (top > y0 || w < w0)
      out[ci] = t => { const p = ring(t);
        return { x: cx + (p.x - cx) * w / w0, y: y1 - (y1 - p.y) * h / (y1 - y0) }; };
  }
  // ㅊ·ㅎ 꼭지는 가로획과 1R 이상 띄우고 길이 0.8R 이상 — 눌러 넣으면 꼭지가
  // 가로획에 붙고 번호에 가려진다. 모자라면 꼭지를 위로 올린다
  if (TICKED[id]) {
    const [ti, bi] = TICKED[id], tk = out[ti];
    const x = tk(0).x, top = tk(0).y, bot = tk(1).y, barY = out[bi](0).y;
    const nb = Math.min(bot, barY - R), len = Math.max(bot - top, 0.8 * R);
    out[ti] = t => ({ x, y: nb - len + t * len });
  }
  return out;
}

/* 자모 상자 배치 (블록 안 비율). 4b "자음·모음 색 길" 가이드(design_handoff_home_redesign/
   글자가이드 4b 자음모음.md)의 "글자 짜임 다듬기" 를 따른다:
     ① 자모 사이(가운데 선끼리) ≥ 1.6R — 길 사이에 0.6R 빈 틈이 남는다.
        R 은 그 음절의 길 굵기(받침 있으면 가늘다 — rScale). 블록 370·R 50 이면 0.216.
     ② 위아래 모음(ㅗ·ㅜ) 글자는 층으로 나눈다 — 받침 없으면 초성/모음 두 층,
        받침 있으면 초성/모음/받침 세 층 (V_* · F_* 상자)
     ③ 줄이 많은 자음(ㄹ·ㅌ·ㅊ·ㅎ·ㅍ)은 줄 사이 ≥ 1.4R
     ④ ㅁ·ㅇ 은 세로/가로 0.8~1 (clampBox), ㅈ·ㅊ 다리·ㅊ·ㅎ 꼭지는 place() 가 다듬는다
     ⑤ 세로 모음은 오른쪽 끝(0.94~0.96)으로, ㅏ 의 짧은 팔은 폭 0.22 이하
   가이드 표의 상자는 그려 보지 않은 계산값이라, ①을 넘도록 조금씩 옮겼다.
   블록은 모든 음절이 같은 크기로 쓴다(SYL_BLOCK) — 이·지 처럼 좁은 글자는 좁게 나온다.
   ★ 고친 뒤엔 tools/selftest-trace.js 의 "자모 틈" 검사와 compare-names.js 로 본다. */
const CV_A = [0.76, 0.05, 0.96, 0.95];   // ㅏ (세로선이 상자 왼쪽, 팔은 짧게)
// 받침 글자 — 세로 모음
const FV_C = [0.04, 0.03, 0.50, 0.47];   // 자음 (세로 모음 왼쪽)
const FV_E = [0.74, 0.02, 0.94, 0.58];   // ㅓ·ㅕ (세로선이 상자 오른쪽)
const FV_I = [0.90, 0.02, 0.90, 0.58];   // ㅣ
const FIN  = [0.18, 0.74, 0.82, 0.98];   // 받침 ㄴ
const FIN_O = [0.34, 0.68, 0.66, 1.00];  // 받침 ㅇ (정사각)
// 위아래 모음 — 받침 없음 (루·주): 초성 / 모음 두 층
const V_C  = [0.22, 0.02, 0.78, 0.40];   // 초성
const V_U  = [0.06, 0.62, 0.94, 0.94];   // ㅜ (가로획 0.62 · 기둥 끝 0.94)
// 위아래 모음 — 받침 있음 (문·춘·손·송): 초성 / 모음 / 받침 세 층
const F_C  = [0.24, 0.00, 0.76, 0.27];   // 초성
const F_U  = [0.10, 0.45, 0.90, 0.58];   // ㅜ (가로획 0.45 · 기둥 짧게)
const F_O  = [0.10, 0.31, 0.90, 0.45];   // ㅗ (꼭지 0.31 · 가로획 0.45)
const F_N  = [0.24, 0.76, 0.76, 0.98];   // 받침 ㄴ (왼쪽 끝을 초성과 맞춘다)
const F_NG = [0.37, 0.69, 0.63, 0.98];   // 받침 ㅇ

/* 필요한 음절만 손으로 정의한다 (자모 획순 = 배열 순서) */
const SYL = {
  '주': [['j', V_C], ['u', V_U]],
  '루': [['r', [0.22, 0.01, 0.78, 0.40]], ['u', V_U]],   // ㄹ 줄 사이 ≥ 1.4R 이라 조금 높다
  '하': [['h', [0.02, 0.02, 0.52, 0.98]], ['a', CV_A]],   // ㅎ 은 꼭지·가로·동그라미 세 층이라 길다
  '이': [['ng', [0.06, 0.28, 0.50, 0.72]], ['i', [0.74, 0.05, 0.74, 0.95]]],
  '지': [['j', [0.04, 0.18, 0.54, 0.82]], ['i', [0.78, 0.05, 0.78, 0.95]]],
  '나': [['n', [0.06, 0.16, 0.52, 0.84]], ['a', CV_A]],
  '자': [['j', [0.02, 0.18, 0.52, 0.82]], ['a', CV_A]],
  '최': [['ch', [0.06, 0.02, 0.58, 0.40]], ['o', [0.02, 0.62, 0.64, 0.82]], ['i', [0.88, 0.04, 0.88, 0.96]]],
  '해': [['h', [0.02, 0.02, 0.46, 0.98]], ['a', [0.68, 0.05, 0.90, 0.95]], ['i', [0.90, 0.05, 0.90, 0.95]]],   // ㅐ 의 팔은 둘째 세로선에 닿는다
  '희': [['h', [0.14, 0.00, 0.60, 0.70]], ['eu', [0.02, 0.92, 0.70, 0.92]], ['i', [0.90, 0.02, 0.90, 0.98]]],
  '명': [['m', FV_C], ['yeo', FV_E], ['ng', FIN_O]],
  '영': [['ng', FV_C], ['yeo', FV_E], ['ng', FIN_O]],
  '진': [['j', FV_C], ['i', FV_I], ['n', FIN]],
  '신': [['s', FV_C], ['i', FV_I], ['n', FIN]],
  '성': [['s', FV_C], ['eo', FV_E], ['ng', FIN_O]],
  '정': [['j', FV_C], ['eo', FV_E], ['ng', FIN_O]],
  '은': [['ng', [0.36, 0.00, 0.64, 0.30]], ['eu', [0.04, 0.48, 0.96, 0.48]], ['n', [0.18, 0.66, 0.82, 0.98]]],
  '손': [['s', F_C], ['o', F_O], ['n', F_N]],
  '송': [['s', F_C], ['o', F_O], ['ng', F_NG]],
  '춘': [['ch', F_C], ['u', F_U], ['n', F_N]],
  '문': [['m', F_C], ['u', F_U], ['n', F_N]],
  '원': [['ng', [0.16, 0.00, 0.42, 0.26]], ['u', [0.02, 0.44, 0.58, 0.58]],
         ['eo', [0.74, 0.00, 0.94, 0.58]], ['n', FIN]]
};

/* 규칙 3 — 받침 있는 글자는 길을 가늘게 (R × 0.8), 그 초성이 줄 많은 자음
   (ㄹ·ㅌ·ㅊ·ㅎ·ㅍ)이면 더 가늘게 (R × 0.75). 판정 여유 tol 도 같은 비율로 준다 */
const DENSE = new Set(['r', 't', 'ch', 'h', 'p']);
const hasFinal = (ch) => (ch.charCodeAt(0) - 0xAC00) % 28 !== 0;
export function rScale(ch) {
  if (!hasFinal(ch)) return 1;
  return DENSE.has(SYL[ch][0][0]) ? 0.75 : 0.8;
}

/* 가족 그룹. 색은 칩 얼굴 둘레의 링(3px)과 진행 기둥의 큰 얼굴 링에 쓴다
   (가족 구분 — 예전 칩 아래 색 띠와 같은 색이다) */
const FAMILIES = [
  ['우리 가족',   '#7fd18a', ['주하이', '주명진', '최해진']],
  ['이모네',     '#ffc94d', ['최은영', '손지성', '손나희', '손하루']],
  ['할머니네',   '#ff8a6b', ['주영춘', '문송자']],
  ['외할머니네', '#7ab8f2', ['최원신', '이정은']]
];

/* 사진이 없는 사람의 얼굴 자리 색 — 사람마다 고정 (등록 순서대로) */
const FACES = ['#ffb47a', '#8fc7f2', '#c9a0e8', '#ff9fb3', '#7fd18a', '#ffc94d',
               '#e8a16b', '#9db4c9', '#b39ddb', '#4fbf7a', '#f2b23c'];

/* 자리는 시안(3c, 종이 866×606)을 그대로 옮겼다 — 종이 전체가 1000×700 이고
   시안 1px = 좌표 1000/866. 판 452px(왼 297 · 위 78) · 기둥 가운데 x 100px. */
export const DESIGN_PX = 1000 / 866;
export const BOARD = { x: 343, y: 90, s: 522, r: 45 };
export const PILLAR = { x: 115, y: 350 };
/* 화면이 내용 상자로 쓰는 자리 — 시안 종이 전체. 음절마다 같아야 판이 안 움직인다 */
export const NAME_BOX = { x: 0, y: 0, w: 1000, h: 700 };
/* 음절 블록의 크기(판 좌표). 모든 음절이 같은 블록을 쓴다 — 좁은 글자는 좁게.
   시안 비율(4b): 길 굵기 R = 블록의 13.4% (블록 300 → R 40, 620 → 83).
   블록 370 → R 50 (러너의 road). 판정 여유 tol 은 R/2 보다 조금 크게 (30). */
export const SYL_BLOCK = 370;
export const NAME_ROAD = 50;     // 받침 없는 글자의 길 굵기 R (받침 있으면 rScale 만큼 가늘다)
export const NAME_TOL = 30;      // 판정 여유 (R 과 같은 비율로 준다)
const UNIT = { x: 0, y: 0, s: 1000 };

/** 블록 기준으로 놓은 획들을 판 좌표로 — 크기는 블록으로 고정하고, 자리는 실제
    획 범위의 가운데를 판 가운데에 맞춘다(이·지 처럼 좁은 글자도 가운데 선다) */
function fitter(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const fn of strokes)
    for (let i = 0; i <= 48; i++) {
      const p = fn(i / 48);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
  const k = SYL_BLOCK / UNIT.s;
  const cx = BOARD.x + BOARD.s / 2, cy = BOARD.y + BOARD.s / 2;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return fn => t => {
    const p = fn(t);
    return { x: cx + (p.x - mx) * k, y: cy + (p.y - my) * k };
  };
}

/** 음절의 자모별 획 (판 좌표) — 점검이 자모 틈을 잴 때 쓴다 */
export function sylParts(ch) {
  const parts = SYL[ch];
  if (!parts) throw new Error('음절 정의 없음: ' + ch);
  const Ru = NAME_ROAD * rScale(ch) * UNIT.s / SYL_BLOCK;      // 블록(UNIT) 좌표의 R
  const placed = parts.map(([jamo, box]) => ({ jamo, kind: jamoKind(jamo), strokes: place(jamo, box, UNIT, Ru) }));
  const fit = fitter(placed.flatMap(p => p.strokes));
  return placed.map(p => ({ ...p, strokes: p.strokes.map(fit) }));
}

/** 음절 하나의 획 (판 좌표) — 화면과 점검이 같이 쓴다 */
export function sylStrokes(ch) {
  return sylParts(ch).flatMap(p => p.strokes);
}
/** 음절의 획마다 자음/모음 — 4b 색 길. 받침도 자음이다 */
export function sylKinds(ch) {
  return sylParts(ch).flatMap(p => p.strokes.map(() => p.kind));
}
export const SYLLABLES = Object.keys(SYL);

export const NAMES = [];
let k = 0;
for (const [family, ring, list] of FAMILIES) {
  for (const name of list) {
    const syllables = [...name].map(ch => ({ ch, strokes: sylStrokes(ch), kinds: sylKinds(ch),
                                            rs: rScale(ch), tol: NAME_TOL * rScale(ch) }));
    NAMES.push({ id: 'nm-' + name, name, say: name, family, ring, face: FACES[k++ % FACES.length],
                 short: name.slice(1), syllables });
  }
}
