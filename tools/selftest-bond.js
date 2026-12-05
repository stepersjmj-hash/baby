/* 모으기 가르기 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (모으기 가르기 화면에서).

   문제·판정(levels.js)을 직접 불러 시험하므로 아이가 모은 별을 건드리지
   않는다. 화면 쪽은 **실제로 카드를 끌어다 놓아** 판정 좌표가 맞는지까지 본다
   (첫 문제만 풀고 단계를 다시 열어 지운다 — 단계가 끝나지 않으니 별도 안 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, THEMES, GEO, parse, buildBond, cardAt, dropAt, fits } =
    await import('/js/bond/levels.js' + q);
  const { BOXES, SOLVED_FILL } = await import('/js/bond/index.js');   // 화면이 쓰는 상자를 그대로 (?t 없이)
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };

  // 1) 구성
  {
    const by = { 1: 0, 2: 0, 3: 0 }, ids = new Set(), names = new Set();
    for (const L of LEVELS) { by[L.hard]++; ids.add(L.id); names.add(L.name); }
    const ok = LEVELS.length === 9 && by[1] === 3 && by[2] === 3 && by[3] === 3 && ids.size === 9 && names.size === 9;
    log.push(`구성: ${LEVELS.length}단계 (하${by[1]} 중${by[2]} 상${by[3]}) ${ok ? 'OK' : 'FAIL'}`);
    const keys = new Set();
    for (const L of LEVELS) {
      const th = THEMES[L.theme];
      keys.add(L.chip); keys.add(th.item); if (th.hero) keys.add(th.hero);
      for (const b of L.bonds) for (const k of b.items || []) keys.add(k);
    }
    const miss = [];
    for (const k of keys) {
      const r = await fetch('/assets/art/' + k + '.svg', { method: 'HEAD' }).catch(() => null);
      if (!r?.ok) miss.push(k);
    }
    log.push(`그림 ${keys.size}종: ${miss.length ? 'FAIL 없음 → ' + miss.join(',') : 'OK'}`);
  }

  // 2) 문제마다, 두 배치 모두
  const inside = (r, B) => r.x >= B.x && r.y >= B.y && r.x + r.w <= B.x + B.w && r.y + r.h <= B.y + B.h;
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  let fails = 0, count = 0;
  for (const L of LEVELS) {
    const bad = [];
    const maxW = { 1: 4, 2: 5, 3: 5 }[L.hard];
    L.bonds.forEach((bd, ri) => {
      count++;
      const P = parse(bd.expr);
      const [w, a, b] = P.box.map(c => c.n);
      if (w !== a + b || a < 1 || b < 1) bad.push(`${bd.expr} 수가 안 맞음`);
      if (w > maxW) bad.push(`${bd.expr} 난이도보다 큰 수`);
      if (P.answer > L.cards) bad.push(`${bd.expr} 정답 카드 없음`);
      if (L.hard < 3 && P.ask === 0) bad.push('하·중에 모으기');
      if (L.hard < 3 && P.box.some(c => c.num)) bad.push('하·중에 숫자 칸');
      for (const tall of [false, true]) {
        const B = buildBond(L, ri, tall);
        const box = BOXES[tall ? 'tall' : 'wide'];
        if (B.answer !== P.answer || B.ask !== P.ask) bad.push('판과 문제가 다름');
        const rects = [...B.boxes, ...B.cards];
        if (B.hero) rects.push({ x: B.hero.x - B.hero.size / 2, y: B.hero.y - B.hero.size / 2,
                                 w: B.hero.size, h: B.hero.size });
        if (rects.some(r => !inside(r, box))) bad.push('상자 밖');
        for (let i = 0; i < rects.length; i++)
          for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i], rects[j])) bad.push('겹침');
        // 물건이 제 칸 안에, 개수대로
        B.boxes.forEach((X) => {
          if (X.items.length !== X.n) bad.push('물건 개수');
          if (X.items.some(it => !inside({ x: it.x - it.size / 2, y: it.y - it.size / 2, w: it.size, h: it.size }, X)))
            bad.push('물건이 칸 밖');
          if (X.items.some(it => it.size < 40)) bad.push('물건이 너무 작음');
        });
        // 카드 짚기 · 빈칸 판정 · 맞춤 판정
        B.cards.forEach((C, k) => {
          if (cardAt(B, C.x + C.w / 2, C.y + C.h / 2) !== k) bad.push('카드 짚기');
          if (fits(B, k) !== (C.v === P.answer)) bad.push('맞춤 판정');
          if (dropAt(B, C.x + C.w / 2, C.y + C.h / 2)) bad.push('카드 자리가 곧 빈칸');
        });
        const T = B.boxes[B.ask];
        if (!dropAt(B, T.x + T.w / 2, T.y + T.h / 2)) bad.push('빈칸 판정');
        if (B.cards.filter((_, k) => fits(B, k)).length !== 1) bad.push('정답 카드가 하나가 아님');
      }
    });
    if (bad.length) { fails++; log.push(`${HARD[L.hard]} ${L.id}: FAIL → ${[...new Set(bad)].slice(0, 4).join(' · ')}`); }
  }
  log.push(`9단계 ${count}문제 × 두 배치: ${fails ? fails + '단계 FAIL' : 'OK'}`);

  // 3) 화면
  const strip = document.getElementById('bond-strip');
  const cv = document.getElementById('bd-board');
  const on = document.getElementById('screen-bond')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 300; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(모으기 가르기 화면을 열고 다시 돌릴 것)'));

  /* 4) 화면 좌표 → 판정 좌표. 틀린 카드를 끌어다 놓으면 빈칸 그대로,
        맞는 카드를 놓으면 채워진다(바탕이 SOLVED_FILL). 단계의 첫 문제만. */
  if (on && cv?.width) {
    const paper = document.getElementById('bond-paper');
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
      strip.querySelector('.lvl.is-on')?.click();          // 첫 문제부터
      await sleep(80);
      const B = buildBond(L, 0, tall);
      const r = paper.getBoundingClientRect();
      const toClient = (p) => ({ x: r.left + (p.x * F.S + F.OX) * (r.width / cv.width),
                                 y: r.top + (p.y * F.S + F.OY) * (r.height / cv.height) });
      const send = (ty, x, y) => {
        const ev = new PointerEvent(ty, { pointerId: 98, pointerType: 'pen', isPrimary: true,
          clientX: x, clientY: y, pressure: .6, width: 2, height: 2,
          bubbles: true, cancelable: true, buttons: ty === 'pointerup' ? 0 : 1 });
        (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
      };
      const T = B.boxes[B.ask];
      const drag = async (C) => {
        const a = toClient({ x: C.x + C.w / 2, y: C.y + C.h / 2 });
        const z = toClient({ x: T.x + T.w / 2, y: T.y + T.h / 2 });
        send('pointerdown', a.x, a.y);
        for (let k = 1; k <= 16; k++) send('pointermove', a.x + (z.x - a.x) * k / 16, a.y + (z.y - a.y) * k / 16);
        send('pointerup', z.x, z.y);
        await sleep(120);
      };
      const hex = parseInt(SOLVED_FILL.slice(1), 16), want = [hex >> 16, (hex >> 8) & 255, hex & 255];
      const filled = () => {
        const d = cv.getContext('2d').getImageData(((T.x + 44) * F.S + F.OX) | 0,
                                                   ((T.y + 11) * F.S + F.OY) | 0, 1, 1).data;
        return Math.abs(d[0] - want[0]) + Math.abs(d[1] - want[1]) + Math.abs(d[2] - want[2]) < 24;
      };
      const wrong = B.cards.find(C => C.v !== B.answer), right = B.cards.find(C => C.v === B.answer);
      const p0 = filled();
      await drag(wrong);
      const p1 = filled();
      await drag(right);
      const p2 = filled();
      res = (!p0 && !p1 && p2) ? 'OK' : `FAIL (전 ${p0} · 틀린 카드 ${p1} · 맞는 카드 ${p2})`;
      strip.querySelector('.lvl.is-on')?.click();          // 흔적 지우기
      await sleep(80);
    } else if (!same) {
      res = `FAIL (원점이 어긋남: 화면 ${t.e},${t.f} ≠ 계산 ${F.OX},${F.OY})`;
    }
    log.push(`끌어다 놓기(${tall ? '세로' : '가로'} 배치): ${res}`);
  }
  return log.join('\n');
})()
