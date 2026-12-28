/* ============================================================
   trace/index.js — 따라 그리기류 공용 러너
   ------------------------------------------------------------
   선 긋기 · 한글 획순 · 숫자 쓰기 · 미로 · 점 잇기가 화면과 배선을
   전부 공유한다. 판정은 core/trace.js, 내용은 각 코스 파일이 맡고
   여기는 "보여 주기" 만 한다. 새 코스를 추가하려면 아래 COURSES 에
   한 줄 넣으면 된다 — 화면도 HTML 도 건드릴 필요 없다.

   레이어 4장 (CSS 로 겹쳐 두고 GPU 가 합성한다)
     t-fx    ④ 출발/도착 그림, 획 번호, 점 번호
                (칭찬 색종이는 여기가 아니라 core/party.js 의 전체 화면 캔버스)
     t-fill  ③ 지나온 길 (무지개로 채워진다)
     t-guide ② 길 + 점선, 미로 벽, 점 잇기의 점  ← 단계가 바뀔 때만
     t-ink   ① 아이가 실제로 그은 자국

   진행 채우기는 "새로 늘어난 구간만" 덧칠한다. 매번 경로 전체를 다시
   그리면 점이 수백 개라 펜을 움직일 때마다 느려진다.
   ============================================================ */

import { attachPen } from '../core/pen.js';
import { fitPaper, setOrigin, boxOf } from '../core/fit.js';
import { STAR, lvlIcon } from '../core/icons.js';
import { buildLevel, createTracer } from '../core/trace.js';
import { sfx, voice, say, sayAfter, sayNumber, sayLetter } from '../core/audio.js';
import { enName } from '../core/english.js';
import { optOn, setOpt, nameOn, setNameOn, readDone } from '../core/opts.js';
import { cropPhoto } from '../core/crop.js';
import { party, partyStop } from '../core/party.js';
import { createInk, inkInto } from '../core/ink.js';
import { onEmojiReady } from '../core/emoji.js';
import { drawEmojiArt, emojiArtHtml, preloadEmojiArt, onArtReady } from '../core/art.js';
import { LINES } from './lines.js';
import { HANGUL } from './hangul.js';
import { NUMBERS } from './numbers.js';
import { ENGLISH } from './english.js';
import { MAZES, newMazes } from './maze.js';
import { DOTS } from './dots.js';
import { NAMES, BOARD, PILLAR, NAME_BOX, DESIGN_PX, NAME_ROAD, NAME_TOL,
         peopleEntries, loadPeople, savePeople, nameOk, nameEntry } from './names.js';

/* 스테이지 위 그림: 출발점을 타고 가는 그림 · 도착점에서 기다리는 그림.
   단계의 level.from/to 가 먼저고(선 긋기 🐝→🌻, 미로 🐭→🧀), 없으면 코스의
   from/to(한글·숫자·영어·이름은 ✏️→⭐)를 쓴다. 데이터는 이모지 글자지만
   그림은 **Fluent Color**(입체 벡터, core/art.js 의 EMOJI_ART)로 찍는다 —
   표에 없는 글자만 Flat SVG 로 나온다.
   (예전엔 미로 주인공이 손으로 그린 주황 동그라미, 목적지가 손그림 칩
   아이콘이었다. 단계마다 이야기(쥐→치즈)가 있는데 안 보였다.) */
const PEN_STAR = { from: '✏️', to: '⭐' };

/* 코스 정의. guide:false 면 길을 그려 주지 않는다(미로·점 잇기). */
const COURSES = {
  trace:  { levels: LINES,   guide: true,  tol: 44, key: 'traceDone',  voice: 'slide' },
  /* jamo 면 4b "자음·모음 색 길" 이다 — 자음 주황 · 모음 파랑 길에 흰 점선,
     진행은 그 색의 진한 쪽 (숫자·영어는 구분이 없어 전부 자음색 주황).
     치수는 전부 길 굵기 R(road) 의 비율이다. */
  hangul: { levels: HANGUL,  guide: true,  tol: 40, key: 'hangulDone', voice: 'write',
            ...PEN_STAR, lang: 'ko-KR', jamo: true, badge: 23 },
  number: { levels: NUMBERS, guide: true,  tol: 40, key: 'numberDone', voice: 'write',
            ...PEN_STAR, lang: 'ko-KR', jamo: true, badge: 23 },
  english:{ levels: ENGLISH, guide: true,  tol: 40, key: 'englishDone', voice: 'write',
            ...PEN_STAR, lang: 'en-US', jamo: true, badge: 23 },
  /* 미로만 fresh 를 가진다 — 코스에 들어올 때마다 새로 판다.
     같은 미로가 계속 나오면 금방 지루해진다 (칸 수·id 는 그대로라 별은 남는다). */
  maze:   { levels: MAZES,   guide: false, tol: 40, key: 'mazeDone',   voice: 'scurry',
            fresh: newMazes, chip: 34,
            magnetKey: 'magnet', en: true },
  /* 점 잇기: 닫힌 도형이라 도착점이 곧 출발점이다 — 도착 그림을 그리면
     연필과 겹친다. 선은 단색(ink)에 가늘게, 점과 번호가 주인공이다. */
  dots:   { levels: DOTS,    guide: false, tol: 60, key: 'dotsDone',   voice: null,
            chip: 34, from: '✏️', ink: '#ffb27a', fill: 10, en: true },
  /* 이름 쓰기 (3c "한 글자씩"): syl 이면 단계 하나(이름)가 음절 여럿이고
     한 번에 한 음절만 큰 판에 그린다. box 는 진행 기둥 + 판 고정 상자.
     full 이면 열 때 이름을 미리 읽지 않고(intro 만) 완성 후 📣 로 듣는다.
     길은 한글 쓰기와 같은 4b 색 길이다 — 음절의 획마다 자음/모음(level.kinds). */
  /* 이름은 부모가 ⚙ 에서 넣는다(계정에 붙는다 — names.js 의 haichu.names).
     fresh 라 들어올 때마다 목록을 다시 읽는다 (다른 기기에서 넣은 이름도 동기화로 온다) */
  names:  { levels: NAMES,   guide: true,  tol: NAME_TOL, key: 'namesDone', voice: 'write',
            fresh: peopleEntries,
            ...PEN_STAR, lang: 'ko-KR', full: true, intro: '이름을 써 보자',
            syl: true, box: NAME_BOX, jamo: true,
            road: NAME_ROAD, icon: 50, badge: 19, photos: true }   // 받침 글자는 음절의 rs 만큼 가늘게
};

const DPR = Math.min(window.devicePixelRatio || 1, 2);

/* ── 4b "자음·모음 색 길" (design_handoff_home_redesign/글자가이드 4b 자음모음.md) ──
   길 R(자음 #ffe0c7 / 모음 #d8e9fb) + 흰 점선(0.125R, dash 0.25R·0.35R),
   진행 채움 0.70R(자음 #ff8a3d / 모음 #4a90ff), 번호 반지름 0.375R. */
const JAMO = {
  road: { cons: '#ffe0c7', vowel: '#d8e9fb' },
  ink:  { cons: '#ff8a3d', vowel: '#4a90ff' },
  next: '#d9c8a6'
};
/** 획 i 의 자음/모음 — 음절은 kinds(획마다), 자모 하나는 kind, 숫자·영어는 자음색 */
const kindOf = (L, i) => L.kinds?.[i] ?? L.kind ?? 'cons';
const ROAD = 62;        // 길 너비 (1000×700 좌표 단위)
const FILL = 44;        // 채워지는 선 너비
const ICON = 62;        // 출발/도착 그림 크기
const INK = '#ded2b8';       // 아이가 그은 자국 (자석 켜짐 — 획마다 지워진다)
const INK_KEEP = '#a8926a';  // 자석 꺼짐 — 지나온 길이 그대로 남으니 진하게

const emoji = drawEmojiArt;
const INK_W = 8;             // 자국 굵기 (보통 필압일 때. 꾹 누르면 1.5배까지)

