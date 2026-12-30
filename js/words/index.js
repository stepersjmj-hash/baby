/* ============================================================
   words/index.js — ABC 카드 (알파벳 사운드 카드) · 낱말 카드 (한글·영어 이름 나란히)
   ------------------------------------------------------------
   문제는 levels.js, 단계·진행·칭찬은 core/quiz.js. 여기는 판 그리기와 탭.
   화면은 둘이다 (홈 카드도 둘) — initAbc · initWords. 낱말 카드의 판은 파일 아래쪽.

   ABC 카드 — 기획: docs/기획.md 8.3. 글자 하나가 단계 하나, 단계마다 판 셋.

   card   글자 카드(Aa)와 그림 카드(사과 + apple)가 나란히. 누르면 글자는 이름을,
          그림은 낱말을 읽는다. 둘 다 들으면 두 카드가 붙고 "A … Apple".
          안 누른 카드는 가끔 까딱인다.
   pic    스피커가 낱말을 읽는다. 그림 셋 중에서 고른다. 다른 그림을 짚으면
          그 낱말을 읽고 이름표를 붙인 뒤 찾을 낱말을 한 번 더.
   letter 그림 옆 빈칸(?)에 들어갈 글자를 고른다 — 스피커가 글자 이름을 읽는다.
          맞으면 빈칸이 채워지고 그림과 붙어 "A … Apple".

   ★ 글자 이름은 설정 "읽어 주는 말 · 알파벳"(영어 "A" / 한글 "에이")을 따르고,
     낱말은 늘 영어다. 전부 클립이다 — 붙은 뒤 이어 읽기는 타이머 뒤라
     기기 TTS 면 아이패드에서 무음이다 (check.mjs 가 낱말 클립을 본다).
   ★ 안내말은 화면에 들어와서 판마다 처음 한 번만 읽는다 — 26단계 내내
     같은 말을 세 번씩 들으면 낱말이 안 들린다. 단계 이름을 누르면 다시 읽는다.
   ============================================================ */

import { ABC_LEVELS, ABC_ASK, buildAbc, markAt, WORD_LEVELS, buildWords } from './levels.js';
import { createQuiz } from '../core/quiz.js';
import { artHtml } from '../core/art.js';
import { sayLang } from '../core/opts.js';
import { KO_LETTER } from '../core/english.js';
import { SPEAKER, fly } from '../phon/index.js';

const EN = 'en-US';
/** 글자 이름을 읽을 말 — [문구, 언어] (설정을 따른다. audio.js 의 sayLetter 와 같은 규칙) */
const letterSay = (ch) => sayLang('abc') === 'ko' && KO_LETTER[ch] ? [KO_LETTER[ch], 'ko-KR'] : [ch, EN];

/** 스피커 물결 — 낱말을 읽기 시작할 때 부른다. 물결이 끝나면 떼어 둔다 (가만히 있으면 가끔 까딱인다 — css ph-nudge) */
function ringer(spk) {
  spk.addEventListener('animationend', (e) => { if (e.target === spk && e.animationName === 'ph-ring') spk.classList.remove('is-on'); });
  return () => { spk.classList.remove('is-on'); void spk.offsetWidth; spk.classList.add('is-on'); };
}

const shake = (el) => { el.classList.remove('is-no'); void el.offsetWidth; el.classList.add('is-no'); };
const tapped = (el) => { el.classList.remove('is-tap'); void el.offsetWidth; el.classList.add('is-tap'); };

/** 낱말을 소문자로, 그 글자 자리만 주황 */
const marked = (word, at) => {
  const en = word.en.toLowerCase();
  return at == null ? en : `${en.slice(0, at)}<b>${en[at]}</b>${en.slice(at + 1)}`;
};
const letterHtml = (ch) => `<span>${ch}</span><span>${ch.toLowerCase()}</span>`;
const letterCard = (ch, cls = '') =>
  `<button class="ab-card ab-letter ${cls}" type="button" data-ch="${ch}" aria-label="${ch}">${letterHtml(ch)}</button>`;
