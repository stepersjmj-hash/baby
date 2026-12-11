/* ============================================================
   bond/index.js — 모으기 가르기
   ------------------------------------------------------------
   문제·판 짜기·판정은 levels.js. 여기는 보여 주기와 배선만.

   놀이 흐름
     위 상자(모은 것)와 아래 두 상자(가른 것) 중 한 칸이 점선 ? 로 비어 있다.
     아래 숫자 카드를 끌어다 빈칸에 놓는다. 콕 짚기만 해도 된다 —
     빈칸으로 들어가 본다 (세 살 손으로는 끌기가 어려울 때가 있다).
     맞으면 그 칸이 물건(또는 숫자)으로 채워지고 그 수를 읽어 준다
     ("둘" — 세어보기 클립). 틀리면 카드가 제자리로 돌아갈 뿐
     (벌점·오답음 없음 — 3~6세 UX 원칙).
     단계 하나에 문제가 3~4개 — 다 맞히면 다음 문제, 마지막이면 칭찬.

   레이어 2장 — bd-board(판·상자·카드) / bd-drag(끌고 있는 카드 하나).
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { sfx, say, sayAfter } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { STAR } from '../core/icons.js';
import { drawArt, artHtml, onArtReady, preloadArt } from '../core/art.js';
import { party, partyStop } from '../core/party.js';
import { COUNT_SAY } from '../count/levels.js';
import { LEVELS, THEMES, GEO, NUM_COLOR, buildBond, cardAt, dropAt, fits, pips } from './levels.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'bondDone';
const FONT = 'Jua,system-ui,-apple-system,sans-serif';
const INK = '#3a332a';
export const SOLVED_FILL = '#dff3cf';        // 답을 넣은 칸 바탕 (자가 점검이 이 색을 본다)
export const BOXES = { wide: GEO.wide.box, tall: GEO.tall.box };

export function initBond({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);
  const paper = $('bond-paper');
  const cBoard = $('bd-board'), cDrag = $('bd-drag');
  const bctx = cBoard.getContext('2d'), dctx = cDrag.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0], ri = 0, board = null;
  let tall = false;
  let solved = false;                // 지금 문제의 빈칸을 채웠는가
  let held = null;                   // { k, at:{x,y}, grab:{x,y}, p0, moved }
  let advanceTimer = 0, nextTimer = 0;

  function doLayout() {
    const fw = fitPaper($('bond-stage'), paper, BOXES.wide, DPR);
    if (!fw) return;
    const ft = fitPaper($('bond-stage'), paper, BOXES.tall, DPR);
    const t = ft.S > fw.S, fit = t ? ft : fw;
    if (fit.W === W && fit.H === H && t === tall) return;
    if (t !== tall) {
      tall = t;
      held = null;
      if (board) board = buildBond(level, ri, tall);   // 난수가 없어 같은 문제 그대로
    }
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cDrag]) {
      cv.width = W; cv.height = H;
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }
  onArtReady(() => redrawAll());
  document.fonts?.load('20px Jua').then(() => redrawAll(), () => {});

  /* ── 그리기 도우미 ─────────────────────────────────────── */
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

  function numeral(c, n, x, y, px) {
    c.save();
    c.fillStyle = NUM_COLOR[(n - 1) % NUM_COLOR.length];
    c.font = `${px * S}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), x * S, y * S + px * 0.06 * S);
    c.restore();
  }

  /** 주사위 점 — (x,y) 가운데, 한 변 side 정사각 안에 */
  function dotsOf(c, n, x, y, side, color, r) {
    c.save();
    c.fillStyle = color;
    for (const [u, v] of pips(n)) {
      c.beginPath();
      c.arc((x - side / 2 + u * side) * S, (y - side / 2 + v * side) * S, r * S, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** 숫자 칸 — 큰 숫자 + 옆에 주사위 (점을 세어도 알 수 있게) */
  function numBox(c, B) {
    const cx = B.x + B.w / 2, cy = B.y + B.h / 2;
    numeral(c, B.n, cx - 52, cy, 112);
    const d = 78;
    rrect(c, { x: cx + 52 - d / 2, y: cy - d / 2, w: d, h: d }, 16, '#ffffff', INK, 3);
    dotsOf(c, B.n, cx + 52, cy, d * 0.86, INK, 7.5);
  }

  function card(c, C, x, y, lift = false) {
    const r = { x, y, w: C.w, h: C.h };
    if (lift) rrect(c, { ...r, x: x + 5, y: y + 7 }, 20, 'rgba(0,0,0,.16)');
    rrect(c, r, 20, '#ffffff', INK, 3.5);
    numeral(c, C.v, x + C.w / 2, y + C.h * 0.32, 66);
    const side = C.h * 0.42;
    dotsOf(c, C.v, x + C.w / 2, y + C.h * 0.73, side, NUM_COLOR[(C.v - 1) % NUM_COLOR.length], 6.5);
  }

  function drawBoard() {
    clear(bctx);
    const th = board.theme;
    rrect(bctx, board.box, 36, th.bg);

    // Y 자 길 (상자 밑에 깔린다)
    bctx.save();
    bctx.lineCap = 'round';
    bctx.strokeStyle = th.road;
    bctx.lineWidth = 34 * S;
    for (const [x1, y1, x2, y2] of board.roads) {
      bctx.beginPath(); bctx.moveTo(x1 * S, y1 * S); bctx.lineTo(x2 * S, y2 * S); bctx.stroke();
    }
    bctx.restore();

    // 생각하는 친구 + 생각 풍선 방울
    const Hr = board.hero, Wb = board.boxes[0];
    if (Hr) {
      if (board.bubble) {
        const sx = Hr.x + Hr.size * 0.4, sy = Hr.y - Hr.size * 0.32;
        const ex = Wb.x - 6, ey = Wb.y + Wb.h * 0.45;
        [[0.3, 6], [0.58, 9], [0.86, 12]].forEach(([t, r]) => {
          bctx.beginPath();
          bctx.arc((sx + (ex - sx) * t) * S, (sy + (ey - sy) * t) * S, r * S, 0, Math.PI * 2);
          bctx.fillStyle = '#ffffff'; bctx.fill();
          bctx.lineWidth = 2.5 * S; bctx.strokeStyle = th.edge; bctx.stroke();
        });
      }
      drawArt(bctx, Hr.key, Hr.x * S, Hr.y * S, Hr.size * S);
    }

    board.boxes.forEach((B, i) => {
      const base = i === 0 ? th.whole : th.part;
      if (B.ask && !solved) {
        rrect(bctx, B, 30, th.bg);                      // 길 끝이 비쳐 보이지 않게 먼저 덮는다
        rrect(bctx, B, 30, 'rgba(255,255,255,.6)', '#a99c86', 4, [14, 10]);
        bctx.save();
        bctx.fillStyle = '#c9bba0';
        bctx.font = `${110 * S}px ${FONT}`;
        bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
        bctx.fillText('?', (B.x + B.w / 2) * S, (B.y + B.h / 2 + 6) * S);
        bctx.restore();
        return;
      }
      rrect(bctx, B, 30, B.ask ? SOLVED_FILL : base, B.ask ? '#6cbf62' : th.edge, B.ask ? 5 : 4);
      if (B.num) numBox(bctx, B);
      else {
        for (const it of B.items) drawArt(bctx, it.key, it.x * S, it.y * S, it.size * S);
        // 고른 수를 칸 모서리에 붙여 둔다 — "이만큼이 그 수" 를 잇는다
        if (B.ask) {
          const bx = B.x + B.w - 6, by = B.y + 6;
          bctx.beginPath(); bctx.arc(bx * S, by * S, 26 * S, 0, Math.PI * 2);
          bctx.fillStyle = '#ffffff'; bctx.fill();
          bctx.lineWidth = 4 * S; bctx.strokeStyle = '#6cbf62'; bctx.stroke();
          numeral(bctx, B.n, bx, by, 40);
        }
      }
    });

    // 문제 진행 점 — 다 한 것 · 지금 · 남은 것
    board.dots.forEach((D, i) => {
      bctx.beginPath();
      bctx.arc(D.x * S, D.y * S, (i === ri ? 13 : 11) * S, 0, Math.PI * 2);
      const fin = i < ri || (i === ri && solved);
      bctx.fillStyle = fin ? '#ff8a3d' : '#ffffff'; bctx.fill();
      bctx.lineWidth = 3.5 * S;
      bctx.strokeStyle = fin || i === ri ? '#ff8a3d' : '#d8cdb8'; bctx.stroke();
    });

    // 카드 — 집고 있는 것은 drag 레이어에서
    board.cards.forEach((C, k) => { if (held?.k !== k) card(bctx, C, C.x, C.y); });
  }

  function drawDrag() {
    clear(dctx);
    if (!held) return;
    card(dctx, board.cards[held.k], held.at.x, held.at.y, true);
  }

  const redrawAll = () => { if (W && board) { drawBoard(); drawDrag(); } };
  const celebrate = () => party(cDrag, 500 * S + OX, (tall ? 350 : 280) * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    sfx.cheer('bond');
    celebrate();
    toast('다 했어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => { if (li < LEVELS.length - 1) openLevel(li + 1); }, 2100);
  }

  function solve() {
    solved = true;
    sfx.pair(ri, level.bonds.length);
    say(COUNT_SAY[board.answer - 1]);                   // "둘" — 세어보기 클립
    redrawAll();
    if (ri === level.bonds.length - 1) { finish(); return; }
    clearTimeout(nextTimer);
    nextTimer = setTimeout(() => openBond(ri + 1), 1300);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  const local = (pt) => ({ x: (pt.x - OX) / S, y: (pt.y - OY) / S });

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!board || solved) return;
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
      // 콕 짚었으면 빈칸으로, 끌었으면 놓은 자리(카드 가운데)가 빈칸 근처여야
      const there = !h.moved || dropAt(board, h.at.x + C.w / 2, h.at.y + C.h / 2);
      if (there && fits(board, h.k)) { solve(); return; }
      if (there) sfx.again();                            // 벌 아님 — 제자리로 돌아갈 뿐
      drawBoard(); drawDrag();
    }
  });

  /* ── 단계 · 문제 ──────────────────────────────────────── */
  function openBond(i) {
    clearTimeout(nextTimer);
    ri = i;
    board = buildBond(level, ri, tall);
    solved = false;
    held = null;
    redrawAll();
  }

  function openLevel(i) {
    clearTimeout(advanceTimer);
    partyStop();
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    const th = THEMES[level.theme];
    preloadArt([level.chip, th.item, ...(th.hero ? [th.hero] : []),
                ...level.bonds.flatMap(b => b.items || [])]);
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('bond-name').textContent = level.name;
    $('btn-bond-prev').disabled = li === 0;
    $('btn-bond-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#bond-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (안내말이 끝난 뒤)
    openBond(0);
  }

  function buildStrip() {
    const strip = $('bond-strip');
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
  $('btn-bond-home').addEventListener('click', () => { stopTimers(); goHome(); });
  $('btn-bond-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-bond-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-bond-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('bond-stage'));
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
