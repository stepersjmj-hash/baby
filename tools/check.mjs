/* ============================================================
   check.mjs — 커밋 전 한 번에 돌리는 검사 (브라우저 없이 · npm 없이)
   ------------------------------------------------------------
   실행:  node tools/check.mjs [--since <git 참조>]

   브라우저 자가 점검(tools/selftest-*.js)이 화면·판정을 본다면, 이건 화면을
   띄우지 않고도 알 수 있는 것 — "파일을 더하고 목록에 안 넣었다" 류의 빠뜨림을
   잡는다. 전부 손으로 맞추던 것들이다:

     문법          js · sw.js · tools 의 문법 오류
     import        import 가 가리키는 파일이 실제로 있나 (문법 검사는 이걸 못 본다)
     서비스 워커   SHELL 의 파일이 다 있나 · js 가 다 SHELL 에 있나 · ART ↔ assets/art
     index.html    가리키는 파일이 있나
     그림 키       단계 데이터가 쓰는 그림이 assets/art 에 있나
     영어 이름     생각 놀이 단계 이름이 core/english.js 에 있나 (없으면 그 단계만 조용하다)
     음성          매니페스트·음절 은행의 클립 파일이 있나 (클립 없는 문구는 주의만 — TTS 로 읽힌다)
     판 짜기       단계마다 씨앗·배치를 바꿔 짜 봐도 던지지 않나 · 같은 씨앗이면 같은 판인가
     획순          tools/check-strokeorder.mjs
     캐시 번호     앱 파일이 바뀌었는데 sw.js 의 VERSION 이 그대로가 아닌가

   캐시 번호는 git 과 견준다. --since 를 안 주면 HEAD(= 아직 커밋 안 한 변경),
   CI 는 푸시 전 커밋을 준다. git 이 없거나 참조를 못 찾으면 건너뛴다.

   하나라도 어긋나면 종료 코드 1.
   ============================================================ */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = (...s) => path.join(ROOT, ...s);
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const has = (r) => fs.existsSync(P(r));
const read = (r) => fs.readFileSync(P(r), 'utf8');
const imp = (r) => import(pathToFileURL(P(r)).href);

const argOf = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };

/** 폴더 아래 파일 전부 (상대 경로, / 구분) */
function walk(dir, keep = () => true, out = []) {
  for (const e of fs.readdirSync(P(dir), { withFileTypes: true })) {
    const r = dir + '/' + e.name;
    if (e.isDirectory()) walk(r, keep, out);
    else if (keep(r)) out.push(r);
  }
  return out;
}

/* ── 결과 적기 ─────────────────────────────────────────────── */
let failed = 0, warned = 0;
/** 검사 하나 — fn 은 { bad:[…], warn:[…], note } 를 돌려준다 */
async function check(name, fn) {
  let r;
  try { r = (await fn()) || {}; }
  catch (e) { r = { bad: ['검사가 멈췄다: ' + (e?.stack || e)] }; }
  const bad = r.bad || [], warn = r.warn || [];
  const mark = bad.length ? 'FAIL' : r.skip ? '건너뜀' : warn.length ? '주의' : 'OK';
  // 한글은 두 칸을 차지한다 — 글자 수로 채우면 줄이 안 맞는다
  const wide = [...name].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e7f ? 2 : 1), 0);
  console.log(`${name}${' '.repeat(Math.max(1, 14 - wide))}${mark}${r.note ? '  ' + r.note : ''}`);
  for (const m of bad) console.log('    ✗ ' + m);
  for (const m of warn.slice(0, 12)) console.log('    · ' + m);
  if (warn.length > 12) console.log(`    · … 외 ${warn.length - 12}개`);
  failed += bad.length; warned += warn.length;
}

/* 캔버스 없이도 그림 데이터를 읽게 — match/pics.js 가 불러올 때 Path2D 로 칸을 만든다.
   검사는 칸 모양을 안 보므로 아무 메서드나 받아 주는 빈 껍데기면 된다. */
globalThis.Path2D ??= class { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}) }); } };

const JS = walk('js', r => r.endsWith('.js'));
const TOOLS = walk('tools', r => /\.(mjs|js)$/.test(r));

