/* ============================================================
   hidden/scenes.js — 숨은그림찾기 문제 21개 (직접 그린 장면)
   ------------------------------------------------------------
   장면 하나 = 바탕 그림(draw) + 그 안에 숨긴 물건 목록(items).
   물건은 objects.js 가 그리고, 숨길 때는 그 자리 색(fill)과 그보다
   조금 진하거나 옅은 테두리(ink)로 칠해 묻힌다.

   만 4~6세 기준 난이도 — 찾을 개수 · 크기 · 묻힌 정도로 올린다:
     하  3~4개, 큼(80 안팎), 테두리가 또렷하고 거의 똑바로 서 있다
     중  4~5개, 보통(64 안팎), 테두리가 옅고 조금 기운다
     상  5개,   작음(56 안팎), 바탕과 거의 같은 색이고 많이 기운다
     더 어려움 (h6~h15, 띠는 상) 5 → 8개, 54 → 44, 숨김 색이 바탕에 더 붙는다
     북적이는 첫걸음 (h20·h21, 띠 2) 4개, 52 — 군중 26~34개
     북적이는 그림 (h18·h19, 띠 3) 6개, 44 — 아래 판의 60% 쯤 (군중이 성기다)
     아주 어려움 (h16·h17, 띠 4) 8개, 38 — 제 색 그대로 북적이는 물건 사이에
   어려워도 "모양" 은 그대로 보이게 둔다 — 이 나이에 숨은 그림은
   찾는 재미가 먼저다. 선 위에 선을 겹쳐 모양을 지우지 않는다.

   ★ 물건 좌표는 손으로 그 바탕 위에 얹는다. 바탕 색과 숨김 색이
     어긋나면 물건이 덩그러니 떠 보인다(너무 쉬움) — 자가 점검의
     "묻힘" 검사가 물건 둘레 바탕과 숨김 색의 차이를 잰다.

   장면 좌표계는 그림판 로컬 760×560 (PANEL.w × PANEL.h).
   ============================================================ */

import { paint, OBJ_IDS } from './objects.js';

export const VIEW = { w: 1000, h: 700 };
/* 왼쪽 큰 그림판 + 오른쪽 "찾을 것" 칸. 목록 칸은 물건이 여섯 개까지
   한 줄로, 일곱·여덟 개면 두 줄로 선다 (index.js 의 slotOf). */
export const PANEL = { x: 18, y: 76, w: 760, h: 560 };
export const LIST = { x: 800, y: 76, w: 182, h: 560 };

const TAU = Math.PI * 2;
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ell = (c, x, y, rx, ry, f, rot = 0) => {
  c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill();
};
const rr = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const poly = (c, pts, f) => {
  c.fillStyle = f; c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath(); c.fill();
};
const sky = (c, a, b, h = 560) => {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, 760, 560);
};
function ground(c, y, f, bend = 30) {
  c.fillStyle = f; c.beginPath();
  c.moveTo(0, y); c.quadraticCurveTo(380, y - bend, 760, y);
  c.lineTo(760, 560); c.lineTo(0, 560); c.closePath(); c.fill();
}
function cloud(c, x, y, s, f = '#ffffff') {
  c.fillStyle = f; c.beginPath();
  c.arc(x - 30 * s, y + 4 * s, 20 * s, 0, TAU);
  c.arc(x, y - 10 * s, 28 * s, 0, TAU);
  c.arc(x + 32 * s, y + 4 * s, 22 * s, 0, TAU);
  c.rect(x - 30 * s, y + 4 * s, 62 * s, 20 * s);
  c.fill();
}
function sun(c, x, y, r) {
  disc(c, x, y, r, '#ffd21e');
  c.strokeStyle = '#ffd21e'; c.lineWidth = 6; c.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10));
    c.lineTo(x + Math.cos(a) * (r + 24), y + Math.sin(a) * (r + 24));
    c.stroke();
  }
}
function flower(c, x, y, r, petal, mid = '#ffd23f') {
  c.strokeStyle = '#4c9a4a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + r * 3); c.stroke();
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * TAU;
    disc(c, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, petal);
  }
  disc(c, x, y, r * 0.6, mid);
}
function sparkle(c, x, y, r, f) {
  c.fillStyle = f; c.beginPath();
  for (let k = 0; k < 4; k++) {
    const a = -Math.PI / 2 + k * Math.PI / 2;
    c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(a + 0.5) * r * 0.3, y + Math.sin(a + 0.5) * r * 0.3,
                       x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.quadraticCurveTo(x + Math.cos(a - 0.5) * r * 0.3, y + Math.sin(a - 0.5) * r * 0.3, x, y);
  }
  c.fill();
}
function pine(c, x, base, w, h, f, snow) {
  rr(c, x - w * 0.08, base - h * 0.18, w * 0.16, h * 0.2, 3, '#7a5236');
  for (let k = 0; k < 3; k++) {
    const top = base - h + k * h * 0.26, bot = base - h * 0.16 - (2 - k) * h * 0.2;
    const hw = w * (0.3 + k * 0.1);
    poly(c, [[x, top], [x + hw, bot], [x - hw, bot]], f);
    if (snow) poly(c, [[x, top], [x + hw * 0.4, top + (bot - top) * 0.4],
                       [x - hw * 0.4, top + (bot - top) * 0.4]], snow);
  }
}

/* ── 장면 1: 숲속 (하, 3개) ─────────────────────────────── */
function drawForest(c) {
  sky(c, '#bfe6ff', '#eef9ff');
  sun(c, 684, 78, 36);
  cloud(c, 200, 58, 1.7);
  cloud(c, 470, 64, 1.1);
  ground(c, 330, '#b5e09a', 50);                         // 뒷언덕
  ground(c, 410, '#8fcf6c', 24);
  // 오솔길
  c.fillStyle = '#ead7ad'; c.beginPath();
  c.moveTo(330, 560); c.quadraticCurveTo(380, 470, 440, 412);
  c.lineTo(470, 412); c.quadraticCurveTo(440, 480, 470, 560); c.closePath(); c.fill();
  // 큰 나무
  rr(c, 150, 250, 54, 220, 10, '#9a6a43');
  disc(c, 100, 250, 74, '#5fb55a');
  disc(c, 254, 248, 80, '#5fb55a');
  disc(c, 178, 192, 112, '#5fb55a');
  disc(c, 138, 158, 34, '#74c66b');
  disc(c, 246, 210, 26, '#74c66b');
  // 덤불
  disc(c, 560, 430, 58, '#4fa85a');
  disc(c, 690, 432, 56, '#4fa85a');
  disc(c, 624, 404, 72, '#4fa85a');
  // 꽃
  flower(c, 60, 470, 12, '#ff8fa3');
  flower(c, 300, 488, 11, '#ffffff');
  flower(c, 540, 500, 12, '#ffb347');
  flower(c, 720, 506, 10, '#c58bf2');
  flower(c, 250, 520, 9, '#ffd23f', '#ff8a3d');
}

/* ── 장면 2: 바닷속 (하, 4개) ───────────────────────────── */
function drawSea(c) {
  sky(c, '#7fd3f3', '#2f8ac6');
  c.fillStyle = 'rgba(255,255,255,.13)';                // 햇살
  for (const x of [120, 330, 560]) {
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 70, 0); c.lineTo(x + 170, 460); c.lineTo(x + 60, 460);
    c.closePath(); c.fill();
  }
  ground(c, 470, '#f2d79a', 30);
  // 바위
  ell(c, 130, 470, 104, 62, '#8d97a8');
  ell(c, 650, 486, 84, 48, '#8d97a8');
  // 해초
  c.lineCap = 'round'; c.strokeStyle = '#3fae6a'; c.lineWidth = 14;
  for (const x0 of [270, 300, 580, 720]) {
    c.beginPath(); c.moveTo(x0, 500);
    for (let y = 500; y > 330; y -= 34) c.quadraticCurveTo(x0 + (y % 68 ? 22 : -22), y - 17, x0, y - 34);
    c.stroke();
  }
  // 산호 (몽글몽글한 덩어리 — 가지를 뻗으면 사람처럼 보인다)
  for (const [x, y, r] of [[452, 446, 46], [408, 466, 30], [498, 462, 32], [420, 414, 30],
                           [486, 410, 32], [452, 386, 30]])
    disc(c, x, y, r, '#ff8fa3');
  for (const [x, y, r] of [[420, 410, 7], [486, 404, 6], [456, 382, 6], [404, 462, 6], [500, 456, 6]])
    disc(c, x, y, r, '#ff6f8b');
  // 거품
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3;
  for (const [x, y, r] of [[200, 90, 9], [214, 60, 6], [640, 210, 10], [652, 176, 7], [372, 250, 7]]) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  }
  // 진짜 물고기 둘 (숨은 그림 아님 — 바닷속이니까)
  paint(c, { kind: 'fish', x: 300, y: 140, s: 74, rot: 0 });
  paint(c, { kind: 'fish', x: 560, y: 300, s: 60, rot: -0.12 });
}

