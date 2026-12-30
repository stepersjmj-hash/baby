#!/usr/bin/env node
/* ============================================================
   make-art.mjs — Fluent Emoji(Color) SVG 를 받아 assets/art/<키>.svg 로 둔다
   ------------------------------------------------------------
   node tools/make-art.mjs            (윈도우·맥 공통, 인터넷 필요)

   콘텐츠 그림(세어보기·모양 분류의 물건, 조각 퍼즐의 주인공)을 손으로 그린
   납작한 도형 대신 Microsoft Fluent Emoji 의 **Color** 스타일로 쓴다
   (MIT — js/vendor/LICENSE.fluentui-emoji.txt). Color 는 그라데이션과 부드러운
   그림자가 들어간 벡터라 3D 판처럼 보이면서도 **얼마나 키워도 또렷하다**
   (3D 판은 256px PNG 뿐이라 레티나에서 퍼즐 크기로 키우면 뭉갠다).

   스티커·칩에 쓰는 Flat 판(make-emoji.mjs → core/fluent.js)과는 따로 간다:
   Color 판은 그림 하나가 5~30KB 라 JS 에 넣으면 무겁고, gradient/filter 의
   id 를 써서 HTML 에 인라인으로 여럿 넣으면 서로 부딪힌다. 그래서 **파일**로
   두고 <img> 나 Image() 로 읽는다 (core/art.js).

   **그림을 추가하려면 아래 TABLE 에 한 줄** 넣고 다시 돌린다.
   오른쪽은 fluentui-emoji 저장소의 assets 폴더 이름 그대로다
   (https://github.com/microsoft/fluentui-emoji/tree/main/assets).
   새 키는 sw.js 의 ART 목록에도 넣을 것 (오프라인 캐시) — 생성기가 목록을 찍어 준다.
   ============================================================ */

import { writeFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'assets', 'art');
const BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';

export const TABLE = {
  // ── 세어보기·모양 분류의 물건 (core/icons.js 의 picIcon 키와 같은 이름) ──
  star: 'Star', balloon: 'Balloon', house: 'House', boat: 'Sailboat',
  butterfly: 'Butterfly', rocket: 'Rocket', apple: 'Red apple', strawberry: 'Strawberry',
  duck: 'Duck', fish: 'Tropical fish', flower: 'Cherry blossom', moon: 'Crescent moon',
  car: 'Automobile', crown: 'Crown', ball: 'Soccer ball', cookie: 'Cookie', pear: 'Pear',
  lemon: 'Lemon', chick: 'Baby chick', bird: 'Bird', cloud: 'Cloud', octopus: 'Octopus',
  crab: 'Crab', donut: 'Doughnut', cupcake: 'Cupcake', heart: 'Red heart',
  // ── 조각 퍼즐의 주인공·소품 (puzzle/pics.js) ──
  bug: 'Bug', tulip: 'Tulip', blossom: 'Blossom',
  tree: 'Deciduous tree', palm: 'Palm tree', dino: 'Sauropod',
  volcano: 'Volcano', planet: 'Ringed planet', glow: 'Glowing star', shell: 'Spiral shell',
  coral: 'Coral', lion: 'Lion', giraffe: 'Giraffe', elephant: 'Elephant', taxi: 'Taxi',
  bus: 'Bus', parasol: 'Umbrella on ground', sun: 'Sun', leaf: 'Leaf fluttering in wind',
  // ── 따라 그리기류 스테이지 (미로 주인공·목적지 · 선 긋기 출발/도착 · 연필→별)
  //    와 다른 그림 찾기 칩. 이모지 글자 → 키 표는 core/art.js 의 EMOJI_ART ──
  mouse: 'Mouse face', dog: 'Dog face', rabbit: 'Rabbit face', bee: 'Honeybee', ant: 'Ant',
  chipmunk: 'Chipmunk', penguin: 'Penguin', cat: 'Cat face', frog: 'Frog', trex: 'T-rex',
  santa: 'Santa claus', bear: 'Bear', tiger: 'Tiger face', horse: 'Horse face',
  cheese: 'Cheese wedge', bone: 'Bone', carrot: 'Carrot', lollipop: 'Lollipop',
  chestnut: 'Chestnut', fishb: 'Fish', yarn: 'Yarn', hibiscus: 'Hibiscus', egg: 'Egg',
  fullmoon: 'Full moon', gem: 'Gem stone', gift: 'Wrapped gift', honey: 'Honey pot',
  castle: 'Castle', sunflower: 'Sunflower', seedling: 'Seedling', bubbles: 'Bubbles',
  pencil: 'Pencil', flag: 'Chequered flag', snail: 'Snail', island: 'Desert island',
  snake: 'Snake', suncloud: 'Sun behind small cloud', yheart: 'Yellow heart',
  pheart: 'Purple heart', gheart: 'Green heart', bheart: 'Blue heart',
  sheart: 'Sparkling heart', fallen: 'Fallen leaf',
  cow: 'Cow', cake: 'Birthday cake', train: 'Locomotive', snowman: 'Snowman without snow',
  // ── 세어서 잇기 · 블록 쌓기 ──
  ladybug: 'Lady beetle', monkey: 'Monkey', sheep: 'Ewe',
  // ── 모으기 가르기 ──
  sandwich: 'Sandwich', popcorn: 'Popcorn', panda: 'Panda',
  // ── 규칙 찾기 ──
  pig: 'Pig face', hut: 'Hut', garden: 'House with garden',
  oldman: 'Old man', oldwoman: 'Old woman', boy: 'Boy', girl: 'Girl', man: 'Man', woman: 'Woman',
  airplane: 'Airplane', helicopter: 'Helicopter',
  // ── 낱말 한 벌 (words/vocab.js) — 알파벳의 빈 글자를 채우는 낱말. 여왕은 Princess 그림 ──
  icecream: 'Soft ice cream', juice: 'Beverage box', koala: 'Koala', nest: 'Nest with eggs',
  queen: 'Princess', umbrella: 'Umbrella', whale: 'Spouting whale', fox: 'Fox', zebra: 'Zebra'
};

