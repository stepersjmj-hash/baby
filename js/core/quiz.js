/* ============================================================
   quiz.js — 탭으로 푸는 문제 화면 공용 러너
   ------------------------------------------------------------
   소리 놀이(phon) · 수 감각(sense) · ABC 카드(abc) · 낱말 카드(words) 가 쓴다. 단계 칩 줄 · 진행 점 ·
   아래 트레이(홈 · 다시 · ◀ ▶ · 단계 이름) · 별 기록 · 칭찬을 맡고,
   문제 한 판을 그리는 일은 화면 모듈의 render() 에 넘긴다.

   ★ 판은 캔버스가 아니라 DOM 이다 — 조작이 전부 탭(click)이라
     판정할 좌표 변환이 없고, 그림은 <img>(artHtml)로 넣는다.
     click 안에서만 소리 권한이 확실한 iOS 규칙(CLAUDE.md "소리")을
     그대로 탄다.

   단계 하나 = 문제 몇 개(build 가 낸다). 다 맞히면 별 · 색종이 ·
   다음 단계. 단계를 열 때마다 새 씨앗으로 다시 낸다 — 손으로 문제를
   늘리지 않고 가짓수를 늘리는 길(세어보기 하와 같은 생각).

   마크업(index.html):
     #<id>-strip · #<id>-paper > #<id>-steps · #<id>-body · #<id>-fx
     #btn-<id>-home · -again · -prev · -next · #<id>-name
   ============================================================ */

import { sfx, say, sayAfter, warm, busySaying } from './audio.js';
import { readDone } from './opts.js';
import { enName } from './english.js';
import { STAR } from './icons.js';
import { party, partyStop } from './party.js';

/**
 * @param o.id      화면 id (마크업 접두사, 별 열쇠 `<id>Done`)
 * @param o.levels  [{ id, name, hard?, ask?, lbl? }] — lbl 이 있으면 짝 칩(위 chip · 아래 lbl), hard 가 없으면 난이도 띠 없음
 * @param o.build   (level, seed) → 문제 배열
 * @param o.render  (문제, api) → 판을 api.body 에 그린다. 맞히면 api.solved()
 * @param o.chip    (level) → 칩 아이콘 HTML
 * @param o.en      단계를 열 때 칩 이름을 영어로 읽는다 (생각 놀이)
 */
export function createQuiz({ id, levels, build, render, chip, en = false, toast, goHome }) {
  const $ = (s) => document.getElementById(s);
  const DONE_KEY = id + 'Done';
  const body = $(id + '-body'), steps = $(id + '-steps'), fx = $(id + '-fx'), askEl = $(id + '-ask');
  fx.width = 100; fx.height = 100;                     // 색종이 자리 계산용 (종이 전체를 덮는다)

  let done = new Set();
  let li = 0, level = levels[0];
  let quiz = [], ri = 0;
  let timers = [];
  let asked = '';                                     // 지금 판의 안내말 — 단계 이름을 누르면 다시 읽는다
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
  const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };

  const api = {
    body,
    get level() { return level; },
    get first() { return ri === 0; },
    later,
    say, sayAfter, sfx,
    /** 곧 읽을 말의 클립을 미리 받아 둔다 (소리는 안 난다) — 누를 때 바로 들리게 */
    warm,
    /** 지금 말하는 중인가 — 타이머로 다음 소리를 걸기 전에 본다 (기다림에는 끝을 둘 것) */
    busy: busySaying,
    solved,
    /** 판 위에 적는 질문 (소리로도 읽지만 부모가 같이 볼 때 쓴다) — 기본은 단계의 ask */
    setAsk: (t) => { asked = t || ''; askEl.textContent = asked; },
    /** 판 위 (x, y — 0~100 %) 에서 색종이 */
    celebrate: (x = 50, y = 45) => party(fx, x, y)
  };

  function paintSteps() {
    steps.innerHTML = quiz.map((_, k) =>
      `<i class="${k < ri ? 'is-done' : k === ri ? 'is-on' : ''}"></i>`).join('');
  }

  function openRound(k) {
    stopTimers();
    ri = k;
    paintSteps();
    body.innerHTML = '';
    body.dataset.mode = quiz[ri].mode;
    asked = level.ask || '';
    askEl.textContent = asked;
    render(quiz[ri], api);
  }

  let busy = false;                                   // 맞힌 뒤 다음 판까지 — 두 번 맞히지 않게
  function solved() {
    if (busy) return;
    busy = true;
    sfx.pair(ri, quiz.length);
    if (ri === quiz.length - 1) { finish(); return; }
    later(() => { busy = false; openRound(ri + 1); }, 1500);
  }

  function finish() {
    if (!done.has(level.id)) {
      done.add(level.id);
      localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
      buildStrip();
    }
    ri = quiz.length; paintSteps();
    sfx.cheer();
    api.celebrate();
    toast('다 했어요! 🎉');
    // 다 하면 고른 단계의 바로 다음 — 마지막이면 그 자리에서 새 문제
    later(() => { busy = false; openLevel(li < levels.length - 1 ? li + 1 : li); }, 2300);
  }

  function openLevel(i) {
    stopTimers();
    partyStop();
    busy = false;
    li = Math.max(0, Math.min(levels.length - 1, i));
    level = levels[li];
    localStorage.setItem(DONE_KEY + ':at', level.id);
    $(id + '-name').textContent = level.name;
    $('btn-' + id + '-prev').disabled = li === 0;
    $('btn-' + id + '-next').disabled = li === levels.length - 1;
    for (const el of document.querySelectorAll(`#${id}-strip .lvl`)) {
      const on = el.dataset.lvl === level.id;
      el.classList.toggle('is-on', on);
      // 칩이 한 줄에 다 안 들어가는 화면(세로 아이패드의 12칩)에서 지금 칩이 줄 밖에 있지 않게
      if (on) try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* 옛 브라우저 */ }
    }
    quiz = build(level, (Math.random() * 2 ** 31) | 0);
    openRound(0);
    if (en) sayAfter(enName(level.name), 'en-US');    // 칩 이름을 영어로 (안내말이 끝난 뒤)
  }

  function buildStrip() {
    const strip = $(id + '-strip');
    strip.innerHTML = '';
    levels.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      // lbl 이 따로 있으면 짝 칩이다 (ABC 카드: 위 A · 아래 a — 영어 쓰기와 같은 .lvl.pair)
      b.className = 'lvl' + (L.lbl ? ' pair' : '') + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      if (L.hard) b.dataset.hard = L.hard;             // 난이도 색 띠 — 없는 단계 목록도 있다
      b.innerHTML = `<span class="ico${L.lbl ? '' : ' art'}">${chip(L)}</span>` +
                    `<span class="lbl">${L.lbl ?? L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-' + id + '-home').addEventListener('click', () => { stopTimers(); goHome(); });
  $('btn-' + id + '-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-' + id + '-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-' + id + '-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });
  $(id + '-name').addEventListener('click', () => { if (asked) say(asked); });

  return {
    enter() {
      done = readDone(DONE_KEY);
      const last = localStorage.getItem(DONE_KEY + ':at');
      let i = Math.max(0, levels.findIndex(L => L.id === last));
      if (done.has(levels[i].id)) {
        const next = levels.findIndex(L => !done.has(L.id));
        if (next >= 0) i = next;
      }
      level = levels[i];
      buildStrip();
      openLevel(i);
    },
    /** 자가 점검용 — 지금 판 */
    get live() { return { level, quiz, ri }; }
  };
}
