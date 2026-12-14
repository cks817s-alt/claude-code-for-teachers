(function () {
  'use strict';
  const LEVELS = window.LEVELS, CARDS = window.CARDS, GUIDE = window.GUIDE || {}, LIKE = window.LIKE || {};
  const view = document.getElementById('view');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = (s) => String(s ?? '').replace(/<[^>]+>/g, ' ');
  const LV_ICON = { L1: '🌱', L2: '🛠️', L3: '🚀' };

  // ── 저장(이 브라우저에만) ──
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 못 해도 화면은 동작 */ } },
  };
  let done = store.get('cct-done', {});
  let memo = store.get('cct-memo', {});
  const isDone = (id) => !!done[id];
  const setDone = (id, v) => { if (v) done[id] = 1; else delete done[id]; store.set('cct-done', done); };

  // ── 글자 크기 ──
  let fz = store.get('cct-fz2', 18);
  const applyFz = () => document.documentElement.style.setProperty('--fz', fz + 'px');
  applyFz();
  document.querySelectorAll('[data-fz]').forEach((b) => b.addEventListener('click', () => {
    fz = Math.min(24, Math.max(15, fz + Number(b.dataset.fz))); store.set('cct-fz2', fz); applyFz();
  }));

  // ── 알림 ──
  const toastEl = document.getElementById('toast');
  let tt;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toastEl.classList.remove('on'), 2000); };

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
  const bar = (pct) => `<span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span>`;

  // ── 검색 색인 ──
  const INDEX = CARDS.map((c) => {
    const g = GUIDE[c.id] || {};
    return {
      c,
      text: [c.title, c.desc, strip(c.intro), strip(g.like), strip(g.why), (g.use || []).join(' '), (g.when || []).join(' ')].join(' ').toLowerCase(),
      steps: c.steps.map((s) => ({ s, text: [s.t, s.key, strip((s.how || []).join(' ')), s.prompt, (s.cmd || []).join(' '), (s.slash || []).map((x) => x.join(' ')).join(' '), strip(s.tip), strip(LIKE[s.id])].join(' ').toLowerCase() })),
    };
  });
  const POPULAR = ['설치', 'Git', 'GitHub', 'QR', '구글 시트', 'Apps Script', 'Gemini', '실시간', '채점', '보고서', '되돌리기'];
  const ui = { tab: store.get('cct-tab', 'all'), q: '' };

  // ── 카드 한 장(앞면·뒷면) ──
  function tile(c) {
    const s = stats(c), g = GUIDE[c.id] || {}, l = levelOf(c.level);
    const state = s.full ? '<span class="tag ok">✔ 다 했어요</span>' : s.n ? '<span class="tag doing">하는 중</span>' : '';
    return `<a class="kc lv-${c.level}${s.full ? ' full' : ''}" href="#/card/${c.id}" aria-label="${esc(c.title)} — ${s.n}/${s.total} 단계 확인">
      <span class="kc-in">
        <span class="kc-f">
          <span class="kc-top"><span class="kc-ic" aria-hidden="true">${c.icon}</span><span class="kc-lv">${esc(l.no)}</span>${state}</span>
          <span class="kc-t">${esc(c.title)}</span>
          ${g.short ? `<span class="kc-like">💡 ${esc(g.short)}</span>` : `<span class="kc-d">${esc(c.desc)}</span>`}
          <span class="kc-foot">${bar(s.pct)}<span class="kc-n">${s.n} / ${s.total}</span></span>
        </span>
        <span class="kc-b" aria-hidden="true"><b>이 카드에서 할 일</b><ol>${c.steps.map((x) => `<li class="${isDone(x.id) ? 'ok' : ''}">${esc(x.t.replace(/^\(선택\)\s*/, ''))}${x.opt ? ' <small>(선택)</small>' : ''}</li>`).join('')}</ol><span class="kc-go">눌러서 시작 ▶</span></span>
      </span></a>`;
  }

  function hl(text, q) {
    const t = esc(text); if (!q) return t;
    const i = text.toLowerCase().indexOf(q); if (i < 0) return t;
    return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }

  function renderGrid() {
    const box = document.getElementById('grid'); if (!box) return;
    const q = ui.q.trim().toLowerCase();
    let list = INDEX.filter((x) => ui.tab === 'all' || x.c.level === ui.tab);
    const hits = [];
    if (q) {
      list = list.filter((x) => x.text.includes(q) || x.steps.some((st) => st.text.includes(q)));
      list.forEach((x) => x.steps.forEach((st) => { if (st.text.includes(q)) hits.push({ c: x.c, s: st.s }); }));
    }
    const cards = list.map((x) => x.c);
    let h = '';
    if (!cards.length) h = `<div class="empty">"${esc(ui.q)}"에 맞는 카드가 없어요. 다른 낱말로 찾아보세요.</div>`;
    else if (!q) {
      LEVELS.filter((l) => ui.tab === 'all' || ui.tab === l.id).forEach((l) => {
        const cs = cards.filter((c) => c.level === l.id);
        const n = cs.filter((c) => stats(c).full).length;
        h += `<section class="lvsec"><div class="lvh lv-${l.id}"><span class="lvno">${LV_ICON[l.id] || ''} ${esc(l.no)}</span><h2>${esc(l.title)}</h2><span class="lvcnt">카드 ${cs.length}장 · ${n}장 끝냄</span><p>${esc(l.desc)}</p></div>
          <div class="kgrid">${cs.map(tile).join('')}</div></section>`;
      });
    } else {
      h += `<div class="lvh"><h2>"${esc(ui.q)}" 카드 ${cards.length}장</h2></div><div class="kgrid">${cards.map(tile).join('')}</div>`;
      if (hits.length) h += `<div class="hits"><h3>단계에서 찾은 것 ${hits.length}개</h3>${hits.slice(0, 20).map(({ c, s }) => `<a class="hit" href="#/card/${c.id}/${s.id}"><span aria-hidden="true">${c.icon}</span><span><b>${hl(s.t, q)}</b><small>${esc(c.title)}</small></span></a>`).join('')}</div>`;
    }
    box.innerHTML = h;
    document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === ui.tab));
    document.querySelectorAll('.pop [data-q]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q.toLowerCase() === q));
  }

  // ── 화면: 처음 ──
  function home() {
    const a = allStats();
    const next = CARDS.find((c) => !stats(c).full) || CARDS[0];
    const started = a.n > 0;
    view.innerHTML = `
    <section class="hero">
      <h1>선생님을 위한 <b>클로드 코드</b></h1>
      <p class="lead">말로 부탁하면 <b>내 컴퓨터에서 직접 파일을 만들고 고쳐 주는 AI 조수</b>, 클로드 코드를 카드 한 장씩 따라 하며 익혀요. 코딩을 몰라도 <b>복사 → 붙여 넣기 → 확인</b>이면 됩니다.</p>
      <div class="cta"><a class="btn primary big" href="#/card/${next.id}">${started ? '▶ 이어서 하기: ' + esc(next.title) : '▶ 처음이라면 여기부터 (설치와 계정 준비)'}</a>
        <a class="btn" href="#/tools">🧰 설치물 한눈에 — 무엇을 왜 설치하나요?</a></div>
      <div class="mypro"><span>내 진행</span>${bar(a.pct)}<b>${a.pct}%</b><span class="sub">${a.n} / ${a.t} 단계 확인</span></div>
    </section>

    <section class="what">
      <h2>클로드 코드, 한마디로?</h2>
      <div class="cmp2">
        <div><b>💬 Claude 대화창 (claude.ai)</b><p>전화로 물어보는 <b>상담 선생님</b>. 좋은 답을 알려 주지만, 파일을 만들고 옮기고 올리는 일은 내가 직접 해야 해요.</p></div>
        <div class="hi"><b>🤖 클로드 코드</b><p>내 교무실에 와서 앉은 <b>조수</b>. "이 자료로 퀴즈 만들어서 학생 주소까지 만들어 줘"라고 하면 파일을 만들고, 고치고, 인터넷에 올리는 일까지 직접 해요.</p></div>
      </div>
      <p class="note">그래서 처음에 <b>조수가 일할 자리(설치)</b>와 <b>조수가 쓸 공구(도구 설치)</b>를 마련해 주는 과정이 필요해요. 카드마다 맨 앞에 <b>"왜 필요한가요 · 이런 일에 써요 · 이럴 때 써요"</b>를 먼저 보여 드려요.</p>
    </section>

    <section class="how3">
      <h2>이렇게 따라 해요</h2>
      <ol>
        <li><span class="n">1</span><b>카드 고르기</b><p>마우스를 올리면 카드가 뒤집혀 <b>할 일 목록</b>이 보여요. 1단계부터 차례대로 하는 것을 권해요.</p></li>
        <li><span class="n">2</span><b>한 장씩 넘기며 따라 하기</b><p>맨 앞 <b>먼저 알아 두기</b>에서 왜·언제 쓰는지 읽고, 단계를 하나씩 넘겨요. [복사] 단추로 명령과 요청을 그대로 옮겨요.</p></li>
        <li><span class="n">3</span><b>확인하고 체크하기</b><p>화면에서 결과를 <b>눈으로 확인한 뒤</b> [✔ 확인했어요]를 눌러요. 기록은 이 브라우저에 남아 다음에 이어서 할 수 있어요.</p></li>
      </ol>
    </section>

    <section class="explore" id="cards">
      <h2 class="sr">활동 카드</h2>
      <div class="tabs" role="group" aria-label="단계 고르기">
        <button type="button" data-tab="all">전체 <span class="n">${CARDS.length}</span></button>
        ${LEVELS.map((l) => `<button type="button" data-tab="${l.id}">${LV_ICON[l.id] || ''} ${esc(l.no)} ${esc(l.title)} <span class="n">${CARDS.filter((c) => c.level === l.id).length}</span></button>`).join('')}
      </div>
      <div class="search"><label for="q">🔎 찾기</label><input id="q" type="search" placeholder="해 보고 싶은 일 (예: QR, 채점, 구글 시트, 되돌리기)" value="${esc(ui.q)}"></div>
      <div class="pop"><b>자주 찾는 낱말</b>${POPULAR.map((p) => `<button type="button" data-q="${esc(p)}">${esc(p)}</button>`).join('')}</div>
      <div id="grid"></div>
    </section>`;
    const qi = document.getElementById('q');
    qi.addEventListener('input', () => { ui.q = qi.value; renderGrid(); });
    renderGrid();
  }

  // ── 화면: 카드(한 장씩 넘기기) ──
  function bodyHtml(s) {
    let b = '';
    if (LIKE[s.id]) b += `<div class="like"><span class="lb">🧸 쉽게 말하면</span><p>${LIKE[s.id]}</p></div>`;
    if (s.how) b += `<ol class="how">${s.how.map((x) => `<li>${x}</li>`).join('')}</ol>`;
    if (s.cmd) b += `<div class="blk"><div class="lab">💻 터미널에 붙여 넣기 <small>한 줄씩 [복사] → 터미널에 붙여 넣기 → Enter</small></div><div class="term">${s.cmd.map((c) => `<div class="row"><pre>${esc(c)}</pre>${cpBtn(c)}</div>`).join('')}</div></div>`;
    if (s.slash) b += `<div class="blk"><div class="lab">⌨️ 클로드 코드 입력창에서 <small>[복사] → 입력창에 붙여 넣기 → Enter</small></div><div class="slash">${s.slash.map(([c, d]) => `<div class="row"><span class="d">${esc(d)}</span><code>${esc(c)}</code>${/^(\/|!|@)/.test(c) || c.length > 20 ? cpBtn(c) : ''}</div>`).join('')}</div></div>`;
    if (s.prompt) b += `<div class="blk prompt"><div class="lab"><span>💬 클로드에게 보낼 요청 <small>○○ 는 내 것으로 바꾸기</small></span>${cpBtn(s.prompt, '요청 복사')}</div><pre>${esc(s.prompt)}</pre></div>`;
    if (s.code) b += s.code.map(([l, t]) => `<div class="blk codebox"><div class="lab"><span>📋 ${esc(l)}</span>${cpBtn(t)}</div><pre>${esc(t)}</pre></div>`).join('');
    if (s.memo !== undefined) b += `<div class="blk memo"><label class="lab" for="memo-${s.id}">📝 내 메모 <small>이 브라우저에만 저장돼요</small></label><textarea id="memo-${s.id}" data-memo="${s.id}" rows="${Math.max(4, s.memo.split('\n').length + 1)}">${esc(memo[s.id] ?? s.memo)}</textarea></div>`;
    if (s.tip) b += `<div class="blk tip"><b>💡 알아 두기</b> ${s.tip}</div>`;
    if (s.links) b += `<div class="blk links">${s.links.map((l) => `<a class="btn sm" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join('')}</div>`;
    return b;
  }

  function guideHtml(c) {
    const g = GUIDE[c.id];
    let h = '';
    if (g) {
      h += `<div class="gbox like"><span class="lb">🧸 쉽게 말하면</span><p>${g.like}</p></div>
        <div class="gbox"><span class="lb">❓ 왜 필요한가요?</span><p>${g.why}</p></div>
        <div class="g2"><div class="gbox"><span class="lb">🛠️ 이런 일에 써요</span><ul>${g.use.map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <div class="gbox"><span class="lb">⏰ 이럴 때 써요</span><ul>${g.when.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>`;
    }
    if (c.intro) h += `<div class="blk tip"><b>📌 시작 전에</b> ${c.intro}</div>`;
    h += `<div class="gbox"><span class="lb">✅ 이 카드에서 할 일 (${c.steps.length}단계)</span><ol class="todo">${c.steps.map((s) => `<li class="${isDone(s.id) ? 'ok' : ''}"><a href="#/card/${c.id}/${s.id}">${esc(s.t)}</a>${s.opt ? ' <small>(선택)</small>' : ''}${isDone(s.id) ? ' <span class="ck">✔</span>' : ''}</li>`).join('')}</ol></div>`;
    return h;
  }

  function card(id, stepKey) {
    const idx = CARDS.findIndex((c) => c.id === id);
    if (idx < 0) return home();
    const c = CARDS[idx], l = levelOf(c.level), s = stats(c);
    // 위치: -1 먼저 알아 두기 · 0..n-1 단계 · n 마침
    let pos;
    if (stepKey === 'intro') pos = -1;
    else if (stepKey === 'end') pos = c.steps.length;
    else if (stepKey) { pos = c.steps.findIndex((x) => x.id === stepKey); if (pos < 0) pos = -1; }
    else if (s.full) pos = c.steps.length;
    else if (!c.steps.some((x) => isDone(x.id))) pos = -1;
    else pos = Math.max(0, c.steps.findIndex((x) => !x.opt && !isDone(x.id)));
    const keyOf = (p) => (p < 0 ? 'intro' : p >= c.steps.length ? 'end' : c.steps[p].id);
    COPY.length = 0;
    const nextCard = CARDS[idx + 1];

    const rail = `<nav class="rail" aria-label="단계 목록">
      <a class="rs intro${pos === -1 ? ' on' : ''}" href="#/card/${c.id}/intro" ${pos === -1 ? 'aria-current="step"' : ''}><span class="rn">0</span><span class="rl">먼저 알아 두기</span></a>
      ${c.steps.map((x, i) => `<a class="rs${i === pos ? ' on' : ''}${isDone(x.id) ? ' ok' : ''}" href="#/card/${c.id}/${x.id}" ${i === pos ? 'aria-current="step"' : ''} title="${esc(x.t)}"><span class="rn">${isDone(x.id) ? '✔' : i + 1}</span><span class="rl">${esc(x.t)}${x.opt ? ' <small>선택</small>' : ''}</span></a>`).join('')}
    </nav>`;

    let main;
    if (pos === -1) {
      main = `<article class="pane"><div class="ptag">먼저 알아 두기</div><h2>왜 이 카드를 하나요?</h2>${guideHtml(c)}
        <div class="pnav"><span></span><a class="btn primary big" href="#/card/${c.id}/${keyOf(0)}">1단계 시작하기 ▶</a></div></article>`;
    } else if (pos >= c.steps.length) {
      main = `<article class="pane finish"><div class="big-ic" aria-hidden="true">${s.full ? '🎉' : '📋'}</div>
        <h2>${s.full ? '이 카드를 모두 마쳤어요!' : `${s.n} / ${s.total} 단계를 확인했어요`}</h2>
        <p>${s.full ? '수고하셨어요. 만든 결과물은 작업 폴더에 그대로 남아 있어요. 다음 카드로 넘어가 볼까요?' : '아직 확인하지 않은 단계가 있어요. 위 단계 번호를 눌러 돌아갈 수 있어요.'}</p>
        <div class="pnav"><a class="btn" href="#/card/${c.id}/${keyOf(c.steps.length - 1)}">◀ 마지막 단계</a>${nextCard ? `<a class="btn primary big" href="#/card/${nextCard.id}">다음 카드: ${nextCard.icon} ${esc(nextCard.title)} ▶</a>` : '<a class="btn primary big" href="#/">전체 카드로 ▶</a>'}</div></article>`;
    } else {
      const st = c.steps[pos], d = isDone(st.id);
      main = `<article class="pane${d ? ' done' : ''}">
        <div class="ptag">${pos + 1}단계 / ${c.steps.length}단계${st.opt ? ' · <b>선택</b>(시간이 남으면)' : ''}${d ? ' · <span class="okt">✔ 확인함</span>' : ''}</div>
        <h2>${esc(st.t)}</h2>
        <div class="body">${bodyHtml(st)}</div>
        <div class="check">
          ${d ? `<p class="okmsg">✔ 확인한 단계예요.</p><button type="button" class="btn sm" data-undo="${st.id}">확인 취소</button>`
            : `<p>화면에서 결과를 <b>눈으로 확인</b>했나요?</p><button type="button" class="btn ok big" data-check="${st.id}">✔ 확인했어요${pos + 1 < c.steps.length ? ' — 다음 단계로' : ' — 카드 마치기'}</button>`}
        </div>
        <div class="pnav"><a class="btn" href="#/card/${c.id}/${keyOf(pos - 1)}">◀ ${pos === 0 ? '먼저 알아 두기' : '이전 단계'}</a>
          <a class="btn" href="#/card/${c.id}/${keyOf(pos + 1)}">${pos + 1 < c.steps.length ? '다음 단계' : '마침'} ▶</a></div>
      </article>`;
    }

    view.innerHTML = `<div class="detail">
      <div class="dtop"><a class="btn sm" href="#/">← 전체 카드</a><div class="dpro"><span>이 카드</span>${bar(s.pct)}<b>${s.n} / ${s.total}</b></div></div>
      <header class="dhead lv-${c.level}"><span class="dic" aria-hidden="true">${c.icon}</span><div><span class="dlv">${esc(l.no)} · ${esc(l.title)}</span><h1>${esc(c.title)}</h1><p>${esc(c.desc)}</p></div></header>
      ${rail}
      ${main}
      <p class="keys">키보드 ← → 로도 넘길 수 있어요.</p>
    </div>`;
    view.dataset.card = c.id; view.dataset.pos = pos;
    const on = view.querySelector('.rs.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  // ── 보조 화면 ──
  function tools() {
    view.innerHTML = `<section class="page"><h1>🧰 설치물 한눈에</h1>
      <p class="lead">클로드 코드는 <b>솜씨 좋은 목수</b>, 아래 프로그램들은 목수가 쓰는 <b>공구</b>예요. 공구가 있어야 그 일을 대신해 줄 수 있어요. <b>필수</b>는 맨 위 세 가지뿐이고, 나머지는 해당 카드를 하기 전에 설치해도 돼요.</p>
      <div class="ttable" role="table" aria-label="설치물 목록">
        <div class="tr th" role="row"><span role="columnheader">설치물</span><span role="columnheader">쉽게 말하면</span><span role="columnheader">이걸로 하는 일</span><span role="columnheader">언제 필요한가</span><span role="columnheader"></span></div>
        ${window.TOOLS.map(([ic, n, like, use, when, href]) => `<div class="tr" role="row"><span role="cell" class="tn"><span aria-hidden="true">${ic}</span> <b>${esc(n)}</b></span><span role="cell" class="tl" data-h="쉽게 말하면">${esc(like)}</span><span role="cell" data-h="하는 일">${esc(use)}</span><span role="cell" data-h="언제">${esc(when)}</span><span role="cell"><a class="btn sm" href="#/card/${href}">설치 안내 ▶</a></span></div>`).join('')}
      </div>
      <div class="blk tip"><b>💡 설치할 때 공통으로</b> 설치가 끝날 때마다 <b>터미널을 닫았다 다시 열어야</b> 새 프로그램이 인식돼요. 무엇이 설치됐는지 모르겠으면 클로드 코드에게 "git, node, gh, clasp, firebase 가 설치됐는지 표로 알려 줘"라고 물어보세요.</div></section>`;
  }
  function cheat() {
    view.innerHTML = `<section class="page"><h1>⌨️ 명령어 한눈에</h1><p class="lead">자주 쓰는 명령과 단축키만 모았어요. 인쇄해서 노트북 옆에 두어도 좋아요.</p>
      ${window.CHEATSHEET.map((g) => `<div class="sheet"><h2>${esc(g.group)}</h2>${g.rows.map(([c, d]) => `<div class="row"><code>${esc(c)}</code><span>${esc(d)}</span></div>`).join('')}</div>`).join('')}</section>`;
  }
  function faq() {
    view.innerHTML = `<section class="page faq"><h1>🆘 막혔을 때</h1><p class="lead">자주 막히는 곳과 해결 방법이에요. 여기 없으면 <b>오류 화면을 캡처해 클로드 코드에 Alt+V 로 붙여 넣고</b> "왜 이런지 쉽게 설명하고 고쳐 줘"라고 물어보세요.</p>
      ${window.FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><div>${a}</div></details>`).join('')}</section>`;
  }
  function safety() {
    view.innerHTML = `<section class="page"><h1>🛡️ 안전하게 쓰는 여섯 가지 약속</h1><p class="lead">클로드 코드는 내 컴퓨터의 파일을 직접 다룹니다. 시작하기 전에 꼭 읽어 주세요.</p>
      <div class="safe">${window.SAFETY.map(([e, t, d]) => `<div><span class="e" aria-hidden="true">${e}</span><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join('')}</div></section>`;
  }

  // ── 길 찾기 ──
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [p, id, st] = h.split('/');
    document.querySelectorAll('.topnav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + (p === 'card' ? '' : p || '')));
    const prevCard = view.dataset.card;
    view.dataset.card = ''; view.dataset.pos = '';
    if (p === 'card') card(id, st || null);
    else if (p === 'tools') tools();
    else if (p === 'cheat') cheat();
    else if (p === 'faq') faq();
    else if (p === 'safety') safety();
    else home();
    if (p === 'card' && prevCard === id) { const d = document.querySelector('.rail'); if (d) d.scrollIntoView({ block: 'start' }); }
    else window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  const go = (cid, key) => { location.hash = '#/card/' + cid + '/' + key; };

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
    if (ck) {
      const c = CARDS.find((x) => x.id === view.dataset.card); if (!c) return;
      setDone(ck.dataset.check, true);
      const i = c.steps.findIndex((x) => x.id === ck.dataset.check);
      const nx = c.steps[i + 1];
      if (nx) { toast('잘했어요! 다음 단계로 넘어가요'); go(c.id, nx.id); }
      else { toast(stats(c).full ? '이 카드를 모두 마쳤어요 🎉' : '마지막 단계를 확인했어요'); go(c.id, 'end'); }
      return;
    }
    const un = e.target.closest('[data-undo]');
    if (un) { setDone(un.dataset.undo, false); card(view.dataset.card, un.dataset.undo); toast('확인을 취소했어요'); return; }
    const tab = e.target.closest('[data-tab]');
    if (tab) { ui.tab = tab.dataset.tab; store.set('cct-tab', ui.tab); renderGrid(); return; }
    const pq = e.target.closest('.pop [data-q]');
    if (pq) { const v = ui.q.toLowerCase() === pq.dataset.q.toLowerCase() ? '' : pq.dataset.q; ui.q = v; document.getElementById('q').value = v; renderGrid(); }
  });
  view.addEventListener('input', (e) => {
    const m = e.target.closest('[data-memo]');
    if (m) { memo[m.dataset.memo] = m.value; store.set('cct-memo', memo); }
  });
  document.addEventListener('keydown', (e) => {
    if (!view.dataset.card || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName)) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const c = CARDS.find((x) => x.id === view.dataset.card); if (!c) return;
    const pos = Number(view.dataset.pos) + (e.key === 'ArrowRight' ? 1 : -1);
    if (pos < -1 || pos > c.steps.length) return;
    go(c.id, pos < 0 ? 'intro' : pos >= c.steps.length ? 'end' : c.steps[pos].id);
  });

  route();
})();
