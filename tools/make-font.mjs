#!/usr/bin/env node
/* ============================================================
   make-font.mjs — 제목 글꼴(주아 Jua) 을 앱이 쓰는 글자만 남겨 굽는다
   ------------------------------------------------------------
   node tools/make-font.mjs       (윈도우·맥 공통, 인터넷 + 파이썬 fonttools 필요)
     준비: pip install fonttools brotli

   주아(배달의민족, SIL OFL 1.1)는 동글동글한 손글씨풍이라 아이 앱의 제목·
   카드 이름·숫자 카드에 잘 맞는다. 원본은 2MB 라 통째로 싣지 않고,
   index.html 과 js/ 의 소스에 **실제로 나오는 글자만** 남겨 woff2 로 굽는다
   (수십 KB). CDN 은 쓰지 않는다 — 오프라인에서 죽는다.

   ★ 글자를 추가했으면(새 활동·새 문구) 이걸 다시 돌릴 것. 빠진 글자는
     기기 글꼴로 나온다 — 깨지진 않지만 그 글자만 모양이 다르다.
     NAS 영상·노래 제목처럼 소스에 없는 글자도 같은 이유로 기기 글꼴이다.
   ============================================================ */

import { readFile, writeFile, readdir, mkdir, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, extname } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'assets', 'fonts');
const SRC_URL = 'https://github.com/google/fonts/raw/main/ofl/jua/Jua-Regular.ttf';
const LIC_URL = 'https://github.com/google/fonts/raw/main/ofl/jua/OFL.txt';
const CACHE = join(tmpdir(), 'haichu-Jua-Regular.ttf');

async function walk(dir, out = []) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'vendor') await walk(p, out); }
    else if (['.js', '.html'].includes(extname(e.name)) && e.name !== 'fluent.js') out.push(p);
  }
  return out;
}

// 1) 원본 받기 (한 번 받으면 임시 폴더에 두고 다시 쓴다)
try { await stat(CACHE); } catch {
  const res = await fetch(SRC_URL);
  if (!res.ok) throw new Error('주아 원본을 못 받음: HTTP ' + res.status);
  await writeFile(CACHE, Buffer.from(await res.arrayBuffer()));
}

// 2) 쓰는 글자 모으기 — 한글 음절·자모 + 보이는 ASCII 전부 + 자주 쓰는 기호
const files = [join(ROOT, 'index.html'), ...await walk(join(ROOT, 'js'))];
const chars = new Set();
for (const f of files)
  for (const ch of await readFile(f, 'utf8'))
    if (/[가-힣ㄱ-ㆎ]/.test(ch)) chars.add(ch);
for (let c = 0x20; c < 0x7f; c++) chars.add(String.fromCharCode(c));
for (const ch of '·…!?~♪★☆♥←→↑↓「」『』“”‘’') chars.add(ch);
const text = [...chars].sort().join('');

// 3) 굽기
await mkdir(OUT_DIR, { recursive: true });
const out = join(OUT_DIR, 'jua.woff2');
const textFile = join(tmpdir(), 'haichu-font-chars.txt');
await writeFile(textFile, text, 'utf8');
const args = [CACHE, '--text-file=' + textFile, '--flavor=woff2', '--layout-features=*',
              '--output-file=' + out];
try { execFileSync('pyftsubset', args, { stdio: 'inherit' }); }
catch { execFileSync('python', ['-m', 'fontTools.subset', ...args], { stdio: 'inherit' }); }

const lic = await fetch(LIC_URL);
if (lic.ok) await writeFile(join(OUT_DIR, 'OFL-Jua.txt'), await lic.text(), 'utf8');

const kb = ((await stat(out)).size / 1024).toFixed(0);
const hangul = [...chars].filter((c) => /[가-힣]/.test(c)).length;
console.log(`assets/fonts/jua.woff2 — 한글 ${hangul}자, ${kb}KB`);
