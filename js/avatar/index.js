/* ============================================================
   avatar/index.js — 아바타 꾸미기 (9a "별빛 극장")
   ------------------------------------------------------------
   부품·그리기는 parts.js. 여기는 화면 배치 · 부위 칸 · 소품 트렁크 ·
   장식 끌어다 붙이기 · 저장.

   · 위 노란 간판 = 부위 칸 여섯(얼굴·머리·눈·입·옷·장식). 칸 그림은
     **지금 내 얼굴의 그 부위를 크게** — 글자를 못 읽는 나이라서.
   · 트렁크 = 장식 칸이면 장식 10종, 다른 칸이면 그 부위의 고를 것
     (그 부위만 바꾼 내 얼굴) + 색 동그라미.
   · 장식은 트렁크에서 **끌어다 얼굴 아무 데나** 붙인다. 붙인 것도 다시
     끌어 옮기고, 원 밖으로 끌어내면 떨어진다. 같은 장식을 여러 개 붙여도 된다.
     트렁크 장식을 콕 짚기만 하면 제자리(DECO 의 x·y)에 붙는다 — 끌기가
     서툰 나이라서 (블록 쌓기의 콕 넣기와 같은 요령).
   · 좌표: 장식 x·y 는 400 무대 기준 **중심**. 화면은 av-canvas 를 디자인 px 로
     짜고 scale 로 눌렀으므로 포인터 좌표를 배율로 나눠 디자인 px 로 바꾼다.

   저장은 [저장] 버튼. 누르기 전까지는 초안(haichu.avatarDraft)으로
   남겨 둔다 — 아이가 저장을 잊고 홈으로 나가도 다시 들어오면 그대로다.
   홈 머리말의 아바타는 **저장한 것**만 보여 준다 (장식도 같은 비율로).
   ============================================================ */

import { sfx, say } from '../core/audio.js';
import { enColor } from '../core/english.js';
import { icon } from '../core/icons.js';
import { party, partyStop } from '../core/party.js';
import { CATS, DECO, DECO_ORDER, DECO_MAX, STAGE, avatarSvg, decoSvg, normalize,
         randomAvatar, loadAvatar, saveAvatar } from './parts.js';

const DRAFT_KEY = 'haichu.avatarDraft';
const DECO_TAB = { id: 'deco', name: '장식' };
const TABS = [...CATS, DECO_TAB];
const UNDO_MAX = 40;
const EDGE = 20;          // 원 밖으로 이만큼까지는 "원 안에 놓았다" 로 쳐 준다
const TAP_MOVE = 10;      // 이보다 덜 움직였으면 끌기가 아니라 콕 짚기

