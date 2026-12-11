/* 소리 놀이 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (소리 놀이 화면에서).
   문제 생성기(phon/levels.js)를 씨앗 200개로 시험하고, 화면이 떠 있으면
   지금 판을 실제로 눌러 본다 (한 문제만 — 단계가 끝나지 않으니 별은 안 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { LEVELS, WORDS, ASK, CLAP, FIRST, ROUNDS, buildPhon, choOf, famOf } = await import('/js/phon/levels.js' + q);
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const HARD = { 1: '하', 2: '중', 3: '상' };

  // 1) 구성
  {
    const by = { 1: 0, 2: 0, 3: 0 };
    for (const L of LEVELS) by[L.hard]++;
    const ok = LEVELS.length === 6 && by[1] === 2 && by[2] === 2 && by[3] === 2 &&
               new Set(LEVELS.map(L => L.id)).size === 6;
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
    } else {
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
