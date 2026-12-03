/* ============================================================
   match/pics.js — 같은 색 칠하기 그림 20개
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
         물고기·자동차(8칸) · 화분·로켓(9칸) · 거북이(10칸) — 팔레트 6~8색
         우주(13칸) · 무당벌레(14) · 소방차(15) · 고양이(16) · 성·캠핑(17) ·
         잠수함·기린(18) · 공룡(19) · 부엉이(20칸) — 팔레트 10~16색

   ★ 흰색은 목표 색으로 쓰지 않는다 — 안 칠한 칸이 흰색이라, 흰 칸은
     처음부터 "맞은" 것처럼 보인다.
   ============================================================ */

export const C = {
  red: '#ef4b4b', orange: '#ff9a3c', yellow: '#ffd23f', green: '#5cbf5a',
  blue: '#4a8fe8', sky: '#9fd8f5', purple: '#a46fe0', pink: '#ff92c2',
  brown: '#9a6a43', gray: '#a7adb8', mint: '#8fe3c4', tan: '#e8b46a',
  lime: '#b8dc4a', forest: '#2f8f4e', teal: '#2cb5a8', navy: '#34519e',
  lavender: '#cfb8f0', black: '#4a4a54'
};
/* 색 이름 — 자가 점검·디버깅용 (화면에는 글자를 쓰지 않는다) */
export const COLOR_NAME = {
  red: '빨강', orange: '주황', yellow: '노랑', green: '초록', blue: '파랑', sky: '하늘',
  purple: '보라', pink: '분홍', brown: '갈색', gray: '회색', mint: '민트', tan: '살구',
  lime: '연두', forest: '진초록', teal: '청록', navy: '남색', lavender: '연보라', black: '검정'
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

/* ── 6~10. 칸 8~10개짜리 (상) ──────────────────────────────
   같은 색이 여러 칸에 흩어지고, 팔레트에 닮은 미끼(주황↔빨강, 초록↔민트,
   분홍↔보라)가 섞인다. 작은 칸도 손가락 하나(30×30) 넘게 짚히게 잡았다. */
const rr = (x, y, w, h, r) => P(p => {
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath();
});
const star = (cx, cy, R, r) => poly(...[...Array(10)].map((_, i) => {
  const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R;
  return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
}));
const hex = (cx, cy, r) => poly(...[...Array(6)].map((_, i) =>
  [cx + Math.cos(i * Math.PI / 3) * r, cy + Math.sin(i * Math.PI / 3) * r]));

/* 6. 물고기 (8칸) — 꼬리·지느러미가 몸통 뒤에, 줄무늬·눈이 몸통 위에 */
const fish = {
  palette: ['orange', 'yellow', 'blue', 'sky', 'red', 'purple'],   // red·purple 미끼
  regions: [
    { color: 'orange', path: P(p => {                               // 꼬리
      p.moveTo(112, 210); p.lineTo(34, 136); p.quadraticCurveTo(58, 210, 34, 284); p.closePath();
    }) },
    { color: 'yellow', path: poly([140, 150], [205, 78], [282, 140]) },   // 등지느러미
    { color: 'yellow', path: poly([168, 278], [196, 350], [262, 284]) },  // 배지느러미
    { color: 'orange', path: oval(215, 210, 125, 85) },             // 몸통
    { color: 'blue', path: oval(182, 210, 17, 72) },                // 줄무늬 둘
    { color: 'blue', path: oval(238, 210, 17, 76) },
    { color: 'sky', path: circle(294, 186, 22) },                   // 눈
    { color: 'sky', path: circle(356, 96, 24) }                     // 물방울
  ],
  deco: [
    circle(299, 186, 7),
    P(p => { p.moveTo(334, 230); p.quadraticCurveTo(322, 240, 310, 232); }),
    circle(330, 46, 12)
  ]
};

/* 7. 자동차 (8칸) */
const car = {
  palette: ['red', 'sky', 'yellow', 'gray', 'green', 'pink', 'blue'],  // pink·blue 미끼
  regions: [
    { color: 'green', path: rect(0, 332, 400, 68) },                // 풀밭
    { color: 'red', path: poly([108, 192], [146, 118], [262, 118], [302, 192]) },  // 지붕
    { color: 'red', path: rr(36, 184, 328, 118, 30) },              // 차체
    { color: 'sky', path: poly([130, 184], [156, 134], [196, 134], [196, 184]) },  // 창 둘
    { color: 'sky', path: poly([212, 184], [212, 134], [252, 134], [280, 184]) },
    { color: 'yellow', path: circle(328, 226, 21) },                // 전조등
    { color: 'gray', path: circle(110, 302, 44) },                  // 바퀴 둘
    { color: 'gray', path: circle(290, 302, 44) }
  ],
  deco: [
    circle(110, 302, 14), circle(290, 302, 14),
    line([204, 196], [204, 282]), line([222, 222], [242, 222])
  ]
};

/* 8. 화분 (9칸) — 꽃잎이 분홍·보라로 번갈아 */
const flowerpot = {
  palette: ['pink', 'purple', 'yellow', 'green', 'brown', 'red', 'blue', 'orange'],  // red·blue·orange 미끼
  regions: [
    { color: 'green', path: oval(158, 256, 38, 17, 0.46) },         // 잎 둘
    { color: 'green', path: oval(242, 256, 38, 17, -0.46) },
    { color: 'green', path: rect(189, 196, 22, 104) },              // 줄기
    { color: 'brown', path: poly([126, 290], [274, 290], [252, 384], [148, 384]) },  // 화분
    { color: 'pink', path: oval(200, 72, 31, 42) },                 // 꽃잎 넷
    { color: 'pink', path: oval(200, 188, 31, 42) },
    { color: 'purple', path: oval(142, 130, 42, 31) },
    { color: 'purple', path: oval(258, 130, 42, 31) },
    { color: 'yellow', path: circle(200, 130, 32) }                 // 꽃술
  ],
  deco: [line([136, 314], [264, 314])]
};

/* 9. 로켓 (9칸) — 불꽃이 두 겹, 별 둘 */
const rocket = {
  palette: ['red', 'gray', 'sky', 'orange', 'yellow', 'pink', 'blue', 'brown'],  // pink·blue·brown 미끼
  regions: [
    { color: 'red', path: poly([162, 226], [108, 298], [108, 334], [162, 302]) },  // 날개 둘
    { color: 'red', path: poly([238, 226], [292, 298], [292, 334], [238, 302]) },
    { color: 'orange', path: P(p => {                               // 불꽃 바깥
      p.moveTo(166, 298); p.quadraticCurveTo(168, 352, 200, 392); p.quadraticCurveTo(232, 352, 234, 298);
      p.closePath();
    }) },
    { color: 'yellow', path: P(p => {                               // 불꽃 안
      p.moveTo(180, 298); p.quadraticCurveTo(183, 340, 200, 368); p.quadraticCurveTo(217, 340, 220, 298);
      p.closePath();
    }) },
    { color: 'gray', path: rect(160, 128, 80, 174) },               // 몸통
    { color: 'red', path: P(p => {                                  // 머리
      p.moveTo(160, 134); p.bezierCurveTo(160, 92, 184, 56, 200, 38);
      p.bezierCurveTo(216, 56, 240, 92, 240, 134); p.closePath();
    }) },
    { color: 'sky', path: circle(200, 192, 26) },                   // 창
    { color: 'yellow', path: star(78, 96, 34, 15) },                // 별 둘
    { color: 'yellow', path: star(326, 168, 30, 13) }
  ],
  deco: [line([160, 258], [240, 258]), circle(200, 192, 15), circle(330, 52, 6), circle(62, 228, 6)]
};

/* 10. 거북이 (10칸, 위에서 본 모습) — 초록 다리가 여섯 칸, 등딱지 무늬가 셋 */
const turtle = {
  palette: ['green', 'brown', 'yellow', 'orange', 'mint', 'tan', 'red', 'sky'],  // mint·tan·red·sky 미끼
  regions: [
    { color: 'green', path: circle(200, 66, 36) },                  // 머리
    { color: 'green', path: oval(110, 120, 40, 24, 0.785) },        // 다리 넷
    { color: 'green', path: oval(290, 120, 40, 24, -0.785) },
    { color: 'green', path: oval(110, 300, 40, 24, -0.785) },
    { color: 'green', path: oval(290, 300, 40, 24, 0.785) },
    { color: 'green', path: poly([174, 330], [226, 330], [200, 388]) },  // 꼬리
    { color: 'brown', path: oval(200, 210, 110, 130) },             // 등딱지
    { color: 'orange', path: hex(200, 128, 30) },                   // 무늬 셋
    { color: 'yellow', path: hex(200, 210, 42) },
    { color: 'orange', path: hex(200, 292, 30) }
  ],
  deco: [circle(186, 52, 5), circle(214, 52, 5),
         P(p => { p.moveTo(188, 78); p.quadraticCurveTo(200, 88, 212, 78); })]
};

/* ── 16~25. 칸 13~20개 · 팔레트 10~16색 (상) ─────────────
   쓰는 색마다 닮은 짝이 팔레트에 있다 (초록↔연두↔진초록, 파랑↔남색↔하늘,
   보라↔연보라, 빨강↔분홍, 갈색↔살구). 안쪽 작은 칸은 반지름 20 넘게 잡았다. */
/** 몽실 구름 — 테두리 하나로 (원을 겹치면 안쪽에 선이 남는다) */
const cloud = (x, y) => P(p => {
  p.moveTo(x - 46, y + 18); p.lineTo(x + 46, y + 18);
  p.bezierCurveTo(x + 68, y + 18, x + 66, y - 14, x + 40, y - 10);
  p.bezierCurveTo(x + 36, y - 40, x - 4, y - 44, x - 8, y - 20);
  p.bezierCurveTo(x - 24, y - 36, x - 58, y - 24, x - 46, y - 2);
  p.bezierCurveTo(x - 66, y + 2, x - 64, y + 18, x - 46, y + 18);
  p.closePath();
});
/** 아래가 볼록한 땅 · 위가 볼록한 언덕 — y0 부터 바닥까지 */
const hill = (y0, dy) => P(p => {
  p.moveTo(0, y0); p.quadraticCurveTo(200, y0 - dy, 400, y0); p.lineTo(400, 400); p.lineTo(0, 400);
  p.closePath();
});
/** 아치 문·창 — 아래가 네모, 위가 반원 */
const arch = (x, y, w, h) => P(p => {
  p.moveTo(x, y + h); p.lineTo(x, y + w / 2); p.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  p.lineTo(x + w, y + h); p.closePath();
});

/* 16. 우주 (13칸) — 고리 행성 · 지구 · 달 · 혜성 · 비행접시 */
const space = {
  palette: ['navy', 'blue', 'sky', 'green', 'lime', 'yellow', 'orange', 'tan', 'gray', 'purple'],
  regions: [
    { color: 'navy', path: rect(0, 0, 400, 400) },                  // 밤하늘
    { color: 'orange', path: poly([226, 46], [150, 10], [172, 40], [140, 52], [228, 78]) },  // 혜성 꼬리
    { color: 'yellow', path: circle(240, 60, 21) },                 // 혜성 머리
    { color: 'gray', path: circle(332, 92, 38) },                   // 달
    { color: 'orange', path: circle(140, 150, 60) },                // 행성
    { color: 'tan', path: P(p => {                                  // 고리 (가운데 구멍)
      p.ellipse(140, 150, 112, 30, -0.3, 0, TAU);
      p.moveTo(140 + 74 * Math.cos(-0.3), 150 + 74 * Math.sin(-0.3));   // 새 테두리 — 안 끊으면 이음선이 생긴다
      p.ellipse(140, 150, 74, 14, -0.3, TAU, 0, true);
    }) },
    { color: 'blue', path: circle(302, 292, 72) },                  // 지구 · 땅 둘
    { color: 'green', path: oval(280, 266, 28, 34, 0.4) },
    { color: 'green', path: oval(334, 318, 26, 22, -0.3) },
    { color: 'yellow', path: star(196, 252, 32, 14) },              // 별 둘
    { color: 'yellow', path: star(60, 372, 30, 13) },
    { color: 'sky', path: P(p => { p.ellipse(100, 292, 38, 36, 0, Math.PI, TAU); p.closePath(); }) },  // 접시 뚜껑
    { color: 'purple', path: oval(100, 302, 74, 22) }               // 비행접시
  ],
  deco: [circle(318, 80, 9), circle(346, 104, 7), circle(70, 302, 7), circle(100, 306, 7), circle(130, 302, 7)]
};

/* 17. 무당벌레 (14칸) — 잎 위에 앉은 모습을 위에서 */
const ladybug = {
  palette: ['red', 'orange', 'pink', 'black', 'gray', 'yellow', 'green', 'lime', 'forest', 'brown', 'navy'],
  regions: [
    { color: 'green', path: P(p => {                                // 잎
      p.moveTo(30, 360); p.bezierCurveTo(14, 190, 200, 56, 384, 50);
      p.bezierCurveTo(380, 250, 230, 380, 30, 360); p.closePath();
    }) },
    { color: 'black', path: circle(148, 50, 21) },                  // 더듬이 끝 둘
    { color: 'black', path: circle(252, 50, 21) },
    { color: 'black', path: circle(200, 124, 52) },                 // 머리
    { color: 'red', path: P(p => { p.arc(200, 240, 106, Math.PI / 2, Math.PI * 3 / 2); p.closePath(); }) },  // 날개 둘
    { color: 'red', path: P(p => { p.arc(200, 240, 106, -Math.PI / 2, Math.PI / 2); p.closePath(); }) },
    { color: 'black', path: circle(150, 200, 21) },                 // 점 여섯
    { color: 'black', path: circle(130, 266, 21) },
    { color: 'black', path: circle(168, 306, 21) },
    { color: 'black', path: circle(250, 200, 21) },
    { color: 'black', path: circle(270, 266, 21) },
    { color: 'black', path: circle(232, 306, 21) },
    { color: 'yellow', path: circle(177, 103, 19) },                // 눈 둘
    { color: 'yellow', path: circle(223, 103, 19) }
  ],
  deco: [line([182, 80], [158, 64]), line([218, 80], [242, 64]),
         line([40, 352], [92, 304]), line([306, 128], [376, 58])]
};

/* 18. 소방차 (15칸) — 사다리 · 경광등 · 바퀴 둘 */
const firetruck = {
  palette: ['red', 'pink', 'orange', 'yellow', 'tan', 'sky', 'blue', 'navy', 'gray', 'black', 'brown'],
  regions: [
    { color: 'yellow', path: circle(60, 62, 34) },                  // 해
    { color: 'gray', path: rect(0, 332, 400, 68) },                 // 길
    { color: 'gray', path: rect(40, 164, 216, 26) },                // 사다리
    { color: 'blue', path: rr(300, 118, 44, 34, 10) },              // 경광등
    { color: 'red', path: rect(30, 188, 246, 116) },                // 짐칸
    { color: 'red', path: rr(268, 146, 108, 158, 16) },             // 운전칸
    { color: 'sky', path: rr(288, 166, 68, 58, 10) },               // 창
    { color: 'orange', path: rr(46, 202, 72, 52, 8) },              // 문 둘
    { color: 'orange', path: rr(130, 202, 72, 52, 8) },
    { color: 'yellow', path: circle(240, 228, 26) },                // 호스 감개
    { color: 'yellow', path: rect(30, 262, 346, 18) },              // 띠
    { color: 'black', path: circle(100, 310, 40) },                 // 바퀴 둘 · 휠 둘
    { color: 'black', path: circle(304, 310, 40) },
    { color: 'gray', path: circle(100, 310, 21) },
    { color: 'gray', path: circle(304, 310, 21) }
  ],
  deco: [...[62, 92, 122, 152, 182, 212, 242].map(x => ({ path: line([x, 164], [x, 190]), clip: 2 })),
         circle(240, 228, 10), line([336, 236], [350, 236]),
         ...[...Array(8)].map((_, i) => {
           const a = i / 8 * TAU;
           return line([60 + Math.cos(a) * 42, 62 + Math.sin(a) * 42], [60 + Math.cos(a) * 54, 62 + Math.sin(a) * 54]);
         })]
};

/* 19. 고양이 (16칸) — 방석 위에 앉아 털실 공과 */
const cat = {
  palette: ['orange', 'tan', 'brown', 'pink', 'red', 'yellow', 'green', 'lime', 'blue', 'sky', 'purple', 'lavender'],
  regions: [
    { color: 'purple', path: rr(56, 300, 288, 72, 30) },            // 방석
    { color: 'orange', path: P(p => {                               // 꼬리
      p.moveTo(258, 318); p.bezierCurveTo(352, 330, 372, 250, 330, 196);
      p.quadraticCurveTo(342, 178, 358, 188); p.bezierCurveTo(400, 256, 374, 356, 262, 348);
      p.closePath();
    }) },
    { color: 'blue', path: circle(64, 262, 38) },                   // 털실 공
    { color: 'orange', path: poly([106, 124], [114, 14], [192, 82]) },   // 귀 둘
    { color: 'orange', path: poly([294, 124], [286, 14], [208, 82]) },
    { color: 'pink', path: poly([124, 106], [128, 44], [172, 86]) },     // 귀 속 둘
    { color: 'pink', path: poly([276, 106], [272, 44], [228, 86]) },
    { color: 'orange', path: oval(200, 262, 92, 82) },              // 몸
    { color: 'tan', path: oval(200, 284, 50, 50) },                 // 배
    { color: 'tan', path: oval(158, 336, 32, 20) },                 // 앞발 둘
    { color: 'tan', path: oval(242, 336, 32, 20) },
    { color: 'orange', path: oval(200, 150, 96, 76) },              // 머리
    { color: 'green', path: oval(160, 140, 19, 23) },               // 눈 둘
    { color: 'green', path: oval(240, 140, 19, 23) },
    { color: 'red', path: rr(146, 214, 108, 22, 11) },              // 목걸이 · 방울
    { color: 'yellow', path: circle(200, 248, 20) }
  ],
  deco: [line([160, 126], [160, 154]), line([240, 126], [240, 154]),
         poly([190, 172], [210, 172], [200, 184]),
         P(p => { p.moveTo(200, 184); p.quadraticCurveTo(196, 196, 184, 196); p.moveTo(200, 184); p.quadraticCurveTo(204, 196, 216, 196); }),
         line([148, 184], [104, 178]), line([148, 194], [106, 202]),
         line([252, 184], [296, 178]), line([252, 194], [294, 202]),
         line([150, 346], [150, 330]), line([166, 346], [166, 330]),
         line([234, 346], [234, 330]), line([250, 346], [250, 330]),
         { path: P(p => { p.arc(64, 262, 24, -2.4, 0.6); }), clip: 2 },
         { path: line([30, 240], [96, 290]), clip: 2 }]
};

/* 20. 성 (17칸) — 탑 둘 · 깃발 둘 · 성벽 위 톱니 셋 */
const castle = {
  palette: ['pink', 'red', 'purple', 'lavender', 'blue', 'sky', 'yellow', 'orange', 'brown', 'tan', 'green', 'lime', 'gray'],
  regions: [
    { color: 'sky', path: cloud(200, 68) },                         // 구름
    { color: 'green', path: hill(332, 24) },                        // 풀밭
    { color: 'tan', path: poly([164, 340], [236, 340], [272, 400], [128, 400]) },   // 길
    { color: 'yellow', path: poly([82, 4], [136, 24], [82, 44]) },  // 깃발 둘
    { color: 'yellow', path: poly([322, 4], [376, 24], [322, 44]) },
    { color: 'pink', path: rect(40, 140, 80, 200) },                // 탑 둘
    { color: 'pink', path: rect(280, 140, 80, 200) },
    { color: 'lavender', path: rect(124, 166, 34, 28) },            // 톱니 셋
    { color: 'lavender', path: rect(183, 166, 34, 28) },
    { color: 'lavender', path: rect(242, 166, 34, 28) },
    { color: 'lavender', path: rect(120, 190, 160, 150) },          // 성벽
    { color: 'purple', path: poly([28, 146], [80, 48], [132, 146]) },    // 지붕 둘
    { color: 'purple', path: poly([268, 146], [320, 48], [372, 146]) },
    { color: 'brown', path: arch(160, 262, 80, 78) },               // 문
    { color: 'sky', path: arch(62, 190, 36, 48) },                  // 창 셋
    { color: 'sky', path: arch(302, 190, 36, 48) },
    { color: 'sky', path: circle(200, 222, 22) }
  ],
  deco: [line([80, 48], [80, 4]), line([320, 48], [320, 4]),
         line([200, 302], [200, 340]), circle(188, 312, 4), circle(212, 312, 4),
         line([80, 208], [80, 238]), line([320, 208], [320, 238]),
         line([60, 280], [100, 280]), line([300, 280], [340, 280])]
};

/* 21. 캠핑 (17칸) — 산 · 텐트 · 소나무 · 모닥불 · 호수 */
const camping = {
  palette: ['sky', 'blue', 'yellow', 'orange', 'red', 'pink', 'purple', 'lavender', 'green', 'forest', 'lime', 'brown', 'tan', 'gray'],
  regions: [
    { color: 'sky', path: rect(0, 0, 400, 270) },                   // 하늘
    { color: 'yellow', path: circle(62, 58, 32) },                  // 해
    { color: 'gray', path: cloud(250, 50) },                        // 구름
    { color: 'purple', path: poly([0, 262], [110, 108], [236, 262]) },   // 산 둘
    { color: 'lavender', path: poly([168, 262], [300, 96], [400, 210], [400, 262]) },
    { color: 'green', path: hill(262, 20) },                        // 풀밭
    { color: 'blue', path: oval(58, 372, 56, 22) },                 // 호수
    { color: 'red', path: poly([170, 110], [222, 132], [170, 154]) },    // 깃발
    { color: 'orange', path: poly([66, 342], [170, 168], [274, 342]) },  // 텐트 · 문
    { color: 'brown', path: poly([138, 342], [170, 250], [202, 342]) },
    { color: 'brown', path: rect(338, 226, 24, 64) },               // 나무 기둥
    { color: 'forest', path: poly([308, 240], [350, 160], [392, 240]) },  // 솔잎 둘
    { color: 'forest', path: poly([316, 196], [350, 120], [384, 196]) },
    { color: 'brown', path: poly([262, 378], [268, 360], [322, 382], [316, 400]) },  // 장작 둘 (V 자로 — 엇갈리면 아래 것이 가려진다)
    { color: 'brown', path: poly([380, 378], [374, 360], [320, 382], [326, 400]) },
    { color: 'orange', path: P(p => {                               // 불꽃 바깥 · 안
      p.moveTo(321, 372); p.bezierCurveTo(282, 362, 290, 320, 321, 292);
      p.bezierCurveTo(352, 320, 360, 362, 321, 372); p.closePath();
    }) },
    { color: 'yellow', path: P(p => {
      p.moveTo(321, 366); p.bezierCurveTo(298, 358, 304, 334, 321, 316);
      p.bezierCurveTo(338, 334, 344, 358, 321, 366); p.closePath();
    }) }
  ],
  deco: [line([170, 168], [170, 106]), line([170, 250], [170, 342]),
         ...[...Array(8)].map((_, i) => {
           const a = i / 8 * TAU;
           return line([62 + Math.cos(a) * 40, 58 + Math.sin(a) * 40], [62 + Math.cos(a) * 50, 58 + Math.sin(a) * 50]);
         })]
};

/* 22. 잠수함 (18칸) — 바닷속. 창 셋 · 프로펠러 둘 · 물고기 둘 */
const fishShape = (x, y, dir) => P(p => {
  p.ellipse(x, y, 32, 19, 0, 0, TAU);
  p.moveTo(x - dir * 26, y); p.lineTo(x - dir * 54, y - 20); p.lineTo(x - dir * 54, y + 20); p.closePath();
});
const seaweed = (x) => poly([x - 10, 370], [x - 18, 330], [x, 296], [x - 10, 262], [x + 6, 266],
                            [x + 16, 296], [x, 330], [x + 8, 370]);
const submarine = {
  palette: ['blue', 'navy', 'sky', 'teal', 'mint', 'green', 'lime', 'yellow', 'orange', 'red', 'pink', 'tan', 'brown', 'gray'],
  regions: [
    { color: 'blue', path: rect(0, 0, 400, 400) },                  // 바다
    { color: 'tan', path: hill(340, 30) },                          // 모래
    { color: 'green', path: seaweed(22) },                          // 해초 둘
    { color: 'green', path: seaweed(372) },
    { color: 'gray', path: oval(112, 364, 38, 22) },                // 돌
    { color: 'orange', path: star(262, 364, 32, 14) },              // 불가사리
    { color: 'gray', path: poly([220, 112], [220, 50], [266, 50], [266, 70], [238, 70], [238, 112]) },  // 잠망경
    { color: 'yellow', path: rr(168, 98, 84, 64, 14) },             // 망루
    { color: 'orange', path: oval(46, 184, 14, 28) },               // 프로펠러 둘
    { color: 'orange', path: oval(46, 236, 14, 28) },
    { color: 'yellow', path: rr(70, 150, 264, 120, 60) },           // 몸통
    { color: 'sky', path: circle(132, 208, 23) },                   // 창 셋
    { color: 'sky', path: circle(202, 208, 23) },
    { color: 'sky', path: circle(272, 208, 23) },
    { color: 'red', path: fishShape(330, 64, -1) },                 // 물고기 둘 (왼쪽·오른쪽 보기)
    { color: 'pink', path: fishShape(86, 96, 1) },
    { color: 'sky', path: circle(306, 124, 21) },                   // 물방울 둘
    { color: 'sky', path: circle(144, 44, 21) }
  ],
  deco: [line([60, 210], [74, 210]), line([96, 252], [308, 252]),
         circle(318, 58, 5), circle(98, 90, 5)]
};

/* 23. 기린 (18칸) — 나무 옆에 선 기린. 무늬 다섯 */
const giraffe = {
  palette: ['yellow', 'orange', 'tan', 'red', 'pink', 'brown', 'green', 'forest', 'lime', 'teal', 'mint', 'sky', 'blue', 'gray', 'purple'],
  regions: [
    { color: 'sky', path: cloud(80, 54) },                          // 구름
    { color: 'orange', path: circle(350, 50, 32) },                 // 해
    { color: 'green', path: hill(330, 26) },                        // 풀밭
    { color: 'brown', path: poly([326, 330], [334, 200], [352, 200], [360, 330]) },  // 나무 기둥 · 잎
    { color: 'forest', path: oval(344, 176, 54, 40) },
    { color: 'lime', path: oval(40, 350, 44, 26) },                 // 덤불
    { color: 'yellow', path: rr(98, 260, 24, 104, 10) },            // 다리 넷
    { color: 'yellow', path: rr(134, 266, 24, 100, 10) },
    { color: 'yellow', path: rr(190, 266, 24, 100, 10) },
    { color: 'yellow', path: rr(226, 260, 24, 104, 10) },
    { color: 'yellow', path: poly([200, 236], [236, 96], [276, 104], [252, 256]) },  // 목
    { color: 'yellow', path: oval(172, 250, 92, 50) },              // 몸
    { color: 'yellow', path: oval(262, 92, 44, 28, 0.25) },         // 머리
    { color: 'orange', path: circle(128, 244, 22) },                // 무늬 다섯
    { color: 'orange', path: circle(186, 236, 22) },
    { color: 'orange', path: circle(152, 276, 21) },
    { color: 'orange', path: oval(238, 186, 15, 24, 0.25) },
    { color: 'orange', path: oval(246, 148, 15, 23, 0.25) }
  ],
  deco: [line([240, 70], [232, 46]), line([258, 66], [256, 42]), circle(232, 44, 6), circle(256, 40, 6),
         circle(278, 86, 5), P(p => { p.moveTo(290, 104); p.quadraticCurveTo(298, 110, 304, 104); }),
         P(p => { p.moveTo(82, 250); p.quadraticCurveTo(64, 270, 70, 300); })]
};

/* 24. 공룡 (19칸) — 등판이 주황·노랑으로 번갈아, 뒤에 화산 */
const dino = {
  palette: ['green', 'forest', 'lime', 'teal', 'mint', 'yellow', 'orange', 'red', 'pink', 'brown', 'tan', 'sky', 'gray', 'black', 'purple'],
  regions: [
    { color: 'brown', path: poly([10, 334], [74, 184], [126, 184], [190, 334]) },  // 화산 · 용암
    { color: 'red', path: P(p => { p.moveTo(72, 188); p.quadraticCurveTo(100, 112, 128, 188); p.closePath(); }) },
    { color: 'yellow', path: circle(346, 56, 34) },                 // 해
    { color: 'lime', path: hill(334, 22) },                         // 풀밭
    { color: 'green', path: poly([122, 248], [22, 210], [122, 302]) },   // 꼬리
    ...[[140, 50, 'orange'], [180, 62, 'yellow'], [220, 68, 'orange'], [260, 62, 'yellow'], [292, 46, 'orange']]
      .map(([x, h, color]) => {                                     // 등판 다섯
        const base = 270 - 62 * Math.sqrt(1 - ((x - 220) / 120) ** 2);
        return { color, path: poly([x - 22, base + 12], [x, base - h], [x + 22, base + 12]) };
      }),
    { color: 'forest', path: rr(128, 296, 36, 66, 12) },            // 다리 넷
    { color: 'forest', path: rr(176, 300, 36, 62, 12) },
    { color: 'forest', path: rr(244, 300, 36, 62, 12) },
    { color: 'forest', path: rr(290, 296, 36, 66, 12) },
    { color: 'green', path: oval(220, 270, 120, 62) },              // 몸
    { color: 'tan', path: oval(214, 298, 86, 26) },                 // 배
    { color: 'teal', path: circle(176, 248, 21) },                  // 무늬 둘
    { color: 'teal', path: circle(254, 244, 21) },
    { color: 'green', path: oval(350, 244, 44, 32, -0.2) }          // 머리
  ],
  deco: [circle(362, 232, 7), P(p => { p.moveTo(356, 258); p.quadraticCurveTo(370, 266, 386, 254); })]
};

/* 25. 부엉이 (20칸) — 밤 나뭇가지 위. 달 · 별 둘 · 잎 둘 */
const owl = {
  palette: ['navy', 'blue', 'sky', 'purple', 'lavender', 'pink', 'red', 'orange', 'yellow', 'tan',
            'brown', 'green', 'forest', 'lime', 'gray', 'black'],
  regions: [
    { color: 'navy', path: rect(0, 0, 400, 400) },                  // 밤하늘
    { color: 'yellow', path: circle(332, 70, 40) },                 // 달 · 별 둘
    { color: 'yellow', path: star(58, 58, 32, 14) },
    { color: 'yellow', path: star(328, 362, 32, 14) },
    { color: 'purple', path: poly([120, 116], [110, 34], [168, 78]) },   // 귀깃 둘
    { color: 'purple', path: poly([280, 116], [290, 34], [232, 78]) },
    { color: 'brown', path: poly([0, 300], [400, 268], [400, 304], [0, 338]) },  // 나뭇가지 · 잎 둘
    { color: 'green', path: oval(56, 290, 36, 18, -0.4) },
    { color: 'green', path: oval(364, 254, 34, 18, 0.4) },
    { color: 'purple', path: oval(200, 188, 96, 112) },             // 몸
    { color: 'blue', path: oval(114, 214, 30, 68, 0.25) },          // 날개 둘
    { color: 'blue', path: oval(286, 214, 30, 68, -0.25) },
    { color: 'lavender', path: oval(200, 238, 58, 60) },            // 배
    { color: 'yellow', path: circle(160, 145, 38) },                // 눈 둘 · 눈동자 둘
    { color: 'yellow', path: circle(240, 145, 38) },
    { color: 'black', path: circle(166, 150, 20) },
    { color: 'black', path: circle(234, 150, 20) },
    { color: 'orange', path: poly([176, 170], [224, 170], [200, 220]) },  // 부리
    { color: 'orange', path: rr(148, 284, 46, 26, 12) },            // 발 둘
    { color: 'orange', path: rr(206, 284, 46, 26, 12) }
  ],
  deco: [circle(318, 60, 8), circle(342, 88, 6),
         P(p => { p.moveTo(172, 250); p.quadraticCurveTo(186, 262, 200, 250); p.quadraticCurveTo(214, 262, 228, 250); })]
};

const L = (id, name, hard, pic) => ({ id, name, hard, ...pic });
export const LEVELS = [
  L('m1', '사과', 1, apple),
  L('m2', '아이스콘', 1, icecream),
  L('m3', '집', 2, house),
  L('m4', '나비', 2, butterfly),
  L('m5', '무지개', 3, rainbow),
  L('m6', '물고기', 3, fish),
  L('m7', '자동차', 3, car),
  L('m8', '화분', 3, flowerpot),
  L('m9', '로켓', 3, rocket),
  L('m10', '거북이', 3, turtle),   // ↓ m11~m15(케이크·열기구·기차·바닷가·로봇)는 뺐다 — id 는 다시 쓰지 않는다
  L('m16', '우주', 3, space),
  L('m17', '무당벌레', 3, ladybug),
  L('m18', '소방차', 3, firetruck),
  L('m19', '고양이', 3, cat),
  L('m20', '성', 3, castle),
  L('m21', '캠핑', 3, camping),
  L('m22', '잠수함', 3, submarine),
  L('m23', '기린', 3, giraffe),
  L('m24', '공룡', 3, dino),
  L('m25', '부엉이', 3, owl)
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
