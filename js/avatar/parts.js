/* ============================================================
   avatar/parts.js — 아바타 부품과 그리기 ("말랑 젤리" 그림체, 9a)
   ------------------------------------------------------------
   얼굴 · 머리 · 눈 · 입 · 옷을 골라 끼우고, 소품 트렁크의 장식(왕관·안경…)을
   얼굴 아무 데나 붙인다. 전부 **SVG 문자열**로 그린다 — 홈 머리말(작게)과
   꾸미기 무대(크게)·부위 칸(부분 확대)이 같은 함수를 쓰고, 벡터라
   얼마나 키워도 또렷하다.

   그림체 규칙 (기준 원본: design_handoff_home_redesign/아바타 9a 가이드.md):
   · **외곽선을 쓰지 않는다.** 형태는 면과 그라데이션으로만 나눈다.
   · 눈은 크게(얼굴 폭의 ~21%), 반짝이는 늘 두 개 — 큰 것 위, 작은 것 아래.
   · 색은 고른 팔레트 색에서 밝은 쪽·어두운 쪽을 tone() 으로 만든다.

   ★ DOM 을 건드리지 않는 순수 함수다 — 노드에서 그대로 불러 점검할 수 있다.
   ★ 그라데이션·자르기는 id 로 가리키므로 **그릴 때마다 새 id** 를 붙인다
     (av3k9a1s, av3k9a1h…). 같은 id 가 둘 생기고 앞엣것이 숨은 화면에 있으면
     그림이 비는 함정이 있다 (CLAUDE.md "HTML 에 <svg> 로 인라인하지 말 것").

   좌표계 200×200. 기준 얼굴은 가운데 (100,114) · 반지름 62×58 이고,
   머리카락은 이 기준 얼굴에 맞춰 그린 뒤 얼굴 모양에 맞춰 늘린다.
   ============================================================ */

export const SKIN  = ['#ffe3cc', '#fdd2b4', '#f2bf98', '#dea377', '#c08155', '#8b5a3c'];
export const HAIRC = ['#2e2420', '#5b3a29', '#9a6136', '#e7b65a', '#e2733d', '#f59cc4', '#76a5ea', '#bdb7ad'];
export const SHIRTC = ['#ff7a7a', '#ffb347', '#ffe066', '#7fd48b', '#6cb6ff', '#b39dff', '#f5f0e6', '#4f5d75'];
const BG = '#fff1c9';

const INK = '#3b2a22';
const LIP = '#d4506a';
const TONGUE = '#ff8fa3';

/** 색을 밝게(+)·어둡게(-) — RGB 를 흰색/검정 쪽으로. amt 는 -1~1 */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** 색을 밝게(+)·어둡게(-) — **명도만** 옮긴다(HSL). 그라데이션용.
    shade() 로 밝히면 흰색이 섞여 갈색 머리가 잿빛이 된다. */
export function tone(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  l = amt > 0 ? l + (1 - l) * amt : l * (1 + amt);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const ch = (t) => {
    t = (t + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return Math.round(v * 255);
  };
  return s ? `rgb(${ch(h + 1 / 3)},${ch(h)},${ch(h - 1 / 3)})` : `rgb(${Math.round(l * 255)},${Math.round(l * 255)},${Math.round(l * 255)})`;
}

/* ── 작은 도우미 ─────────────────────────────────────────── */
const n2 = (v) => Math.round(v * 10) / 10;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const stroke = (d, color, sw = 3.5) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circ = (x, y, r, fill, extra = '') =>
  `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="${fill}"${extra}/>`;
const ell = (x, y, rx, ry, fill, extra = '') =>
  `<ellipse cx="${n2(x)}" cy="${n2(y)}" rx="${n2(rx)}" ry="${n2(ry)}" fill="${fill}"${extra}/>`;
/** 별 (가운데 x,y · 바깥 R · 안 r) */
const starD = (x, y, R, r, n = 5) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + n2(x + q * Math.cos(a)) + ' ' + n2(y + q * Math.sin(a)) + ' ';
  }
  return d + 'Z';
};

