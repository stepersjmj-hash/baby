/* ============================================================
   link/index.js — 세어서 잇기
   ------------------------------------------------------------
   문제·판 짜기·판정은 levels.js. 여기는 보여 주기와 배선만.

   놀이 흐름
     상자 안 물건을 콕 짚으면 번호 배지가 붙고 "하나, 둘…" 세어 준다
     (다시 짚으면 빠진다 — 세어보기와 같다)
     상자(또는 그 점)에서 숫자 카드까지 선을 그으면 판정한다.
     카드에서 상자로 그어도 된다 — 아이는 양쪽 어디서든 시작한다.
     맞으면 점과 점이 상자 색 선으로 이어지고 그 수를 읽어 준다.
     틀리면 선이 사라질 뿐 (벌점·오답음 없음 — 3~6세 UX 원칙)

   레이어 2장 — lk-board(상자·물건·카드·이은 선) / lk-ink(긋는 선·센 배지)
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
import { LEVELS, THEMES, buildLink, hitLink, linkOk, itemAt, DOT_R,
         BOX_BG, LINE, CARD_BG, CARD_FG } from './levels.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'linkDone';
const FONT = 'Jua,system-ui,-apple-system,sans-serif';

/* 상자·카드가 서는 자리 — 종이에 꽉 채운다. 배치마다 하나, 자가 점검과 공용.
   화면이 판을 더 크게 그릴 수 있는 쪽을 고른다 (가로 화면 → wide, 세로 → tall) */
export const BOXES = {
  wide: { x: 24, y: 16, w: 916, h: 668 },
  tall: { x: 10, y: 10, w: 680, h: 900 }
};

