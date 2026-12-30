/* ============================================================
   words/levels.js — ABC 카드 · 낱말 카드의 단계와 문제
   ------------------------------------------------------------
   낱말 카드는 파일 아래쪽(buildWords)에 있다 — 기획 8.4.

   ABC 카드 — 기획: docs/기획.md 8.3. 글자 하나 = 단계 하나(26단계), 단계 하나 = 문제 셋.

     card   글자 카드(Aa)와 그림 카드(사과 + apple)를 눌러 듣는다. 둘 다 들으면 붙는다.
     pic    스피커가 낱말("Apple")을 읽는다. 그림 셋 중에서 고른다.
     letter 그림이 보이고 스피커가 글자 이름("A")을 읽는다. 글자 카드 셋 중에서 고른다.

   고를 것은 알파벳 대표 낱말 26개(vocab.js 의 ABC) 안에서만 낸다 — 닫힌 벌이라
   무엇이 나올지 다 셀 수 있다. 단계를 열 때마다 새 씨앗(core/quiz.js)이라
   헷갈리는 그림·글자는 매번 달라진다.

   점검(tools/check.mjs · tools/selftest-words.js)과 음성 생성기가 같이 쓴다.
   DOM 을 쓰지 않는다.
   ============================================================ */

import { rng, shuffle } from '../core/pen.js';
import { alike } from '../phon/levels.js';
import { ABC, ABC_END, VOCAB, wordOf } from './vocab.js';

export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** 문제마다 안내말 — 음성 클립이 있다 (voice-phrases.mjs 가 모은다).
    pic 은 소리 놀이 듣고 찾기와 같은 문구라 그 클립을 같이 쓴다. */
export const ABC_ASK = {
  card: '카드를 눌러 들어 보자',
  pic: '잘 듣고 그림을 찾아 보자',
  letter: '잘 듣고 글자를 찾아 보자'
};

/* 한 판에 같이 내지 않는 글자 (기획 8.3).
   모양이 닮은 것(소문자 기준)과 이름이 닮은 것 — 글자를 막 배우는 나이라
   b 와 d 를 가르는 건 이 놀이의 일이 아니다. */
export const LETTER_ALIKE = [
  'BDPQ', 'MNW', 'ILJ', 'COE', 'UV',          // 모양
  'BPD', 'MN', 'GJ'                           // 이름 (비·피·디 / 엠·엔 / 지·제이)
];
export const letterAlike = (a, b) => a !== b && LETTER_ALIKE.some(g => g.includes(a) && g.includes(b));

/* 작게 보면 닮은 그림 — 소리 놀이의 닮은 그림 표(alike)에 없는 낱말 한 벌 쪽 짝.
   고양이·여우·호랑이는 셋 다 주황 얼굴이다. 둥지 그림에는 알이 들어 있고,
   털실은 공처럼 둥글다 ("Ball" 을 듣고 털실을 짚으면 틀린 게 아니다). 코알라와 쥐는 둘 다 회색 얼굴. */
const LOOK = [['cat', 'fox', 'tiger'], ['nest', 'egg'], ['yarn', 'ball'], ['koala', 'mouse']];
export const lookAlike = (a, b) => a.key !== b.key &&
  (alike(a, b) || LOOK.some(g => g.includes(a.key) && g.includes(b.key)));

/** 글자의 대표 낱말 — { key, ko, en, band } */
export const abcWord = (ch) => wordOf(ABC[ch]);

/** 낱말에서 주황으로 칠할 글자 자리 (소문자 기준) — 첫 글자, X 만 끝 글자 */
export const markAt = (ch) => ABC_END.has(ch) ? abcWord(ch).en.length - 1 : 0;

/* 단계 — id 는 글자 그대로 (별이 id 에 붙는다). lbl 이 있으면 러너가 짝 칩으로 그린다.
   난이도 띠는 없다(hard 없음) — 글자는 어려운 순서가 아니다. */
export const ABC_LEVELS = LETTERS.map(ch => ({ id: ch, name: ch, lbl: ch.toLowerCase(), ch }));

