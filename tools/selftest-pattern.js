/* 규칙 찾기 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (규칙 찾기 화면에서).

   문제·판정(levels.js)을 직접 불러 시험하므로 아이가 모은 별을 건드리지
   않는다. 화면 쪽은 **실제로 카드를 끌어다 놓아** 판정 좌표가 맞는지까지 본다
   (첫 줄만 채우고 단계를 다시 열어 지운다 — 단계가 끝나지 않으니 별도 안 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, seqOf, choicesOf, buildPattern, blankBox, cardAt, dropAt, fits } =
    await import('/js/pattern/levels.js' + q);
  const { BOXES, SOLVED_FILL } = await import('/js/pattern/index.js');   // 화면이 쓰는 상자를 그대로 (?t 없이)
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };

  // 1) 구성
  {
    const by = { 1: 0, 2: 0, 3: 0 }, ids = new Set(), names = new Set();
    for (const L of LEVELS) { by[L.hard]++; ids.add(L.id); names.add(L.name); }
    const ok = LEVELS.length === 9 && by[1] === 3 && by[2] === 3 && by[3] === 3 && ids.size === 9 && names.size === 9
             && LEVELS.every(L => L.rows.length === 4);
    log.push(`구성: ${LEVELS.length}단계 (하${by[1]} 중${by[2]} 상${by[3]}) · 단계마다 줄 4 ${ok ? 'OK' : 'FAIL'}`);
    const keys = new Set(LEVELS.flatMap(L => [L.chip, ...L.rows.flatMap(r => r.items), ...L.decoys]));
    const miss = [];
    for (const k of keys) {
      const r = await fetch('/assets/art/' + k + '.svg', { method: 'HEAD' }).catch(() => null);
      if (!r?.ok) miss.push(k);
    }
    log.push(`그림 ${keys.size}종: ${miss.length ? 'FAIL 없음 → ' + miss.join(',') : 'OK'}`);
  }

  // 2) 줄마다, 두 배치 모두
  const inside = (r, B) => r.x >= B.x && r.y >= B.y && r.x + r.w <= B.x + B.w && r.y + r.h <= B.y + B.h;
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  let fails = 0, count = 0;
  for (const L of LEVELS) {
    const bad = [];
    L.rows.forEach((row, ri) => {
      count++;
      const seq = seqOf(row), ans = seq[row.blank];
      const kinds = new Set(row.pat).size;
      if (row.items.length !== kinds || new Set(row.items).size !== kinds) bad.push(`${ri}: 그림 수가 규칙과 다름`);
      // 빈칸 앞에 규칙이 한 바퀴 넘게 보여야 알아낼 수 있다
      if (row.len < row.pat.length * 2 || row.blank >= row.len) bad.push(`${ri}: 줄 길이·빈칸`);
      if (L.hard === 1 && (row.pat !== 'AB' || row.blank !== row.len - 1)) bad.push('하는 AB · 맨 끝');
      if (L.hard === 2 && row.blank !== row.len - 1) bad.push('중은 맨 끝');
      const ch = choicesOf(L, ri);
      if (ch.filter(k => k === ans).length !== 1) bad.push(`${ri}: 정답 카드가 하나가 아님`);
      if (new Set(ch).size !== ch.length) bad.push(`${ri}: 같은 카드`);
      if (L.hard === 3 && !ch.some(k => !row.items.includes(k))) bad.push(`${ri}: 상인데 헷갈리는 카드 없음`);
      if (L.hard < 3 && ch.some(k => !row.items.includes(k))) bad.push(`${ri}: 하·중에 줄 밖 카드`);
      for (const tall of [false, true]) {
        const B = buildPattern(L, ri, tall);
        const box = BOXES[tall ? 'tall' : 'wide'];
        if (JSON.stringify(B.cards.map(c => c.key)) !== JSON.stringify(ch)) bad.push('배치마다 카드가 다름');
        const R = B.rows[ri];
        if (R.answer !== ans) bad.push('판과 문제가 다름');
        const rects = [...B.rows, ...B.cards];
        if (rects.some(r => !inside(r, box))) bad.push('상자 밖');
        for (let i = 0; i < rects.length; i++)
          for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i], rects[j])) bad.push('겹침');
        // 칸 그림이 줄 안에, 서로 안 겹치게, 너무 작지 않게
        R.cells.forEach((c, j) => {
          const b = blankBox(c);
          if (!inside(b, R)) bad.push('칸이 줄 밖');
          if (j && c.x - R.cells[j - 1].x < c.size * 1.22) bad.push('칸끼리 겹침');
          if (c.size < 50) bad.push('그림이 너무 작음');
        });
        B.cards.forEach((C, k) => {
          if (cardAt(B, C.x + C.w / 2, C.y + C.h / 2) !== k) bad.push('카드 짚기');
          if (fits(B, ri, k) !== (C.key === ans)) bad.push('맞춤 판정');
          if (dropAt(B, ri, C.x + C.w / 2, C.y + C.h / 2)) bad.push('카드 자리가 곧 빈칸');
        });
        const bl = blankBox(R.cells[row.blank]);
        if (!dropAt(B, ri, bl.x + bl.w / 2, bl.y + bl.h / 2)) bad.push('빈칸 판정');
        // 다른 줄 빈칸에 놓으면 안 들어간다
        B.rows.forEach((O, oi) => {
          if (oi === ri) return;
          const ob = blankBox(O.cells.find(c => c.blank));
          if (dropAt(B, ri, ob.x + ob.w / 2, ob.y + ob.h / 2)) bad.push('남의 줄 빈칸에 들어감');
        });
      }
    });
    if (bad.length) { fails++; log.push(`${HARD[L.hard]} ${L.id}: FAIL → ${[...new Set(bad)].slice(0, 4).join(' · ')}`); }
  }
  log.push(`9단계 ${count}줄 × 두 배치: ${fails ? fails + '단계 FAIL' : 'OK'}`);

  // 3) 화면
  const strip = document.getElementById('pattern-strip');
  const cv = document.getElementById('pt-board');
  const on = document.getElementById('screen-pattern')?.classList.contains('is-active');
  for (let i = 0; on && i < 60 && cv.width < 300; i++) await sleep(50);
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length === LEVELS.length && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(규칙 찾기 화면을 열고 다시 돌릴 것)'));

  /* 4) 화면 좌표 → 판정 좌표. 첫 줄에서 틀린 카드를 끌어다 놓으면 빈칸 그대로,
        맞는 카드를 놓으면 채워진다(바탕이 SOLVED_FILL). */
  if (on && cv?.width) {
    const paper = document.getElementById('pattern-paper');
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
      strip.querySelector('.lvl.is-on')?.click();          // 첫 줄부터
      await sleep(80);
      const B = buildPattern(L, 0, tall);
      const r = paper.getBoundingClientRect();
      const toClient = (p) => ({ x: r.left + (p.x * F.S + F.OX) * (r.width / cv.width),
                                 y: r.top + (p.y * F.S + F.OY) * (r.height / cv.height) });
      const send = (ty, x, y) => {
        const ev = new PointerEvent(ty, { pointerId: 97, pointerType: 'pen', isPrimary: true,
          clientX: x, clientY: y, pressure: .6, width: 2, height: 2,
          bubbles: true, cancelable: true, buttons: ty === 'pointerup' ? 0 : 1 });
        (ty === 'pointerdown' ? paper : window).dispatchEvent(ev);
      };
      const bl = blankBox(B.rows[0].cells.find(c => c.blank));
      const drag = async (C) => {
        const a = toClient({ x: C.x + C.w / 2, y: C.y + C.h / 2 });
        const z = toClient({ x: bl.x + bl.w / 2, y: bl.y + bl.h / 2 });
        send('pointerdown', a.x, a.y);
        for (let k = 1; k <= 16; k++) send('pointermove', a.x + (z.x - a.x) * k / 16, a.y + (z.y - a.y) * k / 16);
        send('pointerup', z.x, z.y);
        await sleep(120);
      };
      const hex = parseInt(SOLVED_FILL.slice(1), 16), want = [hex >> 16, (hex >> 8) & 255, hex & 255];
      const filled = () => {
        const d = cv.getContext('2d').getImageData(((bl.x + bl.w / 2) * F.S + F.OX) | 0,
                                                   ((bl.y + 5) * F.S + F.OY) | 0, 1, 1).data;
        return Math.abs(d[0] - want[0]) + Math.abs(d[1] - want[1]) + Math.abs(d[2] - want[2]) < 24;
      };
      const ans = B.rows[0].answer;
      const wrong = B.cards.find(C => C.key !== ans), right = B.cards.find(C => C.key === ans);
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
