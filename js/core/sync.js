/* ============================================================
   core/sync.js — 구글 로그인 + 드라이브 동기화
   ------------------------------------------------------------
   하이츄 플레이어(/kids/)와 **같은 구글 계정**을 쓴다. 두 앱이 같은 주소
   (stepersjmj-hash.github.io)에 있어서 kids 의 Cloud 프로젝트(kids-player)
   웹 클라이언트를 그대로 쓰고, 토큰도 같은 열쇠(home-playlist-gtoken)에 둔다
   — 같은 브라우저면 한쪽에서 로그인하면 다른 쪽도 로그인돼 있다.
   범위도 kids 와 똑같이 맞춘다 (다르면 서로의 토큰이 권한 모자람으로 깨진다).

   저장 위치는 드라이브의 **앱 전용 폴더(appDataFolder)** — 사용자 드라이브
   화면엔 안 보이고, kids 재생목록 파일과도 따로다.
     haichu-sync.json      { v, updatedAt, kv:{열쇠:{v,t}}, files:{"store/uid":{id,at,meta}|{del}} }
     haichu-<store>-<uid>  그림 하나 = 파일 하나 (works·photos·linework·drafts)

   맞추는 법 — 기준(base) 없이 항목마다 시각으로 가른다:
   · 진행 기록(localStorage): 열쇠마다 마지막으로 쓴 시각(KVT_KEY)을 적어 두고
     늦게 쓴 쪽이 이긴다. 단 별 기록(…Done = 끝낸 단계 목록)은 **합집합** —
     두 기기에서 따로 모은 별이 둘 다 남아야 한다.
   · 그림(works·photos·linework): 한 번 만들면 안 바뀌므로 있으면 올리고,
     없으면 받고, 묘비(지운 표시)가 있으면 양쪽에서 지운다.
   · 그리다 만 그림(drafts): 늦게 저장한 쪽이 이긴다.
   · 내 사진 밑그림의 초안은 페이지 id 가 'lw<기기 id>' 라 기기마다 다르다 —
     드라이브에는 'lw:<uid>' 로 바꿔 적고, 받을 때 이 기기의 id 로 되돌린다.

   로그인(GIS 토큰)은 한 시간짜리다. 새로 받으려면 버튼을 눌러야 한다
   (팝업이라 클릭 안에서만 열린다) — kids 와 같은 한계다.
   ============================================================ */

import { raw, onStoreChange, newUid } from './store.js';

const CLIENT_ID = '1096780537185-l0sv1gm1j2b0hvnu401ttnm274lun102.apps.googleusercontent.com';
const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.file ' +
              'https://www.googleapis.com/auth/drive.appdata';
const TOKEN_KEY = 'home-playlist-gtoken';        // kids 와 같은 열쇠 = 같은 로그인
const PROFILE_KEY = 'home-playlist-gprofile';
const KVT_KEY = 'haichu.sync.kvt';                // 열쇠마다 마지막으로 쓴 시각
const DEAD_KEY = 'haichu.sync.dead';              // 지운 그림 (store.js 가 적는다)
const STATE_NAME = 'haichu-sync.json';
const API = 'https://www.googleapis.com';
const STORES = ['works', 'photos', 'linework', 'drafts'];   // 이 순서 — 초안보다 밑그림을 먼저 받는다
const MIME = { works: 'image/png', photos: 'image/jpeg', linework: 'image/png', drafts: 'image/png' };

/* ── 어떤 열쇠를 맞추나 ───────────────────────────────────
   별(…Done)·하던 단계(…Done:at)·haichu.* 설정. 기기에만 의미 있는 것
   (소리 끄기 sfx · 마지막 색칠 그림 · 마지막에 들은 곡 · 아바타 초안)과
   동기화 자신의 기록은 뺀다. kids 의 열쇠(home-playlist-*)는 건드리지 않는다. */
