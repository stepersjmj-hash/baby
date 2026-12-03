/* 세어서 잇기 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (세어서 잇기 화면에서).

   문제·판정(levels.js)을 직접 불러 시험하므로 아이가 모은 별을 건드리지
   않는다. 화면 쪽은 **실제로 선을 그어** 판정 좌표가 맞는지까지 본다 —
   "선은 손끝을 따라가는데 판정만 어긋나는" 버그를 잡으려는 것이다. */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, THEMES, buildLink, hitLink, linkOk, itemAt } = await import('/js/link/levels.js' + q);
  const { BOXES } = await import('/js/link/index.js');      // 화면이 쓰는 상자를 그대로 (?t 없이)
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };
  const WANT = { 1: { g: 3, n: 3, min: 1, max: 5 }, 2: { g: 4, n: 4, min: 1, max: 9 },
                 3: { g: 4, n: 5, min: 4, max: 10 } };

  // 1) 구성: 30문제, 난이도별 10개, id 겹침 없음, 그림 키가 다 있다
  {
    const by = { 1: 0, 2: 0, 3: 0 }, ids = new Set();
    for (const L of LEVELS) { by[L.hard]++; ids.add(L.id); }
    const ok = LEVELS.length === 30 && by[1] === 10 && by[2] === 10 && by[3] === 10 && ids.size === 30;
    log.push(`구성: ${LEVELS.length}문제 (하${by[1]} 중${by[2]} 상${by[3]}) ${ok ? 'OK' : 'FAIL'}`);
    const keys = [...new Set(Object.values(THEMES).flatMap(t => [t.ico, ...t.kinds]))];
    const miss = [];
    for (const k of keys) {
      const r = await fetch('/assets/art/' + k + '.svg', { method: 'HEAD' }).catch(() => null);
      if (!r?.ok) miss.push(k);
    }
    log.push(`그림 ${keys.length}종: ${miss.length ? 'FAIL 없음 → ' + miss.join(',') : 'OK'}`);
  }

  // 2) 문제마다, 두 배치 모두: 개수·카드 규칙 · 물건이 상자 안 · 안 겹침 ·
  //    점·카드가 겹치지 않음 · 옳게 이으면 다 맞고 틀리게 이으면 안 맞음
  let fails = 0;
  for (const L of LEVELS) {
    const bad = [];
    const W = WANT[L.hard];
    for (const tall of [false, true]) {
      const b = buildLink(L, tall);
      const cs = b.groups.map(g => g.count);
      if (b.groups.length !== W.g) bad.push('상자 수');
      if (b.numbers.length !== W.n) bad.push('카드 수');
      if (new Set(cs).size !== cs.length) bad.push('개수 겹침');
      if (cs.some(c => c < W.min || c > W.max)) bad.push('개수 범위');
      if (new Set(b.numbers.map(n => n.value)).size !== b.numbers.length) bad.push('카드 겹침');
      for (const g of b.groups) {
        if (g.items.length !== g.count) bad.push('물건 수');
        if (g.size < 44) bad.push('물건이 너무 작음');
        for (const it of g.items)
          if (it.x - g.size / 2 < g.x - 2 || it.x + g.size / 2 > g.x + g.w + 2 ||
              it.y - g.size / 2 < g.y - 2 || it.y + g.size / 2 > g.y + g.h + 2) bad.push('상자 밖');
        for (let i = 0; i < g.items.length; i++)
          for (let j = i + 1; j < g.items.length; j++)
            if (Math.hypot(g.items[i].x - g.items[j].x, g.items[i].y - g.items[j].y) < g.size * 0.9)
              bad.push('물건 겹침');
        // 점·물건을 짚으면 그 상자로 잡힌다
        const h = hitLink(b, g.dot.x, g.dot.y);
        if (h?.side !== 'g' || b.groups[h.i] !== g) bad.push('상자 점 판정');
        const it = itemAt(b, g.items[0].x, g.items[0].y);
        if (!it || b.groups[it.g] !== g) bad.push('물건 짚기');
        if (!b.numbers.some(n => n.value === g.count)) bad.push('맞는 카드 없음');
      }
      b.numbers.forEach((n, k) => {
        const h = hitLink(b, n.dot.x, n.dot.y);
        if (h?.side !== 'n' || h.i !== k) bad.push('카드 점 판정');
        const c = hitLink(b, n.x + n.w / 2, n.y + n.h / 2);
        if (c?.side !== 'n' || c.i !== k) bad.push('카드 짚기');
      });
      // 옳게 / 틀리게
      b.groups.forEach((g, gi) => {
        b.numbers.forEach((n, k) => {
          if (linkOk(b, gi, k) !== (g.count === n.value)) bad.push('판정');
        });
      });
    }
    // 배치를 바꿔도 같은 문제
    const a = buildLink(L, false), c = buildLink(L, true);
    if (JSON.stringify(a.groups.map(g => [g.kind, g.count])) !== JSON.stringify(c.groups.map(g => [g.kind, g.count])) ||
        JSON.stringify(a.numbers.map(n => n.value)) !== JSON.stringify(c.numbers.map(n => n.value)))
      bad.push('배치마다 문제가 다름');
    if (bad.length) { fails++; log.push(`${HARD[L.hard]} ${L.id} ${L.name}: FAIL → ${[...new Set(bad)].slice(0, 4).join(' · ')}`); }
  }
  log.push(`30문제 × 두 배치: ${fails ? fails + '문제 FAIL' : 'OK'}`);

  // 3) 화면
  const strip = document.getElementById('link-strip');
  const cv = document.getElementById('lk-board');
  const on = document.getElementById('screen-link')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 300; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(세어서 잇기 화면을 열고 다시 돌릴 것)'));

  /* 4) 화면 좌표 → 판정 좌표. **실제로 선을 그어 본다.**
        한 쌍만 이으므로 단계가 끝나지 않는다 = 별은 안 붙는다.
        이은 흔적은 그 단계를 다시 열어 지운다. */
  if (on && cv?.width) {
    const paper = document.getElementById('link-paper');
    const cur = strip.querySelector('.lvl.is-on')?.dataset.lvl;
    const L = LEVELS.find(x => x.id === cur);
    const t = cv.getContext('2d').getTransform();
    const fitOf = (box) => {
      const S = Math.min(cv.width / box.w, cv.height / box.h);
      return { S, OX: Math.round(cv.width / 2 - (box.x + box.w / 2) * S),
               OY: Math.round(cv.height / 2 - (box.y + box.h / 2) * S) };
    };
    const fw = fitOf(BOXES.wide), ft = fitOf(BOXES.tall);
    const tall = ft.S > fw.S, F = tall ? ft : fw;
    const same = Math.abs(t.e - F.OX) < 2 && Math.abs(t.f - F.OY) < 2;
    let res = '건너뜀(단계를 못 찾음)';
    if (L && same) {
      const b = buildLink(L, tall);
      const r = paper.getBoundingClientRect();
      const toClient = (p) => ({ x: r.left + (p.x * F.S + F.OX) * (r.width / cv.width),
                                 y: r.top + (p.y * F.S + F.OY) * (r.height / cv.height) });
      const send = (ty, x, y) => {
        const ev = new PointerEvent(ty, { pointerId: 98, pointerType: 'pen', isPrimary: true,
          clientX: x, clientY: y, pressure: .6, width: 2, height: 2,
          bubbles: true, cancelable: true, buttons: ty === 'pointerup' ? 0 : 1 });
        (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
      };
      const stroke = async (from, to) => {
        const a = toClient(from), z = toClient(to);
        send('pointerdown', a.x, a.y);
        for (let k = 1; k <= 16; k++) send('pointermove', a.x + (z.x - a.x) * k / 16, a.y + (z.y - a.y) * k / 16);
        send('pointerup', z.x, z.y);
        await sleep(100);
      };
      // 이은 선은 두 점의 한가운데를 지난다 — 거기 잉크가 생기는지 본다
      const inkAt = (p) => {
        const d = cv.getContext('2d').getImageData((p.x * F.S + F.OX) | 0, (p.y * F.S + F.OY) | 0, 1, 1).data;
        return d[3] > 100;
      };
      const g = b.groups[0];
      const wrongK = b.numbers.findIndex(n => n.value !== g.count);
      const rightK = b.numbers.findIndex(n => n.value === g.count);
      const mid = (k) => ({ x: (g.dot.x + b.numbers[k].dot.x) / 2, y: (g.dot.y + b.numbers[k].dot.y) / 2 });
      const before = inkAt(mid(rightK));
      await stroke(g.dot, b.numbers[wrongK].dot);              // 틀린 카드 — 안 이어져야
      const wrongInk = inkAt(mid(wrongK));
      await stroke({ x: b.numbers[rightK].x + 20, y: b.numbers[rightK].y + 20 },   // 카드에서 상자로
                   { x: g.items[0].x, y: g.items[0].y });
      const rightInk = inkAt(mid(rightK));
      res = (!before && !wrongInk && rightInk) ? 'OK'
          : `FAIL (전 ${before} · 틀린 선 ${wrongInk} · 맞는 선 ${rightInk})`;
      strip.querySelector('.lvl.is-on')?.click();
      await sleep(80);
    } else if (!same) {
      res = `FAIL (원점이 어긋남: 화면 ${t.e},${t.f} ≠ 계산 ${F.OX},${F.OY})`;
    }
    log.push(`선 긋기(${tall ? '세로' : '가로'} 배치): ${res}`);
  }
  return log.join('\n');
})()
