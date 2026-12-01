/* ============================================================
   match/pics.js — 같은 색 칠하기 그림 5개
   ------------------------------------------------------------
   그림 하나 = 칸(region) 목록 + 팔레트.
     칸   { path: Path2D, color: 팔레트 번호 }   — 그리는 순서가 곧 위아래
     deco 장식 선 목록 — 칸이 아닌 선(콘 격자·창살·더듬이). 양쪽에 같이 그린다.
          Path2D 그대로이거나 { path, clip: 칸 번호 } (그 칸 안으로 잘라 그린다)
   좌표는 그림 로컬 400×400. 화면이 판 크기에 맞춰 눌러 준다.

   만 4~6세 기준 난이도 = 칸 수 · 팔레트 색 수 · 색이 얼마나 닮았나:
     하  사과(3칸·3색) · 아이스크림(4칸·4색)  — 쓰는 색만 팔레트에
     중  집(6칸·5색+미끼 1) · 나비(7칸·4색+미끼 2) — 같은 색이 여러 칸
     상  무지개(7칸·5색+미끼 3) — 빨강·분홍, 파랑·보라처럼 닮은 색이 섞인다

   ★ 흰색은 목표 색으로 쓰지 않는다 — 안 칠한 칸이 흰색이라, 흰 칸은
     처음부터 "맞은" 것처럼 보인다.
   ============================================================ */

export const C = {
  red: '#ef4b4b', orange: '#ff9a3c', yellow: '#ffd23f', green: '#5cbf5a',
  blue: '#4a8fe8', sky: '#9fd8f5', purple: '#a46fe0', pink: '#ff92c2',
  brown: '#9a6a43', gray: '#a7adb8', mint: '#8fe3c4', tan: '#e8b46a'
};
/* 색 이름 — 자가 점검·디버깅용 (화면에는 글자를 쓰지 않는다) */
export const COLOR_NAME = {
  red: '빨강', orange: '주황', yellow: '노랑', green: '초록', blue: '파랑', sky: '하늘',
  purple: '보라', pink: '분홍', brown: '갈색', gray: '회색', mint: '민트', tan: '살구'
};

const TAU = Math.PI * 2;
const P = (fn) => { const p = new Path2D(); fn(p); return p; };
const circle = (x, y, r) => P(p => p.arc(x, y, r, 0, TAU));
const oval = (x, y, rx, ry, rot = 0) => P(p => p.ellipse(x, y, rx, ry, rot, 0, TAU));
const rect = (x, y, w, h) => P(p => p.rect(x, y, w, h));
const poly = (...pts) => P(p => { pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); });
const line = (...pts) => P(p => pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))));

/* ── 1. 사과 (하) ───────────────────────────────────────── */
const apple = {
  palette: ['red', 'green', 'brown'],
  regions: [
    { color: 'red', path: P(p => {
      p.moveTo(200, 128);
      p.bezierCurveTo(300, 66, 378, 172, 332, 268);
      p.bezierCurveTo(302, 346, 236, 352, 200, 326);
      p.bezierCurveTo(164, 352, 98, 346, 68, 268);
      p.bezierCurveTo(22, 172, 100, 66, 200, 128);
      p.closePath();
    }) },
    { color: 'brown', path: P(p => {
      p.moveTo(190, 126); p.quadraticCurveTo(192, 82, 208, 46);
      p.lineTo(226, 54); p.quadraticCurveTo(210, 88, 210, 128); p.closePath();
    }) },
    { color: 'green', path: oval(268, 80, 50, 24, -0.4) }
  ],
  deco: [P(p => { p.moveTo(110, 200); p.quadraticCurveTo(116, 166, 140, 150); })]
};

