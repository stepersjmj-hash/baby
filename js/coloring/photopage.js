/* ============================================================
   coloring/photopage.js — 그림 추가: 사진 → 외곽선 · 도안 → 투명 선화
   (어느 쪽인지는 맨 아래 imageToLineArt 가 가른다)
   ------------------------------------------------------------
   외부 라이브러리 없이 캔버스만으로. 사진은 두 가지 선을 합친다:
   캐니(Canny) — 사람·물건의 닫힌 윤곽(물감통이 덜 샌다) + DoG — 눈·코·입 같은 얼굴 선.

     ① 사진을 10:7 로 가운데 잘라 작업판(1000×700 = 결과 크기)에 넣는다
     ② 채널별 대비 자동 보정 (어둡거나 뿌연 사진도 살린다)
     ③ 미디언 + 가우시안 블러 (작은 사진을 키웠으면 블러도 키운다) · 블러 둘의 차 = DoG
     ④ 소벨 기울기 → 크기·방향 · 지역 정규화(센 윤곽 옆의 약한 선을 살린다)
     ⑤ 비최대 억제 — 기울기 방향으로 최대인 픽셀만 남긴다 (선이 얇아진다)
     ⑥ 이력(hysteresis) 문턱 — 강한 선에서 시작해 이어진 약한 선까지 (백분위라 사진마다 적응)
     ⑦ 질감 억제 · 작은 조각 제거 → ⑦b DoG 선(작은 조각 버림)을 더한다
     ⑧ 굵힌다
   ★ 예전엔 560×392 에서 블러 4번 + 캐니만 써서 사람이 실루엣으로만 나왔다(눈·코·입이
     빈 얼굴 — 가족 사진으로 사용자 신고, 2026-12-10). 사진 둘레의 네모 테도 블러가 남긴
     0 테두리 탓이었다.

   결과는 투명 배경 + 진한 선 캔버스. drawPage() 좌표계(1000×700)에
   그대로 drawImage 하면 되고, 물감통 벽(alphaMask)도 그대로 잡힌다.
   ============================================================ */

const W = 1000, H = 700;                   // 작업판 = 결과 크기 (10:7)
// 다듬는 값 — 사진 몇 장으로 맞췄다 (아래 "사진 외곽선 다듬기" 참고). 점검이 바꿔 볼 수 있게 인자로도 받는다.
export const EDGE_DEF = {
  sigma: 1.6,      // 가우시안 블러 세기 (작업판 px)
  norm: 0.5,       // 지역 정규화 — 0 이면 끔. 강한 윤곽 옆의 약한 선(얼굴 눈·입)을 살린다
  pct: 0.80,       // 강한 선 문턱 = 비최대 억제 뒤 남은 값의 이 백분위
  low: 0.45,       // 약한 선 문턱 = 강한 선 문턱 × 이것
  dense: 0.20,     // 질감 억제 — 칸(28px)에 선 픽셀이 이 비율을 넘으면 질감
  minCC: 40,       // 이보다 작은 조각은 버린다
  bigCC: 260,      // 이보다 큰 조각은 무조건 남긴다 (사이는 세기로)
  dog: true,       // 얼굴 선(DoG)을 더한다 — false 면 윤곽선만
  dogK: 1.6,       // 두 번째 블러 = sigma × 이것
  dogPct: 0.90,    // DoG 강한 선 문턱 백분위 (.88 은 체크무늬·수염 점이 많고 .92 는 눈이 흐리다)
  dogMinCC: 40,    // DoG 조각 최소 크기 (체크무늬 점·잡티를 버린다)
  grow: 1          // 굵히기 횟수 (1000px 기준 1 = 3px 선 → 합치면 4~5px)
};

function gauss(a, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 2.5)), k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) s += (k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)));
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const t = new Float32Array(W * H), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += a[row + Math.min(W - 1, Math.max(0, x + j))] * k[j + r];
      t[row + x] = acc;
    }
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += t[Math.min(H - 1, Math.max(0, y + j)) * W + x] * k[j + r];
      out[y * W + x] = acc;
    }
  return out;
}

