/* ============================================================
   avatar/parts.js — 아바타 부품과 그리기
   ------------------------------------------------------------
   얼굴 · 머리 · 눈 · 눈썹 · 코 · 입 · 볼 · 장식(리본…) · 안경 · 옷 · 배경을
   골라 끼우는 얼굴. 전부 **SVG 문자열**로 그린다 — 홈 머리말(작게)과
   꾸미기 화면(크게)·고르기 칸(부분 확대)이 같은 함수를 쓰고, 벡터라
   얼마나 키워도 또렷하다.

   ★ DOM 을 건드리지 않는 순수 함수다 — 노드에서 그대로 불러 점검할 수 있다.
   ★ 그라데이션·필터는 쓰지 않는다. id 로 가리키는 것은 동그라미 자르기
     (clipPath) 하나뿐이고, 그것도 그릴 때마다 새 id 를 준다 — 같은 id 가
     둘 생기고 앞엣것이 숨은 화면에 있으면 그림이 비는 함정이 있다
     (CLAUDE.md "HTML 에 <svg> 로 인라인하지 말 것" 과 같은 이유).

   좌표계 200×200, 머리 가운데 (100, cy).
   ============================================================ */

export const SKIN  = ['#ffe3cc', '#fdd2b4', '#f2bf98', '#dea377', '#c08155', '#8b5a3c'];
export const HAIRC = ['#2e2420', '#5b3a29', '#9a6136', '#e7b65a', '#e2733d', '#f59cc4', '#76a5ea', '#bdb7ad'];
export const ACCC  = ['#ff5c8a', '#ff8a3d', '#ffcf3a', '#4cc38a', '#4ea8ff', '#a77bff'];
export const SHIRTC = ['#ff7a7a', '#ffb347', '#ffe066', '#7fd48b', '#6cb6ff', '#b39dff', '#f5f0e6', '#4f5d75'];
export const BGC   = ['#ffe4ec', '#fff1c9', '#dff5d6', '#dcefff', '#ebe3ff', '#ffe1cf', '#d9f4f1', '#f2ede4'];

const INK = '#3b2a22';
const MOUTH = '#8a2f35';

/** 색을 밝게(+)·어둡게(-). amt 는 -1~1 */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/* ── 작은 도우미 ─────────────────────────────────────────── */
const n2 = (v) => Math.round(v * 10) / 10;
const path = (d, fill, stroke, sw = 3, extra = '') =>
  `<path d="${d}" fill="${fill}"` +
  (stroke ? ` stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round"` : '') +
  `${extra}/>`;
const line = (d, stroke, sw = 4) => path(d, 'none', stroke, sw);
const circ = (x, y, r, fill, stroke, sw = 3, extra = '') =>
  `<circle cx="${n2(x)}" cy="${n2(y)}" r="${n2(r)}" fill="${fill}"` +
  (stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '') + `${extra}/>`;
const ell = (x, y, rx, ry, fill, stroke, sw = 3, extra = '') =>
  `<ellipse cx="${n2(x)}" cy="${n2(y)}" rx="${n2(rx)}" ry="${n2(ry)}" fill="${fill}"` +
  (stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : '') + `${extra}/>`;
/** 별 (가운데 x,y · 바깥 R · 안 r) */
const starD = (x, y, R, r, n = 5) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + n2(x + q * Math.cos(a)) + ' ' + n2(y + q * Math.sin(a)) + ' ';
  }
  return d + 'Z';
};
/** 하트 (가운데 x,y · 크기 s) */
const heartD = (x, y, s) =>
  `M${n2(x)} ${n2(y + s * 0.8)} C${n2(x - s * 1.3)} ${n2(y - s * 0.1)} ${n2(x - s * 0.7)} ${n2(y - s)} ` +
  `${n2(x)} ${n2(y - s * 0.35)} C${n2(x + s * 0.7)} ${n2(y - s)} ${n2(x + s * 1.3)} ${n2(y - s * 0.1)} ` +
  `${n2(x)} ${n2(y + s * 0.8)} Z`;

