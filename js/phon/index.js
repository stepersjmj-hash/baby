/* ============================================================
   phon/index.js — 소리 놀이 (음운 인식)
   ------------------------------------------------------------
   문제는 levels.js, 단계·진행·칭찬은 core/quiz.js. 여기는 판 그리기와 탭.

   듣고 찾기: 스피커가 낱말을 읽는다(그림은 없다). 아래 그림 중에서 고른다.
         다른 그림을 짚으면 그 그림의 낱말을 읽고 이름표를 붙인 뒤, 찾을 낱말을
         한 번 더 들려준다. 스피커를 누르면 다시 듣는다.
   박수: 그림을 듣고 북을 음절 수만큼 콩콩. 두드릴 때마다 동그라미가 하나씩
         생기고 그 음절 글자가 적힌다(하·중은 그 음절을 읽어 준다 — 음절 은행).
         손을 멈추고 1.4초 지나면 본다. 맞으면 낱말을 이어 읽고, 아니면
         "사·과" 를 천천히 나눠 들려준 뒤 동그라미 자리를 남겨 두고 다시.
         틀렸다는 소리는 없다 (중립음 sfx.again 만).
   소리 조각: 판을 열면 낱말이 빈칸에 통째로 붙어 있다가(낱말을 읽는 동안)
         조각조각 떨어져 아래로 흩어진다 — "말은 소리 조각으로 나뉜다" 를
         눈으로 보여 주는 자리다. 하·중은 떨어지는 조각마다 제 소리를
         들려준다("사 · 과"), 상은 소리 없이 빨리 흩어진다. 조각을 누르면 그 음절을 읽고, 지금 들어갈
         차례면 빈칸으로 날아가 앉는다. 다 채우면 조각이 붙어 한 낱말이 되고
         낱말을 읽는다. 두 번 헛짚으면 들어갈 조각이 까딱인다. 채운 칸을
         누르면 그 음절을(다 붙은 뒤엔 낱말을) 다시 들려준다.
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

/* 스피커 — 듣고 찾기. 물결 둘은 읽는 동안 번갈아 켜진다 (.is-on). ABC 카드(words/index.js)도 쓴다 */
export const SPEAKER = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M20 47h17l25-21a4 4 0 0 1 7 3v62a4 4 0 0 1-7 3L37 73H20a6 6 0 0 1-6-6V53a6 6 0 0 1 6-6z" fill="#ff8a3d"/>
  <path class="w1" d="M82 46c7 8 7 20 0 28" fill="none" stroke="#ffb27a" stroke-width="8" stroke-linecap="round"/>
  <path class="w2" d="M95 34c13 15 13 37 0 52" fill="none" stroke="#ffcfa8" stroke-width="8" stroke-linecap="round"/>
</svg>`;

/* 칩 아이콘 — 듣고 찾기: 스피커 · 박수: 북 · 소리 조각: 글자 조각 둘 · 첫소리: 말풍선 안 "가" */
const CHIP = {
  hear: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <path d="M6 15h6l9-8a1.6 1.6 0 0 1 3 1v24a1.6 1.6 0 0 1-3 1l-9-8H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" fill="#ff8a3d"/>
    <path d="M28 15c3 3 3 7 0 10M32 10c6 6 6 14 0 20" fill="none" stroke="#ffb27a" stroke-width="3" stroke-linecap="round"/></svg>`,
  split: `<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
    <rect x="2" y="9" width="17" height="22" rx="5" fill="#ff8a3d" transform="rotate(-7 10 20)"/>
    <rect x="21" y="9" width="17" height="22" rx="5" fill="#4a90ff" transform="rotate(6 30 20)"/>
    <text x="10.5" y="25.5" text-anchor="middle" font-size="13" font-family="Jua,system-ui,sans-serif" fill="#fff" transform="rotate(-7 10 20)">사</text>
    <text x="29.5" y="25.5" text-anchor="middle" font-size="13" font-family="Jua,system-ui,sans-serif" fill="#fff" transform="rotate(6 30 20)">과</text></svg>`,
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
    render(q, api) { BOARD[q.mode](q, api); }
  });
}

/** 한 번 흔든다 (같은 것을 잇달아 눌러도 다시 흔들리게 애니메이션을 새로 건다) */
const shake = (el) => { el.classList.remove('is-no'); void el.offsetWidth; el.classList.add('is-no'); };

