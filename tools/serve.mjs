/* ============================================================
   serve.mjs — 개발용 정적 서버 (윈도우 / macOS 동일하게 동작)
   ------------------------------------------------------------
   실행:  node tools/serve.mjs [포트]

   파이썬 대신 노드를 쓰는 이유
     · macOS 12.3 부터 `python` 명령이 없다 (`python3` 뿐). 노드는 양쪽 동일.
     · ES 모듈은 .js 의 Content-Type 이 text/javascript 여야 로드된다.
     · 캐시를 꺼서 "고쳤는데 왜 안 바뀌지?" 를 원천 차단한다.

   시작할 때 아이패드에서 칠 주소(LAN IP)를 찍어 준다.
   ============================================================ */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.argv[2]) || 8123;

/* 내주지 않는 것 — 같은 와이파이의 누구나 이 서버에 닿는다.
     · 점으로 시작하는 것 (.git · .claude · .gitignore …)
     · assets/voice-src (받아 둔 음성 원본 — 저장소에도 안 올린다)
   tools/ 와 docs/ 는 내준다: 자가 점검(/tools/selftest-*.js)과 아이패드 진단
   페이지(pen-log · ios-check)가 여기서 나간다. */
const blocked = (relPath) => {
  const parts = relPath.split(path.sep).map(s => s.toLowerCase());
  return parts.some(s => s.startsWith('.')) ||
    (parts[0] === 'assets' && parts[1] === 'voice-src');
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8'
};

http.createServer((req, res) => {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400).end('bad url'); return; }
  if (rel.endsWith('/')) rel += 'index.html';

  const file = path.resolve(ROOT, '.' + path.sep + rel);
  // 루트 밖으로 빠져나가는 경로 차단. ★ startsWith(ROOT) 만으로는 모자란다 —
  // 이름이 비슷한 형제 폴더(baby-secret)가 통과한다. 구분자까지 붙여서 본다.
  const inside = path.relative(ROOT, file);
  if (!file.startsWith(ROOT + path.sep) || blocked(inside)) {
    res.writeHead(403).end('forbidden'); return;
  }

  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('없는 파일: ' + rel); return; }
    const head = {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store, must-revalidate',
      'Service-Worker-Allowed': '/',
      // iOS 의 <audio>/<video> 는 Range(206) 를 못 주는 서버의 미디어를
      // 재생 거부한다 (오류 4). 아이패드에서만 소리 파일이 죽는 원인.
      'Accept-Ranges': 'bytes'
    };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const start = m[1] ? Number(m[1]) : Math.max(0, buf.length - Number(m[2]));
      const end = (m[1] && m[2]) ? Math.min(Number(m[2]), buf.length - 1) : buf.length - 1;
      if (start >= buf.length || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${buf.length}` }).end();
        return;
      }
      head['Content-Range'] = `bytes ${start}-${end}/${buf.length}`;
      res.writeHead(206, head);
      res.end(buf.subarray(start, end + 1));
      return;
    }
    res.writeHead(200, head);
    res.end(buf);
  });
}).listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log(`\n  이 컴퓨터에서   http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  아이패드에서    http://${ip}:${PORT}`);
  console.log('\n  (같은 와이파이여야 합니다. 사파리에서 열고 공유 → 홈 화면에 추가)\n');
});
