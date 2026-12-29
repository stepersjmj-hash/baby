/* ============================================================
   phon/levels.js — 소리 놀이 문제 (음운 인식)
   ------------------------------------------------------------
   읽기의 바탕은 "말이 소리 덩어리로 나뉜다"를 아는 것(음운 인식)이다.
   한글 쓰기가 획과 자모 이름에서 끝나는 자리를 잇는다. 네 갈래
   (쉬운 것부터 — 낱말 듣기 → 나누기 → 나눈 것 잇기 → 첫소리):

     듣고 찾기(hear) 낱말을 듣고 그 그림을 고른다 (그림은 안 보여 준다 — 귀로만).
                  상은 소리가 닮은 그림(사과 · 사자 · 사탕)이 섞인다.
     박수(clap)   그림 낱말을 듣고 음절 수만큼 북을 두드린다.
                  두드릴 때마다 그 음절을 읽고(음절 은행 클립), 동그라미에
                  그 글자가 적힌다 — 소리 하나 = 두드림 하나 = 글자 하나.
     소리 조각(split) 낱말이 통째로 보였다가 음절 조각으로 흩어진다. 조각을 누르면 그
                  소리를 들려주고, 차례대로 누르면 빈칸에 들어가 다시 한 낱말이 된다.
     첫소리(first) 위 그림과 같은 소리로 시작하는 그림을 고른다.
                  하·중은 첫 음절이 같다(사과 → 사자), 상은 첫 자음만 같다
                  (사과 → 선물 — ㅅ).

   단계를 열 때마다 새 씨앗으로 다시 낸다 (core/quiz.js).
   그림은 art 키(assets/art), 낱말은 음성 클립이 있다
   (tools/voice-phrases.mjs 가 WORDS 를 모은다 — 낱말을 더하면 생성기를 돌릴 것).
   ============================================================ */

import { rng, shuffle, pick } from '../core/pen.js';

/** [art 키, 낱말] — 그림을 보고 아이가 떠올릴 말 (짚으면 읽어 주므로 조금 달라도 된다) */
export const WORDS = [
  // 한 음절
  ['sun', '해'], ['moon', '달'], ['star', '별'], ['bird', '새'], ['cow', '소'], ['horse', '말'],
  ['mouse', '쥐'], ['snake', '뱀'], ['bee', '벌'], ['bear', '곰'], ['house', '집'], ['flower', '꽃'],
  ['ball', '공'], ['honey', '꿀'], ['chestnut', '밤'], ['crab', '게'], ['sheep', '양'], ['castle', '성'],
  // 두 음절
  ['apple', '사과'], ['lion', '사자'], ['lollipop', '사탕'], ['train', '기차'], ['giraffe', '기린'],
  ['ant', '개미'], ['butterfly', '나비'], ['tree', '나무'], ['octopus', '문어'], ['penguin', '펭귄'],
  ['pig', '돼지'], ['panda', '판다'], ['lemon', '레몬'], ['carrot', '당근'], ['strawberry', '딸기'],
  ['cookie', '쿠키'], ['donut', '도넛'], ['balloon', '풍선'], ['rocket', '로켓'], ['gift', '선물'],
  ['crown', '왕관'], ['cloud', '구름'], ['pencil', '연필'], ['bus', '버스'], ['taxi', '택시'],
  ['dino', '공룡'], ['volcano', '화산'], ['cheese', '치즈'], ['popcorn', '팝콘'], ['santa', '산타'],
  ['duck', '오리'], ['rabbit', '토끼'], ['egg', '달걀'], ['heart', '하트'], ['tulip', '튤립'],
  // 세 음절
  ['cat', '고양이'], ['dog', '강아지'], ['chick', '병아리'], ['chipmunk', '다람쥐'], ['frog', '개구리'],
  ['fish', '물고기'], ['snail', '달팽이'], ['elephant', '코끼리'], ['monkey', '원숭이'], ['tiger', '호랑이'],
  ['snowman', '눈사람'], ['airplane', '비행기'], ['car', '자동차'], ['cake', '케이크'], ['leaf', '나뭇잎'],
  // 네 음절
  ['ladybug', '무당벌레'], ['sunflower', '해바라기'], ['sandwich', '샌드위치'], ['bubbles', '비눗방울'],
  ['helicopter', '헬리콥터'], ['cupcake', '컵케이크']
].map(([key, word]) => ({ key, word, syl: [...word] }));

/* ── 첫소리 ─────────────────────────────────────────────── */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
/** 첫 음절의 첫 자음 (ㄱ…ㅎ) */
export const choOf = (word) => CHO[Math.floor((word.charCodeAt(0) - 0xac00) / 588)];
/** 소리가 가까운 자음은 한 집안으로 본다 — 상의 헷갈리는 그림은 집안이 달라야 한다 (ㄷ 과 ㄸ 은 고르기 어렵다) */
const FAMILY = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄸ: 'ㄷ', ㅌ: 'ㄷ', ㅃ: 'ㅂ', ㅍ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ', ㅊ: 'ㅈ' };
export const famOf = (word) => { const c = choOf(word); return FAMILY[c] || c; };

