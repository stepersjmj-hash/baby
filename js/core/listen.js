/* ============================================================
   core/listen.js — 듣는 판의 공용 조각
   ------------------------------------------------------------
   탭 문제 러너(core/quiz.js) 위에서 "소리를 듣고 고르는" 판들이 같이 쓴다:
   소리 놀이의 듣고 찾기 · ABC 카드의 그림 찾기 · 낱말 카드의 듣고 찾기.
   예전엔 세 화면이 같은 판을 따로 들고 있었다 (한 곳을 고치면 둘이 남았다).

   SPEAKER    큰 스피커 그림 (.ph-speaker 안에 넣는다)
   ringer     스피커 물결 배선 — 돌려주는 함수를 낱말을 읽기 시작할 때 부른다
   shake      한 번 흔든다 (틀렸다는 소리는 없다 — 흔들기 + 중립음)
   whenQuiet  말이 끝난 뒤에 무엇을 한다 (이어 읽기가 끝나야 다음 판으로)
   hearFind   듣고 찾기 판 — 스피커가 말을 읽고 그림에서 고른다

   모양은 css 의 .ph-top · .ph-speaker · .ph-choices · .ph-choice · .qz-pic · .qz-word.
   ============================================================ */

import { artHtml } from './art.js';

/* 물결 둘은 읽는 동안 번갈아 켜진다 (.is-on) */
export const SPEAKER = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <path d="M20 47h17l25-21a4 4 0 0 1 7 3v62a4 4 0 0 1-7 3L37 73H20a6 6 0 0 1-6-6V53a6 6 0 0 1 6-6z" fill="#ff8a3d"/>
  <path class="w1" d="M82 46c7 8 7 20 0 28" fill="none" stroke="#ffb27a" stroke-width="8" stroke-linecap="round"/>
  <path class="w2" d="M95 34c13 15 13 37 0 52" fill="none" stroke="#ffcfa8" stroke-width="8" stroke-linecap="round"/>
</svg>`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** 스피커 물결 — 낱말을 읽기 시작할 때 부른다. 물결이 끝나면 떼어 둔다
    (가만히 있으면 "여기를 누르면 다시 들려" 하고 가끔 까딱인다 — css ph-nudge) */
export function ringer(spk) {
  spk.addEventListener('animationend', (e) => { if (e.target === spk && e.animationName === 'ph-ring') spk.classList.remove('is-on'); });
  return () => { spk.classList.remove('is-on'); void spk.offsetWidth; spk.classList.add('is-on'); };
}

/** 한 번 흔든다 (같은 것을 잇달아 눌러도 다시 흔들리게 애니메이션을 새로 건다) */
export const shake = (el) => { el.classList.remove('is-no'); void el.offsetWidth; el.classList.add('is-no'); };

/** 말이 끝난 뒤에 — 적어도 min 은 기다리고, 아직 말하는 중이면 조금씩 더 (길어야 cap).
    끝을 두는 까닭: 멈춘 컨텍스트는 시계가 안 가고 iOS TTS 는 speaking 이 눌어붙을 수 있다 */
export function whenQuiet(api, fn, min = 500, cap = 4000) {
  let held = 0;
  const go = () => {
    if (held < cap && api.busy()) { held += 150; api.later(go, 150); return; }
    fn();
  };
  api.later(go, min);
}

/** 듣고 찾기 판 — 스피커가 찾을 말을 읽고, 그림에서 고른다.
    다른 그림을 짚으면 그 말을 읽고 회색 이름표를 붙인 뒤 찾을 말을 한 번 더.
    맞히면 이름표가 또렷해지고 나머지 그림은 흐려진다. 스피커를 누르면 다시 듣는다.

    @param o.choices  [{ key(그림), name(읽을 말 — aria-label 도 이것) }]
    @param o.answer   정답 자리
    @param o.lang     읽는 언어 (없으면 한글)
    @param o.spoke    안내말을 방금 읽기 시작했나 — 그러면 찾을 말은 그 뒤에 (sayAfter)
    @param o.spkCls   스피커에 더할 클래스 · o.tagCls 이름표에 더할 클래스
    @param o.wrongTag (k) => 다른 그림의 이름표 html · o.rightTag (k) => 맞힌 그림의 이름표 html
    @param o.both     (ring) => 맞힌 뒤 이어 읽기("사과 … Apple"). 주면 맞힌 이름표만 남기고(.is-both),
                      읽기가 끝난 뒤에 다음 판으로 간다. 그 뒤엔 스피커·정답 그림을 눌러도 이어 읽는다.
                      안 주면 찾을 말을 한 번 읽고 바로 넘어간다 */
export function hearFind(api, o) {
  const { body, say, sayAfter, sfx } = api;
  const { choices, answer, lang } = o;
  const target = choices[answer].name;
  body.innerHTML = `
    <div class="ph-top">
      <button class="ph-speaker ${o.spkCls ?? ''}" type="button" aria-label="다시 듣기">${SPEAKER}</button>
    </div>
    <div class="ph-choices" data-n="${choices.length}">${choices.map((c) =>
      `<div class="ph-choice"><button class="qz-pic ph-c" type="button" aria-label="${esc(c.name)}">${artHtml(c.key, 160)}</button>` +
      `<div class="qz-word ${o.tagCls ?? ''}" hidden></div></div>`).join('')}</div>`;
  const spk = body.querySelector('.ph-speaker');
  const ring = ringer(spk);

  // 물결은 찾을 말을 실제로 읽기 시작할 때 돈다 (안내말을 읽었으면 그 뒤에)
  const hear = () => { say(target, lang); ring(); };
  const again = o.both ? () => o.both(ring) : hear;     // 맞힌 뒤에 읽는 말
  if (o.spoke) sayAfter(target, lang, ring); else hear();
  api.warm(choices.map(c => c.name), lang);             // 짚으면 바로 그 말이 들리게

  let over = false;
  spk.addEventListener('click', () => (over ? again : hear)());
  const labels = [...body.querySelectorAll('.qz-word')];
  body.querySelectorAll('.ph-c').forEach((btn, k) => btn.addEventListener('click', () => {
    if (over) { if (o.both && k === answer) again(); return; }
    const label = labels[k];
    label.hidden = false;                               // 짚은 그림에는 이름표가 붙는다
    if (k !== answer) {
      label.innerHTML = o.wrongTag(k);
      label.classList.add('is-soft');
      sfx.again();
      shake(btn);
      say(choices[k].name, lang);                       // "이건 사자" — 그리고 찾을 말을 한 번 더
      sayAfter(target, lang, ring);
      return;
    }
    over = true;
    label.innerHTML = o.rightTag(k);
    label.classList.remove('is-soft');
    btn.classList.add('is-right');
    for (const b of body.querySelectorAll('.ph-c')) if (b !== btn) b.classList.add('is-dim');
    spk.classList.add('is-done');
    if (o.both) {
      // 두 이름표는 그림보다 넓다 — 옆 그림의 회색 이름표와 겹치지 않게 그쪽은 걷는다
      label.classList.add('is-both');
      for (const l of labels) if (l !== label) l.hidden = true;
    }
    again();
    api.celebrate(50, 30);
    if (o.both) whenQuiet(api, () => api.solved(), 900); else api.solved();
  }));
}