/* ── 얼굴 모양 — 다른 부품이 전부 이 치수에 맞춰 앉는다 ───── */
const FACE = {
  round:  { rx: 62, ry: 64, cy: 112, pad: 4 },
  oval:   { rx: 54, ry: 70, cy: 112, pad: 4 },
  square: { rx: 60, ry: 64, cy: 112, pad: 9 },
  egg:    { rx: 66, ry: 64, cy: 114, pad: 6 }
};
function faceShape(k, f, skin) {
  const st = shade(skin, -0.22), cx = 100;
  if (k === 'square')
    return `<rect x="${cx - f.rx}" y="${f.cy - f.ry}" width="${f.rx * 2}" height="${f.ry * 2}" rx="42"` +
           ` fill="${skin}" stroke="${st}" stroke-width="3"/>`;
  if (k === 'egg') {                                     // 볼이 통통한 아래로 넓은 얼굴
    const t = f.cy - f.ry, b = f.cy + f.ry;
    return path(`M100 ${t} C${136} ${t} ${100 + f.rx} ${f.cy - 26} ${100 + f.rx} ${f.cy + 8} ` +
                `C${100 + f.rx} ${b - 14} ${140} ${b} 100 ${b} C${60} ${b} ${100 - f.rx} ${b - 14} ` +
                `${100 - f.rx} ${f.cy + 8} C${100 - f.rx} ${f.cy - 26} ${64} ${t} 100 ${t} Z`, skin, st, 3);
  }
  return ell(cx, f.cy, f.rx, f.ry, skin, st, 3);
}

