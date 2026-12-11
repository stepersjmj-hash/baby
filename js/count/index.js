/* ============================================================
   count/index.js — 세어보기
   ------------------------------------------------------------
   문제는 levels.js. 여기는 보여 주기와 배선만.

   조작은 전부 탭(click)이다 — iOS 실측 규칙상 click 핸들러 안에서만
   소리 권한이 확실하므로, 세는 소리("하나, 둘…")와 정답 읽기가
   전부 제스처 안에서 나온다. 펜 판정 엔진은 쓰지 않는다.

   놀이 흐름
     물건을 하나씩 탭 → 번호 배지가 붙고 "하나, 둘, 셋…" 세어 준다
     (다시 탭하면 배지가 빠지고 번호가 당겨진다 — 다시 셀 수 있다)
     아래 숫자 카드에서 정답을 탭 → "다섯 개!" + 팡파르 → 다음 문제
     오답 카드는 잠깐 흐려질 뿐, 벌점도 오답음도 없다 (중립음만)

   레이어 2장: cn-mark(배지·강조) / cn-board(물건·숫자 카드)
   ============================================================ */

import { AREA, CARDS, CARD_W, CARD_H, LEVELS, buildCount, COUNT_SAY, isFresh, answerSay } from './levels.js';
import { fitPaper, setOrigin } from '../core/fit.js';
import { sfx, say, sayAfter } from '../core/audio.js';
import { readDone } from '../core/opts.js';
import { enName } from '../core/english.js';
import { STAR } from '../core/icons.js';
import { drawArt, artHtml, onArtReady } from '../core/art.js';
import { party, partyStop } from '../core/party.js';

const DPR = Math.min(window.devicePixelRatio || 1, 2);
const DONE_KEY = 'countDone';

