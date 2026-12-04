/* ============================================================
   store.js — IndexedDB 저장소
     works   : 갤러리에 저장한 완성작 (Blob)
     photos  : 퍼즐로 만들 내 사진 (줄여서 저장한 JPEG Blob)
     linework: 색칠용으로 외곽선만 딴 내 사진 (투명 PNG Blob)
     drafts  : 그리다 만 그림. 페이지별 1개, 앱을 껐다 켜도 이어서 색칠
   ============================================================ */

const DB = 'ainori';
const VER = 3;          // v2: photos(퍼즐용 사진) · v3: linework(색칠용 외곽선)
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const rq = indexedDB.open(DB, VER);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if (!db.objectStoreNames.contains('works'))
        db.createObjectStore('works', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('drafts'))
        db.createObjectStore('drafts', { keyPath: 'pageId' });
      if (!db.objectStoreNames.contains('photos'))
        db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('linework'))
        db.createObjectStore('linework', { keyPath: 'id', autoIncrement: true });
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    try { out = fn(s); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
    t.onerror = () => rej(t.error);
  });
}

/* ── 동기화 고리 (core/sync.js) ─────────────────────────────
   기기끼리 그림을 맞추려면 기록마다 **기기와 상관없는 이름(uid)** 이 있어야 한다
   (id 는 기기마다 1·2·3… 으로 매겨져 겹친다). 지운 것은 "묘비"(DEAD_KEY)에 적어
   두어 다른 기기에서도 지워지게 한다 — 안 그러면 다음 동기화 때 되살아난다. */
const DEAD_KEY = 'haichu.sync.dead';
const listeners = new Set();
/** 저장소가 바뀌면 불린다 (store 이름) — 동기화가 쓴다 */
export const onStoreChange = (fn) => { listeners.add(fn); };
const changed = (name) => { for (const f of listeners) { try { f(name); } catch { /* 듣는 쪽 오류는 무시 */ } } };
export const newUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
function bury(key) {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(DEAD_KEY)) || {}; } catch { /* 깨졌으면 새로 */ }
  d[key] = Date.now();
  localStorage.setItem(DEAD_KEY, JSON.stringify(d));
}

/** 그림 저장소 (works · photos · linework) — 더하기 · 모두 · 지우기 */
function blobStore(name) {
  return {
    async add(blob, extra = {}) {
      const id = await tx(name, 'readwrite', s => s.add({ blob, ...extra, uid: newUid(), at: Date.now() }));
      changed(name);
      return id;
    },
    all: () => tx(name, 'readonly', s => s.getAll()),
    async del(id) {
      const rec = await tx(name, 'readonly', s => s.get(id));
      await tx(name, 'readwrite', s => s.delete(id));
      if (rec?.uid) bury(`${name}/${rec.uid}`);
      changed(name);
    }
  };
}

const W = blobStore('works');
export const works = { ...W, add: (blob, pageId) => W.add(blob, { pageId }) };
export const photos = blobStore('photos');
export const linework = blobStore('linework');

export const drafts = {
  async put(pageId, blob) {
    await tx('drafts', 'readwrite', s => s.put({ pageId, blob, at: Date.now() }));
    changed('drafts');
  },
  get: (pageId) => tx('drafts', 'readonly', s => s.get(pageId)),
  async del(pageId) {
    await tx('drafts', 'readwrite', s => s.delete(pageId));
    // 내 사진 밑그림(lw…)의 초안은 그 사진이 지워질 때 같이 간다 — 사진의 묘비로 충분하다
    if (!String(pageId).startsWith('lw')) bury(`drafts/${pageId}`);
    changed('drafts');
  }
};

/** 동기화 전용 — 알림·묘비 없이 그대로 읽고 쓴다 (받아 온 것을 다시 올리지 않게) */
export const raw = {
  all: (name) => tx(name, 'readonly', s => s.getAll()),
  put: (name, rec) => tx(name, 'readwrite', s => s.put(rec)),
  del: (name, key) => tx(name, 'readwrite', s => s.delete(key))
};
