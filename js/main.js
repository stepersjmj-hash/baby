/* ============================================================
   main.js — 앱 셸: 화면 전환, 홈 목록, 갤러리, PWA 등록
   ============================================================ */

// 동기화가 맨 먼저 — localStorage 쓰기를 감싸 쓴 시각을 남기므로 다른 모듈보다 앞서야 한다
import { onSyncStatus, loggedIn, account, prepareLogin, login, logout, syncNow, restoreToken } from './core/sync.js';
import { initColoring } from './coloring/index.js';
import { initPractice } from './trace/index.js';
import { initAvatar } from './avatar/index.js';
import { avatarSvg, loadAvatar } from './avatar/parts.js';
import { initMusic } from './music/index.js';
import { initSort } from './sort/index.js';
import { initPuzzle } from './puzzle/index.js';
import { initSpot } from './spot/index.js';
import { initHidden } from './hidden/index.js';
import { initMatch } from './match/index.js';
import { initCount } from './count/index.js';
import { initPhon } from './phon/index.js';
import { initAbc, initWords } from './words/index.js';
import { initSense } from './sense/index.js';
import { initLink } from './link/index.js';
import { initStack } from './stack/index.js';
import { initBond } from './bond/index.js';
import { initPattern } from './pattern/index.js';
import { unlock, sfx, setMuted, isMuted, audioState, say, hush, sayNumber, sayLetter } from './core/audio.js';
import { INTRO } from './core/intros.js';
import { partyStop } from './core/party.js';
import { OPT_IDS, optOn, toggleOpt, actOn, setActOn, sayLang, setSayLang } from './core/opts.js';
import { works } from './core/store.js';
import { icon, arrow, toolIcon, ACT_ICON } from './core/icons.js';

const $ = (id) => document.getElementById(id);
const TRAY = '#5a4b34';        // 트레이 아이콘 잉크

/* iPadOS 16.3 이하에는 canvas 의 roundRect 가 없다. 미로 벽·퍼즐 판·
   다른 그림 찾기 판이 이걸 쓰는데, 없으면 그리다 예외가 나서 화면이
   통째로 빈다 (증상: "퍼즐에서 그림이 안 나와"). 없을 때만 채워 넣는다. */
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r = 0) {
    r = Math.max(0, Math.min(Array.isArray(r) ? r[0] : r, w / 2, h / 2));
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
    return this;
  };
}

/* ── 홈 화면 ──────────────────────────────────────────────
   활동을 네 갈래로 묶는다. 그룹마다 색이 있고, 그 색이 라벨 점 · 아이콘
   타일 배경(tint) · 아이콘 선(stroke) · 카드 하단 띠에 함께 쓰인다 —
   글자를 못 읽는 나이라 "같은 색 = 같은 갈래" 가 유일한 단서다.
   ready:false 는 "곧 나와요" 그룹으로 내려가 잠긴 카드가 된다. */
const GROUPS = [
  { id: 'create', title: '창작',      dot: '#ff8a3d', tint: '#fff0e0', stroke: '#e8762a' },
  { id: 'write',  title: '쓰기 준비', dot: '#7fd18a', tint: '#e9f7ea', stroke: '#4da55c' },
  { id: 'think',  title: '생각 놀이', dot: '#7ab8f2', tint: '#e8f1fc', stroke: '#4d84c4' },
  { id: 'soon',   title: '곧 나와요', dot: '#c9b88f', tint: '#f6efe2', stroke: '#a08b5f' }
];

/* ── 나이 분류 (설정 → 홈에 나올 놀이) ────────────────────
   놀이마다 `age` = **가장 쉬운 단계를 혼자 해낼 만한 나이**(만 나이). 설정 시트가
   이 나이로 놀이를 세 구획으로 나눠 보여 주고, 구획마다 한꺼번에 켜고 끈다.
   홈의 갈래(창작·쓰기 준비·생각 놀이)는 그대로다 — 나이는 부모가 고를 때만 쓴다.
     3세  손으로 긋고 · 콕 짚고 · 끌어다 놓기. 글자·숫자를 몰라도 된다
          (세어보기·수 감각은 앱이 소리로 세어 주고 수는 5 안쪽이다)
     4세  숫자 1~10 을 읽고 순서를 안다 · 눈으로 견주어 찾는다 · AB 규칙 · 음절
     5세  획순대로 글자를 쓴다 · 수를 가르고 모은다
   age 가 없거나 여기 없는 나이면 마지막 구획으로 간다 (설정에서 빠지지 않게). */
