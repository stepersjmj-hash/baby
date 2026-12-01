/* ============================================================
   puzzle/pics.js — 조각 퍼즐 그림 9장 (난이도별 3장)
   ------------------------------------------------------------
   배경(하늘·땅·바다·건물)은 캔버스에 직접 그리고, 주인공과 소품은
   Fluent Emoji Color 그림(assets/art — core/art.js)을 찍는다.
   기기 이모지 글꼴은 쓰지 않는다 — 기기마다 그림이 다르고 iOS 는 큰
   이모지를 아예 안 찍어 준다. Fluent 그림은 파일이라 어디서나 같고,
   벡터라 판 크기로 키워도 또렷하다 (손으로 그린 도형보다 훨씬 낫다).

   조각으로 잘랐을 때 어디가 어딘지 알아보려면 **큰 주인공 하나 +
   배경 소품 두어 개**가 제일 좋다. 소품이 많으면 조각마다 비슷해진다.

   난이도는 조각 수로 갈린다 (하 3 · 중 5 · 상 8, cut.js 의 PIECES).
   장면 좌표계는 판과 같은 **560×420** (cut.js 의 PIC) — drawScene 이
   요청받은 크기에 맞춰 눌러 준다. 칩(76×56)도 같은 비율이라 그대로 준다.
   ============================================================ */

import { drawArt } from '../core/art.js';

export const SCENE = { w: 560, h: 420 };

const TAU = Math.PI * 2;

const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const ell = (c, x, y, rx, ry, f, rot = 0) => {
  c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill();
};
const rr = (c, x, y, w, h, r, f) => {
  c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill();
};
const poly = (c, pts, f) => {
  c.fillStyle = f; c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath(); c.fill();
};
const sky = (c, a, b) => {
  const g = c.createLinearGradient(0, 0, 0, SCENE.h);
  g.addColorStop(0, a); g.addColorStop(1, b);
  c.fillStyle = g; c.fillRect(0, 0, SCENE.w, SCENE.h);
};

/* 자주 쓰는 소품 ------------------------------------------------ */
function cloud(c, x, y, s, f = '#ffffff') {
  c.fillStyle = f;
  c.beginPath();
  c.arc(x - 30 * s, y, 19 * s, 0, TAU);
  c.arc(x, y - 14 * s, 25 * s, 0, TAU);
  c.arc(x + 31 * s, y, 20 * s, 0, TAU);
  c.rect(x - 30 * s, y, 61 * s, 19 * s);
  c.fill();
}
function star(c, x, y, r, f) {
  c.fillStyle = f; c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fill();
}
/** 아래를 덮는 땅 — 살짝 볼록한 언덕 */
function ground(c, y, f) {
  c.fillStyle = f;
  c.beginPath();
  c.moveTo(0, y + 26);
  c.quadraticCurveTo(SCENE.w / 2, y - 18, SCENE.w, y + 26);
  c.lineTo(SCENE.w, SCENE.h); c.lineTo(0, SCENE.h);
  c.closePath(); c.fill();
}

/* ── 그림 찍기 ────────────────────────────────────────────
   주인공과 소품은 Fluent Color 그림(assets/art)이다. 배경(하늘·땅·바다·
   건물)만 손으로 그린다 — 큰 면은 손으로 그려도 어색하지 않고, 생물·물건은
   그림 자산이 훨씬 또렷하다. 아직 안 읽힌 그림은 건너뛰고, 읽히면
   화면(puzzle/index.js)이 다시 굽는다. */
const art = (c, key, x, y, size, rot = 0) => drawArt(c, key, x, y, size, rot);
/** 바닥에 깔리는 그림자 — 그림이 땅에 서 있게 */
const shadow = (c, x, y, rx) => ell(c, x, y, rx, rx * 0.2, 'rgba(60,50,20,.16)');
function grass(c, x, y, s, f) {
  for (let i = -1; i <= 1; i++)
    poly(c, [[x + i * 18 * s - 10 * s, y], [x + i * 18 * s, y - 46 * s + Math.abs(i) * 14 * s],
             [x + i * 18 * s + 10 * s, y]], f);
}
function bubbles(c, pts) {
  c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3;
  for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
}

/* ── 하: 3조각 ────────────────────────────────────────────── */
function drawApple(c) {
  sky(c, '#e4f6cf', '#fdfbe8');
  cloud(c, 470, 74, 0.8);
  ground(c, 336, '#95d472');
  grass(c, 60, 400, 1, '#7cc35f');
  art(c, 'leaf', 96, 104, 96, -0.3);
  shadow(c, 276, 352, 96);
  art(c, 'apple', 276, 236, 246);
  art(c, 'bug', 470, 318, 96, 0.15);
}

