/* ============================================================
   spot/index.js — 다른 그림 찾기
   ------------------------------------------------------------
   문제는 scenes.js, 판정은 judge.js. 여기는 보여 주기와 배선만.

   두 그림을 나란히 두고, 다른 곳을 펜으로 동그라미 치거나 콕 찍는다.
   어느 쪽 그림에 표시해도 된다 — 찾은 곳은 양쪽에 다 동그라미가 남는다.

   레이어 3장 (CSS 로 겹쳐 두고 GPU 가 합성한다)
     s-ink   ③ 지금 긋고 있는 획
     s-mark  ② 찾은 곳 동그라미, 진행 별
     s-board ① 두 그림   ← 단계가 바뀔 때만 다시 그린다

   3~6세 UX 원칙: 못 찾은 동그라미는 벌 없이 획만 사라진다.
   힌트도 정답 공개도 없다 — 시간 제한이 없으니 언젠가는 찾는다.
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { STAR } from '../core/icons.js';
import { PANEL, SPOTS, buildSpot } from './scenes.js';
import { createSpot } from './judge.js';
import { sfx, sayAfter } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { party, partyStop } from '../core/party.js';
import { createInk } from '../core/ink.js';
import { onEmojiReady } from '../core/emoji.js';
import { drawEmojiArt, emojiArtHtml, preloadEmojiArt, onArtReady } from '../core/art.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'spotDone';

/* 두 그림판과 그 왼쪽 ⭐ 표시줄만 쓴다 — 그 상자를 종이에 꽉 채운다.
   그림이 클수록 다른 곳이 잘 보인다. 왼쪽에 ⭐ 줄이 서므로 그만큼 자리를
   낸다. 위쪽은 그림판 바로 위까지만 — 예전엔 별을 가운데 위에 뒀는데,
   가로 화면에서는 배율이 커져 종이 위 마스킹테이프에 가려 안 보였다.

   ★ 상자는 **자가 점검과 공용**이라 모듈 밖으로 내보낸다. 화면이 쓰는 상자와
     점검이 짐작한 상자가 갈리면, 좌표가 어긋나도 점검이 못 잡는다. */
export const STAR_X = PANEL.lx - 44;                // ⭐ 줄이 서는 자리
export const BOX = {
  x: STAR_X - 26, y: PANEL.ty - 14,
  w: (PANEL.rx + PANEL.w + 14) - (STAR_X - 26),
  h: (PANEL.ty + PANEL.h + 14) - (PANEL.ty - 14)
};

