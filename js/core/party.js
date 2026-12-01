/* ============================================================
   party.js — 칭찬 색종이 (모든 활동 공용)
   ------------------------------------------------------------
   예전엔 화면마다 celebrate() 가 따로 있었고 이모지(⭐✨🎉)를 날렸다.
   기기마다 그림이 다르고 여섯 군데가 같은 코드를 복사해 쓰고 있어서
   canvas-confetti(js/vendor) 하나로 모았다. 조각은 이모지가 아니라
   도형(별·동그라미·하트)이라 어느 기기에서나 똑같이 보인다.

   쓰는 법
     party(canvas, px, py)   그 캔버스의 (px, py) 픽셀 자리에서 터뜨린다
     partyStop()             날리던 걸 바로 치운다 (단계·화면을 옮길 때)

   · 캔버스는 화면 전체를 덮는 한 장을 따로 둔다. 활동 캔버스에 그리면
     종이 밖으로 못 나가고, 화면마다 rAF 루프를 또 돌려야 한다.
   · **쉴 때는 display:none 이다.** 투명한 전체 화면 레이어가 늘 떠 있으면
     그리는 동안 합성할 장이 하나 늘어난다 (아이패드에서 아깝다).
   · 워커는 쓰지 않는다 (useWorker:false). OffscreenCanvas 는 iPadOS 16.4
     부터라 그 아래에서 갈리고, 조각 60개는 메인 스레드로 충분하다.
   · 라이브러리는 캔버스를 CSS 픽셀로 잡아 레티나에서 흐리다. 그래서 크기를
     직접 DPR 배로 잡고(resize:false) 속도·중력·크기에 DPR 을 곱해 준다.
   · **절대 던지지 않는다.** 부르는 쪽(finish)은 이 뒤에 다음 단계 타이머를
     건다 — 여기서 예외가 나면 다음 단계로 영영 안 넘어간다.
   ============================================================ */

import confetti from '../vendor/confetti.module.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);

/* 앱 팔레트에서 고른 여섯 색 (선택 주황 · 별 노랑 · 분홍 · 하늘 · 풀 · 보라) */
const COLORS = ['#ff8a3d', '#ffd21e', '#ff6b9d', '#7ab8f2', '#7fd18a', '#b98cf0'];

/* 하트 — 24×24 상자. matrix 를 직접 준다: 안 주면 라이브러리가 크기를 재려고
   1000×1000 을 훑는다(isPointInPath 25만 번). */
const HEART = {
  path: 'M12 21C5 15.6 2 12.2 2 8.2A5.2 5.2 0 0 1 12 6.2A5.2 5.2 0 0 1 22 8.2C22 12.2 19 15.6 12 21Z',
  matrix: [0.7, 0, 0, 0.7, -12 * 0.7, -12.6 * 0.7]
};

let cv = null, fire = null, shapes = null, seq = 0;

function setup() {
  cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, {
    position: 'fixed', left: '0', top: '0', width: '100%', height: '100%',
    pointerEvents: 'none', zIndex: '45', display: 'none'      // 시트(20)·덮개(40) 위, 토스트(50) 아래
  });
  document.body.appendChild(cv);
  fire = confetti.create(cv, { resize: false, useWorker: false });

  let heart = null;
  try { heart = confetti.shapeFromPath(HEART); } catch { /* Path2D/DOMMatrix 없는 기기 */ }
  // 별을 두 번 넣어 별이 제일 많이 나오게 — 이 앱의 보상은 별이다
  shapes = heart ? ['star', 'star', 'circle', heart] : ['star', 'star', 'circle'];

  // 화면이 돌면 날리던 건 치운다 (크기는 다음에 쏠 때 다시 잰다)
  window.addEventListener('resize', partyStop);
}

function burst(cx, cy) {
  if (!cv) setup();
  // 화면 크기는 캔버스 제 상자로 잰다 (보여야 잴 수 있다). innerWidth 는
  // 0 을 주는 환경이 있다 — 그러면 색종이가 아예 안 나온다.
  cv.style.display = '';
  const vr = cv.getBoundingClientRect();
  const w = Math.round(vr.width * DPR), h = Math.round(vr.height * DPR);
  if (!w || !h) { cv.style.display = 'none'; return; }
  if (cv.width !== w || cv.height !== h) { fire.reset(); cv.width = w; cv.height = h; }

  const id = ++seq;
  const base = {
    origin: { x: (cx - vr.left) / vr.width, y: (cy - vr.top) / vr.height },
    colors: COLORS, shapes, angle: 90, decay: 0.9, drift: 0,
    gravity: 0.85 * DPR
  };
  // 큰 조각 몇 개가 높이 솟고, 작은 조각 여럿이 넓게 퍼진다
  fire({ ...base, particleCount: 14, spread: 65,  startVelocity: 36 * DPR, scalar: 2.4 * DPR, ticks: 95 });
  const p = fire({ ...base, particleCount: 34, spread: 125, startVelocity: 27 * DPR, scalar: 1.4 * DPR, ticks: 80 });
  p?.then?.(() => { if (id === seq) cv.style.display = 'none'; });
}

/** el 캔버스의 (px, py) 픽셀 자리(옮겨 둔 원점 포함)에서 색종이를 터뜨린다 */
export function party(el, px, py) {
  try {
    const r = el.getBoundingClientRect();
    if (!r.width || !el.width) return;
    burst(r.left + px * r.width / el.width, r.top + py * r.height / el.height);
  } catch (e) { console.warn('party', e); }
}

/** 날리던 색종이를 바로 치운다 */
export function partyStop() {
  if (!cv) return;
  try { seq++; fire.reset(); } catch { /* 무시 */ }
  cv.style.display = 'none';
}