function drawChick(c) {
  sky(c, '#fff1c2', '#fffdf0');
  art(c, 'sun', 470, 80, 112);
  ground(c, 344, '#b9e08a');
  art(c, 'tulip', 84, 318, 112);
  art(c, 'blossom', 150, 372, 64);
  grass(c, 506, 404, 1, '#8fcf6a');
  shadow(c, 300, 362, 90);
  art(c, 'chick', 296, 244, 240);
}

function drawCar(c) {
  sky(c, '#dff0ff', '#f7fbff');
  cloud(c, 104, 84, 1);
  cloud(c, 420, 60, 0.7);
  ground(c, 262, '#a9da8a');
  art(c, 'tree', 470, 196, 170);
  c.fillStyle = '#8c9199';                                    // 도로
  c.fillRect(0, 316, SCENE.w, 104);
  c.fillStyle = '#b6bcc4';
  c.fillRect(0, 316, SCENE.w, 8);
  for (let x = 20; x < SCENE.w; x += 76) rr(c, x, 392, 42, 7, 3.5, '#f2f3f5');
  shadow(c, 250, 376, 116);
  art(c, 'car', 250, 300, 250);
}

/* ── 중: 5조각 ────────────────────────────────────────────── */
function drawDino(c) {
  sky(c, '#ffe9cf', '#fdf7e6');
  art(c, 'volcano', 452, 176, 176);
  ground(c, 316, '#a7d77f');
  art(c, 'palm', 92, 214, 196);
  grass(c, 520, 404, 1.1, '#86c765');
  shadow(c, 300, 366, 110);
  art(c, 'dino', 292, 268, 270);
}

function drawRocket(c) {
  sky(c, '#1f2a5c', '#41508f');
  for (const [x, y, r] of [[60, 60, 3], [210, 40, 2.5], [520, 150, 3], [380, 380, 2.5],
                           [70, 300, 2.5], [250, 390, 2], [500, 260, 2], [150, 200, 2]])
    star(c, x, y, r * 3, '#fff6c8');
  art(c, 'planet', 112, 116, 140);
  art(c, 'moon', 464, 330, 116, 0.3);
  art(c, 'glow', 470, 76, 70);
  art(c, 'rocket', 292, 218, 270);
}

function drawOctopus(c) {
  sky(c, '#bfeaff', '#3f9fe0');
  c.fillStyle = '#f2dda6';                                    // 모래
  c.beginPath();
  c.moveTo(0, 360); c.quadraticCurveTo(280, 330, 560, 362);
  c.lineTo(560, 420); c.lineTo(0, 420); c.closePath(); c.fill();
  art(c, 'coral', 478, 322, 136);
  art(c, 'shell', 86, 378, 70, -0.2);
  art(c, 'fish', 100, 104, 96);
  bubbles(c, [[420, 70, 10], [446, 40, 6], [160, 250, 8], [400, 120, 5]]);
  art(c, 'octopus', 284, 214, 250);
}

/* ── 상: 8조각 ────────────────────────────────────────────── */
function drawZoo(c) {
  sky(c, '#ffeccb', '#fff9ec');
  cloud(c, 470, 70, 0.75);
  ground(c, 286, '#e0c88c');
  grass(c, 40, 412, 1, '#6fbf5a');
  grass(c, 530, 412, 0.9, '#6fbf5a');
  shadow(c, 300, 366, 70);
  art(c, 'giraffe', 296, 198, 300);
  shadow(c, 128, 380, 70);
  art(c, 'lion', 128, 306, 172);
  shadow(c, 452, 384, 76);
  art(c, 'elephant', 452, 304, 180);
}

function drawCity(c) {
  sky(c, '#dceafe', '#f2f7ff');
  cloud(c, 92, 70, 0.9);
  art(c, 'sun', 486, 70, 90);

  const windows = (x, y, w, h, cols, rows, on) => {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        rr(c, x + 12 + i * ((w - 24) / cols), y + 14 + j * ((h - 28) / rows),
           (w - 24) / cols - 8, (h - 28) / rows - 10, 3,
           ((i + j) % 3 === on) ? '#ffe066' : '#bcd4ee');
  };
  rr(c, 76, 150, 116, 200, 8, '#7f93b8');  windows(76, 150, 116, 200, 3, 5, 0);
  rr(c, 212, 96, 100, 254, 8, '#98a9c9');  windows(212, 96, 100, 254, 2, 6, 1);
  rr(c, 332, 178, 128, 172, 8, '#8a9dc0'); windows(332, 178, 128, 172, 3, 4, 2);
  poly(c, [[332, 178], [396, 138], [460, 178]], '#6f82a8');
  art(c, 'tree', 510, 290, 120);

  c.fillStyle = '#8c9199'; c.fillRect(0, 348, SCENE.w, 72);   // 도로
  for (let x = 16; x < SCENE.w; x += 72) rr(c, x, 404, 38, 6, 3, '#f2f3f5');
  art(c, 'taxi', 150, 340, 150);
  art(c, 'bus', 392, 334, 170);
}