/* ── 장면 3: 밤 캠핑 (중, 4개) ──────────────────────────── */
function drawCamp(c) {
  sky(c, '#1f2a5a', '#4a5a9a');
  for (const [x, y, r] of [[60, 60, 10], [170, 120, 7], [260, 50, 9], [420, 90, 8], [520, 40, 6],
                           [710, 170, 8], [330, 170, 6], [600, 150, 6]])
    sparkle(c, x, y, r * 1.6, '#fff4c2');
  // 진짜 달
  c.fillStyle = '#fff1a8'; c.beginPath();
  c.arc(660, 76, 40, Math.PI * 0.3, Math.PI * 1.7);
  c.arc(678, 70, 32, Math.PI * 1.55, Math.PI * 0.45, true);
  c.closePath(); c.fill();
  // 산
  poly(c, [[-20, 380], [190, 170], [400, 380]], '#2d3866');
  poly(c, [[300, 380], [520, 210], [780, 380]], '#35427a');
  ground(c, 380, '#3c6a4a', 10);
  // 소나무
  pine(c, 82, 470, 150, 300, '#2e5a3e');
  pine(c, 712, 450, 110, 220, '#2e5a3e');
  // 텐트
  poly(c, [[250, 456], [390, 236], [530, 456]], '#f08a3c');
  poly(c, [[350, 456], [390, 330], [430, 456]], '#7a3e1a');
  c.strokeStyle = '#c4621f'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(390, 236); c.lineTo(390, 214); c.stroke();
  // 모닥불
  c.lineCap = 'round'; c.strokeStyle = '#7a5236'; c.lineWidth = 12;
  c.beginPath(); c.moveTo(560, 498); c.lineTo(640, 476); c.moveTo(560, 476); c.lineTo(640, 498); c.stroke();
  poly(c, [[572, 484], [600, 400], [628, 484]], '#ff8a3d');
  poly(c, [[586, 484], [600, 436], [614, 484]], '#ffd23f');
}

/* ── 장면 4: 꽃밭 (중, 5개) ─────────────────────────────── */
function drawGarden(c) {
  sky(c, '#c7ecff', '#f2fbff');
  sun(c, 76, 76, 34);
  cloud(c, 560, 86, 1.6);
  cloud(c, 300, 60, 0.9);
  ground(c, 300, '#9fd98a', 0);
  // 나무 울타리 (판자 + 가로대)
  c.fillStyle = '#ffffff';
  for (let x = 14; x < 760; x += 56) {
    c.beginPath();
    c.moveTo(x, 400); c.lineTo(x, 262); c.lineTo(x + 20, 240); c.lineTo(x + 40, 262); c.lineTo(x + 40, 400);
    c.closePath(); c.fill();
  }
  rr(c, 0, 286, 760, 16, 4, '#ffffff');
  rr(c, 0, 352, 760, 16, 4, '#ffffff');
  c.strokeStyle = '#d9d2c4'; c.lineWidth = 2;
  for (let x = 14; x < 760; x += 56) {
    c.beginPath();
    c.moveTo(x, 400); c.lineTo(x, 262); c.lineTo(x + 20, 240); c.lineTo(x + 40, 262); c.lineTo(x + 40, 400);
    c.stroke();
  }
  ground(c, 400, '#7fc95e', 0);
  // 덤불 (왼쪽)
  disc(c, 100, 420, 62, '#4fa85a');
  disc(c, 170, 400, 52, '#4fa85a');
  // 화단 길
  c.fillStyle = '#e6cf9e'; c.beginPath();
  c.moveTo(440, 560); c.quadraticCurveTo(420, 470, 500, 404); c.lineTo(590, 404);
  c.quadraticCurveTo(540, 470, 610, 560); c.closePath(); c.fill();
  // 꽃 (큰 것)
  flower(c, 300, 430, 26, '#ff8fa3');
  flower(c, 690, 440, 24, '#ffb347');
  flower(c, 380, 486, 16, '#c58bf2');
  flower(c, 250, 510, 13, '#ffffff');
  flower(c, 680, 520, 13, '#ff6b6b');
  // 진짜 나비 (숨은 그림 아님)
  paint(c, { kind: 'butterfly', x: 640, y: 210, s: 58, rot: 0.2 });
}