const AGES = [
  { age: 3, title: '3세', hint: '긋기 · 콕 짚기 · 끌어다 놓기' },
  { age: 4, title: '4세', hint: '숫자 1~10 · 찾기 · 규칙 · 소리' },
  { age: 5, title: '5세', hint: '글자 쓰기 · 수 가르기' }
];

const ACTIVITIES = [
  { id: 'coloring', group: 'create', name: '색칠하기', age: 3, ready: true },
  { id: 'avatar',   group: 'create', name: '아바타', age: 3, ready: true },

  { id: 'trace',    group: 'write',  name: '따라 그리기', age: 3, ready: true },
  { id: 'hangul',   group: 'write',  name: '한글 쓰기', age: 5, ready: true },
  { id: 'names',    group: 'write',  name: '이름 쓰기', age: 5, ready: true },
  { id: 'number',   group: 'write',  name: '숫자 쓰기', age: 5, ready: true },
  { id: 'english',  group: 'write',  name: '영어 쓰기', age: 5, ready: true },
  { id: 'abc',      group: 'write',  name: 'ABC 카드', age: 4, ready: true },
  { id: 'words',    group: 'write',  name: '낱말 카드', age: 4, ready: true },
  { id: 'phon',     group: 'write',  name: '소리 놀이', age: 4, ready: true },

  { id: 'maze',     group: 'think',  name: '미로 찾기', age: 4, ready: true },
  { id: 'dots',     group: 'think',  name: '점 잇기', age: 4, ready: true },
  { id: 'puzzle',   group: 'think',  name: '조각 퍼즐', age: 3, ready: true },
  { id: 'sense',    group: 'think',  name: '수 감각', age: 3, ready: true },
  { id: 'count',    group: 'think',  name: '세어보기', age: 3, ready: true },
  { id: 'link',     group: 'think',  name: '세어서 잇기', age: 4, ready: true },
  { id: 'stack',    group: 'think',  name: '블록 쌓기', age: 4, ready: true },
  { id: 'bond',     group: 'think',  name: '모으기 가르기', age: 5, ready: true },
  { id: 'pattern',  group: 'think',  name: '규칙 찾기', age: 4, ready: true },
  { id: 'spot',     group: 'think',  name: '다른 그림 찾기', age: 4, ready: true },
  { id: 'hidden',   group: 'think',  name: '숨은그림찾기', age: 4, ready: true },
  { id: 'match',    group: 'think',  name: '같은 색 칠하기', age: 4, ready: true },

  { id: 'sort',     group: 'think',  name: '모양 분류', age: 3, ready: true },

  /* 숨김 — 설정에서 켜야 홈에 나온다. 그리기 앱에 영상이 늘 보이면
     아이가 그것만 찾는다. 부모가 열어 주는 자리다.
     영상 보기는 화면이 없고 **하이츄 플레이어(따로 만든 앱)로 가는 링크**다
     (`link`). 예전의 NAS 영상 화면은 git 히스토리(7df98f8)에 있다. */
  { id: 'video',    group: 'create', name: '영상 보기', ready: true,
    hidden: true, link: 'https://stepersjmj-hash.github.io/kids/' },
  { id: 'music',    group: 'create', name: '노래 듣기', ready: true,
    hidden: true }
];

/* ── 숨김 기능 (영상 보기 · 노래 듣기) ────────────────────
   기본은 꺼짐. 설정의 "미디어 보기" 를 켜야 홈 "창작" 갈래에 두 카드가
   나타난다 — 부모에게는 "미디어를 보여 줄까 말까" 한 가지 결정이라
   스위치도 하나다. 열쇠와 기본값은 core/opts.js 한곳에 있다. */
