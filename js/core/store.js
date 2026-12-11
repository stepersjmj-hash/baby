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

/* 열기 — 아이 그림이 여기 있으므로 "한 번 어긋나면 끝" 이 되지 않게 한다.
     · 실패한 열기를 붙잡아 두지 않는다. 예전엔 거절된 dbp 를 계속 돌려줘서
       한 번 실패하면 앱을 다시 띄울 때까지 저장이 전부 죽었다.
     · 다른 탭이 새 판(VER)으로 올리려 하면 비켜 준다(versionchange → close).
       안 비키면 그쪽이 blocked 로 멈춘다.
     · 브라우저가 연결을 끊으면(저장소 정리 · 메모리 압박) 다음 호출이 다시 연다. */
function open() {
  if (dbp) return dbp;
  const p = new Promise((res, rej) => {
    let rq, failed = false;
    const fail = (e) => { failed = true; rej(e); };
    try { rq = indexedDB.open(DB, VER); } catch (e) { fail(e); return; }
    // 옛 판을 쥔 다른 탭이 안 닫는다 — 기다리지 않고 실패로 알린다 (그 탭을 닫으면 다음 호출에 열린다)
    rq.onblocked = () => fail(new Error('저장소가 다른 탭에 잡혀 있어요'));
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
    rq.onsuccess = () => {
      const db = rq.result;
      if (failed) { db.close(); return; }      // blocked 로 이미 포기한 뒤 늦게 열렸다
      const drop = () => { if (dbp === p) dbp = null; };
      db.onversionchange = () => { db.close(); drop(); };
      db.onclose = drop;
      res(db);
    };
    rq.onerror = () => fail(rq.error);
  });
  dbp = p;
  p.catch(() => { if (dbp === p) dbp = null; });
  return p;
}

async function tx(store, mode, fn, retry = true) {
  const db = await open();
  let t;
  try { t = db.transaction(store, mode); }
  catch (e) {
    // 닫힌 연결을 쥐고 있었다(InvalidStateError) — 버리고 한 번만 다시 연다
    dbp = null;
    if (retry && e?.name === 'InvalidStateError') return tx(store, mode, fn, false);
    throw e;
  }
  return new Promise((res, rej) => {
    const s = t.objectStore(store);
    let out;
    try { out = fn(s); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
    // 요청의 오류가 여기로 올라올 때는 t.error 가 아직 비어 있다 — 요청 쪽 오류를 본다
    const why = (ev) => t.error || ev?.target?.error || new Error('저장이 중단됐어요');
    t.onerror = (ev) => rej(why(ev));
    // ★ 용량이 모자라면 error 없이 abort 만 온다 — 안 들으면 이 약속이 영영 안 끝나서
    //   "저장했어요" 도 "못 했어요" 도 안 뜬다
    t.onabort = (ev) => rej(why(ev));
  });
}

/** 용량이 모자라서 난 실패인가 — 화면이 안내말을 고를 때 쓴다 */
export const isFull = (e) => e?.name === 'QuotaExceededError';

/* 저장소를 "알아서 지우지 말 것" 으로 표시해 달라고 브라우저에 청한다.
   안 청하면 공간이 모자랄 때 브라우저가 이 사이트 데이터를 통째로 비울 수 있다
   (사파리 탭으로 쓰면 오래 안 열었을 때도). 들어줄지는 브라우저가 정한다 —
   거절돼도 앱은 그대로 돈다. 무언가를 처음 저장할 때 한 번만 청한다. */
let asked = false;
function keepStorage() {
  if (asked) return;
  asked = true;
  try {
    const st = navigator.storage;
    if (!st?.persist) return;
    Promise.resolve(st.persisted?.())
      .then(on => on || st.persist())
      .catch(() => { /* 못 청해도 그만 */ });
  } catch { /* 무시 */ }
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
      keepStorage();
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
    keepStorage();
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