export function initAvatar({ toast, goHome, onSaved }) {
  const $ = (id) => document.getElementById(id);
  const screen = $('screen-avatar'), canvas = $('av-canvas');
  const stageEl = $('av-stage'), face = $('avatar-preview'), placedEl = $('av-placed');
  const tabsEl = $('avatar-tabs'), lining = $('av-lining'), ghost = $('av-ghost');

  let state = normalize(null);
  let tab = DECO_TAB;
  let undo = [];
  let stagePos = { x: 0, y: 0 };      // 무대(400) 왼쪽 위 — 캔버스 디자인 px
  let drag = null;

  const keepDraft = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch {} };

  /* ── 버튼 그림 ── */
  const IC = { color: '#e9e4ff', size: 30 };
  $('btn-avatar-home').innerHTML = icon('home', IC);
  $('btn-avatar-undo').innerHTML = icon('undo', IC);
  $('btn-avatar-dice').innerHTML = icon('dice', IC);
  $('btn-avatar-save').innerHTML =
    '<svg viewBox="0 0 48 48" width="28" height="28" aria-hidden="true"><path d="M24 6l5.4 11 12 1.7-8.7 8.5 2 12' +
    'L24 33.6 13.3 39.2l2-12-8.7-8.5 12-1.7z" fill="#fff" stroke="#3a2f22" stroke-width="3.5" stroke-linejoin="round"/></svg>저장';

  /* ── 배치 ─────────────────────────────────────────────
     가로 화면: 디자인 높이 820 (폭은 화면 비율대로 늘어난다) — 시안 1180×820.
     세로 화면: 디자인 폭 820 — 간판 · 무대 · 트렁크를 위에서 아래로.
     왼손잡이면 x 를 거울로 넣는다: 트렁크·버튼이 오른쪽, 주인공이 왼쪽. */
  function layout() {
    const sw = screen.clientWidth, sh = screen.clientHeight;
    if (sw < 50 || sh < 50) return;
    const land = sw >= sh;
    const k = land ? Math.min(sh / 820, sw / 1100) : Math.min(sw / 820, sh / 1100);
    const W = sw / k, H = sh / k;
    const mir = document.body.dataset.hand === 'left';
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    canvas.style.transform = `scale(${k})`;
    canvas.classList.toggle('is-mirror', mir);
    const put = (el, x, y, w, h) => {
      if (w == null) w = el.offsetWidth;
      el.style.left = (mir ? W - x - w : x) + 'px';
      el.style.top = y + 'px';
      if (h != null) { el.style.width = w + 'px'; el.style.height = h + 'px'; }
      return mir ? W - x - w : x;
    };
    const side = land ? 120 : 64;
    $('av-curtain').style.width = side + 'px';
    let cx, cy, trunk;
    if (land) {
      cx = 440 + (W - side - 440) * 0.55;
      cy = 400 + (H - 820) * 0.4;
      trunk = [20, 210, 400, H - 210 - 104];
    } else {
      cx = (W - side) / 2 + 10;
      cy = 400;
      trunk = [20, cy + 260, W - side - 40, H - cy - 260 - 104];
    }
    stagePos = { x: put(stageEl, cx - 200, cy - 200, 400, 400), y: cy - 200 };
    put($('av-light'), cx - 220, 40, 440, cy + 240);
    put($('av-floor'), cx - 310, cy + 160, 620, land ? H - cy - 120 : 160);
    put($('av-trunk'), ...trunk);
    put(tabsEl, 20, 94);
    put($('av-btns'), 20, H - 84);
  }
  new ResizeObserver(layout).observe(screen);

  /* ── 그리기 ── */
  function paintFace() { face.innerHTML = avatarSvg(state, STAGE, undefined, false); }

  function paintPlaced() {
    placedEl.innerHTML = '';
    state.acc.forEach((a, i) => {
      if (drag && drag.idx === i) return;          // 끌고 있는 것은 손가락이 들고 있다
      const d = DECO[a.id];
      const el = document.createElement('div');
      el.className = 'av-deco';
      el.style.cssText = `left:${a.x - d.size / 2}px;top:${a.y - d.size / 2}px;width:${d.size}px;height:${d.size}px`;
      el.innerHTML = decoSvg(a.id, d.size);
      el.addEventListener('pointerdown', (e) => startDrag(e, a.id, i));
      placedEl.appendChild(el);
    });
  }

  function paintTabs() {
    tabsEl.innerHTML = '';
    for (const T of TABS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'av-tab' + (T === tab ? ' is-on' : '');
      b.setAttribute('aria-label', T.name);
      const pic = T === DECO_TAB ? decoSvg('crown', 40) : avatarSvg(state, 50, T.view, false);
      b.innerHTML = `<span class="th">${pic}</span>`;
      b.addEventListener('click', () => {
        if (tab === T) return;
        sfx.tap(); tab = T; paintTabs(); paintTrunk();
        lining.scrollTop = 0;
      });
      tabsEl.appendChild(b);
    }
  }

  function paintTrunk() {
    lining.innerHTML = '';
    if (tab === DECO_TAB) {
      const pool = document.createElement('div');
      pool.className = 'av-pool';
      for (const id of DECO_ORDER) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'av-pick';
        b.setAttribute('aria-label', DECO[id].name);
        b.innerHTML = `<i>${decoSvg(id, 68)}</i>`;
        b.addEventListener('pointerdown', (e) => startDrag(e, id, null));
        pool.appendChild(b);
      }
      lining.appendChild(pool);
      return;
    }
    const C = tab;
    if (C.color) {
      const row = document.createElement('div');
      row.className = 'av-colors';
      C.colors.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'av-sw' + (state[C.color] === i ? ' is-on' : '');
        b.style.background = c;
        b.setAttribute('aria-label', C.name + ' 색 ' + (i + 1));
        b.addEventListener('click', () => {
          if (state[C.color] === i) return;
          sfx.tap(); set({ [C.color]: i });
          // 고른 색을 영어로 — 피부색은 읽지 않는다 (english.js 의 EN_COLOR 참고)
          const en = C.color !== 'skin' && enColor(c);
          if (en) say(en, 'en-US');
        });
        row.appendChild(b);
      });
      lining.appendChild(row);
    }
    const grid = document.createElement('div');
    grid.className = 'av-opts';
    for (const [k, name] of C.opts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'av-opt' + (state[C.key] === k ? ' is-on' : '');
      b.setAttribute('aria-label', name);
      b.innerHTML = avatarSvg({ ...state, [C.key]: k }, 72, C.pick, false);
      b.addEventListener('click', () => { if (state[C.key] !== k) { sfx.tap(); set({ [C.key]: k }); } });
      grid.appendChild(b);
    }
    lining.appendChild(grid);
  }

  function paintAll() { paintFace(); paintPlaced(); paintTabs(); paintTrunk(); }

  /* 바꾸기 — 되돌리기(↩)용으로 바꾸기 전 모습을 쌓아 둔다 */
  function set(patch) {
    undo.push(state);
    if (undo.length > UNDO_MAX) undo.shift();
    state = normalize({ ...state, ...patch });
    keepDraft();
    const top = lining.scrollTop;
    paintAll();
    lining.scrollTop = top;                         // 고를 것이 많아 내려가 있었으면 그대로
  }

  /* ── 장식 끌어다 붙이기 ───────────────────────────────── */
  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    const k = r.width / canvas.offsetWidth;          // 화면 배율 보정
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  }
  function moveGhost(p) {
    const s = DECO[drag.id].size;
    ghost.style.cssText = `left:${p.x - s / 2}px;top:${p.y - s / 2}px;width:${s}px;height:${s}px`;
  }

  function startDrag(e, id, idx) {
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const p = toCanvas(e);
    drag = { id, idx, pid: e.pointerId, x0: p.x, y0: p.y, moved: false };
    ghost.innerHTML = decoSvg(id, DECO[id].size);
    moveGhost(p);
    ghost.hidden = false;
    if (idx != null) paintPlaced();                  // 원래 자리에서 빠진다
  }

  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    e.preventDefault();
    const p = toCanvas(e);
    if (!drag.moved && Math.hypot(p.x - drag.x0, p.y - drag.y0) > TAP_MOVE) drag.moved = true;
    moveGhost(p);
  }, { passive: false });

  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.pid) return;
    const d = drag;
    drag = null;
    ghost.hidden = true;
    ghost.innerHTML = '';
    if (cancel) { paintPlaced(); return; }
    const p = toCanvas(e);
    const lx = p.x - stagePos.x, ly = p.y - stagePos.y;
    const inside = lx > -EDGE && ly > -EDGE && lx < STAGE + EDGE && ly < STAGE + EDGE;
    const acc = state.acc.slice();
    if (!d.moved) {
      if (d.idx != null) { paintPlaced(); return; }   // 붙인 걸 콕 — 그대로
      // 트렁크 장식을 콕 — 제자리에. 같은 게 이미 거기 있으면 조금씩 비켜 놓는다
      const D = DECO[d.id];
      const same = acc.filter(a => a.id === d.id).length;
      acc.push({ id: d.id, x: D.x + same * 26 * (same % 2 ? 1 : -1), y: D.y + same * 8 });
      sfx.tap();
      set({ acc: acc.slice(-DECO_MAX) });
      return;
    }
    if (inside) {
      if (d.idx != null) acc.splice(d.idx, 1);        // 옮긴 것은 맨 위로
      acc.push({ id: d.id, x: lx, y: ly });
      sfx.tap();
      set({ acc: acc.slice(-DECO_MAX) });
    } else if (d.idx != null) {                      // 붙어 있던 걸 원 밖으로 — 뗀다
      acc.splice(d.idx, 1);
      sfx.tool('eraser');
      set({ acc });
    } else {
      paintPlaced();                                 // 새 장식을 밖에 놓음 — 없던 일
    }
  }
  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));

  /* ── 버튼 ── */
  $('btn-avatar-home').addEventListener('click', () => { partyStop(); goHome(); });
  $('btn-avatar-undo').addEventListener('click', () => {
    if (!undo.length) return;
    sfx.undo();
    state = undo.pop();
    keepDraft();
    paintAll();
  });
  $('btn-avatar-dice').addEventListener('click', () => {
    sfx.tool('sticker');
    set(randomAvatar(Math.random, state.acc));       // 얼굴만 — 붙인 장식은 그대로
  });
  $('btn-avatar-clear').addEventListener('click', () => {
    if (!state.acc.length) return;
    sfx.tool('eraser');
    set({ acc: [] });
  });
  $('btn-avatar-save').addEventListener('click', () => {
    saveAvatar(state);
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    sfx.save();
    const r = stageEl.getBoundingClientRect();
    party({ getBoundingClientRect: () => r, width: 100, height: 100 }, 50, 45);
    toast('멋진 얼굴을 저장했어요! 홈에서 보여요');
    onSaved?.();
  });

  return {
    enter() {
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch {}
      state = draft ? normalize(draft) : loadAvatar();
      tab = DECO_TAB;
      undo = [];
      drag = null;
      ghost.hidden = true;
      paintAll();
      layout();                                      // 손잡이가 바뀌었을 수 있다
    }
  };
}