const shownOn = () => optOn('media');

/* ── 화면 전환 ─────────────────────────────────────────────
   따라 그리기류 다섯(선 긋기·한글·숫자·미로·점 잇기)은 화면이 같아서
   #screen-trace 하나를 공유한다. 러너가 코스만 갈아 끼운다. */
const SCREEN_OF = { coloring: 'coloring',
                    trace: 'trace', hangul: 'trace', english: 'trace',
                    names: 'trace',
                    number: 'trace', maze: 'trace', dots: 'trace', puzzle: 'puzzle',
                    spot: 'spot', hidden: 'hidden', match: 'match', count: 'count', phon: 'phon', abc: 'abc', words: 'words', sense: 'sense', link: 'link', stack: 'stack', bond: 'bond', pattern: 'pattern', avatar: 'avatar', music: 'music', sort: 'sort' };

function show(name) {
  partyStop();                       // 날리던 색종이가 다음 화면까지 따라오지 않게
  hush();                            // 기다리던 영어 읽기도 따라오지 않게
  for (const s of document.querySelectorAll('.screen')) s.classList.remove('is-active');
  $('screen-' + (SCREEN_OF[name] || name)).classList.add('is-active');
}

/* ── 토스트 ──────────────────────────────────────────────── */
let toastTimer = 0;
/** act = { label, run } 이면 토스트 끝에 단추를 단다 (내 그림 지우기의 "되돌리기") */
function toast(msg, ms = 1800, act = null) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.toggle('has-act', !!act);
  if (act) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toast-act'; b.textContent = act.label;
    b.addEventListener('click', () => { clearTimeout(toastTimer); el.hidden = true; act.run(); });
    el.append(b);
  }
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ── 홈 ──────────────────────────────────────────────────── */
function buildHome() {
  const wrap = $('activity-groups');
  wrap.innerHTML = '';
  let any = false;
  for (const g of GROUPS) {
    const items = ACTIVITIES.filter(a => a.group === g.id && (!a.hidden || shownOn()) && actOn(a.id));
    if (!items.length) continue;
    any = true;

    const box = document.createElement('div');
    box.className = 'group';
    box.innerHTML =
      `<div class="group-label">
         <span class="group-dot" style="background:${g.dot}"></span>
         <span class="group-name">${g.title}</span>
       </div>`;

    const grid = document.createElement('div');
    grid.className = 'group-grid';
    for (const a of items) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card' + (a.ready ? '' : ' locked');
      card.innerHTML = `
        <span class="tile" style="background:${g.tint}">${(ACT_ICON[a.id] || ACT_ICON.sort)(g.stroke)}</span>
        <span class="name">${a.name}</span>
        ${a.ready ? '' : '<span class="badge">곧 나와요</span>'}
        <i class="bar" style="background:${g.dot}"></i>`;
      card.addEventListener('click', () => {
        if (!a.ready) { toast('아직 준비 중이에요'); return; }
        sfx.tap();
        // 다른 앱으로 가는 링크 카드 (영상 보기 → 하이츄 플레이어)
        if (a.link) { openLink(a.link); return; }
        /* 무엇을 고른 건지 말로 알려 준다. click 핸들러의 동기 흐름이라
           iOS 소리 권한이 확실하고, 여기서 한 번 나면 세션이 풀려
           그 뒤의 비동기 읽기까지 살아난다.
           화면에 넘기는 announced 는 "안내말을 방금 했다"는 뜻 —
           받은 화면은 제 안내말(글자 읽기 등)을 건너뛴다. 안 그러면
           뒤이어 나오는 소리가 방금 한 말을 잘라 먹는다. */
        const said = INTRO[a.id];
        if (said) say(said);
        show(a.id);
        ACTIVITY_APPS[a.id].enter(a.id, !!said);
      });
      grid.appendChild(card);
    }
    box.appendChild(grid);
    wrap.appendChild(box);
  }
  // 설정에서 놀이를 다 껐을 때 — 부모에게 어디서 켜는지 알린다
  if (!any) wrap.innerHTML = '<p class="home-empty">위쪽 ⚙ 설정에서 놀이를 켜 주세요</p>';
}