export const PICS = 3;      // 그림 찾기에서 고를 그림 수
export const CARDS = 3;     // 글자 찾기에서 고를 글자 수

/** 조건에 맞는 것을 n 개까지 — 이미 고른 것과도 서로 부딪치지 않게 */
function take(pool, n, clash, rnd) {
  const out = [];
  for (const x of shuffle([...pool], rnd)) {
    if (out.length >= n) break;
    if (!out.some(o => clash(o, x))) out.push(x);
  }
  return out;
}

/**
 * 한 단계의 문제 셋. 같은 (level, seed) 면 같은 판이다.
 * @returns [{ mode:'card', ch, word, mark },
 *           { mode:'pic', ch, target, choices:[낱말…], answer },
 *           { mode:'letter', ch, word, mark, choices:[글자…], answer }]
 */
export function buildAbc(level, seed) {
  const rnd = rng(seed);
  const ch = level.ch, word = abcWord(ch), mark = markAt(ch);

  // 그림 찾기 — 다른 글자의 대표 낱말 둘. 정답과도 서로도 닮은 그림이 아니어야 한다
  const others = LETTERS.filter(c => c !== ch).map(abcWord).filter(w => !lookAlike(w, word));
  const pics = shuffle([word, ...take(others, PICS - 1, lookAlike, rnd)], rnd);

  // 글자 찾기 — 닮은 글자와, 이 낱말의 첫 글자(X 의 fox → F)는 헷갈리는 답이 될 수 없다
  const head = word.en[0].toUpperCase();
  const pool = LETTERS.filter(c => c !== ch && c !== head && !letterAlike(c, ch));
  const cards = shuffle([ch, ...take(pool, CARDS - 1, letterAlike, rnd)], rnd);

  return [
    { mode: 'card', ch, word, mark },
    { mode: 'pic', ch, target: word, choices: pics, answer: pics.indexOf(word) },
    { mode: 'letter', ch, word, mark, choices: cards, answer: cards.indexOf(ch) }
  ];
}

/* ============================================================
   낱말 카드 — 기획: docs/기획.md 8.4. 세 갈래 × 하·중·상 = 9단계.

     side   그림 아래 한글 카드("사과")와 영어 카드("apple")를 눌러 듣는다. 둘 다 들으면 붙는다.
     find   스피커가 영어 낱말을 읽는다. 그림에서 고른다. 맞히면 "사과 … Apple".
     match  위 줄 그림 카드(한글) · 아래 줄 영어 카드(그림 없음). 눌러 듣고 짝을 붙인다.

   난이도의 축은 낱말 풀이다 (vocab.js 의 band):
     하  소리가 닮은 말 20개 (레몬/lemon) — "영어도 들으면 안다"는 첫 성공
     중  짧은 기본 낱말 50개 (sun · cat · apple)
     상  전부 84개
   ============================================================ */

/** 단계마다 안내말 — 음성 클립이 있다. find 는 소리 놀이·ABC 카드와 같은 문구다 */
export const WORD_ASK = {
  side: '두 카드를 눌러 들어 보자',
  find: '잘 듣고 그림을 찾아 보자',
  match: '짝을 찾아 붙여 보자'
};

/* 단계 — 띠마다 세 갈래가 차례로 (나란히 듣고 → 듣고 찾고 → 짝을 붙인다).
   id 는 다시 쓰지 않는다 (별이 id 에 붙는다). */
const W = (id, name, hard, mode) => ({ id, name, hard, mode, ask: WORD_ASK[mode] });
export const WORD_LEVELS = [
  W('ws1', '나란히', 1, 'side'), W('wf1', '듣고 찾기', 1, 'find'), W('wm1', '짝 잇기', 1, 'match'),
  W('ws2', '나란히', 2, 'side'), W('wf2', '듣고 찾기', 2, 'find'), W('wm2', '짝 잇기', 2, 'match'),
  W('ws3', '나란히', 3, 'side'), W('wf3', '듣고 찾기', 3, 'find'), W('wm3', '짝 잇기', 3, 'match')
];

/** 그 난이도의 낱말 풀 */
export const wordPool = (hard) => hard === 3 ? VOCAB : VOCAB.filter(w => w.band === hard);

