#!/usr/bin/env node
/* ============================================================
   make-emoji.mjs — Fluent Emoji(Flat) SVG 를 받아 js/core/fluent.js 를 만든다
   ------------------------------------------------------------
   node tools/make-emoji.mjs            (윈도우·맥 공통, 인터넷 필요)

   스티커·꽃 도장·선 긋기 캐릭터·칩에 쓰는 이모지를 기기 글꼴 대신
   Microsoft Fluent Emoji 의 Flat SVG 로 그린다 (MIT — js/vendor 의 라이선스).
   기기 이모지는 아이패드·윈도우·안드로이드가 다 달라서, 같은 그림을
   저장해도 기기마다 다르게 보였다.

   **이모지를 추가하려면 아래 TABLE 에 한 줄** 넣고 다시 돌린다.
   오른쪽은 fluentui-emoji 저장소의 assets 폴더 이름 그대로다
   (https://github.com/microsoft/fluentui-emoji/tree/main/assets).
   앱 쪽 데이터(STICKERS, lines.js 의 from/to …)는 이모지 글자 그대로 두면
   된다 — core/emoji.js 가 이 표에 있으면 SVG 로, 없으면 기기 글꼴로 그린다.

   js/core/fluent.js 는 생성 파일이다. 직접 고치지 말 것.
   ============================================================ */

import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'js', 'core', 'fluent.js');
const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';

const TABLE = {
  // ── 스티커 (coloring/brushes.js 의 STICKERS) ──
  '⭐': 'Star', '🌟': 'Glowing star', '❤️': 'Red heart', '🌈': 'Rainbow',
  '☁️': 'Cloud', '☀️': 'Sun', '🌙': 'Crescent moon', '⚡': 'High voltage',
  '🍓': 'Strawberry', '🍎': 'Red apple', '🍌': 'Banana', '🍇': 'Grapes',
  '🐝': 'Honeybee', '🦋': 'Butterfly', '🐞': 'Lady beetle', '🐣': 'Hatching chick',
  '🐶': 'Dog face', '🐱': 'Cat face', '🐰': 'Rabbit face', '🐸': 'Frog',
  '🐳': 'Spouting whale', '🦄': 'Unicorn',
  '🎈': 'Balloon', '🎀': 'Ribbon', '🎁': 'Wrapped gift', '🍰': 'Shortcake',
  '🍭': 'Lollipop', '🚗': 'Automobile', '✈️': 'Airplane', '🚀': 'Rocket',
  '⚽': 'Soccer ball', '🌸': 'Cherry blossom',
  // ── 꽃 도장 (brushes.js 의 FLOWERS) ──
  '🌼': 'Blossom', '🌺': 'Hibiscus', '🌷': 'Tulip', '🍀': 'Four leaf clover',
  '🌻': 'Sunflower', '💐': 'Bouquet',
  // ── 선 긋기의 출발·도착 그림 (trace/lines.js 의 from/to) ──
  '🐦': 'Bird', '🐟': 'Fish', '🐿️': 'Chipmunk', '🐜': 'Ant', '✏️': 'Pencil',
  '🐛': 'Bug', '🐧': 'Penguin', '🐌': 'Snail', '⛵': 'Sailboat', '🐍': 'Snake',
  '💛': 'Yellow heart', '🍂': 'Fallen leaf', '🌱': 'Seedling', '🌳': 'Deciduous tree',
  '🥕': 'Carrot', '🫧': 'Bubbles', '🌰': 'Chestnut', '🍯': 'Honey pot',
  '🏁': 'Chequered flag', '🍃': 'Leaf fluttering in wind', '🏝️': 'Desert island',
  '🌤️': 'Sun behind small cloud', '💖': 'Sparkling heart', '🏠': 'House',
  // ── 다른 그림 찾기 칩 (spot/scenes.js 의 ico) ──
  '🐠': 'Tropical fish', '🐄': 'Cow', '🎂': 'Birthday cake', '🚂': 'Locomotive',
  '⛄': 'Snowman without snow',
  // ── 이름 쓰기의 가족 하트 (trace/names.js) ──
  '💜': 'Purple heart', '💚': 'Green heart', '💙': 'Blue heart'
};

