/* 모둠 화면 — 입장, 입찰, 근거·바로잡기 제출 */
(function () {
  var $ = C.$, esc = C.esc;
  var uid = null, code = null, room = {}, myTeam = null, unsub = null;
  var mainKey = '', tasksKey = '', drafts = {}, bidding = false;

  // 내 정보: 이 탭(sessionStorage)에 두고, 다음 로그인 칸 채우기용으로 localStorage에도 남김
  var me = null; // { grade, cls, no, name, code }
  try { me = JSON.parse(sessionStorage.getItem('auction-me') || 'null'); } catch (e) {}

  function show(id) {
    ['v-login', 'v-slot', 'v-main'].forEach(function (v) { $('#' + v).classList.toggle('hide', v !== id); });
  }
  function meta() { return room.meta || {}; }
  function sentence(q) { var arr = C.list(room.sentences); return arr[Number(String(q).slice(1))] || {}; }
  function rpath(p) { return 'rooms/' + code + (p ? '/' + p : ''); }

  /* ---------- 로그인: 학년·반·번호·이름 ---------- */
  function fillNo() {
    var g = C.GRADES[$('#in-grade').value], sel = $('#in-no'), keep = sel.value;
    var html = '<option value="">선택</option>';
    if (g) for (var i = 1; i <= g.maxNo; i++) html += '<option>' + i + '</option>';
    sel.innerHTML = html;
    if (keep && g && Number(keep) <= g.maxNo) sel.value = keep;
  }
  $('#in-grade').addEventListener('change', fillNo);

  function askLogin(msg) {
    show('v-login');
    renderHead();
    if (msg) C.toast(msg, 'err');
    var last = null;
    try { last = JSON.parse(localStorage.getItem('auction-last') || 'null'); } catch (e) {}
    var c = code || C.param('room') || '';
    if (c && !$('#code-in').value) $('#code-in').value = c;
    if (last && !$('#in-grade').value) {
      $('#in-grade').value = String(last.grade); fillNo();
      $('#in-cls').value = String(last.cls); $('#in-no').value = String(last.no); $('#in-name').value = last.name;
    }
  }

  $('#login-go').onclick = function () {
    var c = $('#code-in').value.replace(/\D/g, '');
    var g = Number($('#in-grade').value), k = Number($('#in-cls').value), n = Number($('#in-no').value);
    var name = $('#in-name').value.replace(/\s+/g, ' ').trim();
    if (c.length !== 4) { C.toast('입장 코드 4자리를 입력하세요', 'err'); return; }
    if (!g || !k || !n) { C.toast('학년, 반, 번호를 모두 고르세요', 'err'); return; }
    if (!/^[가-힣a-zA-Z ]{2,10}$/.test(name)) { C.toast('이름을 2~10자로 바르게 입력하세요', 'err'); return; }
    $('#login-go').disabled = true;
    login(c, { grade: g, cls: k, no: n, name: name }).then(function () { $('#login-go').disabled = false; });
  };

  function login(c, info) {
    return Store.get('rooms/' + c + '/meta').then(function (m) {
      if (!m) { C.toast('그런 경매장이 없습니다. 입장 코드를 확인하세요.', 'err'); return; }
      if (m.grade !== info.grade || m.cls !== info.cls) {
        C.toast('이 경매장은 ' + C.classLabel(m) + ' 경매장입니다. 학년과 반을 확인하세요.', 'err'); return;
      }
      if (info.no > m.maxNo) { C.toast(m.grade + '학년 번호는 1~' + m.maxNo + '번입니다', 'err'); return; }
      var path = 'rosters/' + c + '/n' + info.no;
      var entry = { uid: uid, no: info.no, name: info.name, at: Store.now() };
      // 같은 번호에 다른 기기가 이미 들어와 있으면 막는다(Firebase는 규칙이, 시연 모드는 여기서 확인)
      var check = Store.mode === 'local'
        ? Store.get(path).then(function (cur) { if (cur && cur.uid !== uid) throw new Error('taken'); })
        : Promise.resolve();
      return check
        .then(function () { return Store.set(path, entry); })
        .then(function () { return Store.update('rooms/' + c + '/members/' + uid, { no: info.no, at: Store.now() }); })
        .then(function () {
          me = { grade: info.grade, cls: info.cls, no: info.no, name: info.name, code: c };
          try {
            sessionStorage.setItem('auction-me', JSON.stringify(me));
            localStorage.setItem('auction-last', JSON.stringify(me));
          } catch (e) {}
          C.toast(info.no + '번 ' + info.name + ' 접속!', 'good');
          enter(c);
        })
        .catch(function (err) {
          if (err.message === 'taken' || /permission/i.test(err.message)) C.toast(info.no + '번은 이미 다른 기기로 접속했습니다. 선생님께 말씀하세요.', 'err');
          else C.toast('접속하지 못했습니다: ' + err.message, 'err');
        });
    });
  }

  function enter(c) {
    code = c;
    C.setUrl(c);
    if (unsub) unsub();
    unsub = Store.on('rooms/' + c, function (r) { room = r || {}; onRoom(); });
  }

  function myMember() { return (room.members || {})[uid] || null; }

  function renderSlots() {
    var m = meta(), html = '', counts = {};
    C.entries(room.members).forEach(function (e) { if (e[1].team) counts[e[1].team] = (counts[e[1].team] || 0) + 1; });
    var dealt = m.turnOrder ? C.list(m.turnOrder) : null;
    for (var i = 1; i <= (m.teamsMax || 6); i++) {
      var t = 't' + i;
      if (dealt && dealt.indexOf(t) < 0) continue;
      html += '<button class="slot" data-t="' + t + '" style="border-color:' + C.teamColor(t) + ';color:' + C.teamColor(t) + '">' + i + '모둠' +
        '<small style="display:block;font-size:12px;color:var(--muted);font-weight:700">' + (counts[t] || 0) + '명</small></button>';
    }
    $('#slots').innerHTML = html;
    $('#slot-who').textContent = me ? C.classLabel(me) + ' ' + me.no + '번 ' + me.name + ' · 내 모둠 번호를 고르세요.' : '';
  }
  $('#slots').addEventListener('click', function (e) {
    var b = e.target.closest('.slot');
    if (!b || b.disabled) return;
    var tid = b.dataset.t, m = meta();
    b.disabled = true;
    // 모둠 지갑은 처음 들어온 모둠원이 만든다
    Store.tx(rpath('teams/' + tid), function (cur) {
      if (cur) return;
      return { money: m.budget, joinedAt: Store.now() };
    }).then(function () {
      var upd = {};
      upd['rooms/' + code + '/members/' + uid + '/team'] = tid;
      upd['rosters/' + code + '/n' + me.no + '/team'] = tid;
      return Store.update('', upd);
    }).then(function () {
      C.toast(C.teamName(tid) + '으로 들어왔습니다', 'good');
    }).catch(function (err) { C.toast('들어가지 못했습니다: ' + err.message, 'err'); b.disabled = false; });
  });

  /* ---------- 실시간 반영 ---------- */
  function onRoom() {
    if (!room.meta) { askLogin('경매장이 닫혔습니다.'); return; }
    var mm = myMember();
    if (!mm || !me || me.code !== code) {
      if (unsub) { unsub(); unsub = null; }
      var kicked = !mm && me && me.code === code;
      me = null;
      try { sessionStorage.removeItem('auction-me'); } catch (e) {}
      askLogin(kicked ? '선생님이 접속을 해제했습니다. 다시 로그인하세요.' : '');
      return;
    }
    // 앱스스크립트 판: 입찰 중에는 자주, 평소에는 천천히 새 값을 가져옴
    if (Store.setPoll) Store.setPoll(room.meta.status === 'bidding' || room.meta.status === 'ready' || room.meta.status === 'turn' ? 1200 : 2500);
    C.unit = room.meta.unit || '냥';
    myTeam = mm.team || null;
    if (!myTeam || !(room.teams || {})[myTeam]) { myTeam = null; show('v-slot'); renderSlots(); renderHead(); syncTabs(); return; }
    if (C.isOrder(room.meta)) watchHand();
    show('v-main');
    syncTabs();
    renderHead();
    renderMain();
    renderTasks();
  }

  function myScore() {
    var s = C.scores(room).filter(function (t) { return t.tid === myTeam; })[0];
    return s || { score: 0, money: 0 };
  }

  function renderHead() {
    var md = myTeam && room.meta ? ' · <span class="mode-chip">' + (C.isOrder(room.meta) ? '② 순서 경매' : '① 옳은 문장 경매') + '</span>' : '';
    var who = me ? '<span class="muted" style="font-weight:700;font-size:13px;display:block;line-height:1.2">' + me.no + '번 ' + esc(me.name) + md + '</span>' : '';
    if (!myTeam) {
      $('#h-team').innerHTML = me ? '<span>' + who + '<span class="brand" style="font-size:16px">모둠 고르기</span></span>' : '<span class="brand"><span class="gavel">⚖</span>문장 경매</span>';
      $('#h-money').textContent = '';
      return;
    }
    var s = myScore();
    var badge = C.isOrder(meta()) ? '문장 ' + ((room.teams[myTeam] || {}).have || 0) + '/' + (meta().total || 0) : s.score + '점';
    $('#h-team').innerHTML = '<span class="dot" style="background:' + C.teamColor(myTeam) + '"></span><span>' + who + C.teamName(myTeam) +
      ' <span class="muted" style="font-weight:700;font-size:15px">' + badge + '</span></span>';
    $('#h-money').textContent = C.won(room.teams[myTeam].money);
  }

  function renderMain() {
    if (C.isOrder(meta())) {
      var om = meta(), sale = (room.sales || {})[om.q];
      var ok = [om.status, om.q, om.seller, om.card, sale ? sale.winner : '', JSON.stringify(hand),
        room.offer && room.offer.turn === om.turnNo ? 1 : 0, C.entries(room.teams).length].join('|');
      if (om.status === 'ended') ok += JSON.stringify(C.orderRanks(room)) + ((room.arrange || {})[myTeam] || '');
      if (ok !== mainKey) { mainKey = ok; $('#main').innerHTML = orderMainHtml(om); }
      updateBid();
      return;
    }
    var m = meta(), q = m.q, res = (room.results || {})[q], rv = (room.reveals || {})[q];
    var key = [m.status, q, res ? res.winner : '', rv ? 'r' : ''].join('|');
    if (m.status === 'ended') key += '|' + JSON.stringify(C.scores(room));
    if (m.status === 'reveal') key += '|' + Object.keys(room.reveals || {}).length;
    if (m.status === 'lobby') key += '|' + C.entries(room.teams).length;
    if (key !== mainKey) {
      mainKey = key;
      $('#main').innerHTML = mainHtml(m, q, res, rv);
    }
    updateBid();
  }

  function mainHtml(m, q, res, rv) {
    var s = sentence(q), head = q ? '<div class="q-label">문장 ' + (m.idx + 1) + ' / ' + m.total + '</div>' : '';
    if (m.status === 'lobby') {
      return '<div class="waiting">선생님이 경매를 시작하기를 기다리는 중<span class="dots"></span></div>' +
        '<p class="muted center" style="margin:0">' + C.entries(room.teams).length + '개 모둠 입장 · 우리 예산 ' + C.won(m.budget) + '</p>' +
        '<p class="center" style="margin:14px 0 0">옳은 문장만 사세요. 낙찰받으면 교과서 근거를 써야 합니다.</p>';
    }
    if (m.status === 'ready') {
      return head + '<div class="q-text">' + esc(s.t) + '</div>' +
        '<p class="muted" style="margin:10px 0 0">모둠원과 의논하세요. 이 문장이 옳은가요? 교과서 어느 쪽에 근거가 있나요? 얼마까지 쓸 수 있나요?</p>';
    }
    if (m.status === 'bidding' || m.status === 'closing') {
      return head + '<div class="q-text">' + esc(s.t) + '</div>' +
        '<div class="s-timer" id="s-timer"></div>' +
        '<div class="s-top" id="s-top"></div>' +
        '<div class="bid-btns" id="bid-btns"></div>';
    }
    if (m.status === 'sold' || m.status === 'revealed') {
      var mine = res && res.winner === myTeam;
      var h = head + '<div class="q-text" style="font-size:19px">' + esc(s.t) + '</div>';
      if (!res || !res.winner) h += '<p class="center" style="font-size:20px;font-weight:800">유찰 · 아무 모둠도 사지 않았어요</p>';
      else if (mine) h += '<p class="center" style="font-size:22px;font-weight:900;color:var(--amber2)">낙찰! ' + C.won(res.price) + '</p>' +
        (rv ? '' : '<p class="center muted" style="margin:0">아래에서 이 문장이 옳은 까닭을 쓰세요.</p>');
      else h += '<p class="center" style="font-size:20px;font-weight:800"><span style="color:' + C.teamColor(res.winner) + '">' + C.teamName(res.winner) + '</span>이(가) ' + C.won(res.price) + '에 낙찰</p>';
      if (rv) h += revealHtml(rv);
      else if (m.reveal === 'end') h += '<p class="muted center" style="margin:0">정답은 마지막에 한꺼번에 공개됩니다.</p>';
      return h;
    }
    if (m.status === 'reveal') {
      var n = Object.keys(room.reveals || {}).length;
      return '<div class="waiting">결과 발표 중 · ' + n + ' / ' + m.total + ' 공개</div>' +
        '<p class="muted center" style="margin:0">아래 "우리가 산 문장"에서 정답을 확인하고, 틀린 문장은 바로잡으세요.</p>';
    }
    if (m.status === 'ended') {
      return '<div class="q-label">최종 순위</div>' + C.scores(room).map(function (t, i) {
        var me = t.tid === myTeam;
        return '<div class="team-row" style="' + (me ? 'background:#1c1708;border-radius:10px' : '') + '"><span class="dot" style="background:' + C.teamColor(t.tid) + '"></span>' +
          '<span class="nm">' + (i + 1) + '위 ' + t.name + (me ? ' (우리)' : '') + '</span><span class="mn">' + C.won(t.money) + '</span><span class="sc">' + t.score + '점</span></div>';
      }).join('') + '<p class="muted" style="margin:12px 0 0;font-size:14px">오늘 가장 헷갈렸던 개념과 바로잡은 내용을 워크북에 한 줄로 적어 두세요.</p>';
    }
    return '<div class="waiting">연결 중<span class="dots"></span></div>';
  }

  function revealHtml(rv) {
    return '<div class="reveal-row" style="align-items:flex-start"><span class="stamp ' + (rv.a ? 'o' : 'x') + '" style="width:64px;height:64px;font-size:38px;border-width:5px;margin-right:10px">' + (rv.a ? 'O' : 'X') + '</span>' +
      '<div><div>' + esc(rv.e) + '</div>' + (rv.p ? '<span class="page-tag">교과서 ' + esc(rv.p) + '쪽</span>' : '') + '</div></div>';
  }

  /* 입찰 부분만 자주 갱신 */
  function updateBid() {
    var m = meta();
    if (m.status !== 'bidding' && m.status !== 'closing') return;
    var bid = room.bids && room.bids[m.q];
    var money = room.teams[myTeam].money;
    var left = Math.max(0, m.endsAt - Store.now());
    var tm = $('#s-timer');
    if (tm) { tm.textContent = m.status === 'closing' || left <= 0 ? '마감!' : Math.ceil(left / 1000) + '초'; tm.classList.toggle('hurry', left <= 3000); }
    var top = $('#s-top');
    if (top) {
      var mineTop = bid && bid.team === myTeam;
      top.className = 's-top' + (mineTop ? ' mine' : '');
      top.innerHTML = bid ? (mineTop ? '우리가 최고가! <b>' + C.won(bid.amount) + '</b>' : '<span style="color:' + C.teamColor(bid.team) + '">' + C.teamName(bid.team) + '</span> 최고가 <b>' + C.won(bid.amount) + '</b>')
        : '아직 입찰이 없어요';
    }
    var box = $('#bid-btns');
    if (box) {
      var step = m.step || 50, base = bid ? bid.amount : (m.minBid ? m.minBid - step : 0);
      var amts = [base + step, base + step * 2, base + step * 4];
      var open = m.status === 'bidding' && left > 0;
      var html = amts.map(function (a, i) {
        var dis = !open || bidding || a > money || (bid && bid.team === myTeam);
        return '<button class="btn ' + (i === 0 ? 'primary' : '') + '" data-amt="' + a + '"' + (dis ? ' disabled' : '') + '>' + C.won(a) + '<small>+' + (a - base) + '</small></button>';
      }).join('');
      if (box.dataset.html !== html) { box.innerHTML = html; box.dataset.html = html; }
    }
  }
  setInterval(function () { if (myTeam && room.meta) updateBid(); }, 250);
  // 순서 경매: 다시 내기까지 남은 초를 갱신
  setInterval(function () { if (myTeam && C.isOrder(room.meta)) renderOrderTasks(); }, 1000);

  $('#main').addEventListener('click', function (e) {
    var sb = e.target.closest('button[data-sell]');
    if (sb && !sb.disabled) { sellCard(sb.dataset.sell); return; }
    var b = e.target.closest('button[data-amt]');
    if (!b || b.disabled) return;
    placeBid(Number(b.dataset.amt));
  });

  function placeBid(amt) {
    var m = meta(), q = m.q;
    if (m.status !== 'bidding' || Store.now() > m.endsAt) return;
    if (amt > room.teams[myTeam].money) { C.toast('남은 냥이 부족해요', 'err'); return; }
    bidding = true; updateBid();
    Store.tx(rpath('bids/' + q), function (cur) {
      if (cur && cur.amount >= amt) return; // 다른 모둠이 먼저 같은 값 이상을 부름
      return { team: myTeam, amount: amt, at: Store.now() };
    }).then(function (r) {
      if (!r.committed) C.toast('다른 모둠이 먼저 입찰했어요. 다시 부르세요!', 'err');
    }).catch(function () {
      C.toast('입찰이 마감되었거나 받아들여지지 않았어요', 'err');
    }).then(function () { bidding = false; updateBid(); });
  }

  /* ---------- 우리가 산 문장: 근거·바로잡기 ---------- */
  function renderTasks() {
    if (C.isOrder(meta())) { renderOrderTasks(); return; }
    var mineQs = C.entries(room.results).filter(function (e) { return e[1].winner === myTeam; }).map(function (e) { return e[0]; });
    mineQs.sort(function (a, b) { return Number(a.slice(1)) - Number(b.slice(1)); });
    var reasons = room.reasons || {}, reveals = room.reveals || {};
    var key = JSON.stringify(mineQs.map(function (q) {
      var r = reasons[q] || {};
      return [q, reveals[q] ? reveals[q].a : null, r.why ? r.why.status : '', r.fix ? r.fix.status : ''];
    }));
    if (key === tasksKey) return;
    tasksKey = key;
    if (!mineQs.length) { $('#tasks').innerHTML = ''; return; }
    var label = { pending: ['pending', '선생님 검토 중'], ok: ['ok', '승인'], no: ['no', '다시 쓰기'] };
    $('#tasks').innerHTML = '<h3 style="margin:22px 0 4px">우리가 산 문장</h3>' + mineQs.map(function (q) {
      var s = sentence(q), res = room.results[q], rv = reveals[q], r = reasons[q] || {};
      var h = '<div class="task"><div class="row" style="justify-content:space-between"><span class="q-label" style="font-size:14px">문장 ' + (Number(q.slice(1)) + 1) + ' · ' + C.won(res.price) + '</span>' +
        (rv ? '<span class="tag ' + (rv.a ? 'o' : 'x') + '">' + (rv.a ? 'O 옳음' : 'X 틀림') + '</span>' : '<span class="tag">정답 공개 전</span>') + '</div>' +
        '<div class="t" style="margin:6px 0">' + esc(s.t) + '</div>';
      // 근거: 옳다고 판단한 까닭
      if (r.why && r.why.status !== 'no') {
        h += '<div style="font-size:14px"><span class="tag ' + label[r.why.status][0] + '">근거 · ' + label[r.why.status][1] + '</span> ' + esc(r.why.text) + '</div>';
      } else if (!rv || rv.a) {
        h += formHtml(q, 'why', r.why && r.why.status === 'no'
          ? '선생님이 다시 써 보라고 했어요. 핵심 용어와 관련 사건을 연결해 보세요.'
          : '이 문장이 옳다고 판단한 까닭을 쓰세요. 관련된 사건이나 개념을 하나 이상 연결하세요.');
      }
      // 바로잡기: 틀린 문장을 산 경우
      if (rv && !rv.a) {
        if (r.fix && r.fix.status !== 'no') {
          h += '<div style="font-size:14px;margin-top:6px"><span class="tag ' + label[r.fix.status][0] + '">바로잡기 · ' + label[r.fix.status][1] + '</span> ' + esc(r.fix.text) + '</div>';
        } else {
          h += formHtml(q, 'fix', r.fix && r.fix.status === 'no'
            ? '선생님이 다시 써 보라고 했어요. 틀린 부분을 정확히 짚어 고쳐 쓰세요.'
            : '틀린 문장을 샀어요. 어디가 틀렸는지 찾아 바르게 고쳐 쓰면 +5점!');
        }
      }
      return h + '</div>';
    }).join('');
  }

  function formHtml(q, kind, guide) {
    var d = drafts[q + kind] || {};
    return '<p class="muted" style="margin:6px 0;font-size:14px">' + guide + '</p>' +
      '<textarea data-q="' + q + '" data-k="' + kind + '" data-f="text" placeholder="' + (kind === 'why' ? '예) 트루먼 독트린 이후 미국은 마셜 계획으로…' : '예) 마셜 계획은 소련이 아니라 미국이…') + '">' + esc(d.text || '') + '</textarea>' +
      (kind === 'why' ? '<input type="text" data-q="' + q + '" data-k="' + kind + '" data-f="page" inputmode="numeric" placeholder="교과서 쪽 (예: 217)" value="' + esc(d.page || '') + '" style="margin-top:6px">' : '') +
      '<button class="btn primary" data-send="' + q + '|' + kind + '" style="width:100%;margin-top:8px">' + (kind === 'why' ? '근거 보내기' : '바로잡기 보내기') + '</button>';
  }

  $('#tasks').addEventListener('input', function (e) {
    var t = e.target;
    if (!t.dataset.q) return;
    var k = t.dataset.q + t.dataset.k;
    drafts[k] = drafts[k] || {};
    drafts[k][t.dataset.f] = t.value;
  });
  $('#tasks').addEventListener('click', function (e) {
    if (C.isOrder(meta())) { orderTasksClick(e); return; }
    var b = e.target.closest('button[data-send]');
    if (!b) return;
    var p = b.dataset.send.split('|'), q = p[0], kind = p[1];
    var d = drafts[q + kind] || {};
    var text = (d.text || '').trim();
    if (text.length < 10) { C.toast('조금 더 자세히 써 주세요 (10자 이상)', 'err'); return; }
    b.disabled = true;
    var val = { text: text.slice(0, 600), status: 'pending', at: Store.now(), by: me ? me.no : 0 };
    if (kind === 'why') val.page = (d.page || '').trim().slice(0, 20);
    Store.set(rpath('reasons/' + q + '/' + kind), val).then(function () {
      delete drafts[q + kind];
      C.toast('보냈어요! 선생님이 확인하면 점수에 반영됩니다', 'good');
    }).catch(function (err) { b.disabled = false; C.toast('보내지 못했어요: ' + err.message, 'err'); });
  });

  /* ==================== ② 순서 경매 ==================== */
  var hand = {}, unsubHand = null, handTeam = '', arrLocal = null, sellBusy = false;

  function watchHand() {
    var hk = code + '/' + myTeam;
    if (handTeam === hk) return;
    if (unsubHand) unsubHand();
    handTeam = hk;
    hand = {};
    unsubHand = Store.on('hands/' + code + '/' + myTeam, function (h) { hand = h || {}; if (room.meta) onRoom(); });
  }
  function cardText(k) { return ((room.cards || {})[k] || {}).t || ''; }
  function cardKw(k) { return ((room.cards || {})[k] || {}).k || ''; }
  // 카드 내용: 핵심어(굵게) + 문장
  function cardBody(k) {
    var kw = cardKw(k);
    return '<span class="cb">' + (kw ? '<b class="kw">' + esc(kw) + '</b>' : '') + '<span class="ct">' + esc(cardText(k)) + '</span></span>';
  }
  function myKeys() { return Object.keys(hand).filter(function (k) { return hand[k] > 0; }).sort(); }
  function arrangement() {
    var N = meta().total || 0;
    var raw = arrLocal && Date.now() - arrLocal.at < 2500 ? arrLocal.val : ((room.arrange || {})[myTeam] || '');
    var a = String(raw).split(',').slice(0, N);
    while (a.length < N) a.push('');
    // 우리 카드에 없는 칸은 비움
    return a.map(function (k) { return k && hand[k] > 0 ? k : ''; });
  }
  function saveArrangement(a) {
    var val = a.join(',');
    arrLocal = { val: val, at: Date.now() };
    tasksKey = '';
    renderOrderTasks();
    Store.set(rpath('arrange/' + myTeam), val).catch(function (err) { C.toast('순서판을 저장하지 못했어요: ' + err.message, 'err'); });
  }

  function orderMainHtml(m) {
    var head = '<div class="q-label">판매 ' + (m.turnNo || 0) + ' · ' + (m.title ? esc(m.title) : '') + '</div>';
    if (m.status === 'lobby') {
      return '<div class="waiting">선생님이 카드를 나눠 주기를 기다리는 중<span class="dots"></span></div>' +
        '<p class="muted center" style="margin:0">' + C.entries(room.teams).length + '개 모둠 입장 · 우리 예산 ' + C.won(m.budget) + '</p>' +
        '<p style="margin:14px 0 0;font-size:15px">① 우리 모둠 카드 중 <b>겹치는 카드</b>는 우리 차례에 팔 수 있어요.<br>② 다른 모둠이 파는 카드가 <b>우리에게 없는 문장</b>이면 입찰해서 사세요.<br>③ ' + m.total + '개 문장을 모두 모으면 <b>사건이 일어난 순서대로</b> 순서판에 놓고 제출! 가장 먼저 맞힌 모둠이 1등이에요.</p>';
    }
    if (m.status === 'turn') {
      if (m.seller === myTeam) {
        var dups = C.dups(hand);
        var offered = room.offer && room.offer.turn === m.turnNo && room.offer.team === myTeam;
        if (offered) return head + '<div class="waiting">카드를 내놓았어요. 곧 입찰이 시작됩니다<span class="dots"></span></div>';
        return head + '<div class="q-text" style="font-size:22px;color:var(--amber2)">우리 차례! 팔 카드를 고르세요</div>' +
          '<p class="muted" style="margin:4px 0 8px;font-size:14px">2장 이상 있는 카드만 팔 수 있어요. 산 모둠이 우리에게 돈을 냅니다. 다른 모둠이 많이 필요할 것 같은 카드를 내놓아 보세요.</p>' +
          '<div class="hand sell-list">' + dups.map(function (k) {
            return '<button class="hcard dup" data-sell="' + k + '">' + cardBody(k) + '<span class="cnt">' + hand[k] + '장 · 팔기</span></button>';
          }).join('') + '</div>' +
          '<button class="btn ghost" data-sell="" style="width:100%;margin-top:10px">' + (dups.length ? '이번 차례는 팔지 않고 넘기기' : '겹치는 카드가 없어요 · 넘기기') + '</button>';
      }
      return head + '<div class="waiting"><span style="color:' + C.teamColor(m.seller) + '">' + C.teamName(m.seller) + '</span>이(가) 팔 카드를 고르는 중<span class="dots"></span></div>' +
        '<p class="muted center" style="margin:0;font-size:14px">그동안 <b>순서판</b> 탭에서 우리 카드의 순서를 의논하세요. 입찰이 시작되면 이 화면으로 돌아옵니다.</p>';
    }
    if (m.status === 'bidding' || m.status === 'closing') {
      var mine = m.seller === myTeam, have = (hand[m.card] || 0) > 0;
      return head + '<div class="muted" style="font-size:14px">판매: <b style="color:' + C.teamColor(m.seller) + '">' + C.teamName(m.seller) + '</b>' + (mine ? ' (우리)' : '') + '</div>' +
        (cardKw(m.card) ? '<div class="kw-big">' + esc(cardKw(m.card)) + '</div>' : '') +
        '<div class="q-text" style="font-size:17px;font-weight:700">' + esc(cardText(m.card)) + '</div>' +
        (mine ? '' : '<p class="center" style="margin:6px 0"><span class="need ' + (have ? 'no' : 'yes') + '">' + (have ? '우리에게 이미 있는 문장' : '우리에게 없는 문장!') + '</span></p>') +
        '<div class="s-timer" id="s-timer"></div>' +
        '<div class="s-top" id="s-top"></div>' +
        (mine ? '<p class="center muted" style="margin:0">우리가 파는 카드예요. 다른 모둠의 입찰을 기다려요.</p>' : '<div class="bid-btns" id="bid-btns"></div>');
    }
    if (m.status === 'sold') {
      var sale = (room.sales || {})[m.q] || {};
      var h = head + (cardKw(m.card) ? '<div class="kw-big">' + esc(cardKw(m.card)) + '</div>' : '') + '<div class="q-text" style="font-size:16px;font-weight:700">' + esc(cardText(m.card)) + '</div>';
      if (!sale.winner) h += '<p class="center" style="font-size:20px;font-weight:800">유찰 · 아무 모둠도 사지 않았어요</p>';
      else if (sale.winner === myTeam) h += '<p class="center" style="font-size:22px;font-weight:900;color:var(--amber2)">샀어요! ' + C.won(sale.price) + '</p><p class="center muted" style="margin:0">우리 카드에 들어왔어요. 순서판 탭에서 알맞은 칸에 놓아 보세요.</p>';
      else if (sale.seller === myTeam) h += '<p class="center" style="font-size:22px;font-weight:900;color:#bbf7d0">팔았어요! +' + C.won(sale.price) + '</p><p class="center muted" style="margin:0"><span style="color:' + C.teamColor(sale.winner) + '">' + C.teamName(sale.winner) + '</span>이(가) 샀어요.</p>';
      else h += '<p class="center" style="font-size:20px;font-weight:800"><span style="color:' + C.teamColor(sale.winner) + '">' + C.teamName(sale.winner) + '</span>이(가) ' + C.won(sale.price) + '에 샀어요</p>';
      return h + '<p class="muted center" style="margin:6px 0 0;font-size:14px">다음 차례를 기다리는 중…</p>';
    }
    if (m.status === 'ended') {
      var arr = arrangement();
      return '<div class="q-label">최종 순위</div>' + C.orderRanks(room).map(function (t, i) {
        var me2 = t.tid === myTeam;
        return '<div class="team-row" style="' + (me2 ? 'background:#1c1708;border-radius:10px' : '') + '"><span class="dot" style="background:' + C.teamColor(t.tid) + '"></span>' +
          '<span class="nm">' + (i + 1) + '위 ' + t.name + (me2 ? ' (우리)' : '') + '</span><span class="mn">' + C.won(t.money) + '</span><span class="sc">' + (t.place ? '완성' : t.have + '/' + t.total) + '</span></div>';
      }).join('') +
        '<div class="q-label" style="margin-top:18px">정답 순서 <span class="muted" style="font-size:13px;font-weight:700">(초록: 우리 순서판과 같은 칸)</span></div>' +
        '<ol class="answer-list">' + C.list(room.answer).map(function (a, i) {
          var hit = arr[i] === a.k;
          return '<li class="' + (hit ? 'hit' : 'miss') + '"><span class="n">' + (i + 1) + '</span><div>' + (a.kw ? '<div class="kw">' + esc(a.kw) + '</div>' : '') + '<div class="t">' + esc(a.t) + '</div>' +
            '<div class="e">' + (a.y ? '<b>' + esc(a.y) + '</b> · ' : '') + esc(a.e) + (a.p ? ' (교과서 ' + esc(a.p) + '쪽)' : '') + '</div></div></li>';
        }).join('') + '</ol>' +
        '<p class="muted" style="margin:12px 0 0;font-size:14px">워크북에 사건의 흐름을 화살표(→)로 정리하고, 앞 사건이 다음 사건을 불러온 까닭을 한 줄로 적어 두세요.</p>';
    }
    return '<div class="waiting">연결 중<span class="dots"></span></div>';
  }

  function sellCard(k) {
    var m = meta();
    if (sellBusy || m.status !== 'turn' || m.seller !== myTeam) return;
    if (k && (hand[k] || 0) < 2) { C.toast('2장 이상 있는 카드만 팔 수 있어요', 'err'); return; }
    sellBusy = true;
    Store.set(rpath('offer'), { team: myTeam, card: k, turn: m.turnNo, by: me ? me.no : 0, at: Store.now() })
      .then(function () { mainKey = ''; renderMain(); })
      .catch(function (err) { C.toast('카드를 내놓지 못했어요: ' + err.message, 'err'); })
      .then(function () { sellBusy = false; });
  }

  function renderOrderTasks() {
    var m = meta();
    if (m.status === 'lobby' || !myKeys().length) { if (tasksKey !== 'none') { tasksKey = 'none'; $('#tasks').innerHTML = ''; } updateTabBadges(); return; }
    var arr = arrangement(), keys = myKeys(), N = m.total || 0;
    var sub = (room.submits || {})[myTeam] || null;
    var wait = sub && sub.status === 'no' && sub.retryAt ? Math.max(0, Math.ceil((sub.retryAt - Store.now()) / 1000)) : 0;
    var key = JSON.stringify([m.status, hand, arr, sub, wait]);
    updateTabBadges();
    if (key === tasksKey) return;
    tasksKey = key;
    var used = {};
    arr.forEach(function (k) { if (k) used[k] = 1; });
    var full = arr.every(function (k) { return k; }), haveAll = keys.length >= N;
    var done = sub && sub.status === 'ok', ended = m.status === 'ended', lock = done || ended;
    var placed = arr.filter(Boolean).length;

    // ---- 순서판 탭 ----
    var h = '<section class="ot ot-board"><h3 style="margin:16px 0 2px">우리 순서판 <span class="muted" style="font-size:14px">' + placed + ' / ' + N + '칸</span></h3>' +
      '<p class="muted" style="margin:0;font-size:14px">' + (done ? '순서를 맞혔어요!' : '빈칸을 누르면 카드를 고를 수 있어요. ▲▼로 옮기고 ✕로 뺍니다. 모둠원 모두에게 같은 순서판이 보여요.') + '</p>' +
      '<div class="slots">' + arr.map(function (k, i) {
        if (!k) return '<button class="oslot" data-pick="' + i + '"' + (lock ? ' disabled' : '') + '><span class="n">' + (i + 1) + '</span><span class="muted">' + (lock ? '빈칸' : '+ 카드 넣기') + '</span><span></span></button>';
        var kw = cardKw(k);
        return '<div class="oslot filled"><span class="n">' + (i + 1) + '</span><span class="oc">' +
          (kw ? '<b class="kw">' + esc(kw) + '</b><span class="ct1">' + esc(cardText(k)) + '</span>' : '<span class="ct2">' + esc(cardText(k)) + '</span>') + '</span>' +
          (lock ? '<span></span>' : '<span class="mv"><button data-mv="' + i + '|-1"' + (i === 0 ? ' disabled' : '') + ' aria-label="위로">▲</button><button data-mv="' + i + '|1"' + (i === N - 1 ? ' disabled' : '') + ' aria-label="아래로">▼</button><button data-mv="' + i + '|x" aria-label="빼기">✕</button></span>') + '</div>';
      }).join('') + '</div>';

    if (!ended) {
      if (done) {
        h += '<div class="task center" style="border-color:var(--ok)"><b style="font-size:20px;color:#bbf7d0">🎉 완성 ' + sub.place + '등!</b><div class="muted" style="font-size:14px">제출 ' + sub.tries + '번 만에 맞혔어요. 다른 모둠과 거래는 계속할 수 있어요.</div></div>';
      } else {
        var msg = '', can = full && haveAll && !wait && !(sub && sub.status === 'pending');
        if (sub && sub.status === 'pending') msg = '선생님 화면에서 판정하는 중…';
        else if (sub && sub.status === 'no') msg = (sub.missing ? '아직 모으지 못한 문장이 있어요.' : '아쉬워요! 맞은 칸 ' + sub.hits + ' / ' + N + '개.') + (wait ? ' ' + wait + '초 뒤에 다시 낼 수 있어요.' : ' 다시 내 보세요.');
        else if (!haveAll) msg = '문장 ' + keys.length + ' / ' + N + '개를 모았어요. ' + (N - keys.length) + '개를 더 사야 제출할 수 있어요.';
        else if (!full) msg = '모든 문장을 모았어요! 순서판의 빈칸을 채우세요.';
        else msg = '사건이 일어난 순서가 맞는지 모둠원과 확인하고 제출하세요.';
        h += '<p class="muted" style="margin:10px 0 0;font-size:14px">' + msg + '</p>' +
          '<button class="btn primary" data-submit="1" style="width:100%;margin-top:8px"' + (can ? '' : ' disabled') + '>순서 제출하기</button>';
      }
    }
    h += '</section>';

    // ---- 우리 카드 탭 ----
    h += '<section class="ot ot-cards"><h3 style="margin:16px 0 2px">우리 카드 <span class="muted" style="font-size:14px">' + keys.length + ' / ' + N + '종류</span></h3>' +
      '<p class="muted" style="margin:0;font-size:14px">' + (lock ? '' : '카드를 누르면 순서판의 첫 빈칸에 들어가요. ') + '<b style="color:var(--amber2)">겹침</b> 카드는 우리 차례에 팔 수 있어요.</p>' +
      '<div class="hand">' + keys.map(function (k) {
        return '<button class="hcard' + (used[k] ? ' used' : '') + (hand[k] >= 2 ? ' dup' : '') + '" data-place="' + k + '"' + (used[k] || lock ? ' disabled' : '') + '>' +
          cardBody(k) + '<span class="cnt">' + (hand[k] >= 2 ? hand[k] + '장 · 겹침' : '1장') + (used[k] ? '<br><small>순서판에 있음</small>' : '') + '</span></button>';
      }).join('') + '</div></section>';
    $('#tasks').innerHTML = h;
    if (sheetFor >= 0) renderSheet();
  }

  /* ---------- 아래 탭 ---------- */
  var tab = 'auction', lastAuto = '', sheetFor = -1;
  function setTab(t) {
    tab = t;
    document.body.classList.remove('otab-auction', 'otab-board', 'otab-cards');
    document.body.classList.add('otab-' + t);
    Array.prototype.forEach.call(document.querySelectorAll('#s-tabs button'), function (b) { b.classList.toggle('sel', b.dataset.tab === t); });
    if (t !== 'board') closeSheet();
    window.scrollTo(0, 0);
    updateTabBadges();
  }
  function syncTabs() {
    var on = !!(myTeam && C.isOrder(meta()) && meta().status !== 'lobby');
    document.body.classList.toggle('order-ui', on);
    $('#s-tabs').classList.toggle('hide', !on);
    if (!on) { closeSheet(); return; }
    // 입찰 시작·우리 판매 차례·결과 발표 때는 경매 탭으로 데려옴
    var m = meta();
    var auto = m.status === 'bidding' ? 'b' + m.q : (m.status === 'turn' && m.seller === myTeam) ? 's' + m.q : m.status === 'ended' ? 'end' : '';
    if (auto && auto !== lastAuto) {
      lastAuto = auto;
      if (tab !== 'auction') { setTab('auction'); if (auto[0] === 'b') C.toast('입찰이 시작됐어요!'); }
    }
    if (!document.body.classList.contains('otab-' + tab)) setTab(tab);
    updateTabBadges();
  }
  function updateTabBadges() {
    if (!C.isOrder(meta()) || !myTeam) return;
    var m = meta(), N = m.total || 0, arr = arrangement();
    var live = m.status === 'bidding' || (m.status === 'turn' && m.seller === myTeam);
    var ba = $('#tb-auction'), bb = $('#tb-board'), bc = $('#tb-cards');
    ba.textContent = live ? (m.status === 'bidding' ? '입찰 중' : '우리 차례') : '';
    ba.className = 'tb' + (live ? (tab !== 'auction' ? ' hot' : ' live') : '');
    bb.textContent = arr.filter(Boolean).length + '/' + N;
    bc.textContent = myKeys().length + '/' + N;
  }
  $('#s-tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-tab]');
    if (b) setTab(b.dataset.tab);
  });

  /* ---------- 카드 고르기 창 (빈칸을 눌렀을 때) ---------- */
  function renderSheet() {
    var arr = arrangement(), used = {};
    arr.forEach(function (k) { if (k) used[k] = 1; });
    if (sheetFor < 0 || arr[sheetFor]) { closeSheet(); return; }
    var left = myKeys().filter(function (k) { return !used[k]; });
    $('#sheet').innerHTML = '<div class="sh-head"><b>' + (sheetFor + 1) + '번 칸에 넣을 카드</b><button class="btn sm ghost" data-close="1">닫기</button></div>' +
      (left.length ? '<div class="hand">' + left.map(function (k) {
        return '<button class="hcard" data-put="' + k + '">' + cardBody(k) + '<span class="cnt">넣기</span></button>';
      }).join('') + '</div>' : '<p class="muted center">순서판에 넣지 않은 카드가 없어요. 경매에서 더 사 오세요!</p>');
    $('#sheet').classList.remove('hide'); $('#sheet-bg').classList.remove('hide');
  }
  function closeSheet() { sheetFor = -1; $('#sheet').classList.add('hide'); $('#sheet-bg').classList.add('hide'); }
  $('#sheet-bg').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    var b = e.target.closest('button[data-put]');
    if (!b) return;
    var arr = arrangement(), at = sheetFor;
    if (at < 0 || arr[at]) { closeSheet(); return; }
    arr[at] = b.dataset.put;
    closeSheet();
    saveArrangement(arr);
  });

  function orderTasksClick(e) {
    var b = e.target.closest('button');
    if (!b || b.disabled) return;
    var arr = arrangement(), N = arr.length;
    if (b.dataset.pick) {
      sheetFor = Number(b.dataset.pick);
      renderSheet();
    } else if (b.dataset.place) {
      var i = arr.indexOf('');
      if (i < 0) { C.toast('순서판이 꽉 찼어요. ✕로 하나를 빼세요', 'err'); return; }
      arr[i] = b.dataset.place;
      saveArrangement(arr);
      C.toast('순서판 ' + (i + 1) + '번 칸에 넣었어요', 'good');
    } else if (b.dataset.mv) {
      var p = b.dataset.mv.split('|'), at = Number(p[0]);
      if (p[1] === 'x') arr[at] = '';
      else { var to = at + Number(p[1]); if (to < 0 || to >= N) return; var t = arr[to]; arr[to] = arr[at]; arr[at] = t; }
      saveArrangement(arr);
    } else if (b.dataset.submit) {
      var sub = (room.submits || {})[myTeam] || {};
      b.disabled = true;
      Store.set(rpath('submits/' + myTeam), { order: arr, at: Store.now(), status: 'pending', by: me ? me.no : 0, tries: sub.tries || 0 })
        .then(function () { C.toast('제출했어요! 판정을 기다려요', 'good'); })
        .catch(function (err) { b.disabled = false; C.toast('제출하지 못했어요: ' + err.message, 'err'); });
    }
  }

  /* ---------- 시작 ---------- */
  Store.init().then(function (r) {
    uid = r.uid;
    C.modeBadge();
    var c = C.param('room');
    if (me && c && me.code === c) enter(c); else askLogin();
  }).catch(function (err) { console.error(err); C.toast('연결하지 못했습니다: ' + err.message, 'err'); });
})();
