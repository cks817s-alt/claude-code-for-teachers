/* 교사 화면 — 경매 진행의 기준 시계와 판정을 맡는다 */
(function () {
  var $ = C.$, esc = C.esc;
  var uid = null, code = null, room = {}, secret = {};
  var roster = {}, unsubRoster = null;
  var unsub = null, closing = false, bidLog = [], lastBidKey = '', lastQ = '';
  // ② 순서 경매: 모둠별 카드(교사만 전체를 봄), 판정 중복 막기
  var hands = {}, unsubHands = null, judging = {}, starting = '', lastPlace = 0;

  var mode = 'judge'; // judge: ① 옳은 문장 경매, order: ② 순서 경매
  function curSets() { return mode === 'order' ? (window.ORDER_SETS || []) : window.SENTENCE_SETS; }
  function pickSet(s) { return { set: s, items: s.items.slice(), checked: s.items.map(function () { return true; }) }; }
  var SETS = curSets();
  var picked = pickSet(SETS[0]);
  var DESC = {
    judge: '모둠은 예산을 받아 "옳다"고 판단한 문장에 입찰합니다. 낙찰받은 모둠은 근거를 쓰고, 틀린 문장을 샀다면 바로잡습니다.',
    order: '사건의 흐름을 나눈 문장 카드를 모둠마다 섞어 나눠 줍니다. 겹치는 카드는 팔고 없는 카드는 사서, 사건이 일어난 순서대로 가장 먼저 완성한 모둠이 이깁니다.'
  };
  function setMode(md) {
    mode = md;
    SETS = curSets();
    picked = SETS.length ? pickSet(SETS[0]) : { set: 'custom', items: [], checked: [] };
    document.body.classList.toggle('m-order', md === 'order');
    document.body.classList.toggle('m-judge', md !== 'order');
    Array.prototype.forEach.call(document.querySelectorAll('#mode-tabs button'), function (b) { b.classList.toggle('sel', b.dataset.mode === md); });
    $('#mode-desc').textContent = DESC[md];
    $('#custom-text').placeholder = md === 'order'
      ? '18세기 프랑스에서는 성직자와 귀족이 특권을 누리고 평민은 세금의 대부분을 부담하였다. | 148 | 혁명의 배경 | 구제도의 모순\n루이 16세가 삼부회를 소집하였다. | 148 | | 삼부회 소집\n…(사건 순서대로 · 문장 | 쪽 | 해설 | 핵심어)'
      : 'O | 1947년 미국의 트루먼 대통령은 공산주의 세력의 확산을 막겠다고 선언하였다. | 트루먼 독트린 | 217\nX | 마셜 계획은 소련이 동유럽을 도운 계획이다. | 미국이 서유럽을 도운 계획이다. | 217';
    if (md === 'order' && $('#s-teams').value === '6') $('#s-teams').value = '5';
    if (picked.set && picked.set.grade) $('#s-grade').value = /^3/.test(picked.set.grade) ? '3' : '2';
    renderSetCards(); renderQList();
  }
  $('#mode-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-mode]');
    if (b && b.dataset.mode !== mode) setMode(b.dataset.mode);
  });

  /* ---------- 설정 화면 ---------- */
  function renderSetCards() {
    var html = SETS.map(function (s, i) {
      return '<button class="set-card' + (picked.set === s ? ' sel' : '') + '" data-i="' + i + '">' +
        '<div class="g">' + esc(s.grade) + '</div><div class="tt">' + esc(s.title) + '</div>' +
        '<div class="s">' + esc(s.std) + '</div><div class="s" style="margin-top:6px">' + esc(s.source) + ' · ' + s.items.length + '문장</div></button>';
    }).join('');
    html += '<button class="set-card' + (picked.set === 'custom' ? ' sel' : '') + '" data-i="custom">' +
      '<div class="g">직접 만들기</div><div class="tt">문장 직접 입력</div><div class="s">' + (mode === 'order' ? '다른 단원의 사건 흐름을 순서대로 붙여 넣습니다.' : '다른 단원에 쓸 문장을 붙여 넣습니다.') + ' 교과서로 확인한 문장만 넣으세요.</div></button>';
    $('#set-cards').innerHTML = html;
    $('#custom-box').style.display = picked.set === 'custom' ? '' : 'none';
  }
  function renderQList() {
    var n = picked.checked.filter(Boolean).length;
    $('#q-count').textContent = '문장 ' + n + '개 선택 (전체 ' + picked.items.length + '개)';
    $('#q-list').innerHTML = picked.items.length ? picked.items.map(function (it, i) {
      var mark = mode === 'order' ? '<span class="num-badge">' + (i + 1) + '</span>'
        : '<span class="tag ' + (it.a ? 'o' : 'x') + '">' + (it.a ? 'O' : 'X') + '</span>';
      return '<label><input type="checkbox" data-i="' + i + '"' + (picked.checked[i] ? ' checked' : '') + '>' + mark +
        '<span>' + esc(it.t) + (it.p ? ' <span class="muted" style="font-size:13px">(' + esc(it.p) + '쪽)</span>' : '') + '</span></label>';
    }).join('') : '<p class="muted">아직 문장이 없습니다.</p>';
  }
  $('#set-cards').addEventListener('click', function (e) {
    var b = e.target.closest('.set-card');
    if (!b) return;
    var i = b.dataset.i;
    if (i === 'custom') { picked = { set: 'custom', items: [], checked: [] }; }
    else {
      var s = SETS[Number(i)];
      picked = { set: s, items: s.items.slice(), checked: s.items.map(function () { return true; }) };
      $('#s-grade').value = /^3/.test(s.grade) ? '3' : '2';
    }
    renderSetCards(); renderQList();
  });
  $('#q-list').addEventListener('change', function (e) {
    if (e.target.dataset.i != null) {
      picked.checked[Number(e.target.dataset.i)] = e.target.checked;
      $('#q-count').textContent = '문장 ' + picked.checked.filter(Boolean).length + '개 선택 (전체 ' + picked.items.length + '개)';
    }
  });
  $('#q-all').onclick = function () { picked.checked = picked.items.map(function () { return true; }); renderQList(); };
  $('#q-none').onclick = function () { picked.checked = picked.items.map(function () { return false; }); renderQList(); };
  $('#custom-apply').onclick = function () {
    var r = (mode === 'order' ? window.parseOrderSet : window.parseCustomSet)($('#custom-text').value);
    picked.items = r.items; picked.checked = r.items.map(function () { return true; });
    $('#custom-msg').textContent = r.items.length + '문장 불러옴' + (r.errors.length ? ' · 형식이 맞지 않는 줄: ' + r.errors.join(', ') : '');
    renderQList();
  };

  $('#create').onclick = function () {
    var items = picked.items.filter(function (_, i) { return picked.checked[i]; });
    if (!items.length) { C.toast('문장을 1개 이상 고르세요', 'err'); return; }
    if (mode === 'order' && (items.length < 3 || items.length > 12)) { C.toast('순서 경매는 문장 3~12개로 하세요 (권장 6~8개)', 'err'); return; }
    var s = picked.set === 'custom' ? { title: '직접 만든 문장 세트', grade: '', std: '', source: '' } : picked.set;
    $('#create').disabled = true;
    createRoom(s, items).catch(function (err) {
      console.error(err); C.toast('경매장을 열지 못했습니다: ' + err.message, 'err');
    }).then(function () { $('#create').disabled = false; });
  };

  // 지난 경매장의 학생 명단(이름)·카드는 새 경매를 열 때 지운다 (개인정보를 쓰는 동안만 보관)
  function purgeOld() {
    var old = null;
    try { old = localStorage.getItem('auction-teacher-room'); } catch (e) {}
    if (!old) return Promise.resolve();
    return Store.get('rooms/' + old + '/meta').then(function (m) {
      if (!m || m.teacher !== uid) return;
      return Store.get('rosters/' + old).then(function (r) {
        var upd = {};
        Object.keys(r || {}).forEach(function (k) { upd['rosters/' + old + '/' + k] = null; });
        upd['hands/' + old] = null;
        upd['secrets/' + old] = null;
        return Store.update('', upd);
      });
    }).catch(function (e) { console.warn('지난 경매 정리 실패', e); });
  }

  function newCode() {
    return purgeOld().then(newCode2);
  }
  function newCode2() {
    var tries = 0;
    function attempt() {
      var c = String(1000 + Math.floor(Math.random() * 9000));
      return Store.get('rooms/' + c + '/meta').then(function (m) {
        if (!m) return c;
        if (++tries > 20) throw new Error('입장 코드를 만들지 못했습니다');
        return attempt();
      });
    }
    return attempt();
  }

  function createRoom(s, items) {
    if (mode === 'order') return createOrderRoom(s, items);
    return newCode().then(function (c) {
      var grade = Number($('#s-grade').value);
      var meta = {
        teacher: uid, title: s.title, setGrade: s.grade || '', std: s.std || '', source: s.source || '',
        grade: grade, cls: Number($('#s-cls').value), maxNo: C.GRADES[grade].maxNo,
        teamsMax: Number($('#s-teams').value), budget: Number($('#s-budget').value), step: Number($('#s-step').value),
        seconds: Number($('#s-sec').value), reveal: $('#s-reveal').value,
        status: 'lobby', idx: -1, q: '', endsAt: 0, total: items.length, createdAt: Store.now()
      };
      var sec = {};
      items.forEach(function (it, i) { sec['q' + i] = { a: !!it.a, e: it.e || '', p: it.p || '' }; });
      var upd = {};
      upd['rooms/' + c + '/meta'] = meta;
      upd['rooms/' + c + '/sentences'] = items.map(function (it) { return { t: it.t }; });
      upd['secrets/' + c] = sec;
      return Store.update('', upd).then(function () {
        try { localStorage.setItem('auction-teacher-room', c); } catch (e) {}
        C.setUrl(c);
        return openRoom(c);
      });
    });
  }

  /* ---------- 경매장 열기 ---------- */
  function openRoom(c) {
    return Store.get('rooms/' + c + '/meta').then(function (meta) {
      if (!meta || meta.teacher !== uid) {
        C.toast('이 경매장을 연 교사 화면이 아닙니다. 새 경매를 여세요.', 'err');
        try { localStorage.removeItem('auction-teacher-room'); } catch (e) {}
        C.setUrl('');
        return;
      }
      code = c;
      return Store.get('secrets/' + c).then(function (s) {
        secret = s || {};
        $('#v-setup').classList.add('hide');
        $('#v-run').classList.remove('hide');
        $('#tb-code').textContent = '입장 코드 ' + c;
        $('#tb-code').classList.remove('hide');
        $('#tb-new').classList.remove('hide');
        $('#tb-title').textContent = C.classLabel(meta) + ' · ' + (C.isOrder(meta) ? '② 순서 경매 · ' : '① 옳은 문장 경매 · ') + meta.title;
        C.unit = meta.unit || '냥';
        if (C.isOrder(meta)) {
          $('#board-rules').textContent = '순서를 맞게 먼저 완성한 모둠 → 모은 문장 수 → 남은 돈 순';
          $('#rv-title').textContent = '완성 판정';
          if (unsubHands) unsubHands();
          unsubHands = Store.on('hands/' + c, function (h) { hands = h || {}; onRoom(); });
        }
        $('#att-class').textContent = C.classLabel(meta) + ' · 1~' + meta.maxNo + '번';
        if (unsub) unsub();
        if (unsubRoster) unsubRoster();
        unsub = Store.on('rooms/' + c, function (r) { room = r || {}; onRoom(); });
        unsubRoster = Store.on('rosters/' + c, function (r) { roster = r || {}; renderAttendance(); renderBoard(); if ((room.meta || {}).status === 'lobby') renderStage(); });
      });
    });
  }

  $('#tb-new').onclick = function () {
    if (!confirm('지금 경매를 닫고 새 경매를 만들까요? 지금 경매의 기록은 남아 있습니다.')) return;
    try { localStorage.removeItem('auction-teacher-room'); } catch (e) {}
    C.go(C.pageUrl('teacher'));
  };

  /* ---------- 실시간 반영 ---------- */
  function meta() { return room.meta || {}; }
  function sentence(q) { var arr = C.list(room.sentences); var i = Number(String(q).slice(1)); return arr[i] || {}; }
  function rpath(p) { return 'rooms/' + code + (p ? '/' + p : ''); }

  function onRoom() {
    var m = meta();
    if (!room.meta) return;
    if (m.q !== lastQ) { bidLog = []; lastBidKey = ''; lastQ = m.q; }
    var bid = room.bids && room.bids[m.q];
    if (bid) {
      var key = bid.team + ':' + bid.amount;
      if (key !== lastBidKey) {
        lastBidKey = key;
        bidLog.unshift(bid);
        if (bidLog.length > 8) bidLog.pop();
        if (m.status === 'bidding') {
          C.beep([520], 0.08);
          // 마감 직전 입찰은 3초 연장
          if (m.endsAt - Store.now() < 3000) Store.set(rpath('meta/endsAt'), Store.now() + 3000);
        }
      }
    }
    if (C.isOrder(m)) onOrderRoom();
    renderBoard();
    renderReview();
    renderStage();
  }

  /* 접속 현황: 번호 칸에 이름과 모둠 표시 */
  function renderAttendance() {
    var m = meta(), html = '', n = 0;
    for (var i = 1; i <= (m.maxNo || 0); i++) {
      var s = roster['n' + i];
      if (s) {
        n++;
        html += '<div class="att on" data-no="' + i + '" title="' + esc(s.name) + ' · 눌러서 접속 해제">' +
          '<b>' + i + '</b><span class="nm">' + esc(s.name) + '</span>' +
          (s.team ? '<span style="color:' + C.teamColor(s.team) + '">' + C.teamNo(s.team) + '모둠</span>' : '<span>모둠 전</span>') + '</div>';
      } else {
        html += '<div class="att"><b>' + i + '</b>·</div>';
      }
    }
    $('#att').innerHTML = html;
    $('#att-count').textContent = n + ' / ' + (m.maxNo || 0) + '명';
  }
  $('#att').addEventListener('click', function (e) {
    var b = e.target.closest('.att.on');
    if (!b) return;
    var s = roster['n' + b.dataset.no];
    if (!s || !confirm(b.dataset.no + '번 ' + s.name + ' 학생의 접속을 해제할까요?\n학생 화면은 처음 로그인 화면으로 돌아갑니다.')) return;
    var upd = {};
    upd['rosters/' + code + '/n' + b.dataset.no] = null;
    upd['rooms/' + code + '/members/' + s.uid] = null;
    Store.update('', upd);
  });

  function renderBoard() {
    if (C.isOrder(meta())) { renderOrderBoard(); return; }
    var rows = C.scores(room);
    var mem = C.teamMembers(roster);
    $('#board').innerHTML = rows.length ? rows.map(function (t) {
      return '<div class="team-row"><span class="dot" style="background:' + C.teamColor(t.tid) + '"></span>' +
        '<span class="nm">' + t.name + '<div class="members">' + (mem[t.tid] ? mem[t.tid].join(', ') + '번' : '') + '</div></span><span class="mn">' + C.won(t.money) + '<br>낙찰 ' + t.won + '</span>' +
        '<span class="sc">' + t.score + '점</span></div>';
    }).join('') : '<p class="muted" style="margin:0">아직 들어온 모둠이 없습니다.</p>';
  }

  function renderReview() {
    if (C.isOrder(meta())) { renderOrderReview(); return; }
    var items = [];
    C.entries(room.reasons).forEach(function (e) {
      var q = e[0];
      ['why', 'fix'].forEach(function (k) {
        var r = e[1][k];
        if (r && r.status === 'pending') items.push({ q: q, k: k, r: r });
      });
    });
    $('#rv-count').textContent = items.length;
    if (!items.length) {
      $('#review').innerHTML = '<p class="muted" style="margin:0">검토할 근거가 없습니다.</p>';
      return;
    }
    $('#review').innerHTML = items.map(function (it) {
      var s = secret[it.q] || {};
      var res = (room.results || {})[it.q] || {};
      var n = Number(it.q.slice(1)) + 1;
      var by = it.r.by && roster['n' + it.r.by] ? ' (' + it.r.by + '번 ' + esc(roster['n' + it.r.by].name) + ')' : '';
      return '<div class="review-item"><div class="head"><span><b style="color:' + C.teamColor(res.winner) + '">' + C.teamName(res.winner) + '</b>' + by + ' · 문장 ' + n +
        ' <span class="tag ' + (s.a ? 'o' : 'x') + '">' + (s.a ? 'O' : 'X') + '</span></span><span>' + (it.k === 'why' ? '근거' : '바로잡기') + '</span></div>' +
        '<div class="muted" style="font-size:13px;margin-top:4px">' + esc(sentence(it.q).t) + '</div>' +
        '<div class="body">' + esc(it.r.text) + (it.r.page ? '\n<span class="muted">(교과서 ' + esc(it.r.page) + '쪽)</span>' : '') + '</div>' +
        '<div class="row"><button class="btn sm ok" data-act="ok" data-q="' + it.q + '" data-k="' + it.k + '">승인 +' + C.RULES[it.k] + '</button>' +
        '<button class="btn sm no" data-act="no" data-q="' + it.q + '" data-k="' + it.k + '">다시 쓰기</button></div></div>';
    }).join('');
  }
  $('#review').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]');
    if (!b) return;
    Store.set(rpath('reasons/' + b.dataset.q + '/' + b.dataset.k + '/status'), b.dataset.act);
  });

  /* ---------- 무대 ---------- */
  function timerSvg() {
    return '<div class="timer" id="timer"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="#243147" stroke-width="8"/>' +
      '<circle id="timer-arc" cx="50" cy="50" r="45" fill="none" stroke="#f59e0b" stroke-width="8" stroke-linecap="round" stroke-dasharray="282.7" stroke-dashoffset="0"/></svg>' +
      '<div class="num" id="timer-num"></div></div>';
  }
  function qHead(m) { return '<div class="q-label">문장 ' + (m.idx + 1) + ' / ' + m.total + '</div>'; }

  function renderStage() {
    if (C.isOrder(meta())) { renderOrderStage(); return; }
    var m = meta(), st = $('#stage'), ct = $('#controls'), html = '', ctl = '';
    var q = m.q, s = sentence(q), res = (room.results || {})[q], rv = (room.reveals || {})[q];
    var teamsJoined = C.entries(room.teams).length;
    var isLast = m.idx + 1 >= m.total;

    if (m.status === 'lobby') {
      var url = C.pageUrl('student', code);
      var chips = '', mem = C.teamMembers(roster), logged = C.entries(roster).length;
      for (var i = 1; i <= m.teamsMax; i++) {
        var on = room.teams && room.teams['t' + i];
        chips += '<span class="chip' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + C.teamColor('t' + i) + ';border-color:' + C.teamColor('t' + i) : '') + '">' + i + '모둠' +
          (mem['t' + i] ? ' · ' + mem['t' + i].join(', ') + '번' : '') + '</span>';
      }
      html = '<div class="lobby"><div class="qr" id="qr"></div><div>' +
        '<div class="muted" style="font-size:20px">' + C.classLabel(m) + ' · 학년, 반, 번호, 이름을 넣고 접속하세요</div>' +
        '<div class="big-code">' + code + '</div>' +
        '<div class="join-url">' + esc(url) + '</div>' +
        '<div class="att-big">접속 ' + logged + ' / ' + m.maxNo + '명</div>' +
        '<div class="chips">' + chips + '</div>' +
        '<p class="muted" style="margin:16px 0 0">모둠마다 ' + C.won(m.budget) + '을 받습니다. "옳은 문장"이라고 판단한 문장만 사세요. 틀린 문장을 사면 점수가 없습니다.</p>' +
        (m.std ? '<p class="muted" style="font-size:14px;margin:8px 0 0">' + esc(m.std) + '</p>' : '') +
        '</div></div>';
      ctl = '<button class="btn primary big" data-do="first"' + (teamsJoined ? '' : ' disabled') + '>첫 문장 보여 주기</button>' +
        '<span class="muted">' + teamsJoined + '개 모둠 입장</span>';
    } else if (m.status === 'ready') {
      html = qHead(m) + '<div class="q-text">' + esc(s.t) + '</div>' +
        '<p class="muted" style="font-size:20px;margin:16px 0 0">모둠별로 이 문장이 옳은지 의논하세요. 교과서를 펼쳐 봐도 됩니다.</p>';
      ctl = '<button class="btn primary big" data-do="start">입찰 시작 (' + m.seconds + '초)</button>' +
        '<span class="grow"></span><button class="btn ghost" data-do="skip">이 문장 건너뛰기</button>';
    } else if (m.status === 'bidding' || m.status === 'closing') {
      var bid = room.bids && room.bids[q];
      html = qHead(m) + '<div class="q-text">' + esc(s.t) + '</div>' +
        '<div class="bid-row">' + timerSvg() + '<div class="top-bid">' +
        '<div class="label">현재 최고가</div>' +
        '<div class="amount" id="top-amount">' + (bid ? C.won(bid.amount) : '0냥') + '</div>' +
        '<div class="who" style="color:' + (bid ? C.teamColor(bid.team) : 'var(--muted)') + '">' + (bid ? C.teamName(bid.team) : '아직 입찰 없음') + '</div>' +
        '</div></div>' +
        '<div class="bidlog">' + bidLog.map(function (b) { return '<span style="border-left:4px solid ' + C.teamColor(b.team) + '">' + C.teamName(b.team) + ' ' + C.won(b.amount) + '</span>'; }).join('') + '</div>';
      ctl = m.status === 'closing' ? '<span class="muted">마감하는 중…</span>' : '<button class="btn" data-do="close">지금 마감</button>';
    } else if (m.status === 'sold' || m.status === 'revealed') {
      var sold = res && res.winner;
      html = qHead(m) + '<div class="q-text sm">' + esc(s.t) + '</div>' +
        (sold ? '<div class="sold-banner">낙찰! <span style="color:' + C.teamColor(res.winner) + '">' + C.teamName(res.winner) + '</span> · ' + C.won(res.price) + '</div>'
              : '<div class="sold-banner pass">유찰 · 아무 모둠도 사지 않았습니다</div>');
      if (m.status === 'revealed' && rv) {
        html += '<div class="reveal-row"><span class="stamp ' + (rv.a ? 'o' : 'x') + '">' + (rv.a ? 'O' : 'X') + '</span>' +
          '<div><div class="explain">' + esc(rv.e) + '</div>' + (rv.p ? '<span class="page-tag">교과서 ' + esc(rv.p) + '쪽</span>' : '') + '</div></div>';
      } else if (sold) {
        var why = room.reasons && room.reasons[q] && room.reasons[q].why;
        html += '<p class="muted" style="font-size:18px">' + (why ? C.teamName(res.winner) + '이(가) 근거를 보냈습니다.' : C.teamName(res.winner) + '이(가) 이 문장이 옳은 까닭을 쓰는 중입니다…') + '</p>';
      }
      if (m.reveal === 'each') {
        ctl = m.status === 'sold' ? '<button class="btn primary big" data-do="reveal">정답 공개</button>'
          : '<button class="btn primary big" data-do="next">' + (isLast ? '최종 순위 보기' : '다음 문장') + '</button>';
      } else {
        ctl = '<button class="btn primary big" data-do="next">' + (isLast ? '결과 발표로' : '다음 문장') + '</button>';
      }
    } else if (m.status === 'reveal') {
      html = '<div class="q-label">결과 발표 · 카드를 하나씩 공개하세요</div><div class="grid-q" style="margin-top:14px">' +
        C.list(room.sentences).map(function (x, i) {
          var qq = 'q' + i, r = (room.results || {})[qq], v = (room.reveals || {})[qq];
          return '<div class="qcard ' + (v ? (v.a ? 'o' : 'x') : '') + '"><div class="q-label" style="font-size:14px">문장 ' + (i + 1) + '</div>' +
            '<div class="t">' + esc(x.t) + '</div>' +
            '<div class="muted" style="font-size:14px">' + (r && r.winner ? C.teamName(r.winner) + ' · ' + C.won(r.price) : '유찰') + '</div>' +
            (v ? '<div class="row"><span class="tag ' + (v.a ? 'o' : 'x') + '" style="font-size:16px">' + (v.a ? 'O 옳음' : 'X 틀림') + '</span></div><div style="font-size:14px">' + esc(v.e) + '</div>'
               : '<button class="btn sm primary" data-do="revealOne" data-q="' + qq + '">공개</button>') + '</div>';
        }).join('') + '</div>';
      ctl = '<button class="btn" data-do="revealAll">남은 카드 모두 공개</button><span class="grow"></span><button class="btn primary big" data-do="end">최종 순위 보기</button>';
    } else if (m.status === 'ended') {
      var rows = C.scores(room);
      html = '<div class="q-label">최종 순위</div><div class="podium" style="margin-top:14px">' + rows.map(function (t, i) {
        return '<div class="p' + (i === 0 ? ' first' : '') + '"><span class="rank">' + (i + 1) + '위</span>' +
          '<span class="nm" style="color:' + C.teamColor(t.tid) + '">' + t.name + '</span>' +
          '<span class="muted">옳은 문장 ' + t.right + ' · 틀린 문장 ' + t.wrong + '<br>남은 ' + C.won(t.money) + '</span>' +
          '<span class="sc">' + t.score + '점</span></div>';
      }).join('') + '</div>';
      var pend = 0;
      C.entries(room.reasons).forEach(function (e) { ['why', 'fix'].forEach(function (k) { if (e[1][k] && e[1][k].status === 'pending') pend++; }); });
      if (pend) html += '<p class="muted">검토하지 않은 근거가 ' + pend + '개 있습니다. 오른쪽에서 승인하면 순위에 바로 반영됩니다.</p>';
      ctl = '<button class="btn primary" data-do="csv">' + (Store.mode === 'gas' ? '결과를 구글 시트에 저장' : '결과 내려받기 (엑셀용 CSV)') + '</button>' +
        '<button class="btn" data-do="backReveal">문장별 결과 보기</button>';
    }

    st.innerHTML = html;
    ct.innerHTML = ctl;
    if (m.status === 'lobby') drawQr(C.pageUrl('student', code));
    tick();
  }

  function drawQr(url) {
    var box = $('#qr');
    if (!box) return;
    if (typeof qrcode !== 'function') { box.innerHTML = '<div style="color:#111;text-align:center">QR을 불러오지 못했습니다<br>코드를 입력하세요</div>'; return; }
    var qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }

  /* ---------- 진행 버튼 ---------- */
  $('#controls').addEventListener('click', act);
  $('#stage').addEventListener('click', act);
  function act(e) {
    var b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    var m = meta(), d = b.dataset.do;
    if (C.isOrder(m)) { orderAct(d, b); return; }
    if (d === 'first' || d === 'next' || d === 'skip') goNext();
    else if (d === 'start') Store.update(rpath('meta'), { status: 'bidding', endsAt: Store.now() + m.seconds * 1000 });
    else if (d === 'close') Store.set(rpath('meta/endsAt'), Store.now());
    else if (d === 'reveal') revealQ(m.q, true);
    else if (d === 'revealOne') revealQ(b.dataset.q, false);
    else if (d === 'revealAll') C.list(room.sentences).forEach(function (_, i) { if (!(room.reveals || {})['q' + i]) revealQ('q' + i, false); });
    else if (d === 'end') Store.set(rpath('meta/status'), 'ended');
    else if (d === 'backReveal') Store.set(rpath('meta/status'), 'reveal');
    else if (d === 'csv') downloadCsv();
  }

  function goNext() {
    var m = meta();
    if (m.idx + 1 < m.total) {
      var n = m.idx + 1;
      Store.update(rpath('meta'), { status: 'ready', idx: n, q: 'q' + n, endsAt: 0 });
    } else {
      Store.set(rpath('meta/status'), m.reveal === 'end' ? 'reveal' : 'ended');
    }
  }

  function revealQ(q, setStatus) {
    var s = secret[q];
    if (!s) return;
    var upd = {};
    upd['reveals/' + q] = { a: !!s.a, e: s.e || '', p: s.p || '' };
    if (setStatus) upd['meta/status'] = 'revealed';
    Store.update(rpath(), upd);
    C.beep(s.a ? [660, 880] : [330, 247], 0.2);
  }

  /* ---------- 시계: 교사 화면이 마감을 판정 ---------- */
  function tick() {
    var m = meta();
    if (m.status !== 'bidding' && m.status !== 'closing') return;
    var left = Math.max(0, m.endsAt - Store.now());
    var sec = Math.ceil(left / 1000);
    var num = $('#timer-num'), arc = $('#timer-arc'), tm = $('#timer');
    if (num) num.textContent = sec;
    if (arc) arc.setAttribute('stroke-dashoffset', String(282.7 * (1 - Math.min(1, left / (m.seconds * 1000)))));
    if (tm) tm.classList.toggle('hurry', left <= 3000);
    if (m.status === 'bidding' && left <= 0 && !closing) { if (C.isOrder(m)) closeOrderAuction(); else closeAuction(); }
  }
  setInterval(tick, 200);

  function closeAuction() {
    closing = true;
    var m = meta(), q = m.q;
    // 1) 먼저 입찰을 막고  2) 최고가를 읽어  3) 낙찰을 기록
    Store.set(rpath('meta/status'), 'closing')
      .then(function () { return Store.get(rpath('bids/' + q)); })
      .then(function (bid) {
        var teams = room.teams || {};
        var upd = { 'meta/status': 'sold' };
        if (bid && teams[bid.team]) {
          upd['results/' + q] = { winner: bid.team, price: bid.amount };
          upd['teams/' + bid.team + '/money'] = (teams[bid.team].money || 0) - bid.amount;
          C.beep([392, 523, 659], 0.25);
        } else {
          upd['results/' + q] = { winner: '', price: 0 };
        }
        return Store.update(rpath(), upd);
      })
      .catch(function (err) { console.error(err); C.toast('마감 기록 실패: ' + err.message, 'err'); })
      .then(function () { closing = false; });
  }

  /* ---------- 기록 내려받기 ---------- */
  function downloadCsv() {
    var m = meta();
    if (C.isOrder(m)) { saveRows(orderRows()); return; }
    var lines = [['문장 번호', '문장', '정답', '낙찰 모둠', '낙찰가', '근거', '근거 판정', '바로잡기', '바로잡기 판정']];
    var label = { ok: '승인', no: '다시 쓰기', pending: '검토 전' };
    C.list(room.sentences).forEach(function (x, i) {
      var q = 'q' + i, r = (room.results || {})[q] || {}, s = secret[q] || {}, rs = (room.reasons || {})[q] || {};
      lines.push([i + 1, x.t, s.a ? 'O' : 'X', r.winner ? C.teamName(r.winner) : '유찰', r.price || 0,
        rs.why ? rs.why.text + (rs.why.page ? ' (' + rs.why.page + '쪽)' : '') : '', rs.why ? label[rs.why.status] || '' : '',
        rs.fix ? rs.fix.text : '', rs.fix ? label[rs.fix.status] || '' : '']);
    });
    var mem = C.teamMembers(roster);
    lines.push([]);
    lines.push(['순위', '모둠', '점수', '옳은 문장', '틀린 문장', '남은 냥', '모둠원 번호']);
    C.scores(room).forEach(function (t, i) { lines.push([i + 1, t.name, t.score, t.right, t.wrong, t.money, (mem[t.tid] || []).join(' ')]); });
    lines.push([]);
    lines.push(['접속 명단', C.classLabel(m)]);
    lines.push(['번호', '이름', '모둠', '접속 시각']);
    for (var i = 1; i <= (m.maxNo || 0); i++) {
      var s = roster['n' + i];
      lines.push([i, s ? s.name : '(미접속)', s && s.team ? C.teamName(s.team) : '', s ? new Date(s.at).toLocaleTimeString('ko-KR') : '']);
    }
    saveRows(lines);
  }

  function saveRows(lines) {
    var m = meta();
    var d0 = new Date();
    if (Store.mode === 'gas') {
      // 앱스스크립트 판: 연결된 구글 시트에 새 탭으로 저장
      var title = (d0.getMonth() + 1) + '월' + d0.getDate() + '일 ' + C.classLabel(m) + ' ' + code;
      C.toast('구글 시트에 저장하는 중…');
      Store.saveRows(title, lines).then(function (r) { C.toast('시트 탭 "' + r.sheet + '"에 저장했습니다', 'good'); })
        .catch(function (err) { C.toast('저장하지 못했습니다: ' + err.message, 'err'); });
      return;
    }
    var csv = '﻿' + lines.map(function (row) {
      return row.map(function (v) { var s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',');
    }).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var d = new Date();
    a.download = (C.isOrder(m) ? '순서경매_' : '문장경매_') + (m.title || '') + '_' + (d.getMonth() + 1) + '월' + d.getDate() + '일_' + code + '.csv';
    a.click();
  }

  /* ==================== ② 순서 경매 ==================== */
  function createOrderRoom(s, items) {
    return newCode().then(function (c) {
      var grade = Number($('#s-grade').value);
      var meta = {
        teacher: uid, mode: 'order', unit: '원', title: s.title, setGrade: s.grade || '', std: s.std || '', source: s.source || '',
        grade: grade, cls: Number($('#s-cls').value), maxNo: C.GRADES[grade].maxNo,
        teamsMax: Number($('#s-teams').value), budget: Number($('#o-budget').value),
        minBid: Number($('#o-min').value), step: Number($('#o-step').value), retry: Number($('#o-retry').value),
        seconds: Number($('#s-sec').value), status: 'lobby', turnNo: 0, turnIdx: -1, seller: '', card: '', q: '', endsAt: 0,
        total: items.length, createdAt: Store.now()
      };
      // 카드 키는 무작위 글자로 만들어 키만 보고 순서를 알 수 없게 함
      var keys = [], used = {};
      items.forEach(function () { var k; do { k = C.randKey(); } while (used[k]); used[k] = 1; keys.push(k); });
      var cards = {}, info = {};
      items.forEach(function (it, i) { cards[keys[i]] = it.k ? { t: it.t, k: it.k } : { t: it.t }; info[keys[i]] = { p: it.p || '', e: it.e || '', y: it.y || '' }; });
      var upd = {};
      upd['rooms/' + c + '/meta'] = meta;
      upd['rooms/' + c + '/cards'] = cards;
      upd['secrets/' + c] = { order: keys, info: info };
      return Store.update('', upd).then(function () {
        try { localStorage.setItem('auction-teacher-room', c); } catch (e) {}
        C.setUrl(c);
        return openRoom(c);
      });
    });
  }

  function cardText(k) { return ((room.cards || {})[k] || {}).t || ''; }
  function cardKw(k) { return ((room.cards || {})[k] || {}).k || ''; }
  // 짧은 이름: 핵심어가 있으면 핵심어, 없으면 문장 앞부분
  function cardName(k, n) { return cardKw(k) || short(cardText(k), n || 30); }
  function short(t, n) { t = String(t || ''); return t.length > (n || 26) ? t.slice(0, n || 26) + '…' : t; }
  function dealtTeams() { return C.list(meta().turnOrder); }

  function onOrderRoom() {
    var m = meta(), of = room.offer;
    // 판 모둠이 카드를 고르면 교사 화면이 입찰을 시작함
    if (m.status === 'turn' && of && of.turn === m.turnNo && of.team === m.seller && starting !== m.q) {
      if (!of.card) {
        starting = m.q;
        C.toast(C.teamName(of.team) + '이(가) 차례를 넘겼습니다');
        nextTurn();
      } else if (((hands[of.team] || {})[of.card] || 0) >= 2) {
        starting = m.q;
        Store.update(rpath('meta'), { status: 'bidding', card: of.card, endsAt: Store.now() + m.seconds * 1000 });
        C.beep([440, 660], 0.15);
      }
    }
    judgeSubmits();
  }

  /* 제출한 순서 판정: 교사 화면만 정답 순서와 모둠 카드를 볼 수 있음 */
  function judgeSubmits() {
    var m = meta(), order = C.list(secret.order);
    if (!order.length || m.status === 'lobby') return;
    C.entries(room.teams).forEach(function (t) { if (t[1].place > lastPlace) lastPlace = t[1].place; });
    C.entries(room.submits).forEach(function (e) {
      var tid = e[0], s = e[1];
      if (!s || s.status !== 'pending') return;
      var key = tid + ':' + s.at;
      if (judging[key] || !hands[tid]) return;
      judging[key] = true;
      var got = C.list(s.order), hand = hands[tid] || {};
      var hasAll = order.every(function (k) { return hand[k] > 0; });
      var hits = 0;
      order.forEach(function (k, i) { if (got[i] === k) hits++; });
      var tries = (s.tries || 0) + 1, upd = {};
      if (hasAll && hits === order.length) {
        var place = ++lastPlace;
        upd['submits/' + tid] = { order: got, at: s.at, by: s.by || 0, status: 'ok', hits: hits, tries: tries, place: place };
        upd['teams/' + tid + '/place'] = place;
        upd['teams/' + tid + '/finished'] = Store.now();
        C.beep([523, 659, 784, 1047], 0.22);
        C.toast(C.teamName(tid) + ' 완성! ' + place + '등', 'good');
      } else {
        upd['submits/' + tid] = { order: got, at: s.at, by: s.by || 0, status: 'no', hits: hasAll ? hits : 0, tries: tries,
          missing: !hasAll, retryAt: Store.now() + (m.retry || 20) * 1000 };
        C.beep([330, 247], 0.15);
      }
      Store.update(rpath(), upd);
    });
  }

  function pickSeller(from, hs) {
    var order = dealtTeams();
    for (var i = 0; i < order.length; i++) {
      var idx = (from + i) % order.length;
      if (C.dups(hs[order[idx]]).length) return idx;
    }
    return -1;
  }

  function dealCards() {
    var tids = C.entries(room.teams).map(function (e) { return e[0]; }).sort(function (a, b) { return C.teamNo(a) - C.teamNo(b); });
    if (tids.length < 2) { C.toast('모둠이 2개 이상 들어와야 합니다', 'err'); return; }
    var keys = C.list(secret.order);
    var hs = C.deal(keys, tids);
    var order = C.shuffle(tids); // 가위바위보 대신 무작위로 판매 순서를 정함
    var upd = {};
    upd['hands/' + code] = hs;
    tids.forEach(function (t) { upd['rooms/' + code + '/teams/' + t + '/have'] = C.distinct(hs[t]); });
    hands = hs;
    var first = 0;
    for (var i = 0; i < order.length; i++) { if (C.dups(hs[order[i]]).length) { first = i; break; } }
    var mu = { turnOrder: order, turnIdx: first, seller: order[first], turnNo: 1, q: 'o1', card: '', status: 'turn', endsAt: 0, dealtAt: Store.now() };
    Object.keys(mu).forEach(function (k) { upd['rooms/' + code + '/meta/' + k] = mu[k]; });
    Store.update('', upd).then(function () { C.beep([392, 523, 659], 0.2); })
      .catch(function (err) { C.toast('카드를 나눠 주지 못했습니다: ' + err.message, 'err'); });
  }

  function nextTurn() {
    var m = meta(), order = dealtTeams();
    var idx = pickSeller((m.turnIdx || 0) + 1, hands);
    if (idx < 0) { C.toast('팔 수 있는 겹치는 카드가 더 없습니다. 정답을 공개합니다.'); endOrder(); return; }
    var n = (m.turnNo || 0) + 1;
    Store.update(rpath('meta'), { status: 'turn', turnIdx: idx, seller: order[idx], turnNo: n, q: 'o' + n, card: '', endsAt: 0 });
  }

  function endOrder() {
    var order = C.list(secret.order), info = secret.info || {};
    var ans = order.map(function (k) { var f = info[k] || {}; return { k: k, t: cardText(k), kw: cardKw(k), p: f.p || '', e: f.e || '', y: f.y || '' }; });
    Store.update(rpath(), { answer: ans, 'meta/status': 'ended', 'meta/endsAt': 0 });
  }

  function closeOrderAuction() {
    closing = true;
    var m = meta(), q = m.q, card = m.card, seller = m.seller;
    Store.set(rpath('meta/status'), 'closing')
      .then(function () { return Promise.all([Store.get(rpath('bids/' + q)), Store.get('hands/' + code)]); })
      .then(function (r) {
        var bid = r[0], hs = r[1] || {}, teams = room.teams || {}, upd = {};
        var base = 'rooms/' + code + '/';
        upd[base + 'meta/status'] = 'sold';
        var sh = hs[seller] || {};
        if (bid && teams[bid.team] && bid.team !== seller && (sh[card] || 0) >= 2 && bid.amount <= (teams[bid.team].money || 0)) {
          var bh = JSON.parse(JSON.stringify(hs[bid.team] || {}));
          bh[card] = (bh[card] || 0) + 1;
          upd['hands/' + code + '/' + seller + '/' + card] = sh[card] - 1;
          upd['hands/' + code + '/' + bid.team + '/' + card] = bh[card];
          upd[base + 'teams/' + bid.team + '/money'] = (teams[bid.team].money || 0) - bid.amount;
          upd[base + 'teams/' + seller + '/money'] = (teams[seller].money || 0) + bid.amount;
          upd[base + 'teams/' + bid.team + '/have'] = C.distinct(bh);
          upd[base + 'sales/' + q] = { seller: seller, card: card, winner: bid.team, price: bid.amount, n: m.turnNo };
          C.beep([392, 523, 659], 0.25);
        } else {
          upd[base + 'sales/' + q] = { seller: seller, card: card, winner: '', price: 0, n: m.turnNo };
        }
        return Store.update('', upd);
      })
      .catch(function (err) { console.error(err); C.toast('마감 기록 실패: ' + err.message, 'err'); })
      .then(function () { closing = false; });
  }

  function saleLogHtml(n) {
    var all = C.entries(room.sales).map(function (e) { return e[1]; }).sort(function (a, b) { return b.n - a.n; });
    var list = all.slice(0, n || 5);
    var body = list.length ? list.map(function (s) {
      return '<div class="sl-row"><span class="sl-n">' + s.n + '</span>' +
        '<span class="sl-kw">' + esc(cardName(s.card)) + '</span>' +
        '<span class="sl-flow"><b style="color:' + C.teamColor(s.seller) + '">' + C.teamName(s.seller) + '</b> → ' +
        (s.winner ? '<b style="color:' + C.teamColor(s.winner) + '">' + C.teamName(s.winner) + '</b>' : '<span class="muted">유찰</span>') + '</span>' +
        '<span class="sl-price">' + (s.winner ? C.won(s.price) : '-') + '</span></div>';
    }).join('') : '<div class="sl-empty">아직 거래가 없습니다. 첫 판매부터 여기에 쌓입니다.</div>';
    return '<div class="sale-log"><div class="sl-head">판매 기록 <span class="muted">' + all.length + '건' + (all.length > list.length ? ' · 최근 ' + list.length + '건' : '') + '</span></div>' + body + '</div>';
  }
  /* 모둠별 진행판: 모은 문장 칸과 남은 돈을 크게 보여 줌 */
  function progressHtml() {
    var m = meta(), N = m.total || 0;
    return '<div class="prog">' + dealtTeams().map(function (t) {
      var tm = (room.teams || {})[t] || {}, have = tm.have || 0, now = t === m.seller, pips = '';
      for (var i = 0; i < N; i++) pips += '<i' + (i < have ? ' style="background:' + C.teamColor(t) + '"' : '') + '></i>';
      return '<div class="pg' + (now ? ' now' : '') + '" style="border-color:' + (now ? C.teamColor(t) : 'var(--line)') + '">' +
        '<div class="pg-top"><b style="color:' + C.teamColor(t) + '">' + C.teamName(t) + '</b>' +
        (tm.place ? '<span class="tag ok">완성 ' + tm.place + '등</span>' : now ? '<span class="tag pending">판매 차례</span>' : '') + '</div>' +
        '<div class="pips">' + pips + '</div>' +
        '<div class="pg-bot"><span>문장 <b>' + have + '</b> / ' + N + '</span><span>' + C.won(tm.money) + '</span></div></div>';
    }).join('') + '</div>';
  }
  function turnChips() {
    var m = meta();
    return '<div class="turn-chips">' + dealtTeams().map(function (t) {
      var now = t === m.seller;
      return '<span class="' + (now ? 'now' : '') + '" style="border-color:' + C.teamColor(t) + ';' + (now ? 'background:' + C.teamColor(t) : 'color:' + C.teamColor(t)) + '">' + C.teamName(t) + '</span>';
    }).join('') + '</div>';
  }

  function renderOrderStage() {
    var m = meta(), st = $('#stage'), ct = $('#controls'), html = '', ctl = '';
    var teamsJoined = C.entries(room.teams).length;
    var ranks = C.orderRanks(room), allDone = ranks.length > 0 && ranks.every(function (r) { return r.place; });
    var head = '<div class="q-label">판매 ' + (m.turnNo || 0) + ' · ' + m.total + '문장 순서 맞히기</div>';

    if (m.status === 'lobby') {
      var url = C.pageUrl('student', code);
      var chips = '', mem = C.teamMembers(roster), logged = C.entries(roster).length;
      for (var i = 1; i <= m.teamsMax; i++) {
        var on = room.teams && room.teams['t' + i];
        chips += '<span class="chip' + (on ? ' on' : '') + '" style="' + (on ? 'background:' + C.teamColor('t' + i) + ';border-color:' + C.teamColor('t' + i) : '') + '">' + i + '모둠' +
          (mem['t' + i] ? ' · ' + mem['t' + i].join(', ') + '번' : '') + '</span>';
      }
      html = '<div class="lobby"><div class="qr" id="qr"></div><div>' +
        '<div class="q-label">② 순서 경매 · ' + esc(m.title) + '</div>' +
        '<div class="muted" style="font-size:20px">' + C.classLabel(m) + ' · 학년, 반, 번호, 이름을 넣고 접속하세요</div>' +
        '<div class="big-code">' + code + '</div>' +
        '<div class="join-url">' + esc(url) + '</div>' +
        '<div class="att-big">접속 ' + logged + ' / ' + m.maxNo + '명</div>' +
        '<div class="chips">' + chips + '</div>' +
        '<p class="muted" style="margin:16px 0 0">모둠마다 ' + C.won(m.budget) + '과 문장 카드 ' + m.total + '장을 받습니다. 겹치는 카드는 팔고, 없는 카드는 사서 <b>사건이 일어난 순서대로</b> 가장 먼저 완성하세요! 경매는 ' + C.won(m.minBid) + '부터 ' + C.won(m.step) + '씩 올라갑니다.</p>' +
        (m.std ? '<p class="muted" style="font-size:14px;margin:8px 0 0">' + esc(m.std) + '</p>' : '') +
        '</div></div>';
      ctl = '<button class="btn primary big" data-do="deal"' + (teamsJoined >= 2 ? '' : ' disabled') + '>카드 나눠 주기</button>' +
        '<span class="muted">' + teamsJoined + '개 모둠 입장 · 2개 모둠 이상이면 시작할 수 있습니다</span>';
    } else if (m.status === 'turn') {
      html = head + '<div class="q-text"><span style="color:' + C.teamColor(m.seller) + '">' + C.teamName(m.seller) + '</span>이(가) 팔 카드를 고르는 중<span class="dots"></span></div>' +
        '<p class="muted" style="font-size:20px;margin:10px 0 0">겹치는 카드 1장을 내놓습니다. 다른 모둠은 우리에게 없는 문장인지 잘 듣고 판단하세요.</p>' +
        progressHtml() + saleLogHtml(5);
      ctl = '<button class="btn" data-do="skipTurn">이 모둠 넘기기</button><span class="grow"></span>' +
        '<button class="btn ghost" data-do="endOrder">경매 끝내고 정답 공개</button>';
    } else if (m.status === 'bidding' || m.status === 'closing') {
      var bid = room.bids && room.bids[m.q];
      html = head + '<div class="muted" style="font-size:20px;margin-top:6px">판매: <b style="color:' + C.teamColor(m.seller) + '">' + C.teamName(m.seller) + '</b></div>' +
        (cardKw(m.card) ? '<div class="kw-big">' + esc(cardKw(m.card)) + '</div>' : '') +
        '<div class="q-text sm" style="font-size:clamp(20px,2.4vw,32px)">' + esc(cardText(m.card)) + '</div>' +
        '<div class="bid-row">' + timerSvg() + '<div class="top-bid">' +
        '<div class="label">현재 최고가</div>' +
        '<div class="amount" id="top-amount">' + C.won(bid ? bid.amount : 0) + '</div>' +
        '<div class="who" style="color:' + (bid ? C.teamColor(bid.team) : 'var(--muted)') + '">' + (bid ? C.teamName(bid.team) : '아직 입찰 없음 · ' + C.won(m.minBid) + '부터') + '</div>' +
        '</div></div>' +
        '<div class="bidlog">' + bidLog.map(function (b) { return '<span style="border-left:4px solid ' + C.teamColor(b.team) + '">' + C.teamName(b.team) + ' ' + C.won(b.amount) + '</span>'; }).join('') + '</div>';
      ctl = m.status === 'closing' ? '<span class="muted">마감하는 중…</span>' : '<button class="btn" data-do="close">지금 마감</button>';
    } else if (m.status === 'sold') {
      var sale = (room.sales || {})[m.q];
      html = head + (cardKw(m.card) ? '<div class="kw-big">' + esc(cardKw(m.card)) + '</div>' : '') + '<div class="q-text sm">' + esc(cardText(m.card)) + '</div>' +
        (sale && sale.winner
          ? '<div class="sold-banner">낙찰! <span style="color:' + C.teamColor(sale.winner) + '">' + C.teamName(sale.winner) + '</span> · ' + C.won(sale.price) + '</div>' +
            '<p class="muted" style="font-size:18px;margin:0">' + C.teamName(sale.winner) + '이(가) ' + C.teamName(sale.seller) + '에 ' + C.won(sale.price) + '을 냈습니다.</p>'
          : '<div class="sold-banner pass">유찰 · 카드는 ' + C.teamName(m.seller) + '에 남습니다</div>') +
        progressHtml() + saleLogHtml(4);
      ctl = allDone
        ? '<button class="btn primary big" data-do="endOrder">모든 모둠 완성! 정답 공개</button>'
        : '<button class="btn primary big" data-do="nextTurn">다음 차례</button><span class="grow"></span><button class="btn ghost" data-do="endOrder">경매 끝내고 정답 공개</button>';
    } else if (m.status === 'ended') {
      html = '<div class="q-label">최종 순위</div><div class="podium" style="margin-top:14px">' + ranks.map(function (t, i) {
        return '<div class="p' + (i === 0 ? ' first' : '') + '"><span class="rank">' + (i + 1) + '위</span>' +
          '<span class="nm" style="color:' + C.teamColor(t.tid) + '">' + t.name + '</span>' +
          '<span class="muted">' + (t.place ? '순서 완성 ' + t.place + '등 · 제출 ' + t.tries + '번' : '모은 문장 ' + t.have + ' / ' + t.total) + '<br>남은 ' + C.won(t.money) + '</span>' +
          '<span class="sc">' + (t.place ? '완성' : t.have + '/' + t.total) + '</span></div>';
      }).join('') + '</div>' +
        '<div class="q-label" style="margin-top:22px">정답 순서 · 앞 사건이 다음 사건을 어떻게 불러왔는지 이야기해 보세요</div>' +
        '<ol class="answer-list">' + C.list(room.answer).map(function (a, i) {
          return '<li><span class="n">' + (i + 1) + '</span><div>' + (a.kw ? '<div class="kw">' + esc(a.kw) + '</div>' : '') + '<div class="t">' + esc(a.t) + '</div>' +
            '<div class="e">' + (a.y ? '<b>' + esc(a.y) + '</b> · ' : '') + esc(a.e) + (a.p ? ' <span class="page-tag" style="margin:0 0 0 4px">교과서 ' + esc(a.p) + '쪽</span>' : '') + '</div></div></li>';
        }).join('') + '</ol>';
      ctl = '<button class="btn primary" data-do="csv">' + (Store.mode === 'gas' ? '결과를 구글 시트에 저장' : '결과 내려받기 (엑셀용 CSV)') + '</button>';
    }
    st.innerHTML = html;
    ct.innerHTML = ctl;
    if (m.status === 'lobby') drawQr(C.pageUrl('student', code));
    tick();
  }

  function orderAct(d) {
    var m = meta();
    if (d === 'deal') dealCards();
    else if (d === 'skipTurn') { starting = m.q; nextTurn(); }
    else if (d === 'nextTurn') nextTurn();
    else if (d === 'close') Store.set(rpath('meta/endsAt'), Store.now());
    else if (d === 'endOrder') { if (confirm('경매를 끝내고 정답 순서를 공개할까요?')) endOrder(); }
    else if (d === 'csv') downloadCsv();
  }

  function renderOrderBoard() {
    var rows = C.orderRanks(room), mem = C.teamMembers(roster);
    $('#board').innerHTML = rows.length ? rows.map(function (t) {
      var pct = t.total ? Math.round(t.have / t.total * 100) : 0;
      return '<div class="team-row"><span class="dot" style="background:' + C.teamColor(t.tid) + '"></span>' +
        '<span class="nm">' + t.name + '<div class="members">' + (mem[t.tid] ? mem[t.tid].join(', ') + '번' : '') + '</div>' +
        '<div class="have-bar"><i style="width:' + pct + '%"></i></div></span>' +
        '<span class="mn">' + C.won(t.money) + '<br>문장 ' + t.have + '/' + t.total + '</span>' +
        '<span class="sc">' + (t.place ? t.place + '등' : '') + '</span></div>';
    }).join('') : '<p class="muted" style="margin:0">아직 들어온 모둠이 없습니다.</p>';
  }

  function renderOrderReview() {
    var subs = C.entries(room.submits);
    $('#rv-count').textContent = subs.filter(function (e) { return e[1].status === 'ok'; }).length + '모둠 완성';
    if (!subs.length) { $('#review').innerHTML = '<p class="muted" style="margin:0">모둠이 순서를 제출하면 자동으로 판정해 여기에 나타납니다.</p>'; return; }
    var total = meta().total;
    $('#review').innerHTML = subs.sort(function (a, b) { return (b[1].at || 0) - (a[1].at || 0); }).map(function (e) {
      var s = e[1], by = s.by && roster['n' + s.by] ? ' (' + s.by + '번 ' + esc(roster['n' + s.by].name) + ')' : '';
      var tag = s.status === 'ok' ? '<span class="tag ok">완성 ' + s.place + '등</span>'
        : s.status === 'no' ? '<span class="tag no">' + (s.missing ? '카드 부족' : '맞은 칸 ' + s.hits + '/' + total) + '</span>'
        : '<span class="tag pending">판정 중</span>';
      return '<div class="review-item"><div class="head"><span><b style="color:' + C.teamColor(e[0]) + '">' + C.teamName(e[0]) + '</b>' + by + '</span><span>' + tag + ' 제출 ' + (s.tries || 1) + '번</span></div></div>';
    }).join('');
  }

  function orderRows() {
    var m = meta(), mem = C.teamMembers(roster), info = secret.info || {};
    var lines = [['순서 경매', m.title, C.classLabel(m)], [], ['정답 순서', '문장', '교과서 쪽']];
    C.list(secret.order).forEach(function (k, i) { lines.push([i + 1, cardText(k), (info[k] || {}).p || '']); });
    lines.push([]);
    lines.push(['판매 번호', '판 모둠', '산 모둠', '가격', '문장']);
    C.entries(room.sales).map(function (e) { return e[1]; }).sort(function (a, b) { return a.n - b.n; }).forEach(function (s) {
      lines.push([s.n, C.teamName(s.seller), s.winner ? C.teamName(s.winner) : '유찰', s.price || 0, cardText(s.card)]);
    });
    lines.push([]);
    lines.push(['순위', '모둠', '완성 등수', '모은 문장', '제출 횟수', '마지막 제출 맞은 칸', '남은 돈', '모둠원 번호']);
    C.orderRanks(room).forEach(function (t, i) {
      var s = (room.submits || {})[t.tid] || {};
      lines.push([i + 1, t.name, t.place || '', t.have + '/' + t.total, t.tries, s.status ? (s.missing ? '카드 부족' : s.hits + '/' + t.total) : '', t.money, (mem[t.tid] || []).join(' ')]);
    });
    lines.push([]);
    lines.push(['접속 명단', C.classLabel(m)]);
    lines.push(['번호', '이름', '모둠', '접속 시각']);
    for (var i = 1; i <= (m.maxNo || 0); i++) {
      var r = roster['n' + i];
      lines.push([i, r ? r.name : '(미접속)', r && r.team ? C.teamName(r.team) : '', r ? new Date(r.at).toLocaleTimeString('ko-KR') : '']);
    }
    return lines;
  }

  /* ---------- 시작 ---------- */
  Store.init().then(function (r) {
    uid = r.uid;
    C.modeBadge();
    if (Store.setPoll) Store.setPoll(1000);
    setMode(C.param('mode') === 'order' ? 'order' : 'judge');
    var c = C.param('room');
    if (!c) { try { c = localStorage.getItem('auction-teacher-room'); } catch (e) {} }
    if (c) openRoom(c);
  }).catch(function (err) {
    console.error(err);
    C.toast('연결하지 못했습니다: ' + err.message, 'err');
  });
})();
