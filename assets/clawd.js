/* 마스코트 Clawd — Claude Code 시작 화면의 마스코트를 본떠 직접 그린 픽셀 그림(SVG + CSS 움직임).
   이 사이트는 Anthropic 과 관계없는 개인 제작 사이트입니다.
   포즈: idle(숨쉬기·눈 깜빡) · wave(손 흔들기) · happy(웃으며 폴짝) · work(노트북 타자) · think(갸웃 ?) · walk(걷기) · sleep(쿨쿨) · cheer(만세) */
(function () {
  'use strict';
  const C = '#D97757', D = '#1C1C1C';
  const r = (x, y, w, h, f, cls) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${cls ? ` class="${cls}"` : ''}/>`;

  function svg(pose) {
    const eyesOpen = `<g class="ce-open">${r(4, 3, 1, 2, D)}${r(11, 3, 1, 2, D)}</g>`;
    const eyesHappy = `<g class="ce-happy">${r(3, 4, 1, 1, D)}${r(4, 3, 1, 1, D)}${r(5, 4, 1, 1, D)}${r(10, 4, 1, 1, D)}${r(11, 3, 1, 1, D)}${r(12, 4, 1, 1, D)}${r(2.6, 5.2, 1.6, .8, '#F2A39A')}${r(11.8, 5.2, 1.6, .8, '#F2A39A')}</g>`;
    const eyesClosed = `<g class="ce-closed">${r(3, 4, 3, 1, D)}${r(10, 4, 3, 1, D)}</g>`;
    const laptop = pose === 'work' ? `<g class="c-laptop">${r(3.5, 6, 9, 3.2, '#3B3F45')}${r(4.2, 6.6, 7.6, 2.1, '#1E2A2A')}<g class="c-code">${r(4.7, 6.9, 3, .4, '#7FE0C8')}${r(4.7, 7.6, 5, .4, '#FFE45C')}${r(4.7, 8.3, 2.2, .4, '#F2A39A')}</g>${r(2, 9.2, 12, .9, '#2A2D31')}</g>` : '';
    const sparkle = (pose === 'happy' || pose === 'cheer') ? `<g class="c-spark">${r(-2, -1, 1, 1, '#FFE45C')}${r(17, 0, 1, 1, '#FFE45C')}${r(-1, 6, .8, .8, '#6FD3C9')}${r(16.5, 5.5, .8, .8, '#6FD3C9')}</g>` : '';
    return `<svg viewBox="-3 -3 22 15" aria-hidden="true" shape-rendering="crispEdges">
      ${sparkle}
      <g class="c-all"><g class="c-bob">
        <g class="c-legs">${r(3, 7, 1, 2, C, 'lg a')}${r(5, 7, 1, 2, C, 'lg b')}${r(10, 7, 1, 2, C, 'lg a')}${r(12, 7, 1, 2, C, 'lg b')}</g>
        <g class="c-arm l">${r(0, 3, 2, 2, C)}</g><g class="c-arm r">${r(14, 3, 2, 2, C)}</g>
        ${r(2, 1, 12, 6, C, 'c-body')}
        <g class="c-eyes">${eyesOpen}${eyesHappy}${eyesClosed}</g>
        ${laptop}
      </g></g></svg>`;
  }

  // 사용: CLAWD('work', { say: '열심히 일하는 중', size: 72, cls: 'right' })
  window.CLAWD = function (pose, o) {
    o = o || {};
    const say = o.say ? `<span class="c-say">${o.say}</span>` : '';
    const extra = pose === 'think' ? '<span class="c-mark">?</span>' : pose === 'sleep' ? '<span class="c-z">z<i>z</i><b>Z</b></span>' : '';
    return `<span class="clawd c-${pose}${o.cls ? ' ' + o.cls : ''}" style="--s:${o.size || 64}px" data-pose="${pose}" role="img" aria-label="마스코트 Clawd${o.say ? ': ' + String(o.say).replace(/<[^>]+>/g, '') : ''}" title="눌러 보세요!">${svg(pose)}${extra}${say}</span>`;
  };

  const CHEERS = ['좋아요! 한 칸씩 가 봐요', '잘하고 있어요 👍', '막히면 Claude 앱에 물어봐요!', '천천히 해도 괜찮아요', '오늘도 수업 준비 화이팅!', '한 단계 끝낼 때마다 체크!'];
  // 누르면 웃으며 폴짝 + 한마디
  document.addEventListener('click', (e) => {
    const el = e.target.closest('.clawd'); if (!el || el.classList.contains('c-jumping')) return;
    el.classList.add('c-jumping');
    let b = el.querySelector('.c-say');
    const old = b ? b.innerHTML : null;
    if (!b) { b = document.createElement('span'); b.className = 'c-say'; el.appendChild(b); }
    b.textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)];
    setTimeout(() => { el.classList.remove('c-jumping'); if (old === null) b.remove(); else b.innerHTML = old; }, 2200);
  });

  // 바닥글 위를 왔다 갔다 걷는 Clawd
  const tr = document.getElementById('c-track');
  if (tr && !window.__CCT_BLOCKED) tr.innerHTML = '<span class="c-walker">' + window.CLAWD('walk', { size: 56 }) + '</span>';

  // 단계를 끝내면 화면 구석에서 튀어나와 축하
  let popT;
  window.clawdPop = function (msg, pose) {
    let p = document.getElementById('clawd-pop');
    if (!p) { p = document.createElement('div'); p.id = 'clawd-pop'; p.setAttribute('aria-hidden', 'true'); document.body.appendChild(p); }
    p.innerHTML = window.CLAWD(pose || 'cheer', { say: msg, size: 116 });
    p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
    clearTimeout(popT); popT = setTimeout(() => p.classList.remove('on'), 2600);
  };
})();
