/* ============================================================
   art.js — 콘텐츠 그림 (Fluent Emoji Color SVG, assets/art/<키>.svg)
   ------------------------------------------------------------
   세어보기·모양 분류의 물건과 조각 퍼즐의 주인공을 그린다.
   파일은 tools/make-art.mjs 가 받아 둔다 (표에 한 줄 + 다시 돌리기).

     artUrl(key)                       파일 주소
     artHtml(key, px)                  HTML 에 넣을 <img> (칩)
     drawArt(ctx, key, x, y, size, rot) 캔버스에 가운데 맞춰 찍는다 — 아직 안
                                       읽혔으면 false 를 돌려주고 아무것도 안 한다
     preloadArt([key…])                다 읽히면 풀리는 약속
     onArtReady(fn)                    그림이 하나 읽힐 때마다 불린다 (다시 그리기용)

   ★ HTML 에 <svg> 로 인라인하지 않는다. Color 판은 gradient·filter 를 id 로
     가리키는데, 같은 그림이 두 번 들어가면 id 가 겹치고 앞엣것이 숨은
     화면(display:none) 안에 있으면 크롬이 그라데이션을 못 찾아 그림이 빈다.
     <img> 는 그림마다 제 문서라 이 문제가 없다.
   ★ 캔버스에는 크기별로 **비트맵을 한 번 구워** 찍는다. SVG 이미지를 그대로
     drawImage 하면 찍을 때마다 블러 필터까지 다시 계산해서, 끌어다 놓기처럼
     매 프레임 다시 그리는 화면이 아이패드에서 버벅인다.
   ============================================================ */

const BASE = new URL('../../assets/art/', import.meta.url).href;
export const artUrl = (key) => BASE + key + '.svg';

const imgs = new Map();          // key → { im, ready }
const bmps = new Map();          // key@px → canvas
const listeners = new Set();

function entry(key) {
  let e = imgs.get(key);
  if (e) return e;
  const im = new Image();
  e = { im, ready: null };
  e.ready = new Promise((res) => {
    im.onload = () => { for (const fn of listeners) fn(key); res(true); };
    im.onerror = () => res(false);
  });
  im.decoding = 'async';
  im.src = artUrl(key);
  imgs.set(key, e);
  return e;
}

export const artReady = (key) => { const im = entry(key).im; return im.complete && im.naturalWidth > 0; };
export const preloadArt = (keys) => Promise.all(keys.map((k) => entry(k).ready));
export function onArtReady(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** 칩·버튼용 <img>. 크기는 CSS 픽셀 */
export const artHtml = (key, px = 34) =>
  `<img class="art-img" src="${artUrl(key)}" width="${px}" height="${px}" alt="" draggable="false">`;

/* 크기별 비트맵. 크기는 8px 단위로 올려 묶는다 — 화면 크기가 조금씩 바뀌어도
   새로 굽지 않게. 비율은 원본(대개 32×32, 코끼리는 32×33)을 지킨다. */
function bitmap(key, im, size) {
  const px = Math.max(8, Math.ceil(size / 8) * 8);
  const id = key + '@' + px;
  let b = bmps.get(id);
  if (!b) {
    b = document.createElement('canvas');
    b.width = b.height = px;
    const k = px / Math.max(im.naturalWidth, im.naturalHeight);
    const w = im.naturalWidth * k, h = im.naturalHeight * k;
    b.getContext('2d').drawImage(im, (px - w) / 2, (px - h) / 2, w, h);
    bmps.set(id, b);
  }
  return b;
}

/** (x,y) 가운데, 한 변 size(캔버스 픽셀) 상자에 맞춰 찍는다. rot 은 라디안 */
export function drawArt(ctx, key, x, y, size, rot = 0) {
  const { im } = entry(key);
  if (!(im.complete && im.naturalWidth)) return false;
  // 지금 변환의 배율까지 곱한 실제 픽셀로 굽는다 (퍼즐은 장면 좌표로 그린다)
  const t = ctx.getTransform();
  const scale = Math.hypot(t.a, t.b) || 1;
  const bmp = bitmap(key, im, size * scale);
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(bmp, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}