/** 사진(Image)을 외곽선 캔버스(1000×700, 투명 배경)로 바꾼다 */
export function traceEdges(img, opt = {}) {
  const o = { ...EDGE_DEF, ...opt };
  const N = W * H;

  // ① 가운데를 10:7 로 꽉 차게 잘라 넣는다
  const src = document.createElement('canvas');
  src.width = W; src.height = H;
  const sc = src.getContext('2d', { willReadFrequently: true });
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.max(W / iw, H / ih);
  sc.imageSmoothingQuality = 'high';
  sc.drawImage(img, (iw - W / k) / 2, (ih - H / k) / 2, W / k, H / k, 0, 0, W, H);
  // 작은 사진을 키워 넣었으면(k > 1) 그만큼 블러를 키운다 — 안 그러면 JPEG 깍두기·
  // 수염 자국까지 DoG 가 점으로 잡는다
  const sigma = o.sigma * Math.max(1, Math.sqrt(k));

  // ② 채널별 대비 자동 보정 (2%~98% 백분위를 0~255 로).
  //    흑백으로 뭉치지 않는 이유: 살구색 얼굴 vs 하늘색처럼 "밝기는 같고
  //    색만 다른" 경계가 사진에 흔하다 — 채널별로 봐야 잡힌다.
  const d = sc.getImageData(0, 0, W, H).data;
  const CH = [new Float32Array(N), new Float32Array(N), new Float32Array(N)];
  for (let ch = 0; ch < 3; ch++) {
    const a = CH[ch];
    const hist = new Uint32Array(256);
    for (let i = 0; i < N; i++) { a[i] = d[i * 4 + ch]; hist[a[i] | 0]++; }
    let lo = 0, hi = 255, acc = 0;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= N * 0.02) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= N * 0.02) { hi = v; break; } }
    const stretch = hi > lo + 8 ? 255 / (hi - lo) : 1;
    for (let i = 0; i < N; i++) a[i] = Math.max(0, Math.min(255, (a[i] - lo) * stretch));
  }

  // ③ 미디언(점 잡음) + 가우시안 블러 — 채널별로. 가장자리는 늘여 쓴다
  //    (예전엔 테두리 한 줄이 0 으로 남아 사진 둘레에 네모 테가 그려졌다)
  //    DoG(가우시안 차) 도 여기서 같이 잰다 — 블러 둘의 차가 음수인 곳이 "어두운 쪽 선"
  const w9 = new Float32Array(9);
  const DOG = o.dog ? new Float32Array(N) : null;
  for (let ch = 0; ch < 3; ch++) {
    const a = CH[ch];
    const m = Float32Array.from(a);
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        w9[0] = a[i - W - 1]; w9[1] = a[i - W]; w9[2] = a[i - W + 1];
        w9[3] = a[i - 1];     w9[4] = a[i];     w9[5] = a[i + 1];
        w9[6] = a[i + W - 1]; w9[7] = a[i + W]; w9[8] = a[i + W + 1];
        for (let q = 0; q < 5; q++) {
          let mi = q;
          for (let b = q + 1; b < 9; b++) if (w9[b] < w9[mi]) mi = b;
          const t = w9[q]; w9[q] = w9[mi]; w9[mi] = t;
        }
        m[i] = w9[4];
      }
    CH[ch] = gauss(m, sigma);
    if (DOG) {
      const g2 = gauss(m, sigma * o.dogK), g1 = CH[ch];
      for (let i = 0; i < N; i++) { const v = g1[i] - g2[i]; if (v < DOG[i]) DOG[i] = v; }
    }
  }

  // ④ 소벨: 크기 + 방향(4구간). 세 채널 중 가장 센 것. 가장자리 2px 는 비운다
  const mag = new Float32Array(N);
  const dir = new Uint8Array(N);           // 0=가로 1=↗ 2=세로 3=↘
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++) {
      const i = y * W + x;
      let bm = 0, bgx = 0, bgy = 0;
      for (let ch = 0; ch < 3; ch++) {
        const a = CH[ch];
        const gx = (a[i - W + 1] + 2 * a[i + 1] + a[i + W + 1]) -
                   (a[i - W - 1] + 2 * a[i - 1] + a[i + W - 1]);
        const gy = (a[i + W - 1] + 2 * a[i + W] + a[i + W + 1]) -
                   (a[i - W - 1] + 2 * a[i - W] + a[i - W + 1]);
        const m = gx * gx + gy * gy;
        if (m > bm) { bm = m; bgx = gx; bgy = gy; }
      }
      mag[i] = Math.sqrt(bm);
      dir[i] = Math.round(Math.atan2(bgy, bgx) / (Math.PI / 4)) & 3;
    }

  // ④b 지역 정규화 — 둘레(반지름 40) 평균 기울기로 나눈다(norm 제곱근만큼).
  //    창문·소파 같은 아주 센 윤곽이 백분위 문턱을 다 차지해서 얼굴 안(눈·코·입)이
  //    문턱을 못 넘던 것을 고친다. 둘레가 조용한 곳의 선이 상대적으로 커진다.
  if (o.norm > 0) {
    const R = 40, SW = W + 1;
    const sat = new Float64Array(SW * (H + 1));
    let tot = 0;
    for (let y = 0; y < H; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        row += mag[y * W + x]; tot += mag[y * W + x];
        sat[(y + 1) * SW + x + 1] = sat[y * SW + x + 1] + row;
      }
    }
    const g = tot / N + 1;
    const norm = new Float32Array(N);
    for (let y = 0; y < H; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!mag[i]) continue;
        const x0 = Math.max(0, x - R), x1 = Math.min(W, x + R + 1);
        const mean = (sat[y1 * SW + x1] - sat[y0 * SW + x1] - sat[y1 * SW + x0] + sat[y0 * SW + x0]) /
                     ((y1 - y0) * (x1 - x0));
        norm[i] = mag[i] * Math.pow(g / (mean + g * 0.25), o.norm);
      }
    }
    mag.set(norm);
  }

  // ⑤ 비최대 억제 — 기울기 방향의 양옆보다 크지 않으면 지운다
  const OFF = [[1, 0], [1, 1], [0, 1], [1, -1]];
  const thin = new Float32Array(N);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!mag[i]) continue;
      const [dx, dy] = OFF[dir[i]];
      if (mag[i] >= mag[i + dy * W + dx] && mag[i] >= mag[i - dy * W - dx]) thin[i] = mag[i];
    }

  // ⑥ 이력 문턱 — 강한 선(상위 백분위)에서 시작해 이어진 약한 선까지
  const nz = [];
  for (let i = 0; i < N; i++) if (thin[i] > 4) nz.push(thin[i]);
  nz.sort((a, b) => a - b);
  const highT = Math.max(24, nz[Math.floor(nz.length * o.pct)] ?? 40);
  const lowT = highT * o.low;
  const edge = new Uint8Array(N);          // 0 없음 · 1 약함 · 2 확정
  const stack = [];
  for (let i = 0; i < N; i++) {
    if (thin[i] >= highT) { edge[i] = 2; stack.push(i); }
    else if (thin[i] >= lowT) edge[i] = 1;
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        if (edge[j] === 1) { edge[j] = 2; stack.push(j); }
      }
  }

  // ⑥b 질감 억제 — 엣지가 빽빽한 칸(잔디·나뭇잎·체크무늬·꽃무늬 옷)은 질감이다.
  //    그 칸에서는 아주 강한 선만 남긴다.
  {
    const CELL = 28;
    const cw = Math.ceil(W / CELL), chh = Math.ceil(H / CELL);
    const density = new Uint16Array(cw * chh);
    for (let i = 0; i < N; i++)
      if (edge[i] === 2) density[((i / W | 0) / CELL | 0) * cw + ((i % W) / CELL | 0)]++;
    const dense = CELL * CELL * o.dense;
    const strongT = highT * 1.6;
    for (let i = 0; i < N; i++) {
      if (edge[i] !== 2) continue;
      const cell = ((i / W | 0) / CELL | 0) * cw + ((i % W) / CELL | 0);
      if (density[cell] > dense && thin[i] < strongT) edge[i] = 0;
    }
  }

  // ⑦ 조각 걸러내기 — 잡티의 특징은 "작으면서 약하다".
  //    진짜 윤곽은 길게 이어지거나(크기), 대비가 세다(평균 세기).
  //    그래서 작아도 강한 조각(눈·입 같은 디테일)은 살아남는다.
  const seen = new Uint8Array(N);
  const keep = new Uint8Array(N);
  const comp = [];
  for (let i = 0; i < N; i++) {
    if (edge[i] !== 2 || seen[i]) continue;
    comp.length = 0;
    comp.push(i); seen[i] = 1;
    let power = 0;
    for (let head = 0; head < comp.length; head++) {
      const c = comp[head];
      power += thin[c];
      const x = c % W, y = (c / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (edge[j] === 2 && !seen[j]) { seen[j] = 1; comp.push(j); }
        }
    }
    const ok = comp.length >= o.minCC &&
               (comp.length >= o.bigCC || power / comp.length >= highT * 1.3);
    if (ok) for (const c of comp) keep[c] = 1;
  }

  // ⑦b 얼굴 선(DoG) — 캐니는 "경계"만 잡아서 사람이 실루엣으로만 나왔다(눈·코·입이 빈
  //    얼굴 — 사용자 신고). DoG 는 눈·콧구멍·입처럼 작고 어두운 곳을 선으로 잡는다.
  //    대신 선이 군데군데 끊겨 물감통이 새므로, 닫힌 윤곽은 캐니가 맡고 둘을 합친다.
  if (DOG) {
    const neg = [];
    for (let i = 0; i < N; i++) if (DOG[i] < -0.5) neg.push(-DOG[i]);
    neg.sort((a, b) => a - b);
    const T = Math.max(2, neg[Math.floor(neg.length * o.dogPct)] ?? 4), lowD = T * 0.5;
    const e = new Uint8Array(N), st = [];
    for (let i = 0; i < N; i++) {
      const v = -DOG[i];
      if (v >= T) { e[i] = 2; st.push(i); } else if (v >= lowD) e[i] = 1;
    }
    while (st.length) {
      const i = st.pop(), x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (e[j] === 1) { e[j] = 2; st.push(j); }
        }
    }
    const sn = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (e[i] !== 2 || sn[i]) continue;
      comp.length = 0; comp.push(i); sn[i] = 1;
      for (let head = 0; head < comp.length; head++) {
        const c = comp[head], x = c % W, y = (c / W) | 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (e[j] === 2 && !sn[j]) { sn[j] = 1; comp.push(j); }
          }
      }
      if (comp.length >= o.dogMinCC) for (const c of comp) keep[c] = 1;
    }
  }

  // ⑧ 8방향으로 굵힌다 — 선이 도톰해지고, 비최대 억제가 남긴 1~2px 틈이
  //    메워져 물감통이 덜 샌다
  let fat = keep;
  for (let pass = 0; pass < o.grow; pass++) {
    const f2 = new Uint8Array(N);
    for (let y = 1; y < H - 1; y++)
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (fat[i] || fat[i - 1] || fat[i + 1] || fat[i - W] || fat[i + W] ||
            fat[i - W - 1] || fat[i - W + 1] || fat[i + W - 1] || fat[i + W + 1]) f2[i] = 1;
      }
    fat = f2;
  }

  const art = document.createElement('canvas');
  art.width = W; art.height = H;
  const ac = art.getContext('2d');
  const out = ac.createImageData(W, H);
  for (let i = 0; i < N; i++) {
    if (!fat[i]) continue;
    out.data[i * 4] = 0x24; out.data[i * 4 + 1] = 0x1f; out.data[i * 4 + 2] = 0x1a;
    out.data[i * 4 + 3] = 255;
  }
  ac.putImageData(out, 0, 0);
  return art;
}

