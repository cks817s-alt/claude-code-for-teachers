/* 교사·학생 화면 공통 도구 */
(function () {
  var C = {};

  C.$ = function (sel, root) { return (root || document).querySelector(sel); };
  C.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // 화폐 단위: 옳은 문장 경매는 냥, 순서 경매는 원(활동지와 같게). 경매장을 열면 meta.unit으로 바뀜
  C.unit = '냥';
  C.won = function (n) { return (Number(n) || 0).toLocaleString('ko-KR') + C.unit; };
  // 앱스스크립트에서는 화면이 iframe 안에서 열리므로 주소·이동을 따로 처리
  C.param = function (k) {
    if (window.PAGE_PARAMS) return window.PAGE_PARAMS[k] || null;
    return new URLSearchParams(location.search).get(k);
  };
  C.pageUrl = function (page, room) {
    if (window.APP_URL) return window.APP_URL + '?page=' + page + (room ? '&room=' + room : '');
    return new URL(page + '.html' + (room ? '?room=' + room : ''), location.href).href;
  };
  C.go = function (url) { if (window.APP_URL) window.open(url, '_top'); else location.href = url; };
  C.setUrl = function (room) {
    if (window.APP_URL) return;
    try { history.replaceState(null, '', room ? '?room=' + room : location.pathname); } catch (e) {}
  };

  // Firebase는 숫자 키를 배열로 바꿀 수 있으므로 키는 t1, q0 처럼 글자를 붙여 씀
  C.entries = function (obj) {
    if (!obj) return [];
    return Object.keys(obj).filter(function (k) { return obj[k] != null; }).map(function (k) { return [k, obj[k]]; });
  };
  C.list = function (arr) {
    if (!arr) return [];
    if (Array.isArray(arr)) return arr.filter(function (x) { return x != null; });
    return Object.keys(arr).sort(function (a, b) { return a - b; }).map(function (k) { return arr[k]; });
  };
  C.teamNo = function (tid) { return Number(String(tid).replace('t', '')); };
  C.teamName = function (tid) { return C.teamNo(tid) + '모둠'; };

  // 학년별 반·번호 범위
  C.GRADES = {
    2: { subject: '역사①', classes: 5, maxNo: 28 },
    3: { subject: '역사②', classes: 5, maxNo: 23 }
  };
  C.classLabel = function (m) { return m && m.grade ? m.grade + '학년 ' + m.cls + '반' : ''; };

  // 접속 학생 명단(교사만 읽음)에서 모둠별 번호 목록 만들기
  C.teamMembers = function (roster) {
    var out = {};
    C.entries(roster).forEach(function (e) {
      var s = e[1];
      if (!s.team) return;
      (out[s.team] = out[s.team] || []).push(s.no);
    });
    Object.keys(out).forEach(function (k) { out[k].sort(function (a, b) { return a - b; }); });
    return out;
  };

  C.TEAM_COLORS =['#f59e0b', '#38bdf8', '#f472b6', '#4ade80', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171'];
  C.teamColor = function (tid) { return C.TEAM_COLORS[(C.teamNo(tid) - 1) % C.TEAM_COLORS.length]; };

  /* 점수 규칙
     옳은 문장 낙찰 +10점, 그 문장의 근거가 승인되면 +5점
     틀린 문장 낙찰 0점, 바로잡기가 승인되면 +5점
     동점이면 남은 냥이 많은 모둠이 앞선다 */
  C.RULES = { right: 10, why: 5, fix: 5 };
  C.scores = function (room) {
    room = room || {};
    var teams = room.teams || {};
    var results = room.results || {};
    var reveals = room.reveals || {};
    var reasons = room.reasons || {};
    var out = {};
    C.entries(teams).forEach(function (e) {
      out[e[0]] = { tid: e[0], name: C.teamName(e[0]), money: e[1].money, score: 0, won: 0, right: 0, wrong: 0, pending: 0 };
    });
    C.entries(results).forEach(function (e) {
      var q = e[0], r = e[1];
      var t = out[r.winner];
      if (!t) return;
      t.won++;
      var rv = reveals[q];
      var rs = reasons[q] || {};
      if (!rv) { t.pending++; return; }
      if (rv.a) {
        t.right++; t.score += C.RULES.right;
        if (rs.why && rs.why.status === 'ok') t.score += C.RULES.why;
      } else {
        t.wrong++;
        if (rs.fix && rs.fix.status === 'ok') t.score += C.RULES.fix;
      }
    });
    return Object.keys(out).map(function (k) { return out[k]; }).sort(function (a, b) {
      return b.score - a.score || b.money - a.money || C.teamNo(a.tid) - C.teamNo(b.tid);
    });
  };

  /* ---------- ② 순서 경매 ---------- */
  C.isOrder = function (m) { return !!m && m.mode === 'order'; };
  C.randKey = function () { return 'k' + Math.random().toString(36).slice(2, 7); };
  C.shuffle = function (a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  };
  /* 카드 나눠주기: 문장 N개를 모둠 수만큼 복사해 섞은 뒤 모둠마다 N장씩.
     어느 모둠도 처음부터 완성하지 못하게, 모둠마다 서로 다른 문장이 N-4 ~ N-2개가 되도록 다시 섞음
     (활동지 예: 7문장 4모둠 → 모둠마다 2+2+2+1장, 서로 다른 문장 4개) */
  C.deal = function (keys, tids) {
    var N = keys.length, deck = [], best = null;
    tids.forEach(function () { deck = deck.concat(keys); });
    var lo = Math.max(1, N - 4), hi = Math.max(1, N - 2);
    for (var tries = 0; tries < 800; tries++) {
      var d = C.shuffle(deck), hands = {}, okAll = true, noneDone = true;
      tids.forEach(function (t, i) {
        var h = {};
        d.slice(i * N, i * N + N).forEach(function (k) { h[k] = (h[k] || 0) + 1; });
        var n = Object.keys(h).length;
        if (n < lo || n > hi) okAll = false;
        if (n >= N) noneDone = false;
        hands[t] = h;
      });
      if (okAll) return hands;
      if (noneDone && !best) best = hands;
    }
    return best || hands;
  };
  C.distinct = function (hand) { return Object.keys(hand || {}).filter(function (k) { return hand[k] > 0; }).length; };
  C.dups = function (hand) { return Object.keys(hand || {}).filter(function (k) { return hand[k] >= 2; }); };
  /* 순위: 먼저 순서를 맞게 완성한 모둠 → 모은 문장 수가 많은 모둠 → 남은 돈이 많은 모둠 */
  C.orderRanks = function (room) {
    room = room || {};
    var m = room.meta || {}, dealt = m.turnOrder ? C.list(m.turnOrder) : null;
    return C.entries(room.teams).filter(function (e) { return !dealt || dealt.indexOf(e[0]) >= 0; }).map(function (e) {
      var t = e[1], sub = (room.submits || {})[e[0]] || {};
      return { tid: e[0], name: C.teamName(e[0]), money: t.money || 0, have: t.have || 0, total: m.total || 0,
        finished: t.finished || 0, place: t.place || 0, tries: sub.tries || 0 };
    }).sort(function (a, b) {
      if (a.place && b.place) return a.place - b.place;
      if (a.place || b.place) return a.place ? -1 : 1;
      return b.have - a.have || b.money - a.money || C.teamNo(a.tid) - C.teamNo(b.tid);
    });
  };

  C.toast = function (msg, kind) {
    var box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 2200);
    setTimeout(function () { el.remove(); }, 2700);
  };

  C.modeBadge = function () {
    if (window.Store.mode === 'local') {
      var b = document.createElement('div');
      b.className = 'demo-badge';
      b.innerHTML = '시연 모드 · 이 브라우저의 탭끼리만 연결됩니다';
      document.body.appendChild(b);
    }
  };

  // 짧은 효과음 (교사 화면)
  C.beep = function (freqs, dur) {
    try {
      var ctx = C._ac || (C._ac = new (window.AudioContext || window.webkitAudioContext)());
      var t = ctx.currentTime;
      (freqs || [660]).forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.12 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + (dur || 0.18));
        o.connect(g); g.connect(ctx.destination);
        o.start(t + i * 0.12); o.stop(t + i * 0.12 + (dur || 0.18) + 0.02);
      });
    } catch (e) {}
  };

  window.C = C;
})();