/* ── 장면 5: 눈 오는 마을 (상, 5개) ─────────────────────── */
function drawSnow(c) {
  sky(c, '#bcd9f0', '#eaf4fc');
  ground(c, 330, '#e3eef8', 60);                         // 뒷언덕
  ground(c, 400, '#f7fbff', 20);
  // 집
  rr(c, 470, 250, 190, 150, 4, '#e7a77a');
  poly(c, [[448, 258], [565, 168], [682, 258]], '#a65a4a');
  poly(c, [[448, 258], [565, 168], [682, 258], [670, 266], [565, 186], [460, 266]], '#ffffff');
  c.fillStyle = '#ffffff'; c.beginPath();
  c.moveTo(452, 254); c.quadraticCurveTo(565, 150, 678, 254); c.quadraticCurveTo(565, 176, 452, 254); c.fill();
  rr(c, 500, 290, 50, 44, 4, '#ffe9a8');
  rr(c, 586, 316, 46, 84, 6, '#7a4a2b');
  // 소나무
  pine(c, 90, 430, 140, 280, '#3f7d56', '#ffffff');
  pine(c, 250, 380, 90, 180, '#3f7d56', '#ffffff');
  pine(c, 720, 420, 90, 190, '#3f7d56', '#ffffff');
  // 눈사람
  c.strokeStyle = '#cfdceb'; c.lineWidth = 3;
  disc(c, 360, 452, 66, '#ffffff');
  c.beginPath(); c.arc(360, 452, 66, 0, TAU); c.stroke();
  disc(c, 360, 356, 46, '#ffffff');
  c.beginPath(); c.arc(360, 356, 46, 0, TAU); c.stroke();
  disc(c, 344, 346, 5, '#2a2a33'); disc(c, 376, 346, 5, '#2a2a33');
  poly(c, [[360, 358], [392, 366], [360, 370]], '#ff8c2b');
  rr(c, 326, 300, 68, 14, 4, '#d9566f');
  rr(c, 338, 270, 44, 34, 4, '#d9566f');
  // 눈송이
  c.fillStyle = '#ffffff';
  for (const [x, y, r] of [[40, 40, 5], [150, 100, 4], [300, 40, 6], [420, 120, 4], [720, 60, 5],
                           [610, 110, 4], [210, 200, 5], [740, 250, 4], [30, 250, 4]]) {
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
}

/* ============================================================
   더 어려움 (h6~h15) — 찾을 것 5 → 8개. 난이도 띠는 그대로 상(3)이고,
   개수가 늘수록 물건이 작아지고(54 → 44) 숨김 색이 바탕에 더 붙는다.
   바탕은 넓고 고른 면(벽·언덕·바다·행성)을 일부러 크게 둔다 —
   물건이 경계에 걸치지 않고 그 면 안에 통째로 묻히게.
   ============================================================ */

/* ── 장면 6: 농장 (5개) ─────────────────────────────────── */
function drawFarm(c) {
  sky(c, '#bfe6ff', '#eef9ff');
  sun(c, 90, 80, 32);
  cloud(c, 330, 70, 1.2);
  ground(c, 330, '#9fd98a', 30);
  ground(c, 420, '#86c96a', 10);
  // 헛간
  rr(c, 430, 170, 240, 230, 6, '#d9534f');
  poly(c, [[410, 184], [550, 90], [690, 184]], '#a63c3a');
  rr(c, 525, 196, 50, 44, 4, '#f6e3c6');
  rr(c, 510, 290, 80, 110, 4, '#f6e3c6');
  c.strokeStyle = '#a63c3a'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(514, 294); c.lineTo(586, 396); c.moveTo(586, 294); c.lineTo(514, 396); c.stroke();
  // 건초 더미
  rr(c, 70, 380, 180, 100, 18, '#f2c94c');
  c.strokeStyle = '#d9a92a'; c.lineWidth = 4;
  c.beginPath(); c.roundRect(70, 380, 180, 100, 18); c.stroke();
  // 연못
  ell(c, 330, 505, 120, 40, '#7cc4ea');
  // 울타리 (오른쪽 아래)
  c.strokeStyle = '#b07a4a'; c.lineWidth = 8; c.lineCap = 'round';
  c.beginPath();
  for (const x of [600, 650, 700, 750]) { c.moveTo(x, 450); c.lineTo(x, 520); }
  c.moveTo(590, 468); c.lineTo(760, 468); c.moveTo(590, 500); c.lineTo(760, 500);
  c.stroke();
}

/* ── 장면 7: 바닷가 (5개) ───────────────────────────────── */
function drawBeach(c) {
  sky(c, '#9fdcff', '#e9f8ff', 200);
  sun(c, 660, 76, 32);
  cloud(c, 420, 70, 1);
  c.fillStyle = '#4fb3e8'; c.fillRect(0, 196, 760, 140);
  c.fillStyle = '#f5dca0'; c.beginPath();
  c.moveTo(0, 330); c.quadraticCurveTo(200, 316, 380, 332); c.quadraticCurveTo(570, 348, 760, 328);
  c.lineTo(760, 560); c.lineTo(0, 560); c.closePath(); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 5;                  // 물거품
  c.beginPath();
  c.moveTo(0, 330); c.quadraticCurveTo(200, 316, 380, 332); c.quadraticCurveTo(570, 348, 760, 328);
  c.stroke();
  // 수건
  rr(c, 90, 400, 200, 110, 10, '#ff7a8a');
  rr(c, 90, 400, 24, 110, 6, '#ffffff');
  rr(c, 266, 400, 24, 110, 6, '#ffffff');
  // 모래성
  rr(c, 470, 380, 150, 100, 6, '#e8c27a');
  rr(c, 456, 336, 44, 64, 4, '#e8c27a');
  rr(c, 590, 336, 44, 64, 4, '#e8c27a');
  for (const x of [456, 476, 590, 610]) rr(c, x, 324, 14, 16, 2, '#e8c27a');
  poly(c, [[574, 480], [574, 450], [590, 438], [606, 450], [606, 480]], '#c99a4e');
  // 비치볼
  disc(c, 680, 470, 30, '#ffffff');
  c.fillStyle = '#ff6b6b'; c.beginPath(); c.moveTo(680, 470); c.arc(680, 470, 30, -1.2, 0.2); c.fill();
  c.fillStyle = '#4a90ff'; c.beginPath(); c.moveTo(680, 470); c.arc(680, 470, 30, 1.9, 3.3); c.fill();
  // 조개
  ell(c, 320, 400, 14, 10, '#ffc2a8');
  ell(c, 450, 372, 12, 8, '#ffd9b8');
}

/* ── 장면 8: 부엌 (6개) ─────────────────────────────────── */
function drawKitchen(c) {
  c.fillStyle = '#fde9c9'; c.fillRect(0, 0, 760, 560);
  // 창문
  rr(c, 70, 40, 200, 140, 10, '#ffffff');
  rr(c, 82, 52, 176, 116, 6, '#bfe6ff');
  c.fillStyle = '#ffffff'; c.fillRect(166, 52, 8, 116); c.fillRect(82, 106, 176, 8);
  // 찬장
  rr(c, 330, 30, 400, 140, 8, '#8fc6a0');
  c.strokeStyle = '#6aa57e'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(530, 36); c.lineTo(530, 164); c.stroke();
  disc(c, 516, 140, 6, '#6aa57e'); disc(c, 544, 140, 6, '#6aa57e');
  // 조리대 + 아래 수납장
  rr(c, 0, 300, 760, 26, 4, '#d9b48a');
  c.fillStyle = '#f3a65a'; c.fillRect(0, 326, 760, 194);
  c.strokeStyle = '#d4863a'; c.lineWidth = 4;
  c.beginPath();
  for (const x of [190, 380, 570]) { c.moveTo(x, 326); c.lineTo(x, 520); }
  c.stroke();
  for (const x of [176, 204, 366, 394, 556, 584]) disc(c, x, 350, 6, '#b8692a');
  c.fillStyle = '#c98f5a'; c.fillRect(0, 520, 760, 40);
  // 냄비
  rr(c, 560, 220, 130, 80, 14, '#e05a4f');
  rr(c, 546, 236, 18, 12, 4, '#b23a33'); rr(c, 686, 236, 18, 12, 4, '#b23a33');
  rr(c, 552, 210, 146, 14, 6, '#b23a33');
  // 도마
  rr(c, 380, 276, 120, 22, 6, '#c98f5a');
}

/* ── 장면 9: 사막 (6개) ─────────────────────────────────── */
function drawDesert(c) {
  sky(c, '#ffe2a8', '#fff6dc', 300);
  sun(c, 650, 86, 40);
  // 피라미드
  poly(c, [[420, 330], [560, 150], [700, 330]], '#d9a35a');
  poly(c, [[560, 150], [700, 330], [600, 330]], '#c48a45');
  ground(c, 300, '#f2c27a', 50);
  // 선인장
  rr(c, 132, 200, 64, 240, 30, '#5aa55a');
  rr(c, 80, 250, 40, 90, 20, '#5aa55a');
  rr(c, 100, 312, 40, 26, 10, '#5aa55a');
  rr(c, 208, 230, 40, 80, 20, '#5aa55a');
  rr(c, 190, 282, 36, 26, 10, '#5aa55a');
  ground(c, 400, '#e9ad5e', -24);
  // 돌멩이
  ell(c, 400, 520, 26, 14, '#b9a58a');
  ell(c, 690, 500, 20, 11, '#b9a58a');
}

/* ── 장면 10: 가을 숲 (6개) ─────────────────────────────── */
function drawAutumn(c) {
  sky(c, '#ffe9c7', '#fff8ec');
  ground(c, 380, '#d99a4e', 20);
  // 나무 줄기
  rr(c, 128, 230, 44, 180, 10, '#8a5a3a');
  rr(c, 538, 240, 44, 170, 10, '#8a5a3a');
  rr(c, 348, 290, 24, 110, 8, '#8a5a3a');
  // 잎
  disc(c, 90, 230, 60, '#f39c3d'); disc(c, 220, 230, 64, '#f39c3d'); disc(c, 150, 180, 90, '#f39c3d');
  disc(c, 500, 220, 60, '#e2563f'); disc(c, 630, 220, 64, '#e2563f'); disc(c, 560, 170, 95, '#e2563f');
  disc(c, 360, 250, 62, '#f6c343');
  // 낙엽 더미
  ell(c, 250, 470, 110, 40, '#c9502f');
  ell(c, 620, 480, 120, 44, '#f0b040');
  // 떨어지는 잎
  for (const [x, y, r, f] of [[300, 140, 0.6, '#f39c3d'], [460, 330, -0.5, '#e2563f'],
                              [700, 360, 0.4, '#f6c343'], [60, 330, -0.3, '#e2563f']])
    ell(c, x, y, 12, 6, f, r);
}

/* ── 장면 11: 내 방 (7개) ───────────────────────────────── */
function drawRoom(c) {
  c.fillStyle = '#d9ecff'; c.fillRect(0, 0, 760, 380);
  c.fillStyle = '#e8c79a'; c.fillRect(0, 380, 760, 180);
  // 액자
  rr(c, 140, 60, 120, 90, 6, '#ffffff');
  rr(c, 150, 70, 100, 70, 4, '#bfe8c3');
  // 창문 + 커튼
  rr(c, 420, 60, 170, 140, 10, '#ffffff');
  rr(c, 432, 72, 146, 116, 6, '#a9dcff');
  c.fillStyle = '#ffffff'; c.fillRect(501, 72, 8, 116); c.fillRect(432, 126, 146, 8);
  rr(c, 395, 50, 40, 170, 8, '#ffd36b'); rr(c, 575, 50, 40, 170, 8, '#ffd36b');
  // 침대
  rr(c, 20, 190, 36, 210, 10, '#a77a52');
  rr(c, 30, 300, 300, 100, 12, '#a77a52');
  rr(c, 40, 260, 290, 90, 16, '#7fb5e8');
  ell(c, 100, 262, 50, 24, '#ffffff');
  // 서랍장
  rr(c, 630, 180, 120, 220, 8, '#f6a5c0');
  c.strokeStyle = '#d97f9e'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(636, 253); c.lineTo(744, 253); c.moveTo(636, 326); c.lineTo(744, 326); c.stroke();
  for (const y of [188, 260, 333]) rr(c, 675, y, 30, 6, 3, '#d97f9e');
  // 깔개 · 공
  ell(c, 380, 480, 200, 56, '#ffb3c1');
  disc(c, 600, 420, 24, '#ff6b6b');
  disc(c, 592, 412, 7, '#ff9a9a');
}

/* ── 장면 12: 우주 (7개) ────────────────────────────────── */
function drawSpace(c) {
  c.fillStyle = '#22285a'; c.fillRect(0, 0, 760, 560);
  for (const [x, y, r] of [[40, 40, 3], [120, 120, 2], [240, 60, 3], [520, 40, 2], [720, 60, 3],
                           [380, 220, 2], [700, 300, 2], [560, 330, 3], [40, 200, 2], [330, 520, 3],
                           [740, 540, 2], [470, 180, 2]])
    disc(c, x, y, r, '#fff4c2');
  // 큰 행성
  disc(c, 170, 400, 150, '#f08a5d');
  for (const [x, y, r] of [[230, 300, 16], [80, 470, 20], [280, 390, 12]]) disc(c, x, y, r, '#d8714a');
  // 파란 행성
  disc(c, 590, 160, 90, '#7ec8e3');
  for (const [x, y, r] of [[645, 110, 14], [540, 205, 12]]) disc(c, x, y, r, '#5fb0cf');
  // 달
  disc(c, 370, 90, 52, '#d8d8e8');
  // 로켓
  poly(c, [[430, 420], [400, 480], [430, 470]], '#e05a4f');
  poly(c, [[510, 420], [540, 480], [510, 470]], '#e05a4f');
  poly(c, [[448, 470], [470, 520], [492, 470]], '#ffb347');
  rr(c, 430, 290, 80, 180, 40, '#f2f2f2');
  disc(c, 470, 335, 18, '#7ec8e3');
}

/* ── 장면 13: 정글 (7개) ────────────────────────────────── */
function drawJungle(c) {
  c.fillStyle = '#d4f1c0'; c.fillRect(0, 0, 760, 560);
  for (let x = 0; x <= 770; x += 110) disc(c, x, 40, 90, '#7cc964');
  ground(c, 420, '#6fb04a', 10);
  ell(c, 380, 550, 420, 45, '#5ab4d6');
  // 나무
  rr(c, 560, 150, 60, 290, 14, '#8a5a3a');
  // 덩굴
  c.strokeStyle = '#4f9a3c'; c.lineWidth = 5; c.lineCap = 'round';
  for (const x0 of [490, 720]) {
    c.beginPath(); c.moveTo(x0, 100);
    for (let y = 100; y < 300; y += 40) c.quadraticCurveTo(x0 + ((y / 40) % 2 ? 10 : -10), y + 20, x0, y + 40);
    c.stroke();
  }
  // 큰 잎
  ell(c, 140, 300, 120, 46, '#3f9a4a', -0.5);
  ell(c, 260, 250, 110, 40, '#3f9a4a', 0.6);
  ell(c, 690, 380, 90, 34, '#2f8a40', -0.4);
  // 꽃
  for (const [x, y] of [[90, 440], [330, 430], [700, 450]]) {
    for (let k = 0; k < 5; k++) disc(c, x + Math.cos(k * 1.257) * 10, y + Math.sin(k * 1.257) * 10, 8, '#ff5e6c');
    disc(c, x, y, 5, '#ffd23f');
  }
}

/* ── 장면 14: 성 (8개) ──────────────────────────────────── */
function drawCastle(c) {
  sky(c, '#c9e6ff', '#f0f8ff');
  cloud(c, 380, 60, 1);
  ground(c, 420, '#8fcf6c', 20);
  c.fillStyle = '#6bb7e0'; c.fillRect(0, 490, 760, 70);
  // 가운데 벽 + 톱니
  rr(c, 170, 220, 420, 250, 0, '#c9c3d6');
  for (let x = 230; x < 530; x += 50) rr(c, x, 196, 30, 28, 2, '#c9c3d6');
  rr(c, 365, 236, 30, 40, 15, '#5b5170');
  // 탑
  for (const x of [120, 530]) {
    rr(c, x, 150, 110, 320, 0, '#b8b1c9');
    poly(c, [[x - 10, 155], [x + 55, 50], [x + 120, 155]], '#5a7fd6');
    c.strokeStyle = '#7a6a5a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 55, 50); c.lineTo(x + 55, 22); c.stroke();
    poly(c, [[x + 55, 22], [x + 82, 30], [x + 55, 38]], '#ff6b6b');
  }
  rr(c, 160, 320, 30, 40, 15, '#5b5170');
  rr(c, 570, 260, 30, 40, 15, '#5b5170');
  // 성문 + 다리
  c.fillStyle = '#6b4a32'; c.beginPath();
  c.moveTo(330, 470); c.lineTo(330, 390); c.arc(380, 390, 50, Math.PI, 0); c.lineTo(430, 470); c.closePath(); c.fill();
  c.fillStyle = '#8a6a4a'; c.fillRect(330, 470, 100, 90);
}

/* ── 장면 15: 남극 (8개) ────────────────────────────────── */
function penguin(c, x, y) {
  ell(c, x, y, 22, 32, '#2a2f3a');
  ell(c, x, y + 6, 15, 24, '#ffffff');
  disc(c, x - 6, y - 16, 3, '#2a2f3a'); disc(c, x + 6, y - 16, 3, '#2a2f3a');
  poly(c, [[x - 5, y - 10], [x + 5, y - 10], [x, y - 3]], '#ff9f43');
  ell(c, x - 9, y + 32, 8, 4, '#ff9f43'); ell(c, x + 9, y + 32, 8, 4, '#ff9f43');
}
function drawPolar(c) {
  sky(c, '#bfe3ff', '#eef8ff', 300);
  c.fillStyle = '#3f8fd0'; c.fillRect(0, 300, 760, 260);
  // 빙산 둘
  poly(c, [[0, 300], [40, 140], [120, 90], [200, 160], [260, 300]], '#eef6fc');
  poly(c, [[120, 90], [200, 160], [260, 300], [150, 300]], '#d3e6f4');
  poly(c, [[520, 300], [580, 170], [660, 120], [740, 200], [780, 300]], '#eef6fc');
  poly(c, [[660, 120], [740, 200], [780, 300], [680, 300]], '#d3e6f4');
  // 물결
  c.strokeStyle = '#6aaee0'; c.lineWidth = 4; c.lineCap = 'round';
  for (const [x, y] of [[300, 340], [460, 360], [240, 410]]) {
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 15, y - 8, x + 30, y); c.stroke();
  }
  // 얼음판 + 펭귄
  ell(c, 380, 470, 240, 60, '#f4f9fd');
  penguin(c, 380, 430);
}