/* ── 머리카락 — 뒤(얼굴 뒤에 깔림) / 앞(앞머리) ───────────── */
function hairParts(style, f, c, tie) {
  const cx = 100, cy = f.cy, rx = f.rx, ry = f.ry, top = cy - ry;
  const L = cx - rx - f.pad, R = cx + rx + f.pad;
  const st = shade(c, -0.25);
  // 머리를 덮는 반달 + 앞머리 끝선(edge: R,cy 에서 L 쪽으로 돌아오는 경로)
  const cap = (edge) => path(`M${n2(L)} ${cy} A${n2(rx + f.pad)} ${n2(ry + f.pad + 2)} 0 0 1 ${n2(R)} ${cy} ${edge} Z`, c, st, 2.5);
  const y = (k) => n2(top + ry * k), x = (k) => n2(cx + rx * k);
  const EDGE = {
    short: `Q${n2(R - 4)} ${y(0.6)} ${x(0.55)} ${y(0.42)} Q${x(0.25)} ${y(0.58)} ${cx} ${y(0.44)} ` +
           `Q${x(-0.25)} ${y(0.58)} ${x(-0.55)} ${y(0.42)} Q${n2(L + 4)} ${y(0.6)} ${n2(L)} ${n2(cy - 8)}`,
    straight: `Q${n2(R - 1)} ${y(0.5)} ${n2(R - 16)} ${y(0.5)} L${n2(L + 16)} ${y(0.5)} Q${n2(L + 1)} ${y(0.5)} ${n2(L)} ${cy}`,
    part: `Q${n2(R - 2)} ${y(0.5)} ${x(0.5)} ${y(0.24)} Q${n2(cx + 8)} ${y(0.08)} ${cx} ${y(0.14)} ` +
          `Q${n2(cx - 8)} ${y(0.08)} ${x(-0.5)} ${y(0.24)} Q${n2(L + 2)} ${y(0.5)} ${n2(L)} ${cy}`,
    side: `Q${n2(R)} ${y(0.72)} ${x(0.4)} ${y(0.5)} Q${x(-0.25)} ${y(0.3)} ${x(-0.7)} ${y(0.42)} ` +
          `Q${n2(L + 2)} ${y(0.48)} ${n2(L)} ${n2(cy - 6)}`
  };
  let back = '', front = '';
  const tieDot = (tx, ty) => circ(tx, ty, 7, tie, shade(tie, -0.25), 2);
  switch (style) {
    case 'tuft':                                          // 아기 머리 — 꼭대기에 한 올
      front = line(`M${cx - 4} ${top + 3} Q${cx - 12} ${top - 14} ${cx + 2} ${top - 18} ` +
                   `Q${cx + 14} ${top - 16} ${cx + 8} ${top - 6}`, c, 5);
      break;
    case 'short':
      front = cap(EDGE.short);
      break;
    case 'side':
      front = cap(EDGE.side);
      break;
    case 'spiky':
      front = path(`M${x(-0.85)} ${y(0.35)} L${x(-0.72)} ${n2(top - 14)} L${x(-0.42)} ${n2(top + 2)} ` +
                   `L${x(-0.2)} ${n2(top - 20)} L${cx} ${n2(top - 1)} L${x(0.2)} ${n2(top - 20)} ` +
                   `L${x(0.42)} ${n2(top + 2)} L${x(0.72)} ${n2(top - 14)} L${x(0.85)} ${y(0.35)} Z`, c, st, 2.5) +
              cap(EDGE.short);
      break;
    case 'bob':
      back = `<rect x="${n2(L - 8)}" y="${n2(top - 4)}" width="${n2(R - L + 16)}" height="${n2(ry * 1.75 + 4)}"` +
             ` rx="34" fill="${c}" stroke="${st}" stroke-width="2.5"/>`;
      front = cap(EDGE.straight);
      break;
    case 'long':
      back = path(`M${n2(L - 4)} ${n2(cy - 10)} Q${n2(L - 10)} ${n2(top - 6)} ${cx} ${n2(top - 8)} ` +
                  `Q${n2(R + 10)} ${n2(top - 6)} ${n2(R + 4)} ${n2(cy - 10)} L${n2(R + 14)} 206 L${n2(L - 14)} 206 Z`,
                  c, st, 2.5);
      front = cap(EDGE.part);
      break;
    case 'pigtails':
      back = ell(L - 10, cy + 22, 19, 33, c, st, 2.5, ` transform="rotate(16 ${n2(L - 10)} ${cy + 22})"`) +
             ell(R + 10, cy + 22, 19, 33, c, st, 2.5, ` transform="rotate(-16 ${n2(R + 10)} ${cy + 22})"`);
      front = cap(EDGE.short) + tieDot(L + 1, cy - 4) + tieDot(R - 1, cy - 4);
      break;
    case 'buns':
      back = circ(cx - rx * 0.62, top + 4, 24, c, st, 2.5) + circ(cx + rx * 0.62, top + 4, 24, c, st, 2.5);
      front = cap(EDGE.short);
      break;
    case 'ponytail':
      back = path(`M${x(0.4)} ${n2(top + 6)} Q${n2(R + 44)} ${n2(top + 4)} ${n2(R + 26)} ${n2(cy + 44)} ` +
                  `Q${n2(R + 12)} ${n2(cy + 8)} ${x(0.55)} ${n2(top + 30)} Z`, c, st, 2.5);
      front = cap(EDGE.side) + tieDot(x(0.62), top + 10);
      break;
    case 'curly': {
      for (let a = 150; a <= 390; a += 20) {
        const r = (a * Math.PI) / 180;
        back += circ(cx + (rx + 8) * Math.cos(r), cy - 4 + (ry + 6) * Math.sin(r), 21, c, st, 2.5);
      }
      front = cap(EDGE.short);
      for (const k of [-0.62, -0.31, 0, 0.31, 0.62])
        front += circ(cx + rx * k, top + ry * 0.33, 14, c, st, 2.5);
      break;
    }
  }
  return { back, front };
}