export function initCount({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper = $('count-paper');
  const cBoard = $('cn-board'), cMark = $('cn-mark');
  const bctx = cBoard.getContext('2d');
  const mctx = cMark.getContext('2d');

  let done = new Set();
  let W = 0, H = 0, S = 1;
  let OX = 0, OY = 0;                   // 내용을 종이 가운데로 옮기는 원점
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = LEVELS[0];
  let quiz = null;
  let marked = [];                      // 탭한 순서의 물건 번호들
  let solved = false, dimmed = null;
  let advanceTimer = 0, dimTimer = 0;

  /* ── 레이아웃 ─────────────────────────────────────────── */

  /* 물건 흩는 곳(AREA)과 숫자 카드 줄만 쓴다 — 그 상자를 종이에 꽉 채운다 */
  const BOX = {
    x: AREA.x - 14, y: 34,                              // 위쪽은 질문 글자 자리
    w: AREA.w + 28,
    h: (CARDS[0].y + CARD_H / 2 + 14) - 34
  };

  function doLayout() {
    const fit = fitPaper($('count-stage'), paper, BOX, DPR);
    if (!fit) return;
    if (fit.W === W && fit.H === H) return;
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    for (const cv of [cBoard, cMark]) {
      cv.width = W; cv.height = H;                      // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }

  /* 그림은 assets/art 의 Fluent Color SVG — 읽히는 대로 다시 그린다 */
  onArtReady(() => redrawAll());
  /* 질문·숫자 카드는 제목 글꼴(주아)로 쓴다. 캔버스는 글꼴이 다 받아지기
     전에 그리면 기기 글꼴로 굳어 버리므로, 받아지면 한 번 더 그린다. */
  document.fonts?.load('20px Jua').then(() => redrawAll(), () => {});

  /* ── 그리기 ───────────────────────────────────────────── */
  function drawBoard() {
    clear(bctx);
    // 질문은 소리로 읽어 주지만 화면에도 적는다 — 부모가 같이 볼 때 쓴다
    bctx.fillStyle = '#8a7a5c';
    bctx.font = `${30 * S}px Jua,system-ui,-apple-system,sans-serif`;
    bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
    bctx.fillText(level.ask, 500 * S, 120 * S);

    const z = quiz.size * 1.02 * S;      // Fluent 그림은 상자를 거의 꽉 채운다
    for (const it of quiz.items) drawArt(bctx, it.e, it.x * S, it.y * S, z);

    quiz.choices.forEach((n, k) => {                     // 숫자 카드
      const { x, y } = CARDS[k];
      bctx.save();
      if (dimmed === k) bctx.globalAlpha = 0.35;
      bctx.beginPath();
      bctx.roundRect((x - CARD_W / 2) * S, (y - CARD_H / 2) * S, CARD_W * S, CARD_H * S, 24 * S);
      bctx.fillStyle = solved && n === quiz.answer ? '#dff5d0' : '#ffffff';
      bctx.shadowColor = 'rgba(120,84,30,.2)';
      bctx.shadowBlur = 10 * S; bctx.shadowOffsetY = 4 * S;
      bctx.fill();
      bctx.shadowColor = 'transparent';
      bctx.lineWidth = 4 * S;
      bctx.strokeStyle = solved && n === quiz.answer ? '#3fb950' : '#e6dac2';
      bctx.stroke();
      bctx.fillStyle = '#3a2f22';
      bctx.font = `${64 * S}px Jua,system-ui,-apple-system,sans-serif`;
      bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      bctx.fillText(String(n), x * S, y * S + 2 * S);
      bctx.restore();
    });
  }

  function drawMarks() {
    clear(mctx);
    marked.forEach((idx, k) => {                         // 센 순서대로 번호 배지
      const it = quiz.items[idx];
      const r = quiz.size * 0.52;
      mctx.strokeStyle = '#7ab8f2';                      // 센 것 = 파란 동그라미
      mctx.lineWidth = 5 * S;
      mctx.beginPath(); mctx.arc(it.x * S, it.y * S, r * S, 0, 6.283); mctx.stroke();
      const bx = it.x + r * 0.8, by = it.y - r * 0.8;
      mctx.fillStyle = '#ff8a3d';
      mctx.beginPath(); mctx.arc(bx * S, by * S, 19 * S, 0, 6.283); mctx.fill();
      mctx.fillStyle = '#fff';
      mctx.font = `${22 * S}px Jua,system-ui,-apple-system,sans-serif`;
      mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
      mctx.fillText(String(k + 1), bx * S, by * S + S);
    });
  }

  function redrawAll() {
    if (!W || !quiz) return;
    drawBoard(); drawMarks();
  }

  /** 판 한가운데에서 색종이가 터진다 (core/party.js) */
  const celebrate = () => party(cMark, 500 * S + OX, 320 * S + OY);

  /* ── 탭 (click — iOS 소리 권한이 확실한 유일한 경로) ────── */
  paper.addEventListener('click', (e) => {
    if (!quiz || solved) return;
    // 종이 → 캔버스 픽셀 → 옮겨 둔 원점을 빼고 1000×700 좌표로
    const r = paper.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width * W - OX) / S;
    const y = ((e.clientY - r.top) / r.height * H - OY) / S;

    // 숫자 카드?
    for (let k = 0; k < CARDS.length; k++) {
      const c = CARDS[k];
      if (Math.abs(x - c.x) <= CARD_W / 2 && Math.abs(y - c.y) <= CARD_H / 2) {
        if (quiz.choices[k] === quiz.answer) {
          solved = true;
          say(answerSay(level, quiz.answer));
          sfx.cheer('count');
          celebrate();
          if (!done.has(level.id)) {
            done.add(level.id);
            localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
            buildStrip();
          }
          drawBoard();
          clearTimeout(advanceTimer);
          advanceTimer = setTimeout(() => {
            // 고른 단계의 **바로 다음**으로 간다 (이미 한 단계여도) — 3 을 다시 쓰면 4.
            // 마지막이면 그 자리에서 새 문제로 (같은 단계를 다시 열면 새 씨앗이다).
            openLevel(Math.min(li + 1, LEVELS.length - 1));
          }, 2000);
        } else {
          sfx.again();                                   // 벌 아님 — 카드만 잠깐 흐려진다
          dimmed = k;
          drawBoard();
          clearTimeout(dimTimer);
          dimTimer = setTimeout(() => { dimmed = null; drawBoard(); }, 700);
        }
        return;
      }
    }

    // 물건? — 셀 대상만 반응한다 (방해꾼은 조용)
    let best = -1, bd = 1e9;
    quiz.items.forEach((it, i) => {
      if (!it.target) return;
      const d = Math.hypot(x - it.x, y - it.y);
      if (d <= quiz.size * 0.62 && d < bd) { bd = d; best = i; }
    });
    if (best < 0) return;
    const at = marked.indexOf(best);
    if (at >= 0) {
      marked.splice(at, 1);                              // 다시 탭 = 빼기 (다시 센다)
      sfx.undo();
    } else {
      marked.push(best);
      sfx.dot(marked.length - 1, quiz.answer);           // 셀수록 음이 올라간다
      say(COUNT_SAY[Math.min(marked.length, COUNT_SAY.length) - 1]);
    }
    drawMarks();
  });

  /* ── 단계 이동 ────────────────────────────────────────── */
  function openLevel(i) {
    clearTimeout(advanceTimer);
    clearTimeout(dimTimer);
    partyStop();
    const prev = quiz ? level : null;
    li = Math.max(0, Math.min(LEVELS.length - 1, i));
    level = LEVELS[li];
    // 하 난이도이거나 같은 단계를 다시 열면 새 씨앗 — 개수·자리·숫자 카드가 새로 나온다
    // (예전엔 늘 level.seed 라 "새 문제" 가 똑같은 판이었다)
    const fresh = isFresh(level) || level === prev;
    quiz = buildCount(level, fresh ? (Math.random() * 2 ** 31) | 0 : level.seed);
    marked = []; solved = false; dimmed = null;
    localStorage.setItem(DONE_KEY + ':at', level.id);
    // 무엇을 셀지 읽어 준다 — 여는 경로가 전부 click 이라 소리가 난다
    say(level.ask);
    sayAfter(enName(level.name), 'en-US');       // 질문 다음에 칩 이름을 영어로
    $('count-name').textContent = level.name;
    $('btn-count-prev').disabled = li === 0;
    $('btn-count-next').disabled = li === LEVELS.length - 1;
    for (const el of document.querySelectorAll('#count-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === level.id);
    redrawAll();
  }

  function buildStrip() {
    const strip = $('count-strip');
    strip.innerHTML = '';
    LEVELS.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl' + (L.id === level?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      b.dataset.hard = L.hard;
      b.innerHTML = `<span class="ico art">${artHtml(L.ico, 34)}</span>` +
                    `<span class="lbl">${L.name}</span>` +
                    (done.has(L.id) ? `<span class="star">${STAR}</span>` : '');
      b.addEventListener('click', () => { sfx.tap(); openLevel(i); });
      strip.appendChild(b);
    });
  }

  $('btn-count-home').addEventListener('click', () => { clearTimeout(advanceTimer); goHome(); });
  $('btn-count-again').addEventListener('click', () => { sfx.undo(); openLevel(li); });
  $('btn-count-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-count-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });
  $('count-name').addEventListener('click', () => say(level.ask));

  if (window.ResizeObserver) new ResizeObserver(doLayout).observe($('count-stage'));
  window.addEventListener('resize', doLayout);
  window.addEventListener('orientationchange', () => setTimeout(doLayout, 250));

  return {
    enter() {
      done = readDone(DONE_KEY);
      const last = localStorage.getItem(DONE_KEY + ':at');
      let i = Math.max(0, LEVELS.findIndex(L => L.id === last));
      if (done.has(LEVELS[i].id)) {
        const next = LEVELS.findIndex(L => !done.has(L.id));
        if (next >= 0) i = next;
      }
      level = LEVELS[i];
      buildStrip();
      openLevel(i);
      doLayout();
    }
  };
}
