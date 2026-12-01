/* ============================================================
   ink.js — 펜 자국 (따라 그리기류 · 다른 그림 찾기 · 숨은그림찾기 공용)
   ------------------------------------------------------------
   예전엔 굵기가 고정된 선을 입력점마다 이어 붙였다. 지금은
   perfect-freehand(js/vendor)로 **필압에 따라 굵기가 달라지는 획**을
   만든다 — 꾹 누르면 굵고 살짝 대면 가늘다. pen.js 가 넘겨주는 p 를
   그대로 쓴다 (펜은 실측, 손가락은 속도로 흉내 낸 값).

   라이브러리는 점 목록을 받아 획의 **외곽선 다각형**을 돌려줄 뿐이고,
   그리는 건 여기서 한다 (Path2D 에 담아 fill).

   ★ 외곽선은 이어 그릴 수 없다 — 점이 하나 늘 때마다 끝부분 모양이 바뀐다.
     그래서 매번 "지우고 다시 그린다". 획이 길어지면 그게 느려지므로
     CHUNK 점마다 앞부분을 굳혀(done) 두고 꼬리(live)만 다시 계산한다.
     색이 불투명이라 굳힌 조각과 꼬리가 겹쳐도 이음매가 안 보인다.
     **반투명 색으로 쓰지 말 것** — 겹친 자리가 진해진다.

   색칠하기 붓에는 쓰지 않는다. 거기는 획마다 시드 난수로 질감을 재생하는
   구조라(brushes.js 의 seg) 외곽선을 통째로 다시 계산하는 방식과 안 맞는다.
   ============================================================ */

import { getStroke } from '../vendor/perfect-freehand.js';

/* thinning: 필압이 굵기에 먹는 정도. 0.5 면 p=1 에서 1.5배, p=0.25 에서 0.75배.
   streamline 을 낮게 둔다 — 높으면 자국이 펜 끝을 뒤늦게 따라온다. */
const OPT = { thinning: 0.5, smoothing: 0.5, streamline: 0.35, simulatePressure: false };

const CHUNK = 96;      // 꼬리가 이만큼 길어지면 굳힌다
const KEEP = 16;       // 굳힌 뒤에도 꼬리에 남겨 겹칠 점 수
const MIN_GAP = 1.5;   // 이보다 가까운 점은 버린다 (캔버스 픽셀)

/** 점들([x, y, p]…)의 획 외곽선을 path 에 닫힌 도형으로 보탠다 */
export function inkInto(path, pts, size, last = true) {
  if (!pts.length) return;
  const o = getStroke(pts, { ...OPT, size, last });
  const n = o.length;
  if (n < 3) return;
  path.moveTo(o[0][0], o[0][1]);
  for (let i = 0; i < n; i++) {
    const a = o[i], b = o[(i + 1) % n];
    path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  path.closePath();
}

/** 긋는 동안 쓰는 자국 하나. begin → add… → draw 를 되풀이한다 */
export function createInk() {
  let done = new Path2D(), live = [], size = 8;
  return {
    /** 새 획. size = 보통 필압일 때의 굵기(캔버스 픽셀) */
    begin(sz) { done = new Path2D(); live = []; size = sz; },
    add(x, y, p = 0.5) {
      const q = live[live.length - 1];
      if (q && Math.hypot(x - q[0], y - q[1]) < MIN_GAP) { if (p > q[2]) q[2] = p; return; }
      live.push([x, y, p]);
      if (live.length > CHUNK) {
        inkInto(done, live, size, false);
        live = live.slice(-KEEP);
      }
    },
    /** 지금까지의 자국을 그린다. **부르는 쪽이 먼저 지워야 한다** */
    draw(ctx, color) {
      ctx.fillStyle = color;
      ctx.fill(done);
      if (live.length) {
        const tail = new Path2D();
        inkInto(tail, live, size, true);
        ctx.fill(tail);
      }
    }
  };
}