/* ── 눈 · 눈썹 · 코 · 입 · 볼 ─────────────────────────────── */
function eyes(style, ey) {
  const one = (s) => {
    const x = 100 + s * 24, y = ey;
    const big = ell(x, y, 12, 13, '#fff', INK, 2.5) + circ(x, y + 1.5, 8, INK) +
                circ(x + 3, y - 2.5, 3, '#fff') + circ(x - 3, y + 5, 1.5, '#fff');
    switch (style) {
      case 'dot':    return ell(x, y, 6, 7, INK) + circ(x + 2, y - 2.5, 2, '#fff');
      case 'big':    return big;
      case 'shine':  return ell(x, y, 10, 12, INK) + circ(x + 3.5, y - 4, 4.2, '#fff') + circ(x - 3, y + 4, 2.2, '#fff');
      case 'lash':   return big + line(`M${x + s * 8} ${y - 10} l${s * 6} -6 M${x + s * 3} ${y - 13} l${s * 3} -7 ` +
                                       `M${x - s * 3} ${y - 13} l0 -7`, INK, 3);
      case 'smile':  return line(`M${x - 10} ${y + 3} Q${x} ${y - 9} ${x + 10} ${y + 3}`, INK, 4);
      case 'sleepy': return line(`M${x - 10} ${y - 2} Q${x} ${y + 7} ${x + 10} ${y - 2}`, INK, 4);
      case 'wink':   return s < 0 ? big : line(`M${x - 10} ${y + 3} Q${x} ${y - 9} ${x + 10} ${y + 3}`, INK, 4);
      case 'star':   return path(starD(x, y, 12, 5.5), '#ffd23f', INK, 2.5);
    }
    return '';
  };
  return one(-1) + one(1);
}

function brows(style, ey, color) {
  const one = (s) => {
    const x = 100 + s * 24, y = ey - 20, i = x - s * 9, o = x + s * 9;    // i = 안쪽 끝, o = 바깥 끝
    switch (style) {
      case 'soft':     return line(`M${i} ${y + 2} Q${x} ${y - 4} ${o} ${y + 2}`, color, 4);
      case 'straight': return line(`M${i} ${y} L${o} ${y}`, color, 4.5);
      case 'thick':    return line(`M${i} ${y + 2} Q${x} ${y - 4} ${o} ${y + 2}`, color, 7.5);
      case 'worry':    return line(`M${i} ${y - 5} Q${x} ${y - 3} ${o} ${y + 2}`, color, 4);
      case 'brave':    return line(`M${i} ${y + 3} Q${x} ${y - 1} ${o} ${y - 5}`, color, 4.5);
    }
    return '';
  };
  return one(-1) + one(1);
}

function nose(style, ny, skin) {
  const d = shade(skin, -0.3);
  switch (style) {
    case 'dot':    return ell(100, ny, 4.5, 3.2, d);
    case 'round':  return circ(100, ny, 7.5, shade(skin, -0.1), shade(skin, -0.24), 2) + circ(97.5, ny - 2.5, 2, '#fff', null, 0, ' opacity=".7"');
    case 'button': return line(`M93 ${ny - 1} Q100 ${ny + 6} 107 ${ny - 1}`, d, 3.2);
    case 'line':   return line(`M101 ${ny - 12} Q96 ${ny + 1} 100 ${ny + 3} Q104 ${ny + 5} 107 ${ny + 1}`, d, 3);
    case 'clown':  return circ(100, ny, 9.5, '#ff4d4d', '#c92a2a', 2) + circ(96.5, ny - 3.5, 2.8, '#fff', null, 0, ' opacity=".8"');
  }
  return '';
}

function mouth(style, my) {
  switch (style) {
    case 'smile':  return line(`M86 ${my - 4} Q100 ${my + 9} 114 ${my - 4}`, INK, 4);
    case 'grin':   return path(`M84 ${my - 6} Q100 ${my - 3} 116 ${my - 6} Q115 ${my + 14} 100 ${my + 15} Q85 ${my + 14} 84 ${my - 6} Z`, MOUTH, INK, 2.5) +
                          path(`M90 ${my + 10} Q100 ${my + 2} 110 ${my + 10} Q100 ${my + 15} 90 ${my + 10} Z`, '#ff8a9a');
    case 'teeth':  return path(`M82 ${my - 6} Q100 ${my - 3} 118 ${my - 6} Q116 ${my + 13} 100 ${my + 14} Q84 ${my + 13} 82 ${my - 6} Z`, MOUTH, INK, 2.5) +
                          path(`M85 ${my - 5.5} Q100 ${my - 3} 115 ${my - 5.5} L114 ${my + 1} Q100 ${my + 3} 86 ${my + 1} Z`, '#fff');
    case 'o':      return ell(100, my + 2, 7, 9, MOUTH, INK, 2.5);
    case 'cat':    return line(`M86 ${my - 3} Q93 ${my + 6} 100 ${my - 2} Q107 ${my + 6} 114 ${my - 3}`, INK, 3.6);
    case 'tongue': return path(`M95 ${my + 2} L95 ${my + 7} Q100 ${my + 15} 105 ${my + 7} L105 ${my + 2} Z`, '#ff7d93', INK, 2.2) +
                          line(`M86 ${my - 4} Q100 ${my + 8} 114 ${my - 4}`, INK, 4);
    case 'flat':   return line(`M90 ${my + 1} L110 ${my + 1}`, INK, 4);
  }
  return '';
}