const wordCard = (word, at) =>
  `<button class="ab-card ab-word" type="button" aria-label="${word.en}">${artHtml(word.key, 200)}` +
  `<span class="ab-en">${marked(word, at)}</span></button>`;

/* 안내말 — 판마다 화면에 들어와 처음 한 번만 소리로 (글자는 늘 적는다) */
const told = new Set();
function intro(q, api) {
  const text = ABC_ASK[q.mode];
  api.setAsk(text);
  if (told.has(q.mode)) return false;
  told.add(q.mode);
  api.say(text);
  return true;
}

/** 말이 끝난 뒤에 — 적어도 min 은 기다리고, 아직 말하는 중이면 조금씩 더 (길어야 cap).
    끝을 두는 까닭: 멈춘 컨텍스트는 시계가 안 가고 iOS TTS 는 speaking 이 눌어붙을 수 있다 */
function whenQuiet(api, fn, min = 500, cap = 4000) {
  let held = 0;
  const go = () => {
    if (held < cap && api.busy()) { held += 150; api.later(go, 150); return; }
    fn();
  };
  api.later(go, min);
}

export function initAbc({ toast, goHome }) {
  const quiz = createQuiz({
    id: 'abc', levels: ABC_LEVELS, build: buildAbc, toast, goHome,
    chip: (L) => L.ch,
    render(q, api) { BOARD[q.mode](q, api); }
  });
  return {
    enter(...a) { told.clear(); quiz.enter(...a); },
    /** 자가 점검용 — 지금 판 */
    get live() { return quiz.live; }
  };
}

/* ── 카드 듣기 ─────────────────────────────────────────── */
function card(q, api) {
  const { body, say, sayAfter } = api;
  intro(q, api);
  body.innerHTML = `<div class="ab-pair">${letterCard(q.ch)}${wordCard(q.word, q.mark)}</div>`;
  const pair = body.querySelector('.ab-pair');
  const L = body.querySelector('.ab-letter'), W = body.querySelector('.ab-word');
  const name = letterSay(q.ch);
  api.warm([name[0]], name[1]); api.warm([q.word.en], EN);

  const readBoth = () => { say(...name); sayAfter(q.word.en, EN); };   // "A … Apple"
  hearBoth(api, pair, [[L, () => say(...name)], [W, () => say(q.word.en, EN)]], readBoth, 45);
}

/** 두 카드를 눌러 듣는다 — 둘 다 들으면 붙고 이어 읽는다 (카드 듣기 · 낱말 카드 나란히).
    @param cards [[카드, 그 카드를 읽는 함수], …]  @param y 색종이 높이(%)  @returns 붙었는지 묻는 함수 */
function hearBoth(api, pair, cards, readBoth, y, onJoin) {
  const heard = new Set();
  let over = false, joined = false;
  for (const [el, speak] of cards) el.addEventListener('click', () => {
    tapped(el);
    if (joined) { readBoth(); return; }
    if (over) return;                                   // 붙기를 기다리는 사이
    speak();
    el.classList.add('is-heard');
    heard.add(el);
    if (heard.size < cards.length) return;
    over = true;
    whenQuiet(api, () => {                              // 방금 누른 카드의 말이 끝나면 붙는다
      joined = true;
      pair.classList.add('is-joined');
      onJoin?.();
      readBoth();
      api.celebrate(50, y);
      whenQuiet(api, () => api.solved(), 900);          // 이어 읽기가 끝난 뒤에 다음 판으로
    }, 450);
  });
  return () => joined;
}

