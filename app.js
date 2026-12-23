/* ==========================================================================
   한줄소설 · app.js (v1.0)
   - 빌드 도구 없는 순수 HTML/CSS/JS (GitHub Pages)
   - 데모 엔진(무료·키 불필요) / Gemini API 직접 연결 / Cloudflare Workers 프록시
   - 음성 읽기: Web Speech API (speechSynthesis, ko-KR)
   - 저장: localStorage (서버 없음)
   ========================================================================== */
(function () {
  'use strict';

  /* == DEMO-ENGINE:START == */

  // ------------------------------------------------------------------
  // 0. 메타 데이터 (UI · 데모 엔진 · AI 프롬프트 공용)
  // ------------------------------------------------------------------
  const HJ_TAGS = [
    { id: 'fantasy', label: '판타지', emoji: '🐉' },
    { id: 'munchkin', label: '먼치킨', emoji: '👑' },
    { id: 'academy', label: '학원', emoji: '🏫' },
    { id: 'sword', label: '소드마스터', emoji: '⚔️' },
    { id: 'regression', label: '회귀·빙의', emoji: '⏳' },
    { id: 'hunter', label: '헌터', emoji: '🗡️' },
    { id: 'murim', label: '무협', emoji: '🥋' },
    { id: 'romance', label: '로판', emoji: '🌹' },
    { id: 'sf', label: 'SF', emoji: '🚀' },
    { id: 'mystery', label: '미스터리', emoji: '🔍' }
  ];

  const HJ_STYLES = [
    { id: 'cider', label: '사이다·빠른전개', hint: '막힘없이 시원한 사이다 전개', ai: '막힘없이 시원한 사이다 전개. 짧고 힘 있는 문장, 시원한 반전과 통쾌한 승리, 주변의 놀람 묘사가 많다.' },
    { id: 'immersion', label: '몰입·정통', hint: '감각과 내면이 살아 있는 정통 문체', ai: '감각과 내면 묘사가 풍부한 정통 웹소설 문체. 긴장감과 여운, 인물의 감정선을 세밀하게 그린다.' },
    { id: 'comic', label: '유쾌·코믹', hint: '재치 있는 속마음과 웃음 포인트', ai: '가볍고 유쾌한 코믹 문체. 재치 있는 속마음과 대사, 과장된 리액션, 읽는 내내 미소가 나는 전개.' }
  ];

  const HJ_LENGTHS = [
    { id: 'short', label: '짧게', hint: '8문단 안팎 · 약 3분', paras: '7~9개', chars: '1,800~2,400자', maxTokens: 6144 },
    { id: 'normal', label: '보통', hint: '12문단 안팎 · 약 5분', paras: '11~14개', chars: '2,800~3,800자', maxTokens: 8192 },
    { id: 'long', label: '길게', hint: '16문단 안팎 · 약 7분', paras: '15~19개', chars: '4,000~5,200자', maxTokens: 12288 }
  ];

  const HJ_SPEEDS = [0.8, 1.0, 1.2, 1.5, 1.8];

  const HJ_EXAMPLES = [
    { emoji: '⚔️', title: '아카데미 꼴찌 소드마스터', text: '소드마스터가 소설 속 아카데미 꼴찌로 빙의', tags: ['sword', 'academy'], style: 'cider', length: 'normal' },
    { emoji: '⏳', title: '회귀한 F급 헌터', text: '회귀한 F급 헌터가 S급 게이트를 혼자 클리어한다', tags: ['regression', 'hunter'], style: 'cider', length: 'normal' },
    { emoji: '🌹', title: '계약 신부 로판', text: '망한 공작가의 계약 신부가 냉혈 황태자를 길들인다', tags: ['romance', 'munchkin'], style: 'comic', length: 'normal' }
  ];

  const HJ_RANDOM_THEMES = [
    { text: '회귀한 F급 헌터가 S급 게이트를 혼자 클리어한다', tags: ['regression', 'hunter'], style: 'cider' },
    { text: '내공 0인 무림 최약체가 절대 비급을 줍는다', tags: ['murim', 'munchkin'], style: 'cider' },
    { text: '망한 공작가의 계약 신부가 냉혈 황태자를 길들인다', tags: ['romance', 'munchkin'], style: 'comic' },
    { text: '폐쇄된 우주 정거장에서 AI가 나에게 고백한다', tags: ['sf', 'romance'], style: 'immersion' },
    { text: '안개 낀 항구 마을에서 7일째 같은 사건이 반복된다', tags: ['mystery', 'regression'], style: 'immersion' },
    { text: '마왕의 아들이 용사 학교에 숨어 들어간다', tags: ['fantasy', 'academy'], style: 'comic' },
    { text: '검을 버린 소드마스터가 마법 아카데미 교수가 된다', tags: ['sword', 'academy'], style: 'immersion' },
    { text: '황태자비 후보가 매일 밤 황궁의 비밀 문을 연다', tags: ['romance', 'mystery'], style: 'cider' },
    { text: '재능 0등급 불량생이 사실은 태초의 천재였다', tags: ['munchkin', 'academy'], style: 'cider' },
    { text: '폐쇄된 던전에서 1000년 만에 깨어난 옛 소드마스터', tags: ['sword', 'hunter'], style: 'cider' }
  ];

  const HJ_NAMES_M = ['서하준', '강도윤', '한시우', '윤지호', '백이안', '임도하', '진서율', '오태오', '류건우', '남궁현'];
  const HJ_NAMES_F = ['윤채원', '서아린', '한서연', '강이슬', '백설아', '임하윤', '진유하', '오세라', '류가은', '정다온'];

  // ------------------------------------------------------------------
  // 1. 세계관 키트 10종
  // ------------------------------------------------------------------
  const HJ_WORLDS = {
    fantasy: {
      id: 'fantasy', label: '판타지', emoji: '🐉',
      school: '왕도 아르덴', region: '아르덴 왕국',
      lowRole: '변방에서 올라온 견습 기사',
      rival: '왕립 기사단장 카시우스', rivalName: '카시우스',
      friend: '떠돌이 마법사 루카', friendName: '루카',
      mentor: '은퇴한 용기사 발렌',
      boss: '심연의 마왕 아스모데우스', bossName: '아스모데우스', bossGroup: '칠흑의 군단',
      place1: '왕도 아레나', place2: '용의 계곡', place3: '봉인된 지하 신전', placeBig: '마왕성 옥좌',
      item: '금이 간 고대 룬석', powerA: '룬의 불꽃',
      skill1: '홍염 일점', skill2: '용언 — 세상의 모든 불을 부르는 주문', skill3: '천룡염 — 하늘을 태우는 한 마리 용의 형상',
      meas: '마나 측정 구슬',
      exam1: '왕립 기사 선발전', exam2: '왕도 수호 임무', exam2Goal: '용의 계곡에서 룬석을 가져와야 한다',
      arena: '왕도 아레나', threat1: '아레나에 난입한 드레이크', threatMid: '봉인이 풀린 지하 신전의 수호자',
      extraPlaces: ['북부의 얼음 성채', '폭풍이 잦아든 하늘섬', '고대 용의 무덤'],
      extraEnemies: ['칠흑의 군단 간부 · 화룡장군 이그니스', '배신한 대신관 발록', '고대 용의 망령 발그라드'],
      extraTests: ['왕도 수호 원정', '용의 시험', '하늘섬 정벌'],
      extraSkills: ['불꽃의 날개', '룬 폭풍', '용의 심장'],
      titles: ['왕도 최약 기사, 용의 불꽃을 삼키다', '금이 간 룬석의 주인', '마왕을 베는 견습 기사'],
      chTitles: ['잿빛 아침의 각성', '용의 계곡으로', '봉인된 지하 신전', '마왕의 옥좌 앞에서'],
      contTitles: ['북부의 얼음 성채', '배신한 대신관', '하늘을 나는 성채', '용의 망령'],
      worldLine: '기사도와 마법이 공존하는 아르덴 왕국. 금이 간 룬석 하나가 왕국의 운명을 뒤집는다.',
      heroLine: '{hero} — 변방에서 올라온 견습 기사. 아무도 기대하지 않았지만, 룬의 불꽃은 그를 주인으로 택했다.'
    },
    munchkin: {
      id: 'munchkin', label: '먼치킨', emoji: '👑',
      school: '왕립 재능원', region: '왕도 루아르',
      lowRole: '재능 0등급 불량생',
      rival: '재능 순위 1위 카일', rivalName: '카일',
      friend: '먹성 좋은 마법검사 토리', friendName: '토리',
      mentor: '원장 아리에나',
      boss: '최종 관측자 아카샤', bossName: '아카샤', bossGroup: '절대자의 심판단',
      place1: '재능 측정장', place2: '왕립 시험의 탑', place3: '봉인된 실력 측정실', placeBig: '하늘 위 심판의 회랑',
      item: '고장 났다던 재능 측정 구슬', powerA: '무한 재능',
      skill1: '만능 모방', skill2: '전능 일격 — 세상의 모든 재능을 한 번에 발휘한다', skill3: '태초의 재능 — 세상에 존재하는 모든 가능성을 하나로 겹친다',
      meas: '재능 측정 구슬',
      exam1: '왕립 재능 감정식', exam2: '탑 완주 시험', exam2Goal: '시험의 탑 최상층 문을 열어야 한다',
      arena: '재능 측정장', threat1: '측정장을 덮친 식인 마물', threatMid: '재능원을 지배하려는 그림자',
      extraPlaces: ['무너진 옛 측정탑', '하늘 위 심판의 회랑', '시간이 멈춘 도서관'],
      extraEnemies: ['심판단 간부 · 칼집 없는 검사', '재능 도둑 뮤', '관측자의 그림자'],
      extraTests: ['재능 도둑 추적', '금지된 측정', '심판의 회랑'],
      extraSkills: ['재능 융합', '무한 초월', '패배 없는 하루'],
      titles: ['재능 0등급, 만능이 되다', '나는 재능이 없다는 말을 믿었다', '재능 측정 불가 — 최강 불량생'],
      chTitles: ['0등급의 아침', '재능원 최고의 변수', '재능을 거둬 가는 자', '심판의 회랑에서'],
      contTitles: ['재능 도둑', '시간이 멈춘 도서관', '관측자의 그림자', '무한 초월'],
      worldLine: '재능 등급이 사람의 값을 정하는 루아르 왕국. 0등급 불량생의 재능 구슬은 고장 난 게 아니었다.',
      heroLine: '{hero} — 재능 0등급 판정을 받은 불량생. 사실 그의 재능은 측정 한계를 넘어서 있었다.'
    },
    academy: {
      id: 'academy', label: '학원', emoji: '🏫',
      school: '루멘 아카데미', region: '아르카나 왕도',
      lowRole: '최하위 D반 낙제생',
      rival: '수석 귀공자 카시안', rivalName: '카시안',
      friend: '수다쟁이 룸메이트 토비', friendName: '토비',
      mentor: '담당 교관 그레이엄',
      boss: '타락한 교장 아우렐리우스', bossName: '아우렐리우스', bossGroup: '검은 장막회',
      place1: '아카데미 결투장', place2: '중앙 시험장', place3: '금지된 지하 서고', placeBig: '폐쇄된 지하 결투장',
      item: '빛이 나가지 않는 낡은 마나석', powerA: '별빛 마나',
      skill1: '성광 폭렬', skill2: '만화경 — 천 개의 별을 한 번에 떨어뜨리는 마법', skill3: '천상의 성광 — 하늘에 별자리를 통째로 그리고 떨어뜨린다',
      meas: '마나 측정 구슬',
      exam1: '중간 각성 시험', exam2: '각성의 탑 시험', exam2Goal: '각성의 탑 최상층까지 도달해야 한다',
      arena: '아카데미 결투장', threat1: '외곽 숲의 폭주 마물', threatMid: '실종된 우등생들의 행방',
      extraPlaces: ['아카데미 지하 배수로', '떠 있는 마탑', '폐쇄된 옛 왕궁 별관'],
      extraEnemies: ['장막회 간부 · 회색 교사', '별을 훔치는 괴물', '타락한 수석 졸업생'],
      extraTests: ['교외 수련회', '마탑 교환 시험', '옛 왕궁 실습'],
      extraSkills: ['유성우', '별의 갑옷', '성광의 검'],
      titles: ['아카데미 꼴찌, 별을 삼키다', 'D반 낙제생의 비밀 각성', '루멘 아카데미 최강 꼴찌'],
      chTitles: ['낙제생, 별을 들다', '시험의 탑', '금지된 지하 서고', '꼴찌의 반격'],
      contTitles: ['떠 있는 마탑', '회색 교사', '폐쇄된 옛 왕궁', '별을 훔치는 자'],
      worldLine: '마나와 검술이 실력의 전부인 루멘 아카데미. 최하위 D반 낙제생의 손에서 별빛이 깨어난다.',
      heroLine: '{hero} — 루멘 아카데미 최하위 D반 낙제생. 아무도 기대하지 않았지만, 낡은 마나석이 그를 택했다.'
    },
    sword: {
      id: 'sword', label: '소드마스터', emoji: '⚔️',
      school: '제국 검술원', region: '제국 아젤리아',
      lowRole: '검을 잡은 지 석 달 된 말단',
      rival: '천재 검사 레온', rivalName: '레온',
      friend: '대장장이 소녀 미아', friendName: '미아',
      mentor: '전설의 소드마스터 바르트',
      boss: '타락한 검신 카이젤', bossName: '카이젤', bossGroup: '검은 칼날단',
      place1: '제국 검술원 연무장', place2: '검의 계곡', place3: '봉인된 검묘', placeBig: '하늘을 가른 검산 정상',
      item: '녹슨 단검 한 자루', powerA: '새벽빛 오러',
      skill1: '일섬', skill2: '무명검 — 이름 없는 검으로 이름을 남기는 일도', skill3: '천검 일도 — 하늘을 반으로 가르는 한 줄기 검광',
      meas: '오러 측정 구슬',
      exam1: '검술원 승급 시험', exam2: '검의 계단 시험', exam2Goal: '검의 계단 열 층을 통과해야 한다',
      arena: '제국 검술원 대연무장', threat1: '검을 먹는 괴수', threatMid: '검술원을 뒤흔든 실종 사건',
      extraPlaces: ['북부의 검산', '폐광 속 검 공방', '천 개의 검이 꽂힌 언덕'],
      extraEnemies: ['칼날단 간부 · 쌍검의 복수귀', '검을 먹은 옛 소드마스터', '검신의 그림자'],
      extraTests: ['검산 등정', '검 공방의 시험', '천검 언덕 결투'],
      extraSkills: ['새벽검', '오러 폭풍', '무명의 경지'],
      titles: ['검술원 말단, 소드마스터를 삼키다', '녹슨 단검의 주인', '일섬으로 이름을 남기는 자'],
      chTitles: ['녹슨 단검', '검의 계단', '봉인된 검묘', '검산 정상에서'],
      contTitles: ['북부의 검산', '천 개의 검이 꽂힌 언덕', '검을 먹은 옛 스승', '무명의 경지'],
      worldLine: '검 한 자루가 가문의 운명을 바꾸는 제국 검술원. 녹슨 단검 하나에서 전설이 시작된다.',
      heroLine: '{hero} — 검을 잡은 지 석 달 된 검술원 말단. 녹슨 단검 너머로 소드마스터의 경지가 보인다.'
    },
    regression: {
      id: 'regression', label: '회귀·빙의', emoji: '⏳',
      school: '중앙 기사단', region: '제국 수도 로엔',
      lowRole: '3류 말단 기사',
      rival: '배신자 부단장 카시안', rivalName: '카시안',
      friend: '기억을 믿어 주는 동료 리아', friendName: '리아',
      mentor: '전직 기사단장 호렌',
      boss: '검은 황제 아비론', bossName: '아비론', bossGroup: '황혼의 손',
      place1: '기사단 훈련장', place2: '붕괴 직전의 외성', place3: '멸망한 황궁의 지하', placeBig: '황혼이 드리운 제국 황궁',
      item: '멸망의 날 손에 쥐어져 있던 낡은 인장', powerA: '미래의 기억',
      skill1: '선수 필승', skill2: '역행 — 이미 한 번 본 미래를 한 칼에 베어낸다', skill3: '회귀 일도 — 멸망한 미래와 지금을 한 번에 갈라놓는다',
      meas: '기사단 측정 수정',
      exam1: '기사단 승급 시험', exam2: '첫 번째 재난 막기', exam2Goal: '오늘 밤 일어날 참사에서 외성을 지켜야 한다',
      arena: '제국 기사단 훈련장', threat1: '외성에 나타난 첫 번째 재난의 전조', threatMid: '멸망의 날을 앞당기려는 배신자',
      extraPlaces: ['멸망한 지난 생의 전장', '황혼 교단의 은신처', '시간의 틈'],
      extraEnemies: ['황혼의 손 간부 · 가면의 재상', '이번 생의 또 다른 회귀자', '검은 황제의 분신'],
      extraTests: ['운명 비틀기', '교단 은신처 추적', '마지막 회차'],
      extraSkills: ['기억의 검', '두 번째 기회', '역행의 끝'],
      titles: ['회귀한 말단 기사, 멸망을 베다', '두 번째 생의 선수 필승', '아무도 모르는 미래의 기사'],
      chTitles: ['두 번째 아침', '외성의 밤', '배신자의 얼굴', '황혼의 황궁에서'],
      contTitles: ['가면의 재상', '또 다른 회귀자', '교단 은신처', '마지막 회차'],
      worldLine: '한 번 멸망한 제국의 수도 로엔. 3류 말단 기사가 미래의 기억을 쥔 채 두 번째 생을 시작한다.',
      heroLine: '{hero} — 3류 말단 기사. 이미 한 번 멸망을 본 자로서, 이번에는 미래를 바꾸려 한다.'
    },
    hunter: {
      id: 'hunter', label: '헌터', emoji: '🗡️',
      school: '한국 헌터 협회', region: '서울',
      lowRole: '헌터 등급 F급',
      rival: 'S급 천재 강도현', rivalName: '강도현',
      friend: '말 많은 길드원 지우', friendName: '지우',
      mentor: '은퇴한 A급 베테랑 박 노인',
      boss: '심연의 지배자 아비소스', bossName: '아비소스', bossGroup: '게이트 너머의 존재들',
      place1: '협회 재등급 시험장', place2: '붉은 D급 게이트', place3: '봉인된 S급 게이트', placeBig: 'S급 게이트 최심부',
      item: '부러진 D급 단검', powerA: '심연빛 마나',
      skill1: '일점 관통', skill2: '심연 일도 — 게이트의 심장을 한 번에 가르는 참격', skill3: '심연 개방 — 게이트의 바깥을 잠깐 열고 그 안의 힘을 끌어낸다',
      meas: '마나 측정기',
      exam1: '협회 재등급 시험', exam2: 'D급 게이트 공략', exam2Goal: '게이트를 클리어하고 전원 귀환해야 한다',
      arena: '협회 각성 시험장', threat1: '게이트 안에서 변이한 고블린 우두머리', threatMid: 'S급 게이트의 봉인이 흔들린다',
      extraPlaces: ['부산 앞바다의 이중 게이트', '버려진 지하철역 게이트', '심연의 균열'],
      extraEnemies: ['게이트 너머의 사령관', '인간을 버린 S급 헌터', '심연의 사제'],
      extraTests: ['이중 게이트 공략', '지하철역 수색', '심연 균열 봉쇄'],
      extraSkills: ['심연 폭풍', '그림자 사냥', '게이트 브레이커'],
      titles: ['F급 헌터, 심연을 삼키다', '재등급 불가 판정', '게이트 너머의 최강자'],
      chTitles: ['F급의 아침', '붉은 게이트', '봉인이 흔들릴 때', 'S급 게이트 최심부'],
      contTitles: ['이중 게이트', '인간을 버린 S급', '지하철역의 비밀', '심연의 사제'],
      worldLine: '게이트와 헌터가 일상이 된 서울. F급 헌터의 부러진 단검에서 심연빛이 깨어난다.',
      heroLine: '{hero} — 헌터 등급 F급. 모두가 버린 그를, 심연의 힘이 먼저 알아봤다.'
    },
    murim: {
      id: 'murim', label: '무협', emoji: '🥋',
      school: '화산파', region: '중원 무림맹',
      lowRole: '내공이 0인 말단 잡역',
      rival: '무림맹 소협 지천강', rivalName: '지천강',
      friend: '떠돌이 소녀 매화', friendName: '매화',
      mentor: '술고래 노장 풍청',
      boss: '천마교 교주 혈천마', bossName: '혈천마', bossGroup: '천마교',
      place1: '화산파 연무장', place2: '무림 대회 비무대', place3: '봉인된 마교의 지하 궁', placeBig: '천마교의 옥좌 앞',
      item: '바위 틈에서 주운 낡은 비급', powerA: '순수 내공',
      skill1: '파천 일검', skill2: '만화 섬광 — 만 송이 매화가 한 점으로 모여 폭발한다', skill3: '천마 일도 — 하늘마저 베어 내는 한 점의 검광',
      meas: '내공 측정석',
      exam1: '화산파 승급 비무', exam2: '무림 대회 예선', exam2Goal: '비무대에서 두 번 연속 이겨야 한다',
      arena: '화산파 연무장', threat1: '연무장을 습격한 흑풍단', threatMid: '사라진 비급의 정체',
      extraPlaces: ['장강 위의 수상 객잔', '마교의 옛 폐허', '무림맹의 비무대'],
      extraEnemies: ['천마교 간부 · 피의 검귀', '비급을 노린 무림맹 장로', '혈천마의 수제자'],
      extraTests: ['무림 대회 본선', '수상 객잔의 밤', '마교 폐허 탐색'],
      extraSkills: ['매화 폭풍', '무형 검기', '천마의 경지'],
      titles: ['내공 0의 잡역, 비급을 줍다', '화산파 최약체의 비밀', '천마를 베는 한 점의 검광'],
      chTitles: ['내공 0의 아침', '무림 대회 비무대', '봉인된 마교 지하궁', '천마교 옥좌 앞'],
      contTitles: ['수상 객잔의 밤', '피의 검귀', '무림맹 장로의 음모', '천마의 경지'],
      worldLine: '내공이 곧 목숨인 중원 무림. 내공 0의 말단 잡역이 주운 낡은 비급에서 검광이 깨어난다.',
      heroLine: '{hero} — 화산파의 내공 0 말단 잡역. 아무도 주목하지 않았지만, 비급은 그를 택했다.'
    },
    romance: {
      id: 'romance', label: '로판', emoji: '🌹',
      school: '에젤제국 황궁', region: '에젤제국 수도',
      lowRole: '몰락한 백작가의 시녀',
      rival: '황태자비 후보 라리사 영애', rivalName: '라리사',
      friend: '충직한 시녀장 마리', friendName: '마리',
      mentor: '궁정 예절 교사 로웬 부인',
      boss: '섭정 공작 크라운', bossName: '크라운', bossGroup: '섭정 공작파',
      place1: '황궁 무도회장', place2: '장미 정원 연회장', place3: '봉쇄된 황후의 서재', placeBig: '황궁 대무도회장',
      item: '어머니가 남긴 낡은 브로치', powerA: '장미빛 기품',
      skill1: '한마디의 반격', skill2: '황실의 이름 — 무도회의 모든 시선을 한 번에 거머쥐는 선언', skill3: '황후의 인장 — 황실 전체가 숨죽이며 따르게 되는 한마디',
      meas: '기품 감정 구슬',
      exam1: '황태자비 선발 무도회', exam2: '황태자 약혼식', exam2Goal: '약혼식의 음모를 모두 앞에서 밝혀야 한다',
      arena: '황궁 무도회장', threat1: '무도회장에 퍼진 독살 사건', threatMid: '황태자의 약혼식에 드리운 음모',
      extraPlaces: ['북부 영지의 장미 온실', '황실 사교 시즌의 연회장', '비밀 재판정'],
      extraEnemies: ['공작파의 사교계 여왕', '가면을 쓴 독살범', '섭정 공작의 수하 기사단장'],
      extraTests: ['황실 사교 시즌', '북부 영지 방문', '비밀 재판정'],
      extraSkills: ['장미의 선언', '사교계의 지배자', '황후의 한마디'],
      titles: ['시녀의 브로치, 황후의 인장이 되다', '몰락 백작가의 숨은 진주', '무도회의 주인은 나야'],
      chTitles: ['브로치가 빛난 날', '장미 정원의 약속', '봉쇄된 황후의 서재', '대무도회의 주인'],
      contTitles: ['북부 영지의 장미', '가면을 쓴 독살범', '비밀 재판정', '사교계의 지배자'],
      worldLine: '기품과 혈통이 모든 것을 정하는 에젤제국. 몰락 백작가의 시녀가 낡은 브로치 하나로 황궁을 뒤흔든다.',
      heroLine: '{hero} — 몰락한 백작가의 시녀. 어머니의 브로치에는 잊힌 황실의 이름이 숨어 있다.'
    },
    sf: {
      id: 'sf', label: 'SF', emoji: '🚀',
      school: '궤도 아카데미 이오스', region: '제7 궤도 정거장',
      lowRole: '예비 항법사 낙제생',
      rival: '수석 조종사 제로', rivalName: '제로',
      friend: '감정 모듈이 고장 난 안드로이드 루나', friendName: '루나',
      mentor: '늙은 정비사 하퍼',
      boss: '궤도를 삼키려는 AI 코어 오메가', bossName: '오메가', bossGroup: '오메가의 하수인 드론',
      place1: '기동 훈련 격납고', place2: '폐쇄된 궤도 구역', place3: '코어의 폐쇄 회로', placeBig: '오메가의 코어 앞',
      item: '검열되지 않은 낡은 데이터 칩', powerA: '뉴럴 동기화',
      skill1: '오버클럭 일점', skill2: '제로 레이턴시 — 시공간의 틈을 0.0001초에 가른다', skill3: '오메가 브레이크 — 궤도 전체의 연산을 한 번에 끊어낸다',
      meas: '뉴럴 동기화 측정기',
      exam1: '기동 종합 시험', exam2: '폐쇄 궤도 구역 정찰', exam2Goal: '제한 시간 안에 폐쇄 구역의 응답 신호를 찾아와야 한다',
      arena: '기동 훈련 격납고', threat1: '폐쇄 구역에서 깨어난 해적 드론', threatMid: '아카데미를 멈춘 바이러스의 정체',
      extraPlaces: ['화성 궤도의 폐기 정거장', '블랙홀 경계 항로', '오메가의 기억 저장소'],
      extraEnemies: ['오메가 간부 · 백색 드론', '인간을 미워하는 항법 AI', '오메가의 분신'],
      extraTests: ['폐기 정거장 탐색', '블랙홀 경계 항로', '코어 접속 작전'],
      extraSkills: ['양자 항법', '오버클럭 폭주', '코어 브레이크'],
      titles: ['낙제생 항법사, 궤도의 심장을 끊다', '검열되지 않은 데이터 칩', '제로 레이턴시의 항법사'],
      chTitles: ['궤도의 아침', '폐쇄된 궤도 구역', '바이러스의 정체', '오메가의 코어 앞'],
      contTitles: ['폐기 정거장', '백색 드론', '블랙홀 경계', '코어 브레이크'],
      worldLine: '궤도 정거장과 AI가 살아 숨 쉬는 제7 궤도. 예비 항법사 낙제생의 칩에서 오메가가 두려워할 힘이 깨어난다.',
      heroLine: '{hero} — 이오스 궤도 아카데미의 예비 항법사 낙제생. 검열되지 않은 칩 하나가 운명을 바꾼다.'
    },
    mystery: {
      id: 'mystery', label: '미스터리', emoji: '🔍',
      school: '하이든 추리 학교', region: '안개 낀 항구 도시 그레이브',
      lowRole: '아무도 주목하지 않는 신입생',
      rival: '천재 추리 소년 카일', rivalName: '카일',
      friend: '사진 기억력의 소녀 리디아', friendName: '리디아',
      mentor: '전직 형사 출신 교장 호크',
      boss: '모든 사건을 꾸민 검은 사내', bossName: '검은 사내', bossGroup: '그림자 재단',
      place1: '하이든 학교 강당', place2: '봉쇄된 저택', place3: '지하 기록 보관소', placeBig: '안개 속 봉쇄된 저택 홀',
      item: '현장에서 발견된 반쪽짜리 열쇠', powerA: '꿰뚫는 직감',
      skill1: '한 번의 반박', skill2: '진실의 재구성 — 조각난 단서들이 한 장면으로 되감긴다', skill3: '완전 범죄의 붕괴 — 꾸며진 모든 알리바이를 한 번에 무너뜨린다',
      meas: '추리 반응 측정판',
      exam1: '수석 추리생 선발 시험', exam2: '봉쇄된 저택의 사건', exam2Goal: '24시간 안에 사라진 학생의 행방을 밝혀야 한다',
      arena: '하이든 학교 강당', threat1: '봉쇄된 저택에서 사라진 학생', threatMid: '연쇄 실종 사건의 공통점',
      extraPlaces: ['안개 낀 부두 창고', '폐쇄된 극장', '항구의 등대 지하실'],
      extraEnemies: ['재단의 심부름꾼 · 가면 사서', '거짓 증언을 파는 남자', '검은 사내의 대리인'],
      extraTests: ['부두 창고의 밀실', '폐쇄된 극장의 알리바이', '등대 지하실의 기록'],
      extraSkills: ['거짓말 탐지', '퍼즐의 재구성', '완전 범죄의 붕괴'],
      titles: ['신입생 탐정, 안개의 진실을 읽다', '반쪽짜리 열쇠의 비밀', '하이든 학교 최고의 추리생'],
      chTitles: ['안개 속의 입학식', '봉쇄된 저택', '지하 기록 보관소', '안개가 걷히는 순간'],
      contTitles: ['부두 창고의 밀실', '폐쇄된 극장', '등대 지하실', '검은 사내의 대리인'],
      worldLine: '안개가 걷히지 않는 항구 도시 그레이브의 하이든 추리 학교. 반쪽짜리 열쇠 하나가 거대한 거짓을 깨뜨린다.',
      heroLine: '{hero} — 하이든 추리 학교의 눈에 띄지 않는 신입생. 모두가 놓친 단서를 혼자만 본다.'
    }
  };

  const HJ_KEYWORDS = {
    academy: ['학원', '아카데미', '학교', '학생', '교실', '입학', '반장', '꼴찌', '낙제', '학기', '동아리'],
    sword: ['소드마스터', '검술', '검사', '검객', '오러', '일섬', '단검', '검을', '검 한 자루', '검신'],
    hunter: ['헌터', '게이트', '던전', '길드', '각성자', 's급', 'f급', 'a급', '마나', '몬스터'],
    murim: ['무협', '무림', '내공', '비급', '화산', '소림', '장문', '경공', '사부', '강호', '절대'],
    romance: ['로판', '로맨스', '공작', '황제', '황태자', '무도회', '시녀', '영애', '계약', '사교계', '황후', '신부'],
    sf: ['sf', '우주', '사이버', '로봇', '안드로이드', 'ai', '궤도', '우주선', '뉴럴', '메카', '항법', '정거장'],
    mystery: ['미스터리', '추리', '사건', '탐정', '살인', '실종', '암호', '진실', '범인', '단서', '알리바이'],
    fantasy: ['판타지', '마왕', '드래곤', '용사', '마법', '기사', '마탑', '엘프', '모험', '왕국', '용이'],
    regression: ['회귀', '전생', '빙의', '환생', '두 번째', '이번 생', '다시 태어', '미래를 알'],
    munchkin: ['먼치킨', '최강', '천재', '치트', '만렙', '무적', '압도', '재능', '최약체']
  };

  // 멀티 장르를 섞을 때 한 문단씩 끼워 넣는 장르별 문장
  const HJ_MOD_LINES = {
    munchkin: [
      '{hero}의 몸속에서 무언가가 웃었다. 재능이 없어서가 아니었다. 이 재능은, 애초에 이 세계의 측정기를 위해 만들어진 게 아니었다.',
      '“최강? 그런 건 취미고.” {hero}는 아주 작게 중얼거렸다. 태초부터 정해진 승리라는 게 있다면, 아마 이런 느낌이리라.'
    ],
    regression: [
      '눈을 감으면 전생의 마지막 장면이 또렷하게 떠올랐다. 이미 한 번 끝을 본 사람에게, 두 번째 시작은 그리 무섭지 않다.',
      '이미 한 번 겪어 본 미래가 {hero}의 머릿속에서 조용히 페이지를 넘겼다. 이번엔, 같은 결말을 허락하지 않는다.'
    ],
    sword: [
      '손끝에 잡히는 감각이 달랐다. 검을 쥐는 순간, 세상의 모든 선이 한 줄의 궤적으로 겹쳐 보였다. — 그것이, 소드마스터의 눈이다.',
      '“검은 이렇게 쥐는 거야.” {hero}가 손목을 가볍게 돌리자, 공기가 한 줄로 갈라졌다. 구경꾼들은 그게 검을 쥔 것만으로 벌어진 일이라는 걸 알지 못했다.'
    ],
    academy: [
      '아카데미의 종소리가 멀리서 울렸다. 수업, 시험, 그리고 우열이 적힌 계단. 이 학교의 규칙은 단순했다. — 맨 위에 서는 자가, 모든 것을 갖는다.',
      '{school}의 교복 깃에는 아직 어린 {hero}의 이름이 흐릿하게 수놓여 있었다. 아무도 그 이름을 부르지 않았다. 오늘까지는.'
    ],
    hunter: [
      '공기 중에 희미하게 보이는 게이트의 잔광. 헌터의 눈에는 그것이 하나의 점수판처럼 읽혔다. — 이번 게이트의 위험도, 그리고 내가 얻을 것.',
      '“게이트는 무섭지 않아.” {hero}는 낡은 단검을 고쳐 쥐었다. “무서운 건, 아직 아무것도 모르는 나일 뿐.”'
    ],
    murim: [
      '몸 안의 기(氣)가 한 줄기 실처럼 흐르는 감각. 내공이 0이라던 몸은, 이제 가장 정직한 계기가 되어 있었다.',
      '중원의 강호는 넓고, 고수는 많다. 그러나 {hero}의 눈에는 이제 그 모든 것이 — 한 수 앞이 보이는 바둑판처럼 읽혔다.'
    ],
    romance: [
      '연회장의 샹들리에 아래, 사람들의 시선과 속내가 한눈에 읽혔다. 이 세계의 가장 강한 무기는 칼이 아니라, 적절한 한마디와 기품이었다.',
      '{hero}는 드레스 자락을 매만지듯 가볍게 브로치를 고쳐 달았다. 그 작은 움직임에, 주변의 수군거림이 잠깐 멎었다.'
    ],
    sf: [
      '시야 모서리에 희미한 시스템 로그가 떠올랐다. — 궤도 좌표, 동기화율, 그리고 아직 오류로 표시된 이름 하나.',
      '우주정거장의 냉각 팬 소리가 낮게 깔렸다. {hero}는 손목의 데이터 칩을 눌렀다. — 「연결 성공. 오메가의 감시 밖입니다.」'
    ],
    mystery: [
      '세부가 먼저 보였다. 사람들의 시선이 머무는 시간, 말끝을 흐리는 주파수, 그리고 아무도 밟지 않은 바닥의 흔적. — 이곳에는, 누군가의 거짓말이 놓여 있다.',
      '“모순이 하나 있어.” {hero}는 조용히 중얼거렸다. 범인은 그 말을 듣지 못했다. 아직은.'
    ],
    fantasy: [
      '공기 중에 희미하게 떠도는 마나의 입자들. 오래된 룬 하나가 {hero}의 손등 위에서 조용히 반짝였다.',
      '옛 노래에는 이렇게 적혀 있었다. — 용이 잠들면 왕국이 흔들리고, 잠든 용을 깨우는 건 언제나 이름 없는 자다.'
    ]
  };

  // ------------------------------------------------------------------
  // 2. 문자열 · 난수 유틸
  // ------------------------------------------------------------------
  function hjHash(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hjRng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hjPick(arr, rng) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }

  // 받침 유무에 맞춰 조사 선택 (예: 카시안 + '가' → '이')
  function hjJosa(word, j) {
    const w = String(word == null ? '' : word).trim();
    const last = w.slice(-1);
    const code = last.charCodeAt(0);
    const hangul = code >= 0xAC00 && code <= 0xD7A3;
    const hasBatchim = hangul ? ((code - 0xAC00) % 28) !== 0 : false;
    const jong = hangul ? ((code - 0xAC00) % 28) : 0;
    switch (j) {
      case '이': case '가': return hasBatchim ? '이' : '가';
      case '을': case '를': return hasBatchim ? '을' : '를';
      case '은': case '는': return hasBatchim ? '은' : '는';
      case '과': case '와': return hasBatchim ? '과' : '와';
      case '야': case '아': return hasBatchim ? '아' : '야';
      case '으로': case '로': return (hasBatchim && jong !== 8) ? '으로' : '로';
      default: return j;
    }
  }

  // {slot} / {slot}가 처럼 조사를 붙여 쓴 자리표시자를 채운다
  function hjFill(tpl, ctx) {
    return String(tpl).replace(/\{(\w+)\}(이|가|을|를|은|는|와|과|으로|로|야|아)?/g, function (m, key, josa) {
      const v = ctx[key];
      if (v === undefined || v === null) return '';
      const s = String(v);
      return josa ? s + hjJosa(s, josa) : s;
    });
  }

  // ------------------------------------------------------------------
  // 3. 장르 판별 · 초안 만들기
  // ------------------------------------------------------------------
  const HJ_ORDER = ['academy', 'sword', 'hunter', 'murim', 'romance', 'sf', 'mystery', 'fantasy', 'regression', 'munchkin'];

  function hjDetect(tags, premise) {
    const scores = {};
    Object.keys(HJ_WORLDS).forEach(function (id) { scores[id] = 0; });
    (tags || []).forEach(function (t) { if (scores[t] !== undefined) scores[t] += 4; });
    const text = String(premise || '').toLowerCase();
    Object.keys(HJ_KEYWORDS).forEach(function (id) {
      HJ_KEYWORDS[id].forEach(function (kw) {
        if (text.indexOf(String(kw).toLowerCase()) >= 0) scores[id] += 2;
      });
    });
    let primary = null;
    let best = 0;
    HJ_ORDER.forEach(function (id) {
      if (scores[id] > best) { best = scores[id]; primary = id; }
    });
    if (!primary) primary = 'fantasy';
    const mods = [];
    (tags || []).forEach(function (t) {
      if (t !== primary && HJ_WORLDS[t] && mods.indexOf(t) < 0) mods.push(t);
    });
    Object.keys(scores).forEach(function (id) {
      if (id !== primary && scores[id] >= 2 && HJ_MOD_LINES[id] && mods.indexOf(id) < 0) mods.push(id);
    });
    return { primary: primary, mods: mods.slice(0, 2), scores: scores };
  }

  function hjHeroName(primary, rng) {
    const pool = primary === 'romance' ? HJ_NAMES_F : HJ_NAMES_M;
    return hjPick(pool, rng);
  }

  function hjLabel(tagId) {
    const k = HJ_WORLDS[tagId];
    return k ? k.label : tagId;
  }

  function hjDefaultPremise(primary, mods, hero) {
    const kit = HJ_WORLDS[primary] || HJ_WORLDS.fantasy;
    const modLabel = (mods || []).map(function (m) { return hjLabel(m); }).join(' × ');
    const prefix = modLabel ? modLabel + ' — ' : '';
    return prefix + kit.school + '의 ' + kit.lowRole + ' ' + hero + ', 그가 눈을 뜬 곳은 ' + kit.label + ' 세계.';
  }

  function hjNowIso() { return new Date().toISOString(); }

  function hjBuildDraft(input, now) {
    const ts = now || Date.now();
    const seedStr = [input.premise || '', (input.tags || []).join(','), String(ts), String(Math.random())].join('|');
    const seed = hjHash(seedStr);
    const rng = hjRng(seed);
    const det = hjDetect(input.tags, input.premise);
    const kit = HJ_WORLDS[det.primary] || HJ_WORLDS.fantasy;
    const hero = String(input.heroName || '').trim() || hjHeroName(det.primary, rng);
    const tags = (input.tags || []).filter(function (t) { return !!HJ_WORLDS[t]; });
    const premise = String(input.premise || '').trim() || hjDefaultPremise(det.primary, det.mods, hero);
    const style = HJ_STYLES.some(function (s) { return s.id === input.style; }) ? input.style : 'cider';
    const length = HJ_LENGTHS.some(function (l) { return l.id === input.length; }) ? input.length : 'normal';
    const iso = new Date(ts).toISOString();
    return {
      id: 'w' + ts.toString(36) + Math.floor(rng() * 46656).toString(36),
      title: hjPick(kit.titles, rng),
      premise: premise,
      tags: tags,
      primary: det.primary,
      mods: det.mods,
      style: style,
      length: length,
      heroName: hero,
      hero: kit.heroLine.split('{hero}').join(hero),
      world: kit.worldLine,
      seed: seed,
      mode: 'demo',
      createdAt: iso,
      updatedAt: iso,
      chapters: []
    };
  }

  function hjMakeContext(work, n) {
    const kit = HJ_WORLDS[work.primary] || HJ_WORLDS.fantasy;
    const hero = work.heroName || '주인공';
    const tagIds = (work.tags && work.tags.length) ? work.tags.slice() : [work.primary];
    if (tagIds.indexOf(work.primary) < 0) tagIds.unshift(work.primary);
    const hashtags = tagIds.map(function (id) { return '#' + hjLabel(id); }).join(' ');
    const ctx = {};
    Object.keys(kit).forEach(function (k) {
      if (typeof kit[k] === 'string') ctx[k] = kit[k];
    });
    ctx.hero = hero;
    ctx.tagline = work.premise || '';
    ctx.hashtags = hashtags;
    ctx.ch = n;
    ctx.prevSummary = '';
    const prevCh = (work.chapters && work.chapters.length >= n - 1) ? work.chapters[n - 2] : null;
    if (prevCh && prevCh.summary) ctx.prevSummary = prevCh.summary;
    return ctx;
  }

  // ------------------------------------------------------------------
  // 4. 회차별 블록 템플릿 (p: 0=짧게~, 1=보통~, 2=길게~ / t: 문체 전용 / m: 장르 섞기 마커)
  // ------------------------------------------------------------------
  const HJ_CH1 = [
    { p: 0, s: '찬 공기가 폐부를 파고들었다. {hero}는 의식이 또렷해지는 걸 느끼며 천천히 눈을 떴다. 눈앞에 펼쳐진 것은 {place1}. 낯선 풍경인데도, 이상하게 한 치도 낯설지가 않았다.' },
    { p: 0, s: '머릿속에 낯선 기억들이 물밀듯 밀려왔다. 이름은 {hero}. 이 세계에서 그는 {school}의 {lowRole}. 누구도 기대하지 않고, 누구도 이름을 기억해 주지 않는 자리였다.' },
    { p: 2, s: '{hero}는 마지막 장면을 더듬었다. 눈을 감기 직전까지도 분명 이 이야기를 상상하고 있었는데, 눈을 뜨니 현실이 되어 버렸다. — 「{tagline}」.' },
    { p: 2, s: '운명의 책갈피에는 이미 이런 글씨가 적혀 있었다. — {hashtags}' },
    { p: 0, s: '이곳에서 가장 유명한 {rival}가 팔짱을 끼고 다가왔다. “어이, {hero}. 오늘도 혼자 구석에서 쩔쩔매고 있었냐?” 뒤에서는 구경꾼들이 낄낄거렸다.' },
    { p: 1, s: '바로 그때, {school} 전체에 종이 울렸다. 오늘은 {exam1}가 있는 날이었다. “전원, {arena}로 집합!” 외침이 사방에서 터져 나왔다.' },
    { p: 1, s: '“이번 {exam1}에서도 바닥을 기면, 넌 정말 끝이야.” {rivalName}의 말에 {hero}는 대꾸하지 않았다. 대꾸할 기억이 없어서가 아니라, 귀찮아서였다.' },
    { p: 2, s: '합격 기준은 단 하나, {powerA}를 기준치 이상으로 끌어올리는 것. {hero}의 기존 기록은 최하위였다. 게시판 앞에 모인 이들은 이미 {hero}의 이름을 찾아 웃음거리로 삼고 있었다.' },
    { p: 0, s: '{hero}는 품 안의 {item}을 조용히 꺼내 쥐었다. 그 순간, 손끝에서 묵직한 열기가 올라와 팔을 타고 심장까지 뻗어 나갔다. 그것이 손바닥 위에서 미세하게 울고 있었다.' },
    { p: 1, s: '그 순간, 세상이 다르게 보이기 시작했다. 이 세계의 규칙이, 사람들의 속내가, 흐느적거리듯 흐르던 운명의 결이—펼쳐진 책장처럼 한눈에 읽히기 시작한 것이다.' },
    { p: 0, t: 'cider', s: '「이 정도면, 조금 과하게 각성해 버린 모양이네.」 {hero}는 입꼬리를 살짝 올렸다. 몸 안을 가득 채운 이 힘이, 거짓말처럼 자연스러웠다.' },
    { p: 0, t: 'immersion', s: '심장이 미친 듯이 뛰었다. 두려움 때문이 아니었다. 기다리고 기다렸던 힘이, 마침내 손안에 들어올 때 나는 소리였다.' },
    { p: 0, t: 'comic', s: '「어? 뭐지, 이 힘은. 설마 주인공 보정인가?」 {hero}는 흠칫 놀라며 자기 손을 내려다봤다. 반짝이는 건 없었지만, 뭔가 아주 대단한 일이 벌어졌다는 느낌만은 확실히 들었다.' },
    { p: 0, m: 'MOD1' },
    { p: 0, s: '“무슨 헛것을 보는 거지?” {rivalName}가 비웃기 시작했을 때, {hero}는 조용히 손을 들어 올렸다. 그리고 이번 생에 처음으로, 진짜 실력을 꺼냈다. — {skill1}.' },
    { p: 0, s: '번쩍. 시야가 하얗게 물들었다. 터져 나온 {powerA}가 {arena}를 가로질러 쓸고 지나갔고, 아까까지 웅성대던 소음이 단숨에 침묵으로 바뀌었다.' },
    { p: 1, s: '{meas}가 비명을 지르듯 요동쳤다. 눈금은 끝을 넘어 덮여 버렸고, 표시판에는 ‘측정 불가’라는 문구가 꺼지지 않았다.' },
    { p: 1, s: '“방금… 뭐였지?” “{skill1}? 그런 기술은 들어본 적이 없는데?” 구경꾼들의 시선이 일제히 {hero}에게 꽂혔다. {rivalName}의 얼굴에서 여유가 싹 가셨다.' },
    { p: 1, t: 'cider', s: '{hero}는 쏟아지는 시선을 흘깃 받고, 아무렇지 않은 얼굴로 어깨의 먼지를 톡톡 털었다. “다음엔, 조금 더 세게 해 볼까.”' },
    { p: 1, t: 'immersion', s: '{hero}는 떨리는 손끝을 주먹 안에 숨기며 숨을 고르게 몰아쉬었다. 지금 쓴 것은 한 번뿐인 필살기다. 다음이 없다는 걸, 아무도 모르고 있었다.' },
    { p: 1, t: 'comic', s: '“흠, 지금 것이 나의 진심어린 답변입니다.” {hero}는 진지하게 고개를 끄덕였다. 아무도 웃지 않았다. 오히려 다들 얼어붙었다. {hero}는 그 반응이 제법 마음에 들었다.' },
    { p: 2, s: '눈을 감으면 어제의 일이 어제처럼 느껴졌다. 그런데 이제 어제는, 다시 돌아오지 않는다. {hero}는 천천히 주먹을 쥐었다. 여기서 살아남으려면, 여기서 강해져야 한다.' },
    { p: 0, s: '그러나 그 순간, {arena} 저편의 그림자 속에서 누군가가 조용히 {hero}를 지켜보고 있었다. 검은 망토 아래에서 낮은 목소리가 흘렀다. “……찾았다.” — {bossGroup}의 시선이었다.' },
    { p: 2, m: 'MOD2' }
  ];

  const HJ_CH2 = [
    { p: 0, s: '그날의 소동 이후, {school}에서 {hero}를 모르는 사람은 없었다. 하지만 소문이란 원래 반쯤은 과장이고 반쯤은 의심이다. “운으로 한 번 터진 거겠지.” 그런 말이 여전히 곳곳에서 들려왔다.' },
    { p: 0, s: '그런 그에게 먼저 말을 걸어온 사람이 있었다. {friend}가 어깨를 툭 부딪치며 웃었다. “야, {hero}! 어제 그거 진짜였어? 나, 옆에서 다 봤다니까?”' },
    { p: 0, t: 'cider', s: '{hero}는 어깨를 으쓱했다. “운? 그렇게 생각하고 싶으면 그렇게 해 둬. 어차피 다음에 또 보게 될 거야.”' },
    { p: 0, t: 'immersion', s: '{hero}는 대답 대신 옅게 웃었다. 아직은 진짜 힘을 보여 줄 때가 아니었다.' },
    { p: 0, t: 'comic', s: '“운이었으면 좋겠는데, 아쉽게도 내 실력이야.” {hero}는 진지한 얼굴로 너스레를 떨었다. {friendName}는 잠깐 멍하다가, 빵 터졌다.' },
    { p: 0, m: 'MOD1' },
    { p: 2, s: '{place2}는 {school}의 사람들이라면 누구나 한 번쯤 벌벌 떠는 곳이었다. {hero}가 도착했을 때, 그곳에는 이미 {rivalName}와 추종자들, 그리고 수십 명의 구경꾼이 모여 있었다.' },
    { p: 0, s: '그때 {school}의 방송이 울렸다. 다음 관문은 {exam2}. 장소는 {place2}. 조건은 단 하나였다. — {exam2Goal}.' },
    { p: 0, s: '{rivalName}가 팔짱을 끼고 비아냥거렸다. “한 번의 요행은 두 번 통하지 않아. 오늘 네 실력을 모두 앞에서 증명해 봐.”' },
    { p: 0, s: '그러나 시험이 시작되자마자, 상황이 이상해졌다. {threat1}—원래 계획에 없던 변수가 {place2}를 덮쳤다. 비명이 터지고, 대열이 무너졌다.' },
    { p: 1, s: '구경꾼들이 흩어지고, {rivalName}조차 어찌할 바를 모른 채 굳어 버렸다. {hero}는 한 발짝도 물러서지 않았다. 오히려 앞으로 나서며 말했다. “다들 뒤로.”' },
    { p: 0, s: '{powerA}가 소용돌이쳤다. {skill1}이 다시 한 번—아까보다 훨씬 정교하고, 훨씬 차갑게—{threat1}의 급소를 꿰뚫었다.' },
    { p: 2, s: '{rivalName}는 그 장면을 입을 벌린 채 지켜봤다. 자존심 때문에 부정하고 싶은데, 눈앞의 사실이 너무 선명했다.' },
    { p: 0, s: '위협이 잦아든 뒤, {hero}는 바닥에 떨어진 무언가를 주웠다. 이곳에서 본 적 없는 문양이 새겨진 작은 조각이었다. — {bossGroup}의 표식.' },
    { p: 1, s: '그 표식을 본 순간, 등골이 서늘해졌다. 방금의 소동은 우연이 아니었다. 누군가 이 시험을, 처음부터 망가뜨리려 하고 있는 것이다.' },
    { p: 1, s: '{friendName}는 {hero}의 팔을 붙잡고 낮게 속삭였다. “나, 어렸을 때부터 이상한 게 보여. 저 문양… 나, 어디서 본 것 같아.” 그 말에 {hero}의 눈이 가늘어졌다.' },
    { p: 1, t: 'cider', s: '“재미있어지네.” {hero}는 조각을 손안에서 굴리며 씩 웃었다. 도발은 언제나 환영이었다.' },
    { p: 1, t: 'immersion', s: '{hero}는 조각을 주머니에 넣고 조용히 눈을 감았다. 아직 적의 정체는 알 수 없었다. 그러나 분명한 것이 하나 있었다. 이 세계에는, 그가 아직 모르는 전쟁이 벌어지고 있었다.' },
    { p: 1, t: 'comic', s: '“이게 뭐, 수수께끼 쿠폰이라도 되나?” {hero}는 조각을 이리저리 뒤집어 봤지만 아무 일도 일어나지 않았다. 옆의 {friendName}가 “그건 그냥 문양이라고…”라며 어이없다는 얼굴로 중얼거렸다.' },
    { p: 0, s: '그날 밤. {place3}의 빗장이 안쪽에서 조용히 풀렸다. {bossGroup}의 손이, 마침내 움직이기 시작했다.' },
    { p: 2, m: 'MOD2' }
  ];

  const HJ_CH3 = [
    { p: 0, s: '다음 날, {hero}는 {place2}에서 {friendName}를 기다리고 있었다. 어제의 조각에 대해 함께 조사하기로 한 약속이었다. 하지만 약속 시간이 한참 지나도, {friendName}는 오지 않았다.' },
    { p: 1, s: '대신 바닥에 떨어진 쪽지 한 장이 눈에 밟혔다. 투박한 글씨로 단 한 줄. — 「혼자 {place3}으로 와라. 늦으면 저 친구는 못 본다고 생각해라.」' },
    { p: 0, s: '{hero}는 쪽지를 쥔 채, 아무에게도 말하지 않고 {place3}으로 향했다. 안전 수칙 같은 건, 지금은 전부 뒤로 미뤄야 했다.' },
    { p: 1, s: '{place3}. 평소라면 발조차 들이지 못했을 곳. 발을 들이자마자 공기가 무겁게 가라앉았고, 몸 안의 {powerA}가 뼛속까지 차갑게 얼어붙는 기분이 들었다.' },
    { p: 0, s: '안쪽은 어둠뿐이었다. 그리고 그 어둠 한가운데, {friendName}가 구속진에 묶여 있었다. “……바보야, 혼자 오면 어떡해!”' },
    { p: 0, s: '그때 낮은 웃음소리가 울렸다. 어둠 속에서 검은 옷의 사내들이 걸어 나왔다. 가슴에는 어제 본 그 문양—{bossGroup}의 표식이 새겨져 있었다.' },
    { p: 2, s: '「{hero}, 아니면… 그 몸 안에 있는 다른 누군가라고 해야 하나?」 사내의 말에, {hero}의 눈빛이 처음으로 흔들렸다.' },
    { p: 2, s: '“네가 이 세계의 운명을 비껴갔다는 건 이미 알고 있다. 그러니 이번엔, 아예 영영 돌아가지 못하게 해 주지.”' },
    { p: 0, s: '사내들이 일제히 달려들었다. {hero}는 구속진을 끊어 내고 {friendName}를 밀쳐 냈지만, 상대는 수가 너무 많았고—한층 강한 봉인이 몸을 짓눌렀다. {powerA}가 먼저 무효화되기 시작했다.' },
    { p: 1, s: '무릎이 꺾였다. 팔이 떨렸다. 흘러내린 피가 입술로 스며들었다. 비릿한 맛에, 머릿속 기억이 한 장씩 넘어가기 시작했다.' },
    { p: 0, t: 'cider', s: '“많아? 그럼 다 때려눕히면 되잖아.” {hero}는 피를 닦아내고 비틀거리며 일어섰다. 눈빛은 이번 생에서 한 번도 보여 준 적 없는, 차가운 승리자의 것이었다.' },
    { p: 0, t: 'immersion', s: '고통은 이미 익숙했다. 문제는 그가 지켜야 할 사람이 얼마나 많은지 알게 됐다는 것이었다. {hero}는 이를 악물고, 손안에 쥐어진 힘의 가장 깊은 곳을 쥐어짰다.' },
    { p: 0, t: 'comic', s: '“야, 이거… 진짜 죽는 건데?” {hero}는 속으로 욕을 한가득 뱉으면서도 입꼬리는 올라갔다. 무섭고 웃기고 화가 났다. 이런 순간에도 쓸데없이 멋있다는 생각이 드는 자신이, 미워지지는 않았다.' },
    { p: 0, m: 'MOD1' },
    { p: 1, t: 'immersion', s: '떠올랐던 것은 {school}의 얼굴들이었다. {friendName}의 웃음, {mentor}의 잔소리, 그리고 {rivalName}의 얄미운 얼굴까지. — 다시 일어서야만 하는 이유는, 그런 것들이었다.' },
    { p: 0, s: '{powerA}가 폭주했다. 아니, 정확히는 각성했다. 손끝에서 시작된 빛이 온몸을 감싸고, 봉인이 종이처럼 찢어져 나갔다. — {skill2}.' },
    { p: 0, s: '빛이 잦아든 자리에는, 검은 옷의 사내들이 하나같이 바닥에 널려 있었다. 살아 있는 이들은 간신히 기어서 도망쳤다. 그들 뒤로, 그림자가 지워지듯 사라지며 마지막 한마디를 남겼다.' },
    { p: 1, s: '“……기대하마. {bossName}께서, 네게 직접 오실 것이다.” 그 이름이 입에 오르는 순간, 하늘마저 잠깐 어두워지는 것 같았다.' },
    { p: 1, t: 'cider', s: '「기다릴 필요도 없지.」 {hero}는 발끝으로 땅을 한 번 찍고, 피 묻은 입꼬리를 올렸다. “어디, 얼마나 대단한지 한번 보자고.”' },
    { p: 1, t: 'comic', s: '“보스가 직접 온다고? 이거, 내가 그렇게 중요한 사람이었어?” {hero}는 피를 훔치며 헛웃음을 냈다. “좋아, 면접 보러 오라고 전해.”' },
    { p: 0, s: '{hero}는 {friendName}를 부축해 일어서며, 천천히 하늘을 올려다봤다. 온몸이 아팠고 피도 났다. 그래도 이제는 알겠다. — 이 이야기는, 아직 끝나지 않았다.' },
    { p: 2, s: '{friendName}가 울먹이며 {hero}의 소매를 잡았다. “다음엔… 진짜 혼자 오면 안 돼. 알았지?” “…노력해 볼게.” 대답은 짧았지만, {hero}의 목소리는 어느 때보다 단단했다.' },
    { p: 2, m: 'MOD2' }
  ];

  const HJ_CH4 = [
    { p: 0, s: '그날, {placeBig}에는 {school}의 모든 사람이 모여 있었다. 그리고 하늘이 갈라지듯, 어둠이 스스로 걸어 들어왔다.' },
    { p: 0, s: '어둠 속에서 모습을 드러낸 것은—{boss}. {bossGroup}의 수장이자, 어제의 사내들이 이름만 대고도 벌벌 떨던 존재였다. “이 작은 새끼가 내 계획을 몇 번이나 망가뜨리다니. 귀여운 걸.”' },
    { p: 2, s: '한마디에 공기가 무겁게 짓눌렸다. 구경꾼들이 숨도 제대로 쉬지 못한 채 주저앉았다. {rivalName}조차 얼굴이 하얗게 질려 그대로 주저앉고 말았다.' },
    { p: 1, s: '“저 자를 막지 않으면—{school}이, 아니 이 세계가 끝난다.” {hero}는 한 걸음 앞으로 나섰다. 뒤에서 {friendName}가 악을 썼다. “진짜 죽으면 안 돼!”' },
    { p: 0, s: '{boss}가 손을 들자, {placeBig} 전체가 어둠에 잠식되었다. 사람들이 하나둘 무릎을 꿇었다. 절망이 지배한 순간, {hero}만이 혼자 서서 빛나고 있었다.' },
    { p: 1, s: '「이번에는, 피할 이유가 없지.」 {hero}는 숨을 깊게 들이마시고, 한 번도 제대로 써 본 적 없는 힘의 가장 끝을 꺼내 들었다.' },
    { p: 0, t: 'cider', s: '「한 번에 끝낸다. 늘 그렇듯이.」 {hero}는 어깨를 한 번 돌리고, 가볍게 웃었다. 이 순간을 위해 여기까지 왔다.' },
    { p: 0, t: 'immersion', s: '세상이 고요해졌다. 심장 박동만이 또렷하게 들렸다. {hero}는 천천히 눈을 감았다가—다시 떴다. 두려움은 이미, 힘으로 바뀌어 있었다.' },
    { p: 0, t: 'comic', s: '「진짜 큰일 났다. …그래도, 멋있게 끝내야지.」 {hero}는 속으로 중얼거리며 억지로 입꼬리를 끌어올렸다. 긴장하면 더 웃는 게 이 남자의 오래된 버릇이었다.' },
    { p: 0, m: 'MOD1' },
    { p: 0, s: '“그래, 한 번에 끝내 주지.” — {skill3}.' },
    { p: 0, s: '섬광이 {placeBig}을 가로질렀다. {boss}의 어둠이 갈라지고, 그 안에서 놀란 눈동자가 드러났다. “……그, 힘은. 설마…!”' },
    { p: 1, s: '{boss}가 다시 일어섰다. 최후의 발악처럼 어둠이 검은 파도가 되어 밀려왔지만, {hero}는 물러서지 않고 정면으로 받아쳤다. 검은 파도는 {hero}의 앞에서 눈 녹듯 사라졌다.' },
    { p: 0, s: '“끝이다.” 짧은 한마디와 함께, 일격. {boss}의 몸이 천천히 무너져 내렸다. 남은 것은 부서진 어둠과, 그 안에서 길을 잃고 흩어지는 검은 조각뿐이었다.' },
    { p: 0, s: '정적이 흘렀다. 그리고 다음 순간—{school}의 모두가 함성을 질렀다. “이겼다! 이겼어!” {friendName}가 달려와 {hero}의 목을 끌어안았고, {rivalName}는 한참을 망설이다가 낮게 한마디를 남겼다. “…인정하지. 네가 최강이다.”' },
    { p: 0, t: 'cider', s: '{hero}는 어깨에 걸린 함성 속에서 조용히 웃었다. 시작은 최하위였는데, 끝은 최강의 이름이었다. 나쁘지 않은 한 시즌이었다.' },
    { p: 0, t: 'immersion', s: '함성은 오래도록 멎지 않았다. {hero}는 그 소리를 등 뒤에 두고, 천천히 손바닥을 내려다봤다. 아직, 이 힘의 절반도 써 보지 않았다.' },
    { p: 0, t: 'comic', s: '“으아, 허리야…” {hero}는 영웅적인 포즈를 유지한 채 속으로 조용히 신음했다. 멋있는 건 좋은데, 멋있는 시간은 조금만 짧았으면 좋겠다. 사람들 앞에서 이 자세 유지하는 게 은근히 힘들었다.' },
    { p: 1, s: '그러나 기쁨도 잠시, {hero}는 손안의 검은 조각에서 아직도 희미하게 빛나는 문양을 내려다봤다. {boss}는—이번에도, 누군가의 하수였을 뿐이었다.' },
    { p: 2, s: '{mentor}가 조용히 곁에 서서 낮게 말했다. “네가 이 세계의 규칙을 바꿨구나. …하지만 저 문양은, 아직 끝이 아니라는 뜻이다.”' },
    { p: 2, s: '{school}의 광장에 {hero}의 동상이 세워질 거라는 소문이 돌기 시작했다. 정작 당사자는 시큼한 표정으로 고개를 저었다. “동상은 됐고, 밥이나 주지.”' },
    { p: 0, s: '하늘 너머, 더 넓은 세계에서 무언가가 쓰러지는 소리가 들리는 것 같았다. — 제 {ch}화 끝. 그리고 이야기는, 아직 계속된다.' },
    { p: 2, m: 'MOD2' }
  ];

  const HJ_CONT = [
    { p: 0, s: '지난 화까지의 이야기 — {prevSummary}' },
    { p: 0, s: '그 승리의 여운이 채 가시기도 전, 새로운 소문이 {school}에 돌기 시작했다. 무대는 {arcPlace}. 그리고 이번엔, 상대가 달랐다.' },
    { p: 1, s: '“이번엔 진짜 큰일이야.” {friend}가 다급히 달려왔다. “{arcTest}가 벌어지는데, {arcPlace}에서 {arcEnemy}가 나타났대!”' },
    { p: 0, s: '{hero}가 {arcPlace}에 도착했을 때, 그곳은 이미 아수라장이었다. {arcEnemy}. 이번 적은 지난번과는 격이 달랐다.' },
    { p: 0, s: '적은 여유롭게 웃었다. “겨우 그 정도인가. {bossName}께서 왜 너를 경계했는지 알겠군.”' },
    { p: 1, s: '{rivalName}가 이를 악물고 버티고 있었다. “…네가 왔으면 말해 줬어야지. 혼자 감당할 수 있는 상대가 아니라고!”' },
    { p: 0, s: '{arcEnemy}가 내리쳤다. {hero}는 {powerA}를 끌어올리며 정면으로 맞섰다. 이번엔 처음부터 전력을 다할 생각이었다.' },
    { p: 0, s: '팽팽하던 승부가 한순간에 기울었다. {hero}는 숨을 몰아쉬며, 몸 안에서 새롭게 깨어나는 감각을 느꼈다. — {arcSkill}.' },
    { p: 0, s: '{arcSkill}이 {arcPlace}를 뒤흔들었다. {arcEnemy}의 자세가 무너졌고, {hero}는 그 틈을 놓치지 않고 결정타를 꽂아 넣었다.' },
    { p: 1, s: '적이 쓰러지며 마지막으로 남긴 말은, 짧지만 묘하게 걸리는 것이었다. “…너 하나를 이기려는 게 아니었어. {bossName}의 문이… 이미 열렸다.”' },
    { p: 1, s: '{hero}는 쓰러진 적 위로 흩어지는 검은 가루를 바라봤다. 지난 화의 조각과 똑같은 문양이었다. 모든 것이 하나로 이어지고 있었다.' },
    { p: 0, t: 'cider', s: '“다음 상대는 누구지? 기다리기 지루하네.” {hero}는 어깨를 돌리며 씩 웃었다. 승리의 기분은 언제나 짧고, 중독적이었다.' },
    { p: 0, t: 'immersion', s: '사람들은 환호했고, {hero}는 그 소리가 멀게 느껴졌다. {bossName}의 문이 열렸다는 말이, 귓가에서 떠나지 않았다.' },
    { p: 0, t: 'comic', s: '“문이 열렸다는데, 나 문 닫는 알바 아니야.” {hero}는 중얼거리며 어깨를 으쓱했다. {friendName}가 빵 웃었다. “그 말, 되게 멋없다?” “멋있는 게 취미라서.”' },
    { p: 0, m: 'MOD1' },
    { p: 1, s: '{friendName}가 달려와 {hero}의 상태를 살폈다. “다쳤어? 아니, 이번엔 진짜 멋있었어!” {hero}는 대답 대신 옅게 웃고, 멀리 하늘을 올려다봤다.' },
    { p: 1, t: 'cider', s: '{hero}는 손에 묻은 검은 가루를 툭 털어 내고, 사람들 쪽으로 걸어가며 외쳤다. “다음엔 더 센 놈으로 준비해 둬.”' },
    { p: 1, t: 'immersion', s: '그날 밤, {hero}는 잠시 눈을 감고 오늘의 전투를 천천히 되감아 봤다. 아직 부족했다. 적이 말한 ‘문’이 무엇인지 알아내기 전까지는.' },
    { p: 1, t: 'comic', s: '“아니, 내가 문지기는 무슨. 문 닫는 열쇠 같은 거 가져와 봐.” {hero}는 진지하게 손을 내밀었고, {friendName}는 그 손을 아무렇지 않게 툭 쳤다.' },
    { p: 2, s: '그날 밤, {hero}의 꿈속에서 희미한 문 하나가 열렸다. 문 너머에서 아주 낯익은 목소리가 들려왔다. — 「드디어, 여기까지 왔구나.」' },
    { p: 0, s: '승리는 또 한 번 {hero}의 것이었다. 그러나 그가 서 있는 자리는, 이제 시작점이 아니라 더 거대한 무엇의 문턱이었다. — 제 {ch}화 끝.' },
    { p: 2, m: 'MOD2' }
  ];

  const HJ_SUM = {
    1: '{hero}는 {school}의 {lowRole}로 깨어나 {rivalName}의 비웃음 속에서 {item}의 힘을 각성했다. {skill1} 한 방으로 모두를 침묵시켰고, 그 순간 {bossGroup}이 움직이기 시작했다.',
    2: '{hero}는 {exam2} 도중 나타난 {threat1}를 {skill1}으로 막아냈다. 현장에서 {bossGroup}의 표식을 주웠고, {friendName}가 곁에 남았다.',
    3: '{friendName}가 {bossGroup}에게 붙잡혀 {place3}으로 끌려갔고, {hero}는 봉인을 뚫고 각성했다. — {skill2}. {bossName}가 직접 나서겠다고 선언했다.',
    4: '{hero}는 {placeBig}에서 {boss}와 맞서 결전을 끝냈다. 마지막 일격은 — {skill3}. 모두가 {hero}를 인정했지만, 검은 조각은 아직 끝나지 않은 이야기를 가리키고 있었다.'
  };
  const HJ_SUM_CONT = '{hero}는 {arcPlace}에서 {arcEnemy}를 꺾었다. 그 순간 {arcSkill}이 깨어났고, 적은 {bossName}의 문이 이미 열렸다는 말을 남겼다.';

  function hjModText(modId, chapterNo, seed) {
    const arr = HJ_MOD_LINES[modId];
    if (!arr || !arr.length) return '';
    // 작품마다 시작점은 다르게, 회차마다는 번갈아 나오게 (연속 중복 방지)
    const offset = hjHash(String(seed || 0) + ':' + modId) % arr.length;
    const idx = ((chapterNo - 1) + offset) % arr.length;
    return arr[idx];
  }

  function hjLengthLimit(len) {
    if (len === 'short') return 0;
    if (len === 'long') return 2;
    return 1;
  }

  function hjCompose(blocks, ctx, work, limit, rng) {
    const out = [];
    const mods = work.mods || [];
    blocks.forEach(function (b) {
      if (b.p > limit) return;
      if (b.m) {
        if (b.m === 'MOD1' && mods.length > 0) {
          const t = hjModText(mods[0], ctx.ch, work.seed);
          if (t) out.push(hjFill(t, ctx));
        } else if (b.m === 'MOD2' && mods.length > 1) {
          const t = hjModText(mods[1], ctx.ch, work.seed);
          if (t) out.push(hjFill(t, ctx));
        }
        return;
      }
      if (b.t && b.t !== 'any' && b.t !== work.style) return;
      out.push(hjFill(b.v ? hjPick(b.v, rng) : b.s, ctx));
    });
    return out;
  }

  // 데모 모드 회차 생성 (순수 함수: DOM 접근 없음)
  function hjBuildChapter(work, n) {
    const kit = HJ_WORLDS[work.primary] || HJ_WORLDS.fantasy;
    const chCount = (work.chapters && work.chapters.length) || 0;
    const rng = hjRng(hjHash(String(work.seed || 0) + ':' + n + ':' + chCount));
    const ctx = hjMakeContext(work, n);
    let chTitle, blocks, summaryTpl;

    if (n === 1) {
      chTitle = kit.chTitles[0];
      blocks = HJ_CH1;
      summaryTpl = HJ_SUM[1];
    } else if (n === 2) {
      chTitle = kit.chTitles[1];
      blocks = HJ_CH2;
      summaryTpl = HJ_SUM[2];
    } else if (n === 3) {
      chTitle = kit.chTitles[2];
      blocks = HJ_CH3;
      summaryTpl = HJ_SUM[3];
    } else if (n === 4) {
      chTitle = kit.chTitles[3];
      blocks = HJ_CH4;
      summaryTpl = HJ_SUM[4];
    } else {
      const i = (n - 5) % kit.extraPlaces.length;
      ctx.arcPlace = kit.extraPlaces[i];
      ctx.arcEnemy = kit.extraEnemies[i];
      ctx.arcTest = kit.extraTests[i];
      ctx.arcSkill = kit.extraSkills[i];
      chTitle = kit.contTitles[(n - 5) % kit.contTitles.length];
      blocks = HJ_CONT;
      summaryTpl = HJ_SUM_CONT;
    }

    const limit = hjLengthLimit(work.length);
    const paras = hjCompose(blocks, ctx, work, limit, rng);
    return {
      n: n,
      title: chTitle,
      paragraphs: paras,
      summary: hjFill(summaryTpl, ctx)
    };
  }

  /* == DEMO-ENGINE:END == */
  // ------------------------------------------------------------------
  // 5. 저장소 · 공용 상태
  // ------------------------------------------------------------------
  const STORAGE_KEY = 'hanjul.novel.v1';
  const APP_VERSION = '1.0';

  const DEFAULT_SETTINGS = {
    mode: 'demo',            // demo | gemini | proxy
    geminiKey: '',
    model: 'gemini-2.5-flash',
    proxyUrl: '',
    proxyToken: '',
    rate: 1.0,               // TTS 기본 배속
    autoScroll: true,        // 읽는 문단 자동 스크롤
    theme: 'dark',           // dark | paper
    fontSize: 18,            // 리더 본문 글자 크기(px)
    voiceURI: '',            // 선택한 한국어 음성
    lastWorkId: ''
  };

  const state = {
    works: [],
    settings: Object.assign({}, DEFAULT_SETTINGS)
  };

  const ui = {
    tab: 'create',
    selectedTags: new Set(),
    style: 'cider',
    length: 'normal',
    workId: null,
    chIdx: 0,
    paraIdx: 0,
    generating: false,
    lastRandomIdx: -1
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.works)) {
        state.works = parsed.works.filter(function (w) { return w && typeof w === 'object' && w.id && Array.isArray(w.chapters); });
      }
      if (parsed && parsed.settings && typeof parsed.settings === 'object') {
        Object.assign(state.settings, parsed.settings);
      }
    } catch (err) {
      console.warn('[한줄소설] 저장된 데이터를 읽지 못했어요.', err);
    }
    state.settings.rate = Number(state.settings.rate) || 1.0;
    if (HJ_SPEEDS.indexOf(state.settings.rate) < 0) state.settings.rate = 1.0;
    state.settings.fontSize = Math.min(28, Math.max(14, Math.round(Number(state.settings.fontSize) || 18)));
    if (state.settings.theme !== 'paper') state.settings.theme = 'dark';
    if (['demo', 'gemini', 'proxy'].indexOf(state.settings.mode) < 0) state.settings.mode = 'demo';
    state.settings.autoScroll = state.settings.autoScroll !== false;
  }

  let saveTimer = null;
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, works: state.works, settings: state.settings }));
      return true;
    } catch (err) {
      console.warn('[한줄소설] 저장 실패', err);
      if (E.toast) toast('저장 공간이 부족해 저장하지 못했어요.');
      return false;
    }
  }
  function saveSettingsSoon() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; saveState(); }, 250);
  }

  // ------------------------------------------------------------------
  // 6. DOM 참조 · 공용 UI (토스트 · 모달 · 테마 · 탭)
  // ------------------------------------------------------------------
  const E = {};

  function grabEls(ids) {
    ids.forEach(function (id) {
      const key = id.replace(/-([a-z0-9])/g, function (m, c) { return c.toUpperCase(); });
      E[key] = document.getElementById(id);
    });
  }

  const DOM_IDS = [
    'brand-btn', 'mode-badge', 'theme-toggle', 'main',
    'view-create', 'view-reader', 'view-library', 'view-settings',
    'create-form', 'tag-chips', 'btn-random-theme', 'premise-input', 'premise-count', 'example-cards',
    'length-hint', 'length-seg', 'style-hint', 'style-seg', 'hero-input', 'btn-generate', 'create-mode-note',
    'reader-empty', 'reader-article', 'reader-back', 'chapter-pill', 'font-dec', 'font-inc', 'reader-theme',
    'reader-tags', 'reader-title', 'reader-premise', 'reader-brief', 'brief-body',
    'ch-label', 'ch-title', 'story', 'end-label', 'btn-next-chapter', 'btn-export-txt', 'btn-go-library', 'end-note',
    'library-count', 'library-list', 'library-empty',
    'mode-cards', 'gemini-fields', 'gemini-key', 'key-show', 'gemini-model',
    'proxy-fields', 'proxy-url', 'proxy-token', 'btn-test-connection', 'test-result',
    'setting-rate', 'setting-autoscroll', 'setting-theme-seg', 'data-info', 'btn-reset-all',
    'player', 'pp-fill', 'tts-prev', 'tts-play', 'tts-next', 'tts-stop', 'tts-para', 'tts-status',
    'speed-row', 'voice-select', 'tabbar',
    'gen-overlay', 'gen-title', 'gen-step', 'gen-tip',
    'modal', 'modal-title', 'modal-message', 'modal-detail', 'modal-actions',
    'toast'
  ];

  const sleep = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };

  // ----- toast -----
  let toastTimer = null;
  function toast(msg, ms) {
    if (!E.toast) return;
    E.toast.textContent = String(msg);
    E.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { E.toast.hidden = true; toastTimer = null; }, ms || 2400);
  }

  // ----- modal -----
  let modalResolve = null;
  function showModal(opts) {
    return new Promise(function (resolve) {
      modalResolve = resolve;
      E.modalTitle.textContent = opts.title || '';
      E.modalMessage.textContent = opts.message || '';
      if (opts.detail) { E.modalDetail.textContent = String(opts.detail); E.modalDetail.hidden = false; }
      else { E.modalDetail.textContent = ''; E.modalDetail.hidden = true; }
      E.modalActions.innerHTML = '';
      const actions = (opts.actions && opts.actions.length) ? opts.actions : [{ label: '확인', value: 'ok', kind: 'primary' }];
      actions.forEach(function (a) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = a.label;
        b.className = a.kind || 'ghost';
        b.addEventListener('click', function () { closeModal(a.value); });
        E.modalActions.appendChild(b);
      });
      E.modal.hidden = false;
      const first = E.modalActions.querySelector('button.primary') || E.modalActions.querySelector('button');
      if (first) setTimeout(function () { try { first.focus(); } catch (err) {} }, 30);
    });
  }
  function closeModal(value) {
    if (!E.modal) return;
    E.modal.hidden = true;
    const r = modalResolve;
    modalResolve = null;
    if (r) r(value);
  }
  function confirmDialog(opts) {
    return showModal({
      title: opts.title,
      message: opts.message,
      actions: [
        { label: opts.okLabel || '확인', value: 'ok', kind: opts.danger ? 'danger' : 'primary' },
        { label: opts.cancelLabel || '취소', value: 'cancel', kind: 'ghost' }
      ]
    }).then(function (v) { return v === 'ok'; });
  }

  // ----- theme -----
  function applyTheme() {
    const theme = state.settings.theme === 'paper' ? 'paper' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'paper' ? '#f1e8d6' : '#15130f');
    const icon = theme === 'paper' ? '☀️' : '🌙';
    if (E.themeToggle) E.themeToggle.textContent = icon;
    if (E.readerTheme) E.readerTheme.textContent = icon;
    const seg = document.querySelectorAll('#setting-theme-seg .seg-btn');
    Array.prototype.forEach.call(seg, function (b) {
      b.classList.toggle('is-on', b.getAttribute('data-theme-opt') === theme);
    });
  }
  function setTheme(theme) {
    state.settings.theme = theme === 'paper' ? 'paper' : 'dark';
    applyTheme();
    saveState();
  }
  function toggleTheme() {
    setTheme(state.settings.theme === 'paper' ? 'dark' : 'paper');
  }

  // ----- font size -----
  function applyFontSize() {
    document.documentElement.style.setProperty('--reader-size', state.settings.fontSize + 'px');
  }
  function setFontSize(next) {
    const v = Math.min(28, Math.max(14, Math.round(Number(next) || 18)));
    state.settings.fontSize = v;
    applyFontSize();
    saveState();
    toast('글자 크기 ' + v + 'px');
  }

  // ----- tab navigation -----
  const TAB_NAMES = ['create', 'reader', 'library', 'settings'];
  function switchTab(tab) {
    if (TAB_NAMES.indexOf(tab) < 0) tab = 'create';
    if (ui.tab === 'reader' && tab !== 'reader') stopTts(true);
    ui.tab = tab;
    TAB_NAMES.forEach(function (n) {
      const v = E['view' + n.charAt(0).toUpperCase() + n.slice(1)];
      if (v) v.classList.toggle('is-active', n === tab);
    });
    const navs = document.querySelectorAll('#tabbar .nav-btn');
    Array.prototype.forEach.call(navs, function (b) {
      const on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (tab === 'reader') {
      renderReader(false);
      E.player.hidden = !currentChapter();
    } else {
      E.player.hidden = true;
    }
    if (tab === 'library') renderLibrary();
    if (tab === 'settings') renderSettings();
    window.scrollTo(0, 0);
  }

  // ----- generating overlay -----
  let genTimer = null;
  let genSteps = [];
  let genStepIdx = 0;
  const GEN_TIPS = [
    '잠시만 기다려 주세요. 창을 닫지 마세요.',
    '마음에 들면 리더 화면에서 다음 화를 이어 쓸 수 있어요.',
    '오디오북처럼 귀로도 들을 수 있어요 — 재생 버튼을 눌러 보세요.',
    '중요한 소설은 서재에서 TXT로 저장해 두세요.'
  ];

  function showGenOverlay(title, steps, tip) {
    clearInterval(genTimer);
    genSteps = steps && steps.length ? steps : ['집필 중…'];
    genStepIdx = 0;
    E.genTitle.textContent = title || '소설을 쓰고 있어요…';
    E.genStep.textContent = genSteps[0];
    E.genTip.textContent = tip || GEN_TIPS[Math.floor(Math.random() * GEN_TIPS.length)];
    E.genOverlay.hidden = false;
    genTimer = setInterval(function () {
      genStepIdx = Math.min(genStepIdx + 1, genSteps.length - 1);
      E.genStep.textContent = genSteps[genStepIdx];
    }, 900);
  }
  function hideGenOverlay() {
    clearInterval(genTimer);
    genTimer = null;
    E.genOverlay.hidden = true;
  }
  // ------------------------------------------------------------------
  // 8. 만들기 화면 UI
  // ------------------------------------------------------------------
  const MODE_INFO = {
    demo: { label: '🎭 데모', title: '데모 모드' },
    gemini: { label: '✨ Gemini', title: 'Gemini API 직접 연결' },
    proxy: { label: '🛡️ 프록시', title: '프록시 서버' }
  };

  function updateModeBadge() {
    const m = state.settings.mode;
    E.modeBadge.textContent = (MODE_INFO[m] || MODE_INFO.demo).label;
    if (m === 'gemini') {
      E.createModeNote.innerHTML = '지금은 <b>Gemini API 직접 연결</b> 모드예요 — 무료 키로 진짜 AI가 집필해요. <button type="button" class="link-btn" data-goto="settings">설정 열기</button>';
    } else if (m === 'proxy') {
      E.createModeNote.innerHTML = '지금은 <b>프록시 서버</b> 모드예요 — 프록시를 통해 진짜 AI가 집필해요. <button type="button" class="link-btn" data-goto="settings">설정 열기</button>';
    } else {
      E.createModeNote.innerHTML = '지금은 <b>데모 모드</b>예요 — 키 없이도 바로 쓸 수 있어요. <button type="button" class="link-btn" data-goto="settings">진짜 AI 연결하기</button>';
    }
  }

  function renderTagChips() {
    E.tagChips.innerHTML = '';
    HJ_TAGS.forEach(function (t) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tag-chip';
      b.setAttribute('data-tag', t.id);
      b.setAttribute('aria-pressed', ui.selectedTags.has(t.id) ? 'true' : 'false');
      const em = document.createElement('span');
      em.className = 'chip-emoji';
      em.textContent = t.emoji;
      em.setAttribute('aria-hidden', 'true');
      const lb = document.createElement('span');
      lb.textContent = t.label;
      b.appendChild(em);
      b.appendChild(lb);
      b.addEventListener('click', function () {
        if (ui.selectedTags.has(t.id)) ui.selectedTags.delete(t.id);
        else ui.selectedTags.add(t.id);
        b.setAttribute('aria-pressed', ui.selectedTags.has(t.id) ? 'true' : 'false');
      });
      E.tagChips.appendChild(b);
    });
  }

  function syncTagChips() {
    const chips = document.querySelectorAll('#tag-chips .tag-chip');
    Array.prototype.forEach.call(chips, function (b) {
      const on = ui.selectedTags.has(b.getAttribute('data-tag'));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function renderSeg(root, options, current, onSelect) {
    root.innerHTML = '';
    options.forEach(function (o) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn' + (o.id === current ? ' is-on' : '');
      b.setAttribute('data-id', o.id);
      b.setAttribute('aria-pressed', o.id === current ? 'true' : 'false');
      b.textContent = o.label;
      b.addEventListener('click', function () { onSelect(o.id); });
      root.appendChild(b);
    });
  }

  function markSeg(root, id) {
    const btns = root.querySelectorAll('.seg-btn');
    Array.prototype.forEach.call(btns, function (b) {
      const on = b.getAttribute('data-id') === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function updateLengthHint() {
    const l = HJ_LENGTHS.find(function (x) { return x.id === ui.length; }) || HJ_LENGTHS[1];
    E.lengthHint.textContent = l.label + ' · ' + l.hint;
  }
  function updateStyleHint() {
    const s = HJ_STYLES.find(function (x) { return x.id === ui.style; }) || HJ_STYLES[0];
    E.styleHint.textContent = s.hint;
  }
  function updatePremiseCount() {
    E.premiseCount.textContent = E.premiseInput.value.length + ' / 160';
  }

  function renderExamples() {
    E.exampleCards.innerHTML = '';
    HJ_EXAMPLES.forEach(function (ex) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'example-card';
      const em = document.createElement('span');
      em.className = 'example-emoji';
      em.textContent = ex.emoji;
      em.setAttribute('aria-hidden', 'true');
      const tx = document.createElement('span');
      tx.className = 'example-text';
      const tt = document.createElement('span');
      tt.className = 'example-title';
      tt.textContent = ex.title;
      const ln = document.createElement('span');
      ln.className = 'example-line';
      ln.textContent = ex.text;
      tx.appendChild(tt);
      tx.appendChild(ln);
      b.appendChild(em);
      b.appendChild(tx);
      b.addEventListener('click', function () { applyPreset(ex, '예시를 채웠어요 — “✨ 1화 만들기”를 누르면 바로 시작!'); });
      E.exampleCards.appendChild(b);
    });
  }

  function applyPreset(preset, message) {
    ui.selectedTags = new Set(preset.tags || []);
    ui.style = preset.style || 'cider';
    if (preset.length) ui.length = preset.length;
    E.premiseInput.value = preset.text || '';
    updatePremiseCount();
    syncTagChips();
    markSeg(E.lengthSeg, ui.length);
    updateLengthHint();
    markSeg(E.styleSeg, ui.style);
    updateStyleHint();
    if (message) toast(message);
    setTimeout(function () {
      if (E.btnGenerate && E.btnGenerate.scrollIntoView) {
        E.btnGenerate.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
  }

  function pickRandomTheme() {
    const list = HJ_RANDOM_THEMES;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === ui.lastRandomIdx) i = (i + 1) % list.length;
    ui.lastRandomIdx = i;
    const t = list[i];
    applyPreset({ text: t.text, tags: t.tags, style: t.style, length: ui.length }, '🎲 랜덤 테마를 던졌어요!');
  }

  function initCreateView() {
    renderTagChips();
    renderSeg(E.lengthSeg, HJ_LENGTHS.map(function (l) { return { id: l.id, label: l.label }; }), ui.length, function (id) {
      ui.length = id;
      markSeg(E.lengthSeg, id);
      updateLengthHint();
    });
    renderSeg(E.styleSeg, HJ_STYLES.map(function (s) { return { id: s.id, label: s.label }; }), ui.style, function (id) {
      ui.style = id;
      markSeg(E.styleSeg, id);
      updateStyleHint();
    });
    updateLengthHint();
    updateStyleHint();
    renderExamples();
    E.premiseInput.addEventListener('input', updatePremiseCount);
    E.btnRandomTheme.addEventListener('click', pickRandomTheme);
    E.createForm.addEventListener('submit', handleCreateSubmit);
    E.btnGenerate.addEventListener('click', function (ev) {
      // form submit 버튼이 아닌 경우에도 동작하도록 (type=submit 이므로 기본 submit 사용)
    });
    updatePremiseCount();
    updateModeBadge();
  }

  function afterNewWorkFormReset() {
    ui.selectedTags = new Set();
    syncTagChips();
    E.premiseInput.value = '';
    E.heroInput.value = '';
    updatePremiseCount();
  }

  // ------------------------------------------------------------------
  // 9. AI 생성 (Gemini 직접 / 프록시) + 프롬프트
  // ------------------------------------------------------------------
  const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  function hjApiError(message, detail) {
    const err = new Error(message);
    err.friendly = true;
    err.detail = detail || '';
    return err;
  }

  function describeError(err) {
    if (err && err.friendly) return { message: err.message, detail: err.detail || '' };
    const msg = String((err && err.message) || err || '알 수 없는 오류');
    if (/Failed to fetch|NetworkError|Load failed|network/i.test(msg)) {
      return { message: '네트워크에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.', detail: msg };
    }
    return { message: '소설을 쓰는 중에 문제가 생겼어요. 다시 시도해 주세요.', detail: msg };
  }

  function buildGeminiBody(prompt, opts) {
    const gc = {
      temperature: (opts && typeof opts.temperature === 'number') ? opts.temperature : 0.95,
      topP: 0.95,
      maxOutputTokens: (opts && opts.maxTokens) ? opts.maxTokens : 8192
    };
    if (!opts || opts.json !== false) gc.responseMimeType = 'application/json';
    return { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: gc };
  }

  function modelSupportsThinkingOff(model) {
    return /^gemini-2\.5-flash(?!-lite)/.test(String(model || '').toLowerCase());
  }

  async function safeJson(res) {
    try { return await res.json(); } catch (err) { return null; }
  }

  function mapHttpError(status, data, who) {
    const apiMsg = (data && data.error && typeof data.error === 'object' && data.error.message) ? data.error.message : '';
    const apiStatus = (data && data.error && typeof data.error === 'object' && data.error.status) ? data.error.status : '';
    let msg;
    if (status === 400) {
      if (/api key|api_key|key not valid|invalid api/i.test(apiMsg)) msg = 'API 키가 올바르지 않아요. 설정에서 키를 다시 확인해 주세요.';
      else if (/model/i.test(apiMsg)) msg = '모델 이름을 찾을 수 없어요. 설정에서 모델을 gemini-2.5-flash 로 바꿔 보세요.';
      else msg = '요청이 거부됐어요(400). 키와 모델 이름을 확인해 주세요.';
    } else if (status === 401 || status === 403) {
      msg = '이 키로는 호출할 수 없어요(권한 오류). 키를 새로 발급받았는지 확인해 주세요.';
    } else if (status === 404) {
      msg = '모델을 찾을 수 없어요. 설정에서 모델 이름을 gemini-2.5-flash 로 바꿔 보세요.';
    } else if (status === 429) {
      msg = '무료 사용 한도를 넘었어요. 1~2분 뒤 다시 시도하거나, “데모 모드로 대신 쓰기”를 눌러 이어 보세요.';
    } else if (status >= 500) {
      msg = 'AI 서버가 잠시 바빠요. 잠시 후 다시 시도해 주세요.';
    } else {
      msg = (who === 'proxy' ? '프록시 서버가 오류를 돌려줬어요' : 'AI 서버가 오류를 돌려줬어요') + ' (HTTP ' + status + ').';
    }
    const detail = [];
    if (status) detail.push('HTTP ' + status);
    if (apiStatus) detail.push(apiStatus);
    if (apiMsg) detail.push(apiMsg.slice(0, 300));
    return hjApiError(msg, detail.join(' · '));
  }

  function extractGeminiText(data) {
    const cand = data && data.candidates && data.candidates[0];
    if (!cand) {
      const block = data && data.promptFeedback && data.promptFeedback.blockReason;
      if (block) throw hjApiError('안전 정책에 의해 요청이 차단됐어요. 테마를 조금 바꿔 다시 시도해 주세요.', 'blockReason: ' + block);
      throw hjApiError('AI가 빈 응답을 보냈어요. 다시 시도해 주세요.', '');
    }
    const fr = cand.finishReason || 'STOP';
    if (fr === 'SAFETY' || fr === 'PROHIBITED_CONTENT' || fr === 'BLOCKLIST') {
      throw hjApiError('안전 정책에 걸려 본문이 만들어지지 않았어요. 테마나 표현을 조금 바꿔 다시 시도해 주세요.', 'finishReason: ' + fr);
    }
    const parts = (cand.content && cand.content.parts) || [];
    const text = parts.map(function (p) { return p.text || ''; }).join('');
    if (!text.trim()) {
      if (fr === 'MAX_TOKENS') throw hjApiError('본문이 길어 응답이 중간에 잘렸어요. 분량을 “짧게”로 바꾸거나 다시 시도해 주세요.', 'finishReason: MAX_TOKENS');
      throw hjApiError('AI가 빈 응답을 보냈어요. 다시 시도해 주세요.', 'finishReason: ' + fr);
    }
    return { text: text, finishReason: fr };
  }

  async function callGeminiDirect(prompt, opts) {
    const s = state.settings;
    const key = String(s.geminiKey || '').trim();
    if (!key) throw hjApiError('Gemini API 키가 비어 있어요. 설정에서 키를 입력하거나, 생성 방식을 “데모 모드”로 바꿔 주세요.', '');
    const model = String(s.model || 'gemini-2.5-flash').trim() || 'gemini-2.5-flash';
    const url = GEMINI_BASE + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    const body = buildGeminiBody(prompt, opts);
    if (modelSupportsThinkingOff(model) && !(opts && opts.thinking === false)) {
      body.generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    const doFetch = async function () {
      let res;
      try {
        res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      } catch (err) {
        throw hjApiError('네트워크에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.', String((err && err.message) || err));
      }
      const data = await safeJson(res);
      return { res: res, data: data };
    };
    let out = await doFetch();
    if (!out.res.ok && out.res.status === 400 && body.generationConfig.thinkingConfig) {
      const m = (out.data && out.data.error && out.data.error.message) || '';
      if (/think|unknown name|invalid/i.test(m)) {
        delete body.generationConfig.thinkingConfig;
        out = await doFetch();
      }
    }
    if (!out.res.ok) throw mapHttpError(out.res.status, out.data, 'gemini');
    return extractGeminiText(out.data);
  }

  async function callProxy(prompt, opts) {
    const s = state.settings;
    const url = String(s.proxyUrl || '').trim();
    if (!url) throw hjApiError('프록시 서버 URL이 비어 있어요. 설정에서 Worker 주소를 입력하거나, 생성 방식을 “데모 모드”로 바꿔 주세요.', '');
    const headers = { 'Content-Type': 'application/json' };
    const token = String(s.proxyToken || '').trim();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const payload = {
      prompt: prompt,
      maxTokens: (opts && opts.maxTokens) ? opts.maxTokens : 8192,
      temperature: (opts && typeof opts.temperature === 'number') ? opts.temperature : 0.95,
      json: !(opts && opts.json === false)
    };
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(payload) });
    } catch (err) {
      throw hjApiError('프록시 서버에 연결하지 못했어요. 주소가 맞는지, 인터넷이 되는지 확인해 주세요.', String((err && err.message) || err));
    }
    const data = await safeJson(res);
    if (!res.ok) {
      if (data && data.error) {
        if (typeof data.error === 'string') throw hjApiError(data.error, 'HTTP ' + res.status + ' · ' + url);
        const st = (data.error.code && data.error.code !== res.status) ? data.error.code : res.status;
        throw mapHttpError(st, data, 'proxy');
      }
      throw hjApiError('프록시 서버가 응답하지 않았어요 (HTTP ' + res.status + '). Worker 주소와 배포 상태를 확인해 주세요.', url);
    }
    if (!data || typeof data.text !== 'string' || !data.text.trim()) {
      throw hjApiError('프록시가 빈 응답을 돌려줬어요. Worker에 최신 gemini-proxy.js 코드가 들어갔는지 확인해 주세요.', '');
    }
    return { text: data.text, finishReason: data.finishReason || 'STOP' };
  }

  function parseJsonLoose(text) {
    let t = String(text || '').trim();
    t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try { return JSON.parse(t); } catch (err) { /* 아래에서 한 번 더 시도 */ }
    const s = t.indexOf('{');
    const e = t.lastIndexOf('}');
    if (s >= 0 && e > s) {
      try { return JSON.parse(t.slice(s, e + 1)); } catch (err2) { /* 실패 */ }
    }
    throw new Error('not-json');
  }

  function cleanLine(v, max) {
    let s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
    s = s.replace(/^[\s"'“”‘’「」]+/, '').replace(/[\s"'“”‘’「」]+$/, '').trim();
    if (max && s.length > max) s = s.slice(0, max).trim();
    return s;
  }

  function autoSummaryFromParas(paras) {
    const joined = paras.join(' ');
    return joined.length > 140 ? joined.slice(0, 140).trim() + '…' : joined;
  }

  function normalizeAiChapter(data, n) {
    const rawParas = Array.isArray(data.paragraphs)
      ? data.paragraphs
      : (typeof data.paragraphs === 'string' ? data.paragraphs.split(/\n+/).filter(Boolean) : []);
    const paras = rawParas.map(function (p) {
      return String(p == null ? '' : p).replace(/^\s*(?:\d+[\.\)]\s*|[-•*]\s*|#+\s*)/, '').trim();
    }).filter(function (p) { return p.length > 0; }).slice(0, 26);
    if (paras.length < 3) {
      throw hjApiError('AI가 본문을 충분히 쓰지 못했어요. 다시 시도하거나 분량을 바꿔 보세요.', 'paragraphs: ' + paras.length);
    }
    return {
      n: n,
      title: cleanLine(data.chapterTitle, 30) || ('이야기 ' + n),
      paragraphs: paras,
      summary: cleanLine(data.summary, 400) || autoSummaryFromParas(paras),
      workTitle: cleanLine(data.title, 40),
      world: cleanLine(data.world, 120),
      hero: cleanLine(data.hero, 120)
    };
  }

  function buildNovelPrompt(work, n) {
    const styleMeta = HJ_STYLES.find(function (s) { return s.id === work.style; }) || HJ_STYLES[0];
    const lenMeta = HJ_LENGTHS.find(function (l) { return l.id === work.length; }) || HJ_LENGTHS[1];
    const tagIds = (work.tags && work.tags.length) ? work.tags.slice() : [work.primary];
    if (work.primary && tagIds.indexOf(work.primary) < 0) tagIds.unshift(work.primary);
    const tagText = tagIds.map(hjLabel).join(', ');
    const hero = work.heroName || '';
    const L = [];
    L.push('너는 한국 웹소설 플랫폼 상위권 작가다. 아래 조건에 맞춰 한국어 웹소설 원고를 쓴다.');
    L.push('');
    L.push('[작품 정보]');
    if (n === 1) L.push('- 제목: 아직 없음 — 네가 멋있게 지어라 (10자 내외)');
    else L.push('- 제목: ' + work.title);
    L.push('- 장르/테마: ' + tagText);
    L.push('- 한 줄 테마: ' + (work.premise || ''));
    L.push('- 주인공 이름: ' + (hero ? hero + ' (이 이름으로 고정)' : '정하지 않았으니 한국 이름으로 적절히 지어라'));
    L.push('- 문체: ' + styleMeta.label + ' — ' + styleMeta.ai);
    L.push('- 분량: 문단 ' + lenMeta.paras + ', 문단당 3~5문장, 공백 포함 총 ' + lenMeta.chars + ' 내외');
    L.push('');
    if (n === 1) {
      L.push('[제1화 지시]');
      L.push('- 테마의 한 줄이 실제 상황이 되는 순간부터 시작한다. 주인공이 이 세계(또는 상황)를 깨닫고, 첫 위기와 도전을 거쳐, 각성(또는 반전)과 통쾌한 첫 승리를 보여 주고, 다음 화를 부르는 인물이나 복선으로 끝낸다.');
      L.push('- 세계관과 주인공 소개는 설명이 아니라 장면과 대사로 보여 준다.');
      L.push('- ' + (hero ? '주인공 이름은 반드시 “' + hero + '”로 쓴다.' : '주인공 이름은 한글로 지어 일관되게 쓴다.'));
    } else {
      L.push('[지금까지의 이야기]');
      L.push('- 세계관: ' + (work.world || '—'));
      L.push('- 주인공: ' + (work.hero || work.heroName || '—'));
      L.push('- 회차별 줄거리:');
      (work.chapters || []).forEach(function (ch) {
        L.push('  제' + ch.n + '화 「' + (ch.title || '') + '」: ' + (ch.summary || ''));
      });
      L.push('');
      L.push('[제' + n + '화 지시]');
      L.push('- 앞 화의 사건·인물·복선을 자연스럽게 이어받아 “새로운” 전개를 쓴다. 앞 화와 같은 패턴이나 같은 승부 방식을 반복하지 않는다.');
      L.push('- 앞 화의 마지막 훅(위협·선언·수수께끼)을 실제 사건으로 발전시킨다.');
      L.push('- ' + (hero || '주인공') + '의 성장과 통쾌한 순간을 보여 주고, 더 큰 위협이나 반전으로 다음 화를 부르는 훅으로 끝낸다.');
      L.push('- 이번 화는 제' + n + '화이며, 앞 화와 분명히 다른 장소·상대·사건을 쓴다.');
    }
    L.push('');
    L.push('[문체 규칙]');
    L.push('1. 읽기 쉬운 한국어 웹소설 문체. 문장은 짧고 리듬감 있게, 설명보다 장면과 대사 우선.');
    L.push('2. 문단 하나는 완결된 산문 3~5문장. 문단 사이는 줄바꿈. 문단 번호, 제목, 마크다운, 이모지, 해설·주석 금지.');
    L.push('3. 대사는 “ ” 로, 속마음은 「 」 로 표시한다.');
    L.push('4. 잔혹·선정적 묘사는 과하지 않게. 실제 인물 비방, 미성년자 성적 묘사 금지.');
    L.push('5. 분량을 지키고, 마지막 문단까지 완결된 문장으로 끝낸다.');
    L.push('');
    if (n === 1) {
      L.push('[출력 형식] 다른 말 없이 아래 키를 가진 JSON 객체 하나만 출력한다.');
      L.push('{"title":"작품 제목(10자 내외)","world":"세계관 한 줄 요약(60자 내외)","hero":"주인공 한 줄 소개(60자 내외, 이름 — 설명)","chapterTitle":"1화 부제(12자 내외)","paragraphs":["문단1","문단2","..."],"summary":"1화 줄거리 2문장"}');
    } else {
      L.push('[출력 형식] 다른 말 없이 아래 키를 가진 JSON 객체 하나만 출력한다.');
      L.push('{"chapterTitle":"제' + n + '화 부제(12자 내외)","paragraphs":["문단1","문단2","..."],"summary":"지금까지의 누적 줄거리 3문장 이내"}');
    }
    return { prompt: L.join('\n'), maxTokens: lenMeta.maxTokens || 8192 };
  }

  // 회차 생성 진입점 (데모/AI 공통 반환 형태: {n, title, paragraphs, summary, workTitle?, world?, hero?})
  async function generateChapterFor(work, n, mode) {
    const m = mode || state.settings.mode || 'demo';
    if (m === 'demo') {
      await sleep(520 + Math.random() * 340);
      return hjBuildChapter(work, n);
    }
    const built = buildNovelPrompt(work, n);
    const opts = { maxTokens: built.maxTokens, temperature: 0.95, json: true };
    let out;
    if (m === 'proxy') out = await callProxy(built.prompt, opts);
    else out = await callGeminiDirect(built.prompt, opts);
    let data;
    try {
      data = parseJsonLoose(out.text);
    } catch (err) {
      if (out.finishReason === 'MAX_TOKENS') throw hjApiError('본문이 길어 응답이 중간에 잘렸어요. 분량을 “짧게”로 바꾸거나 다시 시도해 주세요.', 'finishReason: MAX_TOKENS');
      throw hjApiError('AI 응답을 해석하지 못했어요. 다시 시도해 주세요.', String(out.text || '').slice(0, 200));
    }
    if (!data || typeof data !== 'object') throw hjApiError('AI 응답 형식이 올바르지 않아요. 다시 시도해 주세요.', '');
    return normalizeAiChapter(data, n);
  }

  // ------------------------------------------------------------------
  // 10. 생성 흐름 (만들기 · 다음 화 · 오류 처리 · 데모 대체)
  // ------------------------------------------------------------------
  function stepsFor(mode, isNewWork, n) {
    if (mode === 'demo') {
      return isNewWork
        ? ['테마를 읽는 중…', '세계관을 설계하는 중…', '주인공을 깨우는 중…', '1화를 집필하는 중…', '마지막 문장을 다듬는 중…']
        : ['앞 화를 되새기는 중…', '다음 전개를 고르는 중…', '제 ' + n + '화를 집필하는 중…', '문장을 다듬는 중…'];
    }
    return isNewWork
      ? ['AI에게 테마를 전하는 중…', 'AI가 세계관을 설계하는 중…', 'AI가 1화를 집필하는 중… (10~30초 걸려요)']
      : ['앞 화 줄거리를 정리하는 중…', 'AI에게 이어 쓰기를 부탁하는 중…', 'AI가 제 ' + n + '화를 집필하는 중… (10~30초 걸려요)'];
  }

  function setGenerateBusy(busy) {
    if (E.btnGenerate) {
      E.btnGenerate.disabled = !!busy;
      E.btnGenerate.classList.toggle('is-busy', !!busy);
      E.btnGenerate.textContent = busy ? '🪶 쓰고 있어요…' : '✨ 1화 만들기';
    }
    if (E.btnNextChapter) {
      E.btnNextChapter.disabled = !!busy;
      E.btnNextChapter.classList.toggle('is-busy', !!busy);
    }
  }

  function appendChapterToWork(work, n, ch, mode, isNewWork) {
    if (isNewWork && mode !== 'demo') {
      if (ch.workTitle) work.title = ch.workTitle;
      if (ch.world) work.world = ch.world;
      if (ch.hero) work.hero = ch.hero;
    }
    const iso = new Date().toISOString();
    work.mode = mode;
    work.chapters.push({
      n: n,
      title: ch.title || ('이야기 ' + n),
      paragraphs: ch.paragraphs,
      summary: ch.summary || '',
      mode: mode,
      createdAt: iso
    });
    work.updatedAt = iso;
  }

  async function handleCreateSubmit(ev) {
    if (ev) ev.preventDefault();
    if (ui.generating) return;
    const tags = Array.from(ui.selectedTags);
    const premise = E.premiseInput.value.trim();
    const heroName = E.heroInput.value.trim();
    if (!tags.length && !premise) {
      toast('장르를 하나 고르거나, 한 줄 테마를 적어 주세요.');
      E.premiseInput.focus();
      return;
    }
    const draft = hjBuildDraft({ tags: tags, premise: premise, style: ui.style, length: ui.length, heroName: heroName }, Date.now());
    draft.mode = state.settings.mode;
    await runGeneration({ work: draft, n: 1, isNewWork: true });
  }

  async function runGeneration(params) {
    const work = params.work;
    const n = params.n;
    const isNewWork = !!params.isNewWork;
    if (ui.generating) return;
    ui.generating = true;
    setGenerateBusy(true);
    stopTts(true);
    const mode = state.settings.mode || 'demo';
    showGenOverlay(isNewWork ? '1화를 쓰고 있어요…' : '제 ' + n + '화를 쓰고 있어요…', stepsFor(mode, isNewWork, n), isNewWork ? GEN_TIPS[0] : GEN_TIPS[1]);
    try {
      const ch = await generateChapterFor(work, n, mode);
      appendChapterToWork(work, n, ch, mode, isNewWork);
      if (isNewWork) state.works.unshift(work);
      state.settings.lastWorkId = work.id;
      saveState();
      hideGenOverlay();
      ui.generating = false;
      setGenerateBusy(false);
      if (isNewWork) {
        afterNewWorkFormReset();
        openReader(work.id, 0);
        switchTab('reader');
        toast(mode === 'demo' ? '1화 완성! 내 서재에 저장했어요 ✨' : 'AI가 1화를 썼어요 ✨');
      } else {
        ui.chIdx = work.chapters.length - 1;
        ui.paraIdx = 0;
        renderReader(false);
        stopTts(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast('제 ' + n + '화 완성! ✨');
      }
    } catch (err) {
      hideGenOverlay();
      ui.generating = false;
      setGenerateBusy(false);
      console.warn('[한줄소설] 생성 실패', err);
      await handleGenerationError(err, work, n, isNewWork, mode);
    }
  }

  async function handleGenerationError(err, work, n, isNewWork, mode) {
    const info = describeError(err);
    const choice = await showModal({
      title: '소설을 쓰지 못했어요',
      message: info.message,
      detail: info.detail,
      actions: [
        { label: '🔁 다시 시도', value: 'retry', kind: 'primary' },
        { label: '🎭 데모 모드로 대신 쓰기 (무료)', value: 'demo', kind: 'ghost' },
        { label: isNewWork ? '✏️ 입력으로 돌아가기' : '닫기', value: 'cancel', kind: 'ghost' }
      ]
    });
    if (choice === 'retry') {
      runGeneration({ work: work, n: n, isNewWork: isNewWork });
      return;
    }
    if (choice !== 'demo') return;
    if (ui.generating) return;
    ui.generating = true;
    setGenerateBusy(true);
    showGenOverlay(isNewWork ? '1화를 쓰고 있어요…' : '제 ' + n + '화를 쓰고 있어요…', stepsFor('demo', isNewWork, n), '데모 모드로 대신 쓰고 있어요.');
    try {
      await sleep(700);
      const ch = hjBuildChapter(work, n);
      appendChapterToWork(work, n, ch, 'demo', isNewWork);
      if (isNewWork) state.works.unshift(work);
      state.settings.lastWorkId = work.id;
      saveState();
      hideGenOverlay();
      ui.generating = false;
      setGenerateBusy(false);
      if (isNewWork) {
        afterNewWorkFormReset();
        openReader(work.id, 0);
        switchTab('reader');
        toast('데모 모드로 1화를 완성했어요 ✨');
      } else {
        ui.chIdx = work.chapters.length - 1;
        ui.paraIdx = 0;
        renderReader(false);
        stopTts(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast('데모 모드로 제 ' + n + '화를 완성했어요 ✨');
      }
    } catch (e2) {
      hideGenOverlay();
      ui.generating = false;
      setGenerateBusy(false);
      toast('데모 생성에 실패했어요: ' + String((e2 && e2.message) || e2));
    }
  }

  function handleNextChapter() {
    const work = currentWork();
    const ch = currentChapter();
    if (!work || !ch || ui.generating) return;
    if (ui.chIdx < work.chapters.length - 1) {
      stopTts(true);
      openReader(work.id, ui.chIdx + 1);
      window.scrollTo(0, 0);
      return;
    }
    runGeneration({ work: work, n: ch.n + 1, isNewWork: false });
  }
  // ------------------------------------------------------------------
  // 11. 리더 화면
  // ------------------------------------------------------------------
  function currentWork() {
    if (!ui.workId) return null;
    return state.works.find(function (w) { return w.id === ui.workId; }) || null;
  }

  function currentChapter() {
    const w = currentWork();
    if (!w || !w.chapters || !w.chapters.length) return null;
    const idx = Math.max(0, Math.min(ui.chIdx, w.chapters.length - 1));
    return w.chapters[idx] || null;
  }

  function openReader(workId, chIdx) {
    const w = state.works.find(function (x) { return x.id === workId; });
    if (!w || !w.chapters || !w.chapters.length) return;
    stopTts();
    ui.workId = workId;
    const idx = (chIdx == null) ? w.chapters.length - 1 : chIdx;
    ui.chIdx = Math.max(0, Math.min(idx, w.chapters.length - 1));
    ui.paraIdx = 0;
    state.settings.lastWorkId = workId;
    saveState();
    renderReader(false);
  }

  function renderBrief(w, ch) {
    const body = E.briefBody;
    body.innerHTML = '';
    const rows = [];
    if (w.hero) rows.push(['주인공', w.hero]);
    if (w.world) rows.push(['세계관', w.world]);
    const st = HJ_STYLES.find(function (s) { return s.id === w.style; });
    const ln = HJ_LENGTHS.find(function (l) { return l.id === w.length; });
    if (st) rows.push(['문체', st.label]);
    if (ln) rows.push(['분량', ln.label + ' · ' + ln.hint]);
    rows.forEach(function (r) {
      const row = document.createElement('div');
      row.className = 'brief-row';
      const lab = document.createElement('span');
      lab.className = 'brief-label';
      lab.textContent = r[0];
      const val = document.createElement('span');
      val.className = 'brief-val';
      val.textContent = r[1];
      row.appendChild(lab);
      row.appendChild(val);
      body.appendChild(row);
    });

    const prevChs = (w.chapters || []).filter(function (c) { return c.n < ch.n; });
    if (!prevChs.length) {
      const hint = document.createElement('p');
      hint.className = 'brief-summary';
      hint.textContent = '첫 화예요. 앞 화 줄거리는 다음 화를 쓰면 여기에 쌓여요.';
      body.appendChild(hint);
    } else {
      prevChs.forEach(function (c) {
        const p = document.createElement('p');
        p.className = 'brief-summary';
        const b = document.createElement('b');
        b.textContent = '제' + c.n + '화';
        p.appendChild(b);
        p.appendChild(document.createTextNode(c.summary || c.title || ''));
        body.appendChild(p);
      });
    }
  }

  function renderReader(scrollTop) {
    const w = currentWork();
    const ch = currentChapter();
    if (!w || !ch) {
      E.readerEmpty.hidden = false;
      E.readerArticle.hidden = true;
      E.player.hidden = true;
      return;
    }
    E.readerEmpty.hidden = true;
    E.readerArticle.hidden = false;

    E.chapterPill.textContent = '제 ' + ch.n + '화 · ' + (ui.chIdx + 1) + ' / ' + w.chapters.length;

    E.readerTags.innerHTML = '';
    const tagIds = (w.tags && w.tags.length) ? w.tags.slice() : [w.primary];
    if (w.primary && tagIds.indexOf(w.primary) < 0) tagIds.unshift(w.primary);
    tagIds.forEach(function (id) {
      const k = HJ_WORLDS[id];
      if (!k) return;
      const s = document.createElement('span');
      s.className = 'mini-tag';
      s.textContent = k.emoji + ' ' + k.label;
      E.readerTags.appendChild(s);
    });

    E.readerTitle.textContent = w.title || '제목 없는 소설';
    E.readerPremise.textContent = w.premise ? ('“' + w.premise + '”') : '';
    E.readerPremise.hidden = !w.premise;
    renderBrief(w, ch);

    E.chLabel.textContent = '제 ' + ch.n + '화';
    E.chTitle.textContent = ch.title || '';

    E.story.innerHTML = '';
    ui.paraIdx = 0;
    (ch.paragraphs || []).forEach(function (text, i) {
      const p = document.createElement('p');
      p.className = 'para';
      p.tabIndex = 0;
      p.setAttribute('role', 'button');
      p.setAttribute('aria-label', '문단 ' + (i + 1) + '부터 읽기');
      p.textContent = text;
      p.addEventListener('click', function () { startFromPara(i); });
      p.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); startFromPara(i); }
      });
      E.story.appendChild(p);
    });

    const chars = (ch.paragraphs || []).join('').length;
    const mins = Math.max(1, Math.round(chars / 380));
    E.endLabel.textContent = '— 제 ' + ch.n + '화 끝 · ' + chars.toLocaleString('ko-KR') + '자 · 약 ' + mins + '분 —';

    const hasNext = ui.chIdx < w.chapters.length - 1;
    E.btnNextChapter.textContent = hasNext
      ? ('➡️ 다음 화 · 제 ' + (ch.n + 1) + '화')
      : ('➡️ 다음 화 쓰기 · 제 ' + (ch.n + 1) + '화');
    E.endNote.textContent = hasNext
      ? '다음 화가 이미 있어요. 이어서 읽거나, 마지막 화에서 새 화를 쓸 수 있어요.'
      : '다음 화는 앞 화 ' + w.chapters.length + '편의 줄거리와 인물 설정을 이어서 씁니다.';

    E.readerBrief.open = false;

    ttsPrepare(ch);
    updatePlayer();
    E.player.hidden = false;
    if (scrollTop) window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------
  // 12. 오디오북 (Web Speech API · speechSynthesis)
  // ------------------------------------------------------------------
  const tts = {
    supported: (typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'),
    paraChunks: [],
    bases: [],
    totalChunks: 0,
    paraIdx: 0,
    chunkIdx: 0,
    playing: false,
    paused: false,
    token: 0,
    voices: [],
    voice: null
  };

  // 문단을 문장 단위로 잘라 110자 안팎의 조각으로 나눈다 (긴 발화 끊김 방지 + 문단 진행 추적)
  function splitChunks(text) {
    const str = String(text || '').trim();
    if (!str) return [];
    const sentences = str.match(/[^.!?…]+[.!?…]+[”’"'」』]*|[^.!?…]+$/g) || [str];
    const chunks = [];
    let cur = '';
    sentences.forEach(function (s) {
      s = s.trim();
      if (!s) return;
      if (cur && (cur.length + s.length + 1 > 110)) {
        chunks.push(cur.trim());
        cur = '';
      }
      cur += (cur ? ' ' : '') + s;
    });
    if (cur.trim()) chunks.push(cur.trim());
    const out = [];
    chunks.forEach(function (c) {
      if (c.length <= 140) { out.push(c); return; }
      for (let i = 0; i < c.length; i += 120) out.push(c.slice(i, i + 120));
    });
    return out;
  }

  function ttsPrepare(ch) {
    if (tts.supported) {
      try { window.speechSynthesis.cancel(); } catch (err) {}
    }
    tts.token++;
    const paras = (ch && ch.paragraphs) || [];
    tts.paraChunks = paras.map(splitChunks);
    tts.bases = [];
    let base = 0;
    tts.paraChunks.forEach(function (c) { tts.bases.push(base); base += c.length; });
    tts.totalChunks = base;
    tts.paraIdx = 0;
    tts.chunkIdx = 0;
    tts.playing = false;
    tts.paused = false;
  }

  function pickAutoVoice() {
    if (!tts.voices.length) return null;
    const koKR = tts.voices.filter(function (v) { return /^ko[-_]KR$/i.test(String(v.lang || '')); });
    const pool = koKR.length ? koKR : tts.voices;
    const local = pool.find(function (v) { return v.localService; });
    return local || pool[0];
  }

  function refreshVoices() {
    if (!tts.supported) {
      if (E.voiceSelect) E.voiceSelect.hidden = true;
      return;
    }
    let all = [];
    try { all = window.speechSynthesis.getVoices() || []; } catch (err) { all = []; }
    tts.voices = all.filter(function (v) { return /^ko([-_]|$)/i.test(String(v.lang || '')); });
    if (!E.voiceSelect) return;
    E.voiceSelect.innerHTML = '';
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = '자동 (한국어 음성)';
    E.voiceSelect.appendChild(autoOpt);
    tts.voices.forEach(function (v) {
      const o = document.createElement('option');
      o.value = v.voiceURI || v.name;
      o.textContent = v.name + ' (' + v.lang + ')';
      E.voiceSelect.appendChild(o);
    });
    const saved = state.settings.voiceURI || '';
    const savedVoice = saved ? tts.voices.find(function (v) { return (v.voiceURI || v.name) === saved; }) : null;
    E.voiceSelect.value = savedVoice ? saved : '';
    tts.voice = savedVoice || pickAutoVoice();
    E.voiceSelect.hidden = tts.voices.length < 2;
  }

  function ensureVoicesLoaded() {
    if (!tts.supported) return;
    if (!tts.voices.length) refreshVoices();
  }

  function clearParaHighlight() {
    if (!E.story) return;
    const cur = E.story.querySelector('.para.is-reading');
    if (cur) cur.classList.remove('is-reading');
  }

  function highlightPara(i, scroll) {
    if (!E.story) return;
    const ps = E.story.querySelectorAll('.para');
    Array.prototype.forEach.call(ps, function (p, idx) {
      p.classList.toggle('is-reading', idx === i);
    });
    if (scroll && state.settings.autoScroll && ps[i]) {
      try { ps[i].scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) { try { ps[i].scrollIntoView(); } catch (e2) {} }
    }
    updatePlayer();
  }

  function updatePlayer() {
    if (!E.player) return;
    const total = (tts.paraChunks || []).length;
    const pIdx = total ? Math.max(0, Math.min(tts.paraIdx, total - 1)) : 0;
    E.ttsPara.textContent = total ? ('문단 ' + (pIdx + 1) + ' / ' + total) : '문단 0 / 0';

    let status;
    if (!tts.supported) status = '이 브라우저는 음성 읽기를 지원하지 않아요';
    else if (tts.playing && tts.paused) status = '일시정지됨 · ▶를 누르면 이어서 읽어요';
    else if (tts.playing) status = '읽는 중 · ' + Number(state.settings.rate).toFixed(1) + 'x';
    else status = total ? '재생을 누르거나, 문단을 눌러 그 문단부터 읽어요' : '읽을 문단이 없어요';
    E.ttsStatus.textContent = status;

    const playingNow = tts.playing && !tts.paused;
    E.ttsPlay.textContent = playingNow ? '⏸' : '▶';
    E.ttsPlay.setAttribute('aria-label', playingNow ? '일시정지' : '재생');
    E.ttsPlay.title = playingNow ? '일시정지' : '재생';

    let pct = 0;
    if (tts.totalChunks > 0) {
      const chunks = tts.paraChunks[pIdx] || [];
      const cIdx = Math.min(tts.chunkIdx, Math.max(0, chunks.length - 1));
      const abs = (tts.bases[pIdx] || 0) + ((tts.playing || tts.paused) ? cIdx : 0);
      pct = Math.max(0, Math.min(100, (abs / tts.totalChunks) * 100));
    }
    E.ppFill.style.width = pct.toFixed(1) + '%';

    const chips = E.speedRow.querySelectorAll('.speed-btn');
    Array.prototype.forEach.call(chips, function (b) {
      const on = Math.abs(Number(b.getAttribute('data-speed')) - Number(state.settings.rate)) < 0.001;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function nextChunkPos(pIdx, cIdx) {
    const chunks = tts.paraChunks[pIdx] || [];
    if (cIdx + 1 < chunks.length) return [pIdx, cIdx + 1];
    for (let i = pIdx + 1; i < tts.paraChunks.length; i++) {
      if ((tts.paraChunks[i] || []).length) return [i, 0];
    }
    return null;
  }

  function finishReading() {
    tts.token++;
    tts.playing = false;
    tts.paused = false;
    tts.chunkIdx = 0;
    if (tts.supported) { try { window.speechSynthesis.cancel(); } catch (err) {} }
    clearParaHighlight();
    updatePlayer();
    const ch = currentChapter();
    E.ttsStatus.textContent = '제 ' + (ch ? ch.n : '') + '화를 다 읽었어요 🎉 다음 화를 이어 볼까요?';
    if (state.settings.autoScroll && E.btnNextChapter && E.btnNextChapter.scrollIntoView) {
      try { E.btnNextChapter.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) {}
    }
  }

  function speakChunk(pIdx, cIdx) {
    if (!tts.supported) return;
    if (pIdx >= tts.paraChunks.length) { finishReading(); return; }
    const chunks = tts.paraChunks[pIdx] || [];
    if (!chunks.length) { speakChunk(pIdx + 1, 0); return; }
    if (cIdx >= chunks.length) { speakChunk(pIdx + 1, 0); return; }

    tts.paraIdx = pIdx;
    tts.chunkIdx = cIdx;
    highlightPara(pIdx, true);
    updatePlayer();

    const myToken = ++tts.token;
    try { window.speechSynthesis.cancel(); } catch (err) {}

    const u = new SpeechSynthesisUtterance(chunks[cIdx]);
    u.lang = 'ko-KR';
    u.rate = Number(state.settings.rate) || 1.0;
    u.pitch = 1;
    u.volume = 1;
    if (tts.voice) { try { u.voice = tts.voice; } catch (err) {} }

    u.onend = function () {
      if (myToken !== tts.token || !tts.playing || tts.paused) return;
      const nxt = nextChunkPos(pIdx, cIdx);
      if (!nxt) { finishReading(); return; }
      speakChunk(nxt[0], nxt[1]);
    };
    u.onerror = function (ev) {
      if (myToken !== tts.token) return;
      const code = (ev && ev.error) ? ev.error : '';
      if (code === 'interrupted' || code === 'canceled') return;
      tts.playing = false;
      tts.paused = false;
      updatePlayer();
      toast('음성 재생에 문제가 생겼어요' + (code ? ' (' + code + ')' : ''));
    };

    setTimeout(function () {
      if (myToken !== tts.token || !tts.playing || tts.paused) return;
      try {
        window.speechSynthesis.speak(u);
      } catch (err) {
        tts.playing = false;
        updatePlayer();
        toast('음성 재생을 시작하지 못했어요.');
      }
    }, 40);
  }

  function startFromPara(i) {
    if (!tts.supported) {
      toast('이 브라우저는 음성 읽기를 지원하지 않아요. 크롬(안드로이드)에서 열어 보세요.');
      return;
    }
    const total = tts.paraChunks.length;
    if (!total) return;
    let idx = Math.max(0, Math.min(i, total - 1));
    while (idx < total && !(tts.paraChunks[idx] || []).length) idx++;
    if (idx >= total) return;
    ensureVoicesLoaded();
    tts.playing = true;
    tts.paused = false;
    speakChunk(idx, 0);
  }

  function togglePlay() {
    if (!tts.supported) {
      toast('이 브라우저는 음성 읽기를 지원하지 않아요. 크롬(안드로이드)에서 열어 보세요.');
      return;
    }
    ensureVoicesLoaded();
    if (tts.playing && !tts.paused) {
      try { window.speechSynthesis.pause(); } catch (err) {}
      tts.paused = true;
      updatePlayer();
      return;
    }
    if (tts.playing && tts.paused) {
      try { window.speechSynthesis.resume(); } catch (err) {}
      tts.paused = false;
      updatePlayer();
      return;
    }
    const total = tts.paraChunks.length;
    if (!total) return;
    let p = Math.max(0, Math.min(tts.paraIdx, total - 1));
    while (p < total && !(tts.paraChunks[p] || []).length) p++;
    if (p >= total) p = 0;
    tts.playing = true;
    tts.paused = false;
    speakChunk(p, tts.chunkIdx || 0);
  }

  function stopTts() {
    tts.token++;
    tts.playing = false;
    tts.paused = false;
    tts.chunkIdx = 0;
    if (tts.supported) {
      try { window.speechSynthesis.cancel(); } catch (err) {}
    }
    clearParaHighlight();
    updatePlayer();
  }

  function movePara(delta) {
    const total = tts.paraChunks.length;
    if (!total) return;
    const cur = Math.max(0, Math.min(tts.paraIdx, total - 1));
    const target = Math.max(0, Math.min(cur + delta, total - 1));
    if (tts.playing && !tts.paused) {
      speakChunk(target, 0);
      return;
    }
    if (tts.playing && tts.paused) {
      tts.token++;
      tts.playing = false;
      tts.paused = false;
      if (tts.supported) { try { window.speechSynthesis.cancel(); } catch (err) {} }
    }
    tts.paraIdx = target;
    tts.chunkIdx = 0;
    highlightPara(target, true);
    updatePlayer();
  }

  function setRate(rate) {
    const r = Number(rate);
    state.settings.rate = (HJ_SPEEDS.indexOf(r) >= 0) ? r : 1.0;
    if (E.settingRate) E.settingRate.value = String(state.settings.rate);
    saveState();
    const wasSpeaking = tts.playing && !tts.paused;
    updatePlayer();
    if (wasSpeaking && tts.supported) {
      speakChunk(tts.paraIdx, tts.chunkIdx);
    }
  }

  function renderSpeedRow() {
    E.speedRow.innerHTML = '';
    HJ_SPEEDS.forEach(function (sp) {
      const b = document.createElement('button');
      b.type = 'button';
      const on = Math.abs(sp - Number(state.settings.rate)) < 0.001;
      b.className = 'speed-btn' + (on ? ' is-on' : '');
      b.setAttribute('data-speed', String(sp));
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', sp.toFixed(1) + '배속');
      b.textContent = sp.toFixed(1) + 'x';
      b.addEventListener('click', function () { setRate(sp); });
      E.speedRow.appendChild(b);
    });
  }

  function initReaderView() {
    renderSpeedRow();
    E.readerBack.addEventListener('click', function () { switchTab('library'); });
    E.fontDec.addEventListener('click', function () { setFontSize(state.settings.fontSize - 1); });
    E.fontInc.addEventListener('click', function () { setFontSize(state.settings.fontSize + 1); });
    E.readerTheme.addEventListener('click', toggleTheme);
    E.ttsPlay.addEventListener('click', togglePlay);
    E.ttsStop.addEventListener('click', function () { stopTts(); });
    E.ttsPrev.addEventListener('click', function () { movePara(-1); });
    E.ttsNext.addEventListener('click', function () { movePara(1); });
    E.btnNextChapter.addEventListener('click', handleNextChapter);
    E.btnExportTxt.addEventListener('click', function () {
      const w = currentWork();
      if (w) exportWork(w);
    });
    E.btnGoLibrary.addEventListener('click', function () { switchTab('library'); });
    E.voiceSelect.addEventListener('change', function () {
      const uri = E.voiceSelect.value;
      state.settings.voiceURI = uri;
      saveState();
      tts.voice = uri
        ? (tts.voices.find(function (v) { return (v.voiceURI || v.name) === uri; }) || pickAutoVoice())
        : pickAutoVoice();
      if (tts.playing && !tts.paused) speakChunk(tts.paraIdx, tts.chunkIdx);
    });

    if (tts.supported) {
      try {
        if (typeof window.speechSynthesis.addEventListener === 'function') {
          window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
        } else {
          window.speechSynthesis.onvoiceschanged = refreshVoices;
        }
      } catch (err) { /* 무시 */ }
      refreshVoices();
      setTimeout(refreshVoices, 600);
      setTimeout(refreshVoices, 1600);
      window.addEventListener('pagehide', function () {
        try { window.speechSynthesis.cancel(); } catch (err) {}
      });
    } else {
      E.ttsPlay.disabled = true;
      E.ttsStatus.textContent = '이 브라우저는 음성 읽기를 지원하지 않아요';
    }
  }
  // ------------------------------------------------------------------
  // 13. 내 서재 · TXT 내보내기
  // ------------------------------------------------------------------
  function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return '오늘 ' + hm;
    const yest = new Date(now.getTime() - 86400000);
    if (d.toDateString() === yest.toDateString()) return '어제 ' + hm;
    const yearPrefix = (d.getFullYear() !== now.getFullYear()) ? d.getFullYear() + '. ' : '';
    return yearPrefix + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  }

  function modeLabel(mode) {
    if (mode === 'gemini') return '✨ Gemini';
    if (mode === 'proxy') return '🛡️ 프록시';
    return '🎭 데모';
  }

  function renderLibrary() {
    E.libraryList.innerHTML = '';
    const works = state.works.slice().sort(function (a, b) {
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    E.libraryCount.textContent = works.length + '권';
    E.libraryEmpty.hidden = works.length > 0;
    works.forEach(function (w) {
      E.libraryList.appendChild(buildLibCard(w));
    });
  }

  function buildLibCard(w) {
    const card = document.createElement('article');
    card.className = 'lib-card';

    const top = document.createElement('div');
    top.className = 'lib-top';
    const title = document.createElement('h3');
    title.className = 'lib-title';
    title.textContent = w.title || '제목 없는 소설';
    const count = document.createElement('span');
    count.className = 'lib-count';
    count.textContent = '전 ' + w.chapters.length + '화';
    top.appendChild(title);
    top.appendChild(count);
    card.appendChild(top);

    const meta = document.createElement('div');
    meta.className = 'lib-meta';
    const m1 = document.createElement('span');
    m1.textContent = '최근 수정 ' + formatDate(w.updatedAt);
    const m2 = document.createElement('span');
    m2.textContent = modeLabel(w.mode);
    meta.appendChild(m1);
    meta.appendChild(m2);
    card.appendChild(meta);

    const tags = document.createElement('div');
    tags.className = 'lib-tags';
    const tagIds = (w.tags && w.tags.length) ? w.tags.slice() : [w.primary];
    if (w.primary && tagIds.indexOf(w.primary) < 0) tagIds.unshift(w.primary);
    tagIds.forEach(function (id) {
      const k = HJ_WORLDS[id];
      if (!k) return;
      const t = document.createElement('span');
      t.className = 'mini-tag';
      t.textContent = k.emoji + ' ' + k.label;
      tags.appendChild(t);
    });
    card.appendChild(tags);

    const lastCh = w.chapters[w.chapters.length - 1];
    const previewText = (lastCh && lastCh.paragraphs && lastCh.paragraphs[0]) ? lastCh.paragraphs[0] : (w.premise || '');
    if (previewText) {
      const pv = document.createElement('p');
      pv.className = 'lib-preview';
      pv.textContent = previewText.length > 120 ? previewText.slice(0, 120) + '…' : previewText;
      card.appendChild(pv);
    }

    const chWrap = document.createElement('div');
    chWrap.className = 'lib-chapters';
    w.chapters.forEach(function (c, idx) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-chapter' + ((w.id === ui.workId && idx === ui.chIdx) ? ' is-current' : '');
      b.textContent = '제' + c.n + '화 ' + (c.title || '');
      b.addEventListener('click', function () {
        openReader(w.id, idx);
        switchTab('reader');
        window.scrollTo(0, 0);
      });
      chWrap.appendChild(b);
    });
    card.appendChild(chWrap);

    const actions = document.createElement('div');
    actions.className = 'lib-actions';
    const bOpen = document.createElement('button');
    bOpen.type = 'button';
    bOpen.className = 'ghost-btn wide';
    bOpen.textContent = '📖 이어 읽기';
    bOpen.addEventListener('click', function () {
      openReader(w.id, w.chapters.length - 1);
      switchTab('reader');
      window.scrollTo(0, 0);
    });
    const bTxt = document.createElement('button');
    bTxt.type = 'button';
    bTxt.className = 'ghost-btn';
    bTxt.textContent = '💾 TXT';
    bTxt.addEventListener('click', function () { exportWork(w); });
    const bDel = document.createElement('button');
    bDel.type = 'button';
    bDel.className = 'ghost-btn danger';
    bDel.textContent = '🗑️ 삭제';
    bDel.addEventListener('click', function () { deleteWork(w); });
    actions.appendChild(bOpen);
    actions.appendChild(bTxt);
    actions.appendChild(bDel);
    card.appendChild(actions);

    return card;
  }

  async function deleteWork(w) {
    const ok = await confirmDialog({
      title: '소설을 삭제할까요?',
      message: '「' + (w.title || '제목 없는 소설') + '」 전 ' + w.chapters.length + '화를 이 기기에서 지워요.\n되돌릴 수 없어요.',
      okLabel: '🗑️ 삭제',
      cancelLabel: '취소',
      danger: true
    });
    if (!ok) return;
    const idx = state.works.findIndex(function (x) { return x.id === w.id; });
    if (idx >= 0) state.works.splice(idx, 1);
    if (ui.workId === w.id) { ui.workId = null; ui.chIdx = 0; ui.paraIdx = 0; }
    if (state.settings.lastWorkId === w.id) state.settings.lastWorkId = '';
    saveState();
    renderReader(false);
    if (ui.tab === 'reader') switchTab('library');
    else renderLibrary();
    toast('삭제했어요.');
  }

  function safeFilename(name) {
    const s = String(name || '한줄소설')
      .replace(/[\\/:*?"<>|\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);
    return s || '한줄소설';
  }

  function buildTxt(w) {
    const lines = [];
    lines.push('한줄소설 — ' + (w.title || '제목 없는 소설'));
    lines.push('='.repeat(32));
    lines.push('한 줄 테마: ' + (w.premise || ''));
    const tagIds = (w.tags && w.tags.length) ? w.tags.slice() : [w.primary];
    if (w.primary && tagIds.indexOf(w.primary) < 0) tagIds.unshift(w.primary);
    lines.push('장르: ' + tagIds.map(hjLabel).join(', '));
    if (w.hero) lines.push('주인공: ' + w.hero);
    if (w.world) lines.push('세계관: ' + w.world);
    lines.push('');
    (w.chapters || []).forEach(function (ch) {
      lines.push('');
      lines.push('제 ' + ch.n + '화. ' + (ch.title || ''));
      lines.push('-'.repeat(20));
      lines.push('');
      (ch.paragraphs || []).forEach(function (p) {
        lines.push(p);
        lines.push('');
      });
    });
    lines.push('— 한줄소설 (무료 웹앱) —');
    return lines.join('\r\n');
  }

  function exportWork(w) {
    try {
      const blob = new Blob(['\ufeff' + buildTxt(w)], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = safeFilename(w.title) + '.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (err) {} }, 5000);
      toast('TXT 파일을 저장했어요 💾');
    } catch (err) {
      toast('저장하지 못했어요: ' + String((err && err.message) || err));
    }
  }

  // ------------------------------------------------------------------
  // 14. 설정 화면
  // ------------------------------------------------------------------
  const MODES = [
    { id: 'demo', emoji: '🎭', title: '데모 모드', badge: '무료 · 키 불필요', desc: '내장 스토리 엔진이 장르·문체·분량에 맞춰 1화와 이어 쓰기를 바로 써 줍니다. 인터넷 없이도 OK.' },
    { id: 'gemini', emoji: '✨', title: 'Gemini API 직접 연결', badge: '무료 티어 있음', desc: 'Google AI Studio에서 발급한 무료 API 키로 진짜 AI가 씁니다. 키는 이 기기에만 저장돼요.' },
    { id: 'proxy', emoji: '🛡️', title: '프록시 서버 URL', badge: 'Cloudflare Workers 무료', desc: '키를 Worker에 숨겨 두고, 이 앱은 프록시 URL만 호출합니다. 키를 공유하지 않아도 돼요.' }
  ];

  function renderModeCards() {
    E.modeCards.innerHTML = '';
    MODES.forEach(function (m) {
      const label = document.createElement('label');
      label.className = 'mode-card' + (state.settings.mode === m.id ? ' is-on' : '');
      label.setAttribute('data-mode', m.id);
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'genmode';
      input.value = m.id;
      input.checked = state.settings.mode === m.id;
      input.addEventListener('change', function () { if (input.checked) setMode(m.id); });
      const body = document.createElement('span');
      body.className = 'mode-card-body';
      const ttl = document.createElement('span');
      ttl.className = 'mode-card-title';
      ttl.textContent = m.emoji + ' ' + m.title + ' ';
      const bd = document.createElement('span');
      bd.className = 'mode-badge-small';
      bd.textContent = m.badge;
      ttl.appendChild(bd);
      const desc = document.createElement('span');
      desc.className = 'mode-card-desc';
      desc.textContent = m.desc;
      body.appendChild(ttl);
      body.appendChild(desc);
      label.appendChild(input);
      label.appendChild(body);
      E.modeCards.appendChild(label);
    });
  }

  function syncModeUi() {
    const cards = E.modeCards.querySelectorAll('.mode-card');
    Array.prototype.forEach.call(cards, function (c) {
      const on = c.getAttribute('data-mode') === state.settings.mode;
      c.classList.toggle('is-on', on);
      const r = c.querySelector('input[type="radio"]');
      if (r) r.checked = on;
    });
    E.geminiFields.hidden = state.settings.mode !== 'gemini';
    E.proxyFields.hidden = state.settings.mode !== 'proxy';
  }

  function setMode(mode) {
    if (['demo', 'gemini', 'proxy'].indexOf(mode) < 0) mode = 'demo';
    state.settings.mode = mode;
    saveState();
    updateModeBadge();
    syncModeUi();
    E.testResult.textContent = '';
    E.testResult.className = 'test-result';
  }

  function renderSettings() {
    renderModeCards();
    syncModeUi();
    E.geminiKey.value = state.settings.geminiKey || '';
    E.geminiModel.value = state.settings.model || 'gemini-2.5-flash';
    E.proxyUrl.value = state.settings.proxyUrl || '';
    E.proxyToken.value = state.settings.proxyToken || '';
    E.settingRate.value = String(Number(state.settings.rate));
    E.settingAutoscroll.checked = state.settings.autoScroll !== false;
    applyTheme();
    let bytes = 0;
    try { bytes = new Blob([JSON.stringify({ works: state.works, settings: state.settings })]).size; }
    catch (err) { bytes = JSON.stringify({ works: state.works, settings: state.settings }).length; }
    const kb = bytes / 1024;
    const sizeText = kb < 1024 ? kb.toFixed(1) + ' KB' : (kb / 1024).toFixed(2) + ' MB';
    E.dataInfo.textContent = state.works.length + '권 · ' + sizeText + ' 사용 중 (서버 저장 없음)';
  }

  let testing = false;
  async function testConnection() {
    if (testing) return;
    const mode = state.settings.mode;
    const out = E.testResult;
    const setResult = function (cls, txt) {
      out.className = 'test-result' + (cls ? ' ' + cls : '');
      out.textContent = txt;
    };
    if (mode === 'demo') {
      setResult('ok', '🎭 데모 모드는 내장 엔진으로 바로 만들어져요. 연결 테스트가 필요 없어요 ✓');
      return;
    }
    if (mode === 'gemini' && !String(state.settings.geminiKey || '').trim()) {
      setResult('err', '먼저 Gemini API 키를 입력해 주세요.');
      return;
    }
    if (mode === 'proxy' && !String(state.settings.proxyUrl || '').trim()) {
      setResult('err', '먼저 프록시 서버 URL을 입력해 주세요.');
      return;
    }
    testing = true;
    const oldLabel = E.btnTestConnection.textContent;
    E.btnTestConnection.disabled = true;
    E.btnTestConnection.textContent = '⏳ 확인 중…';
    setResult('', '연결을 확인하고 있어요…');
    const t0 = Date.now();
    try {
      const prompt = '연결 테스트입니다. “연결 성공”이라는 한국어 문장만 정확히 출력하세요. 다른 말은 쓰지 마세요.';
      const opts = { maxTokens: 1024, temperature: 0, json: false };
      const res = (mode === 'proxy') ? await callProxy(prompt, opts) : await callGeminiDirect(prompt, opts);
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      const reply = String(res.text || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      setResult('ok', '✅ 연결 성공! (' + secs + '초) 응답: “' + reply + '”');
    } catch (err) {
      const info = describeError(err);
      setResult('err', '❌ ' + info.message + (info.detail ? ' (' + info.detail.slice(0, 120) + ')' : ''));
    } finally {
      testing = false;
      E.btnTestConnection.disabled = false;
      E.btnTestConnection.textContent = oldLabel;
    }
  }

  async function resetAllData() {
    const ok = await confirmDialog({
      title: '모든 데이터를 초기화할까요?',
      message: '이 기기에 저장된 소설 ' + state.works.length + '권과 설정(API 키 포함)을 모두 지워요.\n되돌릴 수 없어요.',
      okLabel: '🗑️ 전부 지우기',
      cancelLabel: '취소',
      danger: true
    });
    if (!ok) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) {}
    state.works = [];
    state.settings = Object.assign({}, DEFAULT_SETTINGS);
    ui.workId = null;
    ui.chIdx = 0;
    ui.paraIdx = 0;
    stopTts();
    applyTheme();
    applyFontSize();
    afterNewWorkFormReset();
    updateModeBadge();
    renderSettings();
    renderLibrary();
    renderReader(false);
    switchTab('create');
    saveState();
    toast('모든 데이터를 초기화했어요.');
  }

  function initSettingsView() {
    E.geminiKey.addEventListener('input', function () {
      state.settings.geminiKey = E.geminiKey.value.trim();
      saveSettingsSoon();
    });
    E.geminiModel.addEventListener('input', function () {
      state.settings.model = E.geminiModel.value.trim() || 'gemini-2.5-flash';
      saveSettingsSoon();
    });
    E.proxyUrl.addEventListener('input', function () {
      state.settings.proxyUrl = E.proxyUrl.value.trim();
      saveSettingsSoon();
    });
    E.proxyToken.addEventListener('input', function () {
      state.settings.proxyToken = E.proxyToken.value.trim();
      saveSettingsSoon();
    });
    E.keyShow.addEventListener('click', function () {
      const showing = E.geminiKey.type === 'text';
      E.geminiKey.type = showing ? 'password' : 'text';
      E.keyShow.textContent = showing ? '보기' : '숨기기';
    });
    E.btnTestConnection.addEventListener('click', testConnection);
    E.settingRate.addEventListener('change', function () { setRate(E.settingRate.value); });
    E.settingAutoscroll.addEventListener('change', function () {
      state.settings.autoScroll = !!E.settingAutoscroll.checked;
      saveState();
    });
    Array.prototype.forEach.call(E.settingThemeSeg.querySelectorAll('.seg-btn'), function (b) {
      b.addEventListener('click', function () { setTheme(b.getAttribute('data-theme-opt')); });
    });
    E.btnResetAll.addEventListener('click', resetAllData);
  }

  // ------------------------------------------------------------------
  // 15. 초기화
  // ------------------------------------------------------------------
  function init() {
    grabEls(DOM_IDS);
    loadState();
    applyTheme();
    applyFontSize();

    initCreateView();
    initReaderView();
    initSettingsView();

    E.brandBtn.addEventListener('click', function () { switchTab('create'); });
    E.themeToggle.addEventListener('click', toggleTheme);

    Array.prototype.forEach.call(document.querySelectorAll('#tabbar .nav-btn'), function (b) {
      b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
    });

    document.addEventListener('click', function (ev) {
      const t = (ev.target && ev.target.closest) ? ev.target.closest('[data-goto]') : null;
      if (t) switchTab(t.getAttribute('data-goto'));
    });

    E.modal.addEventListener('click', function (ev) {
      if (ev.target === E.modal) closeModal('cancel');
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !E.modal.hidden) closeModal('cancel');
    });

    renderLibrary();
    renderSettings();

    // 마지막에 읽던 작품이 있으면 리더로 이어서, 없으면 만들기 화면
    const lastId = state.settings.lastWorkId;
    const lastWork = lastId ? state.works.find(function (w) { return w.id === lastId; }) : null;
    if (lastWork && lastWork.chapters && lastWork.chapters.length) {
      ui.workId = lastWork.id;
      ui.chIdx = lastWork.chapters.length - 1;
      switchTab('reader');
    } else {
      switchTab('create');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