/* ── 2. 아이스크림 (하) ─────────────────────────────────── */
const icecream = {
  palette: ['tan', 'pink', 'mint', 'red'],
  regions: [
    { color: 'tan', path: poly([118, 196], [282, 196], [200, 384]) },
    { color: 'pink', path: P(p => {
      p.moveTo(106, 204); p.quadraticCurveTo(98, 122, 200, 112); p.quadraticCurveTo(302, 122, 294, 204);
      p.quadraticCurveTo(272, 222, 250, 204); p.quadraticCurveTo(225, 226, 200, 204);
      p.quadraticCurveTo(175, 226, 150, 204); p.quadraticCurveTo(128, 222, 106, 204); p.closePath();
    }) },
    { color: 'mint', path: P(p => {
      p.moveTo(132, 128); p.quadraticCurveTo(128, 58, 200, 54); p.quadraticCurveTo(272, 58, 268, 128);
      p.quadraticCurveTo(248, 144, 226, 128); p.quadraticCurveTo(200, 146, 174, 128);
      p.quadraticCurveTo(152, 144, 132, 128); p.closePath();
    }) },
    { color: 'red', path: circle(204, 40, 24) }
  ],
  deco: [
    // 와플 격자 — 콘(0번 칸) 안으로 잘라 그린다. 안 자르면 콘 밖으로 삐져나온다.
    ...[90, 130, 170, 210].map(x => ({ path: line([x, 228], [x + 150, 378]), clip: 0 })),
    ...[190, 230, 270, 310].map(x => ({ path: line([x, 228], [x - 150, 378]), clip: 0 })),
    P(p => { p.moveTo(212, 18); p.quadraticCurveTo(222, 2, 242, -2); })
  ]
};

/* ── 3. 집 (중) ─────────────────────────────────────────── */
const house = {
  palette: ['red', 'yellow', 'brown', 'sky', 'gray', 'green'],    // green 은 미끼
  regions: [
    { color: 'gray', path: rect(266, 64, 42, 90) },                 // 굴뚝 (지붕 뒤)
    { color: 'yellow', path: rect(80, 180, 240, 192) },             // 벽
    { color: 'red', path: poly([44, 194], [200, 56], [356, 194]) }, // 지붕
    { color: 'brown', path: P(p => {                                // 문
      p.moveTo(168, 372); p.lineTo(168, 296); p.arc(200, 296, 32, Math.PI, 0); p.lineTo(232, 372);
      p.closePath();
    }) },
    { color: 'sky', path: rect(98, 222, 56, 56) },                  // 창 둘
    { color: 'sky', path: rect(246, 222, 56, 56) }
  ],
  deco: [
    line([126, 222], [126, 278]), line([98, 250], [154, 250]),
    line([274, 222], [274, 278]), line([246, 250], [302, 250]),
    circle(220, 336, 4)
  ]
};

/* ── 4. 나비 (중) ───────────────────────────────────────── */
const butterfly = {
  palette: ['purple', 'pink', 'brown', 'yellow', 'blue', 'orange'],  // blue·orange 는 미끼
  regions: [
    { color: 'pink', path: oval(140, 270, 62, 58, 0.4) },
    { color: 'pink', path: oval(260, 270, 62, 58, -0.4) },
    { color: 'purple', path: oval(124, 150, 90, 76, -0.35) },
    { color: 'purple', path: oval(276, 150, 90, 76, 0.35) },
    { color: 'yellow', path: circle(112, 142, 28) },
    { color: 'yellow', path: circle(288, 142, 28) },
    { color: 'brown', path: oval(200, 206, 20, 116) }
  ],
  deco: [
    P(p => { p.moveTo(192, 96); p.quadraticCurveTo(176, 56, 150, 40); }),
    P(p => { p.moveTo(208, 96); p.quadraticCurveTo(224, 56, 250, 40); }),
    circle(150, 40, 5), circle(250, 40, 5)
  ]
};

