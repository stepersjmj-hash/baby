/* ============================================================
   match/pics.js — 같은 색 칠하기 그림 15개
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
         케이크·열기구(12칸) · 기차(13칸) · 바닷가(14칸) · 로봇(15칸) — 팔레트 10색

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

/* ── 11~15. 칸 12~15개 · 팔레트 10색 (상) ─────────────────
   팔레트가 열 색이라 쓰는 색 거의 전부에 닮은 짝이 있다
   (하늘↔파랑↔민트, 빨강↔분홍↔주황, 살구↔노랑↔갈색). */
/** 아래가 물결인 크림 띠 — 케이크 */
const frosting = (x0, x1, y0, y1, n, d) => P(p => {
  p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1);
  const w = (x1 - x0) / n;
  for (let k = n; k > 0; k--) p.quadraticCurveTo(x0 + (k - 0.5) * w, y1 + d, x0 + (k - 1) * w, y1);
  p.closePath();
});
/** 몽실 구름 — 테두리 하나로 (원을 겹치면 안쪽에 선이 남는다) */
const cloud = (x, y) => P(p => {
  p.moveTo(x - 46, y + 18); p.lineTo(x + 46, y + 18);
  p.bezierCurveTo(x + 68, y + 18, x + 66, y - 14, x + 40, y - 10);
  p.bezierCurveTo(x + 36, y - 40, x - 4, y - 44, x - 8, y - 20);
  p.bezierCurveTo(x - 24, y - 36, x - 58, y - 24, x - 46, y - 2);
  p.bezierCurveTo(x - 66, y + 2, x - 64, y + 18, x - 46, y + 18);
  p.closePath();
});
/** 부채꼴 — 파라솔 한 조각 */
const wedge = (cx, cy, r, a0, a1) => P(p => { p.moveTo(cx, cy); p.arc(cx, cy, r, a0, a1); p.closePath(); });

/* 11. 생일 케이크 (12칸) — 초 셋 · 불꽃 셋 · 두 단 · 딸기 */
const cake = {
  palette: ['pink', 'brown', 'sky', 'tan', 'red', 'blue', 'green', 'yellow', 'gray', 'orange'],  // orange 미끼
  regions: [
    { color: 'gray', path: oval(200, 350, 172, 32) },               // 접시
    { color: 'red', path: rect(140, 98, 20, 66) },                  // 초 셋
    { color: 'blue', path: rect(190, 98, 20, 66) },
    { color: 'green', path: rect(240, 98, 20, 66) },
    { color: 'yellow', path: oval(150, 82, 13, 21) },               // 불꽃 셋
    { color: 'yellow', path: oval(200, 82, 13, 21) },
    { color: 'yellow', path: oval(250, 82, 13, 21) },
    { color: 'sky', path: rect(112, 160, 176, 80) },                // 위층
    { color: 'tan', path: frosting(112, 288, 160, 184, 4, 14) },    // 위층 크림
    { color: 'pink', path: rect(70, 236, 260, 114) },               // 아래층
    { color: 'brown', path: frosting(70, 330, 236, 266, 5, 16) },   // 아래층 초콜릿
    { color: 'red', path: circle(200, 310, 23) }                    // 딸기
  ],
  deco: [circle(150, 214, 6), circle(200, 214, 6), circle(250, 214, 6),
         line([190, 292], [200, 284], [210, 292])]
};

/* 12. 열기구 (12칸) — 풍선은 바깥부터 빨강·주황·노랑 겹 */
const balloon = {
  palette: ['red', 'orange', 'yellow', 'blue', 'brown', 'tan', 'sky', 'purple', 'mint', 'green'],
  regions: [
    { color: 'purple', path: poly([0, 352], [90, 232], [196, 352]) },              // 산 둘
    { color: 'mint', path: poly([220, 352], [330, 222], [400, 296], [400, 352]) },
    { color: 'green', path: P(p => {                                // 땅
      p.moveTo(0, 340); p.quadraticCurveTo(200, 312, 400, 340); p.lineTo(400, 400); p.lineTo(0, 400);
      p.closePath();
    }) },
    { color: 'sky', path: cloud(70, 46) },                          // 구름 둘
    { color: 'sky', path: cloud(334, 190) },
    { color: 'yellow', path: circle(348, 52, 30) },                 // 해
    { color: 'blue', path: poly([142, 226], [258, 226], [234, 278], [166, 278]) },   // 풍선 아래 치마
    { color: 'red', path: oval(200, 128, 112, 116) },               // 풍선 세 겹
    { color: 'orange', path: oval(200, 128, 74, 116) },
    { color: 'yellow', path: oval(200, 128, 34, 116) },
    { color: 'brown', path: rect(168, 300, 64, 54) },               // 바구니 · 테
    { color: 'tan', path: rect(162, 290, 76, 18) }
  ],
  deco: [line([172, 278], [174, 290]), line([228, 278], [226, 290]),
         line([186, 318], [186, 352]), line([214, 318], [214, 352])]
};

