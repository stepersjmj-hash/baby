/* 소리 놀이 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (소리 놀이 화면에서).
   문제 생성기(phon/levels.js)를 씨앗 200개로 시험하고, 화면이 떠 있으면
   지금 판을 실제로 눌러 본다 (한 문제만 — 단계가 끝나지 않으니 별은 안 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, WORDS, ASK, CLAP, FIRST, HEAR, SPLIT, ROUNDS, buildPhon, choOf, famOf, alike } = await import('/js/phon/levels.js' + q);
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };

  // 1) 구성
  {
    const by = { 1: 0, 2: 0, 3: 0 };
    for (const L of LEVELS) by[L.hard]++;
    const modes = ['hear', 'clap', 'split', 'first'];
    const ok = LEVELS.length === 12 && by[1] === 4 && by[2] === 4 && by[3] === 4 &&
               new Set(LEVELS.map(L => L.id)).size === 12 &&
               // 띠마다 네 갈래가 하나씩 · 예전 id(pc·pf)는 그대로 (별이 id 에 붙는다)
               [1, 2, 3].every(h => modes.every(m => LEVELS.filter(L => L.hard === h && L.mode === m).length === 1)) &&
               ['pc1', 'pf1', 'pc2', 'pf2', 'pc3', 'pf3'].every(id => LEVELS.some(L => L.id === id));
    log.push(`구성: ${LEVELS.length}단계 (하${by[1]} 중${by[2]} 상${by[3]}) ${ok ? 'OK' : 'FAIL'}`);
  }

  // 2) 낱말 — 그림 파일 · 겹침 · 음성 클립
  {
    const bad = [];
    if (new Set(WORDS.map(w => w.key)).size !== WORDS.length) bad.push('그림 겹침');
    if (new Set(WORDS.map(w => w.word)).size !== WORDS.length) bad.push('낱말 겹침');
    for (const w of WORDS)
      if (!(await fetch(`/assets/art/${w.key}.svg`, { method: 'HEAD' })).ok) bad.push(w.key + ' 그림 없음');
    const pack = await (await fetch('/assets/voice/manifest.json' + q)).json();
    const syl = await (await fetch('/assets/voice/syl/index.json' + q)).json().catch(() => '');
    for (const t of [...WORDS.map(w => w.word), ...Object.values(ASK)])
      if (!pack['ko-KR|' + t]) bad.push(t + ' 클립 없음');
    // 두드릴 때 읽는 음절 하나하나 — 문구 클립이나 음절 은행에 있어야 한다
    for (const ch of new Set(WORDS.flatMap(w => w.syl)))
      if (!pack['ko-KR|' + ch] && !String(syl).includes(ch)) bad.push(ch + ' 음절 없음');
    log.push(`낱말 ${WORDS.length}개 (그림·클립·음절): ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 3) 단계마다 씨앗 200개
  const SEEDS = Array.from({ length: 200 }, (_, k) => 1000 + k * 7919);
  for (const L of LEVELS) {
    const bad = [];
    for (const seed of SEEDS) {
      const qs = buildPhon(L, seed);
      if (JSON.stringify(qs) !== JSON.stringify(buildPhon(L, seed))) bad.push('비결정적');
      if (qs.length !== ROUNDS) { bad.push('문제 수 ' + qs.length); continue; }
      if (L.mode === 'clap') {
        const P = CLAP[L.hard];
        if (new Set(qs.map(r => r.key)).size !== ROUNDS) bad.push('같은 낱말');
        if (new Set(qs.map(r => r.syl.length)).size < 2) bad.push('음절 수가 다 같음');
        for (const r of qs) {
          if (r.syl.length < P.min || r.syl.length > P.max) bad.push(r.word + ' 음절 수');
          if (r.ghost !== P.ghost || r.speak !== P.speak) bad.push('난이도 표시');
        }
      } else if (L.mode === 'hear') {
        const P = HEAR[L.hard];
        const keys = qs.flatMap(r => r.choices.map(c => c.key));
        if (new Set(keys).size !== keys.length) bad.push('그림이 두 번');
        for (const r of qs) {
          const T = r.target;
          if (r.choices.length !== P.n) bad.push('고를 것 ' + r.choices.length);
          if (r.choices[r.answer] !== T) bad.push('정답');
          // 그림만 봐서 가르기 어려운 짝(꽃·튤립)이 한 판에 없어야 한다
          for (const a of r.choices) for (const b of r.choices) if (alike(a, b)) bad.push(`${a.word}·${b.word} 닮은 그림`);
          const near = r.choices.filter(c => c !== T && famOf(c.word) === famOf(T.word));
          if (!P.near && near.length) bad.push(`${T.word}·${near[0].word} 헷갈림`);
          if (P.near && (near.length < 1 || near.length > P.near)) bad.push(`${T.word} 닮은 소리 ${near.length}`);
          if (P.near && near.some(c => c.word[0] !== T.word[0]) && famOf(T.word) === 'ㅇ') bad.push(`${T.word} ㅇ 짝`);
        }
      } else if (L.mode === 'split') {
        const P = SPLIT[L.hard];
        if (new Set(qs.map(r => r.key)).size !== ROUNDS) bad.push('같은 낱말');
        if (P.min !== P.max && new Set(qs.map(r => r.syl.length)).size < 2) bad.push('음절 수가 다 같음');
        for (const r of qs) {
          const n = r.syl.length;
          if (n < P.min || n > P.max) bad.push(r.word + ' 음절 수');
          if (r.ghost !== P.ghost || r.speak !== P.speak) bad.push('난이도 표시');
          if (r.tiles.length !== n + P.extra) bad.push(r.word + ' 조각 수');
          // 조각으로 낱말을 딱 한 가지로 만들 수 있다 — 낱말의 음절이 다 있고, 남는 조각은 낱말에 없는 음절
          const left = [...r.tiles];
          for (const ch of r.syl) { const k = left.indexOf(ch); if (k < 0) bad.push(r.word + ' 조각 빠짐'); else left.splice(k, 1); }
          if (left.some(ch => r.syl.includes(ch))) bad.push(r.word + ' 남는 조각이 낱말에 있음');
          if (r.tiles.length > 2 && r.tiles.slice(0, n).join('') === r.word) bad.push(r.word + ' 처음부터 제 순서');
        }
      } else {
        const P = FIRST[L.hard];
        const keys = qs.flatMap(r => [r.target.key, ...r.choices.map(c => c.key)]);
        if (new Set(keys).size !== keys.length) bad.push('그림이 두 번');
        for (const r of qs) {
          const T = r.target, A = r.choices[r.answer];
          if (r.choices.length !== P.n) bad.push('고를 것 ' + r.choices.length);
          if (!A || r.choices.includes(T)) bad.push('정답');
          if (P.by === 'syl' && A.word[0] !== T.word[0]) bad.push(`${T.word}·${A.word} 첫 음절`);
          if (P.by === 'cho' && (A.word[0] === T.word[0] || choOf(A.word) !== choOf(T.word) || choOf(T.word) === 'ㅇ'))
            bad.push(`${T.word}·${A.word} 첫 자음`);
          for (const c of r.choices) if (c !== A && famOf(c.word) === famOf(T.word)) bad.push(`${T.word}·${c.word} 헷갈림`);
        }
      }
    }
    log.push(`${HARD[L.hard]} ${L.name} × 씨앗 200: ${bad.length ? 'FAIL → ' + [...new Set(bad)].slice(0, 3).join(' ') : 'OK'}`);
  }

  // 4) 화면 — 지금 판을 실제로 눌러 본다
  const on = document.getElementById('screen-phon')?.classList.contains('is-active');
  const strip = document.getElementById('phon-strip');
  if (!on) log.push('화면: (소리 놀이 화면을 열고 다시 돌릴 것)');
  else {
    log.push(`화면: 칩 ${strip.children.length}개 ${strip.children.length === LEVELS.length ? 'OK' : 'FAIL'}`);
    const body = document.getElementById('phon-body');
    const steps = () => document.querySelectorAll('#phon-steps i.is-done').length;
    const before = steps();
    let res;
    if (body.dataset.mode === 'clap') {
      const word = body.querySelector('.ph-word-pic').getAttribute('aria-label');
      const drum = body.querySelector('.ph-drum');
      // 한 번 덜 두드리면 → 나눠 들려주고 다시
      for (let k = 0; k < [...word].length - 1; k++) drum.click();
      if ([...word].length > 1) {
        await sleep(1600);
        const shown = body.querySelectorAll('.ph-beat').length;
        res = shown === [...word].length ? '' : `모자라게 두드렸는데 자리 ${shown}`;
        await sleep(800 + [...word].length * 750 + 1600);
      }
      for (const ch of word) drum.click();
      await sleep(1600);
      const right = body.querySelector('.ph-beats.is-right');
      res = (res || '') + (right ? '' : ' 맞게 두드려도 안 됨');
    } else if (body.dataset.mode === 'split') {
      const word = body.querySelector('.ph-word-pic').getAttribute('aria-label');
      const tiles = [...body.querySelectorAll('.ph-tile')];
      const free = (ch) => tiles.find(t => t.textContent === ch && !t.classList.contains('is-used'));
      const filled = () => body.querySelectorAll('.ph-slot.is-on').length;
      res = '';
      // 판을 열면 낱말이 통째로 붙어 있다가 흩어진다 — 조각이 다 나올 때까지 (첫 문제 · 세 음절이면 5.5초)
      for (let k = 0; k < 70 && tiles.some(t => t.classList.contains('is-wait')); k++) await sleep(100);
      await sleep(350);
      if (tiles.some(t => t.classList.contains('is-wait'))) res += ' 조각이 안 흩어짐';
      if (filled() !== 0 || body.querySelector('.ph-slots.is-whole')) res += ' 흩어진 뒤에도 칸이 차 있음';
      // 차례가 아닌 조각(둘째 음절)을 먼저 누르면 안 들어간다
      free([...word][1]).click(); await sleep(500);
      if (filled() !== 0 || tiles.some(t => t.classList.contains('is-used'))) res += ' 차례가 아닌데 들어감';
      let flew = true;
      for (const ch of word) {
        free(ch).click();
        // 누른 조각이 빈칸으로 날아가는 게 보여야 한다 (복사본이 숨김 상태를 물려받으면 안 보인다 — 실제로 그랬다)
        const g = document.querySelector('.ph-fly');
        if (!g || getComputedStyle(g).visibility !== 'visible') flew = false;
        await sleep(450);
      }
      if (!flew) res += ' 날아가는 조각이 안 보임';
      if (filled() !== [...word].length) res += ` 빈칸 ${filled()}/${[...word].length}`;
      if ([...body.querySelectorAll('.ph-slot')].map(s => s.textContent).join('') !== word) res += ' 빈칸 글자';
      await sleep(900);
      if (!body.querySelector('.ph-slots.is-right')) res += ' 다 채워도 안 붙음';
      if (document.querySelector('.ph-fly')) res += ' 날아가던 조각이 남음';
    } else {
      // 듣고 찾기 · 첫소리 — 그림을 고른다
      const cs = body.querySelectorAll('.ph-c');
      let ans = -1;
      // 화면의 정답을 모르므로 하나씩 눌러 본다 (틀린 것은 흔들리기만 한다)
      for (let k = 0; k < cs.length && ans < 0; k++) {
        cs[k].click(); await sleep(60);
        if (cs[k].classList.contains('is-right')) ans = k;
      }
      res = ans < 0 ? '정답을 눌러도 안 됨' :
            (body.querySelectorAll('.ph-c.is-right').length === 1 ? '' : '맞은 것이 여럿');
    }
    await sleep(1700);
    const moved = steps() > before || document.querySelector('#phon-steps i.is-on') === null;
    log.push(`누르기: ${!res?.trim() && moved ? 'OK' : 'FAIL → ' + (res?.trim() || '다음 문제로 안 넘어감')}`);
  }
  return log.join('\n');
})()
