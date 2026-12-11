/* 수 감각 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (수 감각 화면에서).
   문제 생성기(sense/levels.js)를 씨앗 200개로 시험하고, 화면이 떠 있으면
   지금 판을 실제로 눌러 본다 (한 문제만 — 단계가 끝나지 않으니 별은 안 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, ASK, MORE, SUB, ORDER, ROUNDS, DICE, MORE_ART, ORDER_ART, buildSense } =
    await import('/js/sense/levels.js' + q);
  const { EN_NAME } = await import('/js/core/english.js' + q);
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };

  // 1) 구성 · 클립 · 그림
  {
    const by = { 1: 0, 2: 0, 3: 0 };
    for (const L of LEVELS) by[L.hard]++;
    const bad = [];
    if (LEVELS.length !== 9 || by[1] !== 3 || by[2] !== 3 || by[3] !== 3) bad.push('단계 수');
    if (new Set(LEVELS.map(L => L.id)).size !== 9) bad.push('id 겹침');
    const pack = await (await fetch('/assets/voice/manifest.json' + q)).json();
    for (const t of Object.values(ASK)) if (!pack['ko-KR|' + t]) bad.push(t + ' 클립 없음');
    for (const L of LEVELS) {
      if (!EN_NAME[L.name]) bad.push(L.name + ' 영어 없음');
      else if (!pack['en-US|' + EN_NAME[L.name]]) bad.push(EN_NAME[L.name] + ' 클립 없음');
    }
    for (const k of new Set([...MORE_ART, ...ORDER_ART]))
      if (!(await fetch(`/assets/art/${k}.svg`, { method: 'HEAD' })).ok) bad.push(k + ' 그림 없음');
    log.push(`구성: ${LEVELS.length}단계 (하${by[1]} 중${by[2]} 상${by[3]}) · 클립·그림 ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 2) 단계마다 씨앗 200개
  const SEEDS = Array.from({ length: 200 }, (_, k) => 1000 + k * 7919);
  for (const L of LEVELS) {
    const bad = [];
    for (const seed of SEEDS) {
      const qs = buildSense(L, seed);
      if (JSON.stringify(qs) !== JSON.stringify(buildSense(L, seed))) bad.push('비결정적');
      if (qs.length !== ROUNDS) { bad.push('문제 수'); continue; }
      if (L.mode === 'more') {
        const P = MORE[L.hard];
        for (const r of qs) {
          const [a, b] = r.sides.map(s => s.n);
          if (a < P.lo || a > P.hi || b < P.lo || b > P.hi) bad.push('개수 범위');
          const d = Math.abs(a - b);
          if (d < P.d0 || d > P.d1) bad.push('차이');
          const want = r.ask === 'more' ? (a > b ? 0 : 1) : (a < b ? 0 : 1);
          if (r.answer !== want) bad.push('정답');
          for (const s of r.sides) {
            if (s.at.length !== s.n) bad.push('자리 수');
            for (const p of s.at) if (p.x < 0.05 || p.x > 0.95 || p.y < 0.05 || p.y > 0.95) bad.push('판 밖');
            for (let i = 0; i < s.at.length; i++) for (let j = i + 1; j < s.at.length; j++)
              if (Math.hypot(s.at[i].x - s.at[j].x, s.at[i].y - s.at[j].y) < 0.22) bad.push('겹침');
          }
          // 크기 속임수는 많은 쪽을 작게
          const [sa, sb] = r.sides.map(s => s.size);
          if (sa !== sb && (a > b) !== (sa < sb)) bad.push('속임수 방향');
          if (L.hard < 3 && (sa !== 1 || sb !== 1 || r.ask !== 'more')) bad.push('하·중 규칙');
        }
        if (L.hard === 3 && qs.filter(r => r.ask === 'less').length !== 2) bad.push('적은 쪽 둘');
      } else if (L.mode === 'sub') {
        const P = SUB[L.hard];
        for (const r of qs) {
          if (r.n < P.lo || r.n > P.hi) bad.push('수 범위');
          if (r.at.length !== r.n) bad.push('점 수');
          if (r.choices.length !== 3 || new Set(r.choices).size !== 3 || r.choices[r.answer] !== r.n) bad.push('카드');
          if (r.choices.some(c => c < 1)) bad.push('0 카드');
          if (P.dice && JSON.stringify(r.at.map(p => [p.x, p.y])) !== JSON.stringify(DICE[r.n])) bad.push('주사위 모양');
          if (r.ms !== P.ms) bad.push('보여 주는 시간');
        }
      } else {
        const sizes = ORDER[L.hard];
        for (const r of qs) {
          if (r.sizes.length !== sizes.length) bad.push('개수');
          if ([...r.order].sort().join() !== sizes.map((_, k) => k).join()) bad.push('순서가 섞임이 아님');
          if (r.order.every((v, k) => v === k)) bad.push('이미 정렬됨');
          for (let k = 1; k < sizes.length; k++) if (sizes[k] - sizes[k - 1] < 0.1) bad.push('크기 차이 작음');
        }
        if (new Set(qs.map(r => r.key)).size !== ROUNDS) bad.push('같은 그림');
      }
    }
    log.push(`${HARD[L.hard]} ${L.name} × 씨앗 200: ${bad.length ? 'FAIL → ' + [...new Set(bad)].slice(0, 3).join(' ') : 'OK'}`);
  }

  // 3) 화면 — 지금 판을 실제로 눌러 본다
  const on = document.getElementById('screen-sense')?.classList.contains('is-active');
  const strip = document.getElementById('sense-strip');
  if (!on) log.push('화면: (수 감각 화면을 열고 다시 돌릴 것)');
  else {
    log.push(`화면: 칩 ${strip.children.length}개 ${strip.children.length === LEVELS.length ? 'OK' : 'FAIL'}`);
    const body = document.getElementById('sense-body');
    const doneN = () => document.querySelectorAll('#sense-steps i.is-done').length;
    const before = doneN();
    let res = '';
    const mode = body.dataset.mode;
    if (mode === 'order') {
      // 작은 것부터 — 크기(--s)로 고른다. 큰 것을 먼저 누르면 안 옮겨져야 한다
      const items = [...body.querySelectorAll('.sn-ord')];
      const big = items.reduce((a, b) => (+a.style.getPropertyValue('--s') > +b.style.getPropertyValue('--s') ? a : b));
      big.click();
      if (big.classList.contains('is-placed')) res = '큰 것이 먼저 들어감';
      for (const el of items.sort((a, b) => a.style.getPropertyValue('--s') - b.style.getPropertyValue('--s'))) el.click();
      if (body.querySelectorAll('.sn-slot .sn-ord').length !== items.length) res += ' 다 안 들어감';
    } else {
      const btns = [...body.querySelectorAll(mode === 'more' ? '.sn-plate' : '.sn-card')];
      let ok = -1;
      for (let k = 0; k < btns.length && ok < 0; k++) {
        btns[k].click(); await sleep(60);
        if (btns[k].classList.contains('is-right')) ok = k;
      }
      if (ok < 0) res = '정답을 눌러도 안 됨';
      // 화면이 고른 정답이 정말 맞는지 — 접시면 개수, 카드면 점 수로 되짚는다
      else if (mode === 'more') {
        const ns = [...body.querySelectorAll('.sn-n')].map(e => +e.textContent);
        const askLess = body.dataset.ask === 'less';
        const want = askLess ? (ns[0] < ns[1] ? 0 : 1) : (ns[0] > ns[1] ? 0 : 1);
        if (ok !== want) res = '엉뚱한 접시가 정답';
      } else if (+btns[ok].textContent !== body.querySelectorAll('.sn-dice i').length) res = '엉뚱한 카드가 정답';
    }
    await sleep(1700);
    const moved = doneN() > before || !document.querySelector('#sense-steps i.is-on');
    log.push(`누르기(${mode}): ${!res.trim() && moved ? 'OK' : 'FAIL → ' + (res.trim() || '다음 문제로 안 넘어감')}`);
  }
  return log.join('\n');
})()
