/* ============================================================
   hidden/objects.js — 숨은 그림 낱개 (찾을 물건 24종)
   ------------------------------------------------------------
   한 물건을 두 가지로 그린다.
     · 찾을 목록(오른쪽 칸)  — 제 색으로 또렷하게 (mode 없음)
     · 장면 속에 숨길 때     — 그 자리 색에 묻히게 (fill · ink 를 받는다)
   같은 코드가 그리므로 목록에서 본 모양 그대로 장면에 숨어 있다.
   아이는 "이 모양을 찾아라" 를 그림으로만 안다 — 모양이 같아야 한다.

   좌표는 가운데가 (0,0) 인 100×100 상자(-50~50). paint() 가 위치·크기·
   기울기를 입혀 준다. 그리는 함수는 경로를 만들고
     F(제 색)  채우고 테두리   — 숨길 때는 제 색 대신 숨김 색으로 채운다
     L()       테두리만        — 꼭지·눈·끈처럼 선으로 된 부분
   를 부른다.

   이모지를 쓰지 않는다 — 기기마다 그림이 다르고, 장면 색에 맞춰
   숨길 수가 없다.
   ============================================================ */

const TAU = Math.PI * 2;

function star5(c, R, r) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R;
    const x = Math.cos(a) * q, y = Math.sin(a) * q;
    i ? c.lineTo(x, y) : c.moveTo(x, y);
  }
  c.closePath();
}