/* ── 얼굴 모양 — 기준 얼굴 (100,114) 62×58 에서 조금씩 ───── */
const CX = 100, CY = 114, RX0 = 62, RY0 = 58;
const FACE = {
  round:  { rx: 62, ry: 58 },
  oval:   { rx: 56, ry: 63 },
  square: { rx: 60, ry: 58 },
  egg:    { rx: 66, ry: 58 }
};
function faceShape(k, f, fill) {
  if (k === 'square')
    return `<rect x="${CX - f.rx}" y="${CY - f.ry}" width="${f.rx * 2}" height="${f.ry * 2}" rx="40" fill="${fill}"/>`;
  if (k === 'egg') {                                     // 볼이 통통한, 아래로 넓은 얼굴
    const t = CY - f.ry, b = CY + f.ry, L = CX - f.rx, R = CX + f.rx;
    return path(`M100 ${t} C136 ${t} ${R - 6} ${CY - 30} ${R} ${CY + 6} C${R + 2} ${b - 16} 140 ${b} 100 ${b} ` +
                `C60 ${b} ${L - 2} ${b - 16} ${L} ${CY + 6} C${L + 6} ${CY - 30} 64 ${t} 100 ${t} Z`, fill);
  }
  return ell(CX, CY, f.rx, f.ry, fill);
}

/* ── 머리카락 — 뒤(얼굴 뒤에 깔림) / 앞(앞머리) ─────────────
   기준 얼굴 좌표로 그리고, 얼굴 모양에 맞춰 통째로 늘린다(hairWrap).
   채움은 전부 머리 그라데이션(H) 한 가지 — 동그라미마다 따로 칠해져
   곱슬·똥머리가 저절로 말랑하게 보인다. */
const BANGS_PART =                     // 가운데 가르마에서 좌우로 물결 두 갈래 (시안 그대로)
  'M30 116C26 62 60 34 100 34C140 34 174 62 170 116C164 96 154 84 144 78C140 92 128 98 112 96' +
  'C118 88 120 80 118 74C106 90 84 98 62 96C52 102 40 108 30 116Z';
const BANGS_SIDE =                     // 한쪽으로 쓸어 넘긴 앞머리
  'M30 116C26 62 60 34 100 34C140 34 174 62 170 116C166 100 160 88 152 80' +
  'C132 96 92 100 56 90C46 98 36 106 30 116Z';
const BANGS_FLAT =                     // 일자 앞머리 (단발)
  'M30 116C26 62 60 34 100 34C140 34 174 62 170 116C170 104 166 94 160 88L40 88C34 94 30 104 30 116Z';
const CAP =                            // 앞머리 없이 머리만 덮는 모자 (곱슬 밑판)
  'M30 116C26 62 60 34 100 34C140 34 174 62 170 116C166 100 156 90 146 86L54 86C44 90 34 100 30 116Z';
const SHINE = 'M64 50Q100 36 136 50';

function hairParts(style, H, tie) {
  const P = (d) => path(d, H);
  const tieDot = (x, y) => circ(x, y, 7.5, tie) + circ(x - 2.2, y - 2.4, 2.2, '#fff', ' opacity=".7"');
  const backShort = ell(100, 104, 73, 66, H);
  let back = '', front = '', shine = SHINE;
  switch (style) {
    case 'tuft':                                          // 아기 머리 — 꼭대기에 두 올
      front = P('M95 58C86 44 94 30 109 32C102 38 100 46 104 57Z') +
              P('M101 57C105 46 115 42 124 47C115 48 109 52 107 58Z');
      shine = '';
      break;
    case 'short':                                         // 시안의 기본 머리
      back = ell(100, 106, 76, 72, H);
      front = P(BANGS_PART);
      break;
    case 'side':
      back = backShort;
      front = P(BANGS_SIDE);
      break;
    case 'spiky':
      back = backShort;
      front = `<path d="M30 114L28 60L48 66L50 34L72 50L86 22L100 42L114 22L128 50L150 34L152 66L172 60L170 114` +
              `C164 98 156 88 146 82C132 94 114 94 100 88C86 94 68 94 54 82C44 88 36 98 30 114Z" fill="${H}"` +
              ` stroke="${H}" stroke-width="7" stroke-linejoin="round"/>`;     // 같은 색 테두리 = 뾰족한 끝만 둥글게
      shine = 'M68 62Q100 50 132 62';
      break;
    case 'bob':
      back = `<rect x="22" y="32" width="156" height="150" rx="46" fill="${H}"/>`;
      front = P(BANGS_FLAT);
      break;
    case 'long':
      back = P('M24 112C18 54 58 28 100 28C142 28 182 54 176 112L188 206L12 206Z');
      front = P(BANGS_PART);
      break;
    case 'pigtails':
      back = ell(16, 146, 17, 34, H, ' transform="rotate(16 16 146)"') +
             ell(184, 146, 17, 34, H, ' transform="rotate(-16 184 146)"') + backShort;
      front = P(BANGS_PART) + tieDot(30, 118) + tieDot(170, 118);
      break;
    case 'buns':
      back = circ(54, 44, 25, H) + circ(146, 44, 25, H) + backShort;
      front = P(BANGS_PART);
      break;
    case 'ponytail':
      back = P('M148 50C198 44 204 112 182 154C180 122 172 98 150 80Z') + backShort;
      front = P(BANGS_SIDE) + tieDot(154, 58);
      break;
    case 'curly': {
      for (let a = 150; a <= 390; a += 20) {
        const r = (a * Math.PI) / 180;
        back += circ(100 + 80 * Math.cos(r), 108 + 70 * Math.sin(r), 21, H);
      }
      front = P(CAP);
      for (const x of [56, 78, 100, 122, 144]) front += circ(x, 84, 13.5, H);
      shine = 'M66 48Q100 36 134 48';
      break;
    }
  }
  if (shine) front += stroke(shine, '#fff', 6).replace('/>', ' stroke-opacity=".35"/>');
  return { back, front };
}