/* ── 갤러리 ──────────────────────────────────────────────── */
const urls = new Set();
async function buildGallery() {
  const grid = $('gallery-grid');
  for (const u of urls) URL.revokeObjectURL(u);
  urls.clear();
  grid.innerHTML = '';

  let items = [];
  try { items = await works.all(); } catch { /* 저장소를 못 열면 빈 화면 */ }
  items.sort((a, b) => b.at - a.at);

  if (!items.length) {
    grid.innerHTML = '<div class="empty">아직 저장한 그림이 없어요<br>색칠하고 💾 를 눌러 보세요</div>';
    return;
  }

  for (const it of items) {
    const url = URL.createObjectURL(it.blob);
    urls.add(url);
    const box = document.createElement('div');
    box.className = 'gallery-item';
    box.innerHTML = `<img src="${url}" alt="내 그림">
                     <button class="del" type="button" aria-label="지우기">🗑️</button>`;
    box.querySelector('img').addEventListener('click', () => shareBlob(it.blob));
    box.querySelector('.del').addEventListener('click', async () => {
      try { await works.del(it.id); } catch { toast('지우지 못했어요'); }
      buildGallery();
    });
    grid.appendChild(box);
  }
}

async function shareBlob(blob) {
  const file = new File([blob], `내그림-${Date.now()}.png`, { type: 'image/png' });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: '내 그림' });
      return;
    }
  } catch { /* 사용자가 취소 */ return; }
  // 공유가 안 되는 환경: 새 탭에 열어 두면 길게 눌러 사진에 저장할 수 있다
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* 다른 앱 열기 — 지금 창에서 그 주소로 옮겨 간다 (새 창을 띄우지 않는다).
   돌아올 때는 그 앱에서 뒤로 가기. */
function openLink(url) { location.href = url; }

/* ── 홈 머리말의 아바타 ─────────────────────────────────────
   저장한 얼굴을 왼쪽 위에 둔다. 저장한 적 없으면 기본 얼굴 — 아이가
   "이게 뭐지" 하고 눌러 보게. 누르면 꾸미기 화면. */
function paintAvatar() { $('btn-avatar').innerHTML = avatarSvg(loadAvatar(), 64); }
$('btn-avatar').addEventListener('click', () => {
  sfx.tap();
  const said = INTRO.avatar;
  if (said) say(said);
  show('avatar');
  ACTIVITY_APPS.avatar.enter('avatar', !!said);
});

/* ── 시작 ────────────────────────────────────────────────── */
const goHome = () => show('home');
const coloring = initColoring({ toast, goHome });
const practice = initPractice({ toast, goHome });
const ACTIVITY_APPS = {
  coloring,
  trace: practice, hangul: practice, number: practice, maze: practice, dots: practice,
  english: practice, names: practice,
  puzzle: initPuzzle({ toast, goHome }),
  spot: initSpot({ toast, goHome }),
  hidden: initHidden({ toast, goHome }),
  match: initMatch({ toast, goHome }),
  count: initCount({ toast, goHome }),
  phon: initPhon({ toast, goHome }),
  abc: initAbc({ toast, goHome }),
  words: initWords({ toast, goHome }),
  sense: initSense({ toast, goHome }),
  link: initLink({ toast, goHome }),
  stack: initStack({ toast, goHome }),
  bond: initBond({ toast, goHome }),
  pattern: initPattern({ toast, goHome }),
  avatar: initAvatar({ toast, goHome, onSaved: paintAvatar }),
  music: initMusic({ toast, goHome }),
  sort: initSort({ toast, goHome })
};

buildHome();
paintAvatar();
/* 소리 켜기/끄기. 부모 모드가 생기기 전까지는 홈에 그냥 둔다 —
   아이가 눌러도 되돌릴 수 있는 동작이라 잠글 이유가 없다. */