function cheeks(style, cyk) {
  const P = '#ff8fa3';
  const both = (fn) => fn(-1) + fn(1);
  switch (style) {
    case 'blush':   return both(s => ell(100 + s * 40, cyk, 11, 7, P, null, 0, ' opacity=".55"'));
    case 'round':   return both(s => circ(100 + s * 39, cyk + 1, 13, P, null, 0, ' opacity=".38"'));
    case 'freckle': return both(s => circ(100 + s * 36, cyk - 2, 2, '#b27148') + circ(100 + s * 43, cyk - 1, 2, '#b27148') +
                                     circ(100 + s * 39, cyk + 4, 2, '#b27148'));
    case 'heart':   return both(s => path(heartD(100 + s * 40, cyk + 1, 7), P, null, 0, ' opacity=".8"'));
  }
  return '';
}

/* ── 장식 — 뒤(고양이·토끼 귀) / 앞(리본·꽃·왕관…) ────────── */
function accParts(style, f, c) {
  const cx = 100, top = f.cy - f.ry, rx = f.rx, st = shade(c, -0.28);
  let back = '', front = '';
  const bow = (x, y, k = 1) =>
    path(`M${x} ${y} Q${x - 22 * k} ${y - 17 * k} ${x - 25 * k} ${y} Q${x - 22 * k} ${y + 17 * k} ${x} ${y} Z`, c, st, 2.5) +
    path(`M${x} ${y} Q${x + 22 * k} ${y - 17 * k} ${x + 25 * k} ${y} Q${x + 22 * k} ${y + 17 * k} ${x} ${y} Z`, c, st, 2.5) +
    circ(x, y, 6.5 * k, shade(c, 0.15), st, 2.5);
  switch (style) {
    case 'bow':    front = bow(n2(cx + rx * 0.55), n2(top + 12)); break;
    case 'flower': {
      const x = cx + rx * 0.55, y = top + 14;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + i * 2 * Math.PI / 5;
        front += circ(x + 10 * Math.cos(a), y + 10 * Math.sin(a), 8.5, c, st, 2);
      }
      front += circ(x, y, 6.5, '#ffd23f', '#e0a800', 2);
      break;
    }
    case 'crown':
      front = path(`M${cx - 30} ${top + 6} L${cx - 33} ${top - 22} L${cx - 16} ${top - 8} L${cx} ${top - 28} ` +
                   `L${cx + 16} ${top - 8} L${cx + 33} ${top - 22} L${cx + 30} ${top + 6} Z`, '#ffd23f', '#d99a00', 3) +
              circ(cx, top - 4, 4.5, c, st, 2) + circ(cx - 18, top, 3.5, '#fff', null, 0, ' opacity=".8"') +
              circ(cx + 18, top, 3.5, '#fff', null, 0, ' opacity=".8"');
      break;
    case 'band': {
      const yb = f.cy - f.ry * 0.25;
      front = line(`M${n2(cx - rx + 4)} ${n2(yb)} A${n2(rx - 4)} ${n2(f.ry * 0.75 + 4)} 0 0 1 ${n2(cx + rx - 4)} ${n2(yb)}`, c, 10) +
              bow(n2(cx - rx * 0.55), n2(top + 16), 0.6);
      break;
    }
    case 'cat': {
      const ear = (s) => {
        const x = cx + s * rx * 0.58, y = top + 8;
        return path(`M${n2(x - s * 20)} ${n2(y + 10)} L${n2(x + s * 2)} ${n2(y - 32)} L${n2(x + s * 22)} ${n2(y + 2)} Z`, c, st, 3) +
               path(`M${n2(x - s * 9)} ${n2(y + 4)} L${n2(x + s * 2)} ${n2(y - 18)} L${n2(x + s * 12)} ${n2(y + 1)} Z`, '#ffb3c4');
      };
      back = ear(-1) + ear(1);
      break;
    }
    case 'bunny': {
      const ear = (s) => {
        const x = cx + s * 22, y = top - 26;
        return ell(x, y, 13, 34, '#fff', '#d8cfc4', 3, ` transform="rotate(${s * 10} ${x} ${y})"`) +
               ell(x, y + 2, 6, 24, '#ffb3c4', null, 0, ` transform="rotate(${s * 10} ${x} ${y})"`);
      };
      back = ear(-1) + ear(1);
      break;
    }
    case 'star':  front = path(starD(cx - rx * 0.55, top + 16, 14, 6.5), '#ffd23f', '#d99a00', 2.5); break;
    case 'heart': front = path(heartD(cx - rx * 0.55, top + 16, 13), c, st, 2.5); break;
  }
  return { back, front };
}

