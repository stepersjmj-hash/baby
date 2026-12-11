/* ============================================================
   hidden/index.js — 숨은그림찾기
   ------------------------------------------------------------
   문제는 scenes.js, 물건 그림은 objects.js, 판정은 다른 그림 찾기와
   같은 spot/judge.js (동그라미 또는 콕 찍기, 한 획에 하나만).
   여기는 보여 주기와 배선만.

   왼쪽 큰 그림 속에 물건이 묻혀 있고, 오른쪽 칸에 찾을 물건이
   제 색으로 서 있다 — 글자를 못 읽는 나이라 "무엇을" 을 그림으로만
   알린다. 찾으면 그림 속에 동그라미가 남고 목록 칸에 체크가 붙는다.

   레이어 3장 (CSS 로 겹쳐 두고 GPU 가 합성한다)
     h-ink   ③ 지금 긋고 있는 획
     h-mark  ② 찾은 곳 동그라미, 목록 칸 체크
     h-board ① 그림 + 목록 칸   ← 단계가 바뀔 때만 다시 그린다

   3~6세 UX 원칙: 빗나간 획은 벌 없이 사라진다. 힌트·정답 공개 없음.
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { STAR } from '../core/icons.js';
import { PANEL, LIST, LEVELS, drawLevel, drawScene, targetsOf } from './scenes.js';
import { paint } from './objects.js';
import { createSpot } from '../spot/judge.js';
import { sfx, sayAfter } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { party, partyStop } from '../core/party.js';
import { createInk } from '../core/ink.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'hiddenDone';
const TOL = 26;                 // 과녁 반지름에 더해 주는 여유 (물건끼리 가깝다)

/* 목록 칸은 화면 모양 따라 두 자리 중 하나에 선다.
     가로 화면 — 그림 오른쪽에 세로로 (scenes.js 의 LIST)
     세로 화면 — 그림 아래에 가로로 (LIST_TALL)
   가로 배치 그대로 세로 화면에 두면 그림이 화면 반만 하다. 둘 중
   그림이 더 크게 나오는 쪽을 고른다(doLayout).
   ★ 상자는 자가 점검과 공용이라 내보낸다 — 점검이 상자를 따로
     짐작하면 좌표가 어긋나도 못 잡는다. */
