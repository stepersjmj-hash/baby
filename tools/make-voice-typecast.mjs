/* ============================================================
   make-voice-typecast.mjs — 음성 팩 생성기 (Typecast API · 윈도우/맥 공통)
   ------------------------------------------------------------
   앱이 읽는 문구(voice-phrases.mjs)를 Typecast TTS 로 만들어
   assets/voice/<문구>.m4a + manifest.json 으로 넣는다.
   필요한 것: 환경 변수 TYPECAST_API_KEY · PATH 의 ffmpeg.
   키는 중앙 저장소(keys)에 있다 — 아래 명령 앞에 `mjkey run --` 를 붙여 실행한다.

     node tools/make-voice-typecast.mjs --dry       # 문구·글자 수(크레딧)만 본다
     node tools/make-voice-typecast.mjs --voices    # 목소리 목록 (--gender female --age child …)
     node tools/make-voice-typecast.mjs --credits   # 남은 크레딧
     node tools/make-voice-typecast.mjs --sample --voice-ko <id> --voice-en <id>
                                                    # 몇 문구만 시험 (assets/voice 는 안 건드린다)
     node tools/make-voice-typecast.mjs             # 안 받은 문구만 받고 변환 (음절 은행 2315자 포함)
     node tools/make-voice-typecast.mjs --redo 기역,en-Red   # 그 문구만 다시 받는다 (음절은 syl/서)
     node tools/make-voice-typecast.mjs --force     # 전부 다시 받는다 (크레딧을 다 다시 쓴다)

   받은 원본(wav)은 assets/voice-src/typecast/ 에 둔다 (커밋 안 함).
   문구마다 "무슨 목소리·무슨 글자로 받았는지"를 _made.json 에 적어 두고,
   그게 바뀐 문구만 다시 받는다 — 읽기 표(READ)를 한 줄 고치면 그 한
   문구만 크레딧을 쓴다.
   ============================================================ */

import { execFileSync } from 'node:child_process';
import { mkdirSync, existsSync, writeFileSync, readFileSync, rmSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { KO, EN, slug } from './voice-phrases.mjs';

/* ── 고르는 값 ───────────────────────────────────────────── */
/* 고른 voice_id — 둘 다 "효은(Hyoeun)" 이다 (2026-12-11, 후보 아홉을 들어 보고 사용자가 골랐다).
   한 목소리가 한국어·영어를 다 읽는다. --voice-ko / --voice-en 이 이긴다 */
const VOICE = { 'ko-KR': 'tc_691d49ccc47926d741f15913', 'en-US': 'tc_691d49ccc47926d741f15913' };
const MODEL = 'ssfm-v31';
const TEMPO = { 'ko-KR': 1.0, 'en-US': 1.0 }; // 0.5~2.0 — 아이가 따라 말하기 좋게 늦추려면 0.9 쯤
const EMOTION = { emotion_type: 'preset', emotion_preset: 'normal', emotion_intensity: 1.0 };
const LUFS = -20;                              // 클립끼리 음량 맞춤 (null 이면 안 맞춘다). 예전 클립이 -20 안팎이라
                                               // 효과음과의 균형이 거기 맞춰져 있다 (-14 는 6dB 크고 꼭대기가 0dB 에 닿는다)
const POOL = 2;                                // 동시 요청 — 무료 플랜 한도가 2 다

/* ── 읽기 표: 열쇠(문구)와 다르게 읽혀야 하는 것 ─────────────
   API 에는 SSML 도 발음 사전도 없다. 들어 보고 이상한 문구는 여기에
   "<lang>|<문구>": "보낼 글자" 한 줄. 매니페스트 열쇠는 그대로다. */
const READ = {
  /* 알파벳 낱자 — 글자만 보내면 어색하게 읽힌 여섯 (2026-12-11, 세 방식을 들어 보고 사용자가 골랐다).
     마침표를 붙이거나 소리 나는 대로 적는다. 나머지 스무 글자는 글자 그대로가 괜찮았다 */
  'en-US|A': 'A.',
  'en-US|L': 'L.',
  'en-US|M': 'M.',
  'en-US|Q': 'Cue',
  'en-US|U': 'You',
  'en-US|X': 'X.',
};
const DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const sino = n => n === 100 ? '백'
  : (n >= 20 ? DIGIT[Math.floor(n / 10)] : '') + (n >= 10 ? '십' : '') + DIGIT[n % 10];
/* 숫자 쓰기는 한자어로 읽는다 (7 → "칠"). 숫자 그대로 보내면 "일곱" 이 될 수 있다 */
const sendText = (text, lang) =>
  READ[`${lang}|${text}`] ?? (lang === 'ko-KR' && /^\d+$/.test(text) ? sino(+text) : text);

/* ── 인자 ────────────────────────────────────────────────── */
const argv = process.argv.slice(2);
const has = f => argv.includes(f);
const opt = f => { const i = argv.indexOf(f); return i < 0 ? '' : (argv[i + 1] ?? ''); };
if (opt('--voice-ko')) VOICE['ko-KR'] = opt('--voice-ko');
if (opt('--voice-en')) VOICE['en-US'] = opt('--voice-en');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'voice');
const SRC = join(ROOT, 'assets', 'voice-src', 'typecast');
const API = 'https://api.typecast.ai';
const LANG3 = { 'ko-KR': 'kor', 'en-US': 'eng' };

