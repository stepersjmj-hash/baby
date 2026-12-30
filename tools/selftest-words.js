/* ABC 카드 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (ABC 카드 화면에서).
   낱말 한 벌(words/vocab.js)과 문제 생성기(words/levels.js)를 씨앗 200개로 시험하고,
   화면이 떠 있으면 지금 판부터 그 단계 끝까지 실제로 눌러 본다
   (카드 듣기 → 그림 찾기 → 글자 찾기).

   별은 건드리지 않는다 — 글자 찾기는 단계의 마지막 판이라, 맞힌 것만 확인하고
   곧바로 다시(↺)를 눌러 단계를 처음으로 돌린다 (끝까지 두면 별이 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { VOCAB, ABC, ABC_END, wordOf } = await import('/js/words/vocab.js' + q);
  const { LETTERS, ABC_LEVELS, ABC_ASK, PICS, CARDS, buildAbc, abcWord, markAt, letterAlike, lookAlike } =
    await import('/js/words/levels.js' + q);
  const { KO_LETTER } = await import('/js/core/english.js' + q);
  const log = [];
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const pack = await (await fetch('/assets/voice/manifest.json' + q)).json();

  // 1) 낱말 한 벌 — 그림 · 한글 클립 · 영어 클립
  {
    const bad = [];
    if (new Set(VOCAB.map(w => w.key)).size !== VOCAB.length) bad.push('낱말 겹침');
    if (new Set(VOCAB.map(w => w.en)).size !== VOCAB.length) bad.push('영어 겹침');
    for (const w of VOCAB) {
      if (!pack['ko-KR|' + w.ko]) bad.push(w.ko + ' 클립 없음');
      if (!pack['en-US|' + w.en]) bad.push(w.en + ' 클립 없음');
      if (!(await fetch(`/assets/art/${w.key}.svg`, { method: 'HEAD' })).ok) bad.push(w.key + ' 그림 없음');
    }
    log.push(`낱말 한 벌: ${VOCAB.length}개 · 그림·클립 ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' ') : 'OK'}`);
  }

  // 2) 알파벳 — 26자 · 대표 낱말이 그 글자로 시작(X 만 끝) · 글자 이름 클립(영어·한글) · 안내말 클립
  {
    const bad = [];
    if (ABC_LEVELS.length !== 26 || new Set(ABC_LEVELS.map(L => L.id)).size !== 26) bad.push('단계 수');
    if (new Set(Object.values(ABC)).size !== 26) bad.push('낱말이 두 글자에');
    for (const L of ABC_LEVELS) {
      const ch = L.ch, w = abcWord(ch);
      if (!w) { bad.push(ch + ' 낱말 없음'); continue; }
      // 키로 견준다 — levels.js 가 읽은 vocab.js 와 여기서 ?t 로 새로 읽은 것은 다른 모듈이라 객체는 서로 다르다
      if (w.key !== ABC[ch] || wordOf(ABC[ch])?.en !== w.en) bad.push(ch + ' 낱말 어긋남');
      if (L.lbl !== ch.toLowerCase() || L.id !== ch) bad.push(ch + ' 칩');
      const en = w.en.toUpperCase();
      if (ABC_END.has(ch) ? !en.endsWith(ch) : !en.startsWith(ch)) bad.push(`${ch} ${w.en}`);
      if (w.en.toUpperCase()[markAt(ch)] !== ch) bad.push(ch + ' 주황 글자 자리');
      if (!pack['en-US|' + ch]) bad.push(ch + ' 이름 클립(영어)');
      if (!pack['ko-KR|' + KO_LETTER[ch]]) bad.push(ch + ' 이름 클립(한글)');
    }
    for (const t of Object.values(ABC_ASK)) if (!pack['ko-KR|' + t]) bad.push(t + ' 클립 없음');
    log.push(`알파벳: ${ABC_LEVELS.length}자 · 낱말·클립 ${bad.length ? 'FAIL → ' + bad.slice(0, 4).join(' / ') : 'OK'}`);
  }

  // 3) 단계마다 씨앗 200개
  {
    const SEEDS = Array.from({ length: 200 }, (_, k) => 1000 + k * 7919);
    const abcKeys = new Set(Object.values(ABC));
    const bad = [];
    const seen = { pic: new Set(), letter: new Set() };
    for (const L of ABC_LEVELS) {
      const ch = L.ch, word = abcWord(ch);
      for (const seed of SEEDS) {
        const qs = buildAbc(L, seed);
        const why = (t) => bad.push(`${ch} ${t}`);
        if (JSON.stringify(qs) !== JSON.stringify(buildAbc(L, seed))) why('비결정적');
        if (qs.map(r => r.mode).join() !== 'card,pic,letter') { why('판 순서'); continue; }
        const [c, p, l] = qs;
        if (c.word !== word || c.ch !== ch || c.mark !== markAt(ch)) why('카드');
        // 그림 찾기 — 정답이 고를 것 안에 · 겹침 없음 · 닮은 그림 없음 · 알파벳 낱말 안에서만
        if (p.choices.length !== PICS || new Set(p.choices).size !== PICS) why('그림 수');
        if (p.choices[p.answer] !== word || p.target !== word) why('그림 정답');
        for (const a of p.choices) {
          if (!abcKeys.has(a.key)) why('알파벳 밖 낱말');
          for (const b of p.choices) if (lookAlike(a, b)) why(`닮은 그림 ${a.key}·${b.key}`);
        }
        // 글자 찾기 — 정답이 고를 것 안에 · 겹침 없음 · 닮은 글자 없음 · 낱말의 첫 글자가 헷갈리는 답으로 안 나옴
        if (l.choices.length !== CARDS || new Set(l.choices).size !== CARDS) why('글자 수');
        if (l.choices[l.answer] !== ch) why('글자 정답');
        for (const a of l.choices) {
          if (!LETTERS.includes(a)) why('글자 아님');
          if (a !== ch && a === word.en[0].toUpperCase()) why('낱말의 첫 글자가 섞임');
          for (const b of l.choices) if (letterAlike(a, b)) why(`닮은 글자 ${a}·${b}`);
        }
        seen.pic.add(p.answer); seen.letter.add(l.answer);
      }
    }
    // 정답이 늘 같은 자리에 오지 않는다
    if (seen.pic.size !== PICS || seen.letter.size !== CARDS) bad.push('정답 자리가 고르지 않다');
    const uniq = [...new Set(bad)];
    log.push(`문제 짜기: ${ABC_LEVELS.length}단계 × 씨앗 ${SEEDS.length} ${uniq.length ? 'FAIL → ' + uniq.slice(0, 5).join(' / ') : 'OK'}`);
  }

  // 4) 지금 판을 실제로 누른다 — 지금 판부터 글자 찾기까지 차례로
  const body = document.getElementById('abc-body');
  if (!body || !body.offsetParent) {                            // 숨은 화면이면 offsetParent 가 없다
    log.push('누르기: 건너뜀 (ABC 카드 화면이 아니다)');
    return log.join('\n');
  }
  const starsBefore = localStorage.getItem('abcDone');
  const ch = document.querySelector('#abc-strip .lvl.is-on')?.dataset.lvl;
  const word = ch && abcWord(ch);
  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(80); } return false; };
  const stepOn = () => [...document.querySelectorAll('#abc-steps i')].findIndex(i => i.classList.contains('is-on'));
  if (!word) log.push('누르기: FAIL → 지금 단계를 모르겠다');
  else for (let guard = 0; guard < 3; guard++) {
    const mode = body.dataset.mode, at = stepOn();
    let res = '';
    if (mode === 'card') {
      const L = body.querySelector('.ab-letter'), W = body.querySelector('.ab-word'), pair = body.querySelector('.ab-pair');
      if (L.dataset.ch !== ch || W.getAttribute('aria-label') !== word.en) res = '엉뚱한 카드';
      L.click();
      if (!L.classList.contains('is-heard')) res += ' 글자를 눌러도 표시가 없다';
      await sleep(300);
      if (pair.classList.contains('is-joined')) res += ' 하나만 듣고 붙었다';
      W.click();
      if (!(await until(() => pair.classList.contains('is-joined'), 7000))) res += ' 둘 다 들어도 안 붙는다';
      if (!(await until(() => body.dataset.mode === 'pic', 9000))) res += ' 다음 판으로 안 넘어감';
    } else if (mode === 'pic') {
      const btns = [...body.querySelectorAll('.ph-c')];
      const right = btns.find(b => b.getAttribute('aria-label') === word.en);
      const wrong = btns.find(b => b !== right);
      if (!right || btns.length !== PICS) res = '정답 그림이 없다';
      else {
        wrong.click(); await sleep(120);
        if (wrong.classList.contains('is-right') || stepOn() !== at) res += ' 다른 그림이 인정됨';
        if (wrong.parentElement.querySelector('.qz-word').hidden) res += ' 이름표가 안 붙음';
        right.click(); await sleep(120);
        if (!right.classList.contains('is-right')) res += ' 정답을 눌러도 안 됨';
        if (!(await until(() => body.dataset.mode === 'letter', 5000))) res += ' 다음 판으로 안 넘어감';
      }
    } else if (mode === 'letter') {
      const picks = [...body.querySelectorAll('.ab-pick')];
      const right = picks.find(b => b.dataset.ch === ch), wrong = picks.find(b => b !== right);
      const pair = body.querySelector('.ab-pair');
      if (!right || picks.length !== CARDS) res = '정답 글자가 없다';
      else {
        if (!body.querySelector('.ab-slot')) res += ' 빈칸이 없다';
        wrong.click(); await sleep(120);
        if (wrong.classList.contains('is-right') || pair.classList.contains('is-joined')) res += ' 다른 글자가 인정됨';
        right.click();
        if (!right.classList.contains('is-right') || !pair.classList.contains('is-joined')) res += ' 정답을 눌러도 안 붙는다';
        if (body.querySelector('.ab-slot')) res += ' 빈칸이 안 채워짐';
        document.getElementById('btn-abc-again').click();       // 별이 붙기 전에 단계를 처음으로
        await sleep(200);
        if (body.dataset.mode !== 'card') res += ' 다시(↺)가 안 먹음';
      }
    } else res = '모르는 판 ' + mode;
    log.push(`누르기(${ch} · ${mode}): ${res.trim() ? 'FAIL → ' + res.trim() : 'OK'}`);
    if (res.trim() || mode === 'letter') break;
  }
  await sleep(2600);                                            // 뒤늦게 별이 붙지 않는지
  log.push(`별: ${localStorage.getItem('abcDone') === starsBefore ? 'OK (그대로)' : 'FAIL → 점검이 별을 바꿨다'}`);
  return log.join('\n');
})()