function paintSoundBtn() {
  const b = $('btn-sound');
  b.innerHTML = icon(isMuted() ? 'mute' : 'sound', { size: 26 });
  b.classList.toggle('is-off', isMuted());
}
$('btn-gallery').innerHTML = icon('gallery', { size: 24 }) + '내 그림';
$('btn-settings').innerHTML = icon('gear', { size: 26 });

/* ── 트레이 아이콘 ────────────────────────────────────────
   버튼은 index.html 에 있고 그림은 여기서 채운다. 같은 아이콘이
   화면마다 있으므로(홈 버튼만 5개) data-icon 한 속성으로 묶었다. */
for (const b of document.querySelectorAll('[data-icon]')) {
  const n = b.dataset.icon;
  const svg = (n === 'prev' || n === 'next') ? arrow(n, { color: TRAY })
                                             : icon(n, { color: TRAY });
  b.insertAdjacentHTML('afterbegin', svg);
}

/* ── 손잡이 ──────────────────────────────────────────────
   아이는 손바닥을 화면에 얹고 그린다. 쥐는 손 쪽에 버튼이 있으면
   손이 버튼을 덮고, 얹을 자리도 없다. 그래서 버튼을 **반대쪽**으로
   몰고 남는 쪽을 손 쉼터로 비운다 (.palm). */
const HAND_KEY = 'haichu.hand';
const hand = () => localStorage.getItem(HAND_KEY) === 'left' ? 'left' : 'right';
function applyHand() {
  document.body.dataset.hand = hand();
  for (const c of document.querySelectorAll('.hand-card'))
    c.classList.toggle('is-on', c.dataset.hand === hand());
}
/* 설명은 "손을 얹는 쪽" 으로 말한다. 홈과 그리는 화면의 버튼 위치가
   서로 반대라 "버튼이 왼쪽으로 가요" 라고 하면 한쪽은 거짓말이 된다. */
for (const [id, nm, desc] of [['hand-left', '왼손', '왼쪽에 손을 얹어요'],
                              ['hand-right', '오른손', '오른쪽에 손을 얹어요']]) {
  $(id).innerHTML = icon('hand', { size: 52, sw: 3 }) +
                    `<span class="nm">${nm}</span><span class="desc">${desc}</span>`;
  $(id).addEventListener('click', () => {
    localStorage.setItem(HAND_KEY, $(id).dataset.hand);
    applyHand();
    sfx.tap();
  });
}
applyHand();

/* ── 읽어 주는 말 ─────────────────────────────────────────
   숫자·알파벳을 한글/영어 중 무엇으로 읽을지 (core/opts.js 의 sayLang).
   고르면 그 말로 견본("일"/"One" · "에이"/"A")을 바로 읽어 준다 —
   click 안이라 iOS 에서도 난다. */
function paintSay() {
  for (const b of document.querySelectorAll('.say-btn'))
    b.classList.toggle('is-on', sayLang(b.dataset.say) === b.dataset.v);
}
for (const b of document.querySelectorAll('.say-btn')) {
  b.addEventListener('click', () => {
    setSayLang(b.dataset.say, b.dataset.v);
    paintSay();
    if (b.dataset.say === 'num') sayNumber(1); else sayLetter('A');
  });
}
paintSay();

/* 설정 스위치 — 카드에 data-opt="<id>" 만 달면 여기서 전부 배선한다.
   (숨김 활동 보이기 · 미로 자석 · 영상/노래의 자동재생·반복·한 번만)
   값과 기본값은 core/opts.js 에 있고, 배타적인 짝(반복 ↔ 한 번만)은
   setOpt 이 알아서 상대를 꺼 준다 — 그래서 바뀐 카드를 다시 칠한다. */