export function initLink({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);
  const paper = $('link-paper');
  const cBoard = $('lk-board'), cInk = $('lk-ink');
  const bctx = cBoard.getContext('2d'), ictx = cInk.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0], board = null;
  let tall = false;
  let linked = new Map();            // 상자 g → 카드 k
  let marks = [];                    // 상자마다 센 물건 번호들
  let draw = null;                   // 긋는 중: { from, pts, moved, p0 }
  let advanceTimer = 0;

  function doLayout() {
    const fw = fitPaper($('link-stage'), paper, BOXES.wide, DPR);
    if (!fw) return;
    const ft = fitPaper($('link-stage'), paper, BOXES.tall, DPR);
    const t = ft.S > fw.S, fit = t ? ft : fw;
    if (fit.W === W && fit.H === H && t === tall) return;
    if (t !== tall) {
      tall = t;
      // 같은 씨앗이라 개수·카드 순서가 그대로다 — 이은 선·센 배지를 들고 간다
      if (board) board = buildLink(level, tall);
    }
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cInk]) {
      cv.width = W; cv.height = H;                      // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }
  onArtReady(() => redrawAll());
  document.fonts?.load('20px Jua').then(() => redrawAll(), () => {});

  /* ── 그리기 ───────────────────────────────────────────── */
  const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x * S, y * S, w * S, h * S, r * S); };
  const usedCards = () => new Set(linked.values());

  function line(c, a, b, color, width = 15) {
    c.save();
    c.strokeStyle = color; c.globalAlpha = 0.88;
    c.lineWidth = width * S; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(a.x * S, a.y * S); c.lineTo(b.x * S, b.y * S); c.stroke();
    c.restore();
  }

  function drawBoard() {
    clear(bctx);
    const used = usedCards();
    board.groups.forEach((G, g) => {
      rrect(bctx, G.x, G.y, G.w, G.h, 26);
      bctx.fillStyle = BOX_BG[G.color]; bctx.fill();
      for (const it of G.items) drawArt(bctx, G.kind, it.x * S, it.y * S, G.size * 1.02 * S);
      dot(bctx, G.dot, linked.has(g));
    });
    board.numbers.forEach((N, k) => {
      bctx.save();
      rrect(bctx, N.x, N.y, N.w, N.h, 22);
      bctx.fillStyle = CARD_BG[N.color % CARD_BG.length];
      bctx.shadowColor = 'rgba(80,60,30,.22)'; bctx.shadowBlur = 8 * S; bctx.shadowOffsetY = 3 * S;
      bctx.fill();
      bctx.restore();
      bctx.fillStyle = CARD_FG[N.color % CARD_FG.length];
      bctx.font = `${Math.min(84, N.h * 0.74) * S}px ${FONT}`;
      bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      bctx.fillText(String(N.value), (N.x + N.w / 2) * S, (N.y + N.h / 2 + 3) * S);
      dot(bctx, N.dot, used.has(k));
    });
    for (const [g, k] of linked)
      line(bctx, board.groups[g].dot, board.numbers[k].dot, LINE[board.groups[g].color]);
  }

  function dot(c, p, on) {
    c.fillStyle = on ? '#3fb950' : '#2b2620';
    c.beginPath(); c.arc(p.x * S, p.y * S, DOT_R * S, 0, 6.283); c.fill();
  }

  function drawInk() {
    clear(ictx);
    marks.forEach((list, g) => {                     // 센 물건 = 파란 동그라미 + 번호
      const G = board.groups[g];
      list.forEach((idx, n) => {
        const it = G.items[idx], r = G.size * 0.54;
        ictx.strokeStyle = '#4f9be8'; ictx.lineWidth = 4 * S;
        ictx.beginPath(); ictx.arc(it.x * S, it.y * S, r * S, 0, 6.283); ictx.stroke();
        const bx = it.x + r * 0.75, by = it.y - r * 0.75, br = Math.max(12, G.size * 0.2);
        ictx.fillStyle = '#ff8a3d';
        ictx.beginPath(); ictx.arc(bx * S, by * S, br * S, 0, 6.283); ictx.fill();
        ictx.fillStyle = '#fff';
        ictx.font = `${br * 1.2 * S}px ${FONT}`;
        ictx.textAlign = 'center'; ictx.textBaseline = 'middle';
        ictx.fillText(String(n + 1), bx * S, (by + 1) * S);
      });
    });
    if (draw?.moved && draw.from) {                  // 긋는 선 — 점에서 손끝까지
      const f = draw.from;
      const start = f.side === 'g' ? board.groups[f.i].dot : board.numbers[f.i].dot;
      const color = f.side === 'g' ? LINE[board.groups[f.i].color] : '#8a7a5c';
      ictx.save();
      ictx.strokeStyle = color; ictx.globalAlpha = 0.8;
      ictx.lineWidth = 13 * S; ictx.lineCap = 'round'; ictx.lineJoin = 'round';
      ictx.beginPath(); ictx.moveTo(start.x * S, start.y * S);
      for (const p of draw.pts) ictx.lineTo(p.x * S, p.y * S);
      ictx.stroke();
      ictx.restore();
    }
  }

  const redrawAll = () => { if (W && board) { drawBoard(); drawInk(); } };
  const celebrate = () => party(cInk, 500 * S + OX, 330 * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    sfx.cheer('link');
    celebrate();
    toast('다 이었어요! 🎉');
    clearTimeout(advanceTimer);
    // 고른 단계의 바로 다음으로 (이미 한 단계여도). 마지막이면 멈춘다.
    advanceTimer = setTimeout(() => { if (li < LEVELS.length - 1) openLevel(li + 1); }, 1900);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  const local = (pt) => ({ x: (pt.x - OX) / S, y: (pt.y - OY) / S });
  const free = (h) => h && (h.side === 'g' ? !linked.has(h.i) : !usedCards().has(h.i));

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!board || linked.size === board.groups.length) return;
      const p = local(raw);
      const h = hitLink(board, p.x, p.y);
      draw = { from: free(h) ? h : null, pts: [p], moved: false, p0: p };
    },
    onMove: (raws) => {
      if (!draw) return;
      for (const r of raws) draw.pts.push(local(r));
      const q = draw.pts[draw.pts.length - 1];
      if (!draw.moved && Math.hypot(q.x - draw.p0.x, q.y - draw.p0.y) > 18) draw.moved = true;
      if (draw.moved && draw.from) drawInk();
    },
    onEnd: () => {
      const d = draw; draw = null;
      if (!d) return;
      if (!d.moved) { tapCount(d.p0); return; }        // 콕 = 세기
      if (!d.from) return;
      const q = d.pts[d.pts.length - 1];
      const to = hitLink(board, q.x, q.y);
      if (to && to.side !== d.from.side && free(to)) {
        const g = d.from.side === 'g' ? d.from.i : to.i;
        const k = d.from.side === 'g' ? to.i : d.from.i;
        if (linkOk(board, g, k)) {
          linked.set(g, k);
          sfx.pair(linked.size - 1, board.groups.length);
          say(COUNT_SAY[board.numbers[k].value - 1]);
          drawBoard(); drawInk();
          if (linked.size === board.groups.length) finish();
          return;
        }
      }
      sfx.again();                                     // 벌 아님 — 선이 사라질 뿐
      drawInk();
    }
  });

  function tapCount(p) {
    const hit = itemAt(board, p.x, p.y);
    if (!hit) return;
    const list = marks[hit.g];
    const at = list.indexOf(hit.k);
    if (at >= 0) { list.splice(at, 1); sfx.undo(); }
    else {
      list.push(hit.k);
      sfx.dot(list.length - 1, board.groups[hit.g].count);
      say(COUNT_SAY[Math.min(list.length, COUNT_SAY.length) - 1]);
    }
    drawInk();
  }

  /* ── 단계 ─────────────────────────────────────────────── */
  function openLevel(i) {
    clearTimeout(advanceTimer);
    partyStop();
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    board = buildLink(level, tall);
    linked = new Map();
    marks = board.groups.map(() => []);
    draw = null;
    preloadArt(THEMES[level.theme].kinds);
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('link-name').textContent = level.name;
    $('btn-link-prev').disabled = li === 0;
    $('btn-link-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#link-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (안내말이 끝난 뒤)
    redrawAll();
  }

  function buildStrip() {
    const strip = $('link-strip');
    strip.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      b.innerHTML = `<span class="ico art">${artHtml(L.ico, 34)}</span>` +
                    `<span class="lbl">${L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-link-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-link-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-link-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-link-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('link-stage'));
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
