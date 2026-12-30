/* ============================================================
   words/vocab.js — 낱말 한 벌 (그림 · 한글 · 영어)
   ------------------------------------------------------------
   ABC 카드(S23)와 낱말 카드(S25)가 같이 쓰는 데이터다 (docs/기획.md 8절).
   그림 하나에 한글 이름 하나 · 영어 이름 하나.

   한글 낱말은 소리 놀이의 WORDS 를 그대로 가져온다 — 두 곳에 적으면 어긋난다.
   여기서 붙이는 것은 영어(EN)와, 소리 놀이에 없는 낱말(MORE)뿐이다.
   ★ 새 낱말을 소리 놀이 WORDS 에 넣지 말 것 — 그쪽은 닮은 그림 표(ALIKE)·
     첫소리 짝·점검(74개)이 같이 물려 있다.

   DOM 을 안 쓰는 순수 데이터라 음성 생성기(tools/voice-phrases.mjs)와
   커밋 전 검사(tools/check.mjs)가 그대로 읽는다.

   ★ 낱말은 한글·영어 클립이 둘 다 있어야 한다. 맞힌 뒤 "사과 … Apple" 을
     이어 읽는 건 타이머 안이라, 클립이 없어 기기 TTS 로 떨어지면 아이패드에서
     무음이다 (CLAUDE.md "소리"). 낱말을 더하면 생성기를 돌릴 것 —
     안 돌리면 check.mjs 가 실패로 잡는다.
   ============================================================ */

import { WORDS } from '../phon/levels.js';

/* art 키 → 영어. 클립 열쇠가 이 글자 그대로다 (`en-US|Apple`) — 생각 놀이 칩 이름
   (core/english.js 의 EN_NAME)과 글자가 같으면 그 클립을 같이 쓴다.
   EN_NAME 과 일부러 다른 둘: 강아지 = Dog (거기는 Puppy — 알파벳 D 로 쓴다),
   선물 = Gift (거기는 Present — G 의 센 소리 낱말로 쓴다).
   사탕은 그림이 막대사탕이지만 한글 낱말에 맞춰 Candy. */
const EN = {
  // 한 음절 (한글 기준 — 소리 놀이 WORDS 순서 그대로)
  sun: 'Sun', moon: 'Moon', star: 'Star', bird: 'Bird', cow: 'Cow', horse: 'Horse',
  mouse: 'Mouse', snake: 'Snake', bee: 'Bee', bear: 'Bear', house: 'House', flower: 'Flower',
  ball: 'Ball', honey: 'Honey', chestnut: 'Chestnut', crab: 'Crab', sheep: 'Sheep', castle: 'Castle',
  // 두 음절
  apple: 'Apple', lion: 'Lion', lollipop: 'Candy', train: 'Train', giraffe: 'Giraffe',
  ant: 'Ant', butterfly: 'Butterfly', tree: 'Tree', octopus: 'Octopus', penguin: 'Penguin',
  pig: 'Pig', panda: 'Panda', lemon: 'Lemon', carrot: 'Carrot', strawberry: 'Strawberry',
  cookie: 'Cookie', donut: 'Donut', balloon: 'Balloon', rocket: 'Rocket', gift: 'Gift',
  crown: 'Crown', cloud: 'Cloud', pencil: 'Pencil', bus: 'Bus', taxi: 'Taxi',
  dino: 'Dinosaur', volcano: 'Volcano', cheese: 'Cheese', popcorn: 'Popcorn', santa: 'Santa',
  duck: 'Duck', rabbit: 'Rabbit', egg: 'Egg', heart: 'Heart', tulip: 'Tulip',
  // 세 음절
  cat: 'Cat', dog: 'Dog', chick: 'Chick', chipmunk: 'Chipmunk', frog: 'Frog',
  fish: 'Fish', snail: 'Snail', elephant: 'Elephant', monkey: 'Monkey', tiger: 'Tiger',
  snowman: 'Snowman', airplane: 'Airplane', car: 'Car', cake: 'Cake', leaf: 'Leaf',
  // 네 음절
  ladybug: 'Ladybug', sunflower: 'Sunflower', sandwich: 'Sandwich', bubbles: 'Bubbles',
  helicopter: 'Helicopter', cupcake: 'Cupcake',
  // 소리 놀이에 없는 낱말 (MORE)
  icecream: 'Ice cream', juice: 'Juice', koala: 'Koala', nest: 'Nest', queen: 'Queen',
  umbrella: 'Umbrella', whale: 'Whale', fox: 'Fox', zebra: 'Zebra', yarn: 'Yarn'
};

/* 소리 놀이에 없는 낱말 — 알파벳의 빈 글자(I·J·K·N·Q·U·W·X·Y·Z)를 채운다.
   여왕의 그림은 Fluent "Princess" 다 (여왕 이모지가 없다). */
const MORE = [
  ['icecream', '아이스크림'], ['juice', '주스'], ['koala', '코알라'], ['nest', '둥지'],
  ['queen', '여왕'], ['umbrella', '우산'], ['whale', '고래'], ['fox', '여우'],
  ['zebra', '얼룩말'], ['yarn', '털실']
];

/* 낱말 풀 — 낱말 카드의 난이도 축이다.
   1  소리가 닮은 말 (레몬/lemon) — "영어도 들으면 안다"는 첫 성공
   2  짧은 기본 낱말 (sun · cat · apple)
   3  길거나 낯선 낱말 */
const BAND1 = new Set(['lemon', 'cookie', 'donut', 'rocket', 'bus', 'taxi', 'cheese', 'popcorn',
  'santa', 'heart', 'tulip', 'penguin', 'panda', 'cake', 'sandwich', 'helicopter', 'cupcake',
  'icecream', 'juice', 'koala']);
const BAND3 = new Set(['chestnut', 'butterfly', 'octopus', 'strawberry', 'dino', 'volcano',
  'chipmunk', 'elephant', 'airplane', 'ladybug', 'sunflower', 'bubbles', 'umbrella', 'yarn']);

/** 낱말 전부 — { key(art 키), ko, en, band } */
export const VOCAB = [...WORDS.map(w => [w.key, w.word]), ...MORE].map(([key, ko]) =>
  ({ key, ko, en: EN[key], band: BAND1.has(key) ? 1 : BAND3.has(key) ? 3 : 2 }));

const BY_KEY = new Map(VOCAB.map(w => [w.key, w]));
/** art 키 → 낱말 (없으면 undefined) */
export const wordOf = (key) => BY_KEY.get(key);

/* 알파벳 → 대표 낱말 (art 키). 고르는 기준: 그 글자의 대표 소리로 시작 · 짧다 ·
   그림이 작아도 읽힌다 · 되도록 있는 그림 (docs/기획.md 8.2).
   ★ X 만 끝소리다 (fox) — X 로 시작하는 낱말의 그림이 없다. 파닉스 교재 관행대로다. */
export const ABC = {
  A: 'apple', B: 'ball', C: 'cat', D: 'dog', E: 'egg', F: 'fish', G: 'gift', H: 'house',
  I: 'icecream', J: 'juice', K: 'koala', L: 'lion', M: 'moon', N: 'nest', O: 'octopus',
  P: 'pig', Q: 'queen', R: 'rabbit', S: 'sun', T: 'tiger', U: 'umbrella', V: 'volcano',
  W: 'whale', X: 'fox', Y: 'yarn', Z: 'zebra'
};
/** 낱말이 그 글자로 "끝나는" 글자 (나머지는 그 글자로 시작한다) */
export const ABC_END = new Set(['X']);