/* 난이도
   나란히 — 문제 4 (낱말 풀만 다르다)
   듣고 찾기 — 하: 그림 2 / 중: 그림 3 / 상: 그림 4 · 그중 한둘은 첫 글자가 같다 (ball · bear · bee).
               하·중의 헷갈리는 그림은 첫 글자부터 다르다 — 첫소리만 들어도 가를 수 있게
   짝 잇기 — 하: 2쌍 × 4판 / 중: 3쌍 × 3판 / 상: 4쌍 × 3판. 하·중은 한 판의 낱말끼리 첫 글자가 다르다 */
export const SIDE_ROUNDS = 4;
export const FIND_ROUNDS = 4;
export const FIND = { 1: { n: 2, near: 0 }, 2: { n: 3, near: 0 }, 3: { n: 4, near: 2 } };
export const MATCH = { 1: { n: 2, rounds: 4 }, 2: { n: 3, rounds: 3 }, 3: { n: 4, rounds: 3 } };

/** 영어의 첫 글자 (대문자) */
export const headOf = (w) => w.en[0].toUpperCase();

function buildSide(level, rnd) {
  return shuffle([...wordPool(level.hard)], rnd).slice(0, SIDE_ROUNDS).map(word => ({ mode: 'side', word }));
}

function buildFind(level, rnd) {
  const P = FIND[level.hard], pool = wordPool(level.hard);
  const out = [], used = new Set();
  for (const target of shuffle([...pool], rnd)) {
    if (out.length === FIND_ROUNDS) break;
    if (used.has(target.key)) continue;
    const free = (w) => w.key !== target.key && !used.has(w.key) && !lookAlike(w, target);
    const picked = [];
    const add = (list, n) => {                          // 서로 닮은 그림은 건너뛰며 n 개까지
      for (const w of list) {
        if (picked.length >= n) break;
        if (!picked.some(x => lookAlike(x, w))) picked.push(w);
      }
    };
    if (P.near) {
      // 첫 글자가 같은 낱말 — 끝까지 들어야 가를 수 있다
      add(shuffle(pool.filter(w => free(w) && headOf(w) === headOf(target)), rnd), 1 + (rnd() < 0.5 ? 1 : 0));
      if (!picked.length) continue;                     // 같은 글자로 시작하는 짝이 없는 낱말은 상의 문제가 못 된다
    }
    add(shuffle(pool.filter(w => free(w) && headOf(w) !== headOf(target)), rnd), P.n - 1);
    if (picked.length < P.n - 1) continue;
    const choices = shuffle([target, ...picked], rnd);
    for (const w of choices) used.add(w.key);
    out.push({ mode: 'find', target, choices, answer: choices.indexOf(target) });
  }
  return out;
}

function buildMatch(level, rnd) {
  const P = MATCH[level.hard];
  const clash = level.hard < 3
    ? (a, b) => lookAlike(a, b) || headOf(a) === headOf(b)
    : lookAlike;
  const out = [], used = new Set();
  for (let r = 0; r < P.rounds; r++) {
    const pairs = take(wordPool(level.hard).filter(w => !used.has(w.key)), P.n, clash, rnd);
    if (pairs.length < P.n) break;
    for (const w of pairs) used.add(w.key);
    // 아래 줄(영어 카드)의 차례 — order[자리] = pairs 의 번호. 위 줄과 똑같이 서지 않게 한다
    let order = shuffle(pairs.map((_, k) => k), rnd);
    if (order.every((k, i) => k === i)) order = [...order.slice(1), order[0]];
    out.push({ mode: 'match', pairs, order });
  }
  return out;
}

const WORD_BUILD = { side: buildSide, find: buildFind, match: buildMatch };

/**
 * 한 단계의 문제들. 같은 (level, seed) 면 같은 판이다.
 * @returns side  [{ mode, word }]
 *          find  [{ mode, target, choices:[낱말…], answer }]
 *          match [{ mode, pairs:[낱말…], order:[아래 줄 자리 → pairs 번호] }]
 */
export function buildWords(level, seed) {
  return WORD_BUILD[level.mode](level, rng(seed));
}
