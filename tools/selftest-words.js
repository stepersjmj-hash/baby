/* ABC 카드 · 낱말 카드 자가 점검. 브라우저 콘솔에 붙여넣어 돌린다 (ABC 카드나 낱말 카드 화면에서).
   낱말 한 벌(words/vocab.js)과 문제 생성기(words/levels.js)를 씨앗 200개로 시험하고,
   화면이 떠 있으면 실제로 눌러 본다:
     ABC 카드   지금 판부터 그 단계 끝까지 (카드 듣기 → 그림 찾기 → 글자 찾기)
     낱말 카드  지금 판 하나 (나란히 · 듣고 찾기 · 짝 잇기 — 갈래마다 그 단계를 열고 한 번씩 돌린다)

   별은 건드리지 않는다 — 단계의 마지막 판이면 맞힌 것만 확인하고
   곧바로 다시(↺)를 눌러 단계를 처음으로 돌린다 (끝까지 두면 별이 붙는다). */
(async () => {
  const q = '?t=' + Date.now();
  const { VOCAB, ABC, ABC_END, wordOf } = await import('/js/words/vocab.js' + q);
  const { LETTERS, ABC_LEVELS, ABC_ASK, PICS, CARDS, buildAbc, abcWord, markAt, letterAlike, lookAlike,
          WORD_LEVELS, WORD_ASK, SIDE_ROUNDS, FIND_ROUNDS, FIND, MATCH, wordPool, headOf, buildWords } =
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

  // 3-2) 낱말 카드 — 9단계 × 씨앗 200개
  {
    const SEEDS = Array.from({ length: 200 }, (_, k) => 1000 + k * 7919);
    const bad = [];
    if (WORD_LEVELS.length !== 9 || new Set(WORD_LEVELS.map(L => L.id)).size !== 9) bad.push('단계 수');
    for (const h of [1, 2, 3]) if (WORD_LEVELS.filter(L => L.hard === h).map(L => L.mode).join() !== 'side,find,match') bad.push(`띠 ${h} 갈래 순서`);
    for (const t of Object.values(WORD_ASK)) if (!pack['ko-KR|' + t]) bad.push(t + ' 클립 없음');
    if (wordPool(1).some(w => w.band !== 1) || wordPool(2).some(w => w.band !== 2) || wordPool(3).length !== VOCAB.length) bad.push('낱말 풀');
    const seenAns = new Set(), nearSeen = new Set();
    for (const L of WORD_LEVELS) {
      const keys = new Set(wordPool(L.hard).map(w => w.key));
      const want = L.mode === 'match' ? MATCH[L.hard].rounds : L.mode === 'find' ? FIND_ROUNDS : SIDE_ROUNDS;
      for (const seed of SEEDS) {
        const qs = buildWords(L, seed);
        const why = (t) => bad.push(`${L.id} ${t}`);
        if (JSON.stringify(qs) !== JSON.stringify(buildWords(L, seed))) why('비결정적');
        if (qs.length !== want || qs.some(r => r.mode !== L.mode)) { why('문제 수'); continue; }
        const all = qs.flatMap(r => L.mode === 'side' ? [r.word] : L.mode === 'find' ? r.choices : r.pairs);
        if (new Set(all.map(w => w.key)).size !== all.length) why('낱말이 두 번 나옴');
        if (all.some(w => !keys.has(w.key))) why('풀 밖 낱말');
        for (const r of qs) {
          const group = L.mode === 'find' ? r.choices : L.mode === 'match' ? r.pairs : [];
          for (const a of group) for (const b of group) if (lookAlike(a, b)) why(`닮은 그림 ${a.key}·${b.key}`);
          if (L.mode === 'find') {
            const P = FIND[L.hard], T = r.target;
            if (r.choices.length !== P.n || r.choices[r.answer] !== T) why('고를 것·정답');
            const near = r.choices.filter(w => w !== T && headOf(w) === headOf(T)).length;
            if (!P.near && near) why(`하·중인데 첫 글자가 같다 (${T.en})`);
            if (P.near && (near < 1 || near > P.near)) why(`상인데 첫 글자가 같은 그림이 ${near}개 (${T.en})`);
            if (P.near) nearSeen.add(near);
            seenAns.add(L.hard + ':' + r.answer);
          }
          if (L.mode === 'match') {
            if (r.pairs.length !== MATCH[L.hard].n) why('짝 수');
            if (L.hard < 3 && new Set(r.pairs.map(headOf)).size !== r.pairs.length) why('하·중인데 첫 글자가 같은 짝');
            if ([...r.order].sort().join() !== r.pairs.map((_, k) => k).join()) why('아래 줄 차례');
            if (r.order.every((k, i) => k === i)) why('위아래 줄이 같은 차례');
          }
        }
      }
    }
    // 정답이 늘 같은 자리에 오지 않고, 상은 닮은 그림이 하나일 때도 둘일 때도 있다
    if (seenAns.size !== FIND[1].n + FIND[2].n + FIND[3].n) bad.push('정답 자리가 고르지 않다');
    if (nearSeen.size !== FIND[3].near) bad.push('상의 닮은 그림 수가 늘 같다');
    const uniq = [...new Set(bad)];
    log.push(`낱말 카드 문제 짜기: ${WORD_LEVELS.length}단계 × 씨앗 ${SEEDS.length} ${uniq.length ? 'FAIL → ' + uniq.slice(0, 5).join(' / ') : 'OK'}`);
  }

  const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(80); } return false; };

  // 4-2) 낱말 카드 화면이면 지금 판 하나를 실제로 누른다
  const wbody = document.getElementById('words-body');
  if (wbody && wbody.offsetParent) {
    const starsBefore = localStorage.getItem('wordsDone');
    const id = document.querySelector('#words-strip .lvl.is-on')?.dataset.lvl;
    const L = WORD_LEVELS.find(x => x.id === id);
    const dots = [...document.querySelectorAll('#words-steps i')];
    const at = dots.findIndex(i => i.classList.contains('is-on')), last = at === dots.length - 1;
    const stepOn = () => [...document.querySelectorAll('#words-steps i')].findIndex(i => i.classList.contains('is-on'));
    const byEn = new Map(VOCAB.map(w => [w.en, w]));
    const mode = wbody.dataset.mode;
    let res = '';
    if (!L || L.mode !== mode) res = '지금 단계를 모르겠다';
    else if (mode === 'side') {
      const pair = wbody.querySelector('.ab-pair'), [K, E] = pair.children;
      const w = byEn.get(E.getAttribute('aria-label'));
      if (!w || w.ko !== K.getAttribute('aria-label') || K.textContent !== w.ko || E.textContent.trim() !== w.en.toLowerCase()) res = '두 카드가 한 낱말이 아니다';
      if (!wbody.querySelector(`.wd-art img[src*="/${w?.key}."]`)) res += ' 그림이 그 낱말이 아니다';
      K.click();
      if (!K.classList.contains('is-heard')) res += ' 눌러도 표시가 없다';
      await sleep(300);
      if (pair.classList.contains('is-joined')) res += ' 하나만 듣고 붙었다';
      E.click();
      if (!(await until(() => pair.classList.contains('is-joined'), 7000))) res += ' 둘 다 들어도 안 붙는다';
    } else if (mode === 'find') {
      const btns = [...wbody.querySelectorAll('.ph-c')];
      if (btns.length !== FIND[L.hard].n) res = '그림 수';
      // 정답은 화면에 안 적혀 있다 — 하나씩 눌러 본다. 다른 그림은 이름표만 붙고 인정되지 않아야 한다
      let right = null, wrongs = 0;
      for (const b of btns) {
        b.click(); await sleep(150);
        const tag = b.parentElement.querySelector('.qz-word');
        if (b.classList.contains('is-right')) { right = b; if (!tag.classList.contains('is-both') || tag.children.length !== 2) res += ' 맞혀도 이름표 둘이 안 붙는다'; break; }
        wrongs++;
        if (tag.hidden || tag.textContent.trim() !== b.getAttribute('aria-label').toLowerCase()) res += ' 다른 그림에 이름표가 안 붙음';
        if (stepOn() !== at) res += ' 다른 그림이 인정됨';
      }
      if (!right) res += ' 정답이 없다';
      else {
        const w = byEn.get(right.getAttribute('aria-label'));
        if (right.parentElement.querySelector('.wd-ko')?.textContent !== w?.ko) res += ' 한글 이름이 어긋남';
        if ([...wbody.querySelectorAll('.qz-word:not([hidden])')].length !== 1) res += ' 다른 이름표가 남았다';
      }
    } else if (mode === 'match') {
      const P = [...wbody.querySelectorAll('.wd-p')], E = [...wbody.querySelectorAll('.wd-e')];
      const n = MATCH[L.hard].n;
      if (P.length !== n || E.length !== n) res = '카드 수';
      else {
        const eOf = (p) => E.find(e => e.dataset.k === p.dataset.k);
        for (const p of P) if (byEn.get(eOf(p)?.getAttribute('aria-label'))?.ko !== p.getAttribute('aria-label')) res += ' 짝이 어긋남';
        if (E.every((e, i) => e.dataset.k === P[i].dataset.k)) res += ' 위아래 줄이 같은 차례';
        // 짝이 아닌 둘 — 안 붙고 고른 표시가 풀린다
        P[0].click();
        if (!P[0].classList.contains('is-sel')) res += ' 고른 표시가 없다';
        E.find(e => e.dataset.k !== P[0].dataset.k).click(); await sleep(150);
        if (wbody.querySelector('.is-done, .is-used')) res += ' 짝이 아닌데 붙었다';
        if (wbody.querySelector('.is-sel')) res += ' 고른 표시가 안 풀린다';
        // 짝 — 영어 카드를 먼저 눌러도, 그림 카드를 먼저 눌러도 붙는다. 날아가는 카드가 보여야 한다
        let flew = true;
        for (let i = 0; i < n; i++) {
          const p = P[i], e = eOf(p);
          if (i % 2) { p.click(); e.click(); } else { e.click(); p.click(); }
          const g = document.querySelector('.ph-fly');
          if (!g || getComputedStyle(g).visibility !== 'visible') flew = false;
          if (!e.classList.contains('is-used')) res += ` ${i + 1}번째 짝이 안 붙는다`;
          if (!(await until(() => p.classList.contains('is-done'), 1500))) res += ` ${i + 1}번째 그림 카드가 안 바뀐다`;
          if (getComputedStyle(p.querySelector('.wd-slot .wd-en')).visibility !== 'visible') res += ' 빈칸에 영어가 안 뜬다';
        }
        if (!flew) res += ' 날아가는 카드가 안 보인다';
      }
    }
    if (!res.trim()) {
      if (last) {                                               // 별이 붙기 전에 단계를 처음으로
        document.getElementById('btn-words-again').click(); await sleep(200);
        if (stepOn() !== 0) res += ' 다시(↺)가 안 먹음';
      } else if (!(await until(() => stepOn() === at + 1, 9000))) res += ' 다음 문제로 안 넘어감';
    }
    log.push(`누르기(${id} · ${mode}): ${res.trim() ? 'FAIL → ' + res.trim() : 'OK'}`);
    await sleep(2600);                                          // 뒤늦게 별이 붙지 않는지
    log.push(`별: ${localStorage.getItem('wordsDone') === starsBefore ? 'OK (그대로)' : 'FAIL → 점검이 별을 바꿨다'}`);
    return log.join('\n');
  }

  // 4) ABC 카드 화면이면 지금 판을 실제로 누른다 — 지금 판부터 글자 찾기까지 차례로
  const body = document.getElementById('abc-body');
  if (!body || !body.offsetParent) {                            // 숨은 화면이면 offsetParent 가 없다
    log.push('누르기: 건너뜀 (ABC 카드도 낱말 카드 화면도 아니다)');
    return log.join('\n');
  }
  const starsBefore = localStorage.getItem('abcDone');
  const ch = document.querySelector('#abc-strip .lvl.is-on')?.dataset.lvl;
  const word = ch && abcWord(ch);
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