/* ── 안경 ─────────────────────────────────────────────────── */
function glasses(style, ey, f) {
  if (style === 'none') return '';
  const lx = 76, rx = 124, L = 100 - f.rx - f.pad + 4, R = 100 + f.rx + f.pad - 4;
  const arms = line(`M${lx - 16} ${ey - 3} L${n2(L)} ${ey - 7} M${rx + 16} ${ey - 3} L${n2(R)} ${ey - 7}`, '#3b3330', 3.5);
  const bridge = (c) => line(`M${lx + 14} ${ey - 3} Q100 ${ey - 9} ${rx - 14} ${ey - 3}`, c, 3.5);
  switch (style) {
    case 'round':
      return arms + circ(lx, ey, 15, 'rgba(255,255,255,.28)', '#3b3330', 4) +
             circ(rx, ey, 15, 'rgba(255,255,255,.28)', '#3b3330', 4) + bridge('#3b3330');
    case 'square':
      return arms + `<rect x="${lx - 17}" y="${ey - 13}" width="34" height="27" rx="7" fill="rgba(255,255,255,.28)" stroke="#3b3330" stroke-width="4"/>` +
             `<rect x="${rx - 17}" y="${ey - 13}" width="34" height="27" rx="7" fill="rgba(255,255,255,.28)" stroke="#3b3330" stroke-width="4"/>` +
             bridge('#3b3330');
    case 'sun': {
      const lens = (x) => path(`M${x - 18} ${ey - 11} L${x + 18} ${ey - 11} Q${x + 18} ${ey + 15} ${x} ${ey + 15} ` +
                               `Q${x - 18} ${ey + 15} ${x - 18} ${ey - 11} Z`, '#2b2a33', '#1c1b22', 3) +
                          line(`M${x - 10} ${ey - 5} L${x - 2} ${ey - 5}`, 'rgba(255,255,255,.55)', 3);
      return arms + lens(lx) + lens(rx) + bridge('#1c1b22');
    }
    case 'heart':
      return arms + path(heartD(lx, ey + 1, 15), 'rgba(255,120,170,.45)', '#ff3d7f', 3.5) +
             path(heartD(rx, ey + 1, 15), 'rgba(255,120,170,.45)', '#ff3d7f', 3.5) + bridge('#ff3d7f');
    case 'star':
      return arms + path(starD(lx, ey + 1, 19, 10), 'rgba(255,214,60,.45)', '#f0a500', 3.5) +
             path(starD(rx, ey + 1, 19, 10), 'rgba(255,214,60,.45)', '#f0a500', 3.5) + bridge('#f0a500');
  }
  return '';
}

