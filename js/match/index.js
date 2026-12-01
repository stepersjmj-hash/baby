/* ============================================================
   match/index.js — 같은 색 칠하기
   ------------------------------------------------------------
   그림·판정은 pics.js, 여기는 보여 주기와 배선만.

   왼쪽 작은 판에 색이 있는 원본, 오른쪽 큰 판에 테두리만 있는 같은
   그림. 팔레트에서 색을 고르고 칸을 콕 찍으면 그 색으로 칠해진다.
   모든 칸이 원본과 같은 색이 되면 완성.

   3~6세 UX 원칙: 다른 색을 칠해도 벌이 없다 — 그냥 그 색으로 칠해지고,
   원본과 견주어 보고 다른 색으로 다시 찍으면 된다. 맞은 칸에서만
   한 음씩 올라가는 소리가 난다(칠하는 소리는 늘 같다).

   레이어 2장
     m-fx    ② 축하 꽃가루
     m-board ① 두 판 + 팔레트   ← 칠할 때마다 다시 그린다 (벡터라 가볍다)
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { STAR } from '../core/icons.js';
import { LEVELS, C, PIC, EMPTY, drawPic, hitRegion, createMatch } from './pics.js';
import { sfx } from '../core/audio.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'matchDone';
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const PAD = 22;                          // 판 안쪽 여백 (그림 로컬 400 이 판에 앉는 자리)

/* 배치 두 가지 — 그림 칠할 판(R)이 더 크게 나오는 쪽을 고른다.
     가로 화면: 원본(L) 위 · 팔레트 아래 / 칠할 판(R) 오른쪽에 크게
     세로 화면: 원본(L) · 팔레트 나란히 위 / 칠할 판(R) 아래에 크게
   원본이 작아도 된다 — 칸이 크고 색이 또렷해서 견주는 데는 충분하다.
   ★ 자가 점검과 공용이라 내보낸다. */
export const LAYOUTS = {
  wide: { L: { x: 24, y: 24, s: 360 }, pal: { x: 24, y: 400, w: 360, h: 144 },
          R: { x: 412, y: 24, s: 520 } },
  tall: { L: { x: 24, y: 24, s: 300 }, pal: { x: 344, y: 24, w: 220, h: 300 },
          R: { x: 24, y: 344, s: 540 } }
};
for (const lay of Object.values(LAYOUTS)) {
  const xs = [lay.L.x, lay.pal.x, lay.R.x], ys = [lay.L.y, lay.pal.y, lay.R.y];
  const x1 = Math.max(lay.L.x + lay.L.s, lay.pal.x + lay.pal.w, lay.R.x + lay.R.s);
  const y1 = Math.max(lay.L.y + lay.L.s, lay.pal.y + lay.pal.h, lay.R.y + lay.R.s);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  lay.box = { x: x0 - 10, y: y0 - 10, w: x1 - x0 + 20, h: y1 - y0 + 20 };
}

/** 팔레트 i 번째 색 자리 (가운데 정렬 격자) */
export function swatchOf(i, n, pal) {
  const size = 64, gap = 14;
  const cols = Math.max(1, Math.min(n, Math.floor((pal.w + gap) / (size + gap))));
  const rows = Math.ceil(n / cols);
  const r = Math.floor(i / cols), k = i % cols;
  const inRow = r === rows - 1 ? n - r * cols : cols;
  const x0 = pal.x + (pal.w - (inRow * size + (inRow - 1) * gap)) / 2;
  const y0 = pal.y + (pal.h - (rows * size + (rows - 1) * gap)) / 2;
  return { x: x0 + k * (size + gap) + size / 2, y: y0 + r * (size + gap) + size / 2, r: size / 2 - 3 };
}

/** 판 좌표(1000×700 쪽) → 그림 로컬 400 */
export const toPic = (pan, x, y) => {
  const k = (pan.s - PAD * 2) / PIC;
  return { x: (x - pan.x - PAD) / k, y: (y - pan.y - PAD) / k };
};

