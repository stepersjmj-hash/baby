/* ============================================================
   coloring/index.js — 색칠하기 액티비티
   ------------------------------------------------------------
   레이어 구조 (CSS 로 겹쳐 둔 3장의 캔버스. GPU 가 합성해서 빠르다)

     c-lines   ③ 밑그림 선            ← 항상 맨 위. 선 밖으로 칠해도 선은 산다
     c-stroke  ② 지금 그리는 중인 한 획
     c-paint   ① 완성된 그림
     .paper    ⓪ 종이 배경

   기록/되돌리기
     paint = baseline(캔버스) + recs[](획 목록) 이라는 등식을 유지한다.
     되돌리기 = recs 하나 빼고 다시 재생. 획마다 난수 시드를 저장해 두어
     다시 재생해도 크레용 결까지 똑같이 나온다.
     recs 가 MAX_RECS 를 넘으면 오래된 것부터 baseline 에 구워 넣는다.

   좌표는 전부 0~1 정규화로 저장한다 → 화면을 돌리거나 창 크기가 바뀌어도
   같은 그림이 그대로 재생된다.
   ============================================================ */

import { attachPen, rng } from '../core/pen.js';
import { BRUSHES, TOOL_ORDER, SPECIAL, STICKERS, FLOWERS, stampText } from './brushes.js';
import { emojiSvg, preloadEmoji } from '../core/emoji.js';
import { PAGES, CATS, BLANK, drawPage, artBox } from './pages.js';
import { floodFill, alphaMask, hexToRgba } from './fill.js';
import { sfx, voice, say } from '../core/audio.js';
import { enColor } from '../core/english.js';
import { works, drafts, linework, isFull } from '../core/store.js';
import { loggedIn, syncNow } from '../core/sync.js';
import { imageToSketch } from './sketchpage.js';
import { toolIcon } from '../core/icons.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const MAX_RECS = 24;
const SIZES = [0.010, 0.022, 0.042];      // 캔버스 가로폭 대비 붓 굵기
const SIZE_DOT = [10, 18, 26];            // 굵기 버튼 안 동그라미 지름(px)

/* 크레파스 상자 12색 (6a). 색마다 키가 조금씩 달라 손으로 꺼내 쓴 느낌이 난다.
   예전엔 동그라미 50색 팝오버였다 — 색 이름 영어는 core/english.js 의 EN_COLOR. */
const COLORS = ['#ff5a5a', '#ff8a3d', '#ffc94d', '#ffe14d', '#7fd18a', '#4fbf7a',
                '#7ab8f2', '#4a90ff', '#9b7bff', '#ff8fc4', '#b07a4a', '#3a2f22'];
const CRAYON_H = [92, 86, 96, 82, 90, 98, 88, 94, 84, 92, 86, 90];

/* 집게 판 — 800:520 을 지키며 무대에 맞춘다. 종이는 판 안쪽 (padding 30·26·22) */
const BOARD = { w: 800, h: 520, padX: 26 * 2, padY: 30 + 22 };
const STAGE_PAD = 18;                     // #screen-coloring .stage 의 padding (세로 화면)
/* 12a — 가로 화면이면 크레파스·굵기가 그림판 오른쪽 열로 가고 판이 그림판을 꽉 채운다 (css 와 같은 조건) */
const WIDE = window.matchMedia('(min-aspect-ratio: 1/1)');
const CLEAR_HOLD = 1200;                  // 전체 지우개 — 이만큼 꾹 눌러야 지운다

const widthFor = (b, base, p) => {
  const [lo, hi] = b.width;
  return base * (lo + (hi - lo) * Math.max(0, Math.min(1, p)));
};

/* ── 입력점 사이를 붓 굵기 기준으로 잘게 나눠 그린다 ──────────────
   붓은 획을 alpha < 1 로 겹쳐 칠한다. 그래서 입력점 간격이 붓 굵기만큼
   벌어지면 겹치는 자리(=입력점)만 진해지고 사이는 연하게 남아,
   한 획인데도 구슬을 꿴 것처럼 점이 줄줄이 생긴다. 빠르게 그을수록
   이벤트 간격이 벌어지니 더 심하다. 도장을 찍는 붓(꽃)은 한술 더 떠서
   입력점마다 뭉쳐 찍히고 그 사이가 텅 빈다.

   여기서 나눠 주면 붓 코드는 긋는 속도를 신경 쓰지 않아도 된다.
   비용은 이벤트 수가 아니라 실제로 그은 거리에 비례한다 —
   천천히 그으면 (dist 가 작아서) 쪼개지 않으므로 느려지지 않는다. */
const MAX_SUB = 64;                       // 폭주 방지 상한

function drawSeg(b, ctx, prev, q, st) {
  if (!prev) { b.seg(ctx, { ...q, x: q.x - 0.01 }, q, st); return; }   // 획의 첫 점 = 점 하나
  const pw = prev.w ?? q.w;
  const span = Math.max(1, Math.min(pw, q.w) * 0.25);
  const dist = Math.hypot(q.x - prev.x, q.y - prev.y);
  const n = Math.min(MAX_SUB, Math.max(1, Math.ceil(dist / span)));
  let a = prev;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const m = (i === n) ? q : {
      x: prev.x + (q.x - prev.x) * t,
      y: prev.y + (q.y - prev.y) * t,
      p: prev.p + (q.p - prev.p) * t,
      w: pw + (q.w - pw) * t
    };
    b.seg(ctx, a, m, st);
    a = m;
  }
}

