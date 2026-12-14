/* © 2026 연수중학교 교사 최경수. 무단 복제·배포·수정 금지.
   원본 주소가 아닌 곳(복사해 올린 사이트)이나 다른 사이트 안(iframe)에서 열리면 내용을 가리고 원본으로 안내합니다. */
(function () {
  var ORIGIN = 'https://cks817s-alt.github.io/claude-code-for-teachers/';
  var OK_HOSTS = ['cks817s-alt.github.io', 'localhost', '127.0.0.1'];
  var host = location.hostname, path = location.pathname;
  var copied = OK_HOSTS.indexOf(host) < 0 || (host === 'cks817s-alt.github.io' && path.indexOf('/claude-code-for-teachers') !== 0);
  var framed = false;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  if (!copied && !framed) return;
  window.__CCT_BLOCKED = true;
  var msg = copied
    ? '이 페이지는 <b>허락 없이 복사해 올린 사본</b>입니다.<br>원본 사이트에서 보아 주세요.'
    : '이 안내 사이트는 <b>다른 사이트 안에 넣어 쓸 수 없습니다.</b><br>원본 사이트를 새 창으로 열어 주세요.';
  function block() {
    document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#FBFBF8;font-family:Pretendard,\'Malgun Gothic\',sans-serif;color:#1C1C1C">'
      + '<div style="max-width:520px;border:2px solid #1C1C1C;border-radius:14px;box-shadow:5px 5px 0 #1C1C1C;background:#fff;padding:28px;text-align:center;line-height:1.8">'
      + '<p style="font-size:1.25rem;margin:0 0 .6rem">🔒 선생님을 위한 클로드 코드</p><p style="margin:0 0 1.2rem">' + msg + '</p>'
      + '<a href="' + ORIGIN + '" target="_top" rel="noopener" style="display:inline-block;padding:.6rem 1.2rem;border:2px solid #1C1C1C;border-radius:10px;background:#0A6E6A;color:#fff;font-weight:700;text-decoration:none">원본 사이트 열기 ↗</a>'
      + '<p style="margin:1.2rem 0 0;font-size:.9rem;color:#444">© 2026 연수중학교 교사 최경수 · 무단 복제·배포·수정 금지</p></div></div>';
  }
  if (document.body) block(); else document.addEventListener('DOMContentLoaded', block);
})();
