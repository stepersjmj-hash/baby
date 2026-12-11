/* ============================================================
   stack/index.js — 블록 쌓기
   ------------------------------------------------------------
   문제·판 짜기·판정은 levels.js. 여기는 보여 주기와 배선만.

   놀이 흐름
     탑 옆 상자의 하얀 블록을 끌어다 점선 빈칸에 놓는다.
     콕 짚기만 해도 된다 — 제 탑(같은 모양)의 빈칸으로 들어가 본다
     (세 살 손으로는 끌기가 어려울 때가 있다).
     맞으면 탑 색으로 칠해져 들어가고 그 수를 읽어 준다.
     틀리면 제자리로 돌아갈 뿐 (벌점·오답음 없음 — 3~6세 UX 원칙)

   레이어 2장 — st-board(상자·탑·남은 블록) / st-drag(끌고 있는 블록 하나).
   끌 때마다 판 전체를 다시 그리면 아이패드에서 느려진다.
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { sfx, sayAfter, sayNumber } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { STAR } from '../core/icons.js';
import { drawArt, artHtml, onArtReady, preloadArt } from '../core/art.js';
import { party, partyStop } from '../core/party.js';
import { LEVELS, buildStack, candAt, slotAt, fits,
         FLOOR, BW, BH, TOP } from './levels.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'stackDone';
const FONT = 'Jua,system-ui,-apple-system,sans-serif';

/* 탑·상자·동물이 서는 자리 — 종이에 꽉 채운다. 배치마다 하나, 자가 점검과 공용.
   화면이 판을 더 크게 그릴 수 있는 쪽을 고른다 (가로 화면 → wide, 세로 → tall) */
export const BOXES = {
  wide: { x: 50, y: 60, w: 910, h: 608 },
  tall: { x: 10, y: 130, w: 680, h: 845 }
};