/* ============================================================
   아주 어려움 (h16·h17, 띠 4) — 북적이는 그림 속에서 찾기.
   바탕을 물건으로 빽빽하게 채우고(crowd), 찾을 물건은 **제 색 그대로**
   그 사이 한 칸에 섞는다. 묻는 게 아니라 "많아서" 안 보이는 그림이다.
   - 군중은 격자 칸마다 하나씩, 조금씩 흔들고 기울여 놓는다(씨앗 난수 —
     열 때마다 같은 그림). 찾을 물건 칸은 비워 두므로 물건이 꼭 한 칸만 차지한다
     — 빈 구멍도, 겹친 자리도 없어서 자리로는 티가 안 난다.
   - 군중에는 찾을 물건과 **같은 모양을 넣지 않는다** (진짜를 짚고 "왜 안 돼").
     색은 군중이 아무 색이나 입어서 찾을 물건의 제 색이 단서가 되지도 않는다.
   - 칸이 붙어 있어 판정 여유를 줄인다(level.tol 10 — 옆 칸을 짚으면 안 된다).
   ============================================================ */
const CROWD_COLORS = ['#ff6b6b', '#ffd23f', '#4a90ff', '#7fd18a', '#c58bf2',
                      '#ff9f43', '#ff7aa8', '#5fd3c9', '#f4f4f4', '#a0785a'];
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* 군중에만 섞는 작은 장난감 (OBJ 에 없는 모양 — 찾을 것과 겹칠 일이 없다) */
function toy(c, kind, x, y, s, rot, f) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.strokeStyle = '#3a2e22'; c.lineWidth = 3; c.lineJoin = 'round';
  const h = s / 2;
  if (kind === 'ball') {
    c.fillStyle = f; c.beginPath(); c.arc(0, 0, h * 0.8, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-h * 0.8, 0); c.quadraticCurveTo(0, -h * 0.5, h * 0.8, 0); c.stroke();
  } else if (kind === 'block') {
    c.fillStyle = f; c.beginPath(); c.roundRect(-h * 0.7, -h * 0.7, h * 1.4, h * 1.4, 5); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, h * 0.25, 0, TAU); c.fill();
  } else {                                                // flag
    c.beginPath(); c.moveTo(-h * 0.5, h * 0.8); c.lineTo(-h * 0.5, -h * 0.8); c.stroke();
    c.fillStyle = f; c.beginPath();
    c.moveTo(-h * 0.5, -h * 0.8); c.lineTo(h * 0.8, -h * 0.4); c.lineTo(-h * 0.5, 0); c.closePath();
    c.fill(); c.stroke();
  }
  c.restore();
}
/** cells 의 칸마다 물건 하나. 찾을 물건이 앉은 칸(10 안)은 비운다. */
function crowd(c, L, cells, seed) {
  const R = rng(seed);
  const hide = new Set(L?.items.map(it => it.kind) ?? []);
  const kinds = OBJ_IDS.filter(k => !hide.has(k));
  for (const [x, y] of cells) {
    // 난수는 칸마다 늘 같은 개수만큼 쓴다 — 빈 칸이 있어도 나머지 그림이 그대로다
    const r1 = R(), r2 = R(), r3 = R(), r4 = R(), r5 = R(), r6 = R();
    if (L?.items.some(it => Math.hypot(it.x - x, it.y - y) < 10)) continue;
    const s = 34 + r1 * 8, rot = (r2 - 0.5) * 1.2;
    const jx = (r3 - 0.5) * 12, jy = (r4 - 0.5) * 10;
    const f = CROWD_COLORS[Math.floor(r5 * CROWD_COLORS.length)];
    if (r6 < 0.28) toy(c, ['ball', 'block', 'flag'][Math.floor(r6 / 0.28 * 3)], x + jx, y + jy, s, rot, f);
    else paint(c, { kind: kinds[Math.floor(r6 * 7919) % kinds.length], x: x + jx, y: y + jy,
                    s, rot, fill: f, ink: '#3a2e22', lw: 3 });
  }
}
const gridCells = (xs, ys) => ys.flatMap(y => xs.map(x => [x, y]));
const COLS = [...Array(14)].map((_, i) => 34 + 52 * i);

