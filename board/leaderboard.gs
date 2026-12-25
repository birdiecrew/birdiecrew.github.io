/**
 * Cầu Khó Đỡ: the class leaderboard, one Google Apps Script. Setup steps are in board/README.md.
 * It keeps a made-up nickname, a random number for the phone and that phone's best score of the week. Nothing else.
 * The scores are kept in the script's own properties, so it needs no access to any file or to the account.
 */

/* the same two lists as assets/play-board.js; a test keeps them equal */
var FIRST = ['Vịt', 'Ngan', 'Gà', 'Cò', 'Mèo', 'Gấu', 'Cáo', 'Sóc', 'Ếch', 'Thỏ', 'Trâu', 'Cua', 'Khỉ', 'Heo', 'Sẻ', 'Cú'];
var LAST = ['Lém Lỉnh', 'Đập Cầu', 'Bỏ Nhỏ', 'Siêu Tốc', 'Mít Ướt', 'Lì Đòn', 'Ham Ăn', 'Ngủ Gật', 'Tạt Lưới', 'Thần Sầu', 'Nhảy Cao', 'Cứu Cầu'];
var TOP = 20, MAX_PLAYERS = 300, MAX_HITS = 500, KEEP_WEEKS = 4;

function doGet(e) {
  var p = (e && e.parameter) || {};
  return reply(board(readRows(), Number(p.week), String(p.id || '')));
}

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return reply({ ok: false, error: 'unreadable' }); }
  var now = new Date(), wrong = check(d, now);
  if (wrong) return reply({ ok: false, error: wrong });
  var lock = LockService.getScriptLock();           /* a whole class may finish at once */
  lock.waitLock(10000);
  try {
    if (!save(d, now)) return reply({ ok: false, error: 'full' });
    return reply(board(readRows(), d.week, d.id));
  } finally {
    lock.releaseLock();
  }
}

function reply(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* the game's week number: ISO weeks, Monday to Sunday, by the clock in Vietnam */
function weekOf(date) {
  var d = new Date(date.getTime() + 7 * 3600 * 1000);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7);
  var year = d.getUTCFullYear();
  return year * 100 + 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * 86400000));
}

/* the most a game with this many returns can score: every answer at once, with the streak never broken */
function maxScore(hits) {
  var s = 0;
  for (var i = 1; i <= hits; i++) s += 150 * Math.min(4, 1 + Math.floor((i - 1) / 3));
  return s;
}

function whole(n, from, to) { return typeof n === 'number' && Math.floor(n) === n && n >= from && n <= to; }

/* what is wrong with an entry, or '' if it can be saved. This stops mistakes and lazy cheating, not a determined cheat. */
function check(d, now) {
  if (!d || typeof d !== 'object') return 'unreadable';
  /* this week, or the one that ended within the last hour (a game started just before midnight) */
  if (d.week !== weekOf(now) && d.week !== weekOf(new Date(now.getTime() - 3600 * 1000))) return 'week';
  if (typeof d.id !== 'string' || !/^p[0-9a-f]{16}$/.test(d.id)) return 'id';
  var name = FIRST.some(function (a) { return LAST.some(function (b) { return d.name === a + ' ' + b; }); });
  if (!name) return 'name';
  if (!whole(d.hits, 0, MAX_HITS) || !whole(d.score, d.hits * 100, maxScore(d.hits))) return 'score';
  if (!whole(d.tries, 1, 9999)) return 'tries';
  return '';
}

/* one property for each phone in each week: "202652:p0123…" holds [name, score, hits, tries, when] */
function store() { return PropertiesService.getScriptProperties(); }

function readRows() {
  var all = store().getProperties();
  return Object.keys(all).filter(function (k) { return /^\d{6}:p/.test(k); }).map(function (k) {
    var v = JSON.parse(all[k]);
    return [Number(k.slice(0, 6)), k.slice(7), v[0], v[1], v[2], v[3], v[4]];
  });
}

/* keeps each phone's best of the week */
function save(d, now) {
  var key = d.week + ':' + d.id, old = store().getProperty(key);
  if (old) {
    var v = JSON.parse(old), better = d.score > v[1];
    store().setProperty(key, JSON.stringify([d.name, better ? d.score : v[1], better ? d.hits : v[2], d.tries, better ? now.getTime() : v[4]]));
    return true;
  }
  /* a new player this week: a good moment to drop the old weeks */
  var oldest = weekOf(new Date(now.getTime() - KEEP_WEEKS * 7 * 86400000)), players = 0;
  readRows().forEach(function (r) {
    if (r[0] === d.week) players++;
    else if (r[0] < oldest) store().deleteProperty(r[0] + ':' + r[1]);
  });
  if (players >= MAX_PLAYERS) return false;
  store().setProperty(key, JSON.stringify([d.name, d.score, d.hits, d.tries, now.getTime()]));
  return true;
}

/* the week's ranking; ids stay here, so nobody can write over another player's row */
function board(rows, week, id) {
  var list = rows.filter(function (r) { return Number(r[0]) === week; })
    .sort(function (a, b) { return Number(b[3]) - Number(a[3]) || new Date(a[6]) - new Date(b[6]); });
  var mine = null;
  list.forEach(function (r, i) { if (r[1] === id) mine = { rank: i + 1, name: String(r[2]), score: Number(r[3]), tries: Number(r[5]) }; });
  return { ok: true, week: week, total: list.length, me: mine,
    rows: list.slice(0, TOP).map(function (r) { return { name: String(r[2]), score: Number(r[3]), tries: Number(r[5]), me: r[1] === id }; }) };
}