/* ── 눈 · 입 — 반짝이 규칙(큰 것 위 · 작은 것 아래)을 지킨다 ── */
function eyes(style, E) {
  const ey = 120;
  const iris = (x, y, rx, ry) => ell(x, y, rx, ry, E);
  const glint = (x, y, k = 1) => circ(x + 4 * k, y - 6 * k, 5 * k, '#fff') + circ(x - 4 * k, y + 6 * k, 2.4 * k, '#fff');
  const shut = (x) => stroke(`M${x - 11} ${ey + 3}Q${x} ${ey - 10} ${x + 11} ${ey + 3}`, INK, 4.5);
  const one = (s) => {
    const x = 100 + s * 26, y = ey;
    const lash = stroke(`M${x + s * 11} ${y - 11}l${s * 6} -5`, INK, 3);
    const big = iris(x, y, 13, 16) + glint(x, y) + lash;
    switch (style) {
      case 'big':    return big;
      case 'dot':    return iris(x, y + 2, 8.5, 10) + circ(x + 2.6, y - 2, 3.2, '#fff') + circ(x - 2.6, y + 6, 1.5, '#fff');
      case 'shine':  return iris(x, y, 14, 17) + glint(x, y, 1.15) + circ(x + 7, y + 6, 1.7, '#fff', ' opacity=".85"') + lash;
      case 'lash':   return big + stroke(`M${x + s * 5} ${y - 15}l${s * 3} -6M${x - s * 1} ${y - 16}l${-s * 1} -6`, INK, 3);
      case 'smile':  return shut(x);
      case 'sleepy': return path(`M${x - 13} ${y - 1}A13 14 0 0 0 ${x + 13} ${y - 1}Z`, E) +
                            circ(x + 4, y + 4, 3.2, '#fff') + circ(x - 4, y + 8.5, 1.5, '#fff') +
                            stroke(`M${x - 14} ${y - 2}Q${x} ${y + 2} ${x + 14} ${y - 2}`, INK, 3.5);   // 처진 눈꺼풀
      case 'wink':   return s < 0 ? big : shut(x);
      case 'star':   return path(starD(x, y + 1, 16, 7.5), '#ffc93c') +
                            circ(x + 3, y - 3, 3.4, '#fff') + circ(x - 3, y + 5, 1.6, '#fff');
    }
    return '';
  };
  return one(-1) + one(1);
}

