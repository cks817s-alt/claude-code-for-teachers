/* 체험판: 서버로 아무것도 보내지 않고, 이 브라우저 안에서만 투표를 흉내 냅니다. */
(function () {
  var V = 'https://www.museum.go.kr/MUSEUM/contents/M0502000000.do?schM=view&relicId=';
  var ITEMS = [
    { id: 'd1', name: '복희와 여와', era: '중앙아시아 투루판 아스타나 무덤 출토', owner: '국립중앙박물관', img: 'img/fuxi.jpg', link: V + '435', status: '최종 선정',
      intro: '중국 천지창조 신화에 나오는 두 신, 여와(왼쪽)와 복희(오른쪽)가 마주 본 그림이다. 두 신은 컴퍼스와 굽은 자를 들고 있는데, 둥근 하늘과 네모난 땅이라는 우주관을 나타낸다. 윗몸은 사람, 아랫몸은 뱀처럼 서로 꼬여 있다.',
      intent: '(체험판 예시) 두 사람이 짝을 이뤄 분장하면 신화 이야기를 함께 소개할 수 있어요.' },
    { id: 'd2', name: '청자 원앙 모양 향로 뚜껑', era: '한국 · 고려', owner: '국립중앙박물관', img: 'img/mandarin-lid.jpg', link: V + '4219', status: '후보',
      intro: '연밥 위에 원앙이 앉은 모양의 향로 뚜껑이다. 향 연기가 원앙의 몸을 지나 벌린 입으로 나오도록 만들었다. 깃털을 가는 선으로 새긴 세련된 솜씨와 비색 유약으로 보아 청자가 가장 발달한 12세기 전반의 작품으로 본다.',
      intent: '(체험판 예시) 비색을 옷 색깔로 표현해 고려청자의 아름다움을 보여 주고 싶어요.' },
    { id: 'd3', name: '봉황 장식 비녀', era: '한국 · 고려', owner: '국립중앙박물관', img: 'img/phoenix-pin.jpg', link: V + '1490', status: '최종 선정',
      intro: '은으로 만들고 봉황 부분만 금으로 도금한 비녀이다(길이 27.8cm). 봉황의 큰 볏과 긴 깃털을 가는 선으로 정교하게 새겼다. 금·은 비녀는 주로 상류층이, 서민은 나무·뿔·뼈 비녀를 썼다.',
      intent: '(체험판 예시) 커다란 봉황 머리 장식을 만들어 신분에 따라 달랐던 장신구를 소개할래요.' },
    { id: 'd4', name: '나주 신촌리 금동관', era: '한국 · 삼국 (국보)', owner: '국립중앙박물관', img: 'img/naju-crown.jpg', link: V + '4384', status: '후보',
      intro: '나주 반남면 신촌리 9호 무덤에서 나온 금동관으로, 안쪽 관과 바깥 관으로 되어 있다. 바깥 관에는 풀꽃 모양 세움 장식과 달개가 달려 있는데, 신라 관의 ‘山’ 자 모양 장식과는 다르다.',
      intent: '(체험판 예시) 신라 금관과 무엇이 다른지 비교하며 소개할 수 있어요.' },
    { id: 'd5', name: '청자 석류 모양 주전자', era: '한국 · 고려', owner: '국립중앙박물관', img: 'img/pomegranate.jpg', link: V + '1124', status: '최종 선정',
      intro: '석류 네 개를 이어 붙여 만든 청자 주전자이다. 석류 세 개 위에 하나를 올린 안정된 삼각 구도로, 이렇게 만든 주전자는 매우 드물다. 높이 18.3cm이다.',
      intent: '(체험판 예시) 둥근 석류 모양을 풍선으로 만들어 재미있게 표현해 볼게요.' },
    { id: 'd6', name: '백자 청화동정추월문 항아리', era: '한국 · 조선 (보물)', owner: '국립중앙박물관 (이건희 기증)', img: 'img/dongjeong-jar.jpg', link: V + '36551211', status: '최종 선정',
      intro: '흰 백자에 푸른 안료(청화)로 ‘동정호의 가을 달(동정추월)’ 풍경을 그린 조선 시대 항아리이다. 높이 32.5cm이며 보물로 지정되어 있다.',
      intent: '(체험판 예시) 흰 옷에 파란 무늬를 붙여 항아리가 되고, 도자기 장인 이야기를 연기할래요.' }
  ];
  // 가상의 반 친구들 표(반마다 조금씩 다르게)
  var BASE = { d1: 5, d2: 2, d3: 4, d4: 3, d5: 6, d6: 3 };
  var KEY = 'cct-demo-vote';
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function results(cls) {
    var s = load(), count = {}, voters = 18, k;
    for (k in BASE) count[k] = BASE[k] + ((+cls * 3 + k.charCodeAt(1)) % 3);
    for (k in s) if (k.indexOf(cls + '-') === 0) { voters++; s[k].forEach(function (id) { count[id] = (count[id] || 0) + 1; }); }
    return { count: count, voters: voters };
  }
  window.__demoCall = function (p) {
    return new Promise(function (res) {
      setTimeout(function () {
        var s = load(), me = p.cls + '-' + p.num;
        if (p.action === 'artItems') res({ ok: true, items: ITEMS, myVote: s[me] || [], maxPicks: 2, state: { reveal: !!s[me] }, results: s[me] ? results(p.cls) : null });
        else if (p.action === 'artVote') { s[me] = p.picks.slice(); save(s); res({ ok: true, picks: p.picks.slice() }); setTimeout(function () { var b = document.getElementById('reloadBtn'); if (b) b.click(); }, 300); }
        else res({ ok: false, error: 'auth' });
      }, 350);
    });
  };
})();