/* ── 문법 ─────────────────────────────────────────────────── */
await check('문법', () => {
  const files = [...JS, 'sw.js', ...TOOLS];
  const bad = [];
  for (const f of files) {
    // ★ `node --check 파일.js` 는 ES 모듈(.js)의 문법 오류를 그냥 통과시킨다 (종료 코드 0 — 실측).
    //   소스를 표준 입력으로 주고 종류를 못박아야 잡힌다. sw.js 와 콘솔에 붙여 넣는
    //   tools/*.js(자가 점검)는 모듈이 아니라 그냥 스크립트다.
    const kind = f === 'sw.js' || (f.startsWith('tools/') && f.endsWith('.js')) ? 'commonjs' : 'module';
    const r = spawnSync(process.execPath, ['--input-type=' + kind, '--check'], { input: read(f), encoding: 'utf8' });
    if (r.status !== 0) bad.push(f + '\n      ' + (r.stderr || '').trim().split('\n').slice(0, 4).join('\n      ').replace('[stdin]', f));
  }
  return { bad, note: `파일 ${files.length}개` };
});

/* ── import 대상 ──────────────────────────────────────────── */
await check('import', () => {
  const bad = []; let n = 0;
  const re = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"]+)\1/g;
  for (const f of [...JS, ...TOOLS.filter(t => t.endsWith('.mjs'))]) {
    // 주석 속 예시(import '…')는 빼고 본다
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(re)) {
      n++;
      const to = path.posix.normalize(path.posix.dirname(f) + '/' + m[2].split('?')[0]);
      if (!has(to)) bad.push(`${f} → ${m[2]} (없는 파일)`);
    }
  }
  return { bad, note: `${n}곳` };
});