const NOSYNC = new Set(['haichu.avatarDraft', 'haichu.musicAt']);
export const syncedKey = (k) =>
  /Done(:at)?$/.test(k) || k === 'sortAt' ||
  (k.startsWith('haichu.') && !k.startsWith('haichu.sync') && !NOSYNC.has(k));
const isSet = (k) => /Done$/.test(k);

const ls = window.localStorage;
const readJSON = (k, d = null) => { try { return JSON.parse(ls.getItem(k)) ?? d; } catch { return d; } };

/* ── 쓴 시각 찍기 ─────────────────────────────────────────
   화면마다 localStorage.setItem 을 그대로 부르므로, 여기서 한 번 감싸 두면
   어느 화면이 무엇을 쓰든 시각이 남는다. 값이 그대로면 찍지 않는다
   (단계를 열 때마다 :at 을 같은 값으로 다시 쓴다). */
const rawSet = Storage.prototype.setItem;
const rawRemove = Storage.prototype.removeItem;
let kvt = readJSON(KVT_KEY, {});
const saveKvt = () => rawSet.call(ls, KVT_KEY, JSON.stringify(kvt));
Storage.prototype.setItem = function (k, v) {
  const watch = this === ls && syncedKey(k) && ls.getItem(k) !== String(v);
  rawSet.call(this, k, v);
  if (watch) { kvt[k] = Date.now(); saveKvt(); kick(5000); }
};
Storage.prototype.removeItem = function (k) {
  const watch = this === ls && syncedKey(k) && ls.getItem(k) !== null;
  rawRemove.call(this, k);
  if (watch) { kvt[k] = Date.now(); saveKvt(); kick(5000); }
};

/* ── 상태 알림 (설정 시트가 듣는다) ─────────────────────── */
let token = null, exp = 0, profile = null;
let status = { kind: 'off', text: '' };
const statusFns = new Set();
export const onSyncStatus = (fn) => { statusFns.add(fn); fn(status); };
function setStatus(kind, text) {
  status = { kind, text };
  for (const f of statusFns) { try { f(status); } catch { /* 무시 */ } }
}
export const loggedIn = () => !!token && Date.now() < exp;
export const account = () => (loggedIn() ? profile : null);

/** localStorage 의 토큰을 다시 읽는다 — kids 에서 로그인했을 수도 있다 */
export function restoreToken() {
  const o = readJSON(TOKEN_KEY);
  if (o && o.exp > Date.now()) {
    const fresh = o.t !== token;
    token = o.t; exp = o.exp; profile = readJSON(PROFILE_KEY);
    if (fresh) setStatus('ok', '로그인됨');
    return true;
  }
  if (token) expire();
  return false;
}
function expire() {
  // 끝난 토큰은 지운다 — 단 그사이 하이츄 플레이어가 새로 받아 둔 것이면 그대로 둔다
  const o = readJSON(TOKEN_KEY);
  if (o && (o.t === token || o.exp <= Date.now())) { try { rawRemove.call(ls, TOKEN_KEY); } catch { /* 무시 */ } }
  token = null; exp = 0;
  setStatus('warn', '로그인 시간이 끝났어요 — 다시 로그인해 주세요');
}

/* ── 구글 로그인 (GIS 토큰 클라이언트) ─────────────────────
   requestAccessToken 은 클릭 안에서 바로 불러야 팝업이 안 막힌다 →
   설정 시트를 열 때 미리 읽어 둔다(prepareLogin). */
let client = null, gisP = null;
export function prepareLogin() {
  if (gisP) return gisP;
  gisP = new Promise((res) => {
    const t = document.createElement('script');
    t.src = 'https://accounts.google.com/gsi/client';
    t.async = true;
    t.onload = () => {
      try {
        client = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          include_granted_scopes: false,     // kids 와 같은 이유 (예전 권한이 섞여 invalid_request)
          scope: SCOPE,
          callback: onToken
        });
      } catch { /* 로그인 없이도 앱은 돈다 */ }
      res(!!client);
    };
    t.onerror = () => { gisP = null; res(false); };   // 오프라인 — 다음에 다시
    document.head.appendChild(t);
  });
  return gisP;
}

