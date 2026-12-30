/* ============================================================
   voice-phrases.mjs — 앱이 읽는 문구 모으기 (음성 생성기 공용)
   ------------------------------------------------------------
   make-voice.mjs(맥 · 유나 합성)와 make-voice-typecast.mjs(Typecast API)
   가 같이 쓴다. 두 생성기가 문구를 따로 모으면 한쪽만 고쳐져서
   매니페스트 열쇠가 어긋난다 — 열쇠는 say() 에 들어가는 텍스트와
   글자까지 같아야 한다.
   ============================================================ */

const { HANGUL } = await import('../js/trace/hangul.js');
const { NUMBERS } = await import('../js/trace/numbers.js');
const { ENGLISH } = await import('../js/trace/english.js');
const { NAMES } = await import('../js/trace/names.js');
const { LEVELS, COUNT_SAY, answerSays } = await import('../js/count/levels.js');
const { LEVELS: SORT_LEVELS } = await import('../js/sort/levels.js');
const { WORDS: PHON_WORDS, ASK: PHON_ASK } = await import('../js/phon/levels.js');
const { ASK: SENSE_ASK } = await import('../js/sense/levels.js');
const { VOCAB } = await import('../js/words/vocab.js');
const { ABC_ASK, WORD_ASK } = await import('../js/words/levels.js');
const { INTRO } = await import('../js/core/intros.js');
const { EN_NAME, EN_COLOR, KO_LETTER, enNumber } = await import('../js/core/english.js');

/* ── 문구 모으기: say() 에 들어가는 텍스트와 정확히 같아야 한다 ── */
export const KO = new Set(), EN = new Set();
for (const L of HANGUL) KO.add(L.say);                       // 기역 … 이
for (const L of NUMBERS) KO.add(L.name);                     // 1 … 100 ("칠"로 읽는다)
for (const L of ENGLISH) EN.add(L.name);                     // A … Z
for (const L of NAMES) {                                     // 이름 + 음절 (예전 가족 —
  KO.add(L.say);                                             //  설정에서 넣은 이름은 음절 은행으로 읽는다)
  for (const s of L.syllables) KO.add(s.ch);
}
for (const t of Object.values(INTRO)) KO.add(t);
for (const t of Object.values(EN_NAME)) EN.add(t);            // 생각 놀이 칩 이름 (영어)
for (const t of Object.values(EN_COLOR)) EN.add(t);           // 고른 색 이름 (영어)
for (const L of LEVELS) {                                    // 세어보기
  KO.add(L.ask);
  // 정답 읽기 — 새 씨앗으로 다시 내면 개수가 바뀌므로 그 단계 범위 전부 ("사과 한 개!" ~ "사과 다섯 개!")
  for (const t of answerSays(L)) KO.add(t);
}
for (const w of COUNT_SAY) KO.add(w);
for (const L of SORT_LEVELS) KO.add(L.ask);                   // 모양 분류 안내말 (기준마다 하나)
// 소리 놀이 — 그림 낱말(음절 하나씩은 음절 은행이 읽는다)과 안내말 · 수 감각 안내말
for (const w of PHON_WORDS) KO.add(w.word);
for (const t of Object.values(PHON_ASK)) KO.add(t);
for (const t of Object.values(SENSE_ASK)) KO.add(t);
// 낱말 한 벌 (ABC 카드 · 낱말 카드) — 그림마다 한글 이름과 영어 이름. 한글은 대부분 위 소리 놀이 낱말과 같다
for (const w of VOCAB) { KO.add(w.ko); EN.add(w.en); }
for (const t of Object.values(ABC_ASK)) KO.add(t);          // ABC 카드 안내말
for (const t of Object.values(WORD_ASK)) KO.add(t);         // 낱말 카드 안내말
// 설정의 "읽어 주는 말" — 영어 숫자(1~100, 숫자 쓰기·점 잇기·블록 쌓기)와 알파벳 한글 이름(에이 …)
for (let n = 1; n <= 100; n++) EN.add(enNumber(n));
for (const t of Object.values(KO_LETTER)) KO.add(t);

/* ── 파일명: 읽을 수 있게 문구 그대로 (특수문자만 -) ── */
export const slugOf = s => s.replace(/[^0-9A-Za-z가-힣]+/g, '-').replace(/^-|-$/g, '');
export const slug = (text, lang) => (lang === 'en-US' ? 'en-' : '') + slugOf(text);