/* ── 서비스 워커 ──────────────────────────────────────────── */
let SW = null;
await check('서비스 워커', () => {
  // sw.js 를 그대로 돌려 SHELL · ART · VERSION 을 꺼낸다 (정규식으로 긁으면 표기를 바꿀 때 깨진다)
  const box = { self: { addEventListener() {} }, caches: {}, location: { origin: '' }, URL, Request: class {}, fetch() {} };
  vm.runInNewContext(read('sw.js') + '\n;globalThis.__sw = { SHELL, ART, VERSION };', box);
  SW = box.__sw;
  const bad = [];
  const shell = SW.SHELL.map(s => s.replace(/^\.\//, ''));
  for (const s of shell) if (s !== '' && !has(s)) bad.push(`SHELL 에 있는데 파일이 없다: ${s}`);
  const dup = shell.filter((s, i) => shell.indexOf(s) !== i);
  if (dup.length) bad.push('SHELL 에 두 번 적혔다: ' + [...new Set(dup)].join(', '));
  const inShell = new Set(shell);
  for (const f of JS) if (!inShell.has(f)) bad.push(`SHELL 에 없다 (오프라인에서 안 열린다): ${f}`);
  for (const f of ['index.html', 'css/app.css', 'manifest.webmanifest']) if (!inShell.has(f)) bad.push(`SHELL 에 없다: ${f}`);
  const art = walk('assets/art', r => r.endsWith('.svg')).map(r => path.posix.basename(r, '.svg'));
  for (const k of SW.ART) if (!art.includes(k)) bad.push(`ART 에 있는데 그림이 없다: assets/art/${k}.svg`);
  for (const k of art) if (!SW.ART.includes(k)) bad.push(`그림은 있는데 ART 에 없다: ${k}`);
  if (!/^v\d+$/.test(SW.VERSION)) bad.push('VERSION 모양이 v<숫자> 가 아니다: ' + SW.VERSION);
  return { bad, note: `${SW.VERSION} · SHELL ${shell.length} · ART ${SW.ART.length}` };
});

/* ── index.html ──────────────────────────────────────────── */
await check('index.html', () => {
  const bad = []; let n = 0;
  const site = 'https://stepersjmj-hash.github.io/baby/';     // 아이콘은 절대 주소로 적는다 (CLAUDE.md)
  for (const m of read('index.html').matchAll(/\s(?:href|src)="([^"#]+)"/g)) {
    let u = m[1];
    if (u.startsWith(site)) u = u.slice(site.length);
    else if (/^[a-z]+:/i.test(u) || u.startsWith('//')) continue;
    n++;
    if (u && !has(u.split('?')[0])) bad.push('없는 파일: ' + m[1]);
  }
  return { bad, note: `${n}곳` };
});

/* ── 단계 데이터 읽기 ─────────────────────────────────────── */
const M = {};
await check('데이터 읽기', async () => {
  const want = {
    count: 'js/count/levels.js', sort: 'js/sort/levels.js', link: 'js/link/levels.js',
    stack: 'js/stack/levels.js', bond: 'js/bond/levels.js', pattern: 'js/pattern/levels.js',
    phon: 'js/phon/levels.js', sense: 'js/sense/levels.js', spot: 'js/spot/scenes.js',
    hidden: 'js/hidden/scenes.js', match: 'js/match/pics.js', puzzle: 'js/puzzle/pics.js',
    cut: 'js/puzzle/cut.js', dots: 'js/trace/dots.js', maze: 'js/trace/maze.js',
    english: 'js/core/english.js', art: 'js/core/art.js', words: 'js/words/vocab.js', abc: 'js/words/levels.js'
  };
  const bad = [];
  for (const [k, f] of Object.entries(want)) {
    try { M[k] = await imp(f); } catch (e) { bad.push(`${f} 를 못 읽었다: ${e.message}`); }
  }
  return { bad, note: `모듈 ${Object.keys(M).length}개` };
});

/* ── 그림 키 ─────────────────────────────────────────────── */
await check('그림 키', () => {
  const used = new Map();                                  // 키 → 어디서 쓰나
  const use = (where, ...keys) => { for (const k of keys.flat(9)) if (typeof k === 'string' && k) used.set(k, where); };
  for (const L of M.count?.LEVELS || []) use('세어보기 ' + L.name, L.ico, L.decoys);
  for (const L of M.sort?.LEVELS || []) use('모양 분류 ' + L.name, L.ico, [...L.bins, ...L.items].filter(i => i.kind === 'pic').map(i => i.key));
  for (const [id, t] of Object.entries(M.link?.THEMES || {})) use('세어서 잇기 ' + id, t.ico, t.kinds);
  use('블록 쌓기', Object.keys(M.stack?.ANIMALS || {}));
  for (const [id, t] of Object.entries(M.bond?.THEMES || {})) use('모으기 가르기 ' + id, t.item, t.hero);
  for (const L of M.bond?.LEVELS || []) use('모으기 가르기 ' + L.name, L.chip, L.bonds.map(b => b.items));
  for (const L of M.pattern?.LEVELS || []) use('규칙 찾기 ' + L.name, L.chip, L.rows.map(r => r.items), L.decoys);
  use('소리 놀이', (M.phon?.WORDS || []).map(w => w.key));
  use('수 감각', M.sense?.MORE_ART, M.sense?.ORDER_ART);
  use('낱말 한 벌', (M.words?.VOCAB || []).map(w => w.key));
  use('조각 퍼즐', M.puzzle?.PIC_ART);
  use('출발/도착 그림 (EMOJI_ART)', Object.values(M.art?.EMOJI_ART || {}));
  const bad = [];
  for (const [k, where] of used) if (!has(`assets/art/${k}.svg`)) bad.push(`${where}: assets/art/${k}.svg 가 없다 (tools/make-art.mjs 의 표 + sw.js 의 ART)`);
  return { bad, note: `${used.size}종` };
});

/* ── 영어 이름 ───────────────────────────────────────────── */
await check('영어 이름', () => {
  const lists = {
    '세어보기': M.count?.LEVELS, '모양 분류': M.sort?.LEVELS, '세어서 잇기': M.link?.LEVELS,
    '블록 쌓기': M.stack?.LEVELS, '모으기 가르기': M.bond?.LEVELS, '규칙 찾기': M.pattern?.LEVELS,
    '수 감각': M.sense?.LEVELS, '다른 그림 찾기': M.spot?.SPOTS, '숨은그림찾기': M.hidden?.LEVELS,
    '같은 색 칠하기': M.match?.LEVELS, '조각 퍼즐': M.puzzle?.PICS, '점 잇기': M.dots?.DOTS, '미로': M.maze?.MAZES
  };
  const bad = []; let n = 0;
  for (const [act, L] of Object.entries(lists)) {
    for (const name of new Set((L || []).map(l => l.name))) {
      n++;
      if (!M.english?.enName(name)) bad.push(`${act} "${name}" — core/english.js 의 EN_NAME 에 없다`);
    }
  }
  return { bad, note: `이름 ${n}개` };
});

/* ── 음성 ─────────────────────────────────────────────────── */
await check('음성', async () => {
  const bad = [], warn = [];
  const man = JSON.parse(read('assets/voice/manifest.json'));
  for (const [k, f] of Object.entries(man)) if (!has('assets/voice/' + f)) bad.push(`매니페스트에 있는데 클립이 없다: ${k} → ${f}`);
  const syl = JSON.parse(read('assets/voice/syl/index.json'));
  const sylList = [...(typeof syl === 'string' ? syl : Array.isArray(syl) ? syl.join('') : Object.keys(syl).join(''))];
  const have = new Set(fs.readdirSync(P('assets/voice/syl')).map(f => f.normalize('NFC')));
  for (const ch of sylList) if (!have.has(ch + '.m4a')) bad.push(`음절 은행 목록에 있는데 클립이 없다: ${ch}`);
  // 앱이 읽는 문구 중 클립이 없는 것 — 기기 TTS 로 떨어진다 (아이패드는 펜을 뗄 때 무음)
  const { KO, EN } = await imp('tools/voice-phrases.mjs');
  for (const t of KO) if (!man['ko-KR|' + t]) warn.push(`클립 없음 (ko): ${t}`);
  for (const t of EN) if (!man['en-US|' + t]) warn.push(`클립 없음 (en): ${t}`);
  return { bad, warn, note: `클립 ${Object.keys(man).length} · 음절 ${sylList.length}` + (warn.length ? ` — node tools/make-voice-typecast.mjs` : '') };
});

/* ── 낱말 한 벌 ───────────────────────────────────────────── */
/* ABC 카드 · 낱말 카드의 데이터 (js/words/vocab.js). 여기 낱말은 클립이 없으면 "주의" 가 아니라
   실패다 — 맞힌 뒤 이어 읽기가 타이머 안이라 기기 TTS 로 떨어지면 아이패드에서 무음이다. */
await check('낱말 한 벌', () => {
  const bad = [];
  const { VOCAB = [], ABC = {}, ABC_END = new Set() } = M.words || {};
  const man = JSON.parse(read('assets/voice/manifest.json'));
  const seen = new Set();
  for (const w of VOCAB) {
    if (seen.has(w.key)) bad.push(`${w.key}: 낱말이 두 번 나온다`);
    seen.add(w.key);
    if (!w.ko || !/^[가-힣]+$/.test(w.ko)) bad.push(`${w.key}: 한글 낱말이 없다`);
    if (!w.en) bad.push(`${w.key}: 영어 낱말이 없다 (vocab.js 의 EN)`);
    if (![1, 2, 3].includes(w.band)) bad.push(`${w.key}: band 가 1·2·3 이 아니다`);
    if (w.ko && !man['ko-KR|' + w.ko]) bad.push(`${w.key}: 한글 클립이 없다 (${w.ko}) — 생성기를 돌릴 것`);
    if (w.en && !man['en-US|' + w.en]) bad.push(`${w.key}: 영어 클립이 없다 (${w.en}) — 생성기를 돌릴 것`);
  }
  // 영어가 같은 낱말이 둘이면 듣고 고를 수 없다
  const ens = VOCAB.map(w => w.en);
  for (const e of new Set(ens.filter((e, i) => ens.indexOf(e) !== i))) bad.push(`영어 "${e}" 가 두 낱말에 쓰였다`);
  // 알파벳 26자 — 대표 낱말이 낱말 한 벌에 있고, 그 글자로 시작한다 (ABC_END 의 글자만 끝난다)
  for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const w = VOCAB.find(v => v.key === ABC[ch]);
    if (!w) { bad.push(`${ch}: 대표 낱말이 없다 (ABC → ${ABC[ch]})`); continue; }
    const en = (w.en || '').toUpperCase();
    if (ABC_END.has(ch) ? !en.endsWith(ch) : !en.startsWith(ch)) bad.push(`${ch}: ${w.en} 가 ${ch} 로 ${ABC_END.has(ch) ? '끝나지' : '시작하지'} 않는다`);
    if (!man['en-US|' + ch]) bad.push(`${ch}: 글자 이름 클립이 없다`);
  }
  if (new Set(Object.values(ABC)).size !== Object.keys(ABC).length) bad.push('ABC: 한 낱말이 두 글자의 대표다');
  // ABC 카드 — 단계 26 · 안내말 클립 · 글자 이름의 한글 클립(설정이 한글일 때 읽는다)
  const { ABC_LEVELS = [], ABC_ASK = {} } = M.abc || {};
  if (ABC_LEVELS.map(L => L.id).join('') !== 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') bad.push('ABC 카드: 단계가 A~Z 가 아니다');
  for (const t of Object.values(ABC_ASK)) if (!man['ko-KR|' + t]) bad.push(`ABC 카드: 안내말 클립이 없다 (${t})`);
  // 낱말 카드 — 단계 9 (세 갈래 × 하·중·상) · 안내말 클립 · 난이도마다 낱말 풀이 비지 않았나
  const { WORD_LEVELS = [], WORD_ASK = {}, wordPool } = M.abc || {};
  if (WORD_LEVELS.length !== 9 || new Set(WORD_LEVELS.map(L => L.id)).size !== 9) bad.push('낱말 카드: 단계가 9개가 아니다 (또는 id 가 겹친다)');
  for (const h of [1, 2, 3]) if (WORD_LEVELS.filter(L => L.hard === h).map(L => L.mode).join() !== 'side,find,match') bad.push(`낱말 카드: 난이도 ${h} 의 갈래가 나란히 → 듣고 찾기 → 짝 잇기가 아니다`);
  for (const t of Object.values(WORD_ASK)) if (!man['ko-KR|' + t]) bad.push(`낱말 카드: 안내말 클립이 없다 (${t})`);
  for (const h of [1, 2, 3]) if (wordPool && wordPool(h).length < 16) bad.push(`낱말 카드: 난이도 ${h} 의 낱말 풀이 작다 (${wordPool(h).length})`);
  for (const [ch, ko] of Object.entries(M.english?.KO_LETTER || {})) if (!man['ko-KR|' + ko]) bad.push(`${ch}: 한글 이름 클립이 없다 (${ko})`);
  const n = (b) => VOCAB.filter(w => w.band === b).length;
  return { bad, note: `낱말 ${VOCAB.length}개 (풀 ${n(1)}·${n(2)}·${n(3)}) · 알파벳 ${Object.keys(ABC).length}자` };
});

/* ── 판 짜기 ─────────────────────────────────────────────── */
await check('판 짜기', () => {
  const bad = []; let n = 0;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** 던지지 않나. twice 면 두 번 짜서 같은 판인지도 본다 (씨앗 고정) */
  const run = (what, make, twice = true) => {
    n++;
    try {
      const a = make();
      if (a == null) bad.push(`${what}: 판이 비었다`);
      else if (twice && !same(a, make())) bad.push(`${what}: 같은 씨앗인데 다른 판이 나왔다`);
    } catch (e) { bad.push(`${what}: ${e.message}`); }
  };
  const SEEDS = [1, 2, 3, 7, 11, 97, 1234, 99991];
  for (const L of M.count?.LEVELS || []) { run(`세어보기 ${L.id}`, () => M.count.buildCount(L)); for (const s of SEEDS) run(`세어보기 ${L.id} 씨앗 ${s}`, () => M.count.buildCount(L, s)); }
  for (const L of M.sort?.LEVELS || []) { run(`모양 분류 ${L.id}`, () => M.sort.buildSort(L)); for (const s of SEEDS) run(`모양 분류 ${L.id} 씨앗 ${s}`, () => M.sort.buildSort(L, s)); }
  for (const L of M.phon?.LEVELS || []) for (const s of SEEDS) run(`소리 놀이 ${L.id} 씨앗 ${s}`, () => M.phon.buildPhon(L, s));
  for (const L of M.sense?.LEVELS || []) for (const s of SEEDS) run(`수 감각 ${L.id} 씨앗 ${s}`, () => M.sense.buildSense(L, s));
  for (const L of M.abc?.ABC_LEVELS || []) for (const s of SEEDS) run(`ABC 카드 ${L.id} 씨앗 ${s}`, () => {
    const qs = M.abc.buildAbc(L, s);
    // 고를 것이 모자라면(닮은 것을 거르다 바닥나면) 판이 안 선다
    if (qs[1].choices.length !== M.abc.PICS || qs[2].choices.length !== M.abc.CARDS || qs[1].answer < 0 || qs[2].answer < 0) throw new Error('고를 것이 모자란다');
    return qs;
  });
  for (const L of M.abc?.WORD_LEVELS || []) for (const s of SEEDS) run(`낱말 카드 ${L.id} 씨앗 ${s}`, () => {
    const qs = M.abc.buildWords(L, s);
    // 닮은 그림·같은 첫 글자를 거르다 낱말이 바닥나면 판이 모자란다
    const want = L.mode === 'match' ? M.abc.MATCH[L.hard].rounds : L.mode === 'find' ? M.abc.FIND_ROUNDS : M.abc.SIDE_ROUNDS;
    if (qs.length !== want) throw new Error(`문제가 ${qs.length}개다 (${want}개여야 한다)`);
    for (const q of qs) {
      if (q.mode === 'find' && (q.choices.length !== M.abc.FIND[L.hard].n || q.answer < 0)) throw new Error('고를 것이 모자란다');
      if (q.mode === 'match' && q.pairs.length !== M.abc.MATCH[L.hard].n) throw new Error('짝이 모자란다');
    }
    return qs;
  });
  for (const tall of [false, true]) {
    const t = tall ? '세로' : '가로';
    for (const L of M.link?.LEVELS || []) run(`세어서 잇기 ${L.id} ${t}`, () => M.link.buildLink(L, tall));
    (M.stack?.LEVELS || []).forEach((L, i) => run(`블록 쌓기 ${L.id} ${t}`, () => M.stack.buildStack(L, i, tall)));
    for (const L of M.bond?.LEVELS || []) L.bonds.forEach((_, ri) => run(`모으기 가르기 ${L.id}-${ri + 1} ${t}`, () => M.bond.buildBond(L, ri, tall)));
    for (const L of M.pattern?.LEVELS || []) L.rows.forEach((_, ri) => run(`규칙 찾기 ${L.id}-${ri + 1} ${t}`, () => M.pattern.buildPattern(L, ri, tall)));
  }
  for (const L of M.spot?.SPOTS || []) run(`다른 그림 찾기 ${L.id}`, () => M.spot.buildSpot(L), false);
  for (const L of M.puzzle?.PICS || []) for (const s of SEEDS) run(`조각 퍼즐 ${L.id} 씨앗 ${s}`, () => M.cut.buildPuzzle(L, s));
  for (let i = 0; i < 20; i++) run(`미로 새로 파기 ${i + 1}`, () => (M.maze.newMazes().length === M.maze.MAZES.length ? true : null), false);
  return { bad, note: `${n}판` };
});

/* ── 획순 ─────────────────────────────────────────────────── */
await check('획순', () => {
  const r = spawnSync(process.execPath, [P('tools/check-strokeorder.mjs')], { encoding: 'utf8' });
  const out = (r.stdout || '').trim().split('\n');
  return r.status === 0
    ? { note: out[out.length - 1].trim() }
    : { bad: ['tools/check-strokeorder.mjs 가 어긋남을 찾았다:\n      ' + out.slice(-12).join('\n      ') + (r.stderr || '')] };
});

/* ── 캐시 번호 ───────────────────────────────────────────── */
await check('캐시 번호', () => {
  const since = argOf('--since') || 'HEAD';
  const git = (...a) => spawnSync('git', ['-c', 'core.quotepath=off', ...a], { cwd: ROOT, encoding: 'utf8' });
  if (/^0+$/.test(since) || git('rev-parse', '--verify', '--quiet', since + '^{commit}').status !== 0)
    return { skip: true, note: `git 참조 "${since}" 를 못 찾았다` };
  // 아이패드가 받아 가는 파일만 — 문서·도구·디자인 원본은 캐시와 상관없다
  const served = (f) => /^(index\.html|manifest\.webmanifest|css\/|js\/|assets\/|[^/]+\.(png|ico|svg)$)/.test(f) && !f.startsWith('assets/voice-src/');
  const diff = git('diff', '--name-only', since).stdout.split('\n').filter(Boolean);
  const untracked = git('ls-files', '--others', '--exclude-standard').stdout.split('\n').filter(Boolean);
  const touched = [...new Set([...diff, ...untracked])].filter(served);
  if (!touched.length) return { note: `${since} 뒤로 바뀐 앱 파일 없음` };
  const old = (git('show', since + ':sw.js').stdout.match(/const VERSION = '([^']+)'/) || [])[1];
  if (old && old === SW?.VERSION)
    return { bad: [`앱 파일 ${touched.length}개가 바뀌었는데 sw.js 의 VERSION 이 ${old} 그대로다 — 올려야 아이패드가 새 파일을 받는다\n      (${touched.slice(0, 5).join(', ')}${touched.length > 5 ? ' …' : ''})`] };
  return { note: `${old || '?'} → ${SW?.VERSION} · 바뀐 앱 파일 ${touched.length}개` };
});

console.log(failed ? `\n어긋난 곳 ${failed}개` : `\n전부 OK${warned ? ` (주의 ${warned}개)` : ''}`);
process.exit(failed ? 1 : 0);
