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

import { HANGUL } from './hangul.js';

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

/** 자모 획들을 블록 안 상자에 맞춰 옮긴 새 획 함수들을 만든다 */
function place(id, box, blk) {
  const b = bboxOf(id);
  const tx0 = blk.x + box[0] * blk.s, ty0 = blk.y + box[1] * blk.s;
  const tw = (box[2] - box[0]) * blk.s, th = (box[3] - box[1]) * blk.s;
  const sw = b.x1 - b.x0, sh = b.y1 - b.y0;
  // 두께 없는 자모(ㅣ·ㅡ)는 그 축에서 가운데 정렬
  const kx = sw < 40 ? 0 : tw / sw;
  const ky = sh < 40 ? 0 : th / sh;
  const ox = sw < 40 ? tx0 + tw / 2 : tx0;
  const oy = sh < 40 ? ty0 + th / 2 : ty0;
  return JAMO[id].strokes.map(fn => t => {
    const p = fn(t);
    return { x: ox + (p.x - b.x0) * kx, y: oy + (p.y - b.y0) * ky };
  });
}

/* 자모 상자 배치 (블록 안 비율). 4c "붓 끝" 가이드(design_handoff_home_redesign/
   글자가이드 4c 붓끝.md)의 세 원칙을 따른다 — 하·이 는 시안에서 고친 값 그대로고, 주 는 틈을 맞추느라 ㅈ 을 0.02 올렸다.
     ① ㅇ 은 정사각 상자 (찌그러지면 가장 먼저 어색해 보인다)
     ② 자모 사이(가운데 선끼리) 틈 ≥ 블록의 0.12 — 붓 획은 시작이 굵어서 붙어 보이기 쉽다
     ③ 세로 모음은 오른쪽 끝(0.94~0.96)으로, ㅏ 의 짧은 팔은 폭 0.22 이하
   블록은 모든 음절이 같은 크기로 쓴다(SYL_BLOCK) — 이·지 처럼 좁은 글자는 좁게 나온다.
   ★ 고친 뒤엔 tools/selftest-trace.js 의 "자모 틈" 검사와 compare-names.js 로 본다. */
const CV_A = [0.74, 0.05, 0.96, 0.95];   // ㅏ (세로선이 상자 왼쪽, 팔은 짧게)
const FV_E = [0.72, 0.02, 0.94, 0.60];   // 받침 글자: ㅓ·ㅕ (세로선이 상자 오른쪽)
const FV_I = [0.90, 0.02, 0.90, 0.60];   // 받침 글자: ㅣ
const FV_C = [0.04, 0.04, 0.56, 0.52];   // 받침 글자: 자음 (세로 모음 왼쪽)
const FH_C = [0.20, 0.00, 0.80, 0.30];   // 받침 글자: 자음 (가로 모음 위)
const FH_O = [0.04, 0.42, 0.96, 0.58];   // 받침 글자: ㅗ (꼭지 + 가로선)
const FH_U = [0.04, 0.42, 0.96, 0.58];   // 받침 글자: ㅜ (가로선 + 기둥)
const FIN  = [0.15, 0.70, 0.85, 0.98];   // 받침 ㄴ
const FIN_O = [0.32, 0.66, 0.68, 1.00];  // 받침 ㅇ (정사각) — 세로 모음 글자
const FH_FO = [0.355, 0.71, 0.645, 1.00];  // 받침 ㅇ — 가로 모음 글자 (ㅗ 와 틈을 두느라 작다)

