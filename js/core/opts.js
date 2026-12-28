/* ============================================================
   core/opts.js — 설정 스위치 한곳 모음
   ------------------------------------------------------------
   부모가 설정(⚙)에서 켜고 끄는 값들이다. 화면마다 localStorage 열쇠를
   따로 들고 있으면 기본값이 어긋나고(어떤 건 기본 켜짐, 어떤 건 꺼짐)
   설정 화면 배선도 화면 수만큼 늘어난다. 여기 한 줄이 스위치 하나다.

     · 열쇠와 기본값이 여기에만 있다 (localStorage 는 문자열 'on'/'off')
     · index.html 의 카드는 data-opt="<id>" 만 달면 main.js 가 배선한다
     · group 이 같은 스위치는 **서로 배타적**이다 — 하나를 켜면 다른 게
       꺼진다. "반복"과 "한 번만"처럼 동시에 참일 수 없는 짝에 쓴다.

   사파리 사생활 모드에서는 localStorage 가 던진다 — 읽기·쓰기를 전부
   감싸서, 저장이 안 되더라도 앱은 기본값으로 멀쩡히 돈다.
   ============================================================ */

const DEF = {
  /* 숨김 활동 — 켜야 홈에 카드가 나온다 (그리기 앱에 영상이 늘 보이면
     아이가 그것만 찾는다. 부모가 열어 주는 자리다).
     영상과 노래는 **스위치 하나로 같이** 열린다 — 부모에게는 "미디어를
     보여 줄까 말까" 한 가지 결정이고, 설정에 스위치가 둘로 늘어날 만큼
     따로 쓰이지 않는다. legacy 는 예전에 따로 쓰던 열쇠 — 한쪽이라도
     켜 두었으면 그대로 켜진 것으로 읽는다(아이패드에 남아 있는 값). */
  media:     { key: 'haichu.media',     def: false,
               legacy: ['haichu.video', 'haichu.music'] },

  /* 미로 자석 — 기본 켜짐(예전부터의 동작). 끄면 지나간 길이 그대로
     남고, 막다른 길에서 펜을 떼면 삐빅 + ✗ 로 알려 준다. */
  magnet:    { key: 'haichu.magnet',    def: true },

  /* 기억해서 쓰기 — 기본 꺼짐. 켜면 한글·숫자·영어·이름 쓰기에서 판을 열 때마다
     무작위로(절반쯤) 따라 쓸 길이 보일 듯 말 듯 흐려진다. 길이 늘 또렷하면 아이가
     글자 모양을 떠올리지 않고 길만 덧칠한다 — 가끔 흐려야 "ㄱ 이 어떻게 생겼더라" 를
     먼저 떠올린다. 판정은 그대로다 (trace/index.js 의 faint). */
  recall:    { key: 'haichu.recall',    def: false },

  /* 노래 듣기의 재생 방식
     auto  들어가면 마지막에 듣던 곡을 바로 튼다 (기본은 안 튼다 —
           고르는 것부터가 이 화면의 일이다)
     loop  끝나면 같은 곡을 다시
     once  끝나면 멈춘다 (다음으로 안 넘어간다)
     loop·once 를 둘 다 끄면 다음 곡으로 이어진다.
     (영상 보기는 하이츄 플레이어 링크가 되면서 제 옵션이 없어졌다) */
  musicAuto: { key: 'haichu.musicAuto', def: false },
  musicLoop: { key: 'haichu.musicLoop', def: false, group: 'musicEnd' },
  musicOnce: { key: 'haichu.musicOnce', def: false, group: 'musicEnd' }
};

export const OPT_IDS = Object.keys(DEF);

/* ── 읽어 주는 말 ──────────────────────────────────────────
   숫자(num)와 알파벳(abc)을 한글('ko')로 읽을지 영어('en')로 읽을지.
   켜고 끄는 값이 아니라 둘 중 하나라 DEF 밖에 둔다. 기본값은 예전 동작 —
   숫자는 한글("칠"), 알파벳은 영어("A"). haichu.* 열쇠라 계정으로 동기화된다. */
const SAY = { num: { key: 'haichu.sayNum', def: 'ko' }, abc: { key: 'haichu.sayAbc', def: 'en' } };
export function sayLang(kind) {
  const o = SAY[kind];
  if (!o) return 'ko';
  let v = null;
  try { v = localStorage.getItem(o.key); } catch { /* 사생활 모드 */ }
  return v === 'ko' || v === 'en' ? v : o.def;
}
export function setSayLang(kind, v) {
  if (!SAY[kind] || (v !== 'ko' && v !== 'en')) return;
  try { localStorage.setItem(SAY[kind].key, v); } catch { /* 사생활 모드 */ }
}