/* 변형 선택자(U+FE0F)는 떼고 키로 쓴다 — '❤️' 와 '❤' 가 같은 그림이다.
   core/emoji.js 도 찾을 때 똑같이 뗀다. */
const keyOf = (ch) => ch.replace(/️/g, '');

const fileOf = (name) =>
  BASE + encodeURIComponent(name) + '/Flat/' + name.toLowerCase().replace(/ /g, '_') + '_flat.svg';

/** <svg> 껍데기를 벗기고 안쪽만 남긴다. 좌표는 소수 둘째 자리까지 (32 상자라 충분) */
function strip(svg, name) {
  const m = svg.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/);
  if (!m) throw new Error(name + ': <svg> 를 못 찾음');
  if (!/viewBox="0 0 32 32"/.test(m[1])) throw new Error(name + ': viewBox 가 0 0 32 32 가 아님');
  const inner = m[2]
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .replace(/\d+\.\d{3,}/g, (n) => String(+(+n).toFixed(2)))
    .trim();
  // id 를 쓰는 그림(clipPath·gradient)은 한 페이지에 여럿 넣으면 서로 부딪힌다
  if (/\bid="/.test(inner)) console.warn('  ! ' + name + ': id 를 쓴다 (HTML 에 여럿 넣을 때 조심)');
  if (inner.includes("'")) throw new Error(name + ': 작은따옴표가 들어 있음');
  return inner;
}

const out = [], failed = [];
for (const [ch, name] of Object.entries(TABLE)) {
  try {
    const res = await fetch(fileOf(name));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    out.push([keyOf(ch), name, strip(await res.text(), name)]);
    process.stdout.write('.');
  } catch (e) {
    failed.push(`${ch} ${name}: ${e.message}`);
    process.stdout.write('x');
  }
}
console.log();
if (failed.length) {
  console.error('받지 못한 그림 — TABLE 의 폴더 이름을 확인할 것:\n  ' + failed.join('\n  '));
  process.exit(1);
}

/* 앱이 쓰는 이모지가 표에서 빠졌는지 본다 (빠지면 그 자리만 기기 글꼴로 나온다) */
const have = new Set(out.map(([k]) => k));
const want = new Map();
const need = (ch, where) => { if (ch && !have.has(keyOf(ch))) want.set(ch, where); };
try {
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const B = await imp('js/coloring/brushes.js');
  for (const ch of [...B.STICKERS, ...B.FLOWERS]) need(ch, 'brushes.js');
  const { LINES } = await imp('js/trace/lines.js');
  for (const L of LINES) { need(L.from, 'lines.js'); need(L.to, 'lines.js'); }
  const { SPOTS } = await imp('js/spot/scenes.js');
  for (const L of SPOTS) need(L.ico, 'spot/scenes.js');
} catch (e) {
  console.warn('사용처 대조는 건너뜀: ' + e.message);
}
for (const [ch, where] of want) console.warn(`  ! ${ch} (${where}) 가 TABLE 에 없다`);

const body =
`/* 생성 파일 — tools/make-emoji.mjs 가 만든다. 직접 고치지 말 것.
   Fluent Emoji (Flat) © Microsoft Corporation, MIT License
   https://github.com/microsoft/fluentui-emoji  (라이선스 전문: js/vendor/LICENSE.fluentui-emoji.txt)
   값은 <svg viewBox="0 0 32 32"> 의 안쪽이다. 쓰는 쪽은 core/emoji.js. */
export const FLUENT = {
${out.map(([k, name, inner]) => `  '${k}': '${inner}',   // ${name}`).join('\n')}
};
`;
await writeFile(OUT, body, 'utf8');
console.log(`js/core/fluent.js — ${out.length}개, ${(Buffer.byteLength(body) / 1024).toFixed(0)}KB`);
