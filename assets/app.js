(function () {
  'use strict';
  if (window.__CCT_BLOCKED) return;
  // v4 "연수 노트" (2026-12-14) — 역사 탐구 노트 디자인을 바탕으로 한 진도표 + 세로 체크리스트
  const LEVELS = window.LEVELS, CARDS = window.CARDS, GUIDE = window.GUIDE || {}, LIKE = window.LIKE || {};
  const view = document.getElementById('view');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ');
  const two = (n) => String(n).padStart(2, '0');
  const CL = (p, o) => (window.CLAWD ? window.CLAWD(p, o) : '');

  // ── 저장(이 브라우저에만) ──
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 화면은 동작 */ } },
  };
  let done = store.get('cct-done', {});
  let memo = store.get('cct-memo', {});
  let sub = store.get('cct-sub', {});          // 단계 안 작은 체크 { 단계id: [줄 번호…] }
  const isDone = (id) => !!done[id];
  const setDone = (id, v) => { if (v) done[id] = 1; else delete done[id]; store.set('cct-done', done); };

  // ── 글자 크기 · 화면 밝기 ──
  let fz = store.get('cct-fz2', 18);
  const applyFz = () => document.documentElement.style.setProperty('--fz', fz + 'px');
  applyFz();
  document.querySelectorAll('[data-fz]').forEach((b) => b.addEventListener('click', () => {
    fz = Math.min(24, Math.max(15, fz + Number(b.dataset.fz))); store.set('cct-fz2', fz); applyFz();
  }));
  const applyTheme = (t) => { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  applyTheme(store.get('cct-theme', ''));
  const themeBtn = document.querySelector('[data-theme-toggle]');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const t = dark ? 'light' : 'dark'; store.set('cct-theme', t); applyTheme(t);
  });

  // ── 알림 ──
  const toastEl = document.getElementById('toast');
  let tt;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 2200); };

  // ── 복사 ──
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      ta.remove(); return ok;
    }
  };
  const COPY = [];
  const cpBtn = (text, label) => { COPY.push(text); return `<button type="button" class="cp" data-cp="${COPY.length - 1}">${label || '복사'}</button>`; };

  // ── 진행률 ──
  const stats = (card) => {
    const req = card.steps.filter((s) => !s.opt);
    const n = req.filter((s) => isDone(s.id)).length;
    return { n, total: req.length, pct: req.length ? Math.round((n / req.length) * 100) : 0, full: req.length > 0 && n === req.length };
  };
  const allStats = () => {
    let n = 0, t = 0; CARDS.forEach((c) => { const s = stats(c); n += s.n; t += s.total; });
    return { n, t, pct: t ? Math.round((n / t) * 100) : 0 };
  };
  const levelOf = (id) => LEVELS.find((l) => l.id === id);
  const bar = (pct) => `<span class="bar2" aria-hidden="true"><i style="width:${pct}%"></i></span>`;
  const nextStep = (c) => c.steps.find((x) => !x.opt && !isDone(x.id));
  const nextCard = () => CARDS.find((c) => !stats(c).full);
  const cardNo = (c) => CARDS.indexOf(c) + 1;

  // ── 검색 색인 ──
  const INDEX = CARDS.map((c) => {
    const g = GUIDE[c.id] || {};
    return {
      c,
      text: [c.title, c.desc, strip(c.intro), strip(g.like), strip(g.why), (g.use || []).join(' '), (g.when || []).join(' ')].join(' ').toLowerCase(),
      steps: c.steps.map((s) => ({ s, text: [s.t, s.key, strip((s.how || []).join(' ')), s.prompt, (s.cmd || []).join(' '), (s.slash || []).map((x) => x.join(' ')).join(' '), strip(s.tip), strip(LIKE[s.id])].join(' ').toLowerCase() })),
    };
  });
  const POPULAR = ['설치', 'Git', 'GitHub', 'QR', 'Gemini', '실시간', '채점', '피드백', '보고서', '되돌리기'];
  const ui = { tab: store.get('cct-tab2', ''), q: '', subj: store.get('cct-subj', '') };

  // ══════════ 처음 화면: 지금 할 차례 + 진도표 ══════════
  function rowHtml(c, nowId) {
    const s = stats(c), g = GUIDE[c.id] || {};
    const now = c.id === nowId;
    const mark = s.full ? '<span class="stamp">완료!</span>' : now ? '<span class="here hand">← 지금 할 곳</span>' : s.n ? `<span class="doing">${s.n}/${s.total} 하는 중</span>` : '';
    return `<li><a class="row${s.full ? ' full' : ''}${now ? ' now' : ''}" href="#/card/${c.id}">
      <span class="no">${two(cardNo(c))}</span>
      <span class="rb"><span class="rt">${esc(c.title)}</span>
        ${g.short ? `<span class="rl"><span class="hand">쉽게 말하면</span> ${esc(g.short)}</span>` : ''}
        <span class="rm">${bar(s.pct)}<span>${s.n} / ${s.total} 단계</span></span></span>
      <span class="rs">${mark}<span class="go">${s.full ? '다시 보기' : s.n ? '이어서 하기' : '시작하기'} →</span></span></a></li>`;
  }

  function home() {
    const a = allStats();
    const nc = nextCard();
    const ns = nc && nextStep(nc);
    const curLv = ui.tab || (nc ? nc.level : 'L1');
    const lv = ui.tab === 'all' ? null : levelOf(curLv);
    view.innerHTML = `
    <div class="head">
      <div><p class="who hand">선생님을 위한 · 나의 연수 노트 <span class="maker">만든 사람 · 연수중학교 교사 최경수</span></p>
        <h1><span class="hl">클로드 코드</span> 탐구 노트</h1>
        <p class="lead">말로 부탁하면 <b>내 컴퓨터에서 직접 파일을 만들고 고쳐 주는 AI 조수</b>, 클로드 코드를 한 칸씩 체크하며 익혀요.</p></div>
      <div class="head-mascot">${CL(a.pct >= 100 ? 'cheer' : 'wave', { say: a.pct >= 100 ? '모두 해냈어요!' : a.n ? '다시 왔군요! 이어서 해요' : '안녕하세요! 같이 해 봐요', size: 140, cls: 'left' })}<div class="head-btns"><a class="nbtn" href="#/subjects">📚 교과별 활용</a><a class="nbtn" href="#/tools">🧰 설치물 한눈에</a><a class="nbtn" href="#/safety">🛡️ 안전 수칙</a></div></div>
    </div>

    <div class="duo">
      <section class="sticky y">
        <span class="hand">${a.n ? '이어서 할 차례' : '처음이라면 여기부터!'}</span>
        ${nc ? `<b class="big">${two(cardNo(nc))}. ${esc(nc.title)}</b>
          <p>${ns ? `다음 단계: <b>${esc(ns.t)}</b>` : '이 카드의 남은 단계를 확인해요.'}</p>
          <a class="nbtn teal bigbtn" href="#/card/${nc.id}">${a.n ? '▶ 이어서 하기' : '▶ 시작하기'}</a>`
          : '<b class="big">모든 카드를 마쳤어요! 🎉</b><p>필요할 때 진도표에서 다시 열어 보세요.</p>'}
        <div class="mypro"><span>내 진도</span>${bar(a.pct)}<b>${a.pct}%</b></div>
        ${CL('work', { size: 150, cls: 'c-corner' })}
      </section>
      <section class="sticky p">
        <span class="hand">클로드 코드, 한마디로?</span>
        <p><b>💬 Claude 대화창</b>은 전화로 묻는 <b>상담 선생님</b>이에요. 답은 알려 주지만 파일 만들기·올리기는 내가 해요.</p>
        <p><b>🤖 클로드 코드</b>는 내 교무실에 와 앉은 <b>조수</b>예요. "이 자료로 퀴즈 만들어서 학생 주소까지 만들어 줘" 하면 직접 만들고, 고치고, 올려요.</p>
        <div class="steps3"><span><b>①</b> 카드를 열고 <b>왜 하는지</b> 읽기</span><span><b>②</b> 지금 단계의 할 일을 <b>한 줄씩 체크</b></span><span><b>③</b> 다 되면 <b>[이 단계 끝]</b></span></div>
        <p class="sos-note">🆘 <b>막히면?</b> 막힌 화면을 <b>Win+Shift+S</b> 로 찍어 <a href="https://claude.ai" target="_blank" rel="noopener">Claude 앱(claude.ai)</a>에 붙여 넣고 물어보세요. 단계마다 쓸 질문이 준비돼 있어요.</p>
      </section>
    </div>

    <div class="binder" id="cards">
      <div class="btabs" role="tablist" aria-label="단계">
        ${LEVELS.map((l, i) => `<button type="button" class="btab" role="tab" data-c="${i + 1}" data-tab="${l.id}" aria-selected="${curLv === l.id && ui.tab !== 'all'}">${esc(l.no)} ${esc(l.title)}</button>`).join('')}
        <button type="button" class="btab" role="tab" data-c="5" data-tab="all" aria-selected="${ui.tab === 'all'}">🔎 전체·찾기</button>
      </div>
      <section class="page">
        ${lv ? `<div class="page-h"><h2>${esc(lv.no)} · ${esc(lv.title)}</h2><span class="hand">카드 ${CARDS.filter((c) => c.level === lv.id).length}장</span></div><p class="sub">${esc(lv.desc)}</p>`
          : `<div class="page-h"><h2>전체 카드 · 찾기</h2><span class="hand">해 보고 싶은 일을 적어 보세요</span></div>
          <div class="search"><input id="q" type="search" placeholder="예: QR, 채점, 되돌리기, 보고서" aria-label="카드와 단계 찾기" value="${esc(ui.q)}"></div>
          <div class="pop">${POPULAR.map((p) => `<button type="button" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div>`}
        <div id="list"></div>
      </section>
    </div>
    <p class="tip"><strong>쓰는 법</strong> · 진도표는 위에서 아래로 차례대로 하는 것을 권해요. 체크한 기록은 <strong>이 브라우저에만</strong> 남아서 같은 컴퓨터로 오면 이어서 할 수 있어요.</p>`;
    const qi = document.getElementById('q');
    if (qi) qi.addEventListener('input', () => { ui.q = qi.value; renderList(); });
    renderList();
  }

  function hl(text, q) {
    const t = esc(text); if (!q) return t;
    const i = text.toLowerCase().indexOf(q); if (i < 0) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function renderList() {
    const box = document.getElementById('list'); if (!box) return;
    const nc = nextCard(), nowId = nc && nc.id;
    if (ui.tab !== 'all') {
      const lv = ui.tab || (nc ? nc.level : 'L1');
      box.innerHTML = `<ol class="roadmap">${CARDS.filter((c) => c.level === lv).map((c) => rowHtml(c, nowId)).join('')}</ol>`;
      return;
    }
    const q = ui.q.trim().toLowerCase();
    let list = INDEX; const hits = [];
    if (q) {
      list = list.filter((x) => x.text.includes(q) || x.steps.some((st) => st.text.includes(q)));
      list.forEach((x) => x.steps.forEach((st) => { if (st.text.includes(q)) hits.push({ c: x.c, s: st.s }); }));
    }
    let h = list.length ? `<ol class="roadmap">${list.map((x) => rowHtml(x.c, nowId)).join('')}</ol>` : `<div class="empty">"${esc(ui.q)}"에 맞는 카드가 없어요. 다른 낱말로 찾아보세요.</div>`;
    if (q && hits.length) h += `<div class="hits"><h3>단계에서 찾은 것 ${hits.length}개</h3>${hits.slice(0, 20).map(({ c, s }) => `<a class="hit" href="#/card/${c.id}/${s.id}"><b>${hl(s.t, q)}</b><small>${two(cardNo(c))}. ${esc(c.title)}</small></a>`).join('')}</div>`;
    box.innerHTML = h;
    document.querySelectorAll('.pop [data-q]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q.toLowerCase() === q));
  }

  // ══════════ 카드 화면: 세로 체크리스트 ══════════
  const SOS_CARDS = new Set(['a', 'b', 'p']);
  function sosBox(s) {
    const q = '나는 코딩을 모르는 교사야. 윈도우 11에서 클로드 코드 연수 사이트를 따라 하는 중이야.\n지금 단계: "' + s.t.replace(/<[^>]+>/g, '') + '"\n붙여 넣은 화면처럼 나왔는데, 무슨 뜻인지 쉽게 설명하고 내가 할 일을 하나씩 순서대로 알려 줘. 명령은 Windows 터미널(PowerShell)에 그대로 붙여 넣을 수 있게 써 줘.';
    return `<details class="blk sos"><summary>${CL('think', { size: 40 })} 막혔나요? <b>Claude 앱에 물어보세요</b> <small>열기 ▼</small></summary>
      <ol><li>막힌 화면에서 <kbd>Win</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> → 터미널 창을 네모로 끌어 찍어요.</li>
      <li><a href="https://claude.ai" target="_blank" rel="noopener">claude.ai</a> 나 Claude 데스크톱 앱 입력창에 <kbd>Ctrl</kbd>+<kbd>V</kbd> 로 붙여 넣어요.</li>
      <li>아래 질문을 복사해 함께 보내요. 답대로 했는데도 안 되면 새 화면을 찍어 이어서 물어봐요.</li></ol>
      <div class="prompt"><div class="lab"><span>💬 Claude 앱에 보낼 질문</span>${cpBtn(q, '질문 복사')}</div><pre>${esc(q)}</pre></div>
      <p class="sm">⚠️ API 키·비밀번호·학생 이름이 보이는 화면은 가리고 찍어요.</p></details>`;
  }
  function stepBody(s) {
    let b = '';
    if (LIKE[s.id]) b += `<div class="like"><span class="hand">쉽게 말하면</span><p>${LIKE[s.id]}</p></div>`;
    if (s.how) {
      const got = sub[s.id] || [];
      b += `<p class="todo-h">할 일 <small>한 줄씩 하고 □ 를 눌러 체크해요</small></p><ul class="todo">${s.how.map((x, i) => `<li><label><input type="checkbox" data-sub="${s.id}" data-i="${i}" ${got.includes(i) || isDone(s.id) ? 'checked' : ''}><span>${x}</span></label></li>`).join('')}</ul>`;
    }
    const sh = (window.SHOTS || {})[s.id];
    if (sh) b += `<div class="blk shots"><div class="lab">🖼️ 실제 화면은 이렇게 보여요 <small>그림을 누르면 크게 보여요</small></div><div class="shotgrid">${sh.map(([f, cap]) => `<figure class="shot"><a href="assets/img/${f}" target="_blank" rel="noopener"><img src="assets/img/${f}" alt="${esc(cap.replace(/<[^>]+>/g, ''))}" loading="lazy"></a><figcaption>${cap}</figcaption></figure>`).join('')}</div>`;
    if (s.cmd) b += `<div class="blk"><div class="lab">💻 터미널에 붙여 넣기 <small>[복사] → 터미널에 붙여 넣기 → Enter</small></div><div class="term">${s.cmd.map((c) => `<div class="trow"><pre>${esc(c)}</pre>${cpBtn(c)}</div>`).join('')}</div></div>`;
    if (s.slash) b += `<div class="blk"><div class="lab">⌨️ 클로드 코드 입력창에서 <small>[복사] → 입력창에 붙여 넣기 → Enter</small></div><div class="slash">${s.slash.map(([c, d]) => `<div class="srow"><span class="d">${esc(d)}</span><code>${esc(c)}</code>${/^(\/|!|@)/.test(c) || c.length > 20 ? cpBtn(c) : ''}</div>`).join('')}</div></div>`;
    if (s.prompt) b += `<div class="blk prompt"><div class="lab"><span>💬 클로드에게 보낼 요청 <small>○○ 는 내 것으로 바꾸기</small></span>${cpBtn(s.prompt, '요청 복사')}</div><pre>${esc(s.prompt)}</pre></div>`;
    if (s.code) b += s.code.map(([l, t]) => `<div class="blk codebox"><div class="lab"><span>📋 ${esc(l)}</span>${cpBtn(t)}</div><pre>${esc(t)}</pre></div>`).join('');
    if (s.memo !== undefined) b += `<div class="blk memo"><label class="lab" for="memo-${s.id}">📝 내 메모 <small>이 브라우저에만 저장돼요</small></label><textarea id="memo-${s.id}" data-memo="${s.id}" rows="${Math.max(4, s.memo.split('\n').length + 1)}">${esc(memo[s.id] ?? s.memo)}</textarea></div>`;
    if (s.id !== 'a-6' && (s.cmd || s.slash || SOS_CARDS.has(s.id.split('-')[0]))) b += sosBox(s);
    if (s.tip) b += `<div class="blk tipbox"><b>💡 알아 두기</b> ${s.tip}</div>`;
    if (s.links) b += `<div class="blk links">${s.links.map((l) => `<a class="nbtn sm" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>`;
    const d = isDone(s.id);
    b += `<div class="finish-row">${d
      ? `<span class="okmsg">✔ 끝낸 단계예요</span><button type="button" class="nbtn sm" data-undo="${s.id}">끝내기 취소</button>`
      : `<span class="hand">결과를 눈으로 확인했나요?</span><button type="button" class="nbtn teal bigbtn" data-check="${s.id}">✔ 이 단계 끝!</button>`}</div>`;
    return b;
  }

  function card(id, focusId) {
    const idx = CARDS.findIndex((c) => c.id === id);
    if (idx < 0) return home();
    const c = CARDS[idx], l = levelOf(c.level), s = stats(c), g = GUIDE[c.id];
    const cur = nextStep(c);
    const openId = focusId && c.steps.some((x) => x.id === focusId) ? focusId : cur ? cur.id : null;
    const nextC = CARDS[idx + 1], prevC = CARDS[idx - 1];
    const started = c.steps.some((x) => isDone(x.id));
    COPY.length = 0;

    const why = g ? `<details class="sticky y why" ${started ? '' : 'open'}>
        <summary><span class="hand">왜 하나요?</span> <b>${esc(g.short)}</b><span class="tg"><span class="o">접기 ▲</span><span class="c">펼쳐 보기 ▼</span></span></summary>
        <div class="why-in">
          <p class="likebig">🧸 ${g.like}</p>
          <div class="why3">
            <div><b>❓ 왜 필요한가요?</b><p>${g.why}</p></div>
            <div><b>🛠️ 이런 일에 써요</b><ul>${g.use.map((x) => `<li>${x}</li>`).join('')}</ul></div>
            <div><b>⏰ 이럴 때 써요</b><ul>${g.when.map((x) => `<li>${x}</li>`).join('')}</ul></div>
          </div>
        </div></details>` : '';

    const steps = c.steps.map((x, i) => {
      const d = isDone(x.id), isCur = cur && x.id === cur.id, open = x.id === openId;
      return `<li class="st${d ? ' done' : ''}${isCur ? ' cur' : ''}" id="s-${x.id}">
        <details ${open ? 'open' : ''} data-step="${x.id}">
          <summary><span class="dot">${d ? '✔' : i + 1}</span>
            <span class="stt">${esc(x.t)}${x.opt ? ' <small class="opt">선택</small>' : ''}</span>
            ${d ? '<span class="stamp sm">완료</span>' : isCur ? '<span class="here hand">← 지금 할 차례</span>' : ''}</summary>
          <div class="sb">${stepBody(x)}</div>
        </details></li>`;
    }).join('');

    view.innerHTML = `<div class="detail">
      <div class="dtop"><a class="nbtn sm" href="#/">← 진도표로</a><div class="dpro"><span class="hand">이 카드</span>${bar(s.pct)}<b>${s.n} / ${s.total}</b></div></div>
      <header class="dhead"><p class="who hand">${esc(l.no)} ${esc(l.title)} · 카드 ${two(cardNo(c))}</p>
        <h1><span class="hl">${esc(c.title)}</span></h1><p class="sub">${esc(c.desc)}</p>${CL(s.full ? 'happy' : started ? 'work' : 'wave', { size: 120, cls: 'right', say: s.full ? '다 했어요!' : started ? '' : '이 카드, 같이 해요!' })}</header>
      ${why}
      ${c.intro ? `<p class="tip"><strong>📌 시작 전에</strong> ${c.intro}</p>` : ''}
      <section class="page steps-page">
        <div class="page-h"><h2>따라 하기</h2><span class="hand">${c.steps.length}단계 · 위에서부터 차례로</span></div>
        <ol class="steps">${steps}</ol>
        ${s.full ? `<div class="allok">${CL('cheer', { size: 110 })}<span class="stamp big">참 잘했어요!</span><p>이 카드를 모두 마쳤어요. 만든 결과물은 작업 폴더에 그대로 남아 있어요.</p></div>` : ''}
      </section>
      <nav class="pager">${prevC ? `<a class="nbtn" href="#/card/${prevC.id}">← ${two(cardNo(prevC))}. ${esc(prevC.title)}</a>` : '<span></span>'}${nextC ? `<a class="nbtn${s.full ? ' teal' : ''}" href="#/card/${nextC.id}">${two(cardNo(nextC))}. ${esc(nextC.title)} →</a>` : ''}</nav>
    </div>`;
    view.dataset.card = c.id;
    return openId;
  }

  // ── 보조 화면 ──
  const pageHead = (hand, title, lead, pose, say) => `<div class="head"><div><p class="who hand">${hand}</p><h1><span class="hl">${title}</span></h1><p class="lead">${lead}</p></div><div class="head-mascot">${pose ? CL(pose, { size: 120, cls: 'left', say: say || '' }) : ''}<div class="head-btns"><a class="nbtn" href="#/">← 진도표로</a></div></div></div>`;
  function tools() {
    view.innerHTML = `${pageHead('무엇을 왜 설치하나요?', '설치물 한눈에', '클로드 코드는 <b>솜씨 좋은 목수</b>, 아래 프로그램들은 목수가 쓰는 <b>공구</b>예요. 공구가 있어야 그 일을 대신해 줄 수 있어요. <b>필수는 맨 위 세 가지</b>뿐이고, 나머지는 그 카드를 하기 직전에 설치해도 돼요.', 'work', '공구 챙기는 중!')}
      <section class="page"><div class="tgrid">
        ${window.TOOLS.map(([ic, n, like, use, when, href], i) => `<article class="tcard${i < 3 ? ' must' : ''}"><div class="tt"><span class="ti" aria-hidden="true">${ic}</span><h3>${esc(n)}</h3>${i < 3 ? '<span class="stamp sm">필수</span>' : ''}</div>
          <p class="tl"><span class="hand">쉽게 말하면</span> ${esc(like)}</p>
          <dl><dt>하는 일</dt><dd>${esc(use)}</dd><dt>언제</dt><dd>${esc(when)}</dd></dl>
          <a class="nbtn sm" href="#/card/${href}">설치 안내 →</a></article>`).join('')}
      </div></section>
      <p class="tip"><strong>💡 설치할 때 공통으로</strong> 설치가 끝날 때마다 <strong>터미널을 닫았다 다시 열어야</strong> 새 프로그램이 인식돼요. 무엇이 설치됐는지 모르겠으면 클로드 코드에게 "git, node, gh, firebase 가 설치됐는지 표로 알려 줘"라고 물어보세요.</p>`;
  }
  function cheat() {
    view.innerHTML = `${pageHead('노트북 옆에 두고 보는', '명령어 한눈에', '자주 쓰는 명령과 단축키만 모았어요. 인쇄해서 노트북 옆에 두어도 좋아요.', 'happy', '외우지 않아도 돼요')}
      <section class="page">${window.CHEATSHEET.map((g) => `<div class="sheet"><h2>${esc(g.group)}</h2>${g.rows.map(([c, d]) => `<div class="srow2"><code>${esc(c)}</code><span>${esc(d)}</span></div>`).join('')}</div>`).join('')}</section>`;
  }
  function faq() {
    view.innerHTML = `${pageHead('당황하지 말고', '막혔을 때', '자주 막히는 곳과 해결 방법이에요. 여기 없으면 <b>오류 화면을 캡처해 클로드 코드에 Alt+V 로 붙여 넣고</b> "왜 이런지 쉽게 설명하고 고쳐 줘"라고 물어보세요.', 'think', '음… 어디서 막혔지?')}
      <section class="page faq">${window.FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><div>${a}</div></details>`).join('')}</section>`;
  }
  function subjects(sel) {
    const S = window.SUBJECTS || [], CASES = window.MY_CASES || [];
    const cur = S.find((x) => x.id === sel) || S.find((x) => x.id === ui.subj) || S[0];
    ui.subj = cur.id; store.set('cct-subj', cur.id); COPY.length = 0;
    const caseById = Object.fromEntries(CASES.map((c) => [c[0], c]));
    const cardLink = (id) => { const c = CARDS.find((x) => x.id === id); return c ? `<a class="nbtn sm" href="#/card/${id}">${two(cardNo(c))}. ${esc(c.title)} →</a>` : ''; };
    const caseCard = (c) => `<article class="case" id="case-${c[0]}"><div class="case-h"><span class="ci" aria-hidden="true">${c[1]}</span><div><h3>${esc(c[2])}</h3><span class="ctag">${esc(c[3])}</span></div></div>
        <p>${c[4]}</p><p class="ask"><span class="hand">이렇게 부탁했어요</span> ${esc(c[5])}</p><p class="learn">💡 ${c[6]}</p>${c[7] ? (c[7].startsWith('#') ? `<a class="nbtn sm see" href="${c[7]}">지금 보고 있어요 ✓ 처음 화면으로</a>` : (c[7].startsWith('demo/') ? `<a class="nbtn sm teal see" href="${esc(c[7])}" target="_blank" rel="noopener">🧪 체험판 해 보기 ↗</a>` : `<a class="nbtn sm teal see" href="${esc(c[7])}" target="_blank" rel="noopener">▶ 직접 보기 ↗</a>`)) : `<span class="nolink">🔒 공개 주소가 없는 자료예요 (학생 기록·업무 파일 등)</span>`}</article>`;
    view.innerHTML = `${pageHead('우리 교과에서는?', '교과별 활용 아이디어', '클로드 코드를 <b>왜</b> 쓰면 좋은지, <b>어떻게</b> 시작하는지, 그리고 <b>국어부터 기술·가정까지</b> 수업과 업무에서 쓸 수 있는 예시를 모았어요. 요청은 복사해서 클로드 코드에 그대로 붙여 넣어 보세요.', 'think', '우리 교과는 뭘 만들까?')}
      <h2 class="sec-h"><span class="hl">왜</span> 써야 하나요?</h2>
      <div class="why4">${(window.WHY_USE || []).map(([e, t, d], i) => `<div class="sticky ${['y', 'g', 'b', 'p'][i % 4]}"><span class="e" aria-hidden="true">${e}</span><b>${esc(t)}</b><p>${d}</p></div>`).join('')}</div>
      <h2 class="sec-h"><span class="hl">어떻게</span> 시작하나요?</h2>
      <ol class="how5">${(window.HOW_USE || []).map(([t, d]) => `<li><b>${t}</b><p>${d}</p></li>`).join('')}</ol>
      <h2 class="sec-h" id="subj"><span class="hl">교과별</span> 예시</h2>
      <div class="subj-tabs" role="tablist" aria-label="교과 고르기">${S.map((x) => `<button type="button" role="tab" data-subj="${x.id}" aria-selected="${x.id === cur.id}"><span aria-hidden="true">${x.icon}</span> ${esc(x.name)}</button>`).join('')}</div>
      <section class="page subj" aria-live="polite">
        <div class="subj-h"><span class="si" aria-hidden="true">${cur.icon}</span><div><h2>${esc(cur.name)}</h2><p class="hand">${esc(cur.line)}</p></div></div>
        <div class="subj2">
          <div class="col"><h3>🧑‍🏫 수업에서</h3><ul>${cur.cls.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul></div>
          <div class="col"><h3>🗂️ 업무에서</h3><ul>${cur.work.map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ul></div>
        </div>
        <div class="blk prompt"><div class="lab"><span>💬 바로 써 보는 요청 <small>○○ 와 학년·단원은 내 것으로 바꾸기</small></span>${cpBtn(cur.prompt, '요청 복사')}</div><pre>${esc(cur.prompt)}</pre></div>
        <div class="subj-foot"><div><span class="hand">따라 해 볼 카드</span><div class="links">${cur.cards.map(cardLink).join('')}</div></div>
          ${cur.cases.length ? `<div><span class="hand">실제로 만들어 본 비슷한 사례</span><div class="links">${cur.cases.filter((k) => caseById[k]).map((k) => `<a class="chip" href="#/subjects/${cur.id}/${k}">${caseById[k][1]} ${esc(caseById[k][2])}</a>`).join('')}</div></div>` : ''}</div>
      </section>
      <h2 class="sec-h" id="cases"><span class="hl">실제로</span> 만들어 본 사례 <small>이 사이트를 만든 역사 교사가 클로드 코드와 함께 만든 것들</small></h2>
      <p class="tip"><strong>🙏 둘러볼 때 부탁</strong> [직접 보기]는 <b>학생들이 실제 수업에서 쓰는 페이지</b>예요. 화면과 동작만 둘러보시고, <b>제출·투표·기록 남기기는 하지 말아 주세요.</b> 교사 화면과 학생 기록은 공개하지 않아요. <b>[🧪 체험판 해 보기]</b>는 수업과 연결되지 않은 연습용이라 마음껏 눌러 보셔도 돼요.</p>
      <div class="cases">${CASES.map(caseCard).join('')}</div>
      <div class="tip"><strong>⚠️ 쓰기 전에 꼭</strong> 학생 <b>이름·번호·연락처</b>는 넣지 않거나 지우고 맡겨요. 교과서·사료·통계는 <b>사실인지 확인</b>하고, 그림·음악은 <b>저작권</b>이 괜찮은 것만 써요. 평가와 기록(세특 등)은 AI 초안을 <b>교사가 다시 써서</b> 완성해요. (안전 수칙 페이지 참고)</div>`;
  }
  function safety() {
    view.innerHTML = `${pageHead('시작하기 전에 꼭', '안전하게 쓰는 여섯 가지 약속', '클로드 코드는 내 컴퓨터의 파일을 직접 다룹니다. 시작하기 전에 꼭 읽어 주세요.', 'wave', '약속 지키기!')}
      <div class="safe">${window.SAFETY.map(([e, t, d], i) => `<div class="sticky ${['y', 'p', 'g', 'b', 'y', 'p'][i % 6]}"><span class="e" aria-hidden="true">${e}</span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div>`;
  }

  // ── 길 찾기 ──
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [p, id, st] = h.split('/');
    document.querySelectorAll('.topnav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + (p === 'card' ? '' : p || '')));
    view.dataset.card = '';
    let focus = null;
    if (p === 'card') focus = card(id, st && st !== 'intro' && st !== 'end' ? st : null);
    else if (p === 'tools') tools();
    else if (p === 'cheat') cheat();
    else if (p === 'faq') faq();
    else if (p === 'safety') safety();
    else if (p === 'subjects') { subjects(id); const ce = st && document.getElementById('case-' + st); if (ce) { ce.scrollIntoView({ block: 'center' }); ce.classList.add('flash'); setTimeout(() => ce.classList.remove('flash'), 1800); return; } }
    else home();
    const tgt = p === 'card' && st && focus && document.getElementById('s-' + focus);
    if (tgt) tgt.scrollIntoView({ block: 'start' }); else window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  // 단계 끝내기: 다시 그리고, 다음 단계로 스크롤
  function finishStep(stepId) {
    const c = CARDS.find((x) => x.id === view.dataset.card); if (!c) return;
    setDone(stepId, true);
    const nx = nextStep(c);
    const open = card(c.id, nx ? nx.id : null);
    toast(nx ? '잘했어요! 다음 단계가 열렸어요' : stats(c).full ? '이 카드를 모두 마쳤어요 🎉' : '체크했어요');
    if (window.clawdPop) window.clawdPop(stats(c).full ? '카드 완료! 최고예요 🎉' : ['잘했어요!', '한 칸 더 왔어요!', '멋져요 👍', '좋아요, 다음!'][Math.floor(Math.random() * 4)], stats(c).full ? 'cheer' : 'happy');
    const t = document.getElementById('s-' + (open || stepId)) || document.querySelector('.allok');
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  view.addEventListener('click', async (e) => {
    const cp = e.target.closest('[data-cp]');
    if (cp) {
      e.preventDefault();
      const ok = await copyText(COPY[Number(cp.dataset.cp)]);
      const old = cp.textContent; cp.textContent = ok ? '복사됨 ✓' : '복사 실패'; cp.classList.add('copied');
      setTimeout(() => { cp.textContent = old; cp.classList.remove('copied'); }, 1400);
      toast(ok ? '복사했어요. 붙여 넣기(Ctrl+V)만 하면 돼요' : '복사하지 못했어요. 글을 직접 선택해 복사하세요');
      return;
    }
    const ck = e.target.closest('[data-check]');
    if (ck) { finishStep(ck.dataset.check); return; }
    const un = e.target.closest('[data-undo]');
    if (un) { setDone(un.dataset.undo, false); card(view.dataset.card, un.dataset.undo); toast('끝내기를 취소했어요'); return; }
    const sj = e.target.closest('[data-subj]');
    if (sj) { history.replaceState(null, '', '#/subjects/' + sj.dataset.subj); subjects(sj.dataset.subj); const t = document.querySelector('.subj-tabs'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); document.querySelector('.subj-tabs [aria-selected="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); return; }
    const tab = e.target.closest('[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; store.set('cct-tab2', ui.tab); home(); document.getElementById('cards').scrollIntoView({ block: 'start' }); return; }
    const pq = e.target.closest('.pop [data-q]');
    if (pq) { const v = ui.q.toLowerCase() === pq.dataset.q.toLowerCase() ? '' : pq.dataset.q; ui.q = v; document.getElementById('q').value = v; renderList(); }
  });
  view.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-sub]'); if (!cb) return;
    const id = cb.dataset.sub, i = Number(cb.dataset.i);
    const arr = new Set(sub[id] || []); if (cb.checked) arr.add(i); else arr.delete(i);
    sub[id] = [...arr]; store.set('cct-sub', sub);
    const all = [...document.querySelectorAll(`[data-sub="${id}"]`)];
    if (cb.checked && all.every((x) => x.checked) && !isDone(id)) {
      const btn = document.querySelector(`[data-check="${id}"]`);
      if (btn) { btn.classList.add('pulse'); toast('할 일을 모두 체크했어요! [이 단계 끝]을 눌러요'); }
    }
  });
  view.addEventListener('input', (e) => {
    const m = e.target.closest('[data-memo]');
    if (m) { memo[m.dataset.memo] = m.value; store.set('cct-memo', memo); }
  });

  route();
})();
