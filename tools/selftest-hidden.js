/* 숨은그림찾기 자가 점검. 숨은그림찾기 화면에서 브라우저 콘솔에 붙여넣어 돌린다.

   장면(scenes.js)·물건(objects.js)·판정(spot/judge.js)을 직접 불러 시험하므로
   아이가 모은 별(진행 기록)을 건드리지 않는다. */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, PANEL, drawScene, drawLevel, targetsOf } = await import('/js/hidden/scenes.js' + q);
  const { OBJ } = await import('/js/hidden/objects.js' + q);
  const { createSpot } = await import('/js/spot/judge.js' + q);
  const { BOX, BOX_TALL } = await import('/js/hidden/index.js');      // 화면이 쓰는 상자를 그대로.
  // ★ 여기만 `?t=` 를 안 붙인다 — 앱이 이미 띄운 그 모듈을 써야 창 리스너가 겹치지 않는다.
  const TOL = 26;                                          // index.js 와 같은 값
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const inkOf = (cv) => {
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++;
    return n;
  };
  const render = (fn) => {
    const cv = document.createElement('canvas');
    cv.width = PANEL.w; cv.height = PANEL.h;
    const c = cv.getContext('2d', { willReadFrequently: true });
    fn(c);
    return c.getImageData(0, 0, PANEL.w, PANEL.h).data;
  };
  const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

  // 1) 구성: 21문제, 찾을 개수 3·4·4·5·5 + 더 어려움 5·5·6·6·6·7·7·7·8·8 + 북적이는 그림 4·4·6·6 + 아주 어려움 8·8,
  //    난이도 하·하·중·중·상 + 상 열 + 띠 4 둘, 물건 종류가 있음
  {
    const bad = [];
    const want = [[1, 3], [1, 4], [2, 4], [2, 5], [3, 5],
                  ...[5, 5, 6, 6, 6, 7, 7, 7, 8, 8].map(n => [3, n]), [2, 4], [2, 4], [3, 6], [3, 6], [4, 8], [4, 8]];
    if (LEVELS.length !== want.length) bad.push(`문제 ${LEVELS.length}개`);
    LEVELS.forEach((L, i) => {
      if (want[i] && (L.hard !== want[i][0] || L.items.length !== want[i][1]))
        bad.push(`${L.id}: 난이도${L.hard}·${L.items.length}개`);
      for (const it of L.items) if (!OBJ[it.kind]) bad.push(`${L.id}: 없는 물건 ${it.kind}`);
      const kinds = L.items.map(it => it.kind);
      if (new Set(kinds).size !== kinds.length) bad.push(`${L.id}: 같은 물건 둘`);
    });
    if (new Set(LEVELS.map(L => L.id)).size !== LEVELS.length) bad.push('id 겹침');
    log.push(`구성:            ${bad.length ? 'FAIL → ' + bad.join(' ') : 'OK'}`);
  }

  // 2) 자리: 물건이 그림판 안 · 물건끼리 판정 과녁이 안 겹침
  {
    const bad = [];
    for (const L of LEVELS) {
      const T = targetsOf(L);
      L.items.forEach((it, i) => {
        const h = it.s / 2;
        if (it.x - h < 0 || it.x + h > PANEL.w || it.y - h < 0 || it.y + h > PANEL.h)
          bad.push(`${L.id}:${it.kind} 판 밖`);
        for (let j = i + 1; j < T.length; j++) {
          const d = Math.hypot(T[i].x - T[j].x, T[i].y - T[j].y);
          if (d < T[i].r + T[j].r + (L.tol ?? TOL)) bad.push(`${L.id}:${it.kind}↔${L.items[j].kind} 가까움`);
        }
      });
    }
    log.push(`자리:            ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  /* 3) 그려짐 · 묻힘
        - 물건마다 장면과 달라진 픽셀이 충분해야 한다 (안 보이면 못 찾는다)
        - 달라진 픽셀이 과녁 밖으로 새면 안 된다
        - 숨김 색(fill)이 앉은 자리 바탕(bg)과 가까워야 한다 — 멀면 물건이
          덩그러니 떠서 숨은 그림이 아니다. 또 bg 가 실제 그 자리 색이어야
          한다(장면을 고쳤는데 표만 남은 경우를 잡는다). */
  {
    const bad = [];
    for (const L of LEVELS) {
      const a = render(c => drawScene(c, L)), b = render(c => drawLevel(c, L));
      const T = targetsOf(L);
      const near = T.map(() => 0);
      let leak = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]) < 6) continue;
        const x = (i / 4) % PANEL.w, y = (i / 4 / PANEL.w) | 0;
        let hit = false;
        T.forEach((t, k) => { if (Math.hypot(x - t.x, y - t.y) <= t.r * 1.5) { near[k]++; hit = true; } });
        if (!hit) leak++;
      }
      if (leak) bad.push(`${L.id}: 엉뚱한 곳 ${leak}px`);
      near.forEach((n, k) => { if (n < 150) bad.push(`${L.id}:${L.items[k].kind} 안 보임(${n}px)`); });
      L.items.forEach(it => {
        if (!it.fill || !it.bg) return;
        const f = hex(it.fill), g = hex(it.bg);
        const df = Math.hypot(f[0] - g[0], f[1] - g[1], f[2] - g[2]);
        if (df > 30) bad.push(`${L.id}:${it.kind} 숨김색이 튐(${df | 0})`);
        const p = ((it.y | 0) * PANEL.w + (it.x | 0)) * 4;
        const dg = Math.hypot(a[p] - g[0], a[p+1] - g[1], a[p+2] - g[2]);
        if (dg > 40) bad.push(`${L.id}:${it.kind} bg 가 실제 바탕과 다름(${dg | 0})`);
        // 물건이 다른 장면 요소의 경계에 걸치지 않았나 — 둘레(반지름 0.4s) 바탕도 bg 여야 한다.
        // narrow 는 좁은 면에 맞춰 세운 가는 물건이다 (울타리 판자 위 숟가락)
        if (it.narrow) return;
        let off = 0;
        for (let k = 0; k < 24; k++) {
          const x = Math.round(it.x + Math.cos(k / 24 * 6.283) * it.s * 0.4);
          const y = Math.round(it.y + Math.sin(k / 24 * 6.283) * it.s * 0.4);
          const q = (y * PANEL.w + x) * 4;
          if (Math.hypot(a[q] - g[0], a[q+1] - g[1], a[q+2] - g[2]) > 40) off++;
        }
        if (off > 2) bad.push(`${L.id}:${it.kind} 경계에 걸침(${off}/24)`);
      });
    }
    log.push(`그려짐·묻힘:      ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 4) 판정: 각 물건을 콕 찍으면/동그라미 치면 전부 찾아진다
  {
    const bad = [];
    for (const L of LEVELS) {
      const T = targetsOf(L);
      const tol = L.tol ?? TOL;
      const tap = createSpot(T, tol), ring = createSpot(T, tol);
      T.forEach((t, k) => {
        if (tap.feed([{ x: t.x + 3, y: t.y - 2 }]) !== k) bad.push(`${L.id}:${L.items[k].kind} 콕 실패`);
        const pts = [...Array(16)].map((_, j) =>
          ({ x: t.x + Math.cos(j / 16 * 6.28) * (t.r + 8), y: t.y + Math.sin(j / 16 * 6.28) * (t.r + 8) }));
        if (ring.feed(pts) !== k) bad.push(`${L.id}:${L.items[k].kind} 동그라미 실패`);
      });
      if (!tap.solved || !ring.solved) bad.push(L.id + ':미완');
      // 북적이는 그림(level.tol) — 옆 칸(52 떨어진 군중 물건)을 짚으면 인정되면 안 된다
      if (L.tol) {
        const nb = createSpot(T, tol);
        T.forEach((t, k) => {
          for (const [dx, dy] of [[52, 0], [-52, 0], [0, 50], [0, -50]])
            if (nb.feed([{ x: t.x + dx, y: t.y + dy }]) === k) bad.push(`${L.id}:${L.items[k].kind} 옆 칸도 인정`);
        });
      }
    }
    log.push(`판정:            ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 5) 문지르기 방지 · 먼 곳
  {
    const T = targetsOf(LEVELS[4]);
    const sp = createSpot(T, TOL);
    const scribble = [];
    for (let y = 20; y < PANEL.h; y += 24) for (let x = 20; x < PANEL.w; x += 24) scribble.push({ x, y });
    sp.feed(scribble);
    const s2 = createSpot(T, TOL);
    let far = null, fd = -1;
    for (let y = 20; y < PANEL.h; y += 10) for (let x = 20; x < PANEL.w; x += 10) {
      const d = Math.min(...T.map(t => Math.hypot(x - t.x, y - t.y) - t.r));
      if (d > fd) { fd = d; far = { x, y }; }
    }
    const r = s2.feed([far]);
    log.push(`문지르기·먼 곳:   ${sp.count === 1 && r < 0 ? 'OK' : `FAIL (문지르기 ${sp.count}개, 먼 곳 ${r})`}`);
  }

  // 6) 화면
  const strip = document.getElementById('hidden-strip');
  const cv = document.getElementById('h-board');
  const on = document.getElementById('screen-hidden')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 400; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(숨은그림찾기 화면을 열고 다시 돌릴 것)'));

  /* 7) 화면 좌표 → 판정 좌표. 실제로 물건 하나를 콕 찍어 본다.
        하나만 찍으므로 별은 안 붙는다. 표시는 그 단계를 다시 열어 지운다. */
  if (on && cv?.width) {
    const paper = document.getElementById('hidden-paper');
    const mark = document.getElementById('h-mark');
    const cur = strip.querySelector('.lvl.is-on')?.dataset.lvl;
    const lv = LEVELS.find(L => L.id === cur);
    const t = cv.getContext('2d').getTransform();
    // 화면은 가로/세로 배치 중 그림이 더 큰 쪽을 고른다 — 점검도 똑같이 고른다
    const sOf = (B) => Math.min(cv.width / B.w, cv.height / B.h);
    const B = sOf(BOX_TALL) > sOf(BOX) ? BOX_TALL : BOX;
    const S = sOf(B);
    const OX = Math.round(cv.width / 2 - (B.x + B.w / 2) * S);
    const OY = Math.round(cv.height / 2 - (B.y + B.h / 2) * S);
    const same = Math.abs(t.e - OX) < 2 && Math.abs(t.f - OY) < 2;
    let hit = '건너뜀(단계를 못 찾음)';
    if (lv && same) {
      const it = lv.items[0];
      const r = paper.getBoundingClientRect();
      const vx = PANEL.x + it.x, vy = PANEL.y + it.y;
      const cl = { x: r.left + (vx * S + OX) * (r.width / cv.width),
                   y: r.top + (vy * S + OY) * (r.height / cv.height) };
      strip.querySelector('.lvl.is-on')?.click();       // 이미 찾은 표시가 있으면 지우고
      await sleep(80);
      const before = inkOf(mark);
      const send = (ty, x, y) => {
        const ev = new PointerEvent(ty, { pointerId: 98, pointerType: 'pen', isPrimary: true,
          clientX: x, clientY: y, pressure: .6, width: 2, height: 2,
          bubbles: true, cancelable: true, buttons: ty === 'pointerup' ? 0 : 1 });
        (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
      };
      send('pointerdown', cl.x, cl.y);
      send('pointermove', cl.x + 2, cl.y + 1);
      send('pointerup', cl.x + 2, cl.y + 1);
      await sleep(120);
      hit = inkOf(mark) > before ? 'OK' : 'FAIL (찍었는데 인정 안 됨)';
      strip.querySelector('.lvl.is-on')?.click();
      await sleep(80);
    } else if (!same) {
      hit = `FAIL (원점이 어긋남: 화면 ${t.e},${t.f} ≠ 계산 ${OX},${OY})`;
    }
    log.push(`정답 자리 짚기:  ${hit} (${B === BOX ? '가로' : '세로'} 배치)`);
  }

  return log.join('\n');
})()