export const LIST_TALL = { x: PANEL.x, y: PANEL.y + PANEL.h + 18, w: PANEL.w, h: 124 };
const boxOf = (list) => {
  const x0 = Math.min(PANEL.x, list.x) - 8, y0 = Math.min(PANEL.y, list.y) - 8;
  const x1 = Math.max(PANEL.x + PANEL.w, list.x + list.w) + 8;
  const y1 = Math.max(PANEL.y + PANEL.h, list.y + list.h) + 8;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
export const BOX = boxOf(LIST);
export const BOX_TALL = boxOf(LIST_TALL);

/** 목록 칸에서 i 번째 물건 자리 — 칸이 길쭉한 쪽으로 고르게 늘어선다.
    물건이 많아(7·8개) 한 줄이면 칸이 너무 작아질 때는 두 줄로 세운다 —
    둘 중 칸이 더 큰 쪽. 홀수면 마지막 하나는 가운데에. */
export function slotOf(i, n, list = LIST) {
  const gap = 12, across = list.w > list.h;
  const long = across ? list.w : list.h, short = across ? list.h : list.w;
  const sizeOf = (k) => {                       // k 줄일 때 칸 크기
    const per = Math.ceil(n / k);
    return Math.min(100, (short - 24 - gap * (k - 1)) / k, (long - 24 - gap * (per - 1)) / per);
  };
  const k = n > 1 && sizeOf(2) > sizeOf(1) ? 2 : 1;
  const size = sizeOf(k), per = Math.ceil(n / k);
  const row = i % k, col = Math.floor(i / k);   // 두 줄이면 지그재그로 채운다 (가로 2칸씩)
  const inCol = Math.min(k, n - col * k);       // 이 칸 묶음에 든 물건 수 (홀수면 마지막은 1)
  const total = per * size + (per - 1) * gap;
  const a = (long - total) / 2 + col * (size + gap);
  const b = (short - (inCol * size + (inCol - 1) * gap)) / 2 + row * (size + gap);
  return across ? { x: list.x + a, y: list.y + b, size }
                : { x: list.x + b, y: list.y + a, size };
}

export function initHidden({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper = $('hidden-paper');
  const cBoard = $('h-board'), cMark = $('h-mark'), cInk = $('h-ink');
  const bctx = cBoard.getContext('2d');
  const mctx = cMark.getContext('2d');
  const ictx = cInk.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1, OX = 0, OY = 0;
  let list = LIST;                      // 지금 쓰는 목록 칸 (가로/세로 화면)
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0];
  let judge = null;
  let stroke = null;
  const ink = createInk();              // 필압에 따라 굵기가 달라지는 자국 (core/ink.js)
  let advanceTimer = 0;

  /* ── 레이아웃 ─────────────────────────────────────────── */
  function doLayout() {
    const wide = fitPaper($('hidden-stage'), paper, BOX, DPR);
    if (!wide) return;
    const tall = fitPaper($('hidden-stage'), paper, BOX_TALL, DPR);
    const fit = tall.S > wide.S ? tall : wide;
    if (fit.W === W && fit.H === H) return;
    list = fit === tall ? LIST_TALL : LIST;
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cMark, cInk]) {
      cv.width = W; cv.height = H;                      // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function card(ctx, x, y, w, h, r, fill, border) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x * S, y * S, w * S, h * S, r * S);
    ctx.fillStyle = fill;
    ctx.shadowColor = 'rgba(120,84,30,.16)';
    ctx.shadowBlur = 12 * S; ctx.shadowOffsetY = 3 * S;
    ctx.fill();
    ctx.restore();
    if (border) {
      ctx.lineWidth = 3 * S; ctx.strokeStyle = border;
      ctx.beginPath(); ctx.roundRect(x * S, y * S, w * S, h * S, r * S); ctx.stroke();
    }
  }

  function drawBoard() {
    clear(bctx);
    // 그림판
    card(bctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18, '#ffffff');
    bctx.save();
    bctx.beginPath();
    bctx.roundRect(PANEL.x * S, PANEL.y * S, PANEL.w * S, PANEL.h * S, 18 * S);
    bctx.clip();
    bctx.translate(PANEL.x * S, PANEL.y * S);
    bctx.scale(S, S);
    drawLevel(bctx, level);
    bctx.restore();
    bctx.lineWidth = 3 * S; bctx.strokeStyle = '#e6dac2';
    bctx.beginPath();
    bctx.roundRect(PANEL.x * S, PANEL.y * S, PANEL.w * S, PANEL.h * S, 18 * S);
    bctx.stroke();

    // 찾을 것 칸 — 물건을 제 색으로
    card(bctx, list.x, list.y, list.w, list.h, 18, '#fffaf0', '#e6dac2');
    const n = level.items.length;
    level.items.forEach((it, i) => {
      const sl = slotOf(i, n, list);
      card(bctx, sl.x, sl.y, sl.size, sl.size, 16, '#ffffff');
      bctx.save();
      bctx.scale(S, S);
      paint(bctx, { kind: it.kind, x: sl.x + sl.size / 2, y: sl.y + sl.size / 2,
                    s: sl.size * 0.72, lw: 3.5 });
      bctx.restore();
    });
  }

  function check(ctx, x, y, r) {
    ctx.fillStyle = '#4da55c';
    ctx.beginPath(); ctx.arc(x * S, y * S, r * S, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = r * 0.28 * S;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo((x - r * 0.45) * S, y * S);
    ctx.lineTo((x - r * 0.1) * S, (y + r * 0.38) * S);
    ctx.lineTo((x + r * 0.5) * S, (y - r * 0.35) * S);
    ctx.stroke();
  }

  /** 찾은 곳 동그라미 + 목록 칸 체크 */
  function drawMarks() {
    clear(mctx);
    const n = level.items.length;
    for (const i of judge.found) {
      const it = level.items[i];
      mctx.strokeStyle = `hsl(${(i * 67 + 20) % 360} 82% 52%)`;
      mctx.lineWidth = 8 * S;
      mctx.beginPath();
      mctx.arc((PANEL.x + it.x) * S, (PANEL.y + it.y) * S, (it.s * 0.5 + 12) * S, 0, Math.PI * 2);
      mctx.stroke();
      // 목록 칸: 옅게 덮고 체크
      const sl = slotOf(i, n, list);
      mctx.fillStyle = 'rgba(233,247,234,.72)';
      mctx.beginPath();
      mctx.roundRect(sl.x * S, sl.y * S, sl.size * S, sl.size * S, 16 * S);
      mctx.fill();
      mctx.lineWidth = 4 * S; mctx.strokeStyle = '#7fd18a'; mctx.stroke();
      check(mctx, sl.x + sl.size - 14, sl.y + 14, 17);
    }
  }

  function redrawAll() {
    if (!W || !judge) return;
    drawBoard(); drawMarks();
    clear(ictx);
  }

  /** 그림판 한가운데에서 색종이가 터진다 (core/party.js) */
  const celebrate = () => party(cMark, (PANEL.x + PANEL.w / 2) * S + OX, 350 * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    clear(ictx);
    sfx.cheer('hidden');
    celebrate();
    toast('다 찾았어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {
      // 고른 단계의 **바로 다음**으로 간다 (이미 한 단계여도) — 3 을 다시 쓰면 4.
      // 예전엔 안 한 단계로 건너뛰어서, 1~10 을 쓴 뒤 3 을 다시 쓰면 11 로 갔다.
      if (li < LEVELS.length - 1) openLevel(li + 1);
    }, 1900);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  /* pt 는 `local()` 을 거쳐 **이미 원점이 옮겨진** 캔버스 좌표다.
     여기서 OX/OY 를 또 빼지 말 것 (다른 그림 찾기에서 겪은 버그). */
  function toLocal(pt) {
    const x = pt.x / S - PANEL.x, y = pt.y / S - PANEL.y;
    if (x < -20 || x > PANEL.w + 20 || y < -20 || y > PANEL.h + 20) return null;
    return { x: Math.max(0, Math.min(PANEL.w, x)), y: Math.max(0, Math.min(PANEL.h, y)) };
  }
  const local = (pt) => ({ ...pt, x: pt.x - OX, y: pt.y - OY });

  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!judge || judge.solved) return;
      const pt = local(raw);
      stroke = [];
      clear(ictx);
      ink.begin(8 * S);
      ink.add(pt.x, pt.y, pt.p);
      const l = toLocal(pt);
      if (l) stroke.push(l);
    },
    onMove: (raws) => {
      if (!stroke) return;
      for (const pt of raws.map(local)) {
        ink.add(pt.x, pt.y, pt.p);
        const l = toLocal(pt);
        if (l) stroke.push(l);
      }
      clear(ictx);                        // 외곽선은 이어 그릴 수 없다 — 지우고 다시
      ink.draw(ictx, '#ff8a3d');
    },
    onEnd: () => {
      const s = stroke;
      stroke = null;
      if (!s || !s.length || judge.solved) return;
      const hit = judge.feed(s);
      clear(ictx);
      if (hit >= 0) {
        sfx.dot(judge.count - 1, judge.total);
        drawMarks();
        if (judge.solved) finish();
      } else {
        sfx.again();                                     // 벌 아님 — "아직이야" 정도
      }
    }
  });

  /* ── 단계 이동 ────────────────────────────────────────── */
  function openLevel(i) {
    clearTimeout(advanceTimer);
    partyStop();
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    judge = createSpot(targetsOf(level), level.tol ?? TOL);   // 북적이는 그림은 여유를 줄인다
    stroke = null;
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('hidden-name').textContent = level.name;
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (앞 말이 끝난 뒤)
    $('btn-hidden-prev').disabled = li === 0;
    $('btn-hidden-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#hidden-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    redrawAll();
  }

  /* 칩은 그 장면을 작게 줄여 넣는다 (퍼즐 칩과 같은 요령) */
  function buildStrip() {
    const strip = $('hidden-strip');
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
      c.scale(76 / PANEL.w, 56 / PANEL.h);
      drawScene(c, L);
      b.appendChild(cv);
      b.insertAdjacentHTML('beforeend', `<span class="lbl">${L.name}</span>` +
                           (done.has(L.id) ? `<span class="star">${STAR}</span>` : ''));
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-hidden-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-hidden-again').addEventListener('click', () => { sfx.undo(); judge.reset(); partyStop(); redrawAll(); });
  $('btn-hidden-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-hidden-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('hidden-stage'));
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
