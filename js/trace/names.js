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

/* 받침(tight)의 ㅁ·ㅇ 은 납작하게 둔다 — 받침 칸은 낮아서 0.8 을 지키면 폭이 블록의
   0.3 쯤으로 쪼그라들어 받침만 홀쭉해 보였다(김·밤…). 실제 글꼴도 받침 ㅁ 은 납작하고 넓다 */
const FLAT_MIN = { m: 0.45, ng: 0.7 };

/** 상자를 자모 모양 제한에 맞춘다 — 넓거나 긴 쪽을 가운데로 줄인다 */
function clampBox(id, box, tight = false) {
  if (!SQUAREISH.has(id)) return box;
  let [x0, y0, x1, y1] = box;
  const w = x1 - x0, h = y1 - y0, lo = tight ? FLAT_MIN[id] : 0.8;
  if (h < lo * w) { const nw = h / lo; x0 += (w - nw) / 2; x1 = x0 + nw; }
  else if (h > w)  { y0 += (h - w) / 2; y1 = y0 + w; }
  return [x0, y0, x1, y1];
}

/** 자모 획들을 블록 안 상자에 맞춰 옮긴 새 획 함수들을 만든다.
    R 은 그 블록 좌표의 길 굵기 — ㅈ·ㅊ 다리와 ㅊ·ㅎ 꼭지를 R 기준으로 다듬는다 */
function place(id, box0, blk, R = 0, tight = false) {
  const box = clampBox(id, box0, tight);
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
    // tight(받침 — 아래 칸이 낮다): 동그라미가 사라지지 않게 1.1R 높이는 남긴다
    const want = tight ? Math.min(barY + 1.4 * R, y1 - 1.1 * R) : barY + 1.4 * R;
    const top = Math.max(y0, want), h = y1 - top, w0 = x1 - x0;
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
    if (tight) {
      // 받침 ㅎ — 위로 올리면 모음을 찌른다. 상자 위끝에서 시작해 짧게 (가로획과 0.4R 은 띄운다)
      const s0 = Math.max(nb - len, ty0), e0 = Math.min(barY - 0.4 * R, Math.max(nb, s0 + 0.45 * R));
      out[ti] = t => ({ x, y: s0 + t * (e0 - s0) });
    } else
    out[ti] = t => ({ x, y: nb - len + t * len });
  }
  // 받침 ㅋ — 낮은 칸에 눌리면 가운데 줄이 짧은 토막이 되고 윗줄에 붙어 ㄱ 에 혹이 난 꼴이
  // 된다(녘). 가운데 줄을 윗줄과 1.4R 이상(규칙 ③) 띄우고 왼쪽으로 길게 뺀다
  if (id === 'k' && tight) {
    const a = out[0](0), b = out[0](1), h = b.y - a.y;
    const y = Math.min(a.y + Math.max(1.4 * R, 0.5 * h), b.y - 0.6 * R);   // 아래 토막은 0.6R 까지 짧아져도 된다
    const x0 = a.x + 0.2 * (b.x - a.x);
    out[1] = t => ({ x: x0 + t * (b.x - x0), y });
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

/* ── 아무 음절이나 짜기 ──────────────────────────────────
   부모가 설정에서 이름을 넣으므로 위 SYL 표에 없는 글자도 나온다. 그런 글자는
   유니코드에서 초성·중성·종성을 갈라 **모음 모양(세로·가로·섞임) × 받침 유무**
   틀에 끼워 짠다. 틀의 상자는 위 손질한 글자들(지·루·최·명·문·원…)에서 가져와
   같은 규칙(자모 사이 ≥ 1.6R)을 지키게 맞췄다. 손질한 글자는 SYL 이 먼저다.
   쌍자음·겹받침(ㄲ·ㅆ·ㄺ…)은 한 상자를 좌우로 나눠 둘을 넣는다. */
const CHO = ['g', 'gg', 'n', 'd', 'dd', 'r', 'm', 'b', 'bb', 's', 'ss', 'ng', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const JUNG = ['a', 'ai', 'ya', 'yai', 'eo', 'eoi', 'yeo', 'yeoi', 'o', 'oa', 'oai', 'oi', 'yo', 'u', 'ueo',
              'ueoi', 'ui', 'yu', 'eu', 'eui', 'i'];
const JONG = [null, 'g', 'gg', 'gs', 'n', 'nj', 'nh', 'd', 'r', 'rg', 'rm', 'rb', 'rs', 'rt', 'rp', 'rh',
              'm', 'b', 'bs', 's', 'ss', 'ng', 'j', 'ch', 'k', 't', 'p', 'h'];
const CLUSTER = { gg: ['g', 'g'], dd: ['d', 'd'], bb: ['b', 'b'], ss: ['s', 's'], jj: ['j', 'j'],
                  gs: ['g', 's'], nj: ['n', 'j'], nh: ['n', 'h'], rg: ['r', 'g'], rm: ['r', 'm'],
                  rb: ['r', 'b'], rs: ['r', 's'], rt: ['r', 't'], rp: ['r', 'p'], rh: ['r', 'h'], bs: ['b', 's'] };
const DENSE = new Set(['r', 't', 'ch', 'h', 'p']);   // 줄 많은 자음 — 상자를 높게 (규칙 ③)

/** 한 글자 → [초성, 중성, 종성|null] (완성형 한글이 아니면 null) */
export function splitSyl(ch) {
  const c = ch.charCodeAt(0) - 0xAC00;
  if (ch.length !== 1 || c < 0 || c > 11171) return null;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]];
}

