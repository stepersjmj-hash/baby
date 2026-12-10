/* ============================================================
   coloring/sketchpage.js — 그림 추가: 도안(흰 바탕 검은 선 그림) → 투명 선화
   ------------------------------------------------------------
   부모가 미리 만든 도안을 넣는 길 하나뿐이다. 사진을 넣어도 외곽선을 따지 않고
   밝기를 그대로 잉크로 바꾼다(어두운 곳은 시커멓게 나온다 — 지우고 도안으로 다시 넣는다).
   ★ 예전엔 사진이면 외곽선을 따서 밑그림을 만들었는데(캐니 + DoG), 만들어 보니 아이가
     칠하기 좋은 그림이 안 나와서 뺐다 (사용자 요청, 2026-12-10). git 히스토리 e8afd6e 의
     `js/coloring/photopage.js` 에 `traceEdges`·`lineArtScore`(도안/사진 가르기)가 있다.
   ============================================================ */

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
   1600×1120(긴 변 1600 — 10c 가이드) 종이 가운데에 비율을 지켜 앉힌다 —
   남는 자리는 투명. 가로형 도안이 가장 크게 앉는다. */
const SK_W = 1600, SK_H = 1120;              // 긴 변 1600 (10c 가이드)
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

/** 고른 그림 파일 → 투명 선화 PNG */
export async function imageToSketch(file) {
  return toPng(sketchArt(await loadFile(file)));
}