/* ── 그림 찾기 ─────────────────────────────────────────── */
function pic(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const T = q.target;
  const spoke = intro(q, api);
  body.innerHTML = `
    <div class="ph-top">
      <button class="ph-speaker" type="button" aria-label="다시 듣기">${SPEAKER}</button>
    </div>
    <div class="ph-choices" data-n="${q.choices.length}">${q.choices.map((w) =>
      `<div class="ph-choice"><button class="qz-pic ph-c" type="button" aria-label="${w.en}">${artHtml(w.key, 160)}</button>` +
      `<div class="qz-word ab-en" hidden></div></div>`).join('')}</div>`;
  const spk = body.querySelector('.ph-speaker');
  const ring = ringer(spk);

  // 낱말을 실제로 읽기 시작할 때 물결이 돈다 (안내말을 읽었으면 그 뒤에)
  if (spoke) sayAfter(T.en, EN, ring); else { say(T.en, EN); ring(); }
  api.warm(q.choices.map(w => w.en), EN);               // 짚으면 바로 그 낱말이 들리게
  spk.addEventListener('click', () => { say(T.en, EN); ring(); });

  let over = false;
  body.querySelectorAll('.ph-choice').forEach((el, k) => {
    const btn = el.querySelector('.ph-c'), label = el.querySelector('.qz-word');
    btn.addEventListener('click', () => {
      if (over) return;
      const w = q.choices[k];
      label.hidden = false;                             // 짚은 그림에는 이름표가 붙는다
      if (k !== q.answer) {
        label.textContent = w.en.toLowerCase();
        label.classList.add('is-soft');
        sfx.again();
        shake(btn);
        say(w.en, EN);                                  // "이건 Fish" — 그리고 찾을 낱말을 한 번 더
        sayAfter(T.en, EN, ring);
        return;
      }
      over = true;
      label.innerHTML = marked(w, markAt(q.ch));        // 맞힌 낱말은 그 글자를 주황으로
      label.classList.remove('is-soft');
      btn.classList.add('is-right');
      for (const o of body.querySelectorAll('.ph-c:not(.is-right)')) o.classList.add('is-dim');
      spk.classList.add('is-done');
      say(T.en, EN); ring();
      api.celebrate(50, 30);
      api.solved();
    });
  });
}

/* ── 글자 찾기 ─────────────────────────────────────────── */
function letter(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const spoke = intro(q, api);
  body.innerHTML = `
    <div class="ab-top">
      <button class="ph-speaker ab-spk" type="button" aria-label="다시 듣기">${SPEAKER}</button>
      <div class="ab-pair">
        <div class="ab-card ab-letter ab-slot"><span>?</span></div>
        ${wordCard(q.word, q.mark)}
      </div>
    </div>
    <div class="ab-picks">${q.choices.map((c) => letterCard(c, 'ab-pick')).join('')}</div>`;
  const pair = body.querySelector('.ab-pair'), slot = body.querySelector('.ab-slot');
  const W = body.querySelector('.ab-word'), spk = body.querySelector('.ph-speaker');
  const ring = ringer(spk);

  const name = letterSay(q.ch);
  const readBoth = () => { say(...name); sayAfter(q.word.en, EN); };
  if (spoke) sayAfter(...name, ring); else { say(...name); ring(); }
  for (const c of q.choices) { const n = letterSay(c); api.warm([n[0]], n[1]); }
  api.warm([q.word.en], EN);

  let over = false, joined = false;
  spk.addEventListener('click', () => { if (joined) readBoth(); else { say(...name); ring(); } });
  W.addEventListener('click', () => { tapped(W); if (joined) readBoth(); else if (!over) say(q.word.en, EN); });

  const picks = [...body.querySelectorAll('.ab-pick')];
  picks.forEach((btn, k) => btn.addEventListener('click', () => {
    if (over) return;
    const c = q.choices[k];
    if (k !== q.answer) {
      sfx.again();
      shake(btn);
      say(...letterSay(c));                             // "이건 M" — 그리고 찾을 글자를 한 번 더
      sayAfter(...name, ring);
      return;
    }
    over = joined = true;
    btn.classList.add('is-right');
    for (const o of picks) if (o !== btn) o.classList.add('is-dim');
    slot.innerHTML = letterHtml(c);                     // 빈칸이 채워지고 그림과 붙는다
    slot.classList.remove('ab-slot');
    slot.classList.add('is-in');
    pair.classList.add('is-joined');
    spk.classList.add('is-done');
    readBoth();
    api.celebrate(50, 30);
    whenQuiet(api, () => api.solved(), 900);
  }));
}

const BOARD = { card, pic, letter };

