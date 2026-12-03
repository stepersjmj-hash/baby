/* 이름 쓰기 글자 대조 — 우리 획(길)과 주아(Jua) 글꼴 글자를 겹쳐 본다.
   브라우저 콘솔에서:  await eval(await (await fetch('/tools/compare-names.js')).text())
   빨간 반투명 = 주아 글자(시안이 쓴 모양), 회색 = 우리 길(굵기 57 = 붓 시작 R), 진한 선 = 판정 경로.
   자모 상자(js/trace/names.js 의 SYL)를 고친 뒤 빨강과 회색이 겹치는지 눈으로 본다. */
(async () => {
  const q = '?t=' + Date.now();
  const N = await import('/js/trace/names.js' + q);
  const { buildLevel } = await import('/js/core/trace.js' + q);
  await document.fonts.load('100px Jua');
  // window.CMP = '하이주' 처럼 몇 자만 크게 볼 수 있다
  const list = window.CMP ? [...window.CMP] : N.SYLLABLES;
  const B = N.BOARD, C = Math.min(window.CMP ? 4 : 6, list.length), cell = 260, k = cell / B.s;
  const shown = window.CMP ? 0.75 : 0.5;
  const rows = Math.ceil(list.length / C);
  document.getElementById('cmp-names')?.remove();
  const cv = Object.assign(document.createElement('canvas'),
    { id: 'cmp-names', width: C * cell, height: rows * cell });
  Object.assign(cv.style, { position: 'fixed', left: 0, top: 0, zIndex: 9999, background: '#fff',
    width: C * cell * shown + 'px', height: rows * cell * shown + 'px' });
  cv.onclick = () => cv.remove();
  document.body.append(cv);
  const c = cv.getContext('2d');
  list.forEach((ch, i) => {
    const ox = (i % C) * cell, oy = Math.floor(i / C) * cell;
    c.save();
    c.translate(ox, oy);
    c.strokeStyle = '#eee'; c.strokeRect(0, 0, cell, cell);
    c.scale(k, k);
    c.translate(-B.x, -B.y);
    // 주아 글자 — 시안 비율(글자 크기 = 판의 0.867), 글자 범위를 판 가운데로
    c.font = `${B.s * 0.867}px Jua`;
    const m = c.measureText(ch);
    const gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const gx = B.x + B.s / 2 - gw / 2 + m.actualBoundingBoxLeft;
    const gy = B.y + B.s / 2 - gh / 2 + m.actualBoundingBoxAscent;
    c.fillStyle = 'rgba(230,60,40,.35)';
    c.fillText(ch, gx, gy);
    // 우리 길
    const L = buildLevel({ strokes: N.sylStrokes(ch) });
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const p of L.paths) {
      c.beginPath(); p.forEach((pt, j) => j ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y));
      c.strokeStyle = 'rgba(60,60,60,.30)'; c.lineWidth = 57; c.stroke();
      c.strokeStyle = '#333'; c.lineWidth = 4; c.stroke();
    }
    c.restore();
  });
  return `${list.length}자 — 캔버스를 누르면 닫힌다`;
})()