function paintOpt(id) {
  const b = $('opt-' + id);
  if (!b) return;
  b.classList.toggle('is-on', optOn(id));
  b.setAttribute('aria-pressed', String(optOn(id)));
}
for (const card of document.querySelectorAll('[data-opt]')) {
  const id = card.dataset.opt;
  card.addEventListener('click', () => {
    for (const k of toggleOpt(id)) paintOpt(k);
    if (id === 'media') buildHome();     // 카드 둘이 함께 나타나거나 사라진다
    // 그 화면이 곧바로 다시 그리게 알린다 (지금 쓰는 곳은 없다 — 화면 안 토글용 고리)
    document.dispatchEvent(new CustomEvent('haichu:opt', { detail: id }));
    sfx.tap();
  });
}
for (const id of OPT_IDS) paintOpt(id);

/* 홈에 나올 놀이 — 설정 시트에 놀이마다 칩 하나. 누르면 켜고 끈다.
   숨김 활동(영상·노래)은 위의 "미디어 보기" 가 따로 맡는다.
   전부 꺼도 된다 — "전체 끄고 몇 개만 고르기" 가 이 화면의 흔한 쓰임새다.
   그 사이 홈이 비면 홈이 "설정에서 놀이를 켜 주세요" 라고 알린다. */
const PICKABLE = ACTIVITIES.filter(a => !a.hidden && a.ready);
/* 나이 구획(AGES) — 구획마다 제목 줄(나이 · 한 줄 설명 · 그 나이 스위치) + 칩 격자.
   나이 스위치도 전체 선택과 같은 규칙이다: 그 구획이 다 켜져 있을 때만 켜짐,
   누르면 다 켜져 있으면 다 끄고 아니면 다 켠다. 세 살이면 4세·5세를 끄면 된다. */
const LAST_AGE = AGES[AGES.length - 1].age;
const ageOf = (a) => AGES.some(G => G.age === a.age) ? a.age : LAST_AGE;
const inAge = (age) => PICKABLE.filter(a => ageOf(a) === age);
const ageAllOn = (age) => inAge(age).every(a => actOn(a.id));
function buildActPick() {
  const wrap = $('act-pick');
  wrap.innerHTML = '';
  for (const G of AGES) {
    const items = inAge(G.age);
    if (!items.length) continue;

    const head = document.createElement('div');
    head.className = 'act-age';
    head.innerHTML = `<span class="nm">${G.title}</span><span class="desc">${G.hint}</span>`;
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'panel-mini';
    sw.dataset.age = G.age;
    sw.setAttribute('aria-label', `${G.title} 놀이 모두 켜기`);
    sw.innerHTML = '<span class="switch" aria-hidden="true"><i></i></span>';
    sw.addEventListener('click', () => {
      const on = !ageAllOn(G.age);
      for (const a of items) setActOn(a.id, on);
      sfx.tap();
      toast(on ? `${G.title} 놀이를 켰어요` : `${G.title} 놀이를 껐어요`);
      buildActPick();
      buildHome();
    });
    head.appendChild(sw);

    const grid = document.createElement('div');
    grid.className = 'act-pick';
    for (const a of items) {
      const g = GROUPS.find(x => x.id === a.group);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'act-chip' + (actOn(a.id) ? ' is-on' : '');
      b.setAttribute('aria-pressed', String(actOn(a.id)));
      b.innerHTML = `<span class="tile" style="background:${g.tint}">${(ACT_ICON[a.id] || ACT_ICON.sort)(g.stroke)}</span>` +
                    `<span class="nm">${a.name}</span>`;
      b.addEventListener('click', () => {
        const on = !actOn(a.id);
        setActOn(a.id, on);
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
        toast(on ? `${a.name} — 홈에 나와요` : `${a.name} — 홈에서 숨겼어요`);
        sfx.tap();
        buildHome();
        paintActAll();
      });
      grid.appendChild(b);
    }
    wrap.append(head, grid);
  }
  paintActAll();
}
/* 전체 선택 — 켜고 끄는 스위치. 다 켜져 있을 때만 켜짐으로 보이고,
   누르면 다 켜져 있으면 다 끄고, 하나라도 꺼져 있으면 다 켠다.
   나이 스위치들도 여기서 같이 칠한다 (칩 하나를 눌러도 제 구획 스위치가 따라 바뀐다). */