/* ============================================================
   낱말 카드 — 기획: docs/기획.md 8.4. 세 갈래 × 하·중·상 = 9단계.

   side   그림 아래 한글 카드("사과")와 영어 카드("apple"). 누르면 제 말로 읽고,
          둘 다 들으면 붙어서 "사과 … Apple".
   find   스피커가 영어 낱말을 읽는다. 그림에서 고른다. 다른 그림을 짚으면 그 낱말을
          영어로 읽고 이름표를 붙인 뒤 찾을 낱말을 한 번 더. 맞히면 이름표 둘이 붙고 "사과 … Apple".
   match  위 줄 그림 카드(한글 이름) · 아래 줄 영어 카드(그림 없음 — 누르면 읽어 준다).
          하나씩 눌러 고르고, 짝이면 영어 카드가 그림 카드로 날아가 붙는다. 어느 쪽을 먼저 눌러도 된다.

   ★ 한글 카드는 늘 한글로, 영어 카드는 늘 영어로 읽는다 (설정 "읽어 주는 말" 과 상관없다).
   ★ 언어는 색으로 가른다 — 한글 주황 · 영어 보라 (css .wd-ko · .wd-en).
   ★ 안내말은 소리 놀이처럼 단계의 첫 문제에서 읽는다 (단계 하나가 한 갈래다).
   ============================================================ */