/* ── 듣고 찾기 ─────────────────────────────────────────── */
function hear(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const T = q.target;
  body.innerHTML = `
    <div class="ph-top">
      <button class="ph-speaker" type="button" aria-label="다시 듣기">${SPEAKER}</button>
    </div>
    <div class="ph-choices" data-n="${q.choices.length}">${q.choices.map((w) =>
      `<div class="ph-choice">${pic(w.key, w.word, 'ph-c')}<div class="qz-word" hidden></div></div>`).join('')}</div>`;
  const spk = body.querySelector('.ph-speaker');
  const ring = () => { spk.classList.remove('is-on'); void spk.offsetWidth; spk.classList.add('is-on'); };
  // 물결이 끝나면 떼어 둔다 — 가만히 있으면 "여기를 누르면 다시 들려" 하고 가끔 까딱인다 (css ph-nudge)
  spk.addEventListener('animationend', (e) => { if (e.target === spk && e.animationName === 'ph-ring') spk.classList.remove('is-on'); });

  // 낱말을 실제로 읽기 시작할 때 물결이 돈다 (첫 문제는 안내말 다음에 낱말이 나온다)
  if (api.first) { say(api.level.ask); sayAfter(T.word, undefined, ring); } else say(T.word);
  api.warm(q.choices.map(w => w.word));                 // 짚으면 바로 그 낱말이 들리게
  ring();
  spk.addEventListener('click', () => { say(T.word); ring(); });

  let over = false;
  body.querySelectorAll('.ph-choice').forEach((el, k) => {
    const btn = el.querySelector('.ph-c'), label = el.querySelector('.qz-word');
    btn.addEventListener('click', () => {
      if (over) return;
      const w = q.choices[k];
      label.textContent = w.word; label.hidden = false;   // 짚은 그림에는 이름표가 붙는다
      if (k !== q.answer) {
        sfx.again();
        shake(btn);
        label.classList.add('is-soft');
        say(w.word);                                   // "이건 사자" — 그리고 찾을 낱말을 한 번 더
        sayAfter(T.word, undefined, ring);
        return;
      }
      over = true;
      btn.classList.add('is-right');
      for (const o of body.querySelectorAll('.ph-c:not(.is-right)')) o.classList.add('is-dim');
      label.classList.remove('is-soft');
      spk.classList.add('is-done');
      say(T.word); ring();
      api.celebrate(50, 30);
      api.solved();
    });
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
  api.warm([q.word, ...q.syl]);                         // 두드리자마자 그 음절이 들리게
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
      body.querySelector('.ph-word-pic').classList.add('is-joy');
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

/* ── 소리 조각 ─────────────────────────────────────────── */
const TILE_COLORS = 5;                                   // css 의 .ph-tile[data-c]

/** 조각이 빈칸으로 날아간다 — 떠 보낸 복사본은 0.4초 뒤 무조건 걷는다
    (탭이 숨으면 애니메이션 시계가 멈춰 onfinish 가 안 온다). 낱말 카드 짝 잇기(words/index.js)도 쓴다 */
export function fly(from, to, done) {
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const g = from.cloneNode(true);
  // ★ 떠나는 조각은 이미 is-used(숨김)다 — 복사본이 그걸 물려받으면 날아가는 게 안 보인다
  g.classList.remove('is-used', 'is-wait', 'is-hint', 'is-no', 'is-tap');
  g.classList.add('ph-fly');
  Object.assign(g.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
  document.body.append(g);
  let fin = false;
  const end = () => { if (fin) return; fin = true; g.remove(); done(); };
  try {
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    g.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${b.width / a.width})` }],
      { duration: 240, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' }).onfinish = end;
  } catch { /* 애니메이션이 안 되면 바로 */ }
  setTimeout(end, 400);
}

function split(q, api) {
  const { body, say, sayAfter, sfx } = api;
  const n = q.syl.length;
  body.innerHTML = `
    <div class="ph-left">${pic(q.key, q.word, 'ph-word-pic')}</div>
    <div class="ph-right">
      <div class="ph-slots is-whole">${q.syl.map((ch) => `<i class="ph-slot">${esc(ch)}</i>`).join('')}</div>
      <div class="ph-tiles">${q.tiles.map((ch, k) =>
        `<button class="ph-tile is-wait" type="button" data-c="${k % TILE_COLORS}">${esc(ch)}</button>`).join('')}</div>
    </div>`;
  const slotBox = body.querySelector('.ph-slots');
  const slots = [...body.querySelectorAll('.ph-slot')];
  const tiles = [...body.querySelectorAll('.ph-tile')];
  let at = 0, miss = 0, over = false, ready = false;

  if (api.first) { say(api.level.ask); sayAfter(q.word); } else say(q.word);
  api.warm([q.word, ...q.tiles]);                       // 흩어질 때·누를 때 조각 소리가 늦지 않게
  body.querySelector('.ph-word-pic').addEventListener('click', () => { if (!over) say(q.word); });

  /* 처음엔 낱말이 통째로 — 음절마다 제 조각(색)을 정해 두고, 잠깐 뒤 그 조각 자리로 흩어진다 */
  const home = [];                                       // 음절 i 가 돌아갈 조각 번호
  q.syl.forEach((ch, i) => {
    const k = q.tiles.findIndex((t, j) => t === ch && !home.includes(j));
    home.push(k);
    slots[i].dataset.c = tiles[k].dataset.c;
  });
  const emptySlot = (slot, ch) => {
    slot.className = 'ph-slot' + (q.ghost ? ' is-ghost' : '');
    slot.textContent = q.ghost ? ch : '';
    delete slot.dataset.c;
  };
  /* 때맞추기 — 낱말(첫 문제는 안내말 + 낱말)을 다 읽은 뒤에 벌어진다. 조각마다 소리를 들려주는
     단계(하·중)는 say 가 앞 소리를 끊으므로 넉넉히 기다리고(안내말 1.7초 + 숨 0.25초 + 낱말 1초 + 클립 받는 틈), 조각 사이도
     한 음절을 다 읽을 만큼 둔다. 상은 소리가 없어 빨리 흩어지지만, 첫 문제는 조각이 눌리기 전에
     낱말까지 다 들리도록 조금 기다린다(조각을 누르면 그 소리가 낱말 읽기를 끊는다). */
  const T0 = q.speak ? (api.first ? 3300 : 1000) : (api.first ? 2200 : 900);
  const GAP = q.speak ? 700 : 110;                       // 음절 클립은 길어야 0.73초 (재 보았다 — 평균 0.46초)
  let held = 0;
  const open = () => {
    // 아직 낱말을 읽는 중이면(처음 받는 클립 · 느린 망) 조금 더 기다린다 — 길어야 4초
    if (held < 4000 && api.busy()) { held += 150; api.later(open, 150); return; }
    slotBox.classList.remove('is-whole');                // 붙어 있던 낱말이 조각으로 벌어지고
    api.later(() => {
      q.syl.forEach((ch, i) => api.later(() => {         // 하나씩 아래 제 자리로
        const tile = tiles[home[i]];
        if (q.speak) say(ch); else sfx.tap();
        fly(slots[i], tile, () => tile.classList.remove('is-wait'));
        emptySlot(slots[i], ch);
      }, i * GAP));
      api.later(() => {
        for (const t of tiles) t.classList.remove('is-wait');   // 낱말에 없는 조각(상)도 이때 나온다
        ready = true;
      }, (q.syl.length - 1) * GAP + 350);
    }, 450);
  };
  api.later(open, T0);

  /** 들어갈 차례인 조각 (같은 음절이 둘이어도 아직 안 쓴 것) */
  const nextTile = () => tiles.find((t, k) => q.tiles[k] === q.syl[at] && !t.classList.contains('is-used'));

  // 채운 칸을 누르면 그 소리를 다시 — 다 붙은 뒤엔 낱말을
  slots.forEach((slot, i) => slot.addEventListener('click', () => {
    if (over) say(q.word);
    else if (ready && i < at) say(q.syl[i]);
  }));

  tiles.forEach((tile, k) => {
    tile.addEventListener('click', () => {
      if (!ready || over || tile.classList.contains('is-used')) return;
      const ch = q.tiles[k];
      say(ch);                                         // 조각마다 제 소리
      for (const t of tiles) t.classList.remove('is-hint');
      if (ch !== q.syl[at]) {
        sfx.again();
        shake(tile);
        if (++miss >= 2) nextTile()?.classList.add('is-hint');   // 두 번 헛짚으면 들어갈 조각이 까딱인다
        return;
      }
      miss = 0;
      const slot = slots[at];
      tile.classList.add('is-used');
      sfx.dot(at, n);
      at++;
      fly(tile, slot, () => {
        slot.textContent = ch;
        slot.dataset.c = tile.dataset.c;
        slot.className = 'ph-slot is-on';
      });
      if (at < n) return;
      over = true;
      // 조각이 붙어 한 낱말로 — 마지막 음절을 다 읽은 뒤에
      api.later(() => {
        slotBox.classList.add('is-right');
        for (const t of tiles) if (!t.classList.contains('is-used')) t.classList.add('is-dim');
        body.querySelector('.ph-word-pic').classList.add('is-joy');
        say(q.word);
        api.celebrate(70, 40);
        api.solved();
      }, 750);
    });
  });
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
  api.warm([T.word, ...q.choices.map(w => w.word)]);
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
        shake(btn);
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

const BOARD = { hear, clap, split, first };
