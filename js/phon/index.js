/* ============================================================
   phon/index.js — 소리 놀이 (음운 인식)
   ------------------------------------------------------------
   문제는 levels.js, 단계·진행·칭찬은 core/quiz.js. 여기는 판 그리기와 탭.

   박수: 그림을 듣고 북을 음절 수만큼 콩콩. 두드릴 때마다 동그라미가 하나씩
         생기고 그 음절 글자가 적힌다(하·중은 그 음절을 읽어 준다 — 음절 은행).
         손을 멈추고 1.4초 지나면 본다. 맞으면 낱말을 이어 읽고, 아니면
         "사·과" 를 천천히 나눠 들려준 뒤 동그라미 자리를 남겨 두고 다시.
         틀렸다는 소리는 없다 (중립음 sfx.again 만).
   첫소리: 위 그림과 같은 소리로 시작하는 그림을 아래에서 고른다. 그림을
         짚으면 그 낱말을 읽는다(무슨 그림인지 헷갈려도 들으면 안다).
         맞으면 두 낱말을 글자로 보여 주고 같은 첫소리를 주황으로.
   ============================================================ */

import { LEVELS, buildPhon, choOf } from './levels.js';
import { createQuiz } from '../core/quiz.js';
import { artHtml } from '../core/art.js';

const DRUM = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <ellipse cx="60" cy="88" rx="44" ry="14" fill="#c4572f"/>
  <path d="M16 46v42c0 8 20 14 44 14s44-6 44-14V46z" fill="#ff7a45"/>
  <path d="M16 56l22 40M38 50l22 46M60 50l22 46M82 50l22 40" stroke="#ffd36b" stroke-width="5" fill="none"/>
  <ellipse cx="60" cy="46" rx="44" ry="14" fill="#fff6e4" stroke="#e8c9a0" stroke-width="4"/>