/* name 은 목록·자가 점검에서 부르는 이름, draw 는 위 규칙대로. */
export const OBJ = {
  heart: { name: '하트', draw(c, F) {
    c.beginPath();
    c.moveTo(0, 40);
    c.bezierCurveTo(-60, 0, -48, -46, -22, -42);
    c.bezierCurveTo(-8, -40, -2, -30, 0, -20);
    c.bezierCurveTo(2, -30, 8, -40, 22, -42);
    c.bezierCurveTo(48, -46, 60, 0, 0, 40);
    c.closePath(); F('#ff6b81');
  } },

  star: { name: '별', draw(c, F) { star5(c, 48, 21); F('#ffd23f'); } },

  moon: { name: '달', draw(c, F) {
    c.beginPath();
    c.arc(0, 0, 44, Math.PI * 0.3, Math.PI * 1.7);
    c.arc(18, -6, 36, Math.PI * 1.55, Math.PI * 0.45, true);
    c.closePath(); F('#ffe066');
  } },

  fish: { name: '물고기', draw(c, F, L) {
    c.beginPath();
    c.moveTo(-14, 0);
    c.quadraticCurveTo(10, -34, 40, 0);
    c.quadraticCurveTo(10, 34, -14, 0);
    c.lineTo(-44, -22); c.lineTo(-38, 0); c.lineTo(-44, 22); c.closePath();
    F('#ff9f43');
    c.beginPath(); c.arc(22, -5, 3.5, 0, TAU); L();
  } },

  umbrella: { name: '우산', draw(c, F, L) {
    c.beginPath();
    c.moveTo(-46, 0);
    c.arc(0, 0, 46, Math.PI, 0);
    for (let k = 0; k < 4; k++) c.quadraticCurveTo(34 - k * 23, -10, 23 - k * 23, 0);
    c.closePath(); F('#5aa9e6');
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 36);
    c.arc(-9, 36, 9, 0, Math.PI); L();
  } },

  spoon: { name: '숟가락', draw(c, F) {
    c.beginPath(); c.ellipse(0, -26, 16, 22, 0, 0, TAU); F('#c3ccd6');
    c.beginPath(); c.roundRect(-5, -4, 10, 52, 5); F('#c3ccd6');
  } },

  key: { name: '열쇠', draw(c, F) {
    c.beginPath();
    c.arc(-26, 0, 20, 0, TAU);
    c.moveTo(-18, 0); c.arc(-26, 0, 8, 0, TAU, true);
    F('#f4c542');
    c.beginPath();
    c.moveTo(-7, -6); c.lineTo(46, -6); c.lineTo(46, 6); c.lineTo(38, 6);
    c.lineTo(38, 18); c.lineTo(30, 18); c.lineTo(30, 6); c.lineTo(22, 6);
    c.lineTo(22, 14); c.lineTo(14, 14); c.lineTo(14, 6); c.lineTo(-7, 6);
    c.closePath(); F('#f4c542');
  } },

  mushroom: { name: '버섯', draw(c, F, L) {
    c.beginPath(); c.roundRect(-14, -2, 28, 42, 9); F('#f5ead6');
    c.beginPath();
    c.moveTo(-46, 2); c.bezierCurveTo(-46, -50, 46, -50, 46, 2); c.closePath();
    F('#e8574a');
    for (const [x, y, r] of [[-20, -16, 6], [8, -26, 7], [24, -8, 5]]) {
      c.beginPath(); c.arc(x, y, r, 0, TAU); L();
    }
  } },

  cup: { name: '컵', draw(c, F) {
    c.beginPath();
    c.arc(26, 0, 17, -Math.PI / 2, Math.PI / 2);
    c.arc(26, 0, 7, Math.PI / 2, -Math.PI / 2, true);
    c.closePath(); F('#7fc8a9');
    c.beginPath(); c.moveTo(-34, -34); c.lineTo(28, -34); c.lineTo(22, 34);
    c.quadraticCurveTo(-3, 42, -28, 34); c.closePath(); F('#7fc8a9');
  } },

  bell: { name: '종', draw(c, F) {
    c.beginPath(); c.arc(0, 38, 9, 0, TAU); F('#f4c542');
    c.beginPath();
    c.moveTo(-42, 32);
    c.quadraticCurveTo(-30, 22, -30, 0);
    c.bezierCurveTo(-30, -44, 30, -44, 30, 0);
    c.quadraticCurveTo(30, 22, 42, 32);
    c.closePath(); F('#f4c542');
    c.beginPath(); c.arc(0, -38, 6, 0, TAU); F('#f4c542');
  } },

  banana: { name: '바나나', draw(c, F) {
    c.beginPath();
    c.moveTo(-40, -30);
    c.quadraticCurveTo(-34, 30, 40, 22);
    c.quadraticCurveTo(44, 30, 36, 34);
    c.quadraticCurveTo(-52, 46, -48, -32);
    c.closePath(); F('#ffe15a');
  } },

  pencil: { name: '연필', draw(c, F) {
    c.beginPath(); c.moveTo(30, -10); c.lineTo(50, 0); c.lineTo(30, 10); c.closePath();
    F('#f1d9b5');
    c.beginPath(); c.roundRect(-48, -10, 78, 20, [5, 0, 0, 5]); F('#ffb347');
    c.beginPath(); c.moveTo(-48, -10); c.lineTo(-36, -10); c.lineTo(-36, 10); c.lineTo(-48, 10);
    F('#f08aa0');
  } },

  sock: { name: '양말', draw(c, F) {
    c.beginPath();
    c.moveTo(-18, -46); c.lineTo(14, -46); c.lineTo(14, 10);
    c.quadraticCurveTo(14, 18, 24, 18);
    c.quadraticCurveTo(44, 20, 44, 34);
    c.quadraticCurveTo(44, 46, 26, 46);
    c.lineTo(-4, 46);
    c.quadraticCurveTo(-18, 46, -18, 30);
    c.closePath(); F('#9b7bd4');
    c.beginPath(); c.rect(-18, -46, 32, 12); F('#9b7bd4');
  } },

  icecream: { name: '아이스크림', draw(c, F) {
    c.beginPath(); c.moveTo(-24, -6); c.lineTo(24, -6); c.lineTo(0, 50); c.closePath();
    F('#e8b06a');
    c.beginPath();
    c.arc(0, -22, 26, Math.PI * 0.95, Math.PI * 0.05);
    c.lineTo(28, -6); c.lineTo(-28, -6); c.closePath(); F('#ff9ec4');
  } },

  bone: { name: '뼈다귀', draw(c, F) {
    c.beginPath();
    c.arc(-36, -10, 12, Math.PI * 0.5, Math.PI * 2.2);
    c.arc(36, -10, 12, Math.PI * 0.8, Math.PI * 2.5);
    c.arc(36, 10, 12, Math.PI * 1.5, Math.PI * 3.2);
    c.arc(-36, 10, 12, Math.PI * 1.8, Math.PI * 3.5);
    c.closePath(); F('#f3ecdf');
  } },

  hat: { name: '고깔모자', draw(c, F) {
    c.beginPath(); c.moveTo(-34, 40); c.lineTo(0, -36); c.lineTo(34, 40);
    c.quadraticCurveTo(0, 50, -34, 40); c.closePath(); F('#ff7aa8');
    c.beginPath(); c.arc(0, -40, 9, 0, TAU); F('#ffd23f');
  } },

  apple: { name: '사과', draw(c, F, L) {
    c.beginPath();
    c.moveTo(0, -24);
    c.bezierCurveTo(30, -42, 52, -10, 38, 18);
    c.bezierCurveTo(28, 42, 10, 44, 0, 36);
    c.bezierCurveTo(-10, 44, -28, 42, -38, 18);
    c.bezierCurveTo(-52, -10, -30, -42, 0, -24);
    c.closePath(); F('#e84a4a');
    c.beginPath(); c.moveTo(0, -24); c.quadraticCurveTo(2, -38, 8, -46); L();
    c.beginPath(); c.ellipse(16, -36, 12, 6, -0.5, 0, TAU); F('#6cc04a');
  } },

  carrot: { name: '당근', draw(c, F) {
    c.beginPath(); c.ellipse(-4, -36, 6, 14, -0.4, 0, TAU); F('#6cc04a');
    c.beginPath(); c.ellipse(8, -36, 6, 14, 0.4, 0, TAU); F('#6cc04a');
    c.beginPath(); c.moveTo(-20, -24); c.quadraticCurveTo(0, -34, 20, -24);
    c.lineTo(2, 48); c.closePath(); F('#ff8c2b');
  } },

  candy: { name: '사탕', draw(c, F) {
    c.beginPath(); c.moveTo(-20, 0); c.lineTo(-48, -20); c.lineTo(-48, 20); c.closePath();
    F('#ff7aa8');
    c.beginPath(); c.moveTo(20, 0); c.lineTo(48, -20); c.lineTo(48, 20); c.closePath();
    F('#ff7aa8');
    c.beginPath(); c.arc(0, 0, 24, 0, TAU); F('#ffd23f');
  } },

  butterfly: { name: '나비', draw(c, F, L) {
    for (const s of [-1, 1]) {
      c.beginPath(); c.ellipse(s * 22, -16, 22, 20, s * -0.4, 0, TAU); F('#c58bf2');
      c.beginPath(); c.ellipse(s * 18, 18, 15, 14, s * 0.4, 0, TAU); F('#c58bf2');
    }
    c.beginPath(); c.ellipse(0, 0, 6, 30, 0, 0, TAU); F('#6b4a8a');
    c.beginPath(); c.moveTo(-2, -28); c.quadraticCurveTo(-8, -42, -16, -46);
    c.moveTo(2, -28); c.quadraticCurveTo(8, -42, 16, -46); L();
  } },

  balloon: { name: '풍선', draw(c, F, L) {
    c.beginPath(); c.moveTo(0, 18); c.quadraticCurveTo(-10, 32, 0, 50); L();
    c.beginPath(); c.ellipse(0, -14, 28, 34, 0, 0, TAU); F('#ff6b6b');
    c.beginPath(); c.moveTo(-6, 26); c.lineTo(6, 26); c.lineTo(0, 18); c.closePath(); F('#ff6b6b');
  } },

  glasses: { name: '안경', draw(c, F, L) {
    c.beginPath(); c.arc(-24, 4, 18, 0, TAU); F('#d6f0ff');
    c.beginPath(); c.arc(24, 4, 18, 0, TAU); F('#d6f0ff');
    c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(0, -8, 8, 0);
    c.moveTo(-42, 0); c.lineTo(-48, -12); c.moveTo(42, 0); c.lineTo(48, -12); L();
  } },

  ring: { name: '반지', draw(c, F) {
    c.beginPath();
    c.arc(0, 12, 32, 0, TAU);
    c.moveTo(24, 12); c.arc(0, 12, 24, 0, TAU, true);
    F('#f4c542');
    c.beginPath(); c.moveTo(-14, -26); c.lineTo(14, -26); c.lineTo(0, -6); c.closePath();
    F('#7fd6f2');
    c.beginPath(); c.moveTo(-14, -26); c.lineTo(-8, -38); c.lineTo(8, -38); c.lineTo(14, -26);
    c.closePath(); F('#7fd6f2');
  } },

  book: { name: '책', draw(c, F, L) {
    c.beginPath();
    c.moveTo(0, -28); c.quadraticCurveTo(-24, -40, -48, -30); c.lineTo(-48, 34);
    c.quadraticCurveTo(-24, 24, 0, 36); c.closePath(); F('#7ab8f2');
    c.beginPath();
    c.moveTo(0, -28); c.quadraticCurveTo(24, -40, 48, -30); c.lineTo(48, 34);
    c.quadraticCurveTo(24, 24, 0, 36); c.closePath(); F('#7ab8f2');
    c.beginPath(); c.moveTo(-36, -16); c.lineTo(-12, -12); c.moveTo(-36, 0); c.lineTo(-12, 4);
    c.moveTo(12, -12); c.lineTo(36, -16); c.moveTo(12, 4); c.lineTo(36, 0); L();
  } }
};

export const OBJ_IDS = Object.keys(OBJ);

/**
 * 물건 하나를 그린다.
 * @param it  { kind, x, y, s, rot?, ink?, fill?, lw? }
 *            s = 상자 한 변의 길이(화면 좌표). fill 이 없으면 제 색,
 *            fill === null 이면 채우지 않고 테두리만(물속·하늘처럼 바탕이
 *            그라데이션이라 한 색으로 칠하면 도리어 튀는 자리).
 */
export function paint(c, it) {
  const o = OBJ[it.kind];
  if (!o) return;
  const k = it.s / 100;
  c.save();
  c.translate(it.x, it.y);
  if (it.rot) c.rotate(it.rot);
  c.scale(k, k);
  c.lineWidth = (it.lw ?? 4) / k;
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = it.ink ?? '#3a2e22';
  const hide = 'fill' in it;
  const F = (col) => {
    if (!hide) c.fillStyle = col;
    else if (it.fill) c.fillStyle = it.fill;
    if (!hide || it.fill) c.fill('evenodd');
    c.stroke();
  };
  const L = () => c.stroke();
  o.draw(c, F, L);
  c.restore();
}