/** 색을 밝게(+)·어둡게(-). amt 는 -1~1 */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function initStack({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);
  const paper = $('stack-paper');
  const cBoard = $('st-board'), cDrag = $('st-drag');
  const bctx = cBoard.getContext('2d'), dctx = cDrag.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0], board = null;
  let tall = false;
  let filled = [];                   // 탑마다 빈칸을 채웠는가
  let used = new Set();              // 들어간 블록 번호
  let held = null;                   // { k, at:{x,y}, grab:{x,y}, p0, moved }
  let advanceTimer = 0;

  function doLayout() {
    const fw = fitPaper($('stack-stage'), paper, BOXES.wide, DPR);
    if (!fw) return;
    const ft = fitPaper($('stack-stage'), paper, BOXES.tall, DPR);
    const t = ft.S > fw.S, fit = t ? ft : fw;
    if (fit.W === W && fit.H === H && t === tall) return;
    if (t !== tall) {
      tall = t;
      held = null;
      // 같은 씨앗이라 블록 번호가 그대로다 — 채운 칸·넣은 블록을 들고 간다
      if (board) board = buildStack(level, li, tall);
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

  /* ── 블록 하나 — 네모(cube)는 윗면이 사다리꼴, 원통(can)은 윗면이 타원 ── */
  function block(c, x, y, shape, { fill, text, ghost = false, line = null, alpha = 1 }) {
    const w = BW, h = BH, X = x * S, Y = y * S, Wd = w * S, Hd = h * S, T = TOP * S;
    c.save();
    c.globalAlpha = alpha;
    c.lineWidth = 3 * S;
    c.lineJoin = 'round';
    if (ghost) { c.setLineDash([10 * S, 8 * S]); c.strokeStyle = '#a99c86'; }
    else c.strokeStyle = line || shade(fill, -0.28);
    const front = new Path2D(), top = new Path2D();
    if (shape === 'can') {
      const ry = T * 0.55;
      front.moveTo(X, Y); front.lineTo(X, Y + Hd);
      front.ellipse(X + Wd / 2, Y + Hd, Wd / 2, ry, 0, Math.PI, 0, true);
      front.lineTo(X + Wd, Y);
      front.ellipse(X + Wd / 2, Y, Wd / 2, ry, 0, 0, Math.PI, false);
      top.ellipse(X + Wd / 2, Y, Wd / 2, ry, 0, 0, Math.PI * 2);
    } else {
      front.rect(X, Y, Wd, Hd);
      top.moveTo(X, Y); top.lineTo(X + 14 * S, Y - T); top.lineTo(X + Wd - 14 * S, Y - T);
      top.lineTo(X + Wd, Y); top.closePath();
    }
    c.fillStyle = ghost ? 'rgba(255,255,255,.55)' : fill;
    c.fill(front); c.stroke(front);
    c.fillStyle = ghost ? 'rgba(255,255,255,.75)' : shade(fill, fill === '#ffffff' ? -0.06 : 0.32);
    c.fill(top); c.stroke(top);
    if (text != null) {
      c.setLineDash([]);
      c.fillStyle = '#2b2620';
      c.font = `${(String(text).length > 2 ? 44 : 52) * S}px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(text), X + Wd / 2, Y + Hd / 2 + 4 * S);
    }
    c.restore();
  }

  function drawBoard() {
    clear(bctx);
    // 바닥 띠
    bctx.fillStyle = '#efe3c8';
    bctx.fillRect(-OX, FLOOR * S + 4 * S, W, 10 * S);

    board.panels.forEach((P, t) => {
      bctx.beginPath();
      bctx.roundRect(P.x * S, P.y * S, P.w * S, P.h * S, 28 * S);
      bctx.fillStyle = P.bg; bctx.fill();
      drawArt(bctx, board.towers[t].who, P.animal.x * S, P.animal.y * S, P.animal.size * S);
    });

    board.towers.forEach((T, t) => {
      T.values.forEach((v, i) => {
        const y = FLOOR - (i + 1) * BH;
        if (i === T.gap && !filled[t]) block(bctx, T.x - BW / 2, y, T.shape, { ghost: true });
        else block(bctx, T.x - BW / 2, y, T.shape, { fill: T.colors[i % 2], text: v });
      });
    });

    board.cands.forEach((C, k) => {
      if (used.has(k) || held?.k === k) return;
      block(bctx, C.x, C.y, board.towers[C.t].shape,
            { fill: '#ffffff', text: C.value, line: '#3a332a', alpha: filled[C.t] ? 0.3 : 1 });
    });
  }

  function drawDrag() {
    clear(dctx);
    if (!held) return;
    const C = board.cands[held.k];
    block(dctx, held.at.x, held.at.y, board.towers[C.t].shape,
          { fill: '#ffffff', text: C.value, line: '#3a332a' });
  }

  const redrawAll = () => { if (W && board) { drawBoard(); drawDrag(); } };
  const celebrate = () => party(cDrag, 500 * S + OX, 300 * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    sfx.cheer('stack');
    celebrate();
    toast('다 쌓았어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => { if (li < LEVELS.length - 1) openLevel(li + 1); }, 1900);
  }

  /* 끝난 탑의 남은 블록은 흐려지고 집히지 않는다 */
  const blocked = () => new Set([...used, ...board.cands.flatMap((C, k) => filled[C.t] ? [k] : [])]);

  /* ── 펜 입력 ──────────────────────────────────────────── */
  const local = (pt) => ({ x: (pt.x - OX) / S, y: (pt.y - OY) / S });

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!board || filled.every(Boolean)) return;
      const p = local(raw);
      const k = candAt(board, p.x, p.y, blocked());
      if (k < 0) return;
      const C = board.cands[k];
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
      const C = board.cands[h.k];
      // 콕 짚었으면 제 탑으로, 끌었으면 놓은 자리(블록 가운데)의 탑으로
      const t = h.moved ? slotAt(board, h.at.x + BW / 2, h.at.y + BH / 2) : C.t;
      if (t >= 0 && !filled[t] && fits(board, h.k, t)) {
        filled[t] = true;
        used.add(h.k);
        sfx.pair(filled.filter(Boolean).length - 1, filled.length);
        sayNumber(C.value);                          // 숫자 읽기 ("오"/"Five" — 설정의 읽어 주는 말)
        drawBoard(); drawDrag();
        if (filled.every(Boolean)) finish();
        return;
      }
      sfx.again();                                     // 벌 아님 — 제자리로 돌아갈 뿐
      drawBoard(); drawDrag();
    }
  });

  /* ── 단계 ─────────────────────────────────────────────── */
  function openLevel(i) {
    clearTimeout(advanceTimer);
    partyStop();
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    board = buildStack(level, li, tall);
    filled = board.towers.map(() => false);
    used = new Set();
    held = null;
    preloadArt(board.towers.map(T => T.who));
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('stack-name').textContent = level.name;
    $('btn-stack-prev').disabled = li === 0;
    $('btn-stack-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#stack-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (안내말이 끝난 뒤)
    redrawAll();
  }

  function buildStrip() {
    const strip = $('stack-strip');
    strip.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      b.innerHTML = `<span class="ico art">${artHtml(L.who, 34)}</span>` +
                    `<span class="lbl">${L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-stack-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-stack-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-stack-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-stack-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('stack-stage'));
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
