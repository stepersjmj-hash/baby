/* 블록 쌓기 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (블록 쌓기 화면에서).

   문제·판정(levels.js)을 직접 불러 시험하므로 아이가 모은 별을 건드리지
   않는다. 화면 쪽은 **실제로 블록을 끌어다 놓아** 판정 좌표가 맞는지까지 본다. */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, ANIMALS, buildStack, candAt, slotAt, fits, BW, BH, TOP } =
    await import('/js/stack/levels.js' + q);
  const { BOXES } = await import('/js/stack/index.js');     // 화면이 쓰는 상자를 그대로 (?t 없이)
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };
  const TOPN = { 1: 10, 2: 20, 3: 100 };

  // 1) 구성
  {
    const by = { 1: 0, 2: 0, 3: 0 }, ids = new Set();
    for (const L of LEVELS) { by[L.hard]++; ids.add(L.id); }
    const ok = LEVELS.length === 30 && by[1] === 10 && by[2] === 10 && by[3] === 10 && ids.size === 30;
    log.push(`구성: ${LEVELS.length}문제 (하${by[1]} 중${by[2]} 상${by[3]}) ${ok ? 'OK' : 'FAIL'}`);
    const miss = [];
    for (const k of Object.keys(ANIMALS)) {
      const r = await fetch('/assets/art/' + k + '.svg', { method: 'HEAD' }).catch(() => null);
      if (!r?.ok) miss.push(k);
    }
    log.push(`동물 그림 ${Object.keys(ANIMALS).length}종: ${miss.length ? 'FAIL 없음 → ' + miss.join(',') : 'OK'}`);
  }

  // 2) 문제마다, 두 배치 모두
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y - TOP < b.y + b.h && b.y - TOP < a.y + a.h;
  let fails = 0;
  for (const [li, L] of LEVELS.entries()) {
    const bad = [];
    for (const tall of [false, true]) {
      const b = buildStack(L, li, tall);
      if (L.hard === 1 && b.towers.length !== 1) bad.push('하는 탑 하나');
      if (L.hard > 1 && b.towers.length !== 2) bad.push('중·상은 탑 둘');
      b.towers.forEach((T, t) => {
        if (T.values.some(v => v < 1 || v > TOPN[L.hard])) bad.push('수 범위');
        const cs = b.cands.filter(c => c.t === t);
        if (cs.length !== L.pick) bad.push('고를 블록 수');
        if (cs.filter(c => c.value === T.answer).length !== 1) bad.push('정답이 하나가 아님');
        if (new Set(cs.map(c => c.value)).size !== cs.length) bad.push('같은 수 블록');
        if (cs.some(c => c.value < 1 || c.value > TOPN[L.hard])) bad.push('헷갈리는 수 범위');
        // 정답 블록을 빈칸에 놓으면 들어가고, 다른 블록은 안 들어간다
        cs.forEach(c => {
          const k = b.cands.indexOf(c);
          const sx = T.slot.x + BW / 2, sy = T.slot.y + BH / 2;
          if (slotAt(b, sx, sy) !== t) bad.push('빈칸 판정');
          if (fits(b, k, t) !== (c.value === T.answer)) bad.push('맞춤 판정');
          if (candAt(b, c.x + BW / 2, c.y + BH / 2) !== k) bad.push('블록 짚기');
        });
        // 남의 탑 빈칸에는 정답 수라도 안 들어간다 (모양이 다르다)
        b.towers.forEach((_, u) => {
          if (u !== t && cs.some(c => fits(b, b.cands.indexOf(c), u))) bad.push('남의 탑에 들어감');
        });
      });
      // 고를 블록끼리·탑과 안 겹친다
      for (let i = 0; i < b.cands.length; i++) {
        for (let j = i + 1; j < b.cands.length; j++) if (overlap(b.cands[i], b.cands[j])) bad.push('블록 겹침');
        for (const T of b.towers) {
          const col = { x: T.x - BW / 2, y: T.slot.y - (T.values.length - 1 - T.gap) * BH, w: BW,
                        h: T.values.length * BH };
          if (overlap(b.cands[i], col)) bad.push('탑과 겹침');
        }
        const B = BOXES[tall ? 'tall' : 'wide'], c = b.cands[i];
        if (c.x < B.x || c.x + c.w > B.x + B.w || c.y - TOP < B.y || c.y + c.h > B.y + B.h) bad.push('상자 밖');
      }
    }
    const a = buildStack(L, li, false), c = buildStack(L, li, true);
    if (JSON.stringify(a.cands.map(x => [x.value, x.t])) !== JSON.stringify(c.cands.map(x => [x.value, x.t])))
      bad.push('배치마다 문제가 다름');
    if (bad.length) { fails++; log.push(`${HARD[L.hard]} ${L.id}: FAIL → ${[...new Set(bad)].slice(0, 4).join(' · ')}`); }
  }
  log.push(`30문제 × 두 배치: ${fails ? fails + '문제 FAIL' : 'OK'}`);

  // 3) 화면
  const strip = document.getElementById('stack-strip');
  const cv = document.getElementById('st-board');
  const on = document.getElementById('screen-stack')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 300; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(블록 쌓기 화면을 열고 다시 돌릴 것)'));

  /* 4) 화면 좌표 → 판정 좌표. **실제로 끌어다 놓아 본다.**
        탑이 둘인 단계를 골라 하나만 채우므로 단계가 끝나지 않는다 = 별은 안 붙는다.
        탑이 하나뿐인 단계면 틀린 블록만 놓아 본다. 흔적은 단계를 다시 열어 지운다. */
  if (on && cv?.width) {
    const paper = document.getElementById('stack-paper');
    const cur = strip.querySelector('.lvl.is-on')?.dataset.lvl;
    const li = LEVELS.findIndex(x => x.id === cur);
    const L = LEVELS[li];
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
      const b = buildStack(L, li, tall);
      const r = paper.getBoundingClientRect();
      const toClient = (p) => ({ x: r.left + (p.x * F.S + F.OX) * (r.width / cv.width),
                                 y: r.top + (p.y * F.S + F.OY) * (r.height / cv.height) });
      const send = (ty, x, y) => {
        const ev = new PointerEvent(ty, { pointerId: 99, pointerType: 'pen', isPrimary: true,
          clientX: x, clientY: y, pressure: .6, width: 2, height: 2,
          bubbles: true, cancelable: true, buttons: ty === 'pointerup' ? 0 : 1 });
        (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
      };
      const drag = async (c, T) => {
        const a = toClient({ x: c.x + BW / 2, y: c.y + BH / 2 });
        const z = toClient({ x: T.slot.x + BW / 2, y: T.slot.y + BH / 2 });
        send('pointerdown', a.x, a.y);
        for (let k = 1; k <= 16; k++) send('pointermove', a.x + (z.x - a.x) * k / 16, a.y + (z.y - a.y) * k / 16);
        send('pointerup', z.x, z.y);
        await sleep(120);
      };
      // 빈칸 가운데 픽셀: 비었으면 흰 반투명, 채워지면 탑 색
      const slotPx = (T) => {
        const d = cv.getContext('2d').getImageData(((T.slot.x + 12) * F.S + F.OX) | 0,
                                                   ((T.slot.y + 12) * F.S + F.OY) | 0, 1, 1).data;
        return [d[0], d[1], d[2]];
      };
      const filledLook = (px) => !(px[0] > 230 && px[1] > 230 && px[2] > 230);
      const T = b.towers[0];
      const wrong = b.cands.find(c => c.t === 0 && c.value !== T.answer);
      const right = b.cands.find(c => c.t === 0 && c.value === T.answer);
      const p0 = filledLook(slotPx(T));
      await drag(wrong, T);
      const p1 = filledLook(slotPx(T));
      let p2 = null;
      if (b.towers.length > 1) { await drag(right, T); p2 = filledLook(slotPx(T)); }
      res = (!p0 && !p1 && (p2 === null || p2)) ? 'OK' + (p2 === null ? ' (탑 하나라 틀린 블록만)' : '')
          : `FAIL (전 ${p0} · 틀린 블록 ${p1} · 맞는 블록 ${p2})`;
      strip.querySelector('.lvl.is-on')?.click();
      await sleep(80);
    } else if (!same) {
      res = `FAIL (원점이 어긋남: 화면 ${t.e},${t.f} ≠ 계산 ${F.OX},${F.OY})`;
    }
    log.push(`끌어다 놓기(${tall ? '세로' : '가로'} 배치): ${res}`);
  }
  return log.join('\n');
})()
