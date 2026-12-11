/* ============================================================
   english.js — 생각 놀이 단계 이름의 영어 읽기
   ------------------------------------------------------------
   생각 놀이(미로·점 잇기·퍼즐·세어보기·세어서 잇기·블록 쌓기·다른 그림·
   숨은그림·같은 색·모양 분류)는 단계를 열 때 위쪽 칩 이름을 영어로 읽어 준다
   ("바닷속" → "Under the sea"). 놀면서 영어 낱말을 귀에 익히는 장치다.

   키는 단계의 name 그대로다. 같은 이름이 여러 활동에 나와도
   (사과·자동차·물고기…) 한 줄이면 된다.
   DOM 을 안 쓰는 순수 데이터라 tools/make-voice.mjs 가 그대로 읽어
   클립을 만든다. 표에 없는 이름은 읽지 않는다 (조용히 넘어간다).

   단계를 추가하면 여기 한 줄 — 빠뜨리면 그 단계만 조용하다.
   ============================================================ */

export const EN_NAME = {
  // 미로 찾기 — 주인공이 찾아가는 것
  '치즈': 'Cheese', '뼈다귀': 'Bone', '당근': 'Carrot', '꽃길': 'Flower road',
  '사탕': 'Candy', '도토리': 'Acorn', '물고기': 'Fish', '털실': 'Yarn',
  '집 찾기': 'Find the house', '연못': 'Pond', '공룡 알': 'Dinosaur egg',
  '달나라': 'The moon', '보물': 'Treasure', '선물': 'Present', '꿀단지': 'Honey pot',
  '왕관': 'Crown', '성': 'Castle',

  // 점 잇기
  '집': 'House', '자동차': 'Car', '별': 'Star', '나비': 'Butterfly',
  '하트': 'Heart', '로켓': 'Rocket', '문어': 'Octopus', '오리': 'Duck',

  // 조각 퍼즐
  '사과': 'Apple', '병아리': 'Chick', '공룡': 'Dinosaur', '동물원': 'Zoo',
  '도시': 'City', '바닷가': 'Beach', '내 사진': 'My photo',

  // 세어보기 — "…만" 은 방해꾼 사이에서 그것만 센다
  '꽃': 'Flower', '공': 'Ball', '딸기': 'Strawberry', '풍선': 'Balloon',
  '사과만': 'Only apples', '오리만': 'Only ducks', '별만': 'Only stars',
  '물고기만': 'Only fish', '쿠키만': 'Only cookies',

  // 모양 분류
  '색깔': 'Colors', '모양': 'Shapes', '모양 셋': 'Three shapes',
  '색깔 셋': 'Three colors', '크기': 'Sizes', '무엇일까': 'What is it',

  // 다른 그림 찾기
  '우리 집': 'My house', '바닷속': 'Under the sea', '밤하늘': 'Night sky',
  '농장': 'Farm', '놀이터': 'Playground', '생일': 'Birthday', '기차': 'Train',
  '겨울': 'Winter',

  // 숨은그림찾기
  '숲속': 'Forest', '밤 캠핑': 'Night camping', '꽃밭': 'Flower garden',
  '눈 마을': 'Snowy village', '부엌': 'Kitchen', '사막': 'Desert', '가을 숲': 'Autumn forest',
  '내 방': 'My room', '정글': 'Jungle', '남극': 'Antarctica', '장난감 방': 'Toy room', '시장': 'Market',
  '소풍': 'Picnic', '선물 가게': 'Gift shop', '빨랫줄': 'Clothesline', '책상': 'Desk',
  // (농장·바닷가·우주·성은 다른 놀이 쪽에 있다)

  // 같은 색 칠하기
  '아이스콘': 'Ice cream', '무지개': 'Rainbow', '화분': 'Flower pot',
  '거북이': 'Turtle', '우주': 'Space', '무당벌레': 'Ladybug', '소방차': 'Fire truck',
  '캠핑': 'Camping', '잠수함': 'Submarine', '기린': 'Giraffe', '부엉이': 'Owl',
  // (고양이·성·공룡은 다른 놀이 쪽에 있다)

  // 세어서 잇기 — 테마 (꽃밭·농장·동물원은 위에 있다)
  // 수 감각
  '많다 적다': 'More or less', '한눈에': 'At a glance', '크기 순서': 'Small to big',
  '곤충': 'Bugs', '과일': 'Fruits', '바다': 'The sea', '동물': 'Animals',
  '탈것': 'Vehicles', '간식': 'Snacks', '하늘': 'The sky',

  // 블록 쌓기 — 탑 옆 동물
  '원숭이': 'Monkey', '양': 'Sheep', '강아지': 'Puppy', '고양이': 'Cat', '토끼': 'Rabbit',
  '곰': 'Bear', '펭귄': 'Penguin', '개구리': 'Frog', '호랑이': 'Tiger', '코끼리': 'Elephant',
  // 모으기 가르기 (개구리·간식·연못·꽃밭·생일은 위에 있다)
  '다람쥐': 'Chipmunk', '샌드위치': 'Sandwich', '영화관': 'Movie theater', '팝콘': 'Popcorn',
  // 규칙 찾기 (동물·과일·하늘·하트·바닷속·탈것은 위에 있다)
  '마을': 'Village', '가족': 'Family', '벌레': 'Bugs'
};