/* ── 음절 은행 ───────────────────────────────────────────────
   설정에서 넣은 이름(최서유)은 코드에 없어 문구로 모을 수 없다. 그래서 자주 쓰는
   한글 음절 2350자(KS X 1001 완성형)를 한 자씩 미리 만들어 둔다 — 이름 쓰기는
   음절마다 읽고(서), 전체 이름은 앱이 음절 클립을 이어 읽는다(최·서·유).
   assets/voice/syl/<음절>.m4a + syl/index.json(있는 음절을 이은 문자열).
   위 문구에 이미 있는 음절(최·유·주…)은 그 클립을 쓰므로 안 만든다. */
const SYL_ALL = (() => {
  const d = new TextDecoder('euc-kr');           // 완성형 자리 B0A1~C8FE 를 풀면 2350자가 나온다
  let s = '';
  for (let a = 0xB0; a <= 0xC8; a++) for (let b = 0xA1; b <= 0xFE; b++) s += d.decode(Buffer.from([a, b]));
  return [...s].filter(c => /[가-힣]/.test(c));
})();
const SYL = SYL_ALL.filter(ch => !KO.has(ch));

const jobs = [
  ...[...KO].map(text => ({ text, lang: 'ko-KR' })),
  ...[...EN].map(text => ({ text, lang: 'en-US' }))
].map(j => ({ ...j, base: slug(j.text, j.lang), send: sendText(j.text, j.lang) }))
 .concat(SYL.map(ch => ({ text: ch, lang: 'ko-KR', base: 'syl/' + ch, send: ch, syl: true })));
const chars = list => list.reduce((n, j) => n + [...j.send].length, 0);

function key() {
  const k = (process.env.TYPECAST_API_KEY ?? '').trim();   // 공백·줄바꿈이 섞이면 403 이다
  if (!k) { console.error('환경 변수 TYPECAST_API_KEY 가 없습니다. `mjkey run -- node tools/make-voice-typecast.mjs …` 로 실행하세요. (키는 저장소에 넣지 말 것)'); process.exit(1); }
  return k;
}
async function call(path, init = {}) {
  const res = await fetch(API + path, { ...init, headers: { 'X-API-KEY': key(), ...init.headers } });
  if (!res.ok) {
    const e = new Error(`${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`);
    e.status = res.status;
    throw e;
  }
  return res;
}

/* ── 한 문구 받기 → wav 바이트 ───────────────────────────── */
async function tts(job, voice) {
  const body = {
    voice_id: voice, text: job.send, model: MODEL, language: LANG3[job.lang], prompt: EMOTION,
    output: { audio_format: 'wav', audio_tempo: TEMPO[job.lang], ...(LUFS == null ? {} : { target_lufs: LUFS }) }
  };
  for (let n = 0; ; n++) {
    try {
      const res = await call('/v1/text-to-speech', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.subarray(0, 4).toString('latin1') !== 'RIFF') throw new Error('wav 가 아닌 응답');
      return buf;
    } catch (e) {
      /* 한도(429)·서버(5xx)·끊김만 기다렸다 다시. 키·크레딧·요청 오류는 다시 해도 같다 */
      const again = e.status === 429 || e.status >= 500 || e.status === undefined;
      if (!again || n >= 4) throw e;
      await new Promise(r => setTimeout(r, 1500 * 2 ** n));
    }
  }
}

