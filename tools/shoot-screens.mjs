#!/usr/bin/env node
/* ============================================================
   tools/shoot-screens.mjs — 실제 화면 캡처 (디자인 산출물용)
   ------------------------------------------------------------
   design_handoff_home_redesign/screens/*.webp 를 다시 찍는다.
   화면의 모양을 바꿨으면 그 기능의 가이드를 고치면서 이것도 돌린다.

     node tools/serve.mjs            ← 먼저 개발 서버 (다른 창)
     node tools/shoot-screens.mjs    ← 전부
     node tools/shoot-screens.mjs link,link-tall   ← 고른 것만 (파일 이름으로)

   · 외부 패키지 없음. 헤드리스 Edge/Chrome 을 디버깅 포트로 띄우고
     노드 내장 WebSocket(노드 22+)으로 CDP 를 직접 몬다.
   · 임시 프로필로 띄운다 = 새 기기 상태(저장한 별·그림·이름 없음).
   · **집 NAS·구글 주소를 막고 찍는다.** 이 저장소는 공개라 가족 사진·노래
     목록·계정이 캡처에 들어오면 안 된다 (그래서 노래 화면은 빈 목록이다).
   · 가로 1180×820 · 세로 820×1180, 2배 해상도, webp 품질 78.
   · 화면을 여는 법은 아이와 같다 — 홈에서 카드를 이름으로 찾아 누른다.
     새 놀이를 만들면 아래 SHOTS 에 한 줄.
   ============================================================ */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'design_handoff_home_redesign', 'screens');
const APP = process.env.APP_URL || 'http://localhost:8123/';
const PORT = 9347;
const ONLY = process.argv[2] ? new Set(process.argv[2].split(',')) : null;

const BROWSERS = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
].filter(Boolean);

/* 이 PC 밖으로 나가는 것 — 사설 주소(집 NAS) · 구글 · 다른 Pages 앱 */
const BLOCKED = ['*://192.168.*', '*://10.*', '*://*.synology.me*', '*://*.google.com/*',
                 '*://*.googleapis.com/*', '*://*.gstatic.com/*', '*://*.github.io/*'];