function mouth(style) {
  const my = 148;
  const smile = path(`M89 ${my}Q100 ${my + 14} 111 ${my}Q100 ${my + 5} 89 ${my}Z`, LIP);
  const open = path(`M84 ${my - 2}Q100 ${my + 1} 116 ${my - 2}Q114 ${my + 18} 100 ${my + 19}Q86 ${my + 18} 84 ${my - 2}Z`, LIP);
  switch (style) {
    case 'smile':  return smile + ell(100, my + 6.5, 5, 2.2, TONGUE);
    case 'grin':   return open + path(`M91 ${my + 13}Q100 ${my + 7} 109 ${my + 13}Q100 ${my + 19} 91 ${my + 13}Z`, TONGUE);
    case 'teeth':  return open + path(`M86 ${my - 1.5}Q100 ${my + 1} 114 ${my - 1.5}L113 ${my + 4}Q100 ${my + 6} 87 ${my + 4}Z`, '#fff');
    case 'o':      return ell(100, my + 5, 7.5, 9.5, LIP) + ell(100, my + 9.5, 4.5, 3, TONGUE);
    case 'cat':    return stroke(`M87 ${my - 1}Q93.5 ${my + 8} 100 ${my}Q106.5 ${my + 8} 113 ${my - 1}`, LIP, 3.8);
    case 'tongue': return path(`M94 ${my + 4}L94 ${my + 9}Q100 ${my + 19} 106 ${my + 9}L106 ${my + 4}Z`, TONGUE) + smile;
    case 'flat':   return `<rect x="90" y="${my + 2}" width="20" height="5.5" rx="2.75" fill="${LIP}"/>`;
  }
  return '';
}

/* ── 옷 ─────────────────────────────────────────────────── */
const BODY = 'M22 210C26 172 60 160 100 160S174 172 178 210Z';
function shirt(style, c, S, clip) {
  const body = path(BODY, S);
  const neck = path('M80 161Q100 180 120 161Q100 170 80 161Z', tone(c, -0.28));
  switch (style) {
    case 'tee':
      return body + neck;
    case 'collar':                                        // 흰 둥근 카라 (시안 기본)
      return body + path('M76 162Q88 180 100 168Q112 180 124 162Z', '#fff');
    case 'stripe':
      return body + `<g clip-path="url(#${clip})" fill="${tone(c, 0.5)}">` +
             `<rect x="0" y="180" width="200" height="9"/><rect x="0" y="197" width="200" height="9"/></g>` + neck;
    case 'overall':
      return body + path('M68 180L132 180L136 210L64 210Z', '#4a78c2') +
             stroke('M74 184L66 163M126 184L134 163', '#4a78c2', 7) +
             circ(76, 189, 3.4, '#ffd23f') + circ(124, 189, 3.4, '#ffd23f');
  }
  return body;
}

/* ── 장식 10종 — 소품 트렁크에서 꺼내 얼굴 아무 데나 붙인다 ──
   viewBox 0 0 100 100 (시안 ACC 그대로). size 는 400 무대 기준 기본 크기,
   x·y 는 트렁크를 콕 짚기만 했을 때 붙는 자리(장식 **중심**).
   ★ 안경 둘과 헤드폰은 시안 크기(170·250)보다 키웠다 — 시안 크기로는
     젤리 얼굴의 큰 눈·귀 사이 폭에 안 맞아 알이 눈과 어긋났다. */