/* 여럿을 POOL 개씩. 키·크레딧 오류(401·402·403)면 남은 것을 그만둔다 */
async function runAll(list, voiceOf, save) {
  let i = 0, ok = 0, stop = null;
  const fails = [];
  const worker = async () => {
    while (i < list.length && !stop) {
      const job = list[i++];
      try {
        save(job, await tts(job, voiceOf(job)));
        ok++;
        process.stdout.write(`\r  받는 중 ${ok}/${list.length}   `);
      } catch (e) {
        if ([401, 402, 403].includes(e.status)) stop = e;
        else fails.push(`${job.base}: ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: POOL }, worker));
  if (list.length) process.stdout.write('\n');
  if (stop) console.error(`✖ 멈춤 — ${stop.message}\n  (401 키 오류 · 402 크레딧 부족 · 403 권한/옛 키)`);
  if (fails.length) console.error(`✖ 못 받은 문구 ${fails.length}개:\n  ` + fails.join('\n  '));
  return ok;
}

/* ── wav → m4a ───────────────────────────────────────────
   앞뒤 무음을 걷는다 — 탭한 순간 바로 소리가 나야 한다 (앞 0.02초 · 뒤 0.06초만 남긴다).
   bitexact + 메타데이터 없음: 같은 wav 면 같은 바이트라 git 이 안 지저분해진다
   (afconvert 는 헤더에 생성 시각을 찍어서 매번 전부 "수정됨" 이었다). */
const CUT = 'start_periods=1:start_threshold=-50dB:start_silence=';
const TRIM = `silenceremove=${CUT}0.02,areverse,silenceremove=${CUT}0.06,areverse`;
function toM4a(wav, out) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', TRIM, '-ac', '1',
    '-c:a', 'aac', '-b:a', '64k', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out]);
}

/* ══ 갈래 ═══════════════════════════════════════════════ */
if (has('--dry')) {
  const ko = jobs.filter(j => j.lang === 'ko-KR' && !j.syl), en = jobs.filter(j => j.lang === 'en-US');
  const sy = jobs.filter(j => j.syl);
  console.log(`한국어 ${ko.length}문구 ${chars(ko)}자 · 영어 ${en.length}문구 ${chars(en)}자 · 음절 은행 ${sy.length}자 · 합 ${jobs.length}문구 ${chars(jobs)}자(=크레딧)`);
  const diff = jobs.filter(j => j.send !== j.text);
  console.log(`다르게 보내는 문구 ${diff.length}개: ` + diff.map(j => `${j.text}→${j.send}`).join(' '));
  process.exit(0);
}

if (has('--credits')) {
  console.log(JSON.stringify(await (await call('/v1/users/me/subscription')).json(), null, 1));
  process.exit(0);
}

if (has('--voices')) {
  const q = new URLSearchParams({ model: MODEL });
  for (const f of ['gender', 'age', 'use_cases']) if (opt('--' + f)) q.set(f, opt('--' + f));
  const list = await (await call('/v3/voices?' + q)).json();
  for (const v of list) {
    const emo = v.models?.find(m => m.version === MODEL)?.emotions ?? [];
    console.log([v.voice_id, v.voice_name?.kor ?? '', v.voice_name?.eng ?? '', v.gender, v.age,
      (v.use_cases ?? []).join('/'), emo.join('/'), v.preview_url ?? ''].join('\t'));
  }
  console.error(`목소리 ${list.length}개 (id · 한글 이름 · 영어 이름 · 성별 · 나이 · 쓰임새 · 감정 · 미리 듣기)`);
  process.exit(0);
}

if (has('--sample')) {
  /* 목소리를 고르기 전에 몇 문구만 — 한 글자·숫자·긴 문장이 골고루 들어가게.
     assets/voice 는 안 건드리고 voice-src/typecast-sample/<voice_id>/ 에 wav 로 둔다 */
  const longest = l => jobs.filter(j => j.lang === l).sort((a, b) => b.text.length - a.text.length)[0];
  const want = { 'ko-KR': ['기역', '아', '주', '7', '20', '하나'], 'en-US': ['A', 'W', 'Red'] };
  const picks = [];
  for (const lang of ['ko-KR', 'en-US']) {
    if (!VOICE[lang]) continue;
    picks.push(...jobs.filter(j => j.lang === lang && want[lang].includes(j.text)), longest(lang));
    if (lang === 'ko-KR') picks.push(...jobs.filter(j => j.lang === lang && j.text.includes('몇')).slice(0, 1));
  }
  if (!picks.length) { console.error('--voice-ko <id> 나 --voice-en <id> 를 주세요 (--voices 로 찾는다)'); process.exit(1); }
  console.log(`시험 ${picks.length}문구 · ${chars(picks)}크레딧`);
  const dirOf = j => join(ROOT, 'assets', 'voice-src', 'typecast-sample', VOICE[j.lang]);
  await runAll(picks, j => VOICE[j.lang], (j, buf) => {
    mkdirSync(dirOf(j), { recursive: true });
    writeFileSync(join(dirOf(j), j.base + '.wav'), buf);
  });
  console.log('→ assets/voice-src/typecast-sample/<voice_id>/ 에서 들어 보세요');
  process.exit(0);
}

/* ── 본 생성 ─────────────────────────────────────────────── */
for (const lang of Object.keys(VOICE))
  if (!VOICE[lang]) { console.error(`${lang} 목소리가 없습니다 — 이 파일의 VOICE 를 채우거나 --voice-ko/--voice-en`); process.exit(1); }
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); }
catch { console.error('ffmpeg 가 PATH 에 없습니다'); process.exit(1); }

mkdirSync(join(SRC, 'syl'), { recursive: true });
mkdirSync(join(OUT, 'syl'), { recursive: true });
const MADE = join(SRC, '_made.json');
const made = existsSync(MADE) ? JSON.parse(readFileSync(MADE, 'utf8')) : {};
const sigOf = j => [VOICE[j.lang], MODEL, TEMPO[j.lang], EMOTION.emotion_preset, EMOTION.emotion_intensity, LUFS, j.send].join('|');
const wavOf = j => join(SRC, j.base + '.wav');
const redo = new Set(opt('--redo').split(',').map(s => s.trim()).filter(Boolean));
const unknown = [...redo].filter(b => !jobs.some(j => j.base === b));
if (unknown.length) { console.error('--redo 에 없는 문구(파일명으로 적는다): ' + unknown.join(', ')); process.exit(1); }

const todo = jobs.filter(j => has('--force') || redo.has(j.base) || !existsSync(wavOf(j)) || made[j.base] !== sigOf(j));
console.log(`받을 문구 ${todo.length}/${jobs.length}개 · ${chars(todo)}크레딧`);
const got = await runAll(todo, j => VOICE[j.lang], (j, buf) => {
  writeFileSync(wavOf(j), buf);
  made[j.base] = sigOf(j);
  writeFileSync(MADE, JSON.stringify(made, null, 1));     // 중간에 멈춰도 받은 건 남는다
});

/* 변환: 방금 받았거나, m4a 가 없거나 wav 보다 오래된 것 */
let conv = 0;
const manifest = {};
for (const j of jobs) {
  const wav = wavOf(j), out = join(OUT, j.base + '.m4a');
  if (existsSync(wav) && made[j.base] === sigOf(j) &&
      (!existsSync(out) || statSync(out).mtimeMs < statSync(wav).mtimeMs)) { toM4a(wav, out); conv++; }
  /* 클립이 실제로 있는 문구만 적는다 — 없는 건 앱이 기기 TTS 로 읽는다 */
  if (existsSync(out) && !j.syl) manifest[`${j.lang}|${j.text}`] = j.base + '.m4a';
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
/* 음절 은행 목록 — 클립이 있는 음절만 (매니페스트에 2천 줄을 넣지 않으려고 따로 둔다) */
const sylHave = jobs.filter(j => j.syl && existsSync(join(OUT, j.base + '.m4a'))).map(j => j.text).join('');
writeFileSync(join(OUT, 'syl', 'index.json'), JSON.stringify(sylHave));
const sylOrphans = readdirSync(join(OUT, 'syl'))
  .filter(f => f.endsWith('.m4a') && !SYL.includes(f.normalize('NFC').slice(0, -4)));
for (const f of sylOrphans) rmSync(join(OUT, 'syl', f), { force: true });

/* 문구가 바뀌어 남은 옛 클립은 지운다. ★ 비교는 NFC 로 (맥은 파일명을 NFD 로 줄 때가 있다) */
const alive = new Set(jobs.map(j => (j.base + '.m4a').normalize('NFC')));
const orphans = readdirSync(OUT).filter(f => f.endsWith('.m4a') && !alive.has(f.normalize('NFC')));
for (const f of orphans) rmSync(join(OUT, f), { force: true });

const old = jobs.filter(j => existsSync(join(OUT, j.base + '.m4a')) && made[j.base] !== sigOf(j));
console.log(`받음 ${got}개 · 변환 ${conv}개 · 매니페스트 ${Object.keys(manifest).length}/${jobs.length - SYL.length}개` +
  ` · 음절 은행 ${[...sylHave].length}/${SYL.length}자 → assets/voice/`);
if (old.length) console.log(`⚠ 아직 예전 목소리인 클립 ${old.length}개 (다시 돌리면 이어 받는다)`);
if (orphans.length) console.log(`🗑 안 쓰는 클립 ${orphans.length}개 삭제: ${orphans.join(', ')}`);