/* 13. 기차 (13칸) — 기관차 + 화물칸, 바퀴 넷 */
const train = {
  palette: ['red', 'orange', 'yellow', 'blue', 'sky', 'green', 'gray', 'brown', 'pink', 'purple'],  // pink·purple 미끼
  regions: [
    { color: 'brown', path: rect(0, 300, 400, 20) },                // 철길
    { color: 'sky', path: circle(220, 72, 25) },                    // 연기 둘
    { color: 'sky', path: circle(268, 40, 21) },
    { color: 'gray', path: poly([198, 180], [188, 104], [236, 104], [226, 180]) },   // 굴뚝
    { color: 'red', path: rect(36, 128, 104, 140) },                // 운전칸
    { color: 'orange', path: rect(26, 112, 124, 22) },              // 지붕
    { color: 'yellow', path: rect(62, 150, 52, 46) },               // 창
    { color: 'blue', path: rect(140, 176, 122, 92) },               // 보일러
    { color: 'green', path: rect(274, 188, 114, 80) },              // 화물칸
    { color: 'gray', path: circle(82, 280, 30) },                   // 바퀴 넷
    { color: 'gray', path: circle(196, 280, 30) },
    { color: 'gray', path: circle(304, 284, 24) },
    { color: 'gray', path: circle(360, 284, 24) }
  ],
  deco: [line([180, 176], [180, 268]), line([222, 176], [222, 268]), line([262, 248], [274, 248]),
         circle(82, 280, 9), circle(196, 280, 9), circle(304, 284, 7), circle(360, 284, 7)]
};

/* 14. 바닷가 (14칸) — 하늘·바다·모래 위에 배·파라솔·공·양동이·불가사리 */
const beach = {
  palette: ['sky', 'blue', 'tan', 'yellow', 'red', 'brown', 'green', 'pink', 'orange', 'mint'],
  regions: [
    { color: 'sky', path: rect(0, 0, 400, 190) },                   // 하늘
    { color: 'blue', path: rect(0, 182, 400, 92) },                 // 바다
    { color: 'tan', path: P(p => {                                  // 모래
      p.moveTo(0, 262); p.quadraticCurveTo(200, 236, 400, 262); p.lineTo(400, 400); p.lineTo(0, 400);
      p.closePath();
    }) },
    { color: 'yellow', path: circle(334, 66, 34) },                 // 해
    { color: 'brown', path: poly([56, 226], [172, 226], [154, 254], [76, 254]) },  // 배 · 돛
    { color: 'pink', path: poly([114, 220], [114, 126], [170, 214]) },
    { color: 'brown', path: rect(223, 176, 10, 172) },              // 파라솔 기둥
    { color: 'red', path: wedge(228, 182, 92, Math.PI, Math.PI * 4 / 3) },        // 파라솔 세 조각
    { color: 'yellow', path: wedge(228, 182, 92, Math.PI * 4 / 3, Math.PI * 5 / 3) },
    { color: 'red', path: wedge(228, 182, 92, Math.PI * 5 / 3, Math.PI * 2) },
    { color: 'green', path: circle(316, 330, 36) },                 // 비치볼
    { color: 'yellow', path: oval(316, 330, 14, 36) },
    { color: 'mint', path: poly([38, 300], [102, 300], [94, 362], [46, 362]) },   // 양동이
    { color: 'orange', path: star(164, 346, 34, 15) }               // 불가사리
  ],
  deco: [line([112, 226], [112, 122]),
         P(p => { p.moveTo(42, 300); p.quadraticCurveTo(70, 266, 98, 300); }),
         ...[...Array(6)].map((_, i) => {
           const a = Math.PI * (0.85 + i * 0.3);
           return line([334 + Math.cos(a) * 44, 66 + Math.sin(a) * 44], [334 + Math.cos(a) * 56, 66 + Math.sin(a) * 56]);
         })]
};

/* 15. 로봇 (15칸) — 같은 색이 양쪽 짝(귀·눈·팔·다리)으로 */
const robot = {
  palette: ['red', 'gray', 'yellow', 'pink', 'orange', 'blue', 'sky', 'green', 'purple', 'mint'],  // mint 미끼
  regions: [
    { color: 'red', path: circle(200, 36, 18) },                    // 안테나 공
    { color: 'orange', path: rect(98, 110, 26, 48) },               // 귀 둘
    { color: 'orange', path: rect(276, 110, 26, 48) },
    { color: 'gray', path: rr(120, 76, 160, 112, 22) },             // 머리
    { color: 'yellow', path: circle(165, 124, 21) },                // 눈 둘
    { color: 'yellow', path: circle(235, 124, 21) },
    { color: 'pink', path: rr(156, 156, 88, 20, 9) },               // 입
    { color: 'gray', path: rect(142, 322, 42, 50) },                // 다리 둘
    { color: 'gray', path: rect(216, 322, 42, 50) },
    { color: 'purple', path: rr(66, 210, 42, 96, 18) },             // 팔 둘
    { color: 'purple', path: rr(292, 210, 42, 96, 18) },
    { color: 'blue', path: rr(108, 198, 184, 132, 22) },            // 몸통
    { color: 'sky', path: rr(138, 224, 124, 74, 12) },              // 가슴 판
    { color: 'red', path: circle(176, 261, 20) },                   // 단추 둘
    { color: 'green', path: circle(224, 261, 20) }
  ],
  deco: [line([200, 54], [200, 76]), circle(169, 124, 7), circle(231, 124, 7),
         line([200, 188], [200, 198])]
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
  L('m10', '거북이', 3, turtle),
  L('m11', '케이크', 3, cake),
  L('m12', '열기구', 3, balloon),
  L('m13', '기차', 3, train),
  L('m14', '바닷가', 3, beach),
  L('m15', '로봇', 3, robot)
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