/* ── 장면 16: 장난감 방 (8개) ───────────────────────────── */
function drawToyroom(c, L) {
  c.fillStyle = '#ffe9c4'; c.fillRect(0, 0, 760, 120);
  c.fillStyle = '#f2d3a3'; c.fillRect(0, 120, 760, 440);
  c.strokeStyle = '#e4c08c'; c.lineWidth = 2;
  c.beginPath();
  for (let y = 170; y < 560; y += 50) { c.moveTo(0, y); c.lineTo(760, y); }
  c.stroke();
  ell(c, 380, 340, 330, 190, '#fbe3e8');
  // 창문 · 깃발 줄
  rr(c, 300, 14, 160, 92, 8, '#ffffff');
  rr(c, 310, 24, 140, 72, 4, '#bfe6ff');
  c.strokeStyle = '#b07a4a'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(140, 60, 280, 18);
  c.moveTo(480, 18); c.quadraticCurveTo(620, 60, 760, 18); c.stroke();
  [[30, 24], [80, 34], [130, 39], [180, 37], [230, 28], [510, 24], [560, 34], [610, 39],
   [660, 37], [710, 28]].forEach(([x, y], k) =>
    poly(c, [[x - 14, y], [x + 14, y + 2], [x, y + 26]], CROWD_COLORS[k % 8]));
  crowd(c, L, gridCells(COLS, [150, 200, 250, 300, 350, 400, 450, 500]), 1601);
}

/* ── 장면 17: 시장 (8개) ────────────────────────────────── */
function drawMarket(c, L) {
  sky(c, '#bfe6ff', '#eef9ff', 60);
  const AWN = [['#ff6b6b', '#ffffff'], ['#5fbf6a', '#ffffff'], ['#4a90ff', '#ffffff']];
  for (let t = 0; t < 3; t++) {
    const top = 52 + 170 * t;
    c.fillStyle = '#d9a86c'; c.fillRect(0, top + 48, 760, 122);       // 가판대
    c.fillStyle = '#c4904f'; c.fillRect(0, top + 160, 760, 10);
    for (let k = 0; k < 19; k++) {                                     // 줄무늬 차양
      c.fillStyle = AWN[t][k % 2];
      c.beginPath();
      c.moveTo(k * 40, top); c.lineTo(k * 40 + 40, top); c.lineTo(k * 40 + 40, top + 38);
      c.arc(k * 40 + 20, top + 38, 20, 0, Math.PI); c.closePath(); c.fill();
    }
  }
  crowd(c, L, gridCells(COLS, [138, 190, 308, 360, 478, 530]), 1702);
}

/* ── 북적이는 그림, 한 단계 쉬운 판 (h18·h19, 띠 3) ─────────
   아주 어려움의 60% 쯤: 군중 칸이 60% 남짓(칸 사이가 넓다) · 찾을 것 6개 ·
   크기 44(아주 어려움 38) · 판정 여유 14. 순서는 h15 다음, 아주 어려움 앞이다. */
const PIC_COLS = [...Array(11)].map((_, i) => 40 + 66 * i);
const SHOP_COLS = [...Array(9)].map((_, i) => 50 + 82 * i);

/* ── 장면 18: 소풍 (6개) ────────────────────────────────── */
function drawPicnic(c, L) {
  sky(c, '#bfe6ff', '#eef9ff', 120);
  sun(c, 690, 52, 26);
  cloud(c, 160, 50, 0.9);
  c.fillStyle = '#9fd98a'; c.fillRect(0, 112, 760, 448);
  for (const x of [330, 470]) { rr(c, x - 7, 70, 14, 50, 4, '#9a6a43'); disc(c, x, 64, 34, '#5fb55a'); }
  rr(c, 18, 136, 724, 412, 18, '#ffb3b3');                            // 돗자리 (체크무늬)
  c.fillStyle = '#ffffff';
  for (let y = 136, r = 0; y < 548; y += 46, r++)
    for (let x = 18 + (r % 2) * 46; x < 742; x += 92) c.fillRect(x, y, 46, Math.min(46, 548 - y));
  crowd(c, L, gridCells(PIC_COLS, [170, 235, 300, 365, 430, 495]), 1803);
}

/* ── 장면 19: 선물 가게 (6개) ───────────────────────────── */
function drawGiftShop(c, L) {
  c.fillStyle = '#fff1d6'; c.fillRect(0, 0, 760, 560);
  for (let t = 0; t < 3; t++) {
    const top = 40 + 172 * t;
    rr(c, 14, top + 8, 732, 134, 10, '#ffe2bf');
    rr(c, 6, top + 140, 748, 14, 4, '#c48a4f');
  }
  c.strokeStyle = '#e8a0b4'; c.lineWidth = 2;                         // 위 리본 줄
  c.beginPath(); c.moveTo(0, 14); c.quadraticCurveTo(380, 44, 760, 14); c.stroke();
  for (let k = 0; k < 9; k++) disc(c, 40 + k * 85, 14 + 30 * (1 - ((k * 85 + 40 - 380) / 380) ** 2) * 0.5, 6,
                                   CROWD_COLORS[k % 8]);
  crowd(c, L, gridCells(SHOP_COLS, [90, 148, 262, 320, 434, 492]), 1904);
}

