/* ============================================================
   emoji.js — 이모지를 기기 글꼴 대신 Fluent Emoji(Flat) SVG 로 그린다
   ------------------------------------------------------------
   기기 이모지는 아이패드·윈도우·안드로이드가 다 다르게 생겼다. 스티커를
   붙여 저장한 그림이 기기마다 달라 보이고, 색을 앱에 맞출 수도 없다.
   그래서 쓰는 이모지만 골라 SVG 로 들고 다닌다 (core/fluent.js — 생성 파일,
   tools/make-emoji.mjs 로 만든다).

   **데이터는 이모지 글자 그대로 둔다** (STICKERS, lines.js 의 from/to …).
   여기 표에 있으면 SVG 로, 없으면 예전처럼 기기 글꼴로 그린다 — 표에 없는
   이모지를 써도 깨지지 않고 그 자리만 기기 그림으로 나온다.

     emojiSvg(ch, px)                HTML 에 넣을 <svg> 문자열 (없으면 '')
     drawEmoji(ctx, ch, x, y, size, rot)   캔버스에 가운데 맞춰 찍는다
     preloadEmoji([ch…])             미리 구워 둔다
     onEmojiReady(fn)                구워질 때마다 불린다 (다시 그릴 화면용)

   ★ 캔버스에 찍으려면 이미지로 한 번 구워야 하고, 그건 비동기다.
     아직 안 구워졌으면 그 한 번만 기기 글꼴로 찍는다 (빈자리보다 낫다).
     색칠하기는 들어올 때 preloadEmoji 로 미리 굽는다 — 되돌리기 재생 때
     같은 스티커가 다른 그림으로 다시 찍히면 안 된다.
   ★ 이미지로 쓰는 SVG 에는 xmlns 와 width/height 가 있어야 한다.
     xmlns 가 없으면 조용히 로드 실패하고, 크기가 없으면 사파리가 안 그린다.
   ============================================================ */

import { FLUENT } from './fluent.js';

const FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const keyOf = (ch) => ch.replace(/️/g, '');     // '❤️' 와 '❤' 는 같은 그림

export const hasEmoji = (ch) => !!ch && keyOf(ch) in FLUENT;

/** HTML 에 그대로 넣는 <svg>. 표에 없으면 '' — 부르는 쪽이 글자로 되돌아간다 */
export function emojiSvg(ch, px = 32) {
  const inner = ch && FLUENT[keyOf(ch)];
  return inner
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 32 32" fill="none">${inner}</svg>`
    : '';
}

/* 작은 그림(꽃 도장은 한 획에 수십 개)은 비트맵으로 구워 둔 걸 찍는다 —
   SVG 이미지를 매번 찍으면 그때마다 벡터를 다시 칠해서 느리다.
   큰 스티커는 SVG 를 그대로 찍어야 확대해도 또렷하다. */
const BAKE = 192;
const imgs = new Map();        // key → { im, bmp }
const listeners = new Set();

function entry(ch) {
  const k = keyOf(ch);
  let e = imgs.get(k);
  if (e) return e;
  e = { im: new Image(), bmp: null, ready: null };
  e.ready = new Promise((res) => {
    e.im.onload = () => { for (const fn of listeners) fn(); res(true); };
    e.im.onerror = () => res(false);
  });
  e.im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(emojiSvg(ch, 256));
  imgs.set(k, e);
  return e;
}

function bitmap(e) {
  if (!e.bmp) {
    e.bmp = document.createElement('canvas');
    e.bmp.width = e.bmp.height = BAKE;
    e.bmp.getContext('2d').drawImage(e.im, 0, 0, BAKE, BAKE);
  }
  return e.bmp;
}

/** 캔버스에 가운데 맞춰 찍는다. size 는 캔버스 픽셀, rot 는 라디안 */
export function drawEmoji(ctx, ch, x, y, size, rot = 0) {
  if (!ch) return;
  const e = hasEmoji(ch) ? entry(ch) : null;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (e && e.im.complete && e.im.naturalWidth) {
    ctx.drawImage(size > BAKE ? e.im : bitmap(e), -size / 2, -size / 2, size, size);
  } else {
    // 표에 없거나 아직 굽는 중 — 기기 글꼴. (iOS 는 256px 넘는 이모지를 못 찍는다)
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, 0);
  }
  ctx.restore();
}

/** 미리 구워 둔다. 다 구워지면 풀리는 약속을 돌려준다 */
export function preloadEmoji(list) {
  return Promise.all(list.filter(hasEmoji).map((ch) => entry(ch).ready));
}

/** 그림이 하나 구워질 때마다 불린다 — 기기 글꼴로 찍어 둔 자리를 다시 그릴 때 쓴다 */
export function onEmojiReady(fn) { listeners.add(fn); }