/* ── 옷 ─────────────────────────────────────────────────── */
function shirt(style, c) {
  const st = shade(c, -0.22);
  const body = path('M16 206 C20 172 58 160 100 160 C142 160 180 172 184 206 Z', c, st, 3);
  switch (style) {
    case 'tee':
      return body + line('M82 162 Q100 176 118 162', st, 3.5);
    case 'collar':
      return body + path('M100 170 L78 160 L84 184 Z', '#fff', '#d9d2c7', 2.5) +
             path('M100 170 L122 160 L116 184 Z', '#fff', '#d9d2c7', 2.5) +
             circ(100, 192, 3.2, st);
    case 'stripe':
      return body + `<rect x="30" y="178" width="140" height="8" fill="${shade(c, 0.55)}"/>` +
             `<rect x="24" y="194" width="152" height="8" fill="${shade(c, 0.55)}"/>` +
             line('M82 162 Q100 176 118 162', st, 3.5);
    case 'overall':
      return body + path('M70 182 L130 182 L134 210 L66 210 Z', '#4a78c2', '#35599a', 2.5) +
             line('M74 184 L66 162 M126 184 L134 162', '#4a78c2', 7) +
             circ(76, 188, 3, '#ffd23f') + circ(124, 188, 3, '#ffd23f');
  }
  return body;
}

/* ── 고르는 것들 ─────────────────────────────────────────────
   카테고리마다: 상태 키 · 이름 · 고를 것들(키, 이름) · 색 키·색 목록 ·
   고르기 칸에서 보여 줄 자리(view — 그 부분을 크게) */
export const CATS = [
  { id: 'face', name: '얼굴', key: 'face', color: 'skin', colors: SKIN, view: '0 0 200 200',
    opts: [['round', '동글'], ['oval', '갸름'], ['square', '네모'], ['egg', '통통']] },
  { id: 'hair', name: '머리', key: 'hair', color: 'hairColor', colors: HAIRC, view: '4 -6 192 192',
    opts: [['tuft', '아기'], ['short', '짧은'], ['side', '옆머리'], ['spiky', '삐죽'], ['bob', '단발'],
           ['long', '긴머리'], ['pigtails', '양갈래'], ['buns', '똥머리'], ['ponytail', '포니'], ['curly', '곱슬']] },
  { id: 'eyes', name: '눈', key: 'eyes', view: '58 72 84 84',
    opts: [['big', '동그란'], ['dot', '콩'], ['shine', '반짝'], ['lash', '속눈썹'], ['smile', '웃는'],
           ['sleepy', '졸린'], ['wink', '윙크'], ['star', '별']] },
  { id: 'brows', name: '눈썹', key: 'brows', view: '58 58 84 84',
    opts: [['none', '없음'], ['soft', '보통'], ['straight', '일자'], ['thick', '진한'], ['worry', '걱정'], ['brave', '씩씩']] },
  { id: 'nose', name: '코', key: 'nose', view: '68 94 64 64',
    opts: [['none', '없음'], ['dot', '콩'], ['round', '동글'], ['button', '단추'], ['line', '오똑'], ['clown', '빨간 코']] },
  { id: 'mouth', name: '입', key: 'mouth', view: '62 110 76 76',
    opts: [['smile', '웃음'], ['grin', '활짝'], ['teeth', '이 보이게'], ['o', '오'], ['cat', '고양이'],
           ['tongue', '메롱'], ['flat', '음']] },
  { id: 'cheeks', name: '볼', key: 'cheeks', view: '40 82 120 120',
    opts: [['none', '없음'], ['blush', '발그레'], ['round', '동글'], ['freckle', '주근깨'], ['heart', '하트']] },
  { id: 'acc', name: '리본', key: 'acc', color: 'accColor', colors: ACCC, view: '4 -22 192 192',
    opts: [['none', '없음'], ['bow', '리본'], ['flower', '꽃'], ['crown', '왕관'], ['band', '머리띠'],
           ['cat', '고양이 귀'], ['bunny', '토끼 귀'], ['star', '별 핀'], ['heart', '하트 핀']] },
  { id: 'glasses', name: '안경', key: 'glasses', view: '30 60 140 140',
    opts: [['none', '없음'], ['round', '동글'], ['square', '네모'], ['sun', '선글라스'], ['heart', '하트'], ['star', '별']] },
  { id: 'shirt', name: '옷', key: 'shirt', color: 'shirtColor', colors: SHIRTC, view: '0 40 200 200',
    opts: [['tee', '티셔츠'], ['collar', '카라'], ['stripe', '줄무늬'], ['overall', '멜빵']] },
  { id: 'bg', name: '배경', key: null, color: 'bg', colors: BGC, view: '0 0 200 200', opts: [] }
];

