/* ============================================================
   core/crop.js — 사진 맞추기 (얼굴 사진을 동그라미 가이드에 맞춰 자르기)
   ------------------------------------------------------------
   cropPhoto(file) → Promise<data URL | null(취소)>

   고른 사진을 정사각 무대에 띄우고 가운데 동그라미 가이드를 얹는다.
   가이드 밖은 어둡게 덮는다. 사진을
     · 한 손가락(마우스)으로 끌면 옮기고
     · 두 손가락으로 벌리고 오므리면 키우고 줄인다 (그 두 손가락 사이를 중심으로)
     · 아래 막대·휠로도 키우고 줄인다
   [확인] 하면 **가이드 동그라미를 감싼 정사각형만** 잘라 OUT px JPEG 로 돌려준다
   (얼굴은 어디서나 동그라미로 보이므로 네 귀퉁이는 안 보인다).

   사진은 늘 가이드를 꽉 덮는다 — 덜 줄이거나 밖으로 밀면 그만큼 되돌린다
   (빈 곳이 잘려 들어가면 얼굴 둘레에 검은 띠가 생긴다).
   DOM 은 index.html 의 #sheet-crop. 화면 어디서든 부를 수 있다.
   ============================================================ */

const OUT = 240;          // 잘라 낸 사진 크기 (기둥 큰 얼굴 120px × 레티나 2)
const GUIDE = 0.78;       // 가이드 동그라미 지름 / 무대 한 변
const MAX_ZOOM = 5;       // 가이드를 딱 덮는 배율의 몇 배까지
const SRC_MAX = 2000;     // 큰 사진은 이 크기로 줄여 둔다 (끌 때마다 다시 그리므로)

const $ = (id) => document.getElementById(id);

/** 파일 → 줄인 캔버스 (방향 정보는 브라우저가 <img> 로 읽을 때 반영한다) */
async function loadSource(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = await new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url;
    });
    const w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, SRC_MAX / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

let busy = null;          // 열려 있는 동안의 resolve — 두 번 열리지 않게

export async function cropPhoto(file) {
  if (busy) busy(null);
  const src = await loadSource(file);
  const sheet = $('sheet-crop'), stage = $('crop-stage'), cv = $('crop-cv'), zoom = $('crop-zoom');
  const ctx = cv.getContext('2d');
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  sheet.hidden = false;

  /* 무대 좌표(CSS px). 사진은 (tx,ty) 에 배율 s 로 놓인다 */
  let N = 0, G = 0, gx = 0, s = 1, s0 = 1, tx = 0, ty = 0;
  function size() {
    const r = stage.getBoundingClientRect();
    const n = Math.round(r.width);
    if (!n) return;
    if (N) {                                      // 화면을 돌렸으면 비율 그대로 옮긴다
      const k = n / N; tx *= k; ty *= k; s *= k;
    }
    N = n; G = N * GUIDE; gx = (N - G) / 2;
    s0 = G / Math.min(src.width, src.height);     // 가이드를 딱 덮는 배율
    cv.width = cv.height = Math.round(N * DPR);
  }
  size();
  s = s0;                                         // 처음: 짧은 변이 가이드에 딱, 가운데
  tx = (N - src.width * s) / 2; ty = (N - src.height * s) / 2;

  /** 가이드를 늘 덮게 배율·자리를 묶는다 */
  function clamp() {
    s = Math.min(Math.max(s, s0), s0 * MAX_ZOOM);
    tx = Math.min(gx, Math.max(gx + G - src.width * s, tx));
    ty = Math.min(gx, Math.max(gx + G - src.height * s, ty));
  }
  /** (cx,cy) 를 중심으로 배율을 ns 로 */
  function zoomAt(ns, cx, cy) {
    const old = s;
    s = Math.min(Math.max(ns, s0), s0 * MAX_ZOOM);
    tx = cx - (cx - tx) * s / old; ty = cy - (cy - ty) * s / old;
  }

  function draw() {
    clamp();
    zoom.value = String(s / s0);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#2a241d';
    ctx.fillRect(0, 0, N, N);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, tx, ty, src.width * s, src.height * s);
    // 가이드 밖을 어둡게 (바깥 네모 - 안쪽 원)
    ctx.beginPath();
    ctx.rect(0, 0, N, N);
    ctx.arc(N / 2, N / 2, G / 2, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(20,16,12,.58)';
    ctx.fill('evenodd');
    // 가이드 선 — 흰 점선 동그라미
    ctx.beginPath();
    ctx.arc(N / 2, N / 2, G / 2, 0, Math.PI * 2);
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /* ── 손가락 ── */
  const pts = new Map();          // pointerId → {x,y}
  let last = null;                // 지난 모양: {x,y,d} (가운데 · 두 손가락 사이)
  const local = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function shape() {
    const p = [...pts.values()];
    if (p.length === 1) return { x: p[0].x, y: p[0].y, d: 0 };
    const [a, b] = p;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  }
  function down(e) {
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ }
    pts.set(e.pointerId, local(e));
    last = shape();
  }
  function move(e) {
    if (!pts.has(e.pointerId)) return;
    e.preventDefault();
    pts.set(e.pointerId, local(e));
    const now = shape();
    if (last && now.d && last.d) zoomAt(s * now.d / last.d, now.x, now.y);
    if (last) { tx += now.x - last.x; ty += now.y - last.y; }
    last = now;
    draw();
  }
  function up(e) {
    pts.delete(e.pointerId);
    last = pts.size ? shape() : null;       // 두 손가락 중 하나를 떼도 튀지 않게
  }
  function wheel(e) {
    e.preventDefault();
    const p = local(e);
    zoomAt(s * Math.exp(-e.deltaY * 0.0015), p.x, p.y);
    draw();
  }
  function slide() { zoomAt(s0 * +zoom.value, N / 2, N / 2); draw(); }
  const resize = () => { size(); draw(); };

  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', wheel, { passive: false });
  zoom.addEventListener('input', slide);
  window.addEventListener('resize', resize);
  draw();

  return new Promise((resolve) => {
    function close(v) {
      busy = null;
      sheet.hidden = true;
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      cv.removeEventListener('wheel', wheel);
      zoom.removeEventListener('input', slide);
      window.removeEventListener('resize', resize);
      $('btn-crop-ok').onclick = $('btn-crop-cancel').onclick = sheet.onclick = null;
      resolve(v);
    }
    busy = close;
    $('btn-crop-cancel').onclick = () => close(null);
    sheet.onclick = (e) => { if (e.target === sheet) close(null); };
    $('btn-crop-ok').onclick = () => {
      clamp();
      // 가이드 동그라미를 감싼 정사각형 = 무대 (gx, gx, G, G) → 사진 좌표
      const sx = (gx - tx) / s, sy = (gx - ty) / s, sw = G / s;
      const c = document.createElement('canvas');
      c.width = c.height = OUT;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, sx, sy, sw, sw, 0, 0, OUT, OUT);
      close(c.toDataURL('image/jpeg', 0.82));
    };
  });
}