const snake_ = (name) => name.toLowerCase().replace(/ /g, '_');
const fileOf = (name) => BASE + encodeURIComponent(name) + '/Color/' + snake_(name) + '_color.svg';
/* 피부색이 있는 그림(산타 등)은 한 단계 아래 Default 폴더에 있다 */
const fileOfToned = (name) =>
  BASE + encodeURIComponent(name) + '/Default/Color/' + snake_(name) + '_color_default.svg';

/** 공백·주석을 걷고 좌표를 소수 둘째 자리로. 사파리가 <img> 로 그리려면
    width/height 와 xmlns 가 있어야 한다 — 원본에 다 있지만 확인한다. */
function tidy(svg, name) {
  // 대개 0 0 32 32 지만 코끼리처럼 32×33 인 것도 있다 — 쓰는 쪽(core/art.js)이 비율을 지켜 앉힌다
  if (!/<svg\b[^>]*viewBox="0 0 3\d 3\d"/.test(svg)) throw new Error(name + ': viewBox 가 32 안팎이 아님');
  if (!/xmlns="http:\/\/www.w3.org\/2000\/svg"/.test(svg)) throw new Error(name + ': xmlns 없음');
  return svg
    .replace(/<\?xml[^>]*>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .replace(/\d+\.\d{3,}/g, (n) => String(+(+n).toFixed(2)))
    .trim();
}

await mkdir(DIR, { recursive: true });
const failed = [];
let bytes = 0;
for (const [key, name] of Object.entries(TABLE)) {
  try {
    let res = await fetch(fileOf(name));
    if (res.status === 404) res = await fetch(fileOfToned(name));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const out = tidy(await res.text(), name);
    await writeFile(join(DIR, key + '.svg'), out, 'utf8');
    bytes += Buffer.byteLength(out);
    process.stdout.write('.');
  } catch (e) {
    failed.push(`${key} ${name}: ${e.message}`);
    process.stdout.write('x');
  }
}
console.log();
if (failed.length) {
  console.error('받지 못한 그림 — TABLE 의 폴더 이름을 확인할 것:\n  ' + failed.join('\n  '));
  process.exit(1);
}

// 표에서 빠진 키의 옛 파일은 지운다
for (const f of await readdir(DIR))
  if (f.endsWith('.svg') && !(f.slice(0, -4) in TABLE)) { await unlink(join(DIR, f)); console.log('지움: ' + f); }

console.log(`assets/art — ${Object.keys(TABLE).length}개, ${(bytes / 1024).toFixed(0)}KB`);
console.log('sw.js 의 ART 목록:\n' + Object.keys(TABLE).sort().map((k) => `'${k}'`).join(', '));
