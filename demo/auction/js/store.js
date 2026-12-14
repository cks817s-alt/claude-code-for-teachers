/* 저장소 계층 — Firebase Realtime Database 또는 시연 모드(같은 브라우저 탭끼리 localStorage 공유)
   두 저장소 모두 같은 함수를 제공합니다: init, on, get, set, update, tx, now */
(function () {
  var cfg = window.FIREBASE_CONFIG || {};
  var useFirebase = !!(cfg.apiKey && cfg.databaseURL);

  function parts(p) { return String(p || '').split('/').filter(Boolean); }
  function clone(v) { return v == null ? null : JSON.parse(JSON.stringify(v)); }
  function getAt(obj, p) {
    var o = obj;
    var ks = parts(p);
    for (var i = 0; i < ks.length; i++) {
      if (o == null || typeof o !== 'object') return null;
      o = o[ks[i]];
    }
    return o === undefined ? null : o;
  }
  function setAt(obj, p, val) {
    var ks = parts(p);
    var o = obj;
    for (var i = 0; i < ks.length - 1; i++) {
      if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {};
      o = o[ks[i]];
    }
    var last = ks[ks.length - 1];
    if (val === null || val === undefined) delete o[last];
    else o[last] = clone(val);
  }
  function join(base, k) { return parts(base).concat(parts(k)).join('/'); }

  /* ---------- 시연 모드 ---------- */
  var Local = {
    mode: 'local',
    KEY: 'sentence-auction-demo',
    listeners: [],
    init: function () {
      var self = this;
      var uid = null;
      try { uid = sessionStorage.getItem('auction-uid'); } catch (e) {}
      if (!uid) {
        uid = 'u' + Math.random().toString(36).slice(2, 10);
        try { sessionStorage.setItem('auction-uid', uid); } catch (e) {}
      }
      this.uid = uid;
      try {
        this.ch = new BroadcastChannel('sentence-auction-demo');
        this.ch.onmessage = function () { self._fire(); };
      } catch (e) {}
      window.addEventListener('storage', function (e) { if (e.key === self.KEY) self._fire(); });
      // 다른 탭의 변경을 놓치지 않도록 가볍게 확인
      setInterval(function () { self._fire(); }, 700);
      return Promise.resolve({ uid: uid });
    },
    _read: function () {
      try { return JSON.parse(localStorage.getItem(this.KEY) || '{}'); } catch (e) { return {}; }
    },
    _write: function (db) {
      localStorage.setItem(this.KEY, JSON.stringify(db));
      try { if (this.ch) this.ch.postMessage(1); } catch (e) {}
      this._fire();
    },
    _fire: function () {
      var db = this._read();
      this.listeners.slice().forEach(function (l) {
        var v = getAt(db, l.path);
        var s = JSON.stringify(v);
        if (s !== l.last) { l.last = s; l.cb(clone(v)); }
      });
    },
    on: function (path, cb) {
      var self = this;
      var l = { path: path, cb: cb, last: undefined };
      this.listeners.push(l);
      setTimeout(function () { if (self.listeners.indexOf(l) >= 0 && l.last === undefined) self._fire(); }, 0);
      return function () { self.listeners = self.listeners.filter(function (x) { return x !== l; }); };
    },
    get: function (path) { return Promise.resolve(clone(getAt(this._read(), path))); },
    set: function (path, val) { var db = this._read(); setAt(db, path, val); this._write(db); return Promise.resolve(); },
    update: function (base, obj) {
      var db = this._read();
      Object.keys(obj).forEach(function (k) { setAt(db, join(base, k), obj[k]); });
      this._write(db);
      return Promise.resolve();
    },
    tx: function (path, fn) {
      var db = this._read();
      var cur = getAt(db, path);
      var nv = fn(clone(cur));
      if (nv === undefined) return Promise.resolve({ committed: false, value: cur });
      setAt(db, path, nv);
      this._write(db);
      return Promise.resolve({ committed: true, value: nv });
    },
    now: function () { return Date.now(); },
    reset: function () { localStorage.removeItem(this.KEY); this._fire(); }
  };

  /* ---------- Firebase ---------- */
  var SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('불러오기 실패: ' + src)); };
      document.head.appendChild(s);
    });
  }
  var FB = {
    mode: 'firebase',
    offset: 0,
    init: function () {
      var self = this;
      return loadScript(SDK + 'firebase-app-compat.js')
        .then(function () { return Promise.all([loadScript(SDK + 'firebase-auth-compat.js'), loadScript(SDK + 'firebase-database-compat.js')]); })
        .then(function () {
          firebase.initializeApp(cfg);
          self.db = firebase.database();
          self.db.ref('.info/serverTimeOffset').on('value', function (s) { self.offset = s.val() || 0; });
          return new Promise(function (res, rej) {
            var off = firebase.auth().onAuthStateChanged(function (user) {
              if (user) { off(); self.uid = user.uid; res({ uid: user.uid }); }
            });
            firebase.auth().signInAnonymously().catch(rej);
          });
        });
    },
    ref: function (p) { return p ? this.db.ref(p) : this.db.ref(); },
    on: function (path, cb) {
      var r = this.ref(path);
      var h = function (s) { cb(s.val()); };
      r.on('value', h);
      return function () { r.off('value', h); };
    },
    get: function (path) { return this.ref(path).get().then(function (s) { return s.val(); }); },
    set: function (path, val) { return this.ref(path).set(val); },
    update: function (base, obj) { return this.ref(base).update(obj); },
    tx: function (path, fn) {
      return this.ref(path).transaction(fn, undefined, false).then(function (r) {
        return { committed: r.committed, value: r.snapshot.val() };
      });
    },
    now: function () { return Date.now() + this.offset; }
  };

  /* ---------- 구글 앱스스크립트 (서버가 권한을 확인, 화면은 몇 초마다 새 값을 가져옴) ---------- */
  function gasCall(req) {
    return new Promise(function (res, rej) {
      google.script.run
        .withSuccessHandler(function (r) {
          if (r && r.error) rej(new Error(r.error)); else res(r);
        })
        .withFailureHandler(function (e) { rej(new Error((e && e.message) || String(e))); })
        .api(req);
    });
  }
  function randTok() {
    var a = new Uint8Array(18);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  var GAS = {
    mode: 'gas',
    listeners: [],
    offset: 0,
    pollMs: 2000,
    timer: null,
    busy: false,
    init: function () {
      var self = this;
      var P = window.PAGE_PARAMS || {};
      var key = 'auction-tok' + (P.dev ? '-' + P.dev : '');
      var tok = null;
      try { tok = localStorage.getItem(key); } catch (e) {}
      if (!tok) { tok = randTok(); try { localStorage.setItem(key, tok); } catch (e) {} }
      this.tok = tok;
      var pinStep = window.IS_TEACHER ? this._askPin() : Promise.resolve('');
      return pinStep.then(function (pin) {
        self.pin = pin;
        return self._call({ op: 'whoami' });
      }).then(function (r) {
        self.uid = r.uid;
        self._schedule(0);
        return { uid: r.uid };
      });
    },
    // 교사 PIN 입력 창 (처음이면 PIN 정하기)
    _askPin: function () {
      var self = this;
      var saved = null;
      try { saved = sessionStorage.getItem('auction-pin'); } catch (e) {}
      return gasCall({ op: 'pinState', tok: 'x' }).then(function (st) {
        if (saved) {
          return gasCall({ op: 'checkPin', pin: saved, tok: 'x' }).then(function (r) { return r.ok ? saved : self._pinForm(st.set); });
        }
        return self._pinForm(st.set);
      });
    },
    _pinForm: function (isSet) {
      return new Promise(function (resolve) {
        var box = document.createElement('div');
        box.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,.92);display:grid;place-items:center;z-index:100;padding:16px';
        box.innerHTML = '<form class="card" style="width:min(380px,100%)">' +
          '<h2 style="margin:0 0 6px">' + (isSet ? '교사 PIN' : '교사 PIN 정하기') + '</h2>' +
          '<p class="muted" style="margin:0 0 10px">' + (isSet ? '선생님 화면은 PIN을 넣어야 열립니다.' : '처음 쓰는 날입니다. 선생님 화면을 열 때 쓸 PIN(4~12자리)을 정하세요. 구글 시트 메뉴 [⚖ 문장 경매]에서 바꿀 수 있습니다.') + '</p>' +
          '<input type="password" inputmode="numeric" autocomplete="off" style="font-size:22px;text-align:center" required>' +
          '<button class="btn primary" style="width:100%;margin-top:10px">' + (isSet ? '열기' : 'PIN 저장') + '</button>' +
          '<p class="muted" style="margin:8px 0 0;font-size:13px" data-msg></p></form>';
        document.body.appendChild(box);
        var form = box.querySelector('form'), inp = box.querySelector('input'), msg = box.querySelector('[data-msg]');
        setTimeout(function () { inp.focus(); }, 50);
        form.onsubmit = function (e) {
          e.preventDefault();
          var pin = inp.value.trim();
          if (!/^[0-9A-Za-z]{4,12}$/.test(pin)) { msg.textContent = '숫자나 영문 4~12자리로 넣으세요.'; return; }
          gasCall({ op: isSet ? 'checkPin' : 'setPin', pin: pin, tok: 'x' }).then(function (r) {
            if (!r.ok) { msg.textContent = 'PIN이 맞지 않습니다.'; inp.value = ''; return; }
            try { sessionStorage.setItem('auction-pin', pin); } catch (e2) {}
            box.remove();
            resolve(pin);
          }).catch(function (err) { msg.textContent = '확인하지 못했습니다: ' + err.message; });
        };
      });
    },
    _paths: function () {
      var seen = {};
      return this.listeners.map(function (l) { return l.path; }).filter(function (p) { return seen[p] ? false : (seen[p] = true); });
    },
    _call: function (req) {
      var self = this;
      req.tok = this.tok; req.pin = this.pin || '';
      req.paths = this._paths();
      var t0 = Date.now();
      return gasCall(req).then(function (r) {
        if (r.now) self.offset = r.now - Math.round((t0 + Date.now()) / 2);
        if (r.data) self._apply(r.data);
        return r;
      });
    },
    _apply: function (data) {
      this.listeners.slice().forEach(function (l) {
        if (!(l.path in data)) return;
        var s = JSON.stringify(data[l.path]);
        if (s !== l.last) { l.last = s; l.cb(clone(data[l.path])); }
      });
    },
    _schedule: function (ms) {
      var self = this;
      clearTimeout(this.timer);
      this.timer = setTimeout(function () { self._poll(); }, ms);
    },
    _poll: function () {
      var self = this;
      if (this.busy || !this.listeners.length) { this._schedule(this.pollMs); return; }
      this.busy = true;
      this._call({ op: 'pull' }).catch(function (e) { console.warn('pull', e.message); })
        .then(function () { self.busy = false; self._schedule(self.pollMs); });
    },
    setPoll: function (ms) {
      if (ms === this.pollMs) return;
      var faster = ms < this.pollMs;
      this.pollMs = ms;
      if (faster && !this.busy) this._schedule(0);
    },
    on: function (path, cb) {
      var self = this;
      var l = { path: path, cb: cb, last: undefined };
      this.listeners.push(l);
      if (!this.busy) this._schedule(0);
      return function () { self.listeners = self.listeners.filter(function (x) { return x !== l; }); };
    },
    get: function (path) { return this._call({ op: 'get', path: path }).then(function (r) { return r.value; }); },
    set: function (path, val) { return this._call({ op: 'update', base: '', obj: (function () { var o = {}; o[path] = val; return o; })() }).then(function () {}); },
    update: function (base, obj) { return this._call({ op: 'update', base: base, obj: obj }).then(function () {}); },
    // 서버에서 "지금 값이 내가 본 값과 같을 때만" 바꾸는 방식으로 트랜잭션을 흉내 냄
    tx: function (path, fn) {
      var self = this, tries = 0;
      function attempt(cur) {
        var nv = fn(clone(cur));
        if (nv === undefined) return Promise.resolve({ committed: false, value: cur });
        return self._call({ op: 'cas', path: path, expect: JSON.stringify(cur == null ? null : cur), val: nv }).then(function (r) {
          if (r.ok) return { committed: true, value: nv };
          if (++tries >= 4) return { committed: false, value: r.cur };
          return attempt(r.cur);
        });
      }
      return this.get(path).then(attempt);
    },
    now: function () { return Date.now() + this.offset; },
    saveRows: function (title, rows) { return this._call({ op: 'saveRows', title: title, rows: rows }); }
  };

  var isGas = typeof google !== 'undefined' && google.script && google.script.run;
  window.Store = isGas ? GAS : (useFirebase ? FB : Local);
})();