function drawBeach(c) {
  sky(c, '#c4e8f7', '#a8dcf0');
  art(c, 'sun', 78, 72, 96);
  c.fillStyle = '#4aa8e8';                                    // 바다
  c.fillRect(0, 196, SCENE.w, 76);
  c.strokeStyle = '#cfeaff'; c.lineWidth = 6; c.lineCap = 'round';
  for (let j = 0; j < 2; j++) {
    c.beginPath();
    for (let x = -20; x < SCENE.w + 20; x += 60) {
      c.moveTo(x, 218 + j * 32);
      c.quadraticCurveTo(x + 15, 208 + j * 32, x + 30, 218 + j * 32);
      c.quadraticCurveTo(x + 45, 228 + j * 32, x + 60, 218 + j * 32);
    }
    c.stroke();
  }
  art(c, 'boat', 430, 176, 104);
  c.fillStyle = '#f2dda6';                                    // 모래
  c.beginPath();
  c.moveTo(0, 288); c.quadraticCurveTo(280, 258, 560, 292);
  c.lineTo(560, 420); c.lineTo(0, 420); c.closePath(); c.fill();

  art(c, 'parasol', 190, 262, 236);
  // 비치볼 — Fluent 에 없어서 손으로
  disc(c, 336, 350, 34, '#fffdf7');
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4;
    c.fillStyle = ['#e8524f', '#4aa8e8', '#ffd24d', '#6fbf5a'][i];
    c.beginPath(); c.moveTo(336, 350);
    c.arc(336, 350, 34, a - 0.39, a + 0.39); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(336, 350);
    c.arc(336, 350, 34, a + Math.PI - 0.39, a + Math.PI + 0.39); c.closePath(); c.fill();
  }
  ell(c, 324, 336, 10, 6, 'rgba(255,255,255,.55)', -0.6);
  art(c, 'crab', 470, 352, 116);
  art(c, 'shell', 84, 384, 70, 0.2);
}

/* ── 목록 ─────────────────────────────────────────────────── */
let _n = 0;
const P = (id, name, hard, draw, art) =>
  ({ id, name, hard, draw, art, seed: hard * 8117 + (_n++) * 577 + 5 });

export const PICS = [
  /* 하: 3조각 */
  P('apple',   '사과',   1, drawApple,   ['leaf', 'apple', 'bug']),
  P('chick',   '병아리', 1, drawChick,   ['sun', 'tulip', 'blossom', 'chick']),
  P('car',     '자동차', 1, drawCar,     ['tree', 'car']),
  /* 중: 5조각 */
  P('dino',    '공룡',   2, drawDino,    ['volcano', 'palm', 'dino']),
  P('rocket',  '로켓',   2, drawRocket,  ['planet', 'moon', 'glow', 'rocket']),
  P('octopus', '문어',   2, drawOctopus, ['coral', 'shell', 'fish', 'octopus']),
  /* 상: 8조각 */
  P('zoo',     '동물원', 3, drawZoo,     ['giraffe', 'lion', 'elephant']),
  P('city',    '도시',   3, drawCity,    ['sun', 'tree', 'taxi', 'bus']),
  P('beach',   '바닷가', 3, drawBeach,   ['sun', 'boat', 'parasol', 'crab', 'shell'])
];

/** 퍼즐 그림이 쓰는 Fluent 그림 전부 — 화면이 미리 읽어 둔다 */
export const PIC_ART = [...new Set(PICS.flatMap((p) => p.art))];

/** 그림 한 장을 (0,0)~(w,h) 에 그린다 (장면 좌표계 560×420 을 눌러 맞춘다) */
export function drawScene(level, c, w, h) {
  if (!level?.draw) {                       // 내 사진 퍼즐 — 그릴 장면이 없다
    c.fillStyle = '#f2ead9';
    c.fillRect(0, 0, w, h);
    return;
  }
  c.save();
  c.scale(w / SCENE.w, h / SCENE.h);
  level.draw(c);
  c.restore();
}
