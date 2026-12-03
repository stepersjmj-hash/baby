/* 같은 색 칠하기 자가 점검. 같은 색 칠하기 화면에서 브라우저 콘솔에 붙여넣어 돌린다.

   그림(pics.js)과 판 상태(createMatch)를 직접 불러 시험하므로 아이가 모은
   별(진행 기록)을 건드리지 않는다. 화면 시험은 한 칸만 칠하고 되돌린다. */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, C, PIC, hitRegion, createMatch } = await import('/js/match/pics.js' + q);
  const { LAYOUTS, swatchOf } = await import('/js/match/index.js');
  // ★ index.js 는 `?t=` 없이 — 앱이 띄운 그 모듈이어야 창 리스너가 겹치지 않는다.
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const want = [[1, 3, 3], [1, 4, 4], [2, 6, 6], [2, 7, 6], [3, 7, 8],
                [3, 8, 6], [3, 8, 7], [3, 9, 8], [3, 9, 8], [3, 10, 8],
                [3, 13, 10], [3, 14, 11], [3, 15, 11], [3, 16, 12], [3, 17, 13],
                [3, 17, 14], [3, 18, 14], [3, 18, 15], [3, 19, 15], [3, 20, 16]];   // 난이도·칸·팔레트

  // 1) 구성: 20문제 · 난이도 · 칸 수 · 팔레트에 목표 색이 다 있고 겹치지 않음 · 흰색 목표 없음
  {
    const bad = [];
    if (LEVELS.length !== want.length) bad.push(`문제 ${LEVELS.length}개`);
    LEVELS.forEach((L, i) => {
      const [h, nr, np] = want[i] || [];
      if (L.hard !== h || L.regions.length !== nr || L.palette.length !== np)
        bad.push(`${L.id}: 난이도${L.hard}·${L.regions.length}칸·${L.palette.length}색`);
      if (new Set(L.palette).size !== L.palette.length) bad.push(`${L.id}: 팔레트 겹침`);
      for (const n of L.palette) if (!C[n]) bad.push(`${L.id}: 없는 색 ${n}`);
      for (const r of L.regions) {
        if (!L.palette.includes(r.color)) bad.push(`${L.id}: 팔레트에 없는 목표색 ${r.color}`);
        if (/^#fff(fff)?$/i.test(C[r.color])) bad.push(`${L.id}: 흰색 목표`);
      }
    });
    if (new Set(LEVELS.map(L => L.id)).size !== LEVELS.length) bad.push('id 겹침');
    log.push(`구성:            ${bad.length ? 'FAIL → ' + bad.join(' ') : 'OK'}`);
  }

  /* 2) 칸마다 짚을 자리가 충분한가 — 그림을 4px 격자로 훑어 맨 위 칸을 세고,
        칸마다 짚히는 넓이가 손가락 하나(그림 로컬 약 30×30) 이상이어야 한다.
        다른 칸에 통째로 가려진 칸도 여기서 걸린다. */
  {
    const bad = [];
    for (const L of LEVELS) {
      const area = L.regions.map(() => 0);
      for (let y = 2; y < PIC; y += 4) for (let x = 2; x < PIC; x += 4) {
        const i = hitRegion(L, x, y);
        if (i >= 0) area[i] += 16;
      }
      area.forEach((a, i) => { if (a < 900) bad.push(`${L.id}:${i}번 칸 ${a}px²`); });
    }
    log.push(`칸 넓이:         ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 3) 판 상태: 전부 목표색이면 완성 · 하나라도 다르면 미완 · 다시 칠하면 고쳐짐 · 처음부터
  {
    const bad = [];
    for (const L of LEVELS) {
      const g = createMatch(L);
      if (g.solved || g.count) bad.push(`${L.id}: 처음부터 맞음`);
      L.regions.forEach((r, i) => g.paint(i, r.color));
      if (!g.solved) bad.push(`${L.id}: 다 맞게 칠했는데 미완`);
      const wrong = L.palette.find(n => n !== L.regions[0].color);
      g.paint(0, wrong);
      if (g.solved) bad.push(`${L.id}: 틀린 칸이 있는데 완성`);
      g.paint(0, L.regions[0].color);
      if (!g.solved) bad.push(`${L.id}: 다시 칠해도 안 고쳐짐`);
      g.reset();
      if (g.count) bad.push(`${L.id}: 처음부터가 안 지워짐`);
    }
    log.push(`판정:            ${bad.length ? 'FAIL → ' + bad.join(' ') : 'OK'}`);
  }

  // 4) 화면
  const strip = document.getElementById('match-strip');
  const cv = document.getElementById('m-board');
  const on = document.getElementById('screen-match')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 400; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(같은 색 칠하기 화면을 열고 다시 돌릴 것)'));

  /* 5) 화면 좌표로 실제로 칠해 본다: 팔레트에서 첫 칸의 목표색을 찍고,
        그 칸 안쪽 한 점을 찍은 뒤, 그 자리 픽셀이 그 색이 됐는지 본다.
        배치(가로/세로)는 화면과 같은 규칙(칠할 판이 더 큰 쪽)으로 고른다. */
  if (on && cv?.width) {
    const paper = document.getElementById('match-paper');
    const cur = strip.querySelector('.lvl.is-on')?.dataset.lvl;
    const L = LEVELS.find(x => x.id === cur);
    const t = cv.getContext('2d').getTransform();
    const fitOf = (B) => {
      const S = Math.min(cv.width / B.w, cv.height / B.h);
      return { S, OX: Math.round(cv.width / 2 - (B.x + B.w / 2) * S),
               OY: Math.round(cv.height / 2 - (B.y + B.h / 2) * S) };
    };
    const lay = Object.values(LAYOUTS).reduce((a, b) =>
      fitOf(b.box).S * b.R.s > fitOf(a.box).S * a.R.s ? b : a);
    const { S, OX, OY } = fitOf(lay.box);
    const same = Math.abs(t.e - OX) < 2 && Math.abs(t.f - OY) < 2;
    let res = '건너뜀(단계를 못 찾음)';
    if (L && same) {
      strip.querySelector('.lvl.is-on')?.click();       // 깨끗한 판에서 시작
      await sleep(80);
      /* 첫 칸에서 맨 위로 짚히고, 화면에서 아직 흰 자리 하나.
         (흰 자리여야 한다 — 사과의 반짝이 선 같은 장식 위를 고르면
          칠해도 잉크색이 그대로라 점검이 헛짚는다. 실제로 그랬다.) */
      const k = (lay.R.s - 44) / PIC;                     // index.js 의 PAD=22
      const bc = cv.getContext('2d');
      const viewOf = (p) => ({ x: lay.R.x + 22 + p.x * k, y: lay.R.y + 22 + p.y * k });
      const pxAt = (v) => bc.getImageData(Math.round(v.x * S + OX), Math.round(v.y * S + OY), 1, 1).data;
      let view = null;
      for (let y = 10; y < PIC && !view; y += 6) for (let x = 10; x < PIC && !view; x += 6) {
        if (hitRegion(L, x, y) !== 0) continue;
        const v = viewOf({ x, y }), d = pxAt(v);
        // 칸 안쪽 깊숙이 — hitRegion 은 테두리 바깥 7px 까지 그 칸으로 쳐 주므로,
        // 가장자리 점을 고르면 칠해도 그 자리는 칸 밖이라 흰색이다.
        const deep = [[-12, 0], [12, 0], [0, -12], [0, 12]].every(([dx, dy]) => hitRegion(L, x + dx, y + dy) === 0);
        if (d[0] > 245 && d[1] > 245 && d[2] > 245 && deep)
          view = v;
      }
      const sw = swatchOf(L.palette.indexOf(L.regions[0].color), L.palette.length, lay.pal);
      const r = paper.getBoundingClientRect();
      const client = (v) => ({ x: r.left + (v.x * S + OX) * (r.width / cv.width),
                               y: r.top + (v.y * S + OY) * (r.height / cv.height) });
      const tap = (v) => {
        const c = client(v);
        for (const ty of ['pointerdown', 'pointerup']) {
          const ev = new PointerEvent(ty, { pointerId: 96, pointerType: 'pen', isPrimary: true,
            clientX: c.x, clientY: c.y, pressure: .6, bubbles: true, cancelable: true,
            buttons: ty === 'pointerup' ? 0 : 1 });
          (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
        }
      };
      tap(sw); await sleep(60);
      tap(view); await sleep(120);
      const px = pxAt(view);
      const hex = C[L.regions[0].color];
      const tg = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
      const d = Math.hypot(px[0] - tg[0], px[1] - tg[1], px[2] - tg[2]);
      res = d < 12 ? 'OK' : `FAIL (칠한 자리 색 rgb(${px[0]},${px[1]},${px[2]}) ≠ ${hex})`;
      strip.querySelector('.lvl.is-on')?.click();       // 칠한 것을 지운다
      await sleep(80);
    } else if (!same) {
      res = `FAIL (원점이 어긋남: 화면 ${t.e},${t.f} ≠ 계산 ${OX},${OY})`;
    }
    log.push(`화면에서 칠하기:  ${res} (${lay === LAYOUTS.wide ? '가로' : '세로'} 배치)`);
  }

  return log.join('\n');
})()