const allActOn = () => PICKABLE.every(a => actOn(a.id));
function paintActAll() {
  const b = $('btn-act-all');
  b.classList.toggle('is-on', allActOn());
  b.setAttribute('aria-pressed', String(allActOn()));
  for (const sw of $('act-pick').querySelectorAll('[data-age]')) {
    const on = ageAllOn(Number(sw.dataset.age));
    sw.classList.toggle('is-on', on);
    sw.setAttribute('aria-pressed', String(on));
  }
}
$('btn-act-all').addEventListener('click', () => {
  const on = !allActOn();
  for (const a of PICKABLE) setActOn(a.id, on);
  sfx.tap();
  toast(on ? '놀이를 모두 켰어요' : '놀이를 모두 껐어요 — 보여 줄 놀이를 골라 주세요');
  buildActPick();
  buildHome();
});
buildActPick();

function openSettings() {
  sfx.tap();
  restoreToken();                    // 하이츄 플레이어에서 막 로그인했을 수도 있다
  prepareLogin();                    // 로그인 팝업은 클릭 안에서 바로 열어야 해서 미리 읽어 둔다
  paintAccount();
  $('sheet-settings').hidden = false;
}
$('btn-settings').addEventListener('click', openSettings);

/* ── 구글 계정 (core/sync.js) ─────────────────────────────
   하이츄 플레이어와 같은 계정·같은 토큰. 로그인하면 별·설정·그림을
   드라이브로 맞춘다. 상태가 바뀔 때마다 카드를 다시 칠한다. */
let syncStatus = { kind: 'off', text: '' };
function paintAccount() {
  const on = loggedIn(), p = account();
  $('acct-card').classList.toggle('is-on', on);
  $('acct-name').textContent = on ? (p?.email || p?.name || '로그인됨') : '로그인 안 함';
  const st = $('acct-status');
  st.textContent = syncStatus.text || (on ? '로그인됨' : '하이츄 플레이어와 같은 계정으로 맞춰요');
  st.classList.toggle('warn', syncStatus.kind === 'warn');
  const pic = $('acct-pic');
  pic.style.backgroundImage = on && p?.picture ? `url("${p.picture}")` : '';
  pic.textContent = on && p?.picture ? '' : '☁️';
  $('btn-acct').textContent = on ? '로그아웃' : '구글 로그인';
  $('btn-sync-now').hidden = !on;
}
onSyncStatus((st) => { syncStatus = st; paintAccount(); });
$('btn-acct').addEventListener('click', () => {
  sfx.tap();
  if (loggedIn()) {
    if (!window.confirm('이 기기에서 로그아웃할까요? 하이츄 플레이어도 같이 로그아웃돼요.' +
                        '\n기록과 그림은 이 기기에 그대로 남아요.')) return;
    logout();
  } else if (!login()) toast('로그인 준비 중이에요 — 잠시 뒤 다시 눌러 주세요');
});
$('btn-sync-now').addEventListener('click', () => { sfx.tap(); syncNow(); });

/* 다른 기기에서 받아 온 것을 화면에 반영한다. 활동 화면들은 들어올 때마다
   기록을 다시 읽으므로, 지금 보이는 홈·설정·갤러리만 다시 그리면 된다. */
document.addEventListener('haichu:synced', (e) => {
  const { kv, stores } = e.detail;
  if (kv) {
    applyHand(); paintSay(); buildHome(); buildActPick(); paintAvatar();
    for (const id of OPT_IDS) paintOpt(id);
  }
  if (stores.has('works') && $('screen-gallery').classList.contains('is-active')) buildGallery();
});
$('btn-settings-close').addEventListener('click', () => { $('sheet-settings').hidden = true; });
// 패널 바깥을 누르면 닫힌다
$('sheet-settings').addEventListener('click', (e) => {
  if (e.target.id === 'sheet-settings') $('sheet-settings').hidden = true;
});
paintSoundBtn();
$('btn-sound').addEventListener('click', () => {
  setMuted(!isMuted());
  paintSoundBtn();
  if (!isMuted()) { unlock(); sfx.tap(); }
});