</svg>`;

/* 칩 아이콘 — 박수: 북 · 첫소리: 말풍선 안 "가" */
const CHIP = {
  clap: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <ellipse cx="20" cy="29" rx="15" ry="5" fill="#c4572f"/><path d="M5 15v14c0 3 7 5 15 5s15-2 15-5V15z" fill="#ff7a45"/>
    <ellipse cx="20" cy="15" rx="15" ry="5" fill="#fff6e4" stroke="#e8c9a0" stroke-width="2"/>
    <path d="M28 3l-6 9" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/></svg>`,
  first: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <path d="M6 6h28a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H17l-8 7v-7H6a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="#7fd18a"/>
    <text x="20" y="24" text-anchor="middle" font-size="16" font-family="Jua,system-ui,sans-serif" fill="#fff">가</text></svg>`
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pic = (key, word, cls = '') =>
  `<button class="qz-pic ${cls}" type="button" aria-label="${esc(word)}">${artHtml(key, 160)}</button>`;
/** 첫소리를 주황으로 — 첫 음절 통째(하·중) */
const marked = (word) => `<b>${word[0]}</b>${word.slice(1)}`;

export function initPhon({ toast, goHome }) {
  return createQuiz({
    id: 'phon', levels: LEVELS, build: buildPhon, toast, goHome,
    chip: (L) => CHIP[L.mode],
    render(q, api) { (q.mode === 'clap' ? clap : first)(q, api); }
  });
}

/* ── 박수 ─────────────────────────────────────────────── */
function clap(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const n = q.syl.length;
  body.innerHTML = `
    <div class="ph-left">${pic(q.key, q.word, 'ph-word-pic')}<div class="qz-word" hidden></div></div>
    <div class="ph-right">
      <div class="ph-beats"></div>
      <button class="ph-drum" type="button" aria-label="북">${DRUM}</button>
    </div>`;
  const beats = body.querySelector('.ph-beats');
  const drum = body.querySelector('.ph-drum');
  const word = body.querySelector('.qz-word');
  let ghost = q.ghost, taps = 0, judgeT = 0, busy = false;

  // 바뀐 칸만 고친다 — 통째로 다시 만들면 이미 있던 동그라미까지 다시 튀어나온다
  function paint() {
    const slots = Math.max(taps, ghost ? n : 0);
    while (beats.children.length > slots) beats.lastChild.remove();
    while (beats.children.length < slots) beats.append(document.createElement('i'));
    [...beats.children].forEach((b, k) => {
      const cls = 'ph-beat' + (k < taps ? (k < n ? ' is-on' : ' is-extra') : '');
      if (b.className !== cls) b.className = cls;
      const t = k < taps && k < n ? q.syl[k] : '';
      if (b.textContent !== t) b.textContent = t;
    });
  }
  paint();

  if (api.first) { say(api.level.ask); sayAfter(q.word); } else say(q.word);
  body.querySelector('.ph-word-pic').addEventListener('click', () => { if (!busy) say(q.word); });

  drum.addEventListener('click', () => {
    if (busy) return;
    drum.classList.remove('is-hit'); void drum.offsetWidth; drum.classList.add('is-hit');
    sfx.drum();
    if (taps >= n + 3) return;                         // 마구 두드려도 동그라미가 줄을 넘지 않게
    taps++;
    if (q.speak && taps <= n) say(q.syl[taps - 1]);
    paint();
    clearTimeout(judgeT);
    judgeT = api.later(judge, 1400);
  });

  function judge() {
    if (taps === n) {
      busy = true;
      beats.classList.add('is-right');
      word.innerHTML = esc(q.word); word.hidden = false;
      say(q.word);                                     // 나눠 두드린 소리를 다시 한 낱말로
      api.celebrate(70, 40);
      api.solved();
      return;
    }
    // 아직이야 — 천천히 나눠서 들려주고 자리를 남겨 둔다
    busy = true;
    sfx.again();
    ghost = true; taps = 0; paint();
    q.syl.forEach((s, k) => api.later(() => { taps = k + 1; paint(); say(s); }, 700 + k * 750));
    api.later(() => say(q.word), 700 + n * 750 + 200);
    api.later(() => { taps = 0; paint(); busy = false; }, 700 + n * 750 + 1500);
  }
}

/* ── 첫소리 ───────────────────────────────────────────── */
function first(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const T = q.target;
  body.innerHTML = `
    <div class="ph-top">
      ${pic(T.key, T.word, 'ph-target')}
      <div class="ph-badge" hidden></div>
      <div class="qz-word ph-tword" hidden></div>
    </div>
    <div class="ph-choices">${q.choices.map((w, k) =>
      `<div class="ph-choice">${pic(w.key, w.word, 'ph-c')}<div class="qz-word" hidden></div></div>`).join('')}</div>`;

  if (api.first) { say(api.level.ask); sayAfter(T.word); } else say(T.word);
  body.querySelector('.ph-target').addEventListener('click', () => say(T.word));

  let over = false;
  body.querySelectorAll('.ph-choice').forEach((el, k) => {
    const btn = el.querySelector('.ph-c');
    btn.addEventListener('click', () => {
      if (over) return;
      const w = q.choices[k];
      say(w.word);                                     // 무슨 그림인지 들려준다
      if (k !== q.answer) {
        sfx.again();
        btn.classList.remove('is-no'); void btn.offsetWidth; btn.classList.add('is-no');
        return;
      }
      over = true;
      btn.classList.add('is-right');
      // 글자로 이어 준다 — 같은 첫소리를 주황으로
      const tw = body.querySelector('.ph-tword'), cw = el.querySelector('.qz-word');
      if (q.by === 'syl') { tw.innerHTML = marked(T.word); cw.innerHTML = marked(w.word); }
      else { tw.innerHTML = esc(T.word); cw.innerHTML = esc(w.word); }
      tw.hidden = cw.hidden = false;
      const badge = body.querySelector('.ph-badge');
      badge.textContent = q.by === 'syl' ? T.word[0] : choOf(T.word);
      badge.hidden = false;
      for (const o of body.querySelectorAll('.ph-c:not(.is-right)')) o.classList.add('is-dim');
      api.celebrate(50, 30);
      api.solved();
    });
  });
}