/* ── 북적이는 그림, 첫걸음 (h20·h21, 띠 2) ─────────────────
   찾을 것 4개 · 크기 52 · 군중 26~34개(칸 사이가 아주 넓다) · 판정 여유 20.
   북적이는 그림 갈래의 맨 앞이다 (목록 순서: h15 → h20·h21 → h18·h19 → h16·h17). */
const LINE_COLS = [...Array(9)].map((_, i) => 60 + 80 * i);
const DESK_COLS = [...Array(7)].map((_, i) => 70 + 103 * i);

/* ── 장면 20: 빨랫줄 (4개) — 줄마다 집게로 집어 걸었다 ── */
function drawClothesline(c, L) {
  sky(c, '#bfe6ff', '#eef9ff');
  sun(c, 700, 50, 24);
  ground(c, 520, '#9fd98a', 0);
  rr(c, 10, 60, 16, 470, 6, '#9a6a43'); rr(c, 734, 60, 16, 470, 6, '#9a6a43');
  for (const y of [96, 256, 416]) {
    c.strokeStyle = '#7a6a5a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(18, y); c.lineTo(742, y); c.stroke();
    for (const x of LINE_COLS) rr(c, x - 4, y - 8, 8, 22, 3, '#ffd36b');   // 빨래집게
  }
  crowd(c, L, gridCells(LINE_COLS, [136, 296, 456]), 2005);
}

/* ── 장면 21: 책상 위 (4개) ─────────────────────────────── */
function drawDesk(c, L) {
  c.fillStyle = '#c98f5a'; c.fillRect(0, 0, 760, 560);
  rr(c, 16, 16, 728, 528, 18, '#e3b07a');
  c.strokeStyle = '#d29d66'; c.lineWidth = 3;                         // 나뭇결
  c.beginPath();
  for (const y of [120, 240, 330, 450]) { c.moveTo(30, y); c.bezierCurveTo(250, y - 14, 500, y + 14, 730, y); }
  c.stroke();
  rr(c, 230, 130, 300, 300, 6, '#fffdf6');                            // 도화지
  crowd(c, L, gridCells(DESK_COLS, [80, 180, 280, 380, 480]), 2106);
}

const SCENES = {
  forest: { name: '숲속',       draw: drawForest },
  sea:    { name: '바닷속',     draw: drawSea },
  camp:   { name: '밤 캠핑',    draw: drawCamp },
  garden: { name: '꽃밭',       draw: drawGarden },
  snow:   { name: '눈 마을',     draw: drawSnow },
  farm:    { name: '농장',   draw: drawFarm },
  beach:   { name: '바닷가', draw: drawBeach },
  kitchen: { name: '부엌',   draw: drawKitchen },
  desert:  { name: '사막',   draw: drawDesert },
  autumn:  { name: '가을 숲', draw: drawAutumn },
  room:    { name: '내 방',   draw: drawRoom },
  space:   { name: '우주',   draw: drawSpace },
  jungle:  { name: '정글',   draw: drawJungle },
  castle:  { name: '성',     draw: drawCastle },
  polar:   { name: '남극',   draw: drawPolar },
  toyroom: { name: '장난감 방', draw: drawToyroom },
  market:  { name: '시장',   draw: drawMarket },
  picnic:  { name: '소풍',   draw: drawPicnic },
  gift:    { name: '선물 가게', draw: drawGiftShop },
  line:    { name: '빨랫줄', draw: drawClothesline },
  desk:    { name: '책상',   draw: drawDesk }
};

/* 문제 21개. items 의 fill/ink 가 곧 "얼마나 묻혔나" 다.
   bg 는 그 물건이 앉은 자리의 바탕색 — 자가 점검이 숨김 색과 비교한다
   (fill 이 null 인 물건은 바탕이 그라데이션이라 잴 수 없어 뺀다). */
