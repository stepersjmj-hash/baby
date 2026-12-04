/* ============================================================
   avatar/index.js — 아바타 꾸미기
   ------------------------------------------------------------
   부품·그리기는 parts.js. 여기는 화면과 배선만.

   위쪽 칩 = 부위(얼굴·머리·눈…). 칩 그림은 **지금 내 아바타의 그 부위를
   크게** 보여 준다 — 글자를 못 읽는 나이라 "여기를 바꾸는 칸" 을 그림으로.
   가운데 왼쪽 = 큰 미리보기, 오른쪽 = 고를 것들(그 부위만 바꾼 내 얼굴) +
   색 동그라미. 세로 화면이면 미리보기가 위, 고를 것이 아래.

   저장은 아래 [저장] 버튼. 누르기 전까지는 초안(haichu.avatarDraft)으로
   남겨 둔다 — 아이가 저장을 잊고 홈으로 나가도 다시 들어오면 그대로다.
   홈 머리말의 아바타는 **저장한 것**만 보여 준다.
   ============================================================ */

import { sfx, say } from '../core/audio.js';
import { enColor } from '../core/english.js';
import { party, partyStop } from '../core/party.js';
import { CATS, DEFAULT, avatarSvg, normalize, randomAvatar, loadAvatar, saveAvatar } from './parts.js';

const DRAFT_KEY = 'haichu.avatarDraft';

export function initAvatar({ toast, goHome, onSaved }) {
  const $ = (id) => document.getElementById(id);
  const tabs = $('avatar-tabs'), prev = $('avatar-preview');
  const opts = $('avatar-opts'), cols = $('avatar-colors');

  let state = { ...DEFAULT };
  let cat = CATS[0];

  const keepDraft = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch {} };

  function paintPreview() { prev.innerHTML = avatarSvg(state, 400); }

  function paintTabs() {
    tabs.innerHTML = '';
    for (const C of CATS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lvl av-tab' + (C === cat ? ' is-on' : '');
      // 배경 칸은 그 색 동그라미 — 나머지는 내 얼굴의 그 부위를 크게
      const pic = C.id === 'bg'
        ? `<span class="av-dot" style="background:${C.colors[state.bg]}"></span>`
        : avatarSvg(state, 40, C.view);
      b.innerHTML = `<span class="ico art">${pic}</span><span class="lbl">${C.name}</span>`;
      b.addEventListener('click', () => { sfx.tap(); cat = C; paintTabs(); paintPanel(); });
      tabs.appendChild(b);
    }
  }

  function paintPanel() {
    opts.innerHTML = '';
    opts.hidden = !cat.opts.length;
    for (const [k, name] of cat.opts) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'av-opt' + (state[cat.key] === k ? ' is-on' : '');
      b.innerHTML = avatarSvg({ ...state, [cat.key]: k }, 76, cat.view) + `<span class="nm">${name}</span>`;
      b.addEventListener('click', () => { sfx.tap(); set({ [cat.key]: k }); });
      opts.appendChild(b);
    }
    cols.innerHTML = '';
    cols.hidden = !cat.color;
    if (cat.color) cat.colors.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'av-sw' + (state[cat.color] === i ? ' is-on' : '');
      b.style.background = c;
      b.setAttribute('aria-label', cat.name + ' 색 ' + (i + 1));
      b.addEventListener('click', () => {
        sfx.tap(); set({ [cat.color]: i });
        // 고른 색을 영어로 — 피부색은 읽지 않는다 (english.js 의 EN_COLOR 참고)
        const en = cat.color !== 'skin' && enColor(c);
        if (en) say(en, 'en-US');
      });
      cols.appendChild(b);
    });
  }

  function set(patch) {
    state = normalize({ ...state, ...patch });
    keepDraft();
    paintPreview(); paintTabs(); paintPanel();
  }

  $('btn-avatar-home').addEventListener('click', () => { partyStop(); goHome(); });
  $('btn-avatar-dice').addEventListener('click', () => {
    sfx.tool('sticker');
    set(randomAvatar());
  });
  // 되돌리기 = 마지막으로 저장한 얼굴로
  $('btn-avatar-undo').addEventListener('click', () => { sfx.undo(); set(loadAvatar()); });
  $('btn-avatar-save').addEventListener('click', () => {
    saveAvatar(state);
    try { localStorage.removeItem(DRAFT_KEY); } catch {}
    sfx.save();
    const r = prev.getBoundingClientRect();
    party({ getBoundingClientRect: () => r, width: 100, height: 100 }, 50, 45);
    toast('멋진 얼굴을 저장했어요! 홈에서 보여요');
    onSaved?.();
  });

  return {
    enter() {
      let draft = null;
      try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch {}
      state = draft ? normalize(draft) : loadAvatar();
      cat = CATS[0];
      paintPreview(); paintTabs(); paintPanel();
    }
  };
}