/* 필요한 음절만 손으로 정의한다 (자모 획순 = 배열 순서) */
const SYL = {
  '주': [['j', [0.16, 0.04, 0.84, 0.42]], ['u', [0.05, 0.54, 0.95, 0.92]]],   // 시안값에서 ㅈ 만 0.02 올림 — 틈 0.10 → 0.12
  '하': [['h', [0.02, 0.16, 0.56, 0.84]], ['a', CV_A]],
  '이': [['ng', [0.07, 0.28, 0.51, 0.72]], ['i', [0.72, 0.05, 0.72, 0.95]]],
  '지': [['j', [0.04, 0.18, 0.58, 0.82]], ['i', [0.76, 0.05, 0.76, 0.95]]],
  '나': [['n', [0.06, 0.16, 0.54, 0.84]], ['a', CV_A]],
  '자': [['j', [0.02, 0.18, 0.56, 0.82]], ['a', CV_A]],
  '루': [['r', [0.18, 0.04, 0.82, 0.44]], ['u', [0.05, 0.56, 0.95, 0.92]]],
  '최': [['ch', [0.06, 0.02, 0.60, 0.46]], ['o', [0.02, 0.58, 0.64, 0.80]], ['i', [0.86, 0.04, 0.86, 0.96]]],
  '해': [['h', [0.02, 0.16, 0.50, 0.84]], ['a', [0.66, 0.05, 0.90, 0.95]], ['i', [0.90, 0.05, 0.90, 0.95]]],   // ㅐ 의 팔은 둘째 세로선에 닿는다
  '희': [['h', [0.10, 0.02, 0.60, 0.58]], ['eu', [0.02, 0.72, 0.72, 0.72]], ['i', [0.88, 0.04, 0.88, 0.96]]],
  '명': [['m', [0.08, 0.06, 0.50, 0.48]], ['yeo', FV_E], ['ng', FIN_O]],
  '영': [['ng', [0.06, 0.06, 0.48, 0.48]], ['yeo', FV_E], ['ng', FIN_O]],
  '진': [['j', FV_C], ['i', FV_I], ['n', FIN]],
  '신': [['s', FV_C], ['i', FV_I], ['n', FIN]],
  '성': [['s', FV_C], ['eo', FV_E], ['ng', FIN_O]],
  '정': [['j', FV_C], ['eo', FV_E], ['ng', FIN_O]],
  '은': [['ng', [0.33, 0.00, 0.67, 0.34]], ['eu', [0.04, 0.48, 0.96, 0.48]], ['n', [0.15, 0.62, 0.85, 0.96]]],
  '손': [['s', FH_C], ['o', FH_O], ['n', FIN]],
  '송': [['s', FH_C], ['o', FH_O], ['ng', FH_FO]],
  '춘': [['ch', FH_C], ['u', FH_U], ['n', FIN]],
  '문': [['m', [0.24, 0.00, 0.76, 0.30]], ['u', FH_U], ['n', FIN]],
  '원': [['ng', [0.14, 0.00, 0.44, 0.30]], ['u', [0.02, 0.42, 0.60, 0.58]],
         ['eo', [0.72, 0.00, 0.94, 0.58]], ['n', FIN]]
};

/* 모음 자모 — 자모 틈 검사에서 모음끼리(ㅐ·ㅚ·ㅢ·ㅝ 처럼 한 덩어리)는 뺀다 */
const VOWELS = new Set(['a', 'ya', 'eo', 'yeo', 'o', 'yo', 'u', 'yu', 'eu', 'i']);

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
   시안 비율: 길 굵기 R = 블록의 15.3%, 글자(길 테두리까지)는 판의 74% 안팎.
   블록 370 → R 57 (러너의 road). 판정 여유 tol 은 R/2 보다 조금 크게 (32). */
export const SYL_BLOCK = 370;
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
  const placed = parts.map(([jamo, box]) => ({ jamo, vowel: VOWELS.has(jamo), strokes: place(jamo, box, UNIT) }));
  const fit = fitter(placed.flatMap(p => p.strokes));
  return placed.map(p => ({ ...p, strokes: p.strokes.map(fit) }));
}

/** 음절 하나의 획 (판 좌표) — 화면과 점검이 같이 쓴다 */
export function sylStrokes(ch) {
  return sylParts(ch).flatMap(p => p.strokes);
}
export const SYLLABLES = Object.keys(SYL);

export const NAMES = [];
let k = 0;
for (const [family, ring, list] of FAMILIES) {
  for (const name of list) {
    const syllables = [...name].map(ch => ({ ch, strokes: sylStrokes(ch) }));
    NAMES.push({ id: 'nm-' + name, name, say: name, family, ring, face: FACES[k++ % FACES.length],
                 short: name.slice(1), syllables });
  }
}