async function onToken(r) {
  if (r.error) { setStatus('warn', '로그인하지 못했어요 (' + r.error + ')'); return; }
  token = r.access_token;
  exp = Date.now() + (r.expires_in - 60) * 1000;
  try { ls.setItem(TOKEN_KEY, JSON.stringify({ t: token, exp })); } catch { /* 저장 못 해도 이 화면에선 된다 */ }
  if (!google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.appdata')) {
    setStatus('warn', '드라이브 권한을 허용해야 맞출 수 있어요 — 다시 로그인해서 체크해 주세요');
    return;
  }
  setStatus('ok', '로그인됨');
  await loadProfile();
  syncNow();
}

async function loadProfile() {
  try {
    const r = await fetch(API + '/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) return;
    const u = await r.json();
    profile = { name: u.name, email: u.email, picture: u.picture };
    ls.setItem(PROFILE_KEY, JSON.stringify(profile));
    setStatus(status.kind, status.text);          // 이름·사진을 다시 그리게
  } catch { /* 이름 없이도 동기화는 된다 */ }
}

/** 로그인 — 클릭 핸들러에서 바로 부를 것. 준비가 덜 됐으면 false */
export function login() {
  if (!client) { prepareLogin(); return false; }
  client.requestAccessToken();
  return true;
}
/** 로그아웃 = 이 브라우저에서 토큰만 잊는다 (kids 도 같이 로그아웃된다 — 같은 토큰).
    기록과 그림은 기기에 그대로 남는다. */
export function logout() {
  token = null; exp = 0; profile = null;
  clearTimeout(timer);
  try { ls.removeItem(TOKEN_KEY); ls.removeItem(PROFILE_KEY); } catch { /* 무시 */ }
  setStatus('off', '로그아웃했어요 — 기록과 그림은 이 기기에 남아 있어요');
}

/* ── 드라이브 ─────────────────────────────────────────── */
async function drive(path, opt = {}) {
  const r = await fetch(API + path, { ...opt, headers: { Authorization: 'Bearer ' + token, ...(opt.headers || {}) } });
  if (r.status === 401) { expire(); throw new Error('expired'); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error?.message || 'HTTP ' + r.status);
  }
  return r;
}
let stateId = null;
async function findFile(name) {
  const q = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${name}' and trashed=false`,
                                  orderBy: 'modifiedTime desc', fields: 'files(id)' });
  return (await (await drive('/drive/v3/files?' + q)).json()).files?.[0]?.id || null;
}
async function readState() {
  stateId = stateId || await findFile(STATE_NAME);
  if (!stateId) return null;
  try { return await (await drive(`/drive/v3/files/${stateId}?alt=media`)).json(); }
  catch (e) { if (/expired/.test(e.message)) throw e; stateId = null; return null; }   // 지워졌거나 깨졌다
}
async function upload(name, blob, type, id) {
  if (id) {
    await drive(`/upload/drive/v3/files/${id}?uploadType=media`,
                { method: 'PATCH', headers: { 'Content-Type': type }, body: blob });
    return id;
  }
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({ name, parents: ['appDataFolder'], mimeType: type })],
                                 { type: 'application/json' }));
  fd.append('file', new Blob([blob], { type }));
  return (await (await drive('/upload/drive/v3/files?uploadType=multipart&fields=id',
                             { method: 'POST', body: fd })).json()).id;
}
async function writeState(data) {
  stateId = await upload(STATE_NAME, JSON.stringify(data), 'application/json', stateId);
}
const download = async (id, type) => new Blob([await (await drive(`/drive/v3/files/${id}?alt=media`)).blob()], { type });
async function removeFile(id) {
  try { await drive(`/drive/v3/files/${id}`, { method: 'DELETE' }); }
  catch (e) { if (/expired/.test(e.message)) throw e; /* 이미 없으면 그만 */ }
}