/** 자음 하나(또는 쌍·겹)를 상자에 — 둘이면 좌우로 나눈다 */
function cons(id, box, tight = false) {
  const two = CLUSTER[id];
  if (!two) return [[id, box, null, tight]];
  const [x0, y0, x1, y1] = box, w = x1 - x0;
  // 셋째 칸 = 짝 표시 — 한 상자를 나눈 둘은 서로 틈 검사에서 뺀다 (쌍자음은 붙어 쓰는 게 맞다)
  return [[two[0], [x0, y0, x0 + w * 0.42, y1], box, tight], [two[1], [x1 - w * 0.42, y0, x1, y1], box, tight]];
}
/** 받침 — 상자가 낮아 ㅎ 꼭지·동그라미를 상자 안에 가둔다(tight) */
const fin = (id, top, wide) => cons(id, finalBox(id, top, wide), true);
const isDense = (id) => (CLUSTER[id] ?? [id]).some(j => DENSE.has(j));

/** 받침 상자 — 모음이 끝나는 높이(top)부터 아래 끝까지 */
function finalBox(id, top, wide = [0.18, 0.82]) {
  if (id === 'ng') { const hw = Math.min((1 - top) / (2 * FLAT_MIN.ng), 0.5 - wide[0]);
    return [0.5 - hw, top, 0.5 + hw, 1.0]; }   // 받침 ㅇ — 납작한 타원 (세로/가로 0.7)
  if (isDense(id) || CLUSTER[id]) return [wide[0], top, wide[1], 1.0];
  return [wide[0], top, wide[1], 0.98];
}