export const LEVELS = [
  { id: 'h1', scene: 'forest', hard: 1, items: [
    { kind: 'heart',    x: 196, y: 196, s: 86, rot: -0.15, fill: '#6cbf63', ink: '#2f7a33', bg: '#5fb55a' },
    { kind: 'fish',     x: 208, y: 50,  s: 74, rot: 0.1,   fill: '#ffffff', ink: '#8fb0c8', bg: '#ffffff' },
    { kind: 'umbrella', x: 624, y: 414, s: 84, rot: 0.25,  fill: '#58b062', ink: '#2a6e35', bg: '#4fa85a' }
  ] },
  { id: 'h2', scene: 'sea', hard: 1, items: [
    { kind: 'key',    x: 124, y: 472, s: 84, rot: -0.4, fill: '#9aa3b3', ink: '#545d6e', bg: '#8d97a8' },
    { kind: 'banana', x: 360, y: 520, s: 72, rot: 0.3,  fill: '#f6dd9f', ink: '#b8913f', bg: '#f2d79a' },
    { kind: 'cup',    x: 140, y: 250, s: 76, rot: 0.15, fill: null,      ink: '#c8eefb' },
    { kind: 'bell',   x: 452, y: 440, s: 66, rot: -0.2, fill: '#ff96a9', ink: '#c94861', bg: '#ff8fa3' }
  ] },
  { id: 'h3', scene: 'camp', hard: 2, items: [
    { kind: 'sock',   x: 314, y: 404, s: 66, rot: 0.4,  fill: '#f2903f', ink: '#c4621f', bg: '#f08a3c' },
    { kind: 'pencil', x: 82,  y: 330, s: 72, rot: 1.2,  fill: '#33623f', ink: '#6c9a76', bg: '#2e5a3e' },
    { kind: 'apple',  x: 190, y: 300, s: 64, rot: -0.3, fill: '#30396a', ink: '#6a77b0', bg: '#2d3866' },
    { kind: 'bone',   x: 690, y: 520, s: 68, rot: 0.5,  fill: '#41704f', ink: '#6f9e79', bg: '#3c6a4a' }
  ] },
  { id: 'h4', scene: 'garden', hard: 2, items: [
    { kind: 'spoon',   x: 202, y: 322, s: 62, rot: 0,    fill: '#ffffff', ink: '#c8c0b0', bg: '#ffffff', narrow: true },
    { kind: 'glasses', x: 562, y: 92,  s: 70, rot: 0.15, fill: '#ffffff', ink: '#b8cfe0', bg: '#ffffff' },
    { kind: 'hat',     x: 118, y: 418, s: 62, rot: -0.5, fill: '#55ad5f', ink: '#2f7a3c', bg: '#4fa85a' },
    { kind: 'book',    x: 530, y: 500, s: 62, rot: 0.3,  fill: '#e9d3a4', ink: '#b59a5f', bg: '#e6cf9e' },
    { kind: 'candy',   x: 240, y: 230, s: 60, rot: -0.35, fill: null,    ink: '#9ecfe8' }
  ] },
  { id: 'h5', scene: 'snow', hard: 3, items: [
    { kind: 'icecream',  x: 360, y: 460, s: 58, rot: 0.6,  fill: '#ffffff', ink: '#cbd8e6', bg: '#ffffff' },
    { kind: 'ring',      x: 512, y: 366, s: 46, rot: -0.3, fill: '#e9ab80', ink: '#c08058', bg: '#e7a77a' },
    { kind: 'butterfly', x: 88,  y: 358, s: 56, rot: 0.5,  fill: '#43825a', ink: '#2a5c3d', bg: '#3f7d56' },
    { kind: 'balloon',   x: 330, y: 150, s: 58, rot: -0.4, fill: null,      ink: '#f4f9fe' },
    { kind: 'mushroom',  x: 640, y: 470, s: 56, rot: -0.25, fill: '#f7fbff', ink: '#d0dceb', bg: '#f7fbff' }
  ] },
  /* ── 더 어려움: 5 → 8개 ── */
  { id: 'h6', scene: 'farm', hard: 3, items: [
    { kind: 'bone',    x: 630, y: 240, s: 56, rot: -0.3, fill: '#dd5a55', ink: '#a93a37', bg: '#d9534f' },
    { kind: 'key',     x: 468, y: 340, s: 54, rot: 0.5,  fill: '#d6514d', ink: '#a03632', bg: '#d9534f' },
    { kind: 'banana',  x: 160, y: 430, s: 56, rot: 0.2,  fill: '#f4cd55', ink: '#c49a22', bg: '#f2c94c' },
    { kind: 'spoon',   x: 330, y: 505, s: 50, rot: 1.35, fill: '#80c7ec', ink: '#4a97c4', bg: '#7cc4ea' },
    { kind: 'balloon', x: 240, y: 132, s: 56, rot: -0.2, fill: null,      ink: '#a9d3ee' }
  ] },
  { id: 'h7', scene: 'beach', hard: 3, items: [
    { kind: 'book',     x: 190, y: 455, s: 54, rot: -0.2, fill: '#ff7f8e', ink: '#d9506a', bg: '#ff7a8a' },
    { kind: 'cup',      x: 520, y: 430, s: 52, rot: 0.25, fill: '#ebc580', ink: '#b88f45', bg: '#e8c27a' },
    { kind: 'umbrella', x: 300, y: 262, s: 54, rot: 0.3,  fill: '#53b6e9', ink: '#2f8cc4', bg: '#4fb3e8' },
    { kind: 'star',     x: 200, y: 100, s: 54, rot: 0.2,  fill: null,      ink: '#e6f6ff' },
    { kind: 'sock',     x: 380, y: 505, s: 52, rot: -0.4, fill: '#f7dfa6', ink: '#c9a75e', bg: '#f5dca0' }
  ] },
  { id: 'h8', scene: 'kitchen', hard: 3, items: [
    { kind: 'pencil',  x: 425, y: 100, s: 52, rot: 0.3,  fill: '#93c9a3', ink: '#5e9a70', bg: '#8fc6a0' },
    { kind: 'candy',   x: 630, y: 96,  s: 50, rot: 0.4,  fill: '#93c9a3', ink: '#5e9a70', bg: '#8fc6a0' },
    { kind: 'heart',   x: 625, y: 262, s: 46, rot: 0.2,  fill: '#e3605a', ink: '#b23a33', bg: '#e05a4f' },
    { kind: 'glasses', x: 190, y: 240, s: 52, rot: -0.15, fill: '#fdeccf', ink: '#d4b48a', bg: '#fde9c9' },
    { kind: 'apple',   x: 95,  y: 440, s: 52, rot: 0.3,  fill: '#f5aa60', ink: '#c97a2e', bg: '#f3a65a' },
    { kind: 'bell',    x: 475, y: 450, s: 50, rot: -0.3, fill: '#f5aa60', ink: '#c97a2e', bg: '#f3a65a' }
  ] },
  { id: 'h9', scene: 'desert', hard: 3, items: [
    { kind: 'carrot', x: 164, y: 330, s: 48, rot: 0.1,  fill: '#5ea95e', ink: '#3a7a3c', bg: '#5aa55a' },
    { kind: 'bone',   x: 310, y: 335, s: 50, rot: -0.2, fill: '#f4c680', ink: '#c9964a', bg: '#f2c27a' },
    { kind: 'key',    x: 548, y: 238, s: 44, rot: -0.5, fill: '#dca85f', ink: '#a87532', bg: '#d9a35a' },
    { kind: 'spoon',  x: 180, y: 490, s: 50, rot: -0.9, fill: '#ecb266', ink: '#b77a2c', bg: '#e9ad5e' },
    { kind: 'hat',    x: 560, y: 470, s: 50, rot: 0.3,  fill: '#ecb266', ink: '#b77a2c', bg: '#e9ad5e' },
    { kind: 'moon',   x: 330, y: 120, s: 54, rot: 0.3,  fill: null,      ink: '#f3cf86' }
  ] },
  { id: 'h10', scene: 'autumn', hard: 3, items: [
    { kind: 'apple',     x: 150, y: 160, s: 50, rot: 0.3,  fill: '#f5a145', ink: '#c4701e', bg: '#f39c3d' },
    { kind: 'umbrella',  x: 565, y: 160, s: 50, rot: -0.3, fill: '#e55d47', ink: '#a8331f', bg: '#e2563f' },
    { kind: 'bell',      x: 360, y: 245, s: 46, rot: 0.2,  fill: '#f7c84d', ink: '#c99a1c', bg: '#f6c343' },
    { kind: 'sock',      x: 440, y: 440, s: 48, rot: 0.5,  fill: '#dc9f55', ink: '#a86c26', bg: '#d99a4e' },
    { kind: 'bone',      x: 250, y: 470, s: 50, rot: 0.1,  fill: '#cc5634', ink: '#94351b', bg: '#c9502f' },
    { kind: 'butterfly', x: 360, y: 80,  s: 50, rot: 0.2,  fill: null,      ink: '#ecc996' }
  ] },
  { id: 'h11', scene: 'room', hard: 3, items: [
    { kind: 'balloon',  x: 330, y: 130, s: 50, rot: 0.2,  fill: '#dcedff', ink: '#a8c8e6', bg: '#d9ecff' },
    { kind: 'fish',     x: 195, y: 305, s: 48, rot: 0.1,  fill: '#83b8ea', ink: '#4f88c0', bg: '#7fb5e8' },
    { kind: 'mushroom', x: 200, y: 105, s: 44, rot: 0.2,  fill: '#c3eac7', ink: '#8cc096', bg: '#bfe8c3' },
    { kind: 'key',      x: 690, y: 292, s: 46, rot: 0.2,  fill: '#f7a9c3', ink: '#c9708f', bg: '#f6a5c0' },
    { kind: 'star',     x: 400, y: 480, s: 50, rot: 0.3,  fill: '#ffb8c5', ink: '#e57f95', bg: '#ffb3c1' },
    { kind: 'sock',     x: 90,  y: 480, s: 48, rot: -0.3, fill: '#ebcb9f', ink: '#b9935e', bg: '#e8c79a' },
    { kind: 'cup',      x: 700, y: 480, s: 48, rot: 0.2,  fill: '#ebcb9f', ink: '#b9935e', bg: '#e8c79a' }
  ] },
  { id: 'h12', scene: 'space', hard: 3, items: [
    { kind: 'heart',  x: 300, y: 240, s: 46, rot: 0.3,  fill: '#262c60', ink: '#4c55a0', bg: '#22285a' },
    { kind: 'apple',  x: 140, y: 380, s: 50, rot: -0.2, fill: '#f2905f', ink: '#c4623a', bg: '#f08a5d' },
    { kind: 'ring',   x: 220, y: 470, s: 46, rot: 0.4,  fill: '#f2905f', ink: '#c4623a', bg: '#f08a5d' },
    { kind: 'cup',    x: 590, y: 165, s: 48, rot: 0.2,  fill: '#82cbe5', ink: '#4f9cbc', bg: '#7ec8e3' },
    { kind: 'pencil', x: 470, y: 400, s: 44, rot: 1.57, fill: '#f6f6f6', ink: '#c8c8d4', bg: '#f2f2f2' },
    { kind: 'bell',   x: 370, y: 92,  s: 46, rot: -0.2, fill: '#dcdcec', ink: '#a8a8c0', bg: '#d8d8e8' },
    { kind: 'banana', x: 680, y: 440, s: 48, rot: 0.5,  fill: '#262c60', ink: '#4c55a0', bg: '#22285a' }
  ] },
  { id: 'h13', scene: 'jungle', hard: 3, items: [
    { kind: 'banana',    x: 140, y: 300, s: 46, rot: -0.5,  fill: '#43a04f', ink: '#2a7636', bg: '#3f9a4a' },
    { kind: 'carrot',    x: 265, y: 250, s: 44, rot: -0.97, fill: '#43a04f', ink: '#2a7636', bg: '#3f9a4a' },
    { kind: 'pencil',    x: 590, y: 330, s: 46, rot: 1.5,   fill: '#8f5f3e', ink: '#5e3a22', bg: '#8a5a3a' },
    { kind: 'hat',       x: 330, y: 52,  s: 50, rot: 0.2,   fill: '#80cc68', ink: '#4f9a3c', bg: '#7cc964' },
    { kind: 'sock',      x: 430, y: 455, s: 44, rot: 0.4,   fill: '#74b44f', ink: '#4a8030', bg: '#6fb04a' },
    { kind: 'fish',      x: 250, y: 535, s: 44, rot: 0.1,   fill: '#5eb8d9', ink: '#2f86ab', bg: '#5ab4d6' },
    { kind: 'butterfly', x: 410, y: 200, s: 48, rot: -0.2,  fill: '#d8f3c5', ink: '#9ccc86', bg: '#d4f1c0' }
  ] },
  { id: 'h14', scene: 'castle', hard: 3, items: [
    { kind: 'key',      x: 280, y: 300, s: 44, rot: 0.3,  fill: '#ccc6d9', ink: '#9a93ad', bg: '#c9c3d6' },
    { kind: 'spoon',    x: 470, y: 330, s: 44, rot: -1.1, fill: '#ccc6d9', ink: '#9a93ad', bg: '#c9c3d6' },
    { kind: 'bone',     x: 270, y: 420, s: 44, rot: 0.1,  fill: '#ccc6d9', ink: '#9a93ad', bg: '#c9c3d6' },
    { kind: 'candy',    x: 175, y: 240, s: 42, rot: 0.5,  fill: '#bbb4cc', ink: '#8d86a3', bg: '#b8b1c9' },
    { kind: 'bell',     x: 585, y: 380, s: 44, rot: -0.2, fill: '#bbb4cc', ink: '#8d86a3', bg: '#b8b1c9' },
    { kind: 'heart',    x: 175, y: 122, s: 40, rot: 0.1,  fill: '#5e83d9', ink: '#3a5aa8', bg: '#5a7fd6' },
    { kind: 'mushroom', x: 690, y: 455, s: 44, rot: 0.2,  fill: '#93d170', ink: '#5e9c40', bg: '#8fcf6c' },
    { kind: 'sock',     x: 150, y: 525, s: 44, rot: 0.6,  fill: '#70bbe2', ink: '#3f8ab5', bg: '#6bb7e0' }
  ] },
  { id: 'h15', scene: 'polar', hard: 3, items: [
    { kind: 'star',     x: 80,  y: 225, s: 44, rot: 0.2,  fill: '#f0f7fd', ink: '#b8d2e6', bg: '#eef6fc' },
    { kind: 'apple',    x: 195, y: 250, s: 42, rot: -0.3, fill: '#d6e8f5', ink: '#9fbfd8', bg: '#d3e6f4' },
    { kind: 'glasses',  x: 605, y: 245, s: 46, rot: 0.2,  fill: '#f0f7fd', ink: '#b8d2e6', bg: '#eef6fc' },
    { kind: 'umbrella', x: 90,  y: 400, s: 46, rot: -0.3, fill: '#4393d3', ink: '#2a6aa5', bg: '#3f8fd0' },
    { kind: 'balloon',  x: 690, y: 410, s: 46, rot: 0.2,  fill: '#4393d3', ink: '#2a6aa5', bg: '#3f8fd0' },
    { kind: 'cup',      x: 290, y: 475, s: 44, rot: 0.2,  fill: '#f6fafd', ink: '#c2d6e6', bg: '#f4f9fd' },
    { kind: 'book',     x: 480, y: 480, s: 44, rot: -0.2, fill: '#f6fafd', ink: '#c2d6e6', bg: '#f4f9fd' },
    { kind: 'moon',     x: 380, y: 110, s: 48, rot: 0.3,  fill: null,      ink: '#a9d0ee' }
  ] },
  /* ── 북적이는 그림, 첫걸음 (찾을 것 4 · 군중 26~34) ── */
  { id: 'h20', scene: 'line', hard: 2, tol: 20, items: [
    { kind: 'sock', x: 220, y: 136, s: 52, rot: 0.1 },
    { kind: 'glasses', x: 540, y: 296, s: 52, rot: -0.1 },
    { kind: 'umbrella', x: 140, y: 456, s: 52, rot: 0.15 },
    { kind: 'star', x: 620, y: 456, s: 52, rot: -0.2 }
  ] },
  { id: 'h21', scene: 'desk', hard: 2, tol: 20, items: [
    { kind: 'pencil', x: 173, y: 180, s: 52, rot: -0.5 },
    { kind: 'cup', x: 585, y: 80, s: 52, rot: 0.15 },
    { kind: 'book', x: 379, y: 380, s: 52, rot: -0.2 },
    { kind: 'key', x: 688, y: 480, s: 52, rot: 0.4 }
  ] },
  /* ── 북적이는 그림, 한 단계 쉬운 판 (아주 어려움의 60% 쯤) ── */
  { id: 'h18', scene: 'picnic', hard: 3, tol: 14, items: [
    { kind: 'apple', x: 106, y: 170, s: 44, rot: -0.3 },
    { kind: 'umbrella', x: 634, y: 170, s: 44, rot: 0.3 },
    { kind: 'banana', x: 370, y: 300, s: 44, rot: 0.4 },
    { kind: 'candy', x: 568, y: 365, s: 44, rot: -0.4 },
    { kind: 'cup', x: 172, y: 430, s: 44, rot: 0.2 },
    { kind: 'book', x: 436, y: 495, s: 44, rot: -0.3 }
  ] },
  { id: 'h19', scene: 'gift', hard: 3, tol: 14, items: [
    { kind: 'ring', x: 132, y: 90, s: 44, rot: 0.3 },
    { kind: 'glasses', x: 542, y: 148, s: 44, rot: -0.2 },
    { kind: 'bell', x: 296, y: 262, s: 44, rot: 0.3 },
    { kind: 'star', x: 706, y: 320, s: 44, rot: -0.3 },
    { kind: 'balloon', x: 214, y: 434, s: 44, rot: 0.2 },
    { kind: 'hat', x: 624, y: 492, s: 44, rot: -0.3 }
  ] },
  /* ── 아주 어려움: 북적이는 그림 (제 색 그대로, 군중 속에) ── */
  { id: 'h16', scene: 'toyroom', hard: 4, tol: 10, items: [
    { kind: 'star', x: 86, y: 200, s: 38, rot: 0.3 },
    { kind: 'key', x: 346, y: 150, s: 38, rot: -0.4 },
    { kind: 'bell', x: 658, y: 250, s: 38, rot: 0.2 },
    { kind: 'sock', x: 190, y: 400, s: 38, rot: -0.3 },
    { kind: 'mushroom', x: 502, y: 350, s: 38, rot: 0.4 },
    { kind: 'glasses', x: 294, y: 500, s: 38, rot: -0.2 },
    { kind: 'carrot', x: 710, y: 450, s: 38, rot: 0.5 },
    { kind: 'cup', x: 554, y: 500, s: 38, rot: -0.4 }
  ] },
  { id: 'h17', scene: 'market', hard: 4, tol: 10, items: [
    { kind: 'apple', x: 190, y: 138, s: 38, rot: -0.3 },
    { kind: 'fish', x: 554, y: 190, s: 38, rot: 0.4 },
    { kind: 'umbrella', x: 86, y: 308, s: 38, rot: -0.2 },
    { kind: 'book', x: 450, y: 360, s: 38, rot: 0.3 },
    { kind: 'hat', x: 658, y: 308, s: 38, rot: -0.4 },
    { kind: 'icecream', x: 242, y: 530, s: 38, rot: 0.3 },
    { kind: 'balloon', x: 398, y: 478, s: 38, rot: -0.3 },
    { kind: 'spoon', x: 710, y: 530, s: 38, rot: 0.6 }
  ] }
].map(L => ({ ...L, name: SCENES[L.scene].name }));

/** 장면만 (물건 없이) — 칩 썸네일과 자가 점검의 "묻힘" 비교가 쓴다 */
export function drawScene(c, L) { SCENES[L.scene].draw(c, L); }

/** 장면 + 숨은 물건 */
export function drawLevel(c, L) {
  SCENES[L.scene].draw(c, L);
  for (const it of L.items) paint(c, { ...it, lw: it.lw ?? 3.5 });
}

/** 판정 과녁 (판 로컬 좌표). 반지름은 물건 크기의 절반 남짓 */
export const targetsOf = (L) => L.items.map(it => ({ x: it.x, y: it.y, r: it.s * 0.5 }));