export const DEFAULT = {
  face: 'round', skin: 1, hair: 'short', hairColor: 1, eyes: 'big', brows: 'soft', nose: 'dot',
  mouth: 'smile', cheeks: 'blush', acc: 'none', accColor: 0, glasses: 'none',
  shirt: 'tee', shirtColor: 4, bg: 1
};

/** 저장된 값이 깨졌거나 예전 판이어도 그릴 수 있게 다듬는다 */
export function normalize(s) {
  const out = { ...DEFAULT };
  if (!s || typeof s !== 'object') return out;
  for (const C of CATS) {
    if (C.key && C.opts.some(([k]) => k === s[C.key])) out[C.key] = s[C.key];
    if (C.color && Number.isInteger(s[C.color]) && s[C.color] >= 0 && s[C.color] < C.colors.length)
      out[C.color] = s[C.color];
  }
  return out;
}

/** 아무거나 — 🎲 버튼. rnd 는 0~1 (점검이 씨앗을 넣을 수 있게) */
export function randomAvatar(rnd = Math.random) {
  const s = {};
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  for (const C of CATS) {
    if (C.key) s[C.key] = pick(C.opts)[0];
    if (C.color) s[C.color] = Math.floor(rnd() * C.colors.length);
  }
  // 안경·장식은 반쯤만 — 매번 다 끼면 얼굴이 안 보인다
  if (rnd() < 0.5) s.glasses = 'none';
  if (rnd() < 0.3) s.acc = 'none';
  return normalize(s);
}

let uid = 0;
/**
 * 아바타 한 장을 SVG 문자열로.
 * @param s     상태 (normalize 를 거친 것)
 * @param size  px
 * @param view  viewBox — 고르기 칸은 그 부분만 크게 (기본 전체)
 */
export function avatarSvg(s, size = 120, view = '0 0 200 200') {
  s = normalize(s);
  const f = FACE[s.face];
  const skin = SKIN[s.skin], hc = HAIRC[s.hairColor], ac = ACCC[s.accColor];
  const ey = f.cy - 4, ny = ey + 17, my = ey + 37;
  const hair = hairParts(s.hair, f, hc, ac);
  const acc = accParts(s.acc, f, ac);
  const id = 'avc' + (++uid);
  const browC = shade(hc, s.hairColor >= 3 ? -0.45 : -0.1);   // 밝은 머리면 눈썹은 진하게
  const ears = [-1, 1].map(k => circ(100 + k * (f.rx - 1), f.cy + 6, 13, skin, shade(skin, -0.22), 3)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" width="${size}" height="${size}" aria-hidden="true">` +
    `<clipPath id="${id}"><circle cx="100" cy="100" r="100"/></clipPath>` +
    `<g clip-path="url(#${id})">` +
    `<rect x="-40" y="-40" width="280" height="280" fill="${BGC[s.bg]}"/>` +
    hair.back + acc.back + shirt(s.shirt, SHIRTC[s.shirtColor]) + ears +
    faceShape(s.face, f, skin) + cheeks(s.cheeks, ey + 22) +
    eyes(s.eyes, ey) + brows(s.brows, ey, browC) + nose(s.nose, ny, skin) + mouth(s.mouth, my) +
    glasses(s.glasses, ey, f) + hair.front + acc.front +
    `</g></svg>`;
}

/* ── 저장 (localStorage) ──────────────────────────────────── */
export const AVATAR_KEY = 'haichu.avatar';
export function loadAvatar() {
  try { return normalize(JSON.parse(localStorage.getItem(AVATAR_KEY) || 'null')); }
  catch { return { ...DEFAULT }; }
}
export function hasAvatar() {
  try { return !!localStorage.getItem(AVATAR_KEY); } catch { return false; }
}
export function saveAvatar(s) {
  try { localStorage.setItem(AVATAR_KEY, JSON.stringify(normalize(s))); } catch { /* 저장소 막힘 */ }
}