export const ASK = {
  hear: '잘 듣고 그림을 찾아 보자',
  clap: '소리만큼 콩콩 두드려 보자',
  split: '소리 조각을 차례로 눌러 보자',
  first: '첫소리가 같은 걸 찾아 보자'
};

/* 단계 — 난이도 띠마다 네 갈래가 차례로 (하 → 상).
   id 는 다시 쓰지 않는다 (별이 id 에 붙는다 — pc·pf 는 예전 그대로). */
const L = (id, name, hard, mode) => ({ id, name, hard, mode, ask: ASK[mode] });
export const LEVELS = [
  L('ph1', '듣고 찾기', 1, 'hear'), L('pc1', '박수', 1, 'clap'), L('ps1', '소리 조각', 1, 'split'), L('pf1', '첫소리', 1, 'first'),
  L('ph2', '듣고 찾기', 2, 'hear'), L('pc2', '박수', 2, 'clap'), L('ps2', '소리 조각', 2, 'split'), L('pf2', '첫소리', 2, 'first'),
  L('ph3', '듣고 찾기', 3, 'hear'), L('pc3', '박수', 3, 'clap'), L('ps3', '소리 조각', 3, 'split'), L('pf3', '첫소리', 3, 'first')
];

export const ROUNDS = 4;

/* 난이도
   박수 — 하: 1~2음절 · 동그라미 자리를 미리 보여 준다 · 두드리면 음절을 읽는다
          중: 1~3음절 · 자리 안 보임 · 음절을 읽는다
          상: 2~4음절 · 자리 안 보임 · 두드려도 북소리뿐 (스스로 나눠야 한다)
   첫소리 — 하: 고를 것 2 · 첫 음절이 같다 · 헷갈리는 그림은 첫 자음부터 다르다
            중: 고를 것 3 · 첫 음절이 같다
            상: 고를 것 3 · 첫 자음만 같다(음절은 다르다) · ㅇ 으로 시작하는 말은 빼고 (소리가 없다) */
export const CLAP = {
  1: { min: 1, max: 2, ghost: true, speak: true },
  2: { min: 1, max: 3, ghost: false, speak: true },
  3: { min: 2, max: 4, ghost: false, speak: false }
};
export const FIRST = { 1: { n: 2, by: 'syl' }, 2: { n: 3, by: 'syl' }, 3: { n: 3, by: 'cho' } };
/* 듣고 찾기 — 하: 그림 2 · 첫소리부터 다른 그림 / 중: 그림 3 / 상: 그림 4 · 그중 한둘은 소리가 닮았다
                (첫 음절이 같거나 — 사과·사자 — 첫 자음 집안이 같다 — 버스·비행기)
   소리 조각 — 하: 두 음절 · 빈칸에 글자가 흐리게 보인다(모양 맞추기) / 중: 2~3음절 · 빈칸은 비어 있다
                상: 3~4음절 · 낱말에 없는 조각이 하나 섞인다
                하·중은 낱말이 흩어질 때 조각마다 제 소리를 들려준다(speak — "사 · 과"),
                상은 소리 없이 흩어진다 (박수 상처럼 스스로 나눠 들어야 한다) */
export const HEAR = { 1: { n: 2, near: 0 }, 2: { n: 3, near: 0 }, 3: { n: 4, near: 2 } };
export const SPLIT = {
  1: { min: 2, max: 2, ghost: true, extra: 0, speak: true },
  2: { min: 2, max: 3, ghost: false, extra: 0, speak: true },
  3: { min: 3, max: 4, ghost: false, extra: 1, speak: false }
};

/* 그림만 봐서는 가르기 어려운 것들 — 듣고 찾기에서 한 판에 같이 내지 않는다
   ("꽃" 을 듣고 튤립을 짚으면 틀린 게 아니다) */
const ALIKE = [['bird', 'chick', 'duck'], ['flower', 'tulip', 'sunflower'], ['cake', 'cupcake'],
               ['car', 'taxi', 'bus'], ['mouse', 'chipmunk'], ['sun', 'sunflower'], ['tree', 'leaf'],
               ['bear', 'panda']];
export const alike = (a, b) => a !== b && ALIKE.some(g => g.includes(a.key) && g.includes(b.key));

function buildClap(level, rnd) {
  const P = CLAP[level.hard];
  const pool = shuffle(WORDS.filter(w => w.syl.length >= P.min && w.syl.length <= P.max), rnd);
  const four = pool.slice(0, ROUNDS);
  // 넷 모두 같은 음절 수면 세지 않고 같은 박자로 두드려도 맞는다 — 둘 이상 섞는다
  if (new Set(four.map(w => w.syl.length)).size < 2)
    four[ROUNDS - 1] = pool.find(w => w.syl.length !== four[0].syl.length);
  return four.map(w => ({ mode: 'clap', ...w, ghost: P.ghost, speak: P.speak }));
}