/* ── 5. 무지개 (상) ─────────────────────────────────────── */
const band = (ro, ri) => P(p => { p.arc(200, 330, ro, Math.PI, 0); p.arc(200, 330, ri, 0, Math.PI, true); p.closePath(); });
const rainbow = {
  palette: ['red', 'pink', 'orange', 'yellow', 'green', 'blue', 'purple', 'brown'],  // pink·purple·brown 미끼
  regions: [
    { color: 'red',    path: band(196, 164) },
    { color: 'orange', path: band(164, 132) },
    { color: 'yellow', path: band(132, 100) },
    { color: 'green',  path: band(100, 68) },
    { color: 'blue',   path: band(68, 36) },
    { color: 'yellow', path: circle(338, 62, 38) },                 // 해
    { color: 'green',  path: P(p => {                               // 언덕
      p.moveTo(0, 330); p.quadraticCurveTo(200, 292, 400, 330); p.lineTo(400, 400); p.lineTo(0, 400);
      p.closePath();
    }) }
  ],
  deco: [...Array(8)].map((_, i) => {
    const a = i / 8 * TAU;
    return line([338 + Math.cos(a) * 48, 62 + Math.sin(a) * 48], [338 + Math.cos(a) * 60, 62 + Math.sin(a) * 60]);
  })
};

const L = (id, name, hard, pic) => ({ id, name, hard, ...pic });
export const LEVELS = [
  L('m1', '사과', 1, apple),
  L('m2', '아이스콘', 1, icecream),
  L('m3', '집', 2, house),
  L('m4', '나비', 2, butterfly),
  L('m5', '무지개', 3, rainbow)
];

export const PIC = 400;           // 그림 로컬 좌표 한 변
export const EMPTY = '#ffffff';   // 안 칠한 칸
const INK = '#3a2e22';

/**
 * 그림 하나를 그린다. ctx 는 그림 로컬 좌표(400×400)로 맞춰져 있어야 한다.
 * @param fillOf (i) => 색 문자열. 원본이면 목표색, 빈 그림이면 칠한 색
 */
export function drawPic(c, level, fillOf) {
  c.lineJoin = 'round'; c.lineCap = 'round';
  level.regions.forEach((r, i) => {
    c.fillStyle = fillOf(i);
    c.fill(r.path);
    c.strokeStyle = INK; c.lineWidth = 5;
    c.stroke(r.path);
  });
  c.strokeStyle = INK; c.lineWidth = 4;
  for (const d of level.deco) {
    if (!(d instanceof Path2D)) {
      c.save(); c.clip(level.regions[d.clip].path); c.stroke(d.path); c.restore();
    } else c.stroke(d);
  }
}

/* 칸 맞히기는 isPointInPath 로 한다. 변환이 없는 컨텍스트가 하나 필요하다. */
let probe = null;
const ctxOf = () => (probe ||= document.createElement('canvas').getContext('2d'));

/** 그림 로컬 (x,y) 에서 맨 위 칸 번호. 테두리 근처(굵기 14)도 그 칸으로 친다 — 작은
    점(나비 무늬)을 아이 손가락으로 짚기 쉽게. 없으면 -1 */
export function hitRegion(level, x, y) {
  const c = ctxOf();
  for (let i = level.regions.length - 1; i >= 0; i--)
    if (c.isPointInPath(level.regions[i].path, x, y)) return i;
  c.lineWidth = 14;
  for (let i = level.regions.length - 1; i >= 0; i--)
    if (c.isPointInStroke(level.regions[i].path, x, y)) return i;
  return -1;
}

/** 판 상태 — 칸마다 칠한 팔레트 색 이름(없으면 null) */
export function createMatch(level) {
  const fills = level.regions.map(() => null);
  const right = (i) => fills[i] === level.regions[i].color;
  return {
    fills,
    right,
    get count() { return fills.filter((_, i) => right(i)).length; },
    get total() { return fills.length; },
    get solved() { return fills.every((_, i) => right(i)); },
    /** @returns 이번에 맞은 칸이 됐으면 true */
    paint(i, color) { fills[i] = color; return right(i); },
    reset() { fills.fill(null); }
  };
}