export const DECO = {
  crown:    { name: '왕관', size: 130, x: 200, y: 56,
    svg: '<path d="M14 72L8 30l22 18 20-30 20 30 22-18-6 42z" fill="#ffd166" stroke="#e0a93e" stroke-width="4" stroke-linejoin="round"/><rect x="14" y="70" width="72" height="14" rx="4" fill="#f2b23c"/><circle cx="30" cy="61" r="5" fill="#ff5a7a"/><circle cx="50" cy="57" r="6" fill="#4a90ff"/><circle cx="70" cy="61" r="5" fill="#7fd18a"/>' },
  bow:      { name: '리본', size: 110, x: 296, y: 96,
    svg: '<path d="M50 50L14 28c-6-4-12 0-12 8v28c0 8 6 12 12 8z" fill="#ff8fc4"/><path d="M50 50l36-22c6-4 12 0 12 8v28c0 8-6 12-12 8z" fill="#ff8fc4"/><path d="M50 50L20 36v28z" fill="#ffb3d6"/><circle cx="50" cy="50" r="12" fill="#ff5f9e"/>' },
  glasses:  { name: '안경', size: 236, x: 200, y: 240,
    svg: '<g fill="#bfe4ff" fill-opacity=".45" stroke="#3a2f22" stroke-width="5"><circle cx="28" cy="50" r="17"/><circle cx="72" cy="50" r="17"/></g><path d="M45 48q5-5 10 0" stroke="#3a2f22" stroke-width="5" fill="none" stroke-linecap="round"/>' },
  hearts:   { name: '하트 안경', size: 236, x: 200, y: 236,
    svg: '<g fill="#ff5a7a"><path d="M28 70S8 56 8 42a10 10 0 0 1 20-2 10 10 0 0 1 20 2c0 14-20 28-20 28z"/><path d="M72 70S52 56 52 42a10 10 0 0 1 20-2 10 10 0 0 1 20 2c0 14-20 28-20 28z"/></g><path d="M44 44h12" stroke="#3a2f22" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="42" r="4" fill="#fff" opacity=".7"/><circle cx="64" cy="42" r="4" fill="#fff" opacity=".7"/>' },
  hat:      { name: '밀짚모자', size: 240, x: 200, y: 64,
    svg: '<ellipse cx="50" cy="64" rx="46" ry="13" fill="#f2c87a"/><path d="M27 62c0-22 9-34 23-34s23 12 23 34z" fill="#f7d58f"/><path d="M27 54h46v9H27z" fill="#ff8a3d"/><circle cx="66" cy="56" r="6" fill="#ff5a7a"/>' },
  flower:   { name: '꽃', size: 80, x: 300, y: 92,
    svg: '<g fill="#ff8fc4"><circle cx="50" cy="24" r="15"/><circle cx="74" cy="42" r="15"/><circle cx="65" cy="70" r="15"/><circle cx="35" cy="70" r="15"/><circle cx="26" cy="42" r="15"/></g><circle cx="50" cy="50" r="13" fill="#ffd166"/>' },
  star:     { name: '별', size: 70, x: 318, y: 300,
    svg: '<path d="M50 6l12 25 27 3-20 19 6 27-25-14-25 14 6-27-20-19 27-3z" fill="#ffd166" stroke="#f0b429" stroke-width="4" stroke-linejoin="round"/>' },
  mustache: { name: '콧수염', size: 120, x: 200, y: 286,
    svg: '<path d="M50 44c-8-10-22-12-30-4-6 6-14 6-18 2 2 12 14 18 26 14 10-3 16-8 22-12 6 4 12 9 22 12 12 4 24-2 26-14-4 4-12 4-18-2-8-8-22-6-30 4z" fill="#5b3a29"/>' },
  bowtie:   { name: '나비넥타이', size: 110, x: 200, y: 366,
    svg: '<path d="M50 50L12 30v40z" fill="#4a90ff"/><path d="M50 50l38-20v40z" fill="#4a90ff"/><rect x="40" y="40" width="20" height="20" rx="6" fill="#2f6fd6"/><g fill="#fff" opacity=".8"><circle cx="24" cy="44" r="3"/><circle cx="24" cy="58" r="3"/><circle cx="76" cy="44" r="3"/><circle cx="76" cy="58" r="3"/></g>' },
  phones:   { name: '헤드폰', size: 330, x: 200, y: 178,
    svg: '<path d="M14 62V50a36 36 0 0 1 72 0v12" fill="none" stroke="#9b7bff" stroke-width="8" stroke-linecap="round"/><rect x="6" y="54" width="20" height="32" rx="9" fill="#7a5ae0"/><rect x="74" y="54" width="20" height="32" rx="9" fill="#7a5ae0"/><circle cx="16" cy="70" r="4" fill="#c9b3ff"/><circle cx="84" cy="70" r="4" fill="#c9b3ff"/>' }
};
export const DECO_ORDER = ['crown', 'bow', 'glasses', 'hearts', 'hat', 'flower', 'star', 'mustache', 'bowtie', 'phones'];
export const DECO_MAX = 24;                 // 이보다 많이 붙이면 오래된 것부터 떨어진다
export const STAGE = 400;                   // 장식 좌표의 기준 무대 크기

/** 장식 한 개를 그 자체 SVG 로 (트렁크·무대·끄는 그림) */
export const decoSvg = (id, size) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${n2(size)}" height="${n2(size)}" aria-hidden="true">${DECO[id].svg}</svg>`;

/* ── 고르는 것들 ─────────────────────────────────────────────
   부위 칸 다섯(얼굴·머리·눈·입·옷) — 여섯째 칸 "장식" 은 화면(index.js)이 맡는다.
   view = 부위 칸 썸네일(그 부위를 크게) · pick = 트렁크의 고를 것 칸 */