/* ── 맞추기 ───────────────────────────────────────────── */
function unionList(a, b) {
  const pa = (() => { try { return JSON.parse(a) || []; } catch { return []; } })();
  const pb = (() => { try { return JSON.parse(b) || []; } catch { return []; } })();
  return JSON.stringify([...new Set([...pa, ...pb])]);
}

function mergeKv(R, res) {
  const keys = new Set(Object.keys(R.kv));
  for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (syncedKey(k)) keys.add(k); }
  for (const k of Object.keys(kvt)) keys.add(k);
  let dirty = false;
  for (const k of keys) {
    if (!syncedKey(k)) continue;
    const lv = ls.getItem(k), lt = kvt[k] || 0, r = R.kv[k];
    let v, t;
    if (!r) { if (lv === null && !lt) continue; v = lv; t = lt; }
    else if (isSet(k)) { v = (lv === null && r.v === null) ? null : unionList(lv, r.v); t = Math.max(lt, r.t || 0); }
    else if (lt > (r.t || 0)) { v = lv; t = lt; }
    else { v = r.v; t = r.t || 0; }
    if (!r || r.v !== v || r.t !== t) { R.kv[k] = { v, t }; dirty = true; }
    if (lv !== v) {
      if (v === null) rawRemove.call(ls, k); else rawSet.call(ls, k, v);
      res.kv = true;
    }
    kvt[k] = t;
  }
  saveKvt();
  return dirty;
}

async function mergeFiles(R, res, progress) {
  const dead = readJSON(DEAD_KEY, {});
  let dirty = false;
  let lw = new Map(), lwId = new Map();        // linework 기기 id ↔ uid
  const draftKey = (pid) => {
    const m = /^lw(\d+)$/.exec(pid);
    if (!m) return 'drafts/' + pid;
    const u = lw.get(+m[1]);
    return u ? 'drafts/lw:' + u : null;
  };
  const localPid = (key) => {
    const pid = key.slice('drafts/'.length);
    if (!pid.startsWith('lw:')) return pid;
    const id = lwId.get(pid.slice(3));
    return id == null ? null : 'lw' + id;
  };

  for (const s of STORES) {
    const recs = await raw.all(s);
    if (s !== 'drafts') {
      for (const rec of recs) if (!rec.uid) { rec.uid = newUid(); await raw.put(s, rec); }   // 동기화 전에 만든 그림
    }
    if (s === 'drafts') {
      const lws = await raw.all('linework');
      lw = new Map(lws.map(r => [r.id, r.uid]));
      lwId = new Map(lws.map(r => [r.uid, r.id]));
    }
    const local = new Map();
    for (const rec of recs) {
      const k = s === 'drafts' ? draftKey(rec.pageId) : `${s}/${rec.uid}`;
      if (k) local.set(k, rec);
    }
    const keys = new Set([...local.keys(),
                          ...Object.keys(R.files).filter(k => k.startsWith(s + '/')),
                          ...Object.keys(dead).filter(k => k.startsWith(s + '/'))]);
    const fname = (k) => 'haichu-' + k.replace(/[^\w:.-]+/g, '-');

    for (const k of keys) {
      const L = local.get(k), F = R.files[k], D = dead[k];
      if (L) {
        const lat = L.at || 0;
        if (F?.del && !(s === 'drafts' && lat > F.del)) {           // 다른 기기에서 지웠다
          await raw.del(s, s === 'drafts' ? L.pageId : L.id);
          res.stores.add(s);
        } else if (!F || F.del) {                                    // 처음 올린다
          progress('올리는 중');
          // 받는 쪽이 그대로 되살릴 덧붙임 — 완성작의 그림 id · 내 밑그림이 도안인지(kind:'sketch')
          const meta = s === 'works' ? { pageId: L.pageId } : s === 'linework' && L.kind ? { kind: L.kind } : {};
          R.files[k] = { id: await upload(fname(k), L.blob, L.blob.type || MIME[s]), at: lat, meta };
          dirty = true;
        } else if (s === 'drafts' && lat > (F.at || 0)) {            // 이 기기에서 더 그렸다
          progress('올리는 중');
          await upload(fname(k), L.blob, L.blob.type || MIME[s], F.id);
          F.at = lat; dirty = true;
        } else if (s === 'drafts' && (F.at || 0) > lat) {            // 다른 기기에서 더 그렸다
          progress('받는 중');
          await raw.put(s, { pageId: L.pageId, blob: await download(F.id, MIME[s]), at: F.at });
          res.stores.add(s);
        }
      } else if (F && !F.del) {
        if (D && D >= (F.at || 0)) {                                 // 이 기기에서 지웠다
          await removeFile(F.id);
          R.files[k] = { del: D }; dirty = true;
        } else {                                                     // 다른 기기에서 생겼다
          const blob = () => download(F.id, MIME[s]);
          if (s === 'drafts') {
            const pid = localPid(k);
            if (pid == null) continue;                               // 밑그림 사진이 아직/이제 없다
            progress('받는 중');
            await raw.put(s, { pageId: pid, blob: await blob(), at: F.at });
          } else {
            progress('받는 중');
            await raw.put(s, { blob: await blob(), ...(F.meta || {}), uid: k.slice(s.length + 1), at: F.at });
          }
          res.stores.add(s);
        }
      } else if (!F && D) {                                          // 지운 표시만 전한다
        R.files[k] = { del: D }; dirty = true;
      }
    }
  }
  return dirty;
}

