/* ============================================================
   words/levels.js — ABC 카드의 단계와 문제 (낱말 카드는 여기에 이어 붙인다)
   ------------------------------------------------------------
   기획: docs/기획.md 8.3. 글자 하나 = 단계 하나(26단계), 단계 하나 = 문제 셋.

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
import { ABC, ABC_END, wordOf } from './vocab.js';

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
   고양이·여우·호랑이는 셋 다 주황 얼굴이다. */
const LOOK = [['cat', 'fox', 'tiger']];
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