/** SYL 에 없는 글자의 자모 상자를 틀로 만든다 */
function compose(ch) {
  const [c, v, f] = splitSyl(ch);
  const dense = isDense(c);
  const V = (id, box) => [id, box];
  // 초성 ㅎ 은 상자가 낮아도 동그라미가 사라지지 않게 tight 로 (꼭지·동그라미를 상자 안에)
  const cho = (box) => cons(c, box, c === 'h');
  const out = [];
  if (!f) {
    switch (v) {
      /* 세로 모음 — 자음 왼쪽, 모음 오른쪽 끝 */
      case 'a': case 'ya': case 'eo': case 'yeo': case 'i': {
        const box = c === 'ng' ? [0.06, 0.28, 0.50, 0.72] : c === 'h' ? [0.02, 0.02, 0.52, 0.98]
          : dense ? [0.04, 0.06, 0.52, 0.94] : [0.04, 0.18, 0.52, 0.82];
        out.push(...cho(box));
        out.push(v === 'i' ? V('i', [0.78, 0.05, 0.78, 0.95])
          : v === 'a' || v === 'ya' ? V(v, [0.76, 0.05, 0.96, 0.95]) : V(v, [0.74, 0.05, 0.94, 0.95]));
        break;
      }
      case 'ai': case 'yai': case 'eoi': case 'yeoi': {
        const e = v.startsWith('eo') || v.startsWith('yeo'), r = e ? 0.40 : 0.44;
        out.push(...cho(c === 'ng' ? [0.04, 0.30, r, 0.70] : dense ? [0.02, 0.04, r, 0.96] : [0.02, 0.18, r, 0.82]));
        const base = v.slice(0, -1);
        out.push(e ? V(base, [0.62, 0.05, 0.76, 0.95]) : V(base, [0.66, 0.05, 0.90, 0.95]));
        out.push(V('i', e ? [0.94, 0.05, 0.94, 0.95] : [0.90, 0.05, 0.90, 0.95]));
        break;
      }
      /* 가로 모음 — 자음 위, 모음 아래 (두 층) */
      case 'o': case 'yo': case 'u': case 'yu': {
        const top = dense ? 0.66 : 0.62;
        out.push(...cho(dense ? [0.24, 0.00, 0.76, top - 0.22] : [0.22, 0.02, 0.78, 0.40]));
        out.push(V(v, v === 'o' || v === 'yo' ? [0.06, top, 0.94, top + 0.28] : [0.06, top, 0.94, 0.96]));
        break;
      }
      case 'eu':
        out.push(...cho(dense ? [0.24, 0.00, 0.76, 0.56] : [0.22, 0.04, 0.78, 0.52]));
        out.push(V('eu', [0.04, 0.80, 0.96, 0.80]));
        break;
      /* 섞인 모음 — 자음 왼쪽 위, 가로 모음 아래, 세로 모음 오른쪽 */
      case 'oi': case 'ui':
        out.push(...cho(dense ? [0.06, 0.00, 0.58, 0.42] : [0.06, 0.02, 0.58, 0.40]));
        out.push(V(v[0], v === 'oi' ? [0.02, 0.64, 0.64, 0.84] : [0.02, 0.64, 0.64, 0.96]));
        out.push(V('i', [0.88, 0.04, 0.88, 0.96]));
        break;
      case 'eui':
        out.push(...cho(dense ? [0.14, 0.00, 0.60, 0.70] : [0.14, 0.06, 0.60, 0.66]));
        out.push(V('eu', [0.02, 0.92, 0.70, 0.92]));
        out.push(V('i', [0.90, 0.02, 0.90, 0.98]));
        break;
      case 'oa': case 'ueo':
        out.push(...cho(dense ? [0.06, 0.00, 0.50, 0.42] : [0.06, 0.02, 0.50, 0.40]));
        out.push(v === 'oa' ? V('o', [0.02, 0.64, 0.52, 0.84]) : V('u', [0.02, 0.64, 0.52, 0.96]));
        out.push(v === 'oa' ? V('a', [0.74, 0.05, 0.94, 0.95]) : V('eo', [0.74, 0.05, 0.94, 0.95]));
        break;
      case 'oai': case 'ueoi':
        out.push(...cho(dense ? [0.04, 0.00, 0.42, 0.42] : [0.04, 0.02, 0.42, 0.40]));
        out.push(v === 'oai' ? V('o', [0.02, 0.64, 0.44, 0.84]) : V('u', [0.02, 0.64, 0.44, 0.96]));
        if (v === 'oai') out.push(V('a', [0.66, 0.05, 0.90, 0.95]), V('i', [0.90, 0.05, 0.90, 0.95]));
        else out.push(V('eo', [0.64, 0.05, 0.76, 0.95]), V('i', [0.94, 0.05, 0.94, 0.95]));
        break;
    }
    return out;
  }
  /* 받침 있음 — 세 층. 초성 ㅎ(hh)은 꼭지·가로획·동그라미 세 줄이라 위층을 높이고
     아래(모음·받침)를 내린다 — 안 그러면 동그라미가 점만 하게 눌린다 */
  const hh = c === 'h';
  switch (v) {
    case 'a': case 'ya': case 'eo': case 'yeo': case 'i': {
      const b = hh ? 0.04 : 0;                     // 모음·받침을 내리는 만큼
      out.push(...cho(hh ? [0.04, 0.00, 0.50, 0.56] : dense ? [0.04, 0.00, 0.50, 0.50] : [0.04, 0.03, 0.50, 0.47]));
      out.push(v === 'i' ? V('i', [0.90, 0.02, 0.90, 0.56 + b])
        : v === 'a' || v === 'ya' ? V(v, [0.72, 0.02, 0.92, 0.54 + b]) : V(v, [0.74, 0.02, 0.94, 0.56 + b]));
      out.push(...fin(f, 0.74 + b));
      break;
    }
    case 'ai': case 'yai': case 'eoi': case 'yeoi': {
      const e = v.startsWith('eo') || v.startsWith('yeo'), r = e ? 0.40 : 0.42, b = hh ? 0.04 : 0;
      out.push(...cho(hh ? [0.02, 0.00, r, 0.56] : dense ? [0.02, 0.00, r, 0.50] : [0.02, 0.03, r, 0.47]));
      const base = v.slice(0, -1);
      out.push(e ? V(base, [0.60, 0.02, 0.74, 0.56 + b]) : V(base, [0.62, 0.02, 0.86, 0.56 + b]));
      out.push(V('i', e ? [0.92, 0.02, 0.92, 0.56 + b] : [0.86, 0.02, 0.86, 0.56 + b]));
      out.push(...fin(f, 0.74 + b));
      break;
    }
    case 'o': case 'yo': case 'u': case 'yu': {
      const o = v === 'o' || v === 'yo';
      out.push(...cho(hh ? [0.26, 0.00, 0.74, 0.38] : dense ? [0.24, 0.00, 0.76, 0.30] : [0.24, 0.00, 0.76, o ? 0.24 : 0.27]));
      const y0 = hh ? 0.56 : o ? (dense ? 0.48 : 0.42) : (dense ? 0.48 : 0.45);
      out.push(V(v, o ? [0.10, y0, 0.90, y0 + (hh ? 0.11 : 0.14)] : [0.10, y0, 0.90, y0 + (hh ? 0.11 : 0.13)]));
      out.push(...fin(f, hh ? 0.84 : dense ? 0.80 : 0.76, [0.24, 0.76]));
      break;
    }
    case 'eu':
      out.push(...cho(hh ? [0.30, 0.00, 0.70, 0.44] : dense ? [0.30, 0.00, 0.70, 0.34] : [0.30, 0.00, 0.70, 0.30]));
      out.push(V('eu', [0.04, hh ? 0.62 : dense ? 0.52 : 0.48, 0.96, hh ? 0.62 : dense ? 0.52 : 0.48]));
      out.push(...fin(f, hh ? 0.80 : dense ? 0.70 : 0.66));
      break;
    case 'oi': case 'ui': {
      const y0 = hh ? 0.54 : dense ? 0.42 : 0.38, b = hh ? 0.06 : 0;
      out.push(...cho(hh ? [0.12, 0.00, 0.58, 0.36] : dense ? [0.12, 0.00, 0.58, 0.24] : [0.12, 0.00, 0.58, 0.20]));
      out.push(V(v[0], v === 'oi' ? [0.02, y0, 0.62, 0.56 + b] : [0.02, y0, 0.62, 0.62 + b]));
      out.push(V('i', [0.86, 0.00, 0.86, 0.62 + b]));
      out.push(...fin(f, hh ? 0.86 : 0.80));
      break;
    }
    case 'eui':
      out.push(...cho(hh ? [0.14, 0.00, 0.60, 0.42] : dense ? [0.14, 0.00, 0.60, 0.34] : [0.14, 0.00, 0.60, 0.30]));
      out.push(V('eu', [0.02, hh ? 0.60 : 0.52, 0.70, hh ? 0.60 : 0.52]));
      out.push(V('i', [0.88, 0.00, 0.88, hh ? 0.64 : 0.58]));
      out.push(...fin(f, hh ? 0.82 : 0.78));
      break;
    case 'oa': case 'ueo': {
      const b = hh ? 0.06 : 0;
      out.push(...cho(hh ? [0.12, 0.00, 0.46, 0.36] : dense ? [0.12, 0.00, 0.46, 0.24] : [0.14, 0.00, 0.44, 0.22]));
      out.push(v === 'oa' ? V('o', [0.02, hh ? 0.54 : dense ? 0.42 : 0.40, 0.54, 0.58 + b])
                          : V('u', [0.02, hh ? 0.54 : 0.44, 0.58, 0.58 + b]));
      out.push(v === 'oa' ? V('a', [0.74, 0.00, 0.94, 0.62 + b]) : V('eo', [0.74, 0.00, 0.94, 0.58 + b]));
      out.push(...fin(f, hh ? 0.86 : 0.80));
      break;
    }
    case 'oai': case 'ueoi': {
      const b = hh ? 0.06 : 0;
      out.push(...cho(hh ? [0.10, 0.00, 0.42, 0.36] : dense ? [0.10, 0.00, 0.42, 0.24] : [0.10, 0.00, 0.42, 0.22]));
      out.push(v === 'oai' ? V('o', [0.02, hh ? 0.54 : dense ? 0.42 : 0.40, 0.46, 0.58 + b])
                           : V('u', [0.02, hh ? 0.54 : 0.44, 0.50, 0.58 + b]));
      if (v === 'oai') out.push(V('a', [0.62, 0.00, 0.86, 0.62 + b]), V('i', [0.86, 0.00, 0.86, 0.62 + b]));
      else out.push(V('eo', [0.62, 0.00, 0.76, 0.58 + b]), V('i', [0.92, 0.00, 0.92, 0.62 + b]));
      out.push(...fin(f, hh ? 0.86 : 0.80));
      break;
    }
  }
  return out;
}

