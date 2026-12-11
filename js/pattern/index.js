/* ============================================================
   pattern/index.js — 규칙 찾기
   ------------------------------------------------------------
   문제·판 짜기·판정은 levels.js. 여기는 보여 주기와 배선만.

   놀이 흐름
     줄 4개가 위아래로 놓여 있고 줄마다 한 칸이 점선 ? 로 비어 있다.
     위에서부터 한 줄씩 — 지금 줄만 또렷하고(주황 테) 남은 줄은 흐리다.
     아래 그림 카드를 끌어다 빈칸에 놓는다. 콕 짚기만 해도 지금 줄 빈칸으로
     들어가 본다. 맞으면 칸이 채워지고 다음 줄로, 넷 다 하면 칭찬.
     틀리면 카드가 제자리로 돌아갈 뿐 (벌점·오답음 없음 — 3~6세 UX 원칙)

   레이어 2장 — pt-board(판·줄·카드) / pt-drag(끌고 있는 카드 하나).
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { sfx, sayAfter } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { STAR } from '../core/icons.js';
import { drawArt, artHtml, onArtReady, preloadArt } from '../core/art.js';
import { party, partyStop } from '../core/party.js';
import { LEVELS, GEO, buildPattern, blankBox, cardAt, dropAt, fits } from './levels.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'patternDone';
const FONT = 'Jua,system-ui,-apple-system,sans-serif';
const INK = '#3a332a';
export const SOLVED_FILL = '#dff3cf';        // 채운 빈칸 바탕 (자가 점검이 이 색을 본다)
export const BOXES = { wide: GEO.wide.box, tall: GEO.tall.box };

export function initPattern({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);
  const paper = $('pattern-paper');
  const cBoard = $('pt-board'), cDrag = $('pt-drag');
  const bctx = cBoard.getContext('2d'), dctx = cDrag.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0], ri = 0, board = null;
  let tall = false;
  let solved = 0;                    // 채운 줄 수 (ri 줄을 채우면 ri + 1)
  let held = null;                   // { k, at:{x,y}, grab:{x,y}, p0, moved }
  let advanceTimer = 0, nextTimer = 0;

  function doLayout() {
    const fw = fitPaper($('pattern-stage'), paper, BOXES.wide, DPR);
    if (!fw) return;
    const ft = fitPaper($('pattern-stage'), paper, BOXES.tall, DPR);
    const t = ft.S > fw.S, fit = t ? ft : fw;
    if (fit.W === W && fit.H === H && t === tall) return;
    if (t !== tall) {
      tall = t;
      held = null;
      if (board) board = buildPattern(level, ri, tall);   // 난수가 없어 같은 문제 그대로
    }
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cDrag]) {
      cv.width = W; cv.height = H;
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }
  onArtReady(() => redrawAll());

  function rrect(c, r, rad, fill, stroke, lw = 4, dash = null) {
    c.save();
    c.beginPath();
    c.roundRect(r.x * S, r.y * S, r.w * S, r.h * S, rad * S);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) {
      if (dash) c.setLineDash(dash.map(d => d * S));
      c.lineWidth = lw * S; c.strokeStyle = stroke; c.stroke();
    }
    c.restore();
  }

  function card(c, C, x, y, lift = false) {
    const r = { x, y, w: C.w, h: C.h };
    if (lift) rrect(c, { ...r, x: x + 5, y: y + 7 }, 20, 'rgba(0,0,0,.16)');
    rrect(c, r, 20, '#ffffff', INK, 3.5);
    drawArt(c, C.key, (x + C.w / 2) * S, (y + C.h / 2) * S, Math.min(C.w, C.h) * 0.74 * S);
  }

  function drawBoard() {
    clear(bctx);
    rrect(bctx, board.box, 36, board.bg);

    board.rows.forEach((R, i) => {
      const now = i === ri && solved <= ri, fin = i < solved;
      bctx.save();
      if (!now && !fin) bctx.globalAlpha = 0.4;          // 아직 안 온 줄은 흐리게
      rrect(bctx, R, 26, now ? '#ffffff' : 'rgba(255,255,255,.7)',
            now ? '#ff8a3d' : fin ? '#8fcf7e' : 'rgba(0,0,0,0)', now ? 5 : 3.5);
      for (const cell of R.cells) {
        if (cell.blank) {
          const b = blankBox(cell);
          if (fin) {
            rrect(bctx, b, 18, SOLVED_FILL, '#6cbf62', 4);
            drawArt(bctx, cell.key, cell.x * S, cell.y * S, cell.size * S);
          } else {
            rrect(bctx, b, 18, 'rgba(255,255,255,.8)', '#a99c86', 3.5, [10, 8]);
            bctx.fillStyle = '#c9bba0';
            bctx.font = `${cell.size * 0.8 * S}px ${FONT}`;
            bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
            bctx.fillText('?', cell.x * S, (cell.y + cell.size * 0.05) * S);
          }
        } else drawArt(bctx, cell.key, cell.x * S, cell.y * S, cell.size * S);
      }
      bctx.restore();
    });

    if (solved > ri) return;                               // 다 채웠으면 카드는 거둔다
    board.cards.forEach((C, k) => { if (held?.k !== k) card(bctx, C, C.x, C.y); });
  }

  function drawDrag() {
    clear(dctx);
    if (!held) return;
    card(dctx, board.cards[held.k], held.at.x, held.at.y, true);
  }

  const redrawAll = () => { if (W && board) { drawBoard(); drawDrag(); } };
  const celebrate = () => party(cDrag, 500 * S + OX, (tall ? 360 : 280) * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    sfx.cheer('pattern');
    celebrate();
    toast('규칙을 다 찾았어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => { if (li < LEVELS.length - 1) openLevel(li + 1); }, 2100);
  }

  function solve() {
    solved = ri + 1;
    sfx.pair(ri, level.rows.length);
    redrawAll();
    if (ri === level.rows.length - 1) { finish(); return; }
    clearTimeout(nextTimer);
    nextTimer = setTimeout(() => openRow(ri + 1), 900);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  const local = (pt) => ({ x: (pt.x - OX) / S, y: (pt.y - OY) / S });

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!board || solved > ri) return;
      const p = local(raw);
      const k = cardAt(board, p.x, p.y);
      if (k < 0) return;
      const C = board.cards[k];
      held = { k, at: { x: C.x, y: C.y }, grab: { x: p.x - C.x, y: p.y - C.y }, p0: p, moved: false };
      sfx.tap();
      drawBoard(); drawDrag();
    },
    onMove: (raws) => {
      if (!held) return;
      const p = local(raws[raws.length - 1]);
      if (Math.hypot(p.x - held.p0.x, p.y - held.p0.y) > 14) held.moved = true;
      held.at = { x: p.x - held.grab.x, y: p.y - held.grab.y };
      drawDrag();
    },
    onEnd: () => {
      if (!held) return;
      const h = held; held = null;
      const C = board.cards[h.k];
      // 콕 짚었으면 지금 줄 빈칸으로, 끌었으면 놓은 자리(카드 가운데)가 빈칸 근처여야
      const there = !h.moved || dropAt(board, ri, h.at.x + C.w / 2, h.at.y + C.h / 2);
      if (there && fits(board, ri, h.k)) { solve(); return; }
      if (there) sfx.again();                            // 벌 아님 — 제자리로 돌아갈 뿐
      drawBoard(); drawDrag();
    }
  });

  /* ── 단계 · 줄 ────────────────────────────────────────── */
  function openRow(i) {
    clearTimeout(nextTimer);
    ri = i;
    board = buildPattern(level, ri, tall);
    held = null;
    redrawAll();
  }

  function openLevel(i) {
    clearTimeout(advanceTimer);
    partyStop();
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    preloadArt([level.chip, ...level.rows.flatMap(r => r.items), ...level.decoys]);
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('pattern-name').textContent = level.name;
    $('btn-pattern-prev').disabled = li === 0;
    $('btn-pattern-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#pattern-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (안내말이 끝난 뒤)
    solved = 0;
    openRow(0);
  }

  function buildStrip() {
    const strip = $('pattern-strip');
    strip.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      b.innerHTML = `<span class="ico art">${artHtml(L.chip, 34)}</span>` +
                    `<span class="lbl">${L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  const stopTimers = () => { clearTimeout(advanceTimer); clearTimeout(nextTimer); };
  $('btn-pattern-home').addEventListener('click', () => { stopTimers(); goHome(); });
  $('btn-pattern-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-pattern-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-pattern-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('pattern-stage'));
  window.addEventListener('resize', doLayout);
  window.addEventListener('orientationchange', () => setTimeout(doLayout, 250));

  return {
    enter() {
      done = readDone(DONE_KEY);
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