$('btn-gallery').addEventListener('click', () => { sfx.tap(); show('gallery'); buildGallery(); });
$('btn-gallery-back').addEventListener('click', () => { sfx.tap(); show('home'); });

// iOS 는 사용자 제스처 안에서만 오디오를 켤 수 있다
window.addEventListener('pointerdown', unlock, { once: true });

// 두 손가락 확대/더블탭 확대 차단 (그림 그릴 때 화면이 튀는 걸 막는다)
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());

// 홈화면에 추가 안내 (사파리에서 그냥 열었을 때만)
if (!window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone) {
  $('install-hint').textContent =
    '공유 버튼 → "홈 화면에 추가" 하면 전체 화면 앱처럼 쓸 수 있어요';
}

/* 지금 화면이 어느 버전인지 홈 구석에 찍는다 — "반영된 거야?" 를 눈으로 확인.
   둘을 같이 찍는 이유: **릴리스 번호는 사람이 부르는 이름**(git 태그와 같다)이고,
   **캐시 번호(sw.js)는 파일이 바뀔 때마다 오른다**. 화면이 실제로 새 파일을
   받았는지 가리는 건 뒤엣것이라, 하나로 합치면 오타 하나 고칠 때도 릴리스를
   올려야 하거나(번거롭다) 캐시가 안 바뀌어 옛 화면이 남는다(겪은 함정). */
const APP_VERSION = '1.2.0';
fetch('sw.js').then(r => r.text()).then(t => {
  const m = /VERSION = '([^']+)'/.exec(t);
  const tag = APP_VERSION + (m ? ' · ' + m[1] : '');
  $('install-hint').textContent += ($('install-hint').textContent ? ' · ' : '') + tag;
}).catch(() => {});

/* 음소거 상태로 시작하면 조용한 이유를 화면이 직접 알린다.
   음소거는 **주소(origin)마다 따로 저장된다** — 로컬 서버에선 켜져 있어도
   GitHub Pages 에선 꺼져 있을 수 있다. 실제로 그것 때문에 헤맸다. */
if (isMuted()) toast('소리가 꺼져 있어요 — 오른쪽 위 스피커 버튼을 누르면 켜져요');

/* 소리 진단 — 홈 아래에 오디오 상태를 찍는다. 단, **이상할 때만.**
   아이패드에는 콘솔이 없어서 "왜 조용하지" 를 눈으로 읽을 수 있어야
   기기 문제(무음 스위치)인지 코드 문제(컨텍스트가 안 깨어남)인지 갈린다.
   평소엔 아이 화면에 군더더기라 숨기고, 다음 중 하나라도 걸리면 띄운다.
     · 컨텍스트가 running 이 아니다        → 코드/세션 쪽
     · 샘플레이트가 24000                  → 오염된 세션에서 태어난 컨텍스트
     · 킥에 오류가 붙었다                   → 무음 킥이 못 돌아감
     · 음소거                              → 조용한 이유를 화면이 직접 알린다
   깊이 파야 할 땐 tools/ios-check.html 을 쓴다.
   홈에 있을 때만 갱신하므로 노는 동안은 비용이 없다. */
setInterval(() => {
  if (!$('screen-home').classList.contains('is-active')) return;
  const s = audioState();
  const 이상 = s.음소거 || s.킥오류 !== '없음' || s.킥거부 !== '없음' ||
               s.깨우기거부 !== '없음' ||
               (s.컨텍스트 !== '아직 안 만듦' && s.컨텍스트 !== 'running') ||
               s.샘플레이트 === 24000;
  $('audio-state').textContent = 이상
    ? `🔈 ${s.컨텍스트}·${s.샘플레이트} 킥:${s.킥} 탭:${s.제스처}` +
      (s.킥오류 !== '없음' ? ` 킥오류:${s.킥오류}` : '') +
      (s.킥거부 !== '없음' ? ` 킥거부:${s.킥거부}` : '') +
      (s.깨우기거부 !== '없음' ? ` 깨우기거부:${s.깨우기거부}` : '') +
      (s.음소거 ? ' 🔇음소거' : '')
    : '';
}, 700);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
