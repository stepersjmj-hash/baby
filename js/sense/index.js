/* ============================================================
   sense/index.js — 수 감각 (많다 적다 · 한눈에 · 크기 순서)
   ------------------------------------------------------------
   문제는 levels.js, 단계·진행·칭찬은 core/quiz.js. 여기는 판 그리기와 탭.
   전부 click 이라 세는 말("셋!")이 탭 순간 바로 나온다.
   틀리면 흔들리고 중립음(sfx.again)뿐 — 틀렸다는 소리는 없다.
   ============================================================ */

import { LEVELS, ASK, buildSense } from './levels.js';
import { createQuiz } from '../core/quiz.js';
import { artHtml } from '../core/art.js';
import { COUNT_SAY } from '../count/levels.js';

const C = '#4d84c4';                                    // 생각 놀이 선 색
const CHIP = {
  more: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true" fill="${C}">
    <circle cx="9" cy="20" r="4"/><circle cx="9" cy="30" r="4"/>
    <circle cx="25" cy="10" r="4"/><circle cx="34" cy="10" r="4"/><circle cx="25" cy="20" r="4"/>
    <circle cx="34" cy="20" r="4"/><circle cx="25" cy="30" r="4"/><circle cx="34" cy="30" r="4"/>
    <path d="M17 4v32" stroke="${C}" stroke-width="2" stroke-dasharray="3 3"/></svg>`,
  sub: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <rect x="4" y="4" width="32" height="32" rx="8" fill="#fff" stroke="${C}" stroke-width="3"/>
    <g fill="${C}"><circle cx="13" cy="13" r="3.6"/><circle cx="20" cy="20" r="3.6"/><circle cx="27" cy="27" r="3.6"/></g></svg>`,
  order: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true" fill="${C}">
    <rect x="3" y="26" width="9" height="10" rx="2"/><rect x="15" y="17" width="10" height="19" rx="2"/>
    <rect x="28" y="6" width="10" height="30" rx="2"/></svg>`
};

export function initSense({ toast, goHome }) {
  return createQuiz({
    id: 'sense', levels: LEVELS, build: buildSense, toast, goHome, en: true,
    chip: (L) => CHIP[L.mode],
    render(q, api) { ({ more, sub, order })[q.mode](q, api); }
  });
}

const wiggle = (el) => { el.classList.remove('is-no'); void el.offsetWidth; el.classList.add('is-no'); };

/* ── 많다 적다 ────────────────────────────────────────── */
function more(q, api) {
  const { body, say, sfx } = api;
  body.dataset.ask = q.ask;
  body.innerHTML = `<div class="sn-plates">${q.sides.map((s, k) => `
    <button class="sn-plate" type="button" aria-label="${k ? '오른쪽' : '왼쪽'}">
      <span class="sn-in">${s.at.map(p => `<span class="sn-it" style="left:${(p.x * 100).toFixed(1)}%;top:${(p.y * 100).toFixed(1)}%;--s:${s.size}">${artHtml(s.key, 80)}</span>`).join('')}</span>
      <span class="sn-n" hidden>${s.n}</span>
    </button>`).join('')}</div>`;
  api.setAsk(ASK[q.ask]);
  say(ASK[q.ask]);
  let over = false;
  body.querySelectorAll('.sn-plate').forEach((el, k) => el.addEventListener('click', () => {
    if (over) return;
    if (k !== q.answer) { sfx.again(); wiggle(el); return; }
    over = true;
    el.classList.add('is-right');
    // 맞히면 두 접시의 개수를 보여 준다 — 많다·적다가 수로 이어진다
    for (const n of body.querySelectorAll('.sn-n')) n.hidden = false;
    say(COUNT_SAY[q.sides[k].n - 1]);
    api.celebrate(k ? 75 : 25, 40);
    api.solved();
  }));
}

/* ── 한눈에 (직산) ────────────────────────────────────── */
function sub(q, api) {
  const { body, say, sfx } = api;
  body.innerHTML = `
    <button class="sn-dice is-hidden" type="button" aria-label="다시 보기">
      ${q.at.map(p => `<i style="left:${(p.x * 100).toFixed(1)}%;top:${(p.y * 100).toFixed(1)}%"></i>`).join('')}
      <span class="sn-cover">?</span>
    </button>
    <div class="sn-cards">${q.choices.map(n => `<button class="sn-card" type="button">${n}</button>`).join('')}</div>`;
  const dice = body.querySelector('.sn-dice');
  let over = false, hideT = 0;
  // 잠깐 보였다 사라진다 — 세지 말고 한눈에. 주사위를 짚으면 또 보여 준다
  const flash = () => {
    dice.classList.remove('is-hidden');
    clearTimeout(hideT);
    hideT = api.later(() => { if (!over) dice.classList.add('is-hidden'); }, q.ms);
  };
  say(ASK.sub);
  api.later(flash, 450);
  dice.addEventListener('click', () => { if (!over) { sfx.tap(); flash(); } });
  body.querySelectorAll('.sn-card').forEach((el, k) => el.addEventListener('click', () => {
    if (over) return;
    if (k !== q.answer) { sfx.again(); wiggle(el); return; }
    over = true;
    clearTimeout(hideT);
    dice.classList.remove('is-hidden');
    el.classList.add('is-right');
    say(COUNT_SAY[q.n - 1]);
    api.celebrate(50, 35);
    api.solved();
  }));
}

/* ── 크기 순서 ────────────────────────────────────────── */
function order(q, api) {
  const { body, say, sfx } = api;
  const n = q.sizes.length;
  const it = (k) => `<button class="sn-ord" type="button" data-k="${k}" style="--s:${q.sizes[k]}">${artHtml(q.key, 160)}</button>`;
  body.innerHTML = `
    <div class="sn-pile">${q.order.map(it).join('')}</div>
    <div class="sn-row">${q.sizes.map((s) =>
      `<span class="sn-slot" style="--s:${q.even ? 0.72 : s}"></span>`).join('')}</div>`;
  if (api.first) say(ASK.order);
  const slots = body.querySelectorAll('.sn-slot');
  let next = 0;
  body.querySelectorAll('.sn-ord').forEach((el) => el.addEventListener('click', () => {
    if (el.classList.contains('is-placed') || next >= n) return;
    const k = +el.dataset.k;
    if (k !== next) { sfx.again(); wiggle(el); return; }
    sfx.dot(next, n);
    el.classList.add('is-placed');
    slots[next].append(el);                           // 줄의 다음 칸으로 옮겨 간다
    next++;
    if (next === n) { api.celebrate(50, 70); api.solved(); }
  }));
}