async function loadFile(file) {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i); i.onerror = rej;
      i.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
}

const toPng = (cv) => new Promise(res => cv.toBlob(res, 'image/png'));

/* ── 도안(흰 바탕 검은 선 그림) → 투명 선화 ──────────────────
   사진과 달리 이미 선 그림이라 외곽선을 딸 필요가 없다 — 밝기를 잉크 알파로
   바꾸기만 한다 (예전 NAS 도안 생성기 make-sketch.mjs 와 같은 변환).
   2000×1400(밑그림 좌표계의 두 배) 종이 가운데에 비율을 지켜 앉힌다 —
   남는 자리는 투명. 가로형 도안이 가장 크게 앉는다. */
const SK_W = 2000, SK_H = 1400;
function sketchArt(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.min(SK_W / iw, SK_H / ih);
  const tw = Math.max(1, Math.round(iw * k)), th = Math.max(1, Math.round(ih * k));
  const cv = document.createElement('canvas');
  cv.width = SK_W; cv.height = SK_H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, SK_W, SK_H);      // 투명 원본은 흰 바탕에 얹은 셈으로
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, (SK_W - tw) >> 1, (SK_H - th) >> 1, tw, th);
  const im = c.getImageData(0, 0, SK_W, SK_H), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    // 어두울수록 진한 잉크. 120 아래는 꽉 찬 선(물감통 벽 알파 150 을 넉넉히 넘는다),
    // 200 위는 종이. 사이는 안티에일리어싱을 살리는 경사.
    d[i] = 0x24; d[i + 1] = 0x1f; d[i + 2] = 0x1a;
    d[i + 3] = lum >= 200 ? 0 : lum <= 120 ? 255 : Math.round((200 - lum) / 80 * 255);
  }
  c.putImageData(im, 0, 0);
  return cv;
}