/** 단계 이름 → 영어 (없으면 null) */
export const enName = (name) => EN_NAME[name] ?? null;

/* ── 색 이름 — 색을 고르면 영어로 읽어 준다 ─────────────────
   색칠하기 크레파스 12색 · 같은 색 칠하기 18색 · 아바타 색(머리·옷).
   키는 그 화면이 쓰는 색 값(#소문자 6자리) 그대로다 — 화면마다 색 표가 따로라
   이름표를 거기 두지 않고 여기 한 곳에 모았다 (make-voice.mjs 가 클립을 만든다).
   낱말은 아이가 배울 기본 색 이름으로 — 같은 계열이면 같은 이름이어도 된다.
   아바타 피부색은 읽지 않는다 (사람 피부를 색 이름으로 부르지 않는다).
   표에 없는 색은 조용히 넘어간다. */
export const EN_COLOR = {
  // 색칠하기 — 크레파스 상자 12색 (coloring/index.js 의 COLORS)
  '#ff5a5a': 'Red', '#ff8a3d': 'Orange', '#ffc94d': 'Yellow orange', '#ffe14d': 'Yellow',
  '#7fd18a': 'Light green', '#4fbf7a': 'Green', '#7ab8f2': 'Sky blue', '#4a90ff': 'Blue',
  '#9b7bff': 'Purple', '#ff8fc4': 'Pink', '#b07a4a': 'Brown', '#3a2f22': 'Black',

  // 같은 색 칠하기 (match/pics.js 의 C)
  '#ef4b4b': 'Red', '#ff9a3c': 'Orange', '#ffd23f': 'Yellow', '#5cbf5a': 'Green',
  '#4a8fe8': 'Blue', '#9fd8f5': 'Sky blue', '#a46fe0': 'Purple', '#ff92c2': 'Pink',
  '#9a6a43': 'Brown', '#a7adb8': 'Gray', '#8fe3c4': 'Mint', '#e8b46a': 'Peach',
  '#b8dc4a': 'Light green', '#2f8f4e': 'Dark green', '#2cb5a8': 'Teal', '#34519e': 'Navy',
  '#cfb8f0': 'Light purple', '#4a4a54': 'Black',

  // 아바타 — 머리 · 옷 (avatar/parts.js 의 HAIRC · SHIRTC)
  '#2e2420': 'Black', '#5b3a29': 'Dark brown', '#9a6136': 'Brown', '#e7b65a': 'Gold',
  '#e2733d': 'Orange', '#f59cc4': 'Pink', '#76a5ea': 'Blue', '#bdb7ad': 'Gray',
  '#ff7a7a': 'Red', '#ffb347': 'Orange', '#ffe066': 'Yellow', '#7fd48b': 'Green',
  '#6cb6ff': 'Blue', '#b39dff': 'Purple', '#f5f0e6': 'White', '#4f5d75': 'Navy'
};

/** 색 값 → 영어 이름 (없으면 null) */
export const enColor = (hex) => EN_COLOR[String(hex).toLowerCase()] ?? null;

/* ── 숫자·알파벳 읽는 말 ─────────────────────────────────
   설정의 "읽어 주는 말" 로 숫자는 한글("칠")/영어("Seven"), 알파벳은
   영어("A")/한글("에이") 중에 고른다 (core/opts.js 의 sayLang).
   숫자 쓰기·점 잇기·블록 쌓기의 숫자와 영어 쓰기의 알파벳이 이걸 탄다.
   음성 생성기가 이 표의 값도 클립으로 만든다 — 바꾸면 생성기를 다시 돌릴 것. */
const EN_ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const EN_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
/** 1~100 → "Seven" · "Thirty-seven" · "One hundred" (밖이면 숫자 그대로) */
export const enNumber = (n) =>
  n === 100 ? 'One hundred'
  : n >= 1 && n < 20 ? EN_ONES[n]
  : n > 0 && n < 100 ? EN_TENS[Math.floor(n / 10)] + (n % 10 ? '-' + EN_ONES[n % 10].toLowerCase() : '')
  : String(n);

const KO_DIGIT = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
/** 1~100 → "칠" · "삼십칠" · "백" (한자어 — 숫자 쓰기와 같다) */
export const koNumber = (n) =>
  n === 100 ? '백'
  : n > 0 && n < 100 ? (n >= 20 ? KO_DIGIT[Math.floor(n / 10)] : '') + (n >= 10 ? '십' : '') + KO_DIGIT[n % 10]
  : String(n);

/** 알파벳 이름을 한글로 (A → "에이") */
export const KO_LETTER = {
  A: '에이', B: '비', C: '씨', D: '디', E: '이', F: '에프', G: '지', H: '에이치', I: '아이',
  J: '제이', K: '케이', L: '엘', M: '엠', N: '엔', O: '오', P: '피', Q: '큐', R: '알',
  S: '에스', T: '티', U: '유', V: '브이', W: '더블유', X: '엑스', Y: '와이', Z: '제트'
};