const sylCache = new Map();
/** 음절의 자모 상자 — 손질한 SYL 이 먼저, 없으면 틀로 짠다 */
function sylDef(ch) {
  if (SYL[ch]) return SYL[ch];
  if (!sylCache.has(ch)) {
    if (!splitSyl(ch)) throw new Error('한글 음절이 아님: ' + ch);
    sylCache.set(ch, compose(ch));
  }
  return sylCache.get(ch);
}
/** 이름으로 쓸 수 있나 — 완성형 한글 1~5글자 */
export const nameOk = (name) => /^[가-힣]{1,5}$/.test(name);

/* 규칙 3 — 받침 있는 글자는 길을 가늘게 (R × 0.8), 그 초성이 줄 많은 자음
   (ㄹ·ㅌ·ㅊ·ㅎ·ㅍ)이면 더 가늘게 (R × 0.75). 판정 여유 tol 도 같은 비율로 준다 */
const hasFinal = (ch) => (ch.charCodeAt(0) - 0xAC00) % 28 !== 0;
export function rScale(ch) {
  if (!hasFinal(ch)) return 1;
  return DENSE.has(sylDef(ch)[0][0]) ? 0.75 : 0.8;
}

/* 예전 가족 목록 — 이름 쓰기가 "미리 넣어 둔 가족" 이던 시절의 것.
   지금은 이름을 부모가 설정(⚙)에서 넣고 계정(구글 드라이브 동기화)에 붙어 다닌다
   (haichu.names). 이 기기에서 이름 쓰기를 쓴 적이 있는데 아직 목록을 저장한 적이
   없으면, 이 목록을 **보여 주기만** 한다(저장은 안 한다 — 막 로그인한 새 기기가
   동기화보다 먼저 이걸 써 버리면 계정의 목록을 덮는다). 손대는 순간 저장된다.
   색은 칩 얼굴 둘레의 링(3px)과 진행 기둥의 큰 얼굴 링이다. */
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
  const parts = sylDef(ch);
  const Ru = NAME_ROAD * rScale(ch) * UNIT.s / SYL_BLOCK;      // 블록(UNIT) 좌표의 R
  const placed = parts.map(([jamo, box, pair, tight]) =>
    ({ jamo, kind: jamoKind(jamo), pair, strokes: place(jamo, box, UNIT, Ru, tight) }));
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