/* ── 선 그림인가, 사진인가 ────────────────────────────────
   추가 버튼이 하나라 앱이 가른다. 선 그림(도안)은 거의 다 흰 종이이고 나머지는
   진한 선이라 **중간 밝기·색 있는 픽셀이 드물다.** 사진은 반대로 중간 톤·색 투성이다.
   잘못 가르면: 사진을 도안으로 → 어두운 곳이 시커먼 덩어리 / 도안을 사진으로 →
   선 양쪽 가장자리를 각각 경계로 잡아 두 줄·토막 선.
   - 종이: 밝고(≥ 200) 색이 거의 없는(채도 ≤ 40) 픽셀 · 선: 어둡고(< 110) 색 없는 픽셀
   - **색 픽셀 ≤ 3% · 종이 ≥ 60% · 종이+선 ≥ 92%** 면 도안
   ★ 1200px 에서 잰다. 처음엔 240px 로 줄여 쟀는데, 2500px 도안의 가는 선이 줄이는
     순간 회색으로 번져(종이+선 87~96%) 예전 NAS 도안 8장 중 6장이 사진으로 갔다.
     1200px 이면 그 8장이 94~98% · 색 픽셀 0~0.8% 다 (실측 2026-12-10). */
const SCORE_PX = 1200;
export function lineArtScore(img) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const k = Math.min(1, SCORE_PX / Math.max(iw, ih));
  const w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  let paper = 0, ink = 0, sat = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (Math.max(r, g, b) - Math.min(r, g, b) > 40) { sat++; continue; }
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum >= 200) paper++; else if (lum < 110) ink++;
  }
  const n = w * h;
  return { paper: paper / n, ink: ink / n, sat: sat / n };
}
export const isLineArt = ({ paper, ink, sat }) => sat <= 0.03 && paper >= 0.6 && paper + ink >= 0.92;

/** 고른 그림 파일 → { blob: 투명 선화 PNG, kind: 'sketch'(도안) | 'photo'(사진) } */
export async function imageToLineArt(file) {
  const img = await loadFile(file);
  const kind = isLineArt(lineArtScore(img)) ? 'sketch' : 'photo';
  const cv = kind === 'sketch' ? sketchArt(img) : traceEdges(img);
  return { blob: await toPng(cv), kind };
}