/** 이 스위치가 켜져 있나 (모르는 id 면 꺼짐) */
export function optOn(id) {
  const o = DEF[id];
  if (!o) return false;
  let v = null;
  try {
    v = localStorage.getItem(o.key);
    // 아직 이 열쇠로 정한 적이 없으면 예전 열쇠를 본다 (한쪽이라도 켜져 있었나)
    if (v === null && o.legacy) v = o.legacy.some(k => localStorage.getItem(k) === 'on') ? 'on' : null;
  } catch { /* 사생활 모드 */ }
  return v === null ? o.def : v === 'on';
}

/**
 * 스위치를 켜고 끈다. 같은 group 의 다른 스위치는 자동으로 꺼진다.
 * @returns 값이 실제로 바뀐 id 들 (화면을 다시 그릴 만큼만 갱신하려고)
 */
export function setOpt(id, on) {
  const o = DEF[id];
  if (!o) return [];
  const changed = [];
  const put = (k, v) => { try { localStorage.setItem(DEF[k].key, v ? 'on' : 'off'); } catch { /* 사생활 모드 */ } };
  if (optOn(id) !== on) { put(id, on); changed.push(id); }
  if (on && o.group) {
    for (const k of OPT_IDS)
      if (k !== id && DEF[k].group === o.group && optOn(k)) { put(k, false); changed.push(k); }
  }
  return changed;
}

/** 눌렀을 때 뒤집기 — 설정 카드가 이것만 쓴다 */
export const toggleOpt = (id) => setOpt(id, !optOn(id));

/* ── 홈에 나올 놀이 ────────────────────────────────────────
   부모가 설정에서 놀이를 하나씩 끌 수 있다 (아직 어려운 것, 질린 것,
   지금은 안 시키고 싶은 것). 놀이가 열여섯이라 스위치를 DEF 에 하나씩
   두지 않고 **끈 것만** 목록 하나에 적는다 — 기본은 전부 켜짐이고,
   새 놀이를 추가하면 저절로 켜진 채로 나온다.
   끄는 건 홈 카드만 숨긴다. 모은 별·그림·진행 기록은 그대로다. */
const OFF_KEY = 'haichu.off';
function offList() {
  try { const v = JSON.parse(localStorage.getItem(OFF_KEY) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
/** 이 놀이가 홈에 나오나 */
export const actOn = (id) => !offList().includes(id);
/** 놀이를 홈에 보이게/숨기게 */
export function setActOn(id, on) {
  const off = new Set(offList());
  if (on) off.delete(id); else off.add(id);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* 사생활 모드 */ }
}

/* ── 별 기록 읽기 ─────────────────────────────────────────
   끝낸 단계 목록(…Done = id 배열 JSON)을 Set 으로. 화면마다 JSON.parse 를 그대로
   불렀는데, 값이 한 번 깨지면(반쯤 쓰인 값 · 동기화로 받은 이상한 값) 그 화면이
   예외로 멈춘다 — 모양 분류는 화면을 준비할 때 읽어서 앱 시작까지 막을 수 있다.
   깨졌으면 빈 기록으로 시작한다 (아이패드엔 콘솔이 없어 원인도 못 찾는다). */
export function readDone(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch { return new Set(); }
}

/* ── 이름 쓰기에 나올 사람 ───────────────────────────────
   이름 쓰기 화면 오른쪽 위 ⚙ 에서 사람마다 켜고 끈다. 끈 사람은 칩·사진·이름·
   따라 쓰기 판에 아예 안 나온다. 놀이 켜기와 같은 요령으로 **끈 사람만** 이름으로
   적는다(haichu.namesOff) — 가족을 새로 넣으면 따로 할 일 없이 켜진 채로 나온다.
   별·진행 기록은 그대로 남는다. */
const NAMES_OFF = 'haichu.namesOff';
function namesOff() {
  try { const v = JSON.parse(localStorage.getItem(NAMES_OFF) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
/** 이 사람이 이름 쓰기에 나오나 */
export const nameOn = (name) => !namesOff().includes(name);
/** 사람을 이름 쓰기에 보이게/숨기게 */
export function setNameOn(name, on) {
  const off = new Set(namesOff());
  if (on) off.delete(name); else off.add(name);
  try { localStorage.setItem(NAMES_OFF, JSON.stringify([...off])); } catch { /* 사생활 모드 */ }
}