async function run() {
  let R = await readState();
  let dirty = !R;
  R = R || {};
  R.v = 1; R.kv = R.kv || {}; R.files = R.files || {};
  const res = { kv: false, stores: new Set() };
  let n = 0;
  const progress = (what) => setStatus('busy', `그림 ${what}… ${++n}`);
  if (mergeKv(R, res)) dirty = true;
  if (await mergeFiles(R, res, progress)) dirty = true;
  if (dirty) { R.updatedAt = Date.now(); await writeState(R); }
  if (res.kv || res.stores.size)
    document.dispatchEvent(new CustomEvent('haichu:synced', { detail: res }));
  return res;
}

let timer = 0, running = null, again = false, lastOk = 0;
/** 잠시 뒤에 맞춘다 (여러 번 불려도 한 번) */
export function kick(ms = 3000) {
  if (!loggedIn()) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, ms);
}
/** 지금 맞춘다 */
export async function syncNow() {
  if (!loggedIn()) return null;
  if (running) { again = true; return running; }
  clearTimeout(timer);
  running = (async () => {
    setStatus('busy', '맞추는 중…');
    try {
      const res = await run();
      lastOk = Date.now();
      const hm = new Date(lastOk).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
      setStatus('ok', `맞췄어요 · ${hm}`);
      return res;
    } catch (e) {
      if (!/expired/.test(e.message)) setStatus('warn', '맞추지 못했어요 — ' + e.message);
      return null;
    }
  })();
  const out = await running;
  running = null;
  if (again) { again = false; kick(1000); }
  return out;
}

/* 그림이 바뀌면 맞춘다. 그리다 만 그림은 그리는 동안 1.5초마다 저장되므로
   오래 기다렸다가 한 번에 올린다. */
onStoreChange((s) => kick(s === 'drafts' ? 20000 : 3000));
// 화면에 돌아오면 + 1분마다 다른 기기에서 바뀐 것을 받아 온다
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  restoreToken();
  syncNow();
});
setInterval(() => {
  if (document.hidden) return;
  if (token && !loggedIn()) { expire(); return; }
  syncNow();
}, 60000);

restoreToken();
if (loggedIn()) kick(1500);
