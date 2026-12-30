/* ============================================================
   sw.js — 오프라인 캐시
   ------------------------------------------------------------
   앱 파일을 통째로 캐시해서 비행기 안에서도 돌아가게 한다.
   ★ 파일을 추가/수정했으면 VERSION 을 올릴 것. 안 올리면 아이패드가
     예전 캐시를 계속 쓴다 (가장 자주 겪는 함정).
   ============================================================ */

const VERSION = 'v122';
const CACHE = `ainori-${VERSION}`;

/* 콘텐츠 그림 (tools/make-art.mjs 가 받은 Fluent Color SVG) */
const ART = [
  'airplane', 'ant', 'apple', 'ball', 'balloon', 'bear', 'bee', 'bheart', 'bird',
  'blossom', 'boat', 'bone', 'boy', 'bubbles', 'bug', 'bus', 'butterfly', 'cake', 'car',
  'carrot', 'castle', 'cat', 'cheese', 'chestnut', 'chick', 'chipmunk', 'cloud', 'cookie',
  'coral', 'cow', 'crab', 'crown', 'cupcake', 'dino', 'dog', 'donut', 'duck', 'egg',
  'elephant', 'fallen', 'fish', 'fishb', 'flag', 'flower', 'fox', 'frog', 'fullmoon', 'garden',
  'gem', 'gheart', 'gift', 'giraffe', 'girl', 'glow', 'heart', 'helicopter', 'hibiscus',
  'honey', 'horse', 'house', 'hut', 'icecream', 'island', 'juice', 'koala', 'ladybug', 'leaf', 'lemon', 'lion',
  'lollipop', 'man', 'monkey', 'moon', 'mouse', 'nest', 'octopus', 'oldman', 'oldwoman', 'palm',
  'panda', 'parasol', 'pear', 'pencil', 'penguin', 'pheart', 'pig', 'planet', 'popcorn',
  'queen', 'rabbit', 'rocket', 'sandwich', 'santa', 'seedling', 'sheart', 'sheep', 'shell', 'snail',
  'snake', 'snowman', 'star', 'strawberry', 'sun', 'suncloud', 'sunflower', 'taxi',
  'tiger', 'train', 'tree', 'trex', 'tulip', 'umbrella', 'volcano', 'whale', 'woman', 'yarn', 'yheart',
  'zebra'
];

const SHELL = [
  ...ART.map((k) => `./assets/art/${k}.svg`),
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/main.js',
  './js/core/pen.js',
  './js/avatar/index.js',
  './js/avatar/parts.js',
  './js/music/index.js',
  './js/sort/index.js',
  './js/sort/levels.js',
  './js/core/fit.js',
  './js/core/icons.js',
  './js/core/audio.js',
  './js/core/intros.js',
  './js/core/english.js',
  './js/core/opts.js',
  './js/core/crop.js',
  './js/core/store.js',
  './js/core/sync.js',
  './js/core/party.js',
  './js/core/ink.js',
  './js/core/emoji.js',
  './js/core/fluent.js',
  './js/core/art.js',
  './assets/fonts/jua.woff2',
  './assets/coloring/sample-kids.webp',
  './js/vendor/confetti.module.js',
  './js/vendor/perfect-freehand.js',
  './js/coloring/index.js',
  './js/coloring/brushes.js',
  './js/coloring/fill.js',
  './js/coloring/pages.js',
  './js/coloring/sketchpage.js',
  './js/core/trace.js',
  './js/trace/index.js',
  './js/trace/lines.js',
  './js/trace/hangul.js',
  './js/trace/numbers.js',
  './js/trace/english.js',
  './js/trace/names.js',
  './js/trace/maze.js',
  './js/trace/dots.js',
  './js/core/dragdrop.js',
  './js/puzzle/index.js',
  './js/puzzle/pics.js',
  './js/puzzle/cut.js',
  './js/spot/index.js',
  './js/spot/scenes.js',
  './js/spot/judge.js',
  './js/hidden/index.js',
  './js/hidden/scenes.js',
  './js/hidden/objects.js',
  './js/match/index.js',
  './js/match/pics.js',
  './js/count/index.js',
  './js/count/levels.js',
  './js/core/quiz.js',
  './js/core/listen.js',
  './js/phon/index.js',
  './js/phon/levels.js',
  './js/sense/index.js',
  './js/sense/levels.js',
  './js/words/vocab.js',
  './js/words/levels.js',
  './js/words/index.js',
  './js/link/index.js',
  './js/link/levels.js',
  './js/stack/index.js',
  './js/stack/levels.js',
  './js/bond/index.js',
  './js/bond/levels.js',
  './js/pattern/index.js',
  './js/pattern/levels.js',
  './assets/voice/manifest.json',
  './assets/voice/syl/index.json',   // 음절 은행 목록 (클립은 쓸 때 받아 캐시된다)
  './favicon.ico',
  './favicon-96.png',
  './icon.svg',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 네트워크 우선 + 실패하면 캐시.
   캐시 우선으로 하면 코드를 고쳐도 아이패드가 옛날 화면을 계속 보여줘서
   "왜 안 바뀌지?" 로 시간을 버리게 된다. 오프라인은 캐시 폴백으로 충분하다.

   ★ "네트워크 우선" 만으로는 부족하다. 여기서 부르는 fetch() 도 브라우저의
     HTTP 캐시를 먼저 본다 — GitHub Pages 는 `cache-control: max-age=600` 을
     주므로, 그 사이에는 서버에 가지도 않고 옛 파일이 그대로 돌아온다.
     그래서 `cache:'no-cache'` 로 **항상 서버에 물어본다**. 안 바뀐 파일은
     304 로 끝나서 비용이 거의 없고, 바뀐 파일은 반드시 새것을 받는다. */
const netFirst = (req) => {
  try { return fetch(new Request(req, { cache: 'no-cache' })); }
  catch { return fetch(req); }        // Request 재구성이 막힌 환경 폴백
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // iOS 미디어 재생기의 Range 요청은 그대로 네트워크로 보낸다.
  // 206 응답을 cache.put 하면 예외가 나고, 끼어들 이유도 없다.
  if (req.headers.get('range')) return;
  e.respondWith(
    netFirst(req)
      .then(res => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          // waitUntil — 응답을 돌려준 뒤 워커가 먼저 잠들면 캐시 쓰기가 끝나지 않는다
          e.waitUntil(caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}));
        }
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});
