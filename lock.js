// ================================================
// 不在ロック: オーナーが一定期間 事務所ツールを使っていないと、ページの中身を隠す
// 一斉停止: オーナーが事務所ツールで「全ツール停止」にしていると、ページの中身を隠す(オーナーは使える)
// 有料ロック: 事務所ツールで「有料」にしたツールは、有料プランでない人には有料の画面を出す
// 各ツールの <head> で <script src="lock.js"></script> と読み込む
// GASにつながらないときは普通に表示する(電波が悪くても現場で使えるように)
// ================================================
(function () {
  var GAS_URL = 'https://script.google.com/macros/s/AKfycbxKW8JNfxJs2HLOGGRZVWvSgUhsDG-oLFT0Bw0osTJy6wqtc4Ngtg9s_36py_Ae39_J/exec';

  // 「ロックされていない」と確認できた時刻を全ツール共通で覚えておく
  // 確認から少しの間は隠さずにすぐ表示して、確認は裏で続ける(ロックされていたらその時点でロック画面にする)
  var OK_KEY = 'officeLockOkAt';
  var OK_TTL = 30 * 60 * 1000;   // 30分
  var recentOk = false;
  try { recentOk = Date.now() - Number(localStorage.getItem(OK_KEY) || 0) < OK_TTL; } catch (e) { /* 使えなくてもOK */ }
  function rememberOk(ok) {
    try { if (ok) localStorage.setItem(OK_KEY, String(Date.now())); else localStorage.removeItem(OK_KEY); } catch (e) { /* 使えなくてもOK */ }
  }

  // 確認が終わるまでは中身を見せない(最近確認済みなら隠さない)
  var hide = document.createElement('style');
  hide.textContent = 'body{visibility:hidden}';
  if (!recentOk) document.head.appendChild(hide);
  function show() { if (hide.parentNode) hide.parentNode.removeChild(hide); }
  var timer = recentOk ? null : setTimeout(show, 5000);   // 返事が遅いときは先に表示する

  var BASE_CSS =
    '#lockScreen{color-scheme:light dark;position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;' +
    'padding:16px;background:#f5f6f8;color:#172033;font-family:-apple-system,"Hiragino Sans","Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif;text-align:center}' +
    '#lockScreen h1{font-size:22px;margin:0 0 12px}' +
    '#lockScreen p{font-size:16px;line-height:1.8;margin:0}' +
    '@media (prefers-color-scheme: dark){#lockScreen{background:#15171a;color:#e6e8eb}}';

  // 有料の画面(よくある有料プランの案内の形)
  var PAID_CSS =
    '#lockScreen .pw{width:100%;max-width:420px;background:#fff;border:1px solid #e3e7ef;border-radius:20px;padding:32px 24px 26px;box-shadow:0 18px 50px rgba(23,32,51,.12)}' +
    '#lockScreen .pw-icon{width:72px;height:72px;margin:0 auto 16px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:34px;' +
    'background:linear-gradient(135deg,#fbbf24,#f59e0b);box-shadow:0 8px 22px rgba(245,158,11,.35)}' +
    '#lockScreen .pw-badge{display:inline-block;font-size:16px;font-weight:800;letter-spacing:.08em;color:#b45309;background:#fef3c7;border-radius:999px;padding:4px 14px;margin-bottom:12px}' +
    '#lockScreen .pw ul{list-style:none;margin:20px 0;padding:16px;border-radius:14px;background:#f8fafc;text-align:left}' +
    '#lockScreen .pw li{font-size:16px;line-height:1.7;padding-left:28px;position:relative}' +
    '#lockScreen .pw li+li{margin-top:6px}' +
    '#lockScreen .pw li::before{content:"✓";position:absolute;left:4px;color:#16a34a;font-weight:900}' +
    '#lockScreen .pw a{display:block;margin-top:4px;padding:14px;border-radius:12px;font-size:16px;font-weight:800;text-decoration:none;color:#fff;background:linear-gradient(135deg,#f59e0b,#d97706)}' +
    '#lockScreen .pw small{display:block;margin-top:14px;font-size:16px;color:#667085;line-height:1.6}' +
    '@media (prefers-color-scheme: dark){#lockScreen .pw{background:#1e2126;border-color:#2e333b;box-shadow:none}' +
    '#lockScreen .pw-badge{color:#fcd34d;background:#3a2a0b}#lockScreen .pw ul{background:#15171a}#lockScreen .pw small{color:#a3a9b3}}';

  var SCREENS = {
    expired: {
      title: '利用できません',
      html: '<div><h1>現在このツールは利用できません</h1><p>管理者にお問い合わせください。</p></div>'
    },
    stopped: {
      title: '停止中',
      html: '<div><h1>⏸ 現在、全ツールを停止しています</h1><p>再開までお待ちください。</p></div>'
    },
    paid: {
      title: '有料プラン限定',
      html: '<div class="pw"><div class="pw-icon" aria-hidden="true">🔒</div>' +
        '<span class="pw-badge">PREMIUM</span>' +
        '<h1>このツールは有料プラン限定です</h1>' +
        '<p>このツールを使うには、有料プランへの登録が必要です。</p>' +
        '<ul><li>有料プラン限定のツールが使える</li><li>登録後すぐに使える</li></ul>' +
        '<a href="office.html">事務所ツールに戻る</a>' +
        '<small>有料プランのご利用は、管理者にお問い合わせください。</small></div>'
    }
  };

  function lock(kind) {
    var s = SCREENS[kind] || SCREENS.expired;
    function run() {
      document.title = s.title;
      document.body.innerHTML =
        '<style>' + BASE_CSS + (kind === 'paid' ? PAID_CSS : '') + '</style>' +
        '<div id="lockScreen">' + s.html + '</div>';
      show();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
  }

  // 事務所ツールでログインしている端末なら、誰が開いたかも数える(ログインしていなければ空)
  var token = '';
  try { token = localStorage.getItem('officeToken') || ''; } catch (e) { /* 使えなくてもOK */ }

  fetch(GAS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    // page: どのツールが開かれたか(利用回数の集計用。usage.html で見る)
    // path: 有料のツールかを、事務所ツールに登録したURLと照らし合わせる用
    body: JSON.stringify({ action: 'status', page: (location.pathname.split('/').pop() || 'index.html'), path: location.pathname, token: token }),
  })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      clearTimeout(timer);
      var res = (j.ok && j.result) || {};
      var kind = res.expired ? 'expired' : res.stopped ? 'stopped' : res.paidLock ? 'paid' : '';
      if (j.ok) rememberOk(!kind);
      if (kind) lock(kind);
      else show();
    })
    .catch(function () { clearTimeout(timer); show(); });
})();