export const CATS = [
  { id: 'face', name: '얼굴', key: 'face', color: 'skin', colors: SKIN,
    view: '28 34 144 144', pick: '14 20 172 172',
    opts: [['round', '동글'], ['oval', '갸름'], ['square', '네모'], ['egg', '통통']] },
  { id: 'hair', name: '머리', key: 'hair', color: 'hairColor', colors: HAIRC,
    view: '30 10 140 140', pick: '0 -4 200 200',
    opts: [['tuft', '아기'], ['short', '짧은'], ['side', '옆머리'], ['spiky', '삐죽'], ['bob', '단발'],
           ['long', '긴머리'], ['pigtails', '양갈래'], ['buns', '똥머리'], ['ponytail', '포니'], ['curly', '곱슬']] },
  { id: 'eyes', name: '눈', key: 'eyes', view: '54 76 92 92', pick: '50 72 100 100',
    opts: [['big', '동그란'], ['dot', '콩'], ['shine', '반짝'], ['lash', '속눈썹'], ['smile', '웃는'],
           ['sleepy', '졸린'], ['wink', '윙크'], ['star', '별']] },
  { id: 'mouth', name: '입', key: 'mouth', view: '66 122 68 68', pick: '60 116 80 80',
    opts: [['smile', '웃음'], ['grin', '활짝'], ['teeth', '이 보이게'], ['o', '오'], ['cat', '고양이'],
           ['tongue', '메롱'], ['flat', '음']] },
  { id: 'shirt', name: '옷', key: 'shirt', color: 'shirtColor', colors: SHIRTC,
    view: '40 130 120 120', pick: '20 100 160 160',
    opts: [['tee', '티셔츠'], ['collar', '카라'], ['stripe', '줄무늬'], ['overall', '멜빵']] }
];

export const DEFAULT = {
  face: 'round', skin: 1, hair: 'short', hairColor: 1, eyes: 'big', mouth: 'smile',
  shirt: 'collar', shirtColor: 4, acc: []
};

/* 예전 판(8가지 부위 + 리본·안경 고르기)의 값 → 새 장식.
   리본·안경은 이제 트렁크에서 붙이는 장식이라, 예전에 골라 둔 건 붙인 채로 옮겨 준다. */
const OLD_ACC = { bow: 'bow', flower: 'flower', crown: 'crown', star: 'star' };
const OLD_GLASSES = { round: 'glasses', square: 'glasses', sun: 'glasses', star: 'glasses', heart: 'hearts' };

const clamp = (v) => Math.max(0, Math.min(STAGE, Math.round(v * 10) / 10));

/** 저장된 값이 깨졌거나 예전 판이어도 그릴 수 있게 다듬는다 */
export function normalize(s) {
  const out = { ...DEFAULT, acc: [] };
  if (!s || typeof s !== 'object') return out;
  for (const C of CATS) {
    if (C.opts.some(([k]) => k === s[C.key])) out[C.key] = s[C.key];
    if (C.color && Number.isInteger(s[C.color]) && s[C.color] >= 0 && s[C.color] < C.colors.length)
      out[C.color] = s[C.color];
  }
  if (Array.isArray(s.acc)) {
    out.acc = s.acc.filter(a => a && DECO[a.id] && Number.isFinite(a.x) && Number.isFinite(a.y))
                   .map(a => ({ id: a.id, x: clamp(a.x), y: clamp(a.y) }))
                   .slice(-DECO_MAX);
  } else {                                              // 예전 판
    for (const id of [OLD_ACC[s.acc], OLD_GLASSES[s.glasses]])
      if (id) out.acc.push({ id, x: DECO[id].x, y: DECO[id].y });
  }
  return out;
}

/** 아무거나 — 🎲 버튼. 얼굴만 바꾸고 붙인 장식은 그대로 둔다.
    rnd 는 0~1 (점검이 씨앗을 넣을 수 있게) */
export function randomAvatar(rnd = Math.random, acc = []) {
  const s = { acc };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  for (const C of CATS) {
    s[C.key] = pick(C.opts)[0];
    if (C.color) s[C.color] = Math.floor(rnd() * C.colors.length);
  }
  return normalize(s);
}

let uid = 0;
/* id 머리말 — 모듈이 두 번 읽혀도(점검이 ?t= 로 새로 부를 때) id 가 안 겹치게 */
const PFX = 'av' + Math.random().toString(36).slice(2, 6);
/**
 * 아바타 한 장을 SVG 문자열로.
 * @param s     상태 (normalize 를 거친 것)
 * @param size  px
 * @param view  viewBox — 부위 칸은 그 부분만 크게 (기본 전체)
 * @param deco  붙인 장식까지 그릴지 (무대는 장식을 따로 띄워 끌어야 해서 끈다)
 */