export function initPractice({ toast, goHome }) {
  const $ = (id) => document.getElementById(id);

  const paper = $('trace-paper');
  const cGuide = $('t-guide'), cFill = $('t-fill'), cInk = $('t-ink'), cFx = $('t-fx');
  const gctx = cGuide.getContext('2d');
  const fctx = cFill.getContext('2d');
  const ictx = cInk.getContext('2d');
  const xctx = cFx.getContext('2d');

  // 코스별로 한 번만 구워 둔다 (경로 리샘플링은 다시 할 이유가 없다)
  const baked = {};
  // 음절로 나뉜 코스(이름 쓰기)는 음절마다 굽는다 — syls[k] 가 판 하나다
  const bake = (c) => c.levels.map(L => c.syl
    ? { ...L, syls: L.syllables.map(s => buildLevel({ ...s, id: L.id + ':' + s.ch, name: s.ch })) }
    : buildLevel(L));
  for (const [id, c] of Object.entries(COURSES)) baked[id] = bake(c);

  let course = COURSES.trace, courseId = 'trace', built = baked.trace;
  let done = new Set();

  let W = 0, H = 0, S = 1;              // S = 캔버스px / 1000×700 좌표 단위
  let OX = 0, OY = 0;                   // 내용을 종이 가운데로 옮기는 원점
  const clear = (ctx) => ctx.clearRect(-OX, -OY, W, H);
  let li = 0, level = built[0], tracer = null;
  /* entry = 칩 하나(별·진행 기록의 단위). 보통은 level 과 같고, 이름 쓰기만
     entry = 이름 · level = 지금 쓰는 음절(entry.syls[si]) 이다. */
  let entry = built[0];
  let si = 0, sylDone = new Set(), sylTimer = 0;
  let filled = [];                      // 획별로 어디까지 칠했는지
  let drawing = false;
  let raf = 0, advanceTimer = 0, lastBeep = 0;

  /* 안내말("이름을 써 보자")을 이미 한 코스들 — 세션당 한 번만 말한다.
     단계를 옮길 때마다 반복하면 성가시다. */
  const introSaid = new Set();

  /* 홈 카드가 방금 안내말을 했으면 이번 openLevel 은 조용히 연다.
     소리를 겹쳐 내면 나중 것이 앞엣것을 끊어서, 안내말이 "숫자를 써—" 하고
     잘린 채 글자 이름만 들린다. 한 번 열 때 한 마디가 원칙이다. */
  let quiet = false;

  /* 펜이 닿아 있는 동안 계속 나는 소리 (선 긋기=미끄러짐, 한글·숫자=사각사각,
     미로=또각또각). 점 잇기만 없다 — 점에 닿을 때 울리는 게 더 분명하다. */
  let vox = null, voxAt = 0, voxPt = null;

  /* 완성 때 읽어 줄 말. 펜을 떼는 순간(pointerup = 사용자 제스처 안)에
     동기로 읽는다 — iOS 에서 유일하게 확실히 소리가 나는 경로다. */
  let sayOnLift = null;                 // 펜을 뗄 때 읽을 말 (함수) — 아래 speak 참고

  /** 단계(글자·숫자·이름)를 읽는다. 숫자와 알파벳은 설정의 "읽어 주는 말" 을
      따른다 (숫자 7 → "칠"/"Seven", A → "A"/"에이" — core/audio.js 의 sayNumber·sayLetter) */
  function speak(L) {
    if (courseId === 'number') sayNumber(+L.name);
    else if (courseId === 'english') sayLetter(L.name);
    else say(L.say ?? L.name, course.lang);
  }

  /* 점 잇기: 각 점이 경로의 몇 번째 점인지 미리 찾아 둔다.
     진행이 그 지점을 넘으면 "딩" 하고 한 음씩 올라간다. */
  let dotAt = [], dotsHit = 0, dotStarted = false;   // dotStarted: 1번 점에서 출발해 "일" 을 읽었나

  /* ── 자석 끄기 (미로) ──────────────────────────────────
     기본(자석 켜짐)은 길에서 벗어나도 아무 일도 일어나지 않는다 —
     진행이 멈출 뿐이고, 화면에 남는 건 길에 착 붙은 무지개다.
     자석을 끄면 **지나간 자리가 그대로 남고**, 막다른 길에서 펜을 떼는
     순간 삐빅 + ✗ 로 알려 주고 그 잘못 간 만큼만 지운다(길 위였던
     마지막 자리로 되돌아간다). 펜을 떼지 않고 스스로 돌아 나오면
     아무 일도 없다 — 판정은 **뗄 때** 한 번만 한다.
     좌표는 1000×700 로 저장한다. 화면을 돌려도 자국이 따라오게. */
  let strict = false;
  let inkKept = [];        // 지금까지 인정된 자국들
  let inkNow = [];         // 지금 긋고 있는 자국
  let inkOk = 0;           // 이번 자국에서 마지막으로 길 위였던 점 번호
  let xmark = null;        // 잘못 간 자리에 찍는 ✗ {x, y, t}

  /* ── 기억해서 쓰기 (설정의 recall) ─────────────────────
     길이 늘 또렷하면 아이는 글자를 떠올리지 않고 길만 덧칠한다. 켜 두면 글자를
     쓰는 코스(jamo — 한글·숫자·영어·이름)에서 **판을 열 때마다 무작위로** 길을
     보일 듯 말 듯 흐리게 한다 (이름 쓰기는 음절마다 따로 뽑는다).
     · 길 레이어(t-guide)를 통째로 CSS opacity 로 흐린다. 캔버스 안에서 획마다
       globalAlpha 로 칠하면 획이 만나는 자리(ㅂ·ㅏ 의 이음매)만 겹쳐 진해져서
       그 점들이 오히려 글자 모양을 알려 준다. jamo 코스의 이 레이어에는 길뿐이다.
     · 판정·번호·출발 연필·도착 별·진행 채움은 그대로다 — 어디서 시작하는지는
       알려 주고, 모양만 떠올리게 한다. 틀렸다는 표시도 없다.
     · 다시(↺)는 새로 뽑지 않는다 — 또렷한 판이 나올 때까지 누르는 놀이가 된다. */
  const FAINT_P = 0.5, FAINT_A = 0.22;
  let recall = false, faint = false;
  const paintFaint = () => { cGuide.style.opacity = faint ? FAINT_A : ''; };

  /* ── 레이아웃 ─────────────────────────────────────────── */

  /* 코스마다 실제로 쓰는 자리가 다르다 — 미로는 판 전체를, 이름 쓰기는
     넓고 낮은 띠를, 한글은 가운데 네모를 쓴다. 그 상자를 종이에 꽉 채워야
     같은 화면에서도 글자가 커진다 (아이패드 미니에서 특히 크게 다르다). */
  const boxes = {};
  const pointsOf = (L) => {
    const pts = [];
    for (const p of L.paths) pts.push(...p);
    for (const [x, y, w, h] of L.walls ?? []) pts.push({ x, y }, { x: x + w, y: y + h });
    for (const w of L.wallPaths ?? []) for (const [x, y] of w) pts.push({ x, y });
    for (const [x, y] of L.dots ?? []) pts.push({ x, y });
    return pts;
  };
  // 길 굵기·출발/도착 그림이 경로 밖으로 삐져나오는 만큼 여백을 둔다
  const boxPad = () => Math.max(course.road ?? ROAD, course.icon ?? ICON) / 2 + 12;

  function courseBox(id = courseId) {
    if (COURSES[id].box) return COURSES[id].box;
    if (boxes[id]) return boxes[id];
    const pts = [];
    for (const L of baked[id]) pts.push(...pointsOf(L));
    return (boxes[id] = boxOf(pts, boxPad()));
  }

  function layout() {
    const fit = fitPaper($('trace-stage'), paper, courseBox(), DPR);
    if (!fit) return;                                  // 아직 화면에 안 붙었다
    // 크기는 코스 전체 상자로 정하고(단계마다 글자가 커졌다 작아졌다 하면
    // 안 된다), 자리는 이 단계의 상자로 잡는다 — 늘 종이 한가운데.
    // 이름 쓰기는 고정 상자 — 음절이 바뀔 때 판·기둥이 움직이면 안 된다.
    const b = course.box ?? boxOf(pointsOf(level), boxPad());
    fit.OX = Math.round(fit.W / 2 - (b.x + b.w / 2) * fit.S);
    fit.OY = Math.round(fit.H / 2 - (b.y + b.h / 2) * fit.S);

    const same = fit.W === W && fit.H === H && fit.S === S && fit.OX === OX && fit.OY === OY;
    W = fit.W; H = fit.H; S = fit.S; OX = fit.OX; OY = fit.OY;
    placeNameUI();
    if (same) return;
    for (const cv of [cGuide, cFill, cInk, cFx]) {
      cv.width = W; cv.height = H;                     // 크기를 넣으면 변환이 초기화된다
      setOrigin(cv.getContext('2d'), fit);
    }
    redrawAll();
  }

  /* 코스별 치수 — 이름 쓰기는 획이 촘촘해서 가늘게 그린다.
     받침 있는 음절은 더 가늘다(level.rs — names.js 의 rScale, 4b 규칙 3) */
  const roadOf = (L) => (course.road ?? ROAD) * (L?.rs ?? 1);
  const roadW  = () => roadOf(level);
  const fillW  = () => course.jamo ? 0.70 * roadW() : course.fill ?? FILL;
  const iconSz = () => course.icon ?? ICON;
  const badgeR = () => (course.badge ?? 17) * (level?.rs ?? 1);

  /* ── 그리기 ───────────────────────────────────────────── */
  function pathTo(ctx, pts, from, to) {
    ctx.beginPath();
    ctx.moveTo(pts[from].x * S, pts[from].y * S);
    for (let j = from + 1; j <= to; j++) ctx.lineTo(pts[j].x * S, pts[j].y * S);
  }

  /** 배경(길·벽·점). 단계가 바뀌거나 화면 크기가 바뀔 때만 부른다 */
  function drawGuide() {
    clear(gctx);
    gctx.lineCap = 'round'; gctx.lineJoin = 'round';

    if (level.walls) {                                  // 미로 벽
      gctx.fillStyle = '#c9b189';
      for (const [x, y, w, h] of level.walls) {
        const r = Math.min(w, h) * 0.22 * S;
        gctx.beginPath();
        gctx.roundRect(x * S, y * S, w * S + 1, h * S + 1, r);
        gctx.fill();
      }
    }

    if (level.wallPaths) {                              // 원형 미로 벽 (선으로 긋는다)
      gctx.strokeStyle = '#c9b189';
      gctx.lineWidth = (level.wallW ?? 8) * S;
      for (const w of level.wallPaths) {
        gctx.beginPath();
        gctx.moveTo(w[0][0] * S, w[0][1] * S);
        for (let i = 1; i < w.length; i++) gctx.lineTo(w[i][0] * S, w[i][1] * S);
        gctx.stroke();
      }
    }

    if (course.guide && course.jamo) {
      /* 4b: 자음·모음 색 길을 다 깔고, 그 위에 흰 점선 도로. 다 쓴 획의 점선은
         진행 채움(0.70R)이 덮는다. */
      const R = roadW();
      gctx.lineWidth = R * S;
      level.paths.forEach((p, i) => {
        pathTo(gctx, p, 0, p.length - 1);
        gctx.strokeStyle = JAMO.road[kindOf(level, i)]; gctx.stroke();
      });
      gctx.setLineDash([0.25 * R * S, 0.35 * R * S]);
      gctx.strokeStyle = '#fff'; gctx.lineWidth = 0.125 * R * S;
      for (const p of level.paths) { pathTo(gctx, p, 0, p.length - 1); gctx.stroke(); }
      gctx.setLineDash([]);
    } else if (course.guide) {                          // 따라갈 길 + 점선
      for (const p of level.paths) {
        pathTo(gctx, p, 0, p.length - 1);
        gctx.strokeStyle = '#f0e7d3'; gctx.lineWidth = roadW() * S; gctx.stroke();
        gctx.setLineDash([7 * S, 17 * S]);
        gctx.strokeStyle = '#cbb896'; gctx.lineWidth = 4 * S; gctx.stroke();
        gctx.setLineDash([]);
      }
    }

    if (level.dots) {                                   // 점 잇기: 번호 붙은 점
      // 완성 모양을 아주 옅은 점선으로 귀띔한다 (dasharray 가 성겨서
      // 형태가 어렴풋이만 보인다 — 다 이었을 때의 놀라움은 남는다)
      gctx.save();
      gctx.setLineDash([2 * S, 13 * S]);
      gctx.strokeStyle = '#cbb896'; gctx.lineWidth = 4 * S;
      for (const p of level.paths) { pathTo(gctx, p, 0, p.length - 1); gctx.stroke(); }
      gctx.restore();

      /* 점은 세 가지 모습이다 — 지나온 점(파랑 채움) · 지금 갈 점(주황) ·
         아직 안 간 점(크림 + 테두리). 색으로만 알린다. */
      level.dots.forEach(([x, y], i) => {
        const hit = i < dotsHit, next = i === dotsHit;
        gctx.beginPath(); gctx.arc(x * S, y * S, (next ? 24 : 22) * S, 0, 6.283);
        gctx.fillStyle = hit ? '#7ab8f2' : next ? '#ff8a3d' : '#fffdf7';
        gctx.fill();
        if (!hit && !next) {
          gctx.strokeStyle = '#cbb896'; gctx.lineWidth = 3 * S; gctx.stroke();
        }
        gctx.fillStyle = (hit || next) ? '#fff' : '#8a7a5c';
        gctx.font = `${22 * S}px Jua,system-ui,-apple-system,sans-serif`;
        gctx.textAlign = 'center'; gctx.textBaseline = 'middle';
        gctx.fillText(String(i + 1), x * S, y * S + S);
      });
    }
  }

  /* 자국은 필압에 따라 굵기가 달라지는 획이다 (core/ink.js).
     외곽선은 이어 그릴 수 없어서 움직일 때마다 지우고 다시 그린다. */
  const ink = createInk();
  const inkPts = (path) => path.map(q => [q.x * S, q.y * S, q.p ?? 0.5]);

  /* 자석을 껐을 때 남겨 둔 획들. 그릴 때마다 외곽선을 다시 계산하면
     아까우니 한 번 만든 걸 들고 있는다 (획이 늘거나 배율이 바뀌면 새로) */
  let keptC = { ref: null, n: -1, S: 0, path: null };
  function keptPath() {
    if (keptC.ref !== inkKept || keptC.n !== inkKept.length || keptC.S !== S) {
      const path = new Path2D();
      for (const k of inkKept) inkInto(path, inkPts(k), (INK_W + 1) * S);
      keptC = { ref: inkKept, n: inkKept.length, S, path };
    }
    return keptC.path;
  }

  /** 자석을 껐을 때의 자국. 인정된 획들 + 지금 긋는 획을 통째로 다시 그린다
      (되돌리기·화면 크기 변경 때 부른다) */
  function drawInk() {
    clear(ictx);
    ictx.fillStyle = INK_KEEP;
    ictx.fill(keptPath());
    if (inkNow.length > 1) {
      const now = new Path2D();
      inkInto(now, inkPts(inkNow), (INK_W + 1) * S);
      ictx.fill(now);
    }
  }

  /** 새로 지나온 구간만 덧칠한다 */
  function paintProgress() {
    fctx.lineCap = 'round'; fctx.lineJoin = 'round';
    fctx.lineWidth = fillW() * S;
    const upto = Math.min(tracer.stroke, level.paths.length - 1);
    for (let i = 0; i <= upto; i++) {
      const p = level.paths[i];
      const target = (i < tracer.stroke) ? p.length - 1 : tracer.index;
      for (let j = filled[i]; j < target; j++) {
        // 선 긋기는 무지개로 흘러가게 — 어디까지 왔는지 한눈에 보인다.
        // 4b(jamo)는 자음/모음 색 하나. 점 잇기는 단색(course.ink) — 점과 번호가 주인공이다.
        fctx.strokeStyle = course.jamo ? JAMO.ink[kindOf(level, i)]
                         : course.ink ?? `hsl(${(j / p.length) * 280 + 12} 88% 56%)`;
        fctx.beginPath();
        fctx.moveTo(p[j].x * S, p[j].y * S);
        fctx.lineTo(p[j + 1].x * S, p[j + 1].y * S);
        fctx.stroke();
      }
      if (target > filled[i]) filled[i] = target;
    }
  }

  /** 출발/도착 그림, 획 번호 */
  function drawFx(now = performance.now()) {
    clear(xctx);
    const si = Math.min(tracer.stroke, level.paths.length - 1);
    const p = level.paths[si];

    // 획이 여러 개면 획 번호를 붙인다 (한글·숫자 획순의 핵심 안내).
    // ㄷ·ㄹ·ㅌ·ㅅ·5 처럼 획의 시작점이 겹치는 글자가 있어서, 겹치면
    // 그 획을 따라 조금 밀어 놓는다 — 번호가 포개지면 획순을 못 읽는다.
    const badgeAt = [];                                  // 그린 번호 자리 — 도착 별이 피한다
    if (course.jamo && (course.syl || level.paths.length > 1)) {
      /* 4b 규칙 5: 지금 획 번호만 진하게(그 자모의 채움 색 — 자음 주황 · 모음 파랑),
         다음 획은 흐리게(.45), 나머지는 숨긴다 — 번호가 여럿이면 포개지고 어느 게
         지금인지 못 읽는다. 다 쓴 획은 번호를 뗀다(채움이 남는다).
         이름 쓰기는 아직 안 그었으면 연필 대신 번호가 "여기서 시작" 이다. */
      if (!tracer.finished) {
        const R = badgeR(), Rd = roadW();
        xctx.font = `800 ${R * 1.2 * S}px system-ui,-apple-system,sans-serif`;
        xctx.textAlign = 'center'; xctx.textBaseline = 'middle';
        xctx.lineWidth = 0.075 * Rd * S; xctx.strokeStyle = '#fff';
        const cur = tracer.stroke, nxt = cur + 1 < level.paths.length ? cur + 1 : -1;
        const c = level.paths[cur][0];
        badgeAt.push(c);
        const show = [];
        if (nxt >= 0) {
          // 시작점이 1R 안이면(ㅈ·ㅅ 처럼 한 점에서 갈라짐) 다음 번호를 그 획 진행의
          // 반대쪽으로 민다 — 0.6R, 그래도 지금 번호와 포개지면 더 (판정 시작점은 그대로)
          const q = level.paths[nxt];
          let a = q[0];
          if (Math.hypot(a.x - c.x, a.y - c.y) < Rd) {
            const e = q[Math.min(q.length - 1, 6)];
            let dx = q[0].x - e.x, dy = q[0].y - e.y; const L = Math.hypot(dx, dy) || 1;
            dx /= L; dy /= L;
            for (let d = 0.6 * Rd; d <= 2 * Rd; d += 0.1 * Rd) {
              a = { x: q[0].x + dx * d, y: q[0].y + dy * d };
              if (Math.hypot(a.x - c.x, a.y - c.y) >= R * 2.1) break;
            }
          }
          badgeAt.push(a);
          show.push([nxt, a, 0.45]);
        }
        show.push([cur, c, 1]);                         // 지금 번호가 맨 위
        for (const [i, a, alpha] of show) {
          xctx.globalAlpha = alpha;
          xctx.fillStyle = i === cur ? JAMO.ink[kindOf(level, i)] : JAMO.next;
          xctx.beginPath(); xctx.arc(a.x * S, a.y * S, R * S, 0, 6.283);
          xctx.fill(); xctx.stroke();
          xctx.fillStyle = '#fff';
          xctx.fillText(String(i + 1), a.x * S, a.y * S + 0.08 * R * S);
        }
        xctx.globalAlpha = 1;
      }
    } else if (level.paths.length > 1) {
      const R = badgeR(), placed = [];
      for (let i = 0; i < level.paths.length; i++) {
        const p2 = level.paths[i];
        let k = 0;
        while (k < p2.length - 1 &&
               placed.some(b => Math.hypot(b.x - p2[k].x, b.y - p2[k].y) < R * 2.2)) k += 3;
        const a = p2[k];
        placed.push(a);
        xctx.fillStyle = i < tracer.stroke ? '#bda981' : '#ff8a3d';
        xctx.beginPath(); xctx.arc(a.x * S, a.y * S, R * S, 0, 6.283); xctx.fill();
        xctx.fillStyle = '#fff';
        xctx.font = `${R * 1.3 * S}px Jua,system-ui,-apple-system,sans-serif`;
        xctx.textAlign = 'center'; xctx.textBaseline = 'middle';
        xctx.fillText(String(i + 1), a.x * S, a.y * S + S);
      }
    }

    let goal = p[p.length - 1];
    const goalName = level.to ?? course.to;
    if (course.jamo) {
      /* 4b 규칙 5: 끝 별(★)은 마지막 획 끝에만. 번호 자리와 1R 안이면(ㅇ 처럼 끝이
         시작과 같은 획) 획 바깥쪽 — 그 획 가운데에서 끝으로 가는 쪽 — 으로 0.6R
         밀고, 그래도 번호와 포개지면 더 민다 */
      const last = level.paths[level.paths.length - 1], Rd = roadW();
      const end = last[last.length - 1];
      goal = end;
      const near = (g) => badgeAt.some(b => Math.hypot(g.x - b.x, g.y - b.y) < Math.max(Rd, badgeR() + iconSz() / 2));
      if (near(end)) {
        let cx = 0, cy = 0;
        for (const q of last) { cx += q.x; cy += q.y; }
        cx /= last.length; cy /= last.length;
        let dx = end.x - cx, dy = end.y - cy; const L = Math.hypot(dx, dy);
        if (L < 1) { dx = 0; dy = -1; } else { dx /= L; dy /= L; }
        for (let d = 0.6 * Rd; d <= 2 * Rd; d += 0.1 * Rd) {
          goal = { x: end.x + dx * d, y: end.y + dy * d };
          if (!near(goal)) break;
        }
      }
    }
    if (goalName) emoji(xctx, goalName, goal.x * S, goal.y * S, iconSz() * S);

    if (!tracer.finished) {
      const head = tracer.head();
      // 아직 시작 안 했으면 출발점을 살짝 두근거리게 (글자 없이 "여기서 시작")
      if (tracer.index === 0) {
        const pulse = 1 + Math.sin(now / 260) * 0.12;
        xctx.strokeStyle = '#3fb950'; xctx.lineWidth = 5 * S;
        xctx.beginPath(); xctx.arc(head.x * S, head.y * S, iconSz() * 0.72 * S * pulse, 0, 6.283); xctx.stroke();
      }
      if (!(course.syl && tracer.index === 0))
        emoji(xctx, level.from ?? course.from ?? '✏️', head.x * S, head.y * S, iconSz() * S);
    }

    /* 잘못 간 자리의 ✗ — 자석을 껐을 때만 나온다. 1.4초 동안 옅어진다 */
    if (xmark) {
      const age = (now - xmark.t) / 1400;
      if (age >= 1) xmark = null;
      else {
        const r = iconSz() * 0.42 * S * (1 + age * 0.3);
        xctx.save();
        xctx.globalAlpha = Math.max(0, 1 - age * age);
        xctx.strokeStyle = '#e04a3a';
        xctx.lineWidth = 9 * S; xctx.lineCap = 'round';
        xctx.beginPath();
        xctx.moveTo(xmark.x * S - r, xmark.y * S - r);
        xctx.lineTo(xmark.x * S + r, xmark.y * S + r);
        xctx.moveTo(xmark.x * S + r, xmark.y * S - r);
        xctx.lineTo(xmark.x * S - r, xmark.y * S + r);
        xctx.stroke();
        xctx.restore();
      }
    }
  }

  function redrawAll() {
    filled = level.paths.map(() => 0);      // 화면 크기를 아직 몰라도 상태는 맞춰 둔다
    if (!W) return;
    drawGuide();
    clear(fctx);
    if (strict) drawInk(); else clear(ictx);
    paintProgress();
    drawFx();
    animate();
  }

  /* ── 애니메이션 (출발점 두근거림 · ✗ 옅어지기) ─────────────
     상태는 절대 여기에 기대지 않는다. 백그라운드 탭이면 rAF 가 안 돌아
     멈추지만, 판정과 진행은 전부 포인터 이벤트 쪽에서 끝난다. */
  function needsAnim() {
    return !!xmark || (!tracer.finished && tracer.index === 0 && !drawing);
  }

  function animate() {
    cancelAnimationFrame(raf);
    if (!needsAnim()) return;
    const tick = () => {
      drawFx();
      raf = needsAnim() ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);
  }

  /** 도착점에서 색종이가 터진다 (core/party.js — 모든 활동 공용) */
  function celebrate() {
    const p = level.paths[level.paths.length - 1];
    const end = p[p.length - 1];
    party(cFx, end.x * S + OX, end.y * S + OY);
  }

  /* ── 펜 입력 ──────────────────────────────────────────── */
  function feed(pt) {
    // 다 끝난 뒤에도 펜을 떼지 않으면 계속 allDone 이 돌아온다.
    // 그대로 두면 팡파르가 겹쳐 울리고, 더 나쁘게는 자동 넘어가기 타이머가
    // 매번 다시 시작돼서 다음 단계로 영영 안 넘어간다.
    if (tracer.finished) return { on: false, advanced: false, strokeDone: false, allDone: true };
    const r = tracer.feed(pt.x / S, pt.y / S);
    if (r.advanced) {
      paintProgress();
      const now = performance.now();
      if (now - lastBeep > 90) { sfx.step(tracer.overall(), courseId); lastBeep = now; }
      // 점 잇기: 다음 점을 지났으면 한 음 올려 "딩" + 그 점 번호를 읽는다
      // (dotAt 은 1번 점을 뺐으니 dotsHit 번째는 dotsHit + 2 번 점이다).
      // 판정 엔진이 길 위로 바르게 지나온 만큼만 index 를 올리므로 엉뚱하게
      // 그은 선에는 읽지 않는다. 클립(WebAudio)이라 그리는 도중에도 iOS 에서 난다.
      let reached = 0;
      while (dotsHit < dotAt.length && tracer.index >= dotAt[dotsHit]) {
        sfx.dot(dotsHit, dotAt.length);
        dotsHit++;
        reached = dotsHit + 1;
        drawGuide();
      }
      if (reached) sayNumber(reached);
      else if (level.dots && !dotStarted) sayNumber(1);   // 1번에서 바르게 출발했다
      if (level.dots) dotStarted = true;
    }
    if (r.strokeDone && !r.allDone) sfx.strokeDone(tracer.stroke, level.paths.length);
    if (r.allDone) course.syl ? sylFinish() : finish();
    else if (r.advanced || r.strokeDone) drawFx();
    return r;
  }

  /** 이름 쓰기: 음절 하나를 다 썼다. 그 글자를 읽고(펜을 뗄 때), 기둥의 칸을
      "완료" 로 바꾸고, 잠깐 보여 준 뒤 글자가 그 칸으로 줄어들며 들어간다.
      남은 음절이 없으면 이름 완성(finish). */
  function sylFinish() {
    const ch = level.name;
    sayOnLift = () => say(ch, course.lang);     // 음절 글자 ("주")
    sylDone.add(si);
    paintPillar();
    const n = entry.syls.length;
    let next = -1;
    for (let d = 1; d < n && next < 0; d++) if (!sylDone.has((si + d) % n)) next = (si + d) % n;
    if (next < 0) { finish(); return; }
    if (!strict) clear(ictx);
    vox?.stop(); vox = null;
    sfx.strokeDone(sylDone.size, n);
    drawFx();
    clearTimeout(sylTimer);
    sylTimer = setTimeout(() => { flyToTile(si); openSyl(next); }, 420);
  }

  function finish() {
    if (!done.has(entry.id)) {
      done.add(entry.id);
      localStorage.setItem(course.key, JSON.stringify([...done]));
      buildStrip();
    }
    if (!strict) clear(ictx);         // 자석을 껐으면 아이가 지나온 길이 곧 상장이다
    vox?.stop(); vox = null;          // 쓰는 소리를 끄고 팡파르만 들리게
    sfx.cheer(courseId);
    // 읽기는 여기서 하지 않는다 — 완성은 보통 펜이 움직이는 중에 판정되는데,
    // iOS 는 터치 제스처의 동기 흐름 밖에서 부른 첫 speak 을 무음으로 버린다.
    // 펜을 떼는 pointerup(제스처 안)에서 읽도록 표시만 해 둔다.
    // 이름 쓰기(full)는 마지막 글자 읽기(feed 에서 예약됨)를 두고,
    // 전체 이름은 📣 버튼으로 듣는다.
    if (course.lang && !course.full) { const E = entry; sayOnLift = () => speak(E); }
    celebrate();
    drawFx();                         // 출발 그림을 치운다 (도착했으니 도착 그림만 남는다)
    paintPillar();                    // 이름 쓰기: 큰 얼굴 옆에 별
    toast('잘했어요! 🎉');
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(() => {                 // 다음 단계로 자동으로 넘어간다
      // 고른 단계의 **바로 다음**으로 간다 (이미 한 단계여도) — 3 을 다시 쓰면 4.
      // 예전엔 안 한 단계로 건너뛰어서, 1~10 을 쓴 뒤 3 을 다시 쓰면 11 로 갔다.
      if (li < built.length - 1) openLevel(li + 1);
    }, 1600);
  }

  /** 자석을 껐을 때 펜을 뗀 순간의 판정 — **여기 한 곳에서만** 한다.
      막다른 길에서 멈췄으면 삐빅 + ✗ 를 띄우고 길 위였던 마지막 자리까지
      되돌린다. 그리는 도중에 스스로 돌아 나왔으면 아무 일도 없다
      (아이가 헤매는 건 잘못이 아니다 — 포기하고 뗐을 때만 알려 준다). */
  function endStrict() {
    if (!inkNow.length) return;
    const last = inkNow.length - 1;
    if (!tracer.finished && inkOk < last) {
      xmark = { x: inkNow[last].x, y: inkNow[last].y, t: performance.now() };
      sfx.wrong();
      inkNow = inkNow.slice(0, inkOk + 1);
    }
    if (inkNow.length > 1) inkKept.push(inkNow);
    inkNow = [];
    drawInk();
    drawFx();
  }

  /* 펜은 캔버스 픽셀로 들어온다. 컨텍스트 원점을 옮겨 뒀으므로
     들어오는 자리에서 한 번만 같이 옮겨 주면 아래는 그대로다. */
  const local = (pt) => ({ ...pt, x: pt.x - OX, y: pt.y - OY });
  attachPen(paper, {
    getSize: () => [W, H],
    onStart: (raw) => {
      const pt = local(raw);
      if (!tracer || tracer.finished) return;
      drawing = true;
      // 자석이 켜져 있으면 시도할 때마다 자국은 새로. 꺼져 있으면 지나온
      // 길이 그대로 남아야 하므로 지우지 않고 이어 붙인다.
      if (strict) { inkNow = []; inkOk = 0; xmark = null; }
      else clear(ictx);
      ink.begin((strict ? INK_W + 1 : INK_W) * S);
      ink.add(pt.x, pt.y, pt.p);
      vox?.stop();
      vox = course.voice ? voice(course.voice) : null;
      voxAt = performance.now(); voxPt = pt;
      feed(pt);
      if (strict) { inkNow.push({ x: pt.x / S, y: pt.y / S, p: pt.p }); inkOk = 0; }
      animate();
    },
    onMove: (raws) => {
      if (!drawing) return;
      const pts = raws.map(local);
      for (const pt of pts) {
        ink.add(pt.x, pt.y, pt.p);
        const r = feed(pt);
        if (strict) {
          inkNow.push({ x: pt.x / S, y: pt.y / S, p: pt.p });
          // 길 위에 있었던 마지막 자리를 기억해 둔다 — 펜을 뗄 때
          // 여기까지만 남기고 되돌린다 (스스로 돌아 나오면 그냥 갱신된다)
          if (r.on) inkOk = inkNow.length - 1;
        }
        if (r.allDone) break;
      }
      // 자국을 다시 그린다. 색은 불투명이어야 한다 — 굳힌 조각과 꼬리가
      // 겹치는 자리가 진해지면 안 된다 (core/ink.js).
      // 다 끝난 뒤(자석 켜짐)에는 finish() 가 지운 채로 둔다.
      if (strict) {
        clear(ictx);
        ictx.fillStyle = INK_KEEP;
        ictx.fill(keptPath());
        ink.draw(ictx, INK_KEEP);
      } else if (!tracer.finished) {
        clear(ictx);
        ink.draw(ictx, INK);
      }
      const last = pts[pts.length - 1];
      if (last) {
        const now = performance.now();
        const dt = Math.max(1, now - voxAt);
        const d = voxPt ? Math.hypot(last.x - voxPt.x, last.y - voxPt.y) / DPR : 0;
        voxAt = now; voxPt = last;
        vox?.move(Math.min(1, d / dt / 3), last.p ?? 0.6);
      }
    },
    onEnd: () => {
      drawing = false; voxPt = null;
      vox?.stop(); vox = null;
      if (strict) endStrict();
      // 터치 기기(아이패드)에서는 pointerup 직후 원천 이벤트인 touchend 가
      // 따라온다 — 읽기는 거기서 한다 (아래 리스너). iOS 가 제스처 권한을
      // 주는 건 원천 터치 이벤트 쪽이다. 터치가 없는 기기(맥)만 여기서 읽는다.
      if (sayOnLift && !('ontouchend' in window)) {
        sayOnLift();
        sayOnLift = null;
      }
      animate();
    }
  });

  /* ── 단계 이동 ────────────────────────────────────────── */
  /** 지금 판(level)을 새로 깐다 — 단계를 열 때, 이름 쓰기는 음절을 옮길 때도 */
  function loadTarget() {
    level = course.syl ? entry.syls[si] : entry;
    tracer = createTracer(level.paths, { tol: level.tol ?? course.tol });
    partyStop();
    drawing = false;
    vox?.stop(); vox = null;
    inkKept = []; inkNow = []; inkOk = 0; xmark = null;
    faint = recall && Math.random() < FAINT_P;           // 기억해서 쓰기 — 이 판은 흐리게?
    paintFaint();
    dotsHit = 0; dotStarted = false;
    dotAt =(level.dots || []).map(([x, y]) => {          // 점 → 경로 인덱스
      const p = level.paths[0];
      let best = 0, bd = Infinity;
      for (let j = 0; j < p.length; j++) {
        const d = (p[j].x - x) ** 2 + (p[j].y - y) ** 2;
        if (d < bd) { bd = d; best = j; }
      }
      return best;
    }).filter((v, i) => i > 0);                           // 1번 점은 출발점이라 뺀다
  }

  /** 이름 쓰기: k 번째 음절로 판을 바꾼다 (자동으로 넘어갈 때 · 기둥 칸을 눌렀을 때) */
  function openSyl(k) {
    clearTimeout(sylTimer);
    si = k;
    loadTarget();
    paintPillar();
    layout();
    redrawAll();
  }

  function openLevel(i) {
    clearTimeout(advanceTimer); clearTimeout(sylTimer);
    li = Math.max(0, Math.min(built.length - 1, i));
    entry = built[li];
    si = 0; sylDone = new Set();
    sayOnLift = null;
    loadTarget();
    localStorage.setItem(course.key + ':at', entry.id);
    // 단계를 열면 무엇을 쓸지 먼저 읽어 준다 ("기역" → 아이가 따라 쓴다).
    // 여는 경로(홈 카드·칩·◀▶)가 전부 click 이라 iOS 소리 권한이 있고,
    // 여기서 한 번 성공하면 세션이 풀려 완성 읽기(비동기)도 나온다.
    // 실측: 그리기(드래그)의 끝 이벤트는 pointerup/touchend 모두 권한이 없다.
    // 이름 쓰기는 이름을 미리 읽지 않는다 — 완성이 보상이다.
    // 안내말은 이 코스에 처음 들어왔을 때 한 번만 한다.
    // quiet = 홈 카드가 방금 안내말("숫자를 써 보자")을 했다는 뜻. 그 위로
    // 글자를 읽으면 방금 한 말이 잘린다 (클립은 새로 틀 때 앞엣것을 끊는다).
    if (course.lang && !quiet) {
      if (!course.full) speak(entry);
      else if (course.intro && !introSaid.has(courseId)) {
        introSaid.add(courseId);
        say(course.intro, course.lang);
      }
    }
    // 생각 놀이(미로·점 잇기)는 칩 이름을 영어로 읽는다 — 안내말이 끝난 뒤에.
    if (course.en) sayAfter(enName(entry.name), 'en-US');
    const sayBtn = $('btn-trace-say');
    sayBtn.hidden = !course.full;
    sayBtn.disabled = false;                    // 언제든 눌러서 들을 수 있다
    $('trace-name').textContent = entry.name;
    $('btn-trace-prev').disabled = li === 0;
    $('btn-trace-next').disabled = li === built.length - 1;
    for (const el of document.querySelectorAll('#trace-strip .lvl'))
      el.classList.toggle('is-on', el.dataset.lvl === entry.id);
    buildPillar();
    layout();                                   // 이 단계에 맞춰 자리를 다시 잡는다
    redrawAll();
  }

  function again() {
    tracer.reset();
    clearTimeout(sylTimer);
    if (course.syl) { sylDone.delete(si); paintPillar(); }   // 이름 쓰기: 지금 음절만 지운다
    partyStop();
    inkKept = []; inkNow = []; inkOk = 0; xmark = null;
    dotsHit = 0;
    clearTimeout(advanceTimer);
    redrawAll();
    sfx.undo();
  }

/* ── 이름 사진 ──────────────────────────────────────────────
   이름 칩에 그 사람 얼굴을 보여 준다. 사진은 저장소에 두지 않고
   **집 NAS 에서 받아 온다** — 이 저장소는 public 이라 가족 사진을
   커밋할 수 없기 때문이다. 주소에 이름을 그대로 붙이면 된다.

   사진을 추가하려면 코드가 아니라 그 폴더에 파일을 올리면 된다.
   없는 이름은 조용히 원래 아이콘(가족 하트)으로 남는다 — NAS 가
   꺼져 있거나 비행기 모드여도 화면은 멀쩡하다.

   · <img> 로 보여 주기만 하므로 CORS 설정이 필요 없다.
   · 서비스 워커는 다른 origin 요청에 끼어들지 않으므로(sw.js) 오프라인
     에서는 안 보인다. 그때도 하트로 남을 뿐이라 괜찮다.
   · https 라 GitHub Pages(https)에서도 혼합 콘텐츠로 막히지 않는다. */
const FACE_BASE = 'https://stepersjmj.synology.me:28443/mjimage/upload/face/';
const FACE_EXT = ['jpg', 'png'];
const faceURL = (name, k) => FACE_BASE + encodeURIComponent(name) + '.' + FACE_EXT[k];

/* 한 사람의 사진 주소를 한 번만 알아낸다 (jpg → png). 칩과 진행 기둥의
   큰 얼굴이 같이 쓴다. 없으면(null) 기억하지 않는다 — NAS 가 잠깐 꺼져
   있었을 수 있으니 다음에 칩을 다시 만들 때 또 물어본다. */
const faceCache = new Map();
function faceSrc(name) {
  if (!faceCache.has(name)) faceCache.set(name, new Promise(res => {
    let k = 0;
    const im = new Image();
    im.onload = () => res(im.src);
    im.onerror = () => { if (++k < FACE_EXT.length) im.src = faceURL(name, k); else res(null); };
    im.src = faceURL(name, 0);
  }).then(src => { if (!src) faceCache.delete(name); return src; }));
  return faceCache.get(name);
}

/** 얼굴 동그라미(el)에 사진을 얹는다. 없으면 색 원 + 이름 끝 두 글자 그대로.
    설정에서 고른 사진(L.photo)이 먼저, 예전 가족(L.nas)은 NAS 에서 이름으로 찾는다 */
function faceInto(el, L) {
  const name = L.name;
  el.dataset.who = name;
  el.querySelector('.face-img')?.remove();
  const src0 = L.photo ? Promise.resolve(L.photo) : L.nas ? faceSrc(name) : Promise.resolve(null);
  src0.then(src => {
    if (!src || el.dataset.who !== name) return;        // 그사이 다른 사람으로 바뀌었다
    const im = new Image();
    im.className = 'face-img'; im.alt = ''; im.src = src;
    el.querySelector('.face-img')?.remove();
    el.append(im);
  });
}

/** 얼굴 동그라미 마크업 — 가족 링(--ring) · 대신 쓰는 색(--face) · 끝 두 글자 */
const faceHtml = (L, cls) =>
  `<span class="face ${cls}" style="--ring:${L.ring};--face:${L.face}"><span class="face-txt">${L.short}</span></span>`;

  /* ── 이름 쓰기: 진행 기둥 · 판 (3c) ───────────────────────
     기둥 = 큰 얼굴 + 음절 칸(완료 / 지금 / 남음). 판 = 글자 뒤 둥근 크림 판.
     둘 다 DOM 이다 — 판을 길 레이어(t-guide)에 칠하면 그 아래 아이 자국
     (t-ink)이 통째로 가려진다. 자리는 layout() 이 캔버스 좌표로 맞춰 준다. */
  const pillar = $('trace-pillar'), board = $('trace-board');
  const pFace = pillar.querySelector('.np-face'), pTiles = pillar.querySelector('.np-tiles');
  // 기둥을 누르는 건 그리기가 아니다 — 종이(attachPen)로 내려가지 않게
  pillar.addEventListener('pointerdown', (e) => e.stopPropagation());
  pillar.querySelector('.np-star').innerHTML = STAR;

  function buildPillar() {
    pillar.hidden = board.hidden = !course.syl;
    if (!course.syl) return;
    pFace.style.setProperty('--ring', entry.ring);
    pFace.style.setProperty('--face', entry.face);
    pFace.querySelector('.face-txt').textContent = entry.short;
    faceInto(pFace, entry);
    pTiles.innerHTML = '';
    entry.syls.forEach((s, k) => {
      const t = document.createElement('button');
      t.type = 'button'; t.className = 'np-tile'; t.textContent = s.name;
      t.addEventListener('click', () => {
        sfx.tap();
        say(s.name, course.lang);                 // click 안이라 iOS 에서도 소리가 난다
        sayOnLift = null;
        sylDone.delete(k);                        // 다 쓴 글자를 골랐으면 다시 쓰는 것이다
        openSyl(k);
      });
      pTiles.appendChild(t);
    });
    paintPillar();
  }

  function paintPillar() {
    if (!course.syl) return;
    [...pTiles.children].forEach((t, k) => {
      // 칸 글자는 늘 주아 글자 그대로다 — 다 쓴 칸은 진한 글씨로만 바뀐다.
      // (예전엔 다 쓴 칸을 4b 채움 색 획 그림으로 바꿨는데, 글자 모양이 바뀌어 싫다고 했다)
      const on = sylDone.has(k);
      t.classList.toggle('is-done', on);
      t.classList.toggle('is-cur', k === si && !sylDone.has(k));
    });
    pillar.classList.toggle('is-done', done.has(entry.id));
  }

  /** 캔버스 좌표(1000×700)의 기둥·판 자리를 CSS px 로 옮긴다 */
  function placeNameUI() {
    if (!course.syl || !W) return;
    const u = S / DPR;                              // 좌표 1 = CSS px
    board.style.left = (OX / DPR + BOARD.x * u) + 'px';
    board.style.top = (OY / DPR + BOARD.y * u) + 'px';
    board.style.width = board.style.height = (BOARD.s * u) + 'px';
    board.style.borderRadius = (BOARD.r * u) + 'px';
    board.style.borderWidth = Math.max(2, 4 * u) + 'px';
    // 기둥은 시안 px 그대로 만들어 두고 키운다 (시안 1px = 좌표 DESIGN_PX)
    pillar.style.left = (OX / DPR + PILLAR.x * u) + 'px';
    pillar.style.top = (OY / DPR + PILLAR.y * u) + 'px';
    pillar.style.transform = `translate(-50%,-50%) scale(${DESIGN_PX * u})`;
  }

  /** 다 쓴 글자가 기둥의 제 칸으로 줄어들며 들어간다 (0.35초).
      지나온 길(t-fill) 한 장을 찍어 떠 보내고, 그 뒤에서 다음 음절이 열린다. */
  function flyToTile(k) {
    const tile = pTiles.children[k];
    if (!tile || !W || !Element.prototype.animate) return;
    const snap = document.createElement('canvas');
    snap.width = W; snap.height = H; snap.className = 'np-fly';
    snap.getContext('2d').drawImage(cFill, 0, 0);
    paper.appendChild(snap);
    const pr = paper.getBoundingClientRect(), tr = tile.getBoundingClientRect();
    const u = S / DPR;
    const cx = OX / DPR + (BOARD.x + BOARD.s / 2) * u, cy = OY / DPR + (BOARD.y + BOARD.s / 2) * u;
    const tx = tr.left - pr.left + tr.width / 2, ty = tr.top - pr.top + tr.height / 2;
    const k2 = (tr.width * 0.8) / (BOARD.s * u);
    snap.style.transformOrigin = `${cx}px ${cy}px`;
    const a = snap.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${tx - cx}px, ${ty - cy}px) scale(${k2})`, opacity: 0.2 }
    ], { duration: 350, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
    a.onfinish = a.oncancel = () => snap.remove();
    // 탭이 숨으면 애니메이션 시계가 멈춰 onfinish 가 안 온다 — 그러면 다 쓴 글자가
    // 다음 음절 위에 겹친 채 남는다. 시간이 지나면 그냥 걷는다.
    setTimeout(() => snap.remove(), 700);
  }

  function buildStrip() {
    const strip = $('trace-strip');
    strip.innerHTML = '';
    built.forEach((L, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      // lbl 이 따로 있으면 짝을 보여 주는 칩이다 (영어: 위 A, 아래 a).
      // 좁은 화면에서 라벨을 숨기는 규칙에서 .pair 는 빠진다 — 소문자가
      // 이름표가 아니라 내용이라 사라지면 안 된다.
      b.className = 'lvl' + (L.lbl ? ' pair' : '') + (course.photos ? ' face-chip' : '') +
                    (L.id === entry?.id ? ' is-on' : '');
      b.dataset.lvl = L.id;
      if (L.hard) b.dataset.hard = L.hard;      // 난이도 색 띠 (선 긋기만 있다)
      // 선 긋기·미로 칩은 SVG 가 있다 (icons.js 의 LVL_PATHS).
      // 한글·숫자·영어는 글자 자체가 아이콘이라 L.ico 를 그대로 쓴다.
      // 미로 칩은 목적지(L.ico = 도착 그림)를 스테이지와 같은 Color 그림으로.
      const art = courseId === 'maze' ? emojiArtHtml(L.ico, course.chip ?? 32)
                                      : lvlIcon(courseId, L.id, course.chip ?? 32);
      // 그 밖의 이모지(이름 쓰기의 가족 하트)도 Color 그림으로 — 없으면 Flat, 그것도 없으면 글자.
      const pic = art || emojiArtHtml(L.ico, 28);
      const star = done.has(L.id) ? `<span class="star">${STAR}</span>` : '';
      /* 이름 쓰기 칩 = 얼굴 칩. 이름 글자는 빼고 둥근 얼굴(사진, 없으면 색 원 +
         끝 두 글자)만 — 가족은 얼굴 둘레 색 링으로 가른다 (3c) */
      b.innerHTML = course.photos ? faceHtml(L, 'chip-face') + star
        : `<span class="ico${pic ? ' art' : ''}">${pic || L.ico}</span>` +
          `<span class="lbl">${L.lbl ?? L.name}</span>` + star;
      b.addEventListener('click', () => {
        sfx.tap();
        /* 사진 칩은 누른 그 자리에서 이름을 읽어 준다 — 얼굴과 이름을
           잇는 게 이 활동의 핵심이라, 다 쓴 뒤가 아니라 고를 때 들려준다.
           click 핸들러의 동기 흐름이라 iOS 소리 권한도 확실하다.
           읽었으면 안내말("이름을 써 보자")은 건너뛴다 — 뒤이어 나오면
           방금 읽은 이름을 잘라 먹는다 (클립은 새로 틀 때 앞엣것을 끊는다). */
        if (course.photos && course.lang) {
          speak(L);
          introSaid.add(courseId);
        }
        openLevel(i);
      });
      if (course.photos) faceInto(b.querySelector('.face'), L);
      strip.appendChild(b);
    });
  }

  // 출발·도착 그림이 늦게 구워졌으면 그 자리를 다시 그린다
  onEmojiReady(() => { if (W && tracer) drawFx(); });
  onArtReady(() => { if (W && tracer) drawFx(); });

  // 아이패드: 펜을 떼면 pointerup 다음에 원천 touchend 가 온다.
  // 완성 읽기는 여기서 동기로 한다 — iOS 는 click/touchend 같은 원천
  // 이벤트 핸들러 안의 speak 만 확실히 소리를 낸다.
  document.addEventListener('touchend', () => {
    if (!sayOnLift) return;
    const f = sayOnLift;
    sayOnLift = null;
    f();
  }, true);

  // 아래 이름표를 누르면 읽어 준다 — 아이가 듣고 싶을 때 다시 듣는 용도이자,
  // 터치 안에서 도는 가장 확실한 TTS 경로다
  $('trace-name').addEventListener('click', () => {
    if (course.lang) speak(entry);
  });

  // 📣 전체 듣기 — 언제든 누르면 전체 이름을 읽어 준다
  $('btn-trace-say').addEventListener('click', () => {
    sfx.tap();
    say(entry.say ?? entry.name, course.lang ?? 'ko-KR');
  });

  /* 자석 버튼 — 미로에서만 나온다 (course.magnetKey).
     설정 시트가 아니라 여기 있는 이유: 켜고 끈 차이를 그 자리에서 바로
     확인할 수 있어야 부모가 아이에게 맞는 쪽을 고른다.
     누르면 지금 화면에 곧바로 반영된다 — 지금까지 그은 자국은 지우고
     (자석이 켜지면 남길 이유가 없고, 꺼지면 새로 시작하는 게 맞다)
     별을 향한 진행은 그대로 둔다. */
  const magBtn = $('btn-trace-magnet');
  function paintMagnet() {
    magBtn.classList.toggle('is-on', !strict);
    magBtn.setAttribute('aria-pressed', String(!strict));
  }
  magBtn.addEventListener('click', () => {
    if (!course.magnetKey) return;
    sfx.tap();
    setOpt(course.magnetKey, strict);          // 지금 꺼져 있으면(strict) 켠다
    strict = !optOn(course.magnetKey);
    inkKept = []; inkNow = []; inkOk = 0; xmark = null;
    paintMagnet();
    redrawAll();
    toast(strict ? '자석을 껐어요 — 다른 길로 가면 알려 줄게요'
                 : '자석을 켰어요 — 길에서 벗어나도 괜찮아요');
  });

  /* 이 화면의 설정(오른쪽 위 ⚙) — 이름 쓰기의 "이름 넣기" 와 "나올 사람".
     이름은 부모가 넣는다(한글 1~5글자 + 사진은 골라도 되고 안 골라도 된다 — 없으면
     색 원에 이름 끝 두 글자). 목록은 haichu.names 라 로그인하면 계정에 붙어 다닌다.
     사람마다 켜고 끄고(끈 사람은 칩·사진·이름·판에 아예 안 나온다), ✕ 로 지운다. */
  const optSheet = $('sheet-trace-opts');
  /** 켜 둔 사람만 — 이름 쓰기가 아닌 코스는 그대로 */
  const visible = (list) => course.photos ? list.filter(L => nameOn(L.name)) : list;

  /** 사진 고르기 창을 열고 고른 사진을 돌려준다 (취소하면 아무 일도 없다) */
  const fileIn = $('name-file');
  let onPhoto = null;
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files?.[0], cb = onPhoto;
    fileIn.value = ''; onPhoto = null;
    if (!f || !cb) return;
    // 동그라미 가이드에 맞춰 옮기고 키운 뒤 [확인] — 가이드 안만 240px 로 잘린다 (취소면 null)
    let src = null;
    try { src = await cropPhoto(f); } catch { toast('사진을 읽지 못했어요'); return; }
    if (src) cb(src);
  });
  const pickPhoto = (cb) => { onPhoto = cb; fileIn.click(); };

  /** 목록을 바꿨으면 — 칩 줄을 다시 짠다 */
  function peopleChanged(jumpTo) {
    if (courseId !== 'names') return;
    course.levels = peopleEntries();
    baked[courseId] = bake(course);
    buildNamePick();
    applyNamePick(jumpTo);
  }
  function store(list, msg) {
    if (!savePeople(list)) { sfx.again(); toast('저장할 자리가 모자라요 — 사진을 줄여 주세요'); return false; }
    if (msg) toast(msg);
    return true;
  }

  /* ── 이름 넣기 칸 ── */
  const nameIn = $('name-input'), addFace = $('name-add-face');
  let newPhoto = null;
  function paintAddFace() {
    const nm = nameIn.value.trim();
    const L = nameEntry({ name: nameOk(nm) ? nm : '' });
    addFace.style.setProperty('--ring', L.ring);
    addFace.style.setProperty('--face', L.face);
    addFace.querySelector('.face-txt').textContent = nm ? L.short : '';
    addFace.querySelector('.face-img')?.remove();
    addFace.classList.toggle('is-empty', !newPhoto && !nm);
    if (newPhoto) {
      const im = new Image(); im.className = 'face-img'; im.alt = ''; im.src = newPhoto;
      addFace.append(im);
    }
  }
  nameIn.addEventListener('input', paintAddFace);
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) addName(); });
  $('btn-name-photo').addEventListener('click', () => {
    sfx.tap();
    pickPhoto(src => { newPhoto = src; paintAddFace(); });
  });
  function addName() {
    const nm = nameIn.value.trim().replace(/\s+/g, '');
    if (!nameOk(nm)) { sfx.again(); toast('이름은 한글 1~5글자로 넣어 주세요'); nameIn.focus(); return; }
    const list = loadPeople();
    if (list.some(p => p.name === nm)) { sfx.again(); toast('이미 있는 이름이에요'); return; }
    const wasEmpty = !list.length;
    list.push(newPhoto ? { name: nm, photo: newPhoto } : { name: nm });
    if (!store(list, `${nm} — 넣었어요`)) return;
    setNameOn(nm, true);                         // 예전에 숨겼던 이름이면 다시 보이게
    sfx.pair(0, 1);
    nameIn.value = ''; newPhoto = null;
    paintAddFace();
    nameIn.blur();
    peopleChanged(wasEmpty ? 'nm-' + nm : null); // 견본만 있었으면 넣은 사람으로 바로
  }
  $('btn-name-add').addEventListener('click', addName);

  /* ── 나올 사람 (켜고 끄기 · 사진 바꾸기 · 지우기) ── */
  function buildNamePick() {
    const wrap = $('name-pick');
    wrap.innerHTML = '';
    const people = loadPeople();
    $('name-pick-empty').hidden = people.length > 0;
    people.forEach((p) => {
      const L = nameEntry(p);
      const cell = document.createElement('div');
      cell.className = 'name-cell';
      const b = document.createElement('button');
      b.type = 'button';
      const paint = () => {
        b.classList.toggle('is-on', nameOn(L.name));
        b.setAttribute('aria-pressed', String(nameOn(L.name)));
      };
      b.className = 'act-chip';
      b.innerHTML = `<span class="tile">${faceHtml(L, 'pick-face')}</span><span class="nm">${L.name}</span>`;
      faceInto(b.querySelector('.face'), L);
      paint();
      b.addEventListener('click', () => {
        const on = !nameOn(L.name);
        // 다 끄면 쓸 이름이 없다 — 한 명은 남긴다
        if (!on && visible(baked[courseId]).length <= 1) { sfx.again(); toast('한 명은 남겨 두어요'); return; }
        setNameOn(L.name, on);
        paint();
        sfx.tap();
        toast(on ? `${L.name} — 나와요` : `${L.name} — 숨겼어요`);
        applyNamePick();
      });
      const ph = document.createElement('button');
      ph.type = 'button'; ph.className = 'nc-btn nc-photo'; ph.textContent = '📷';
      ph.setAttribute('aria-label', `${L.name} 사진 바꾸기`);
      ph.addEventListener('click', () => {
        sfx.tap();
        pickPhoto(src => {
          const list = loadPeople(), q = list.find(x => x.name === L.name);
          if (!q) return;
          q.photo = src; delete q.nas;              // 고른 사진이 NAS 사진보다 먼저다
          if (store(list, `${L.name} — 사진을 바꿨어요`)) peopleChanged();
        });
      });
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'nc-btn nc-del'; del.textContent = '✕';
      del.setAttribute('aria-label', `${L.name} 지우기`);
      del.addEventListener('click', () => {
        if (!confirm(`${L.name} 이름을 지울까요?\n(모은 별은 남아 있다가 같은 이름을 다시 넣으면 이어져요)`)) return;
        const list = loadPeople().filter(x => x.name !== L.name);
        if (store(list, `${L.name} — 지웠어요`)) { sfx.undo(); peopleChanged(); }
      });
      cell.append(b, ph, del);
      wrap.appendChild(cell);
    });
  }
  /** 고른 사람으로 칩 줄을 다시 짠다. 지금 쓰던 사람이 남아 있으면 그대로 이어 쓰고,
      꺼졌으면 남은 첫 사람으로 옮긴다. jumpTo(id) 를 주면 그 사람으로 */
  function applyNamePick(jumpTo) {
    const cur = jumpTo ?? entry?.id;
    built = visible(baked[courseId]);
    if (!built.length) built = baked[courseId];   // (다 숨긴 채 지웠을 때) 그래도 한 명은
    buildStrip();
    const i = built.findIndex(L => L.id === cur);
    if (i < 0 || jumpTo) { openLevel(Math.max(0, i)); return; }
    li = i;
    entry = built[i];                              // 사진을 바꿨으면 새 entry 로
    buildPillar();
    $('btn-trace-prev').disabled = li === 0;
    $('btn-trace-next').disabled = li === built.length - 1;
  }
  function openOpts() { buildNamePick(); paintAddFace(); optSheet.hidden = false; }
  $('btn-trace-opts').addEventListener('click', () => { sfx.tap(); openOpts(); });
  $('btn-trace-opts-close').addEventListener('click', () => { optSheet.hidden = true; });
  optSheet.addEventListener('click', (e) => { if (e.target === optSheet) optSheet.hidden = true; });

  $('btn-trace-home').addEventListener('click', () => { clearTimeout(advanceTimer); clearTimeout(sylTimer); goHome(); });
  $('btn-trace-again').addEventListener('click', again);
  $('btn-trace-prev').addEventListener('click', () => { sfx.tap(); openLevel(li - 1); });
  $('btn-trace-next').addEventListener('click', () => { sfx.tap(); openLevel(li + 1); });

  // 화면 전환·회전·창 크기 변경을 한꺼번에 잡는다 (rAF 에 기대지 않는다)
  if (window.ResizeObserver) new ResizeObserver(layout).observe($('trace-stage'));
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));

  return {
    /** @param id COURSES 의 키 (trace / hangul / number / maze / dots)
        @param announced 홈 카드가 안내말을 이미 했나 (그러면 글자 읽기는 건너뛴다) */
    enter(id, announced) {
      quiet = !!announced;
      if (quiet) introSaid.add(id);             // 코스 제 안내말도 겹치지 않게
      courseId = id in COURSES ? id : 'trace';
      course = COURSES[courseId];
      /* 자석은 설정(홈)에서만 바뀌므로 들어올 때 한 번 읽으면 된다.
         자석을 가진 코스는 미로뿐이다 (course.magnetKey). */
      strict = !!course.magnetKey && !optOn(course.magnetKey);
      magBtn.hidden = !course.magnetKey;
      paintMagnet();
      // 기억해서 쓰기도 설정(홈)에서만 바뀐다. 글자를 쓰는 코스에만 먹인다.
      recall = !!course.jamo && optOn('recall');
      $('btn-trace-opts').hidden = !course.photos;   // ⚙ 는 이름 쓰기에만
      optSheet.hidden = true;
      // 열 때마다 새로 만드는 코스(미로)는 여기서 다시 굽는다
      if (course.fresh) {
        course.levels = course.fresh();
        baked[courseId] = bake(course);
        delete boxes[courseId];                 // 상자도 다시 재 둔다
      }
      built = visible(baked[courseId]);            // 이름 쓰기는 ⚙ 에서 켜 둔 사람만
      if (!built.length) built = baked[courseId];
      // 출발/도착 그림(Color)을 미리 읽는다 — 읽히는 대로 onArtReady 가 다시 그린다
      preloadEmojiArt([course.from, course.to, ...built.flatMap(L => [L.from, L.to, L.ico])].filter(Boolean));
      done = readDone(course.key);

      // 마지막에 하던 단계로 돌아간다. 그게 이미 끝난 단계면 아직 안 한 곳으로.
      const last = localStorage.getItem(course.key + ':at');
      let i = Math.max(0, built.findIndex(L => L.id === last));
      if (done.has(built[i].id)) {
        const next = built.findIndex(L => !done.has(L.id));
        if (next >= 0) i = next;
      }
      entry = level = built[i];
      buildStrip();
      openLevel(i);
      quiet = false;                            // 다음부터(칩·◀▶)는 평소대로 읽는다
      layout();
      // 이름을 아직 하나도 안 넣었으면(견본만 있다) 넣는 칸부터 보여 준다
      if (course.photos && !loadPeople().length) openOpts();
    }
  };
}
