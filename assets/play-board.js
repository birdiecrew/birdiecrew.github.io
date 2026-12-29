/* The class leaderboard: the only part of the game that uses the network. It sends a nickname, a random number
   for this phone and the best score of the week, to the class's own Google script (board/leaderboard.gs). */
(function (root) {
  var B = {};
  /* the script's web address, ending in /exec (see board/README.md). Empty means no leaderboard is shown. */
  B.url = 'https://script.google.com/macros/s/AKfycbx_bDaVEGhVg329f0foK1HJYOON-_H_IbLFUxAawNqvu-ckrFNMgu-TyHzuBZWzFzo-/exec';

  /* the name offered to a player: one word from each list. They may type their own instead */
  B.FIRST = ['Vịt', 'Ngan', 'Gà', 'Cò', 'Mèo', 'Gấu', 'Cáo', 'Sóc', 'Ếch', 'Thỏ', 'Trâu', 'Cua', 'Khỉ', 'Heo', 'Sẻ', 'Cú'];
  B.LAST = ['Lém Lỉnh', 'Đập Cầu', 'Bỏ Nhỏ', 'Siêu Tốc', 'Mít Ướt', 'Lì Đòn', 'Ham Ăn', 'Ngủ Gật', 'Tạt Lưới', 'Thần Sầu', 'Nhảy Cao', 'Cứu Cầu'];
  B.nick = function (rnd) { return B.FIRST[Math.floor(rnd() * B.FIRST.length)] + ' ' + B.LAST[Math.floor(rnd() * B.LAST.length)]; };
  /* a typed name, as the script will take it: letters, numbers and single spaces, 20 at most; '' if too short */
  B.clean = function (text) {
    var t = String(text).normalize('NFC').replace(/[^\p{L}\p{N} ]/gu, '').replace(/ +/g, ' ').trim().slice(0, 20).trim();
    return t.length < 2 ? '' : t;
  };
  /* which phone is which, so two players with one nickname stay apart; it says nothing about the person */
  B.newId = function () {
    var bytes = new Uint8Array(8), c = root.crypto || (typeof require === 'function' && require('crypto').webcrypto);
    c.getRandomValues(bytes);
    return 'p' + Array.prototype.map.call(bytes, function (b) { return (b + 256).toString(16).slice(1); }).join('');
  };

  /* with an entry: save it, and get the week's board back. Without: only look. */
  B.call = function (week, id, entry, fetcher) {
    var go = fetcher || root.fetch, stop = root.AbortController ? new root.AbortController() : null;
    var timer = stop && setTimeout(function () { stop.abort(); }, 12000);
    var options = { credentials: 'omit' };                 /* no cookies: the player's own Google account stays out of it */
    if (stop) options.signal = stop.signal;
    if (entry) { options.method = 'POST'; options.body = JSON.stringify(entry); }
    var done = function () { if (timer) clearTimeout(timer); };
    return go(entry ? B.url : B.url + '?week=' + week + '&id=' + encodeURIComponent(id), options)
      .then(function (r) { return r.json(); })
      .then(function (d) { done(); if (!d || !d.ok || !Array.isArray(d.rows)) throw new Error((d && d.error) || 'bad reply'); return d; },
        function (e) { done(); throw e; });
  };

  root.PLAYBOARD = B;
  if (typeof module !== 'undefined') module.exports = B;
})(typeof window !== 'undefined' ? window : globalThis);
