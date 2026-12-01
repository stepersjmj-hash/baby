/* ============================================================
   hidden/scenes.js — 숨은그림찾기 문제 5개 (직접 그린 장면)
   ------------------------------------------------------------
   장면 하나 = 바탕 그림(draw) + 그 안에 숨긴 물건 목록(items).
   물건은 objects.js 가 그리고, 숨길 때는 그 자리 색(fill)과 그보다
   조금 진하거나 옅은 테두리(ink)로 칠해 묻힌다.

   만 4~6세 기준 난이도 — 찾을 개수 · 크기 · 묻힌 정도로 올린다:
     하  3~4개, 큼(80 안팎), 테두리가 또렷하고 거의 똑바로 서 있다
     중  4~5개, 보통(64 안팎), 테두리가 옅고 조금 기운다
     상  5개,   작음(56 안팎), 바탕과 거의 같은 색이고 많이 기운다
   어려워도 "모양" 은 그대로 보이게 둔다 — 이 나이에 숨은 그림은
   찾는 재미가 먼저다. 선 위에 선을 겹쳐 모양을 지우지 않는다.

   ★ 물건 좌표는 손으로 그 바탕 위에 얹는다. 바탕 색과 숨김 색이
     어긋나면 물건이 덩그러니 떠 보인다(너무 쉬움) — 자가 점검의
     "묻힘" 검사가 물건 둘레 바탕과 숨김 색의 차이를 잰다.

   장면 좌표계는 그림판 로컬 760×560 (PANEL.w × PANEL.h).
   ============================================================ */

import { paint } from './objects.js';

export const VIEW = { w: 1000, h: 700 };
/* 왼쪽 큰 그림판 + 오른쪽 "찾을 것" 칸. 목록 칸은 물건이 다섯 개까지
   세로로 선다 — 아이 손가락 하나 크기(약 90)로. */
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

const SCENES = {
  forest: { name: '숲속',       draw: drawForest },
  sea:    { name: '바닷속',     draw: drawSea },
  camp:   { name: '밤 캠핑',    draw: drawCamp },
  garden: { name: '꽃밭',       draw: drawGarden },
  snow:   { name: '눈 마을',     draw: drawSnow }
};

/* 문제 5개. items 의 fill/ink 가 곧 "얼마나 묻혔나" 다.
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
    { kind: 'spoon',   x: 202, y: 322, s: 62, rot: 0,    fill: '#ffffff', ink: '#c8c0b0', bg: '#ffffff' },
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
  ] }
].map(L => ({ ...L, name: SCENES[L.scene].name }));

/** 장면만 (물건 없이) — 칩 썸네일과 자가 점검의 "묻힘" 비교가 쓴다 */
export function drawScene(c, L) { SCENES[L.scene].draw(c); }

/** 장면 + 숨은 물건 */
export function drawLevel(c, L) {
  SCENES[L.scene].draw(c);
  for (const it of L.items) paint(c, { ...it, lw: it.lw ?? 3.5 });
}

/** 판정 과녁 (판 로컬 좌표). 반지름은 물건 크기의 절반 남짓 */
export const targetsOf = (L) => L.items.map(it => ({ x: it.x, y: it.y, r: it.s * 0.5 }));