/* ── 이름 목록 (계정에 붙는다) ─────────────────────────
   localStorage['haichu.names'] = [{ name, photo?, nas?, ring? }]
     photo — 설정에서 고른 사진(정사각 JPEG data URL, 160px). haichu.* 열쇠라
             드라이브 동기화(core/sync.js)가 별·설정과 함께 계정으로 맞춘다.
     nas   — 예전 가족: 사진을 집 NAS 에서 이름으로 찾는다(trace/index.js 의 faceSrc).
     ring  — 얼굴 둘레 색. 없으면 순서대로 RINGS. */
export const LIST_KEY = 'haichu.names';
const RINGS = ['#7fd18a', '#ffc94d', '#ff8a6b', '#7ab8f2', '#c9a0e8', '#ff9fb3'];
const LEGACY = FAMILIES.flatMap(([, ring, list]) => list.map(name => ({ name, nas: true, ring })));

/** 저장된 목록. 저장한 적이 없으면 — 이름 쓰기를 써 본 기기는 예전 가족, 아니면 빈 목록 */
export function loadPeople() {
  try {
    const v = JSON.parse(localStorage.getItem(LIST_KEY));
    if (Array.isArray(v)) return v.filter(p => p && nameOk(p.name));
  } catch { /* 깨진 값이면 처음처럼 */ }
  // 예전 가족 이름으로 별을 땄거나 쓰던 기기만 (견본 '하이쮸' 를 쓴 건 치지 않는다)
  let ids = [];
  try { ids = JSON.parse(localStorage.getItem('namesDone') || '[]'); } catch { /* 없음 */ }
  ids.push(localStorage.getItem('namesDone:at'));
  const used = LEGACY.some(p => ids.includes('nm-' + p.name));
  return used ? LEGACY.map(p => ({ ...p })) : [];
}
export function savePeople(list) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); return true; }
  catch { return false; }                    // 용량 초과(사진이 너무 많음) · 사생활 모드
}

