/* 따라 그리기류(선 긋기·한글·숫자·영어·이름·미로·점 잇기) 자가 점검.
   브라우저 콘솔에 붙여넣어 돌린다.

   판정은 엔진(core/trace.js)을 직접 불러 시험하므로 아이가 모은 별(진행 기록)을
   건드리지 않는다. 화면 쪽은 지금 열려 있는 코스가 제대로 떴는지만 훑는다. */
(async () => {
  const q = '?t=' + Date.now();
  const { buildLevel, createTracer } = await import('/js/core/trace.js' + q);
  const COURSES = {
    '선 긋기': [(await import('/js/trace/lines.js' + q)).LINES, 44],
    '한글':    [(await import('/js/trace/hangul.js' + q)).HANGUL, 40],
    '숫자':    [(await import('/js/trace/numbers.js' + q)).NUMBERS, 40],
    '영어':    [(await import('/js/trace/english.js' + q)).ENGLISH, 40],
    // 이름 쓰기는 음절 하나가 판 하나다 (3c "한 글자씩") — 음절마다 시험한다
    // 예전 가족 이름 + 설정에서 넣을 법한 이름(SYL 표에 없는 글자는 틀로 짠다)
    '이름':    [await (async () => { const N = await import('/js/trace/names.js' + q);
                  return [...N.NAMES, ...['김빛나', '박서윤', '황보뤠', '정쌍꽃', '홍흰훈'].map(n => N.nameEntry({ name: n }))]
                    .flatMap(E => E.syllables.map(s => ({ ...s, name: E.name + '·' + s.ch }))); })(), 30],
    '미로':    [(await import('/js/trace/maze.js' + q)).MAZES, 40],
    '점 잇기': [(await import('/js/trace/dots.js' + q)).DOTS, 60]
  };
  const log = [];

  /** 경로를 흔들며 따라가 본다 → 끝까지 갔는가 */
  const run = (level, tol, { wobble = 0, only = null, order = null } = {}) => {
    const b = buildLevel(level);
    const tr = createTracer(b.paths, { tol: level.tol ?? tol });
    for (const i of order || b.paths.map((_, k) => k)) {
      const fn = only || level.strokes[i];
      for (let k = 0; k <= 260; k++) {
        const p = fn(k / 260);
        tr.feed(p.x + Math.sin(k * 1.7) * wobble, p.y + Math.cos(k * 2.1) * wobble);
      }
    }
    return { done: tr.finished, ratio: tr.overall() };
  };

  // 1) 손을 떨며 따라 그리면 모든 단계가 완성되어야 한다.
  //    흔들림은 허용 오차의 3분의 1 — 아이 손 정도로 잡았다.
  for (const [name, [levels, tol]] of Object.entries(COURSES)) {
    const bad = [];
    for (const L of levels) {
      const w = (L.tol ?? tol) / 3;
      const r = run(L, tol, { wobble: w });
      if (!r.done) bad.push(`${L.name}(${(r.ratio * 100).toFixed(0)}%)`);
    }
    log.push(`${(name + '        ').slice(0, 8)} ${String(levels.length).padStart(2)}단계 완주  ` +
             (bad.length ? `FAIL → ${bad.join(' ')}` : 'OK'));
  }

  // 2) 길 밖으로만 그으면 한 발짝도 나가면 안 된다
  {
    const L = COURSES['선 긋기'][0][0];
    const tr = createTracer(buildLevel(L).paths, { tol: 44 });
    for (let k = 0; k <= 100; k++) tr.feed(150 + 7 * k, 660);
    log.push(`길 밖:            ${tr.overall() === 0 ? 'OK' : `FAIL (${tr.overall()})`}`);
  }

  // 3) 시작점에서 끝점으로 곧장 그어서는 그 획이 통과되지 않아야 한다.
  //    획 하나하나를 다 본다 — 앞 획은 정직하게 따라간 뒤 그 획만 질러간다.
  //    (한 획짜리 단계만 보던 때는 글자 대부분이 검사에서 빠졌다.
  //     영어가 대문자+소문자 한 쌍이 되면서 26단계가 통째로 빠져 드러났다.)
  //    원래 직선인 획(가로줄·ㅡ·ㅣ 등)은 그게 정답이므로 제외한다.
  const shortcut = [];
  let curved = 0;
  for (const [name, [levels, tol0]] of Object.entries(COURSES)) {
    for (const L of levels) {
      const tol = L.tol ?? tol0;
      const b = buildLevel(L);
      for (let k = 0; k < b.paths.length; k++) {
        const pts = b.paths[k];
        const a = pts[0], z = pts[pts.length - 1];
        const span = Math.hypot(z.x - a.x, z.y - a.y);
        if (span < 200) continue;                       // 시작=끝 인 닫힌 도형
        // 경로가 그 직선에서 얼마나 벗어나는지 — 허용 오차 안이면 애초에 직선이다
        const off = Math.max(...pts.map(q =>
          Math.abs((z.x - a.x) * (a.y - q.y) - (a.x - q.x) * (z.y - a.y)) / span));
        if (off < tol) continue;
        curved++;
        const tr = createTracer(b.paths, { tol });
        for (let i = 0; i < k; i++)                     // 앞 획은 정직하게
          for (let s = 0; s <= 300; s++) { const q = L.strokes[i](s / 300); tr.feed(q.x, q.y); }
        const before = tr.stroke;
        for (let s = 0; s <= 300; s++)
          tr.feed(a.x + (z.x - a.x) * s / 300, a.y + (z.y - a.y) * s / 300);
        if (tr.stroke > before) shortcut.push(`${name}/${L.name}#${k + 1}`);
      }
    }
  }
  log.push(`질러가기 방지:     ${shortcut.length ? `FAIL → ${shortcut.join(' ')}` : `OK (굽은 획 ${curved}개)`}`);

  // 4) 획순 — 마지막 획을 먼저 그어서는 완성되지 않아야 한다.
  //    ㄷ·ㅅ·ㅌ·5 처럼 마지막 획의 시작점이 1획과 같은 글자는 그 점 하나만
  //    인정돼 진행률이 몇 % 나온다. 그건 옳은 동작이라 "완성 안 됨" 으로 본다.
  const order = [];
  let maxRatio = 0;
  for (const [name, [levels, tol]] of Object.entries(COURSES)) {
    for (const L of levels) {
      if (L.strokes.length < 2) continue;
      const r = run(L, tol, { order: [L.strokes.length - 1] });
      maxRatio = Math.max(maxRatio, r.ratio);
      if (r.done || r.ratio > 0.25) order.push(`${name}/${L.name}(${(r.ratio * 100).toFixed(0)}%)`);
    }
  }
  log.push(`획순 지키기:       ${order.length ? `FAIL → ${order.join(' ')}`
                                              : `OK (샌 진행률 최대 ${(maxRatio * 100).toFixed(1)}%)`}`);

  // 5) 미로 — 해답이 벽을 뚫고 지나가지 않아야 한다.
  //    원형 미로(벽이 rect 가 아니라 선 = wallPaths)를 넣으면서 생긴 검사다.
  //    호를 곧은 선으로 이으면 벽을 가로지르는데, 그림만 봐서는 잘 안 보인다.
  {
    const sign = (p, q, r) =>
      Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const crosses = (a, b, c, d) =>
      sign(a, b, c) * sign(a, b, d) < 0 && sign(c, d, a) * sign(c, d, b) < 0;
    const bad = [];
    let checked = 0;
    for (const L of COURSES['미로'][0]) {
      if (!L.wallPaths) continue;                       // 네모 미로는 칸으로 판정된다
      checked++;
      const segs = [];
      for (const w of L.wallPaths)
        for (let i = 1; i < w.length; i++) segs.push([w[i - 1], w[i]]);
      const p = buildLevel(L).paths[0];
      outer:
      for (let i = 1; i < p.length; i++) {
        const a = [p[i - 1].x, p[i - 1].y], b = [p[i].x, p[i].y];
        for (const [c, d] of segs)
          if (crosses(a, b, c, d)) { bad.push(L.name); break outer; }
      }
    }
    log.push(`원형 미로 ${String(checked).padStart(2)}개 벽:  ` +
             (bad.length ? `FAIL → ${bad.join(' ')}` : 'OK (해답이 벽을 안 지난다)'));
  }

  // 6) 이름 쓰기 — 서로 다른 자모의 가운데 선 사이가 1.6R 이상이어야 한다
  //    (4b "글자 짜임 다듬기" 규칙 ①). 길 사이에 0.6R 빈 틈이 남는 거리다.
  //    R 은 그 음절의 길 굵기 — 받침 있으면 가늘다(rScale). 가까우면 길이 붙고
  //    판정이 옆 자모로 섞인다. 모음끼리(ㅐ·ㅚ·ㅢ·ㅝ — 한 덩어리 모음)는 뺀다.
  //    덤으로 ㅎ 가로획↔동그라미 ≥ 1.4R(규칙 ③)과 ㅊ·ㅎ 꼭지↔가로획 ≥ 1R(규칙 ④)도 본다.
  {
    const N = await import('/js/trace/names.js' + q);
    const bad = [];
    let worst = 1e9;
    const pts = (fns) => fns.flatMap(fn => Array.from({ length: 97 }, (_, i) => fn(i / 96)));
    const md = (A, B) => { let d = 1e9; for (const p of A) for (const r of B) d = Math.min(d, Math.hypot(p.x - r.x, p.y - r.y)); return d; };
    // 손질한 글자 전부 + 틀로 짜는 글자(11172자 중 37자마다 하나 — 모든 모음·받침 꼴이 걸린다)
    const auto = Array.from({ length: Math.ceil(11172 / 37) }, (_, i) => String.fromCharCode(0xAC00 + i * 37))
      .filter(ch => !N.SYLLABLES.includes(ch));
    for (const ch of [...N.SYLLABLES, ...auto]) {
      const R = N.NAME_ROAD * N.rScale(ch);
      const parts = N.sylParts(ch).map(p => ({ ...p, pts: pts(p.strokes) }));
      for (let a = 0; a < parts.length; a++)
        for (let b = a + 1; b < parts.length; b++) {
          if (parts[a].kind === 'vowel' && parts[b].kind === 'vowel') continue;
          if (parts[a].pair && parts[a].pair === parts[b].pair) continue;   // 쌍자음·겹받침 둘은 붙여 쓴다
          const d = md(parts[a].pts, parts[b].pts) / R;
          worst = Math.min(worst, d);
          if (d < 1.6 - 1e-3) bad.push(`${ch}(${parts[a].jamo}-${parts[b].jamo} ${d.toFixed(2)}R)`);
        }
      for (const P of parts) {
        if (!N.SYLLABLES.includes(ch)) break;    // 틀로 짠 글자의 ㅎ·ㅊ 속 간격은 상자에 가둬 줄인다(tight)
        const S2 = P.strokes;
        if (P.jamo === 'h' && md(pts([S2[1]]), pts([S2[2]])) / R < 1.4 - 1e-3) bad.push(`${ch}(ㅎ 가로-동그라미)`);
        if ((P.jamo === 'h' || P.jamo === 'ch') && md(pts([S2[0]]), pts([S2[1]])) / R < 1 - 1e-3) bad.push(`${ch}(꼭지)`);
      }
    }
    log.push(`이름 자모 틈:      ${bad.length ? `FAIL → ${bad.join(' ')}` : `OK (가장 좁은 곳 ${worst.toFixed(2)}R ≥ 1.6R)`}`);
  }

  // 7) 화면 — 지금 열려 있는 코스의 단계 칩과 캔버스
  const strip = document.getElementById('trace-strip');
  const cv = document.getElementById('t-guide');
  const on = document.getElementById('screen-trace')?.classList.contains('is-active');
  log.push(`화면: 칩 ${strip?.children.length ?? 0}개 · 캔버스 ${cv?.width}×${cv?.height} ` +
           (on ? ((strip?.children.length > 0 && cv?.width > 0) ? 'OK' : 'FAIL')
               : '(따라 그리기류 화면을 열고 다시 돌릴 것)'));

  return log.join('\n');
})()