export function initColoring({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper   = $('paper');
  const cPaint  = $('c-paint');
  const cStroke = $('c-stroke');
  const cLines  = $('c-lines');
  const pctx = cPaint.getContext('2d');
  const sctx = cStroke.getContext('2d');
  const lctx = cLines.getContext('2d', { willReadFrequently: true });

  const bcan = document.createElement('canvas');       // baseline
  const bctx = bcan.getContext('2d');

  let W = 0, H = 0;
  let mask = null;                                     // 밑그림 알파 (물감통 벽)
  let page = PAGES[0];
  let tool = 'crayon';
  let color = COLORS[0];
  let sizeIdx = 1;
  let sticker = '⭐';
  /* 스티커·꽃 그림(Fluent SVG)을 미리 구워 둔다. 안 구워진 채로 찍으면 그 한 번만
     기기 이모지로 나와서, 되돌리기 재생 때 다른 그림으로 바뀐다 (core/emoji.js). */
  preloadEmoji([...STICKERS, ...FLOWERS]);

  /* 내 밑그림 (투명 선화 PNG — linework 저장소). 부모가 넣은 도안(✏️, kind:'sketch')과
     예전에 사진에서 외곽선을 따 넣은 것(📷 — 지금은 안 만든다)이 같은 저장소에 있다 — 계정 동기화(core/sync.js)를
     타서 로그인하면 기기끼리 따라간다. draw 가 이미지를 그리는 것 말고는 기본 밑그림과
     똑같이 취급된다 — 물감통 벽도 그대로 잡힌다.
     (예전엔 도안을 집 NAS sketch 폴더에서 읽었다 — git 히스토리의 naspages.js) */
  let myPages = [];
  const lwImgs = new Map();          // linework id → { img, url }
  const allPages = () => [BLANK, ...PAGES, ...myPages];   // 흰 도화지가 도안 목록 맨 위

  let recs = [];
  let redo = [];
  let cur = null;                                      // 진행 중인 획

  /* 펜이 닿아 있는 동안 계속 나는 소리. 붓마다 재료가 다르다.
     속도는 "얼마나 빨리 긋고 있나" 를 0~1 로 눌러서 넘긴다 —
     빨리 그으면 크게·거칠게 난다. */
  let vox = null, voxAt = 0, voxPt = null;
  let saveTimer = 0;

  /* 브라우저가 끊어 버린 획의 끝점. 곧바로 같은 자리에서 다시 시작하면
     새 획이 아니라 이어 그리는 것으로 본다 (아래 resumeFrom 참고) */
  let lastEnd = null;
  const RESUME_MS = 450;      // 이 시간 안에 다시 닿아야 이어 붙인다
  const RESUME_DIST = 0.10;   // 캔버스 가로폭 대비 허용 거리

  /* ── 레이아웃 ─────────────────────────────────────────── */
  let needDraft = false;

  /** 밑그림 다시 그리기 + 물감통 벽 재계산 + 화면 재생 */
  /* 획을 어디에 저장하나 — 캔버스가 아니라 **밑그림 상자** 기준이다.
     화면을 돌리면 종이 비율이 확 바뀌는데(가로 2.05 ↔ 세로 0.76), 캔버스
     기준으로 저장하면 그 비율대로 그림이 늘어나고 찌그러진다. 밑그림
     기준이면 칠이 그림에 붙어 다니고, 종이 밖으로 나간 부분만 잘린다.
     u,v 는 둘 다 **밑그림 가로폭**으로 나눈 값이라 비율이 보존된다. */
  let ART = artBox(1000, 700);
  const aX = (u) => ART.ox + u * ART.w;
  const aY = (v) => ART.oy + v * ART.w;
  const uOf = (px) => (px - ART.ox) / ART.w;
  const vOf = (py) => (py - ART.oy) / ART.w;

  function refreshPage() {
    if (!W || !H) return;
    drawPage(page, lctx, W, H);
    mask = alphaMask(lctx, W, H);
    replay();
  }

  /* 집게 판 크기 — 세로 화면(6a)은 판의 가로세로 비율(800:520)을 지키며 무대에 꽉 맞추고,
     종이는 판 안쪽이다. 판은 종이 + padding 이라 종이 크기만 박으면 된다.
     가로 화면(12a)은 판이 그림판을 꽉 채우므로(CSS) 종이 상자 크기를 그대로 읽는다. */
  function fitBoard() {
    if (WIDE.matches) {
      paper.style.width = paper.style.height = '';
      const w = paper.clientWidth, h = paper.clientHeight;
      if (w < 60 || h < 40) return null;
      return { W: Math.round(w * DPR), H: Math.round(h * DPR) };
    }
    const st = $('stage').getBoundingClientRect();
    if (st.width < 60 || st.height < 60) return null;
    const k = Math.min((st.width - STAGE_PAD * 2) / BOARD.w, (st.height - STAGE_PAD * 2) / BOARD.h);
    const w = Math.max(80, Math.floor(BOARD.w * k) - BOARD.padX);
    const h = Math.max(56, Math.floor(BOARD.h * k) - BOARD.padY);
    paper.style.width = w + 'px';
    paper.style.height = h + 'px';
    return { W: Math.round(w * DPR), H: Math.round(h * DPR) };
  }

  function layout() {
    // 색칠은 종이 전체가 그리는 자리다. 밑그림은 drawPage() 가 1000×700
    // 비율을 지켜 가운데에 앉히므로, 종이가 넓어지면 그림은 그대로고
    // 마음대로 그릴 여백만 넓어진다 — 원점은 옮기지 않는다.
    const fit = fitBoard();
    if (!fit) return;                                 // 아직 화면에 안 붙었다
    const { W: nW, H: nH } = fit;
    if (nW === W && nH === H) return;

    // 화면을 돌리면 종이 비율이 크게 바뀐다(가로 2.05 ↔ 세로 0.76).
    // 획(recs)은 밑그림 기준이라 그대로 재생하면 되고, 구워 둔 baseline 은
    // **밑그림 상자끼리** 맞춰 옮긴다 — 캔버스에 늘려 붙이면 찌그러진다.
    // 비율을 지키므로 종이 밖으로 나간 자리는 잘린다.
    let old = null;
    const oldArt = ART;
    if (W && H) {
      old = document.createElement('canvas');
      old.width = W; old.height = H;
      old.getContext('2d').drawImage(bcan, 0, 0);
    }
    W = nW; H = nH;
    ART = artBox(W, H);
    for (const cv of [cPaint, cStroke, cLines, bcan]) { cv.width = W; cv.height = H; }
    if (old) {
      const k = ART.s / oldArt.s;
      bctx.drawImage(old, ART.ox - oldArt.ox * k, ART.oy - oldArt.oy * k,
                     old.width * k, old.height * k);
    }

    refreshPage();
    if (needDraft) { needDraft = false; loadDraft(); }
  }

  /* ── 기록 재생 ────────────────────────────────────────── */
  function renderRec(rec, dctx) {
    if (rec.k === 'c') {                  // 전체 지우개 — 기록이라 되돌리기로 살린다
      dctx.clearRect(0, 0, W, H);
      return;
    }
    if (rec.k === 'f') {
      floodFill(dctx, mask, W, H, aX(rec.x), aY(rec.y), hexToRgba(rec.c));
      return;
    }
    if (rec.k === 't') {
      stampText(dctx, rec.e, aX(rec.x), aY(rec.y), rec.z * ART.w, rec.r);
      return;
    }
    const b = BRUSHES[rec.b];
    if (!b) return;
    const st = { color: rec.c, seed: rec.seed, rnd: rng(rec.seed), base: rec.z * ART.w };
    b.init?.(st);
    const target = b.direct ? dctx : sctx;
    if (!b.direct) sctx.clearRect(0, 0, W, H);

    // rec.a = 이어 그린 획의 출발점(앞 획의 끝점). 이게 있어야 재생할 때도
    // 첫 점이 "점 하나"로 찍히지 않고 앞 획과 이어진 선으로 그려진다.
    let prev = null;
    if (rec.a) {
      prev = { x: aX(rec.a[0]), y: aY(rec.a[1]), p: rec.pts[2] ?? 0.5 };
      prev.w = widthFor(b, st.base, prev.p);
    }
    const n = rec.pts.length / 3;
    for (let i = 0; i < n; i++) {
      const q = { x: aX(rec.pts[i * 3]), y: aY(rec.pts[i * 3 + 1]), p: rec.pts[i * 3 + 2] };
      q.w = widthFor(b, st.base, q.p);
      drawSeg(b, target, prev, q, st);
      prev = q;
    }
    if (!b.direct) {
      dctx.save();
      dctx.globalAlpha = b.alpha;
      dctx.globalCompositeOperation = b.blend;
      dctx.drawImage(cStroke, 0, 0);
      dctx.restore();
      sctx.clearRect(0, 0, W, H);
    }
  }

  function replay() {
    if (!W || !H) return;
    pctx.clearRect(0, 0, W, H);
    pctx.drawImage(bcan, 0, 0);
    for (const r of recs) renderRec(r, pctx);
    sctx.clearRect(0, 0, W, H);
    resetStrokeLayerStyle();
    updateButtons();
  }

  function pushRec(rec) {
    recs.push(rec);
    redo.length = 0;
    while (recs.length > MAX_RECS) renderRec(recs.shift(), bctx);   // 오래된 획을 구워 넣기
    updateButtons();
    scheduleAutosave();
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function resetStrokeLayerStyle() {
    cStroke.style.opacity = '1';
    cStroke.style.mixBlendMode = 'normal';
  }

  /**
   * 방금 브라우저가 끊은 획을 이어 그리는 상황인가?
   * 아이패드에서는 손바닥이 닿거나 알림이 뜨면 pointercancel 이 날아와
   * 펜을 떼지 않았는데도 획이 끝난다. 그대로 새 획을 시작하면 시작점마다
   * 동그란 점이 찍혀서 "중간에 펜을 뗀 것처럼" 보인다.
   * @returns 이어 붙일 출발점 {x,y,p} 또는 null
   */
  function resumeFrom(pt) {
    const L = lastEnd;
    lastEnd = null;
    if (!L) return null;
    if (performance.now() - L.at > RESUME_MS) return null;
    if (L.tool !== tool || L.color !== color || L.sizeIdx !== sizeIdx) return null;
    if (Math.hypot(pt.x - L.x, pt.y - L.y) > RESUME_DIST * ART.w) return null;
    return { x: L.x, y: L.y, p: L.p };
  }

  function onStart(pt) {
    lastEnd = (tool === 'fill' || tool === 'sticker') ? null : lastEnd;
    if (tool === 'fill')    { doFill(pt); return; }
    if (tool === 'sticker') { doSticker(pt); return; }

    const b = BRUSHES[tool];
    if (!b) return;
    const seed = (Math.random() * 1e9) | 0;
    const from = resumeFrom(pt);
    const rec = { k: 's', b: tool, c: color, z: SIZES[sizeIdx], seed, pts: [] };
    if (from) {
      rec.a = [uOf(from.x), vOf(from.y)];  // 재생용 출발점
      rec.cont = 1;                       // 되돌리기는 이어진 조각을 묶어서 취소한다
    }
    cur = {
      b, rec,
      st:  { color, seed, rnd: rng(seed), base: SIZES[sizeIdx] * ART.w },
      prev: from, sm: from ? { x: from.x, y: from.y } : null
    };
    b.init?.(cur.st);
    vox?.stop();
    vox = voice(tool);
    voxAt = performance.now(); voxPt = pt;
    if (!b.direct) {
      sctx.clearRect(0, 0, W, H);
      cStroke.style.opacity = String(b.alpha);
      cStroke.style.mixBlendMode = b.blend === 'multiply' ? 'multiply' : 'normal';
    }
    addPoint(pt, !from);
  }

  function addPoint(pt, first) {
    const c = cur;
    if (!c) return;
    // 손떨림 제거용 지수평활. 값이 크면 반응이 빠르고 작으면 부드럽다
    if (!c.sm) c.sm = { x: pt.x, y: pt.y };
    else { c.sm.x += (pt.x - c.sm.x) * 0.55; c.sm.y += (pt.y - c.sm.y) * 0.55; }

    const q = { x: c.sm.x, y: c.sm.y, p: pt.p };
    if (!first && c.prev &&
        Math.hypot(q.x - c.prev.x, q.y - c.prev.y) < (c.b.step ?? 1.2) * DPR) return;

    q.w = widthFor(c.b, c.st.base, q.p);
    drawSeg(c.b, c.b.direct ? pctx : sctx, c.prev, q, c.st);
    c.rec.pts.push(uOf(q.x), vOf(q.y), q.p);
    c.prev = q;
  }

  function onEnd(info) {
    vox?.stop(); vox = null; voxPt = null;
    const c = cur;
    if (!c) return;
    cur = null;
    // 펜을 뗀 게 아니라 브라우저가 끊은 거라면 끝점을 남겨 둔다 → 이어 그리기
    lastEnd = (info?.canceled && c.prev)
      ? { at: performance.now(), x: c.prev.x, y: c.prev.y, p: c.prev.p,
          tool, color, sizeIdx }
      : null;
    if (!c.rec.pts.length) { sctx.clearRect(0, 0, W, H); resetStrokeLayerStyle(); return; }
    if (!c.b.direct) {
      pctx.save();
      pctx.globalAlpha = c.b.alpha;
      pctx.globalCompositeOperation = c.b.blend;
      pctx.drawImage(cStroke, 0, 0);
      pctx.restore();
      sctx.clearRect(0, 0, W, H);
    }
    resetStrokeLayerStyle();
    pushRec(c.rec);
  }

  function doFill(pt) {
    if (!mask) return;
    if (floodFill(pctx, mask, W, H, pt.x, pt.y, hexToRgba(color))) {
      pushRec({ k: 'f', c: color, x: uOf(pt.x), y: vOf(pt.y) });
      sfx.fill();
    }
  }

  function doSticker(pt) {
    const rec = {
      k: 't', e: sticker, x: uOf(pt.x), y: vOf(pt.y),
      z: SIZES[sizeIdx] * 3.6, r: (Math.random() - 0.5) * 0.5
    };
    renderRec(rec, pctx);
    pushRec(rec);
    sfx.sticker();
  }

  /** 마지막 입력점 사이의 속도를 0~1 로 눌러서 돌려준다 (px/ms 를 3 으로 나눔) */
  function penSpeed(pt) {
    const now = performance.now();
    const dt = Math.max(1, now - voxAt);
    const d = voxPt ? Math.hypot(pt.x - voxPt.x, pt.y - voxPt.y) / DPR : 0;
    voxAt = now; voxPt = pt;
    return Math.min(1, d / dt / 3);
  }

  attachPen(paper, {
    getSize: () => [W, H],
    onStart,
    onMove: (pts) => {
      if (!cur) return;
      for (const p of pts) addPoint(p, false);
      const last = pts[pts.length - 1];
      vox?.move(penSpeed(last), last.p);
    },
    onEnd
  });

  /* ── 되돌리기 / 지우기 ────────────────────────────────── */
  /* 끊겼다 이어진 획(cont)은 아이 눈에 한 획이므로 묶어서 되돌린다 */
  function undo() {
    if (!recs.length) return;
    do { redo.push(recs.pop()); } while (recs.length && redo[redo.length - 1].cont);
    replay(); sfx.undo(); scheduleAutosave();
  }

  function redoOne() {
    if (!redo.length) return;
    do {
      const r = redo.pop();
      renderRec(r, pctx);
      recs.push(r);
    } while (redo.length && redo[redo.length - 1].cont);
    updateButtons(); sfx.tap(); scheduleAutosave();
  }

  /* 다 지우기도 기록 하나(k:'c')다 — 지우기 직전 그림이 recs 에 남아 있어서
     되돌리기(↩)로 살아난다. 오래돼 baseline 에 구워질 때도 baseline 을 지운다. */
  function clearAll() {
    const rec = { k: 'c' };
    renderRec(rec, pctx);
    pushRec(rec);
    sfx.swish();
    paper.classList.remove('flash');
    void paper.offsetWidth;                         // 애니메이션 다시 걸기
    paper.classList.add('flash');
  }

  function updateButtons() {
    $('btn-undo').disabled = !recs.length;
    $('btn-redo').disabled = !redo.length;
  }

  /* ── 자동 저장 / 불러오기 ─────────────────────────────── */
  let savePending = false;
  /* 초안 저장 — 실패를 삼키지 않는다. 예전엔 catch(() => {}) 라 저장 공간이 차도 아무 말이
     없었고, 다음에 열면 그리던 그림이 없었다. 처음 실패했을 때 한 번만 알리고(1.5초마다
     저장하므로 매번 띄우면 화면을 덮는다) 다시 저장되면 풀린다. */
  let draftFailed = false;
  const putDraft = (id, b) => drafts.put(id, b).then(
    () => { draftFailed = false; },
    (e) => {
      if (draftFailed) return;
      draftFailed = true;
      toast(isFull(e) ? '저장 공간이 모자라요 — 내 그림을 몇 장 지워 주세요' : '그리던 그림을 저장하지 못했어요', 3500);
    });
  function scheduleAutosave() {
    clearTimeout(saveTimer);
    savePending = true;
    saveTimer = setTimeout(() => {
      // 그리는 도중에는 미룬다. PNG 인코딩은 무거워서 획 한가운데서 돌면
      // 눈에 띄게 끊긴다 (아이가 잠깐 멈추기만 해도 타이머가 터진다)
      if (cur) { scheduleAutosave(); return; }
      savePending = false;
      const id = page.id;
      cPaint.toBlob(b => { if (b) putDraft(id, b); }, 'image/png');
    }, 1500);
  }
  /** 기다리던 저장을 지금 — 다른 그림으로 바꾸기 직전에 부른다. 안 그러면 마지막 1.5초
      획이 날아가거나, 늦게 터진 타이머가 **바뀐 그림 이름**으로 저장한다
      (toBlob 은 부른 순간의 캔버스를 찍으므로 곧바로 지워도 된다) */
  function flushSave() {
    if (!savePending) return;
    clearTimeout(saveTimer);
    savePending = false;
    const id = page.id;
    cPaint.toBlob(b => { if (b) putDraft(id, b); }, 'image/png');
  }

  async function loadDraft() {
    try {
      const d = await drafts.get(page.id);
      if (!d?.blob) return;
      const img = await createImageBitmap(d.blob);
      // 저장할 때의 밑그림 상자는 이미지 크기만으로 되계산된다 (artBox 는
      // 캔버스 크기의 함수라 따로 기록해 둘 필요가 없다). 그때와 지금의
      // 상자를 맞춰 붙여야 세로로 저장한 그림이 가로에서 안 찌그러진다.
      const a0 = artBox(img.width, img.height);
      const k = ART.s / a0.s;
      bctx.clearRect(0, 0, W, H);
      bctx.drawImage(img, ART.ox - a0.ox * k, ART.oy - a0.oy * k,
                     img.width * k, img.height * k);
      img.close?.();
      recs = []; redo = [];
      replay();
    } catch { /* 초안이 없거나 깨졌으면 그냥 빈 종이 */ }
  }

  /* ── 완성작 저장 ──────────────────────────────────────── */
  function exportCanvas() {
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const o = out.getContext('2d');
    o.fillStyle = '#fffdf7';
    o.fillRect(0, 0, W, H);
    o.drawImage(cPaint, 0, 0);
    o.drawImage(cLines, 0, 0);
    return out;
  }

  function saveWork() {
    exportCanvas().toBlob(async (blob) => {
      if (!blob) return;
      try { await works.add(blob, page.id); sfx.save(); toast('내 그림에 저장했어요! 🖼️'); }
      catch (e) { toast(isFull(e) ? '저장 공간이 모자라요 — 내 그림을 몇 장 지워 주세요' : '저장하지 못했어요', 3500); }
    }, 'image/png');
  }

  /* ── 도구 트레이 ──────────────────────────────────────── */
  function buildTools() {
    const strip = $('tool-strip');
    strip.innerHTML = '';
    for (const id of TOOL_ORDER) {
      const meta = BRUSHES[id] || SPECIAL[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tool' + (id === tool ? ' is-on' : '');
      b.dataset.tool = id;
      b.setAttribute('aria-label', meta.label);         // 화면엔 아이콘만 (6a)
      b.innerHTML = `<span class="ico">${toolIcon(meta.id, 34)}</span>`;
      b.addEventListener('click', () => selectTool(id));
      strip.appendChild(b);
    }
  }

  function selectTool(id) {
    tool = id;
    for (const el of document.querySelectorAll('.tool'))
      el.classList.toggle('is-on', el.dataset.tool === id);
    sfx.tool(id);
    if (id === 'sticker') openPopover();          // 스티커는 무엇을 찍을지 먼저 고른다
  }

  function buildSizes() {
    const strip = $('size-strip');
    strip.innerHTML = '';
    SIZE_DOT.forEach((d, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'size' + (i === sizeIdx ? ' is-on' : '');
      b.innerHTML = `<i style="width:${d}px;height:${d}px"></i>`;
      b.setAttribute('aria-label', ['가늘게', '보통', '굵게'][i]);
      b.addEventListener('click', () => {
        sizeIdx = i; sfx.tap();
        for (const el of strip.children) el.classList.remove('is-on');
        b.classList.add('is-on');
      });
      strip.appendChild(b);
    });
  }

  /* ── 크레파스 상자 / 스티커 고르기 ───────────────────── */
  function buildCrayons() {
    const strip = $('crayon-strip');
    strip.innerHTML = '';
    COLORS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'crayon';
      b.dataset.color = c;
      b.style.setProperty('--c', c);
      b.style.setProperty('--h', CRAYON_H[i] + 'px');
      b.setAttribute('aria-label', enColor(c) || c);
      b.innerHTML = '<i class="tip"></i><i class="body"></i>';
      b.addEventListener('click', () => pickColor(c));
      strip.appendChild(b);
    });
    updateColorUI();
  }

  /* 고른 크레파스에 테두리, 굵기 점은 지금 색으로 */
  function updateColorUI() {
    for (const el of $('crayon-strip').children)
      el.classList.toggle('is-on', el.dataset.color === color);
    $('size-strip').style.setProperty('--dot', color);
  }

  function openPopover() {
    const grid = $('palette-grid');
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = 'repeat(10,1fr)';
    for (const s of STICKERS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sw' + (s === sticker ? ' is-on' : '');
      b.style.background = '#f6efe2';
      b.style.font = '26px/46px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
      b.style.display = 'grid';
      b.style.placeItems = 'center';
      // Fluent SVG 로 보여 준다 — 찍히는 그림과 같아야 한다. 표에 없으면 글자 그대로.
      b.innerHTML = emojiSvg(s, 32) || s;
      b.addEventListener('click', () => { sticker = s; sfx.sticker(); closePopover(); });
      grid.appendChild(b);
    }
    $('popover-color').hidden = false;
  }

  const closePopover = () => { $('popover-color').hidden = true; };

  function pickColor(c) {
    color = c;
    // 색을 골랐다는 건 그 색으로 그리겠다는 뜻 — 색이 없는 도구면 크레용으로
    if (tool === 'eraser' || tool === 'sticker') selectTool('crayon');
    updateColorUI();
    sfx.tap();
    const en = enColor(c);                         // 고른 색을 영어로 ("Red") — 탭 안이라 iOS 도 난다
    if (en) say(en, 'en-US');
  }

  /* ── 내 밑그림 (도안 · 예전 사진) ─────────────────────── */
  /* 내 그림 이름 — 팝업에서 꾹 눌러 바꾼 것만 { uid: 이름 } 으로 적는다. haichu.* 열쇠라
     로그인하면 드라이브로 같이 맞춰진다 (linework 파일은 만들면 안 바뀌는 것으로 맞추므로
     이름을 기록 안에 넣으면 다른 기기로 안 간다) */
  const LW_NAMES = 'haichu.lwNames';
  const lwNames = () => { try { return JSON.parse(localStorage.getItem(LW_NAMES)) || {}; } catch { return {}; } };
  function setLwName(key, name) {
    const m = lwNames();
    if (name) m[key] = name; else delete m[key];
    try { localStorage.setItem(LW_NAMES, JSON.stringify(m)); } catch { /* 못 적어도 이번 화면엔 보인다 */ }
  }
  /** 지우는 중(되돌리기를 기다리는) 밑그림 id — 목록에서는 바로 빠지고 3.5초 뒤 정말 지운다 */
  const dying = new Set();
  /** 저장된 선화들을 읽어 페이지 목록을 맞춘다 */
  async function refreshLinework() {
    let items = [];
    try { items = await linework.all(); } catch { /* 저장소를 못 열면 기본 그림만 */ }
    for (const rec of items) {
      if (lwImgs.has(rec.id)) continue;
      const url = URL.createObjectURL(rec.blob);
      const img = new Image();
      try {
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
        lwImgs.set(rec.id, { img, url });
      } catch { URL.revokeObjectURL(url); }
    }
    for (const [id, e] of lwImgs)              // 지워진 것 정리
      if (!items.some(r => r.id === id)) { URL.revokeObjectURL(e.url); lwImgs.delete(id); }
    const ok = items.filter(r => lwImgs.has(r.id) && !dying.has(r.id));
    const names = lwNames();
    const mk = (rec, defName) => {
      const key = rec.uid || '#' + rec.id;
      return {
        id: 'lw' + rec.id, lw: rec.id, key, sketch: rec.kind === 'sketch', defName, name: names[key] || defName,
        draw: (c) => c.drawImage(lwImgs.get(rec.id).img, 0, 0, 1000, 700)
      };
    };
    // 도안이 먼저(넣은 순서대로 번호), 사진 밑그림이 뒤
    myPages = [...ok.filter(r => r.kind === 'sketch').map((r, i) => mk(r, '도안 ' + (i + 1))),
               ...ok.filter(r => r.kind !== 'sketch').map(r => mk(r, '내 사진'))];
  }

  /* 🖼️ 그림 추가 — 미리 만든 도안(선 그림)을 넣는다. 밝기를 잉크로 바꿀 뿐이다
     (sketchpage.js). 사진 → 외곽선 변환은 뺐다 — 예전에 그렇게 넣은 "내 사진" 카드는
     그대로 보이고 지울 수 있다. linework 저장소에 kind:'sketch' 로 들어가 계정으로 동기화된다 */
  const addInput = document.createElement('input');
  addInput.type = 'file';
  addInput.accept = 'image/*';
  addInput.multiple = true;
  addInput.addEventListener('change', () => {
    const files = [...addInput.files];
    addInput.value = '';
    addSketches(files);
  });
  /** 도안 넣기 — 파일 고르기와 끌어다 놓기가 같이 쓴다 */
  async function addSketches(files) {
    files = files.filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    toast('그림을 넣는 중… ✏️', 60000);
    let firstId = null, n = 0;
    for (const f of files) {
      try {
        const blob = await imageToSketch(f);
        if (!blob) continue;
        const id = await linework.add(blob, { kind: 'sketch' });
        if (firstId == null) firstId = id;
        n++;
      } catch { /* 한 장이 깨져도 나머지는 계속 */ }
    }
    await refreshLinework();
    buildPageSheet();
    if (firstId == null) { toast('그림을 넣지 못했어요'); return; }
    closePick();
    openPage('lw' + firstId);
    const done = n > 1 ? `도안 ${n}장을 넣었어요! ✏️` : '도안이 생겼어요! ✏️';
    // 계정에 바로 올린다 (저장소 변경으로 3초 뒤에 도는 걸 당긴다).
    // 로그인 안 했으면 이 기기에만 있다는 걸 알려 준다 — 부모가 "계정에 저장" 을 기대하고 넣는다
    if (!loggedIn()) { toast(done + ' 이 기기에만 저장했어요 — 설정에서 구글 로그인하면 계정에 올라가요', 4500); return; }
    toast(done + ' 계정에 올리는 중… ☁️', 60000);
    const ok = await syncNow();
    toast(ok ? '계정에 저장했어요 ☁️' : '계정에 못 올렸어요 — 다음 동기화 때 다시 올려요', ok ? 1800 : 3500);
  }

  /** 내 그림 ✕ — 확인창 없이 바로 목록에서 빼고(10c 2차) 3초 "되돌리기" 토스트를 띄운다.
      정말 지우는 건(저장소·초안·이름 · 동기화 묘비) 되돌리기 시간이 지난 뒤다 */
  async function removeLinework(p) {
    if (dying.has(p.lw)) return;
    dying.add(p.lw);
    const t = setTimeout(async () => {
      dying.delete(p.lw);
      try { await linework.del(p.lw); } catch { /* 못 지워도 그냥 둔다 */ }
      drafts.del('lw' + p.lw).catch(() => {});
      setLwName(p.key, '');
      await refreshLinework();
      buildRail();
    }, 3500);
    await refreshLinework();
    buildPageSheet();
    sfx.clear();
    if (page.lw === p.lw) openPage(PAGES[0].id);
    toast(`"${p.name}" 을 지웠어요`, 3000, { label: '되돌리기', run: async () => {
      clearTimeout(t);
      dying.delete(p.lw);
      await refreshLinework();
      buildPageSheet();
      sfx.tap();
    } });
  }

  /* ── 그림 고르기 ──────────────────────────────────────── */
  /** 그림 카드 하나 — 팝업의 그림책·내 그림과 왼쪽 미리보기가 같이 쓴다.
      label 은 썸네일 아래에 붙일 요소(없으면 그림만) */
  function pageCard(p, cls, label, onPick) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = cls;
    card.dataset.page = p.id;
    card.setAttribute('aria-label', p.name);
    const cv = document.createElement('canvas');
    cv.width = 300; cv.height = 210;
    drawPage(p, cv.getContext('2d'), 300, 210);
    card.append(cv);
    if (label) card.append(label);
    card.addEventListener('click', () => onPick(p));
    return card;
  }
  const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  /* 그림 고르기 팝업 10c "두 갈래" (design_handoff_home_redesign/색칠하기 팝업 10c 가이드.md)
     왼쪽 = 내 도안(예시 카드 · 도안 넣기 · 내 그림) · 오른쪽 = 분류 칩 + 4열 그림책.
     뒤로 가기로도 닫히게 열 때 기록을 하나 쌓고, 다른 길로 닫으면 그 기록을 걷는다. */
  let pickCat = '전부';
  const sheet = $('sheet-pages');
  function openPick() {
    buildPageSheet();
    sheet.hidden = false;
    try { history.pushState({ pick: 1 }, ''); } catch { /* 기록을 못 쌓아도 팝업은 연다 */ }
  }
  function closePick() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    if (history.state?.pick) history.back();
  }
  window.addEventListener('popstate', () => { sheet.hidden = true; });
  function pickPage(q) {
    closePick();
    if (q.id === page.id) return;
    sfx.tap();
    openPage(q.id);                     // 칠하던 그림은 openPage 의 flushSave 가 먼저 저장한다
  }
  function buildBook() {
    const grid = $('page-grid');
    grid.innerHTML = '';
    for (const p of PAGES) {
      if (pickCat !== '전부' && p.cat !== pickCat) continue;
      const row = el('div', 'row', '');
      row.append(el('span', 'nm', p.name), el('span', 'ct', p.cat || ''));
      const c = pageCard(p, 'pick-card', row, pickPage);
      c.classList.toggle('is-on', p.id === page?.id);
      grid.appendChild(c);
    }
    for (const b of $('pick-cats').children) b.classList.toggle('is-on', b.dataset.cat === pickCat);
  }
  /** 내 그림 카드 (10c 2차) — 탭하면 그 그림, 0.6초 꾹 누르면 이름 바꾸기, 오른쪽 위 ✕ 는 지우기.
      안에 입력칸이 들어가야 해서 button 이 아니라 div 다 */
  function mineCard(p) {
    const card = document.createElement('div');
    card.className = 'pick-mcard';
    card.dataset.page = p.id;
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.setAttribute('aria-label', p.name);
    card.classList.toggle('is-on', p.id === page?.id);
    const cv = document.createElement('canvas');
    cv.width = 300; cv.height = 210;
    drawPage(p, cv.getContext('2d'), 300, 210);
    const nm = el('span', 'nm', p.name);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'pick-del';
    del.setAttribute('aria-label', p.name + ' 지우기');
    del.innerHTML = '<i><svg viewBox="0 0 48 48" width="16" height="16" fill="none" stroke="#5a4b34" stroke-width="5" stroke-linecap="round"><path d="M14 14l20 20M34 14L14 34"/></svg></i>';
    del.addEventListener('pointerdown', (e) => e.stopPropagation());   // 카드 탭·꾹 누르기와 겹치지 않게
    del.addEventListener('click', (e) => { e.stopPropagation(); removeLinework(p); });
    card.append(cv, nm, del);

    let lp = 0, held = false, swallow = false, input = null;
    // 끝내기: 엔터 · 입력칸 밖을 누름. blur 에만 기대지 않는다 — iOS 는 입력칸 밖의 포커스 못 받는
    // 곳을 눌러도 blur 가 안 오고(키보드가 그대로), 창이 포커스를 잃은 동안에도 안 온다
    // 편집하던 카드의 그림을 눌러 끝낸 것은 "그림 열기" 가 아니다 (swallow)
    const outside = (e) => { if (e.target === input) return; if (card.contains(e.target)) swallow = true; finish(); };
    function finish() {
      if (!input) return;
      const box = input;
      input = null;                                 // 아래 blur 로 다시 들어와도 한 번만
      document.removeEventListener('pointerdown', outside, true);
      const v = box.value.trim().slice(0, 8);
      p.name = v || p.defName;                      // 빈 이름이면 원래 이름으로
      setLwName(p.key, v && v !== p.defName ? v : '');
      nm.textContent = p.name;
      card.setAttribute('aria-label', p.name);
      del.setAttribute('aria-label', p.name + ' 지우기');
      box.blur();                                   // 아이패드 키보드를 내린다
      box.replaceWith(nm);
      card.classList.remove('is-edit');
    }
    function edit() {
      held = true;
      sfx.tap();
      card.classList.add('is-edit');
      input = document.createElement('input');
      input.value = p.name;
      input.maxLength = 8;
      input.setAttribute('aria-label', '이름');
      input.addEventListener('pointerdown', (e) => e.stopPropagation());
      input.addEventListener('click', (e) => e.stopPropagation());
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); finish(); } });
      input.addEventListener('blur', finish);
      document.addEventListener('pointerdown', outside, true);
      nm.replaceWith(input);
      input.focus();                                // 데스크톱은 여기서, 아이패드는 손을 뗄 때(아래) 키보드가 뜬다
    }
    card.addEventListener('pointerdown', () => {
      if (input) return;
      held = false;
      clearTimeout(lp);
      lp = setTimeout(edit, 600);
    });
    card.addEventListener('pointerup', () => {
      clearTimeout(lp);
      // iOS 는 사용자 동작 안에서만 키보드를 띄운다 — 꾹 누른 손을 떼는 순간 다시 잡아 준다
      if (held && input) { input.focus(); input.select(); }
    });
    for (const ev of ['pointercancel', 'pointerleave']) card.addEventListener(ev, () => clearTimeout(lp));
    card.addEventListener('click', () => {
      if (swallow) { swallow = false; return; }
      if (held || input) return;
      pickPage(p);
    });
    card.addEventListener('contextmenu', (e) => e.preventDefault());
    return card;
  }

  function buildPageSheet() {
    const cats = $('pick-cats');
    if (!cats.children.length)
      for (const c of ['전부', ...CATS]) {
        const b = el('button', 'pick-chip', c);
        b.type = 'button'; b.dataset.cat = c;
        b.addEventListener('click', () => { if (pickCat === c) return; pickCat = c; sfx.tap(); buildBook(); });
        cats.appendChild(b);
      }
    buildBook();
    // 내 그림 — 넣은 도안(+ 예전 사진 밑그림). 최근 것이 왼쪽, 둘을 넘으면 가로로 민다
    const mine = $('pick-mine');
    mine.innerHTML = '';
    for (const p of [...myPages].sort((a, b) => b.lw - a.lw)) mine.appendChild(mineCard(p));
    $('pick-mine-lbl').hidden = mine.hidden = !myPages.length;
    buildRail();                                      // 시트를 다시 짤 때는 그림 목록이 바뀐 때다
  }

  /* 왼쪽 도안 미리보기 — 위아래로 스크롤해 짚으면 그 그림이 열린다.
     글자를 못 읽는 나이라 이름 없이 그림만. 지금 그림은 앱 공통 선택 표시 */
  let railKey = '';
  const RAIL_TILTS = ['-3deg', '2deg', '-1.5deg', '3deg', '-2deg', '1.5deg'];
  const RAIL_TAPES = ['rgba(255,214,102,.8)', 'rgba(127,209,138,.7)', 'rgba(122,184,242,.7)', 'rgba(255,143,196,.7)'];
  function buildRail() {
    const rail = $('page-rail');
    const pages = allPages();
    const key = pages.map(p => p.id).join(',');
    if (key !== railKey) {                            // 목록이 같으면 다시 그리지 않는다 (썸네일 굽기가 제일 비싸다)
      railKey = key;
      rail.innerHTML = '';
      // 11a 코르크 메모판 — 폴라로이드마다 순서대로 기울기·테이프 색 (지금 그림은 CSS 가 똑바로 세운다)
      pages.forEach((p, i) => {
        const card = pageCard(p, 'rail-card', null, (q) => {
          if (q.id === page.id) return;
          sfx.tap();
          openPage(q.id);
        });
        card.style.setProperty('--tilt', RAIL_TILTS[i % RAIL_TILTS.length]);
        card.style.setProperty('--tape', RAIL_TAPES[i % RAIL_TAPES.length]);
        if (p.blank) {                                // 흰 도화지 — 빈 종이에 크레파스 하나 (자유 그리기)
          card.classList.add('blank');
          card.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 48 48" aria-hidden="true">' +
            '<g transform="rotate(-35 24 24)"><rect x="8" y="18" width="28" height="12" rx="3" fill="#ff8a3d"/>' +
            '<rect x="14" y="18" width="10" height="12" fill="#ffd166"/>' +
            '<path d="M36 18l8 6-8 6z" fill="#e8762a"/></g></svg>');
        }
        rail.appendChild(card);
      });
      // 맨 아래 = 도안 불러오기 — 바로 이미지 고르기 (팝업의 "도안 넣기" 와 같다)
      const add = document.createElement('button');
      add.type = 'button';
      add.className = 'rail-card add';
      add.setAttribute('aria-label', '도안 불러오기');
      add.innerHTML = '<svg viewBox="0 0 48 48" fill="none" stroke="#e8762a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="5" y="9" width="30" height="26" rx="6"/><path d="M11 29l6-6 5 5 4-4 5 5"/>' +
        '<circle cx="37" cy="35" r="9" fill="#ff8a3d" stroke="#fff" stroke-width="3"/>' +
        '<path d="M37 31v8M33 35h8" stroke="#fff" stroke-width="3"/></svg>';
      add.addEventListener('click', () => { sfx.tap(); addInput.click(); });
      rail.appendChild(add);
    }
    markRail();
  }
  function markRail() {
    const rail = $('page-rail');
    let on = null;
    for (const c of rail.querySelectorAll('.rail-card[data-page]')) {
      const hit = c.dataset.page === page?.id;
      c.classList.toggle('is-on', hit);
      if (hit) on = c;
    }
    // 지금 그림이 보이게 (무작위로 열린 그림이 목록 아래쪽일 수 있다)
    if (on) {
      const r = rail.getBoundingClientRect(), c = on.getBoundingClientRect();
      if (c.top < r.top || c.bottom > r.bottom)
        rail.scrollTop += (c.top + c.height / 2) - (r.top + r.height / 2);
    }
  }

  async function openPage(id) {
    flushSave();                        // 앞 그림의 마지막 획부터 그 그림 이름으로
    page = allPages().find(x => x.id === id) || PAGES[0];
    markRail();
    localStorage.setItem('lastPage', page.id);
    recs = []; redo = [];
    if (W && H) {
      bctx.clearRect(0, 0, W, H);
      refreshPage();                    // 크기는 그대로여도 밑그림은 바뀌었다
      await loadDraft();
    } else {
      // 아직 크기를 모를 때: ResizeObserver 가 크기를 잡는 순간 이어서 처리된다
      needDraft = true;
      layout();
    }
  }

  /* ── 아래쪽 버튼 ──────────────────────────────────────── */
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redoOne);
  $('btn-save').addEventListener('click', saveWork);
  $('btn-home').addEventListener('click', () => { clearTimeout(saveTimer); scheduleAutosaveNow(); goHome(); });
  // 위쪽 줄 ⚙ = 색칠하기 설정 = 그림 고르기 팝업 (예전 "다른 그림" 자리 — 6a 2026-12-10 에 톱니로)
  $('btn-color-settings').addEventListener('click', () => { openPick(); sfx.tap(); });
  $('btn-pages-close').addEventListener('click', closePick);
  $('btn-pick-add').addEventListener('click', () => { sfx.tap(); addInput.click(); });
  /* 끌어다 놓기 — 팝업 어디에 놓아도 도안 넣기다(PC 탐색기 · 아이패드 파일 앱 나란히 보기에서).
     끄는 동안 도안 넣기 버튼에 점선 테를 두른다. dragenter/leave 는 자식 요소를 지날 때마다
     짝으로 오므로 수를 세어 0 이 될 때만 끈다. 파일이 아닌 끌기(글자 등)는 모른 척한다 */
  let dragN = 0;
  // 팝업 밖에 잘못 놓으면 브라우저가 그 그림 파일로 넘어가 버린다(칠하던 화면이 사라짐) — 막기만 한다
  for (const ev of ['dragover', 'drop'])
    window.addEventListener(ev, (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  const isFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  const dropOn = (on) => $('btn-pick-add').classList.toggle('is-drop', on);
  sheet.addEventListener('dragenter', (e) => { if (!isFiles(e)) return; e.preventDefault(); dragN++; dropOn(true); });
  sheet.addEventListener('dragover', (e) => { if (!isFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  sheet.addEventListener('dragleave', (e) => { if (!isFiles(e)) return; if (--dragN <= 0) { dragN = 0; dropOn(false); } });
  sheet.addEventListener('drop', (e) => {
    if (!isFiles(e)) return;
    e.preventDefault();
    dragN = 0; dropOn(false);
    const files = [...e.dataTransfer.files];
    if (!files.some(f => f.type.startsWith('image/'))) { toast('그림 파일을 놓아 주세요'); return; }
    sfx.tap();
    addSketches(files);
  });
  /* 도안 만들기 (10c 3차) — 부모가 Gemini 에서 사진 + 이 문구로 도안을 만들어 저장하고, 돌아와
     "도안 넣기" 로 넣는다. 복사와 새 창 열기를 **같은 탭 안에서** 한다 — 사파리는 사용자 탭에서만
     클립보드 쓰기와 팝업을 허락한다. 새 창은 a 의 기본 동작(target=_blank)이라 preventDefault 하지 않는다.
     홈 화면 앱(standalone)에서는 사파리 창으로 열린다 — 정상. 부모 잠금은 디자인에서 미정 */
  const MAKE_PROMPT = '색칠놀이용 도안으로 변환해줘';
  let copiedTimer = 0;
  $('pick-make').addEventListener('click', () => {
    const done = () => {
      $('pick-copied').hidden = false;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => { $('pick-copied').hidden = true; }, 2500);
    };
    const fallback = () => {                       // 클립보드 API 를 못 쓸 때 (http 로컬 주소 등)
      const t = document.createElement('textarea');
      t.value = MAKE_PROMPT;
      t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); } catch { /* 복사를 못 해도 새 창은 열린다 */ }
      t.remove();
      done();
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(MAKE_PROMPT).then(done, fallback);
    else fallback();
    sfx.tap();
  });
  $('btn-color-close').addEventListener('click', closePopover);
  $('popover-color').addEventListener('click', (e) => { if (e.target.id === 'popover-color') closePopover(); });
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closePick(); });

  function scheduleAutosaveNow() {
    savePending = false;
    const id = page.id;
    cPaint.toBlob(b => { if (b) putDraft(id, b); }, 'image/png');
  }

  /* 전체 지우개 — 1.2초 꾹 누르기. 아이가 실수로 다 날리는 걸 막는 잠금장치다.
     누르는 동안 버튼 테두리를 따라 분홍 게이지가 돌아 차고(6a 시안), 중간에 떼면 0.2초에 걸쳐
     되돌아간다. 짧게 탭만 하면 종이 위에 "꾹 누르고 있으면…" 안내가 뜬다. */
  (function holdToClear() {
    const btn = $('btn-clear');
    const ring = btn.querySelector('.clear-ring');
    const bar = ring.querySelector('rect');          // pathLength 100 — 남은 만큼(dashoffset)을 줄여 채운다
    const gauge = { classList: ring.classList, set: (r) => { bar.style.strokeDashoffset = String(100 - r * 100); } };
    const tip = $('clear-tip');
    let t0 = 0, raf = 0, tipTimer = 0, held = false;
    const showTip = () => {
      tip.hidden = false;
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => { tip.hidden = true; }, 1500);
    };
    const tick = () => {
      if (!held) return;                              // 뗀 뒤에 늦게 온 프레임 (rAF 를 갈아 끼운 점검 환경 등)
      const r = Math.min(1, (performance.now() - t0) / CLEAR_HOLD);
      gauge.set(r);
      if (r >= 1) { raf = 0; held = false; gauge.classList.add('back'); gauge.set(0); clearAll(); return; }
      raf = requestAnimationFrame(tick);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      gauge.classList.remove('back');
      tip.hidden = true;
      held = true; t0 = performance.now(); tick();
    });
    const stop = () => {
      if (!held) return;                              // 다 차서 지웠거나 안 누르고 있었다
      held = false; cancelAnimationFrame(raf); raf = 0;
      gauge.classList.add('back'); gauge.set(0);
      showTip();
    };
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, stop);
  })();

  /* 12a — 가로 화면이면 홈 묶음은 도안 목록 아래(.rail-col), 크레파스 상자·굵기는 그림판 오른쪽
     열(.crayon-col)로 옮기고, 세로 화면이면 아래쪽 줄(6a)로 되돌린다. 노드를 옮기는 것이라 단 리스너는
     그대로 산다. CSS 의 @media (min-aspect-ratio:1/1) 와 같은 조건이다. */
  function placeControls() {
    const nav = document.querySelector('#screen-coloring .nav-group');
    const box = document.querySelector('#screen-coloring .crayon-box');
    const sizes = $('size-strip');
    if (WIDE.matches) {
      document.querySelector('#screen-coloring .rail-col').append(nav);
      document.querySelector('#screen-coloring .crayon-col').append(box, sizes);
    } else {
      const tray = document.querySelector('#screen-coloring .crayon-tray');
      tray.prepend(nav, box, sizes);           // 홈 묶음 · 크레파스 상자 · 굵기 · (손 쉼터)
    }
  }
  placeControls();
  WIDE.addEventListener?.('change', () => { placeControls(); layout(); });

  // 화면 전환·회전·창 크기 변경을 한꺼번에 잡는다.
  // (requestAnimationFrame 에 의존하면 탭이 백그라운드일 때 초기화가 멈춘다)
  // 가로 화면(12a)은 종이 크기가 CSS 로 정해지므로 종이도 지켜본다.
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(layout);
    ro.observe($('stage'));
    ro.observe(paper);
  }
  window.addEventListener('resize', layout);
  // 화면을 돌리면 미리보기 폭이 바뀌며 스크롤이 맨 위로 간다 — 지금 그림을 다시 보이게
  window.addEventListener('resize', () => { if ($('screen-coloring').classList.contains('is-active')) markRail(); });
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));

  buildTools(); buildSizes(); buildCrayons();

  return {
    /** 색칠 화면을 열 때 호출 — 그림을 무작위로 하나 펼쳐 준다.
        같은 그림이 연달아 나오지 않게 직전 그림만 피한다.
        그리다 만 그림(draft)은 페이지별로 저장돼 있어 잃지 않는다.
        내 밑그림(도안)은 🖼️ 그림 추가로 넣는다 — 무작위 뽑기에도 섞인다.
        왼쪽 미리보기에서 위아래로 스크롤해 골라도 된다. */
    enter() {
      refreshLinework().catch(() => {}).then(() => {
        buildRail();
        const pool = allPages().filter(p => !p.blank);   // 흰 도화지는 아이가 골라서 연다
        const last = localStorage.getItem('lastPage');
        let pick = pool[(Math.random() * pool.length) | 0];
        if (pool.length > 1 && pick.id === last)
          pick = pool[(pool.findIndex(p => p.id === pick.id) + 1) % pool.length];
        openPage(pick.id);
      });
    }
  };
}