const W = [1180, 820], T = [820, 1180];
const card = name => `(() => { const c = [...document.querySelectorAll('.card')].find(c => c.querySelector('.name')?.textContent === ${JSON.stringify(name)}); if (!c) throw new Error('카드 없음: ' + ${JSON.stringify(name)}); c.click(); })()`;
const click = sel => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) throw new Error('없음: ' + ${JSON.stringify(sel)}); e.click(); })()`;
const MEDIA = `localStorage.setItem('haichu.media','on')`;
/* 이름 쓰기는 목록이 비면 ⚙ 시트가 저절로 열린다 — 판을 찍으려면 닫는다 */
const closeNames = `(() => { const s = document.querySelector('#sheet-trace-opts'); if (s && !s.hidden) document.querySelector('#btn-trace-opts-close').click(); })()`;

/* 조건이 될 때까지 기다린다 (길어야 15초) — 앞 판을 풀어야 나오는 판을 찍을 때. 헤드리스는 소리가 안 나서
   "말이 끝나면" 을 기다리는 판은 제 끝(4초)까지 가므로 넉넉히 둔다 */
const until = cond => `new Promise((ok, no) => { const t0 = Date.now(); (function go() { if (${cond}) ok(1); else if (Date.now() - t0 > 15000) no(new Error('안 됨: ' + ${JSON.stringify(cond)})); else setTimeout(go, 100); })(); })`;
const abcMode = m => until(`document.querySelector('#abc-body').dataset.mode === '${m}'`);

/* [파일 이름, 크기, 홈에서부터 할 일, 기다릴 ms, 미리 넣을 설정] */
const SHOTS = [
  ['home', W, [], 300],
  ['home-tall', T, [], 300],
  ['home-media', W, [], 300, MEDIA],
  ['settings', W, [click('#btn-settings')], 500],
  /* 나이 구획 — 패널만 굴린다 (scrollIntoView 는 바깥 화면까지 밀어 캡처가 깨진다) */
  ['settings-ages', W, [click('#btn-settings'), `(() => { const p = document.querySelector('#sheet-settings .panel'), r = document.querySelector('#act-pick').previousElementSibling; p.scrollTop += r.getBoundingClientRect().top - p.getBoundingClientRect().top - 24; })()`], 500],
  ['settings-2', W, [click('#btn-settings'), `document.querySelector('#sheet-settings .panel').scrollTop = 99999`], 500],
  ['gallery', W, [click('#btn-gallery')], 600],
  ['coloring', W, [card('색칠하기')], 1800],
  ['coloring-tall', T, [card('색칠하기')], 1800],
  ['coloring-pick', W, [card('색칠하기'), click('#btn-color-settings')], 1500],
  ['avatar', W, [card('아바타')], 1200],
  ['avatar-tall', T, [card('아바타')], 1200],
  ['trace', W, [card('따라 그리기')], 1500],
  ['hangul', W, [card('한글 쓰기')], 1500],
  ['number', W, [card('숫자 쓰기')], 1500],
  ['english', W, [card('영어 쓰기')], 1500],
  ['names-sheet', W, [card('이름 쓰기')], 1500],
  ['names', W, [card('이름 쓰기'), closeNames], 1500],
  ['maze', W, [card('미로 찾기')], 1500],
  ['dots', W, [card('점 잇기')], 1500],
  ['puzzle', W, [card('조각 퍼즐')], 1800],
  ['spot', W, [card('다른 그림 찾기')], 1500],
  ['hidden', W, [card('숨은그림찾기')], 1500],
  ['hidden-tall', T, [card('숨은그림찾기')], 1500],
  ['match', W, [card('같은 색 칠하기')], 1500],
  ['match-tall', T, [card('같은 색 칠하기')], 1500],
  ['count', W, [card('세어보기')], 1800],
  ['sort', W, [card('모양 분류')], 1800],
  ['link', W, [card('세어서 잇기')], 1800],
  ['link-tall', T, [card('세어서 잇기')], 1800],
  ['stack', W, [card('블록 쌓기')], 1800],
  ['stack-tall', T, [card('블록 쌓기')], 1800],
  ['bond', W, [card('모으기 가르기')], 1800],
  ['bond-tall', T, [card('모으기 가르기')], 1800],
  ['pattern', W, [card('규칙 찾기')], 1800],
  ['pattern-tall', T, [card('규칙 찾기')], 1800],
  // 소리 놀이 — 갈래마다 (소리 조각은 낱말이 흩어진 뒤라야 조각이 보인다: 첫 문제는 4.8초)
  ['phon', W, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="pc1"]')], 1500],
  ['phon-tall', T, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="pc1"]')], 1500],
  ['phon-hear', W, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="ph2"]')], 1500],
  ['phon-hear-tall', T, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="ph3"]')], 1500],
  ['phon-split', W, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="ps1"]')], 5400],
  ['phon-split-tall', T, [card('소리 놀이'), click('#phon-strip .lvl[data-lvl="ps3"]')], 3800],
  // ABC 카드 — 판 셋 (그림 찾기 · 글자 찾기는 앞 판을 풀어야 나온다. 색종이가 가라앉게 조금 더 기다린다)
  ['abc', W, [card('ABC 카드')], 1500],
  ['abc-tall', T, [card('ABC 카드')], 1500],
  ['abc-pic', W, [card('ABC 카드'), click('#abc-body .ab-letter'), click('#abc-body .ab-word'), abcMode('pic')], 3000],
  ['abc-letter', W, [card('ABC 카드'), click('#abc-body .ab-letter'), click('#abc-body .ab-word'), abcMode('pic'),
    click('#abc-body .ph-c[aria-label="Apple"]'), abcMode('letter')], 3000],
  // 낱말 카드 — 나란히 · 듣고 찾기(상: 그림 넷, 세로는 2×2) · 짝 잇기(한 쌍을 붙이고 다음 그림 카드를 고른 모습)
  ['words', W, [card('낱말 카드')], 1500],
  ['words-tall', T, [card('낱말 카드')], 1500],
  ['words-find', W, [card('낱말 카드'), click('#words-strip .lvl[data-lvl="wf2"]')], 1500],
  ['words-find-tall', T, [card('낱말 카드'), click('#words-strip .lvl[data-lvl="wf3"]')], 1500],
  ['words-match', W, [card('낱말 카드'), click('#words-strip .lvl[data-lvl="wm3"]'), click('#words-body .wd-e[data-k="0"]'),
    click('#words-body .wd-p[data-k="0"]'), click('#words-body .wd-p[data-k="1"]')], 1800],
  ['words-match-tall', T, [card('낱말 카드'), click('#words-strip .lvl[data-lvl="wm2"]')], 1500],
  ['sense', W, [card('수 감각')], 1500],
  ['sense-tall', T, [card('수 감각')], 1500],
  ['music', W, [card('노래 듣기')], 2500, MEDIA]
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── 서버가 떠 있나 ── */
try { await fetch(APP); }
catch { console.error(`개발 서버가 안 떠 있어요 (${APP}) — 먼저 node tools/serve.mjs`); process.exit(1); }

/* ── 브라우저 ── */
const exe = BROWSERS.find(p => existsSync(p));
if (!exe) { console.error('Edge/Chrome 을 못 찾았어요 — BROWSER_PATH 환경 변수로 실행 파일을 알려 주세요'); process.exit(1); }
const profile = mkdtempSync(path.join(os.tmpdir(), 'haichu-shoot-'));
const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const cleanup = () => {
  try { browser.kill(); } catch { /* 이미 끝남 */ }
  // 브라우저가 프로필 파일을 놓을 틈을 준다 (윈도우는 바로 지우면 잠겨 있다)
  setTimeout(() => { try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* 임시 폴더라 남아도 된다 */ } }, 500);
};

let target = null;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try { target = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json(); }
  catch { /* 아직 안 떴다 */ }
}
if (!target) { console.error('브라우저 디버깅 포트에 못 붙었어요'); cleanup(); process.exit(1); }

/* ── CDP ── */
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let seq = 0;
const waiting = new Map();
ws.onmessage = ev => {
  const m = JSON.parse(ev.data);
  if (!m.id || !waiting.has(m.id)) return;
  const [ok, no] = waiting.get(m.id);
  waiting.delete(m.id);
  if (m.error) no(new Error(m.error.message)); else ok(m.result);
};
const send = (method, params = {}) => new Promise((ok, no) => {
  const id = ++seq;
  waiting.set(id, [ok, no]);
  ws.send(JSON.stringify({ id, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: BLOCKED });

/* 새 기기 상태로 홈을 연다 (pre 가 있으면 그 설정만 넣고 다시 연다) */
async function home(pre) {
  await send('Page.navigate', { url: APP });
  await sleep(900);
  await ev(`localStorage.clear(); ${pre || ''}`);
  await send('Page.navigate', { url: APP });
  await sleep(900);
  await ev(`document.fonts.ready.then(() => 1)`);
}

mkdirSync(OUT, { recursive: true });
let bad = 0, n = 0;
for (const [file, [w, h], steps, ms, pre] of SHOTS) {
  if (ONLY && !ONLY.has(file)) continue;
  try {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false });
    await home(pre);
    for (const s of steps) { await ev(s); await sleep(350); }
    await sleep(ms);
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 78 });
    const buf = Buffer.from(shot.data, 'base64');
    writeFileSync(path.join(OUT, file + '.webp'), buf);
    n++;
    console.log(file.padEnd(16), (buf.length / 1024).toFixed(0).padStart(4) + ' KB');
  } catch (e) {
    bad++;
    console.log(file.padEnd(16), '실패 —', String(e.message).split('\n')[0]);
  }
}
ws.close();
cleanup();
console.log(`\n${n}장 찍음${bad ? ` · ${bad}장 실패` : ''} → ${path.relative(ROOT, OUT)}`);
process.exitCode = bad ? 1 : 0;