function buildFirst(level, rnd) {
  const P = FIRST[level.hard];
  const out = [], used = new Set();
  const sameSyl = (a, b) => a.word[0] === b.word[0];
  for (let guard = 0; out.length < ROUNDS && guard < 400; guard++) {
    const target = pick(WORDS, rnd);
    if (used.has(target.key)) continue;
    let mates;
    if (P.by === 'syl') mates = WORDS.filter(w => w !== target && sameSyl(w, target));
    else {
      if (choOf(target.word) === 'ㅇ') continue;
      mates = WORDS.filter(w => w !== target && !sameSyl(w, target) && choOf(w.word) === choOf(target.word));
    }
    mates = mates.filter(w => !used.has(w.key));
    if (!mates.length) continue;
    const answer = pick(mates, rnd);
    // 헷갈리는 그림: 첫 자음 집안부터 다르다 (첫 음절만 다른 것은 상에서도 너무 어렵다)
    const others = shuffle(WORDS.filter(w => w !== target && w !== answer &&
                                         famOf(w.word) !== famOf(target.word) && !used.has(w.key)), rnd)
      .slice(0, P.n - 1);
    if (others.length < P.n - 1) continue;
    const choices = shuffle([answer, ...others], rnd);
    for (const w of [target, ...choices]) used.add(w.key);
    out.push({ mode: 'first', by: P.by, target, choices, answer: choices.indexOf(answer) });
  }
  return out;
}

function buildHear(level, rnd) {
  const P = HEAR[level.hard];
  const out = [], used = new Set();
  for (const target of shuffle(WORDS, rnd)) {
    if (out.length === ROUNDS) break;
    if (used.has(target.key)) continue;
    const free = (w) => w !== target && !used.has(w.key) && !alike(w, target);
    const picked = [];
    const take = (list, n) => {                         // 서로 닮은 그림은 건너뛰며 n 개까지
      for (const w of list) {
        if (picked.length >= n) break;
        if (!picked.some(x => alike(x, w))) picked.push(w);
      }
    };
    if (P.near) {
      // 소리가 닮은 그림 — 첫 음절이 같은 것 먼저, 다음이 첫 자음 집안이 같은 것 (ㅇ 은 소리가 없어 뺀다)
      const fam = famOf(target.word);
      const same = shuffle(WORDS.filter(w => free(w) && w.word[0] === target.word[0]), rnd);
      const kin = fam === 'ㅇ' ? [] :
        shuffle(WORDS.filter(w => free(w) && w.word[0] !== target.word[0] && famOf(w.word) === fam), rnd);
      take([...same, ...kin], P.near);
      if (!picked.length) continue;                     // 닮은 짝이 없는 낱말은 상의 문제가 못 된다
    }
    take(shuffle(WORDS.filter(w => free(w) && famOf(w.word) !== famOf(target.word)), rnd), P.n - 1);
    if (picked.length < P.n - 1) continue;
    const choices = shuffle([target, ...picked], rnd);
    for (const w of choices) used.add(w.key);
    out.push({ mode: 'hear', target, choices, answer: choices.indexOf(target) });
  }
  return out;
}

/** 조각으로 쓸 음절 전부 (두 음절 넘는 낱말에서) — 상의 "낱말에 없는 조각" 거리 */
const ALL_SYL = [...new Set(WORDS.filter(w => w.syl.length > 1).flatMap(w => w.syl))];

function buildSplit(level, rnd) {
  const P = SPLIT[level.hard];
  const pool = shuffle(WORDS.filter(w => w.syl.length >= P.min && w.syl.length <= P.max), rnd);
  const four = pool.slice(0, ROUNDS);
  if (P.min !== P.max && new Set(four.map(w => w.syl.length)).size < 2)
    four[ROUNDS - 1] = pool.find(w => w.syl.length !== four[0].syl.length);
  return four.map(w => {
    const extra = shuffle(ALL_SYL.filter(ch => !w.syl.includes(ch)), rnd).slice(0, P.extra);
    // 조각이 셋 넘으면 처음부터 제 순서로 놓이지 않게 (둘이면 어느 쪽이든 — 늘 거꾸로면 그게 답이 된다)
    let tiles;
    do tiles = shuffle([...w.syl, ...extra], rnd);
    while (tiles.length > 2 && tiles.slice(0, w.syl.length).join('') === w.word);
    return { mode: 'split', ...w, ghost: P.ghost, speak: P.speak, tiles };
  });
}

const BUILD = { hear: buildHear, clap: buildClap, split: buildSplit, first: buildFirst };

/** 단계 하나의 문제 넷. 같은 (level, seed) 면 같은 문제다 (자가 점검이 씨앗을 고정해 본다) */
export function buildPhon(level, seed) {
  return BUILD[level.mode](level, rng(seed));
}