/** 사람 하나 → 이름 쓰기 단계(칩 하나). id 는 이름 그대로라 예전 별이 이어진다.
    얼굴 색은 이름에서 정한다 — 순서로 정하면 앞사람을 지울 때 뒷사람 색이 바뀐다
    (예전 가족은 예전 순서 그대로) */
export function nameEntry(p) {
  const name = p.name, old = LEGACY.findIndex(x => x.name === name);
  const k = old >= 0 ? old : [...name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const syllables = [...name].map(ch => ({ ch, strokes: sylStrokes(ch), kinds: sylKinds(ch),
                                          rs: rScale(ch), tol: NAME_TOL * rScale(ch) }));
  return { id: 'nm-' + name, name, say: name, ring: p.ring ?? RINGS[k % RINGS.length],
           face: FACES[k % FACES.length], photo: p.photo ?? null, nas: !!p.nas,
           short: name.length > 2 ? name.slice(-2) : name, syllables };
}
/** 목록이 비었을 때 보여 줄 견본 — 저장하지 않는다 */
export const SAMPLE = { name: '하이쮸', ring: '#ff8a3d' };

/** 지금 이름 쓰기에 나올 단계들 (목록이 비면 견본 하나) */
export function peopleEntries() {
  const list = loadPeople();
  return (list.length ? list : [SAMPLE]).map(p => nameEntry(p));
}

/** 예전 가족 이름들 — 음성 생성기·자가 점검용 */
export const NAMES = LEGACY.map(p => nameEntry(p));