export function avatarSvg(s, size = 120, view = '0 0 200 200', deco = true) {
  s = normalize(s);
  const f = FACE[s.face];
  const skin = SKIN[s.skin], hc = HAIRC[s.hairColor], sc = SHIRTC[s.shirtColor];
  const id = PFX + (++uid);
  const sx = f.rx / RX0, sy = f.ry / RY0;
  const hairWrap = (inner) => inner &&
    `<g transform="matrix(${n2(sx * 1000) / 1000} 0 0 ${n2(sy * 1000) / 1000} ${n2(CX - CX * sx)} ${n2(CY - CY * sy)})">${inner}</g>`;
  const hair = hairParts(s.hair, `url(#${id}h)`, '#ff5c8a');
  const skinDark = tone(skin, -0.06);
  const browC = s.hairColor >= 3 ? tone(hc, -0.4) : tone(hc, 0.06);    // 밝은 머리면 눈썹은 진하게
  const brows = [-1, 1].map(k => {
    const x = 100 + k * 26;
    return stroke(`M${x - 8} 93Q${x} 88 ${x + 8} 93`, browC, 3.5);
  }).join('');
  const decos = deco ? s.acc.map(a => {
    const d = DECO[a.id], w = d.size / 2;                // 400 무대 → 200 좌표
    return `<svg x="${n2(a.x / 2 - w / 2)}" y="${n2(a.y / 2 - w / 2)}" width="${n2(w)}" height="${n2(w)}"` +
           ` viewBox="0 0 100 100" overflow="visible">${d.svg}</svg>`;
  }).join('') : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${size}" height="${size}" aria-hidden="true">` +
    `<defs>` +
    `<clipPath id="${id}"><circle cx="100" cy="100" r="100"/></clipPath>` +
    `<clipPath id="${id}b"><path d="${BODY}"/></clipPath>` +
    `<radialGradient id="${id}s" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="${tone(skin, 0.4)}"/>` +
      `<stop offset="1" stop-color="${skinDark}"/></radialGradient>` +
    `<linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tone(hc, 0.18)}"/>` +
      `<stop offset="1" stop-color="${tone(hc, -0.2)}"/></linearGradient>` +
    `<linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tone(sc, 0.18)}"/>` +
      `<stop offset="1" stop-color="${tone(sc, -0.2)}"/></linearGradient>` +
    `<radialGradient id="${id}e" cx="50%" cy="72%" r="70%"><stop offset="0" stop-color="#9a6448"/>` +
      `<stop offset=".6" stop-color="${INK}"/></radialGradient>` +
    `</defs>` +
    `<g clip-path="url(#${id})">` +
    `<rect x="-40" y="-40" width="280" height="280" fill="${BG}"/>` +
    hairWrap(hair.back) + shirt(s.shirt, sc, `url(#${id}c)`, id + 'b') +
    circ(CX - f.rx, 122, 12, skinDark) + circ(CX + f.rx, 122, 12, skinDark) +
    faceShape(s.face, f, `url(#${id}s)`) +
    ell(58, 140, 12, 7, '#ff8fa3', ' opacity=".6"') + ell(142, 140, 12, 7, '#ff8fa3', ' opacity=".6"') +
    eyes(s.eyes, `url(#${id}e)`) + brows +
    ell(100, 136, 3.2, 2.2, tone(skin, -0.2)) + mouth(s.mouth) +
    hairWrap(hair.front) +
    `</g>` + decos + `</svg>`;
}

/* ── 저장 (localStorage) ──────────────────────────────────── */
export const AVATAR_KEY = 'haichu.avatar';
export function loadAvatar() {
  try { return normalize(JSON.parse(localStorage.getItem(AVATAR_KEY) || 'null')); }
  catch { return normalize(null); }
}
export function hasAvatar() {
  try { return !!localStorage.getItem(AVATAR_KEY); } catch { return false; }
}
export function saveAvatar(s) {
  try { localStorage.setItem(AVATAR_KEY, JSON.stringify(normalize(s))); } catch { /* 저장소 막힘 */ }
}