export function initMatch({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper = $('match-paper');
  const cBoard = $('m-board'), cFx = $('m-fx');
  const bctx = cBoard.getContext('2d');
  const fctx = cFx.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let lay = LAYOUTS.wide;
  let li = 0, level = LEVELS[0];
  let game = null, pick = null;          // 고른 팔레트 색 이름
  let party = null, raf = 0, advanceTimer = 0;

  /* ── 레이아웃 ─────────────────────────────────────────── */
  function doLayout() {
    let best = null;
    for (const L of Object.values(LAYOUTS)) {
      const fit = fitPaper($('match-stage'), paper, L.box, DPR);
      if (!fit) return;
      if (!best || fit.S * L.R.s > best.fit.S * best.L.R.s) best = { fit, L };
    }
    const { fit } = best;
    if (fit.W === W && fit.H === H && best.L === lay) return;
    lay = best.L;
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cFx]) {
      cv.width = W; cv.height = H;                      // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function panel(pan, fillOf) {
    bctx.save();
    bctx.beginPath();
    bctx.roundRect(pan.x * S, pan.y * S, pan.s * S, pan.s * S, 18 * S);
    bctx.fillStyle = '#ffffff';
    bctx.shadowColor = 'rgba(120,84,30,.16)';
    bctx.shadowBlur = 12 * S; bctx.shadowOffsetY = 3 * S;
    bctx.fill();
    bctx.restore();
    bctx.lineWidth = 3 * S; bctx.strokeStyle = '#e6dac2';
    bctx.beginPath();
    bctx.roundRect(pan.x * S, pan.y * S, pan.s * S, pan.s * S, 18 * S);
    bctx.stroke();
    const k = (pan.s - PAD * 2) / PIC;
    bctx.save();
    bctx.translate((pan.x + PAD) * S, (pan.y + PAD) * S);
    bctx.scale(k * S, k * S);
    drawPic(bctx, level, fillOf);
    bctx.restore();
  }

  function drawPalette() {
    const n = level.palette.length;
    level.palette.forEach((name, i) => {
      const sw = swatchOf(i, n, lay.pal);
      if (name === pick) {                            // 고른 색 — 앱 공통 선택 표시 (움직이지 않는다)
        bctx.fillStyle = '#fff3df';
        bctx.beginPath(); bctx.arc(sw.x * S, sw.y * S, (sw.r + 8) * S, 0, Math.PI * 2); bctx.fill();
        bctx.lineWidth = 4 * S; bctx.strokeStyle = '#ff8a3d'; bctx.stroke();
      }
      bctx.fillStyle = C[name];
      bctx.beginPath(); bctx.arc(sw.x * S, sw.y * S, sw.r * S, 0, Math.PI * 2); bctx.fill();
      bctx.lineWidth = 3 * S; bctx.strokeStyle = 'rgba(58,46,34,.35)'; bctx.stroke();
      bctx.fillStyle = 'rgba(255,255,255,.45)';       // 물감 방울 반짝이
      bctx.beginPath();
      bctx.ellipse((sw.x - sw.r * 0.35) * S, (sw.y - sw.r * 0.4) * S, sw.r * 0.28 * S, sw.r * 0.16 * S,
                   -0.6, 0, Math.PI * 2);
      bctx.fill();
    });
  }

  function drawBoard() {
    clear(bctx);
    panel(lay.L, (i) => C[level.regions[i].color]);
    panel(lay.R, (i) => (game.fills[i] ? C[game.fills[i]] : EMPTY));
    drawPalette();
  }

  function drawFx() {
    clear(fctx);
    if (!party) return;
    fctx.save();
    fctx.textAlign = 'center'; fctx.textBaseline = 'middle';
    for (const q of party) {
      fctx.globalAlpha = Math.max(0, 1 - q.life);
      fctx.font = `${q.size * S}px ${EMOJI_FONT}`;
      fctx.fillText(q.ch, q.x * S, q.y * S);
    }
    fctx.restore();
  }

  function redrawAll() {
    if (!W || !game) return;
    drawBoard(); drawFx();
  }

  function celebrate() {
    const chars = ['⭐', '✨', '🎉', '💛', '🌟'];
    const cx = lay.R.x + lay.R.s / 2, cy = lay.R.y + lay.R.s / 2;
    party = [];
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = 6 + Math.random() * 9;
      party.push({ ch: chars[i % chars.length], x: cx, y: cy,
                   vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
                   size: 28 + Math.random() * 26, life: 0 });
    }
    cancelAnimationFrame(raf);
    const tick = () => {
      party = party.filter(q => {
        q.x += q.vx; q.y += q.vy; q.vy += 0.55; q.life += 0.016;
        return q.life < 1;
      });
      if (!party.length) party = null;
      drawFx();
      raf = party ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);
  }

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    sfx.cheer('match');
    celebrate();
    toast('똑같이 칠했어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {
      const next = LEVELS.findIndex((L, i) => i > li && !done.has(L.id));
      if (next >= 0) openLevel(next);
      else if (li < LEVELS.length - 1) openLevel(li + 1);
    }, 1900);
  }

  /* ── 펜 입력 — 콕 찍은 자리만 본다 ─────────────────────── */
  function tapAt(vx, vy) {
    if (!game || game.solved) return;
    // 팔레트
    const n = level.palette.length;
    for (let i = 0; i < n; i++) {
      const sw = swatchOf(i, n, lay.pal);
      if (Math.hypot(vx - sw.x, vy - sw.y) <= sw.r + 8) {
        pick = level.palette[i];
        sfx.tap();
        drawBoard();
        return;
      }
    }
    // 칠할 판
    const R = lay.R;
    if (vx < R.x || vx > R.x + R.s || vy < R.y || vy > R.y + R.s) return;
    const p = toPic(R, vx, vy);
    const i = hitRegion(level, p.x, p.y);
    if (i < 0) return;
    if (!pick) { sfx.again(); toast('먼저 색을 골라요 🎨'); return; }
    if (game.fills[i] === pick) return;                // 같은 색 그대로
    const before = game.count;
    const ok = game.paint(i, pick);
    sfx.fill();
    if (ok && game.count > before) sfx.pair(game.count - 1, game.total);
    drawBoard();
    if (game.solved) finish();
  }

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => tapAt((raw.x - OX) / S, (raw.y - OY) / S),
    onMove: () => {},
    onEnd: () => {}
  });

  /* ── 단계 이동 ────────────────────────────────────────── */
  function openLevel(i) {
    clearTimeout(advanceTimer);
    cancelAnimationFrame(raf);
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    game = createMatch(level);
    pick = null; party = null;
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('match-name').textContent = level.name;
    $('btn-match-prev').disabled = li === 0;
    $('btn-match-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#match-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    redrawAll();
  }

  /* 칩은 그 그림의 원본을 작게 (퍼즐·숨은그림찾기 칩과 같은 요령) */
  function buildStrip() {
    const strip = $('match-strip');
    strip.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      const cv = document.createElement('canvas');
      cv.className = 'thumb'; cv.width = 76; cv.height = 56;
      const c = cv.getContext('2d');
      c.translate(15, 1); c.scale(54 / (PIC + 20), 54 / (PIC + 20)); c.translate(10, 10);
      drawPic(c, L, (k) => C[L.regions[k].color]);
      b.appendChild(cv);
      b.insertAdjacentHTML('beforeend', `<span class="lbl">${L.name}</span>` +
                           (done.has(L.id) ? `<span class="star">${STAR}</span>` : ''));
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-match-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-match-again').addEventListener('click', () => {
    sfx.undo(); game.reset(); party = null; redrawAll();
  });
  $('btn-match-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-match-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('match-stage'));
  window.addEventListener('resize', doLayout);
  window.addEventListener('orientationchange', () => setTimeout(doLayout, 250));

  return {
    enter() {
      done = new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]'));
      const last = localStorage.getItem(DONE_KEY + ':at');
      let i = Math.max(0, LEVELS.findIndex(L => L.id === last));
      if (done.has(LEVELS[i].id)) {
        const next = LEVELS.findIndex(L => !done.has(L.id));
        if (next >= 0) i = next;
      }
      level = LEVELS[i];
      buildStrip();
      openLevel(i);
      doLayout();
    }
  };
}