/* 칩 아이콘 — 나란히: 붙은 카드 두 장(가 · A) · 듣고 찾기: 스피커 · 짝 잇기: 위아래 카드와 잇는 선 */
const WCHIP = {
  side: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <path d="M7 9h13v22H7a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5z" fill="#ff8a3d"/>
    <path d="M20 9h13a5 5 0 0 1 5 5v12a5 5 0 0 1-5 5H20z" fill="#7657d8"/>
    <text x="11" y="25" text-anchor="middle" font-size="12" font-family="Jua,system-ui,sans-serif" fill="#fff">가</text>
    <text x="29" y="25" text-anchor="middle" font-size="13" font-family="Jua,system-ui,sans-serif" fill="#fff">A</text></svg>`,
  find: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <path d="M6 15h6l9-8a1.6 1.6 0 0 1 3 1v24a1.6 1.6 0 0 1-3 1l-9-8H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" fill="#7657d8"/>
    <path d="M28 15c3 3 3 7 0 10M32 10c6 6 6 14 0 20" fill="none" stroke="#b9a6ef" stroke-width="3" stroke-linecap="round"/></svg>`,
  match: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <rect x="3" y="3" width="15" height="13" rx="4" fill="#ff8a3d"/><rect x="22" y="3" width="15" height="13" rx="4" fill="#ffc79c"/>
    <rect x="3" y="24" width="15" height="13" rx="4" fill="#c9bbf3"/><rect x="22" y="24" width="15" height="13" rx="4" fill="#7657d8"/>
    <path d="M10.5 16L29.5 24" stroke="#8a7a5c" stroke-width="3" stroke-linecap="round"/></svg>`
};

/* 영어 카드의 작은 스피커 (짝 잇기) — 그림이 없는 카드라 "누르면 들린다" 를 이걸로 알린다 */
const SPK_EN = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M6 15h6l9-8a1.6 1.6 0 0 1 3 1v24a1.6 1.6 0 0 1-3 1l-9-8H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" fill="#7657d8"/>
  <path d="M28 15c3 3 3 7 0 10M32 10c6 6 6 14 0 20" fill="none" stroke="#b9a6ef" stroke-width="3" stroke-linecap="round"/></svg>`;

/** 긴 낱말은 글자를 줄인다 — 카드 폭이 낱말마다 달라지지 않게 (css .is-long · .is-xlong).
    영어는 7자부터·10자부터 두 번 줄인다 (짝 잇기 빈칸이 카드보다 좁다 — 재 보고 정한 값).
    한글은 다섯 글자(아이스크림)만, 그것도 큰 글씨로 적는 나란히·이름표에서만 줄인다 (fit) */
const fitEn = (t) => t.length >= 10 ? ' is-xlong' : t.length >= 7 ? ' is-long' : '';
const koSpan = (w, fit = false) => `<span class="wd-ko${fit && w.ko.length >= 5 ? ' is-long' : ''}">${w.ko}</span>`;
const enSpan = (w, cls = '') => `<span class="wd-en${fitEn(w.en)} ${cls}">${w.en.toLowerCase()}</span>`;

export function initWords({ toast, goHome }) {
  return createQuiz({
    id: 'words', levels: WORD_LEVELS, build: buildWords, toast, goHome,
    chip: (L) => WCHIP[L.mode],
    render(q, api) { BOARD[q.mode](q, api); }
  });
}

/* ── 나란히 ───────────────────────────────────────────── */
function side(q, api) {
  const { body, say, sayAfter } = api, w = q.word;
  body.innerHTML = `
    <div class="wd-side">
      <div class="wd-art">${artHtml(w.key, 220)}</div>
      <div class="ab-pair">
        <button class="ab-card wd-name" type="button" aria-label="${w.ko}">${koSpan(w, true)}</button>
        <button class="ab-card wd-name" type="button" aria-label="${w.en}">${enSpan(w)}</button>
      </div>
    </div>`;
  const art = body.querySelector('.wd-art'), pair = body.querySelector('.ab-pair');
  const [K, E] = pair.children;
  if (api.first) say(api.level.ask);
  api.warm([w.ko]); api.warm([w.en], EN);

  const readBoth = () => { say(w.ko); sayAfter(w.en, EN); };            // "사과 … Apple"
  const joined = hearBoth(api, pair, [[K, () => say(w.ko)], [E, () => say(w.en, EN)]], readBoth, 40,
    () => art.classList.add('is-joy'));
  art.addEventListener('click', () => { if (joined()) readBoth(); });   // 붙은 뒤엔 그림을 눌러도 다시
}

/* ── 듣고 찾기 ─────────────────────────────────────────── */
function find(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const T = q.target;
  body.innerHTML = `
    <div class="ph-top">
      <button class="ph-speaker wd-spk" type="button" aria-label="다시 듣기">${SPEAKER}</button>
    </div>
    <div class="ph-choices" data-n="${q.choices.length}">${q.choices.map((w) =>
      `<div class="ph-choice"><button class="qz-pic ph-c" type="button" aria-label="${w.en}">${artHtml(w.key, 160)}</button>` +
      `<div class="qz-word wd-tag" hidden></div></div>`).join('')}</div>`;
  const spk = body.querySelector('.ph-speaker');
  const ring = ringer(spk);

  // 낱말을 실제로 읽기 시작할 때 물결이 돈다 (첫 문제는 안내말 다음에 낱말이 나온다)
  if (api.first) { say(api.level.ask); sayAfter(T.en, EN, ring); } else { say(T.en, EN); ring(); }
  api.warm(q.choices.map(w => w.en), EN);               // 짚으면 바로 그 낱말이 들리게
  api.warm([T.ko]);
  const readBoth = () => { say(T.ko); sayAfter(T.en, EN, ring); };      // "사과 … Apple"

  let over = false;
  spk.addEventListener('click', () => { if (over) readBoth(); else { say(T.en, EN); ring(); } });
  body.querySelectorAll('.ph-choice').forEach((el, k) => {
    const btn = el.querySelector('.ph-c'), label = el.querySelector('.qz-word');
    btn.addEventListener('click', () => {
      if (over) { if (k === q.answer) readBoth(); return; }
      const w = q.choices[k];
      label.hidden = false;                             // 짚은 그림에는 이름표가 붙는다
      if (k !== q.answer) {
        label.innerHTML = enSpan(w);
        label.classList.add('is-soft');
        sfx.again();
        shake(btn);
        say(w.en, EN);                                  // "이건 Lion" — 그리고 찾을 낱말을 한 번 더
        sayAfter(T.en, EN, ring);
        return;
      }
      over = true;
      label.innerHTML = koSpan(w, true) + enSpan(w);    // 맞히면 한글·영어 이름표가 붙어 나온다
      label.classList.remove('is-soft');
      label.classList.add('is-both');
      btn.classList.add('is-right');
      for (const o of body.querySelectorAll('.ph-c:not(.is-right)')) o.classList.add('is-dim');
      // 두 이름표는 그림보다 넓다 — 옆 그림의 회색 이름표와 겹치지 않게 그쪽은 걷는다
      for (const o of body.querySelectorAll('.qz-word')) if (o !== label) o.hidden = true;
      spk.classList.add('is-done');
      readBoth();
      api.celebrate(50, 30);
      whenQuiet(api, () => api.solved(), 900);          // 이어 읽기가 끝난 뒤에 다음 판으로
    });
  });
}

/* ── 짝 잇기 ───────────────────────────────────────────── */
function match(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const n = q.pairs.length;
  body.innerHTML = `
    <div class="wd-rows" data-n="${n}">
      <div class="wd-row">${q.pairs.map((w, k) =>
        `<button class="ab-card wd-card wd-p" type="button" data-k="${k}" aria-label="${w.ko}">${artHtml(w.key, 160)}` +
        `${koSpan(w)}<span class="wd-slot" aria-hidden="true">${enSpan(w)}</span></button>`).join('')}</div>
      <div class="wd-row">${q.order.map((k) =>
        `<button class="ab-card wd-card wd-e" type="button" data-k="${k}" aria-label="${q.pairs[k].en}">${SPK_EN}${enSpan(q.pairs[k])}</button>`).join('')}</div>
    </div>`;
  const P = [...body.querySelectorAll('.wd-p')];                        // 그림 카드 — 자리 = pairs 번호
  const E = new Map([...body.querySelectorAll('.wd-e')].map(el => [+el.dataset.k, el]));   // 영어 카드 — pairs 번호로 찾는다
  if (api.first) say(api.level.ask);
  api.warm(q.pairs.map(w => w.ko)); api.warm(q.pairs.map(w => w.en), EN);

  const readBoth = (k) => { say(q.pairs[k].ko); sayAfter(q.pairs[k].en, EN); };
  const done = new Set();
  let selP = null, selE = null, misses = 0;
  const cardOf = (kind, k) => kind === 'p' ? P[k] : E.get(k);
  const unhint = () => { for (const el of body.querySelectorAll('.is-hint')) el.classList.remove('is-hint'); };
  const paint = () => {
    P.forEach((el, k) => el.classList.toggle('is-sel', selP === k));
    for (const [k, el] of E) el.classList.toggle('is-sel', selE === k);
  };

  function pick(kind, k) {
    const el = cardOf(kind, k), w = q.pairs[k];
    tapped(el);
    if (done.has(k)) { if (kind === 'p') readBoth(k); return; }        // 붙은 카드는 다시 읽어 준다
    unhint();
    if (kind === 'p') selP = k; else selE = k;
    paint();
    if (selP == null || selE == null) {                 // 아직 하나만 골랐다 — 그 카드를 읽는다
      if (kind === 'p') say(w.ko); else say(w.en, EN);
      // 두 번 헛짚었으면 짝이 될 카드가 까딱인다
      if (misses >= 2) cardOf(kind === 'p' ? 'e' : 'p', k).classList.add('is-hint');
      return;
    }
    if (selP !== selE) {                                // 짝이 아니다 — 방금 누른 카드를 읽고 둘 다 놓는다
      if (kind === 'p') say(w.ko); else say(w.en, EN);
      sfx.again();
      shake(P[selP]); shake(E.get(selE));
      misses++;
      selP = selE = null;
      paint();
      return;
    }
    // 짝이다 — 영어 카드가 그림 카드의 빈칸으로 날아가 붙는다
    const p = P[k], e = E.get(k);
    done.add(k); misses = 0;
    selP = selE = null;
    e.classList.add('is-used');
    fly(e, p.querySelector('.wd-slot'), () => { p.classList.add('is-done'); });
    paint();
    readBoth(k);                                        // "사과 … Apple"
    if (done.size < n) return;
    api.celebrate(50, 35);
    whenQuiet(api, () => api.solved(), 900);
  }
  P.forEach((el, k) => el.addEventListener('click', () => pick('p', k)));
  for (const [k, el] of E) el.addEventListener('click', () => pick('e', k));
}

Object.assign(BOARD, { side, find, match });