export function initSpot({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper = $('spot-paper');
  const cBoard = $('s-board'), cMark = $('s-mark'), cInk = $('s-ink');
  const bctx = cBoard.getContext('2d');
  const mctx = cMark.getContext('2d');
  const ictx = cInk.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1;
  let OX = 0, OY = 0;                   // 내용을 종이 가운데로 옮기는 원점
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = SPOTS[0];
  let scene = null, judge = null;
  let stroke = null;                    // 지금 긋는 획 (판 로컬 좌표)
  const ink = createInk();              // 필압에 따라 굵기가 달라지는 자국 (core/ink.js)
  let advanceTimer = 0;

  /* ── 레이아웃 ─────────────────────────────────────────── */

  function doLayout() {
    const fit = fitPaper($('spot-stage'), paper, BOX, DPR);
    if (!fit) return;
    if (fit.W === W && fit.H === H) return;
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cMark, cInk]) {
      cv.width = W; cv.height = H;                      // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }

  /* ── 그리기 ───────────────────────────────────────────── */
  function drawPanel(ox) {
    bctx.save();
    bctx.beginPath();
    bctx.roundRect(ox * S, PANEL.ty * S, PANEL.w * S, PANEL.h * S, 18 * S);
    bctx.fillStyle = '#ffffff';
    bctx.shadowColor = 'rgba(120,84,30,.16)';
    bctx.shadowBlur = 12 * S; bctx.shadowOffsetY = 3 * S;
    bctx.fill();
    bctx.restore();
  }

  function drawBoard() {
    clear(bctx);
    for (const [ox, paint] of [[PANEL.lx, scene.drawL], [PANEL.rx, scene.drawR]]) {
      drawPanel(ox);
      bctx.save();
      bctx.beginPath();
      bctx.roundRect(ox * S, PANEL.ty * S, PANEL.w * S, PANEL.h * S, 18 * S);
      bctx.clip();
      bctx.translate(ox * S, PANEL.ty * S);
      bctx.scale(S, S);
      paint(bctx);                                  // 장면이 판을 꽉 채운다
      bctx.restore();
      bctx.lineWidth = 3 * S; bctx.strokeStyle = '#e6dac2';   // 테두리는 장면 위에
      bctx.beginPath();
      bctx.roundRect(ox * S, PANEL.ty * S, PANEL.w * S, PANEL.h * S, 18 * S);
      bctx.stroke();
    }
  }

  /** 찾은 곳 동그라미(양쪽) + 진행 ●○ */
  function drawMarks() {
    clear(mctx);
    mctx.lineCap = 'round';
    for (const i of judge.found) {
      const d = scene.diffs[i];
      mctx.strokeStyle = `hsl(${(i * 67) % 360} 82% 52%)`;
      mctx.lineWidth = 8 * S;
      for (const ox of [PANEL.lx, PANEL.rx]) {
        mctx.beginPath();
        mctx.arc((ox + d.x) * S, (PANEL.ty + d.y) * S, (d.r + 14) * S, 0, 6.283);
        mctx.stroke();
      }
    }
    /* 몇 개 찾았나 — 왼쪽에 ⭐ 를 세로로 (숫자를 못 읽어도 안다).
       가운데 위에 두면 가로 화면에서 종이 위 테이프에 가린다. */
    const n = judge.total, gap = 52;
    const y0 = PANEL.ty + PANEL.h / 2 - (n - 1) * gap / 2;
    for (let i = 0; i < n; i++) {
      const x = STAR_X * S, y = (y0 + i * gap) * S;
      if (i < judge.count) drawEmojiArt(mctx, '⭐', x, y, 38 * S);
      else {                                            // 아직 못 찾은 자리 = 빈 동그라미
        mctx.beginPath(); mctx.arc(x, y, 13 * S, 0, 6.283);
        mctx.fillStyle = '#fffdf7'; mctx.fill();
        mctx.lineWidth = 3 * S; mctx.strokeStyle = '#d9cbb0'; mctx.stroke();
      }
    }
  }

  function redrawAll() {
    if (!W || !scene) return;
    drawBoard(); drawMarks();
    clear(ictx);
  }

  /** 두 그림 사이에서 색종이가 터진다 (core/party.js) */
  const celebrate = () => party(cMark, 500 * S + OX, 350 * S + OY);

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    clear(ictx);
    sfx.cheer('spot');
    celebrate();
    toast('다 찾았어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {
      // 고른 단계의 **바로 다음**으로 간다 (이미 한 단계여도) — 3 을 다시 쓰면 4.
      // 예전엔 안 한 단계로 건너뛰어서, 1~10 을 쓴 뒤 3 을 다시 쓰면 11 로 갔다.
      if (li < SPOTS.length - 1) openLevel(li + 1);
    }, 1700);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  /** 화면 좌표 → 어느 그림판이든 그 판의 로컬 좌표. 판 밖이면 null */
  /* pt 는 `local()` 을 거쳐 **이미 원점이 옮겨진** 캔버스 좌표다.
     여기서 OX/OY 를 또 빼면 안 된다 — 그러면 잉크는 손끝을 따라가는데
     판정만 그만큼 어긋나서 "엉뚱한 곳이 체크된다". */
  function toLocal(pt) {
    const x = pt.x / S, y = pt.y / S - PANEL.ty;
    if (y < -20 || y > PANEL.h + 20) return null;
    for (const ox of [PANEL.lx, PANEL.rx]) {
      const lx = x - ox;
      if (lx >= -20 && lx <= PANEL.w + 20)
        return { x: Math.max(0, Math.min(PANEL.w, lx)), y: Math.max(0, Math.min(PANEL.h, y)) };
    }
    return null;
  }

  /* 펜은 캔버스 픽셀로 들어온다 — 옮겨 둔 원점만큼 같이 옮긴다 */
  const local = (pt) => ({ ...pt, x: pt.x - OX, y: pt.y - OY });
  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      if (!judge || judge.solved) return;
      const pt = local(raw);
      stroke = [];
      clear(ictx);                        // 새 시도 = 새 획
      ink.begin(8 * S);
      ink.add(pt.x, pt.y, pt.p);
      const l = toLocal(pt);
      if (l) stroke.push(l);
    },
    onMove: (raws) => {
      if (!stroke) return;
      const pts = raws.map(local);
      for (const pt of pts) {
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
      clear(ictx);                        // 획은 판정 후 사라진다
      if (hit >= 0) {
        sfx.dot(judge.count - 1, judge.total);           // 찾을수록 한 음씩 올라간다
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
    li = Math.max(0, Math.min(SPOTS.length - 1, i));
    level = SPOTS[li];
    scene = buildSpot(level);
    judge = createSpot(scene.diffs);
    stroke = null;
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $('spot-name').textContent = level.name;
    sayAfter(enName(level.name), 'en-US');       // 칩 이름을 영어로 (앞 말이 끝난 뒤)
    $('btn-spot-prev').disabled = li === 0;
    $('btn-spot-next').disabled = li === SPOTS.length - 1;
    for (const el of document.querySelectorAll('#spot-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    redrawAll();
  }

  function buildStrip() {
    const strip = $('spot-strip');
    strip.innerHTML = '';
    SPOTS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      // 장면 이모지는 Fluent Color 그림으로 (core/art.js) — 없으면 Flat, 그것도 없으면 글자
      const pic = emojiArtHtml(L.ico, 28);
      b.innerHTML = `<span class="ico${pic ? ' art' : ''}">${pic || L.ico}</span><span class="lbl">${L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-spot-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-spot-again').addEventListener('click', () => { sfx.undo(); judge.reset(); partyStop(); redrawAll(); });
  $('btn-spot-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-spot-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  // 진행 별이 늦게 구워졌으면 그 자리를 다시 그린다
  onEmojiReady(() => { if (W && judge) drawMarks(); });
  onArtReady(() => { if (W && judge) drawMarks(); });
  preloadEmojiArt(['⭐']);

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('spot-stage'));
  window.addEventListener('resize', doLayout);
  window.addEventListener('orientationchange', () => setTimeout(doLayout, 250));

  return {
    enter() {
      done = readDone(DONE_KEY);
      const last = localStorage.getItem(DONE_KEY + ':at');
      let i = Math.max(0, SPOTS.findIndex(L => L.id === last));
      if (done.has(SPOTS[i].id)) {
        const next = SPOTS.findIndex(L => !done.has(L.id));
        if (next >= 0) i = next;
      }
      level = SPOTS[i];
      buildStrip();
      openLevel(i);
      doLayout();
    }
  };
}
