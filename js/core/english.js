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
  '눈 마을': 'Snowy village',

  // 같은 색 칠하기
  '아이스콘': 'Ice cream', '무지개': 'Rainbow', '화분': 'Flower pot',
  '거북이': 'Turtle', '우주': 'Space', '무당벌레': 'Ladybug', '소방차': 'Fire truck',
  '캠핑': 'Camping', '잠수함': 'Submarine', '기린': 'Giraffe', '부엉이': 'Owl',
  // (고양이·성·공룡은 다른 놀이 쪽에 있다)

  // 세어서 잇기 — 테마 (꽃밭·농장·동물원은 위에 있다)
  '곤충': 'Bugs', '과일': 'Fruits', '바다': 'The sea', '동물': 'Animals',
  '탈것': 'Vehicles', '간식': 'Snacks', '하늘': 'The sky',

  // 블록 쌓기 — 탑 옆 동물
  '원숭이': 'Monkey', '양': 'Sheep', '강아지': 'Puppy', '고양이': 'Cat', '토끼': 'Rabbit',
  '곰': 'Bear', '펭귄': 'Penguin', '개구리': 'Frog', '호랑이': 'Tiger', '코끼리': 'Elephant'
};

/** 단계 이름 → 영어 (없으면 null) */
export const enName = (name) => EN_NAME[name] ?? null;
