/* =====================================================================
   MÁY CHỦ ÔN TẬP – TRƯỜNG THCS VÀ THPT TÂN ĐỨC
   Dán TOÀN BỘ tệp này vào Google Trang tính > Tiện ích mở rộng > Apps Script.
   Bước 1: chọn hàm caiDat rồi bấm Chạy  -> xem "Nhật ký thực thi" để lấy mật khẩu quản trị.
   Bước 2: Triển khai > Tuỳ chọn triển khai mới > Ứng dụng web
           Thực thi dưới tên: Tôi     Người có quyền truy cập: Bất kỳ ai
   Quên mật khẩu quản trị: chạy hàm datLaiMatKhauQuanTri.
   ===================================================================== */
var ZW = '\u200b', CHUNK_LEN = 45000;

function caiDat() {
  var db = makeDb_(); Object.keys(Core.COLS).forEach(function (t) { var h = Core.COLS[t].map(function (c) { return c.k; }); db.sheet(t).getRange(1, 1, 1, h.length).setNumberFormat('@').setValues([h]).setFontWeight('bold').setBackground('#DCEBFF'); }); Core.BLOBS.forEach(function (t) { db.sheet(t); });
  folder_(); var a = Core.ensureAdmin(db, env_(), false);
  if (a) baoMatKhau_(a); else Logger.log('Đã cài đặt từ trước. Quên mật khẩu quản trị thì chạy hàm datLaiMatKhauQuanTri.');
}
function datLaiMatKhauQuanTri() { baoMatKhau_(Core.ensureAdmin(makeDb_(), env_(), true)); }
function baoMatKhau_(a) { Logger.log('TÀI KHOẢN QUẢN TRỊ  ->  Tên đăng nhập: ' + a.user + '   Mật khẩu tạm: ' + a.pass + '   (ứng dụng sẽ yêu cầu đổi khi đăng nhập lần đầu)'); }

function doGet() { return out_({ ok: true, data: 'Máy chủ ôn tập đang chạy.' }); }
function doPost(e) {
  var req; try { req = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'Yêu cầu không hợp lệ.', code: 'ERR' }); }
  if (!Core.WRITES[req.a]) return out_(Core.handle(makeDb_(), env_(), req));
  var lock = LockService.getScriptLock(); if (!lock.tryLock(25000)) return out_({ ok: false, err: 'Máy chủ đang bận, hãy thử lại sau ít giây.', code: 'BUSY' });
  try { var r = Core.handle(makeDb_(), env_(), req); SpreadsheetApp.flush(); return out_(r); } finally { lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function folder_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('FOLDER'); if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  var f = DriveApp.createFolder('Tệp ôn tập Tân Đức (không xoá)'); pr.setProperty('FOLDER', f.getId()); return f;
}
function env_() {
  return {
    now: function () { return Date.now(); }, uuid: function () { return Utilities.getUuid(); },
    secret: function () { var pr = PropertiesService.getScriptProperties(), s = pr.getProperty('SECRET'); if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('SECRET', s); } return s; },
    filePut: function (f, b64) { this._f = this._f || folder_(); return this._f.createFile(Utilities.newBlob(Utilities.base64Decode(b64), f.mime, f.id + '_' + f.name)).getId(); },
    fileGet: function (ref) { return Utilities.base64Encode(DriveApp.getFileById(ref).getBlob().getBytes()); },
    locked: function (fn) { var l = LockService.getScriptLock(); l.waitLock(25000); try { fn(); SpreadsheetApp.flush(); } finally { l.releaseLock(); } }
  };
}
function enc_(v, t) { if (v == null) v = ''; else if (t === 'j') v = JSON.stringify(v); else if (t === 'b') v = v ? '1' : ''; else v = String(v); return /^[=+\-@'\u200b]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? ZW + v : v; }
function dec_(v, t) { v = String(v); if (v.charAt(0) === ZW) v = v.slice(1); if (t === 'n') return Number(v) || 0; if (t === 'b') return v === '1'; if (t === 'j') { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } } return v; }
function makeDb_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), cache = {}, sheets = {};
  var db = {
    sheet: function (t) {
      if (sheets[t]) return sheets[t]; var sh = ss.getSheetByName(t);
      if (!sh) { sh = ss.insertSheet(t); var head = Core.COLS[t] ? Core.COLS[t].map(function (c) { return c.k; }) : ['id', 'dữ liệu (không sửa)']; sh.getRange(1, 1, sh.getMaxRows(), head.length).setNumberFormat('@'); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#DCEBFF'); sh.setFrozenRows(1); }
      return sheets[t] = sh;
    },
    all: function (t) {
      if (cache[t]) return cache[t]; var sh = db.sheet(t), n = sh.getLastRow() - 1, cols = Core.COLS[t]; if (n < 1) return cache[t] = [];
      return cache[t] = sh.getRange(2, 1, n, cols.length).getValues().map(function (r, i) { var o = { _r: i + 2 }; cols.forEach(function (c, j) { o[c.k] = dec_(r[j], c.t); }); return o; }).filter(function (o) { return o[cols[0].k] !== ''; });
    },
    row: function (t, o) { return Core.COLS[t].map(function (c) { return enc_(o[c.k], c.t); }); },
    insert: function (t, o) { db.insertMany(t, [o]); },
    insertMany: function (t, list) { if (!list.length) return; var a = cache[t], sh = db.sheet(t), r = sh.getLastRow() + 1; /* chỉ ghi thêm, không đọc lại cả trang */ write_(sh, r, list.map(function (o) { return db.row(t, o); })); list.forEach(function (o, i) { o._r = r + i; if (a) a.push(o); }); },
    update: function (t, o) { write_(db.sheet(t), o._r, [db.row(t, o)]); },
    removeMany: function (t, list) { var sh = db.sheet(t); list.map(function (o) { return o._r; }).sort(function (a, b) { return b - a; }).forEach(function (r) { del_(sh, r); }); delete cache[t]; },
    findRow: function (t, id) { var sh = db.sheet(t), n = sh.getLastRow() - 1; if (n < 1) return 0; var v = sh.getRange(2, 1, n, 1).getValues(); for (var i = 0; i < n; i++) if (String(v[i][0]) === id) return i + 2; return 0; },
    blobGet: function (t, id) { var r = db.findRow(t, id); if (!r) return null; var sh = db.sheet(t), s = sh.getRange(r, 2, 1, Math.max(1, sh.getLastColumn() - 1)).getValues()[0].map(function (v) { v = String(v); return v.charAt(0) === ZW ? v.slice(1) : v; }).join(''); try { return JSON.parse(s); } catch (e) { return null; } },
    blobSet: function (t, id, o) {
      var s = JSON.stringify(o), row = [id], i; for (i = 0; i < s.length; i += CHUNK_LEN) row.push(ZW + s.substr(i, CHUNK_LEN));
      var sh = db.sheet(t), r = db.findRow(t, id), n = Math.max(row.length, sh.getLastColumn()); while (row.length < n) row.push(''); if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns()); write_(sh, r || sh.getLastRow() + 1, [row]);
    },
    blobDel: function (t, id) { var r = db.findRow(t, id); if (r) del_(db.sheet(t), r); }
  };
  return db;
}
function write_(sh, r, rows) { var need = r + rows.length - 1 - sh.getMaxRows(); if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 50); sh.getRange(r, 1, rows.length, rows[0].length).setNumberFormat('@').setValues(rows); }
function del_(sh, r) { if (sh.getMaxRows() <= 2) sh.insertRowsAfter(sh.getMaxRows(), 1); sh.deleteRow(r); }

/* LÕI XỬ LÝ DÙNG CHUNG: chạy trong Google Apps Script (máy chủ thật) và trong trình duyệt (chế độ dùng thử). */
var Core = (function () {
  'use strict';
  // ---------- Cấu trúc bảng: s=chữ, n=số, b=đúng/sai, j=JSON ----------
  var SCHEMA = {
    NguoiDung: 'id:s user:s name:s role:s lop:s mon:s lopDay:s locked:b mustChange:b created:s lastLogin:s xp:n xpWeek:n weekKey:s streak:n streakDay:s fail:n failAt:n ver:n salt:s hash:s',
    DeCuong: 'id:s title:s mon:s khoi:s lops:s ownerId:s ownerName:s status:s due:s practice:b showAns:s maxTry:n nObj:n nEssay:n hasDoc:b desc:s created:s updated:s khoaId:s minutes:n',
    KhoaHoc: 'id:s name:s mon:s khoi:s desc:s gvIds:s lops:s hsIds:s offIds:s status:s created:s',
    TienDo: 'id:s setId:s userId:s views:n firstAt:s lastAt:s readSec:n readPct:n nodes:j dueX:s extra:n stop:b note:s noteAt:s',
    BaiLam: 'id:s setId:s setTitle:s mon:s userId:s name:s lop:s tryNo:n status:s startAt:s submitAt:s late:b sec:n nOk:n nAuto:n ptAuto:n maxAuto:n ptEssay:n maxEssay:n score:s comment:s grader:s gradedAt:s seen:b',
    Tep: 'id:s ownerId:s kind:s ref:s name:s mime:s size:n created:s',
    NhatKy: 'time:s userId:s name:s role:s lop:s event:s dev:s',
    CauHinh: 'key:s value:j'
  };
  var BLOBS = ['NoiDung', 'BaiLamChiTiet', 'HocTap'];
  var COLS = {};
  Object.keys(SCHEMA).forEach(function (t) {
    COLS[t] = SCHEMA[t].split(' ').map(function (x) { var p = x.split(':'); return { k: p[0], t: p[1] }; });
  });
  var DEFAULT_CFG = {
    school: 'Trường THCS và THPT Tân Đức', year: '2026–2027', classes: [],
    subjects: ['Toán', 'Ngữ văn', 'Tiếng Anh', 'Khoa học tự nhiên', 'Vật lí', 'Hoá học', 'Sinh học', 'Lịch sử và Địa lí', 'Lịch sử', 'Địa lí', 'Giáo dục công dân', 'Giáo dục KT và PL', 'Tin học', 'Công nghệ', 'Giáo dục AI', 'GDQP và AN', 'Âm nhạc', 'Mĩ thuật'],
    rank: true
  };
  function E(msg, code) { var e = new Error(msg); e.code = code || 'ERR'; e.user = true; return e; }

  // ---------- SHA-256 ----------
  var K = (function () { var r = [], n = 2, i; function f(x) { return ((x - Math.floor(x)) * 4294967296) | 0; }
    while (r.length < 64) { for (i = 2; i * i <= n; i++) if (n % i === 0) break; if (i * i > n) r.push(f(Math.pow(n, 1 / 3))); n++; } return r; })();
  function sha256(str) {
    var s = unescape(encodeURIComponent(str)), l = s.length, w = [], i, j, H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var N = ((l + 8) >> 6) + 1, M = []; for (i = 0; i < N * 16; i++) M[i] = 0;
    for (i = 0; i < l; i++) M[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    M[l >> 2] |= 0x80 << (24 - (l % 4) * 8); M[N * 16 - 1] = l * 8;
    function R(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (i = 0; i < M.length; i += 16) {
      var a = H.slice();
      for (j = 0; j < 64; j++) {
        if (j < 16) w[j] = M[i + j]; else { var x = w[j - 15], y = w[j - 2]; w[j] = (w[j - 16] + (R(x, 7) ^ R(x, 18) ^ (x >>> 3)) + w[j - 7] + (R(y, 17) ^ R(y, 19) ^ (y >>> 10))) | 0; }
        var t1 = (a[7] + (R(a[4], 6) ^ R(a[4], 11) ^ R(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[j] + w[j]) | 0;
        var t2 = ((R(a[0], 2) ^ R(a[0], 13) ^ R(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (j = 0; j < 8; j++) H[j] = (H[j] + a[j]) | 0;
    }
    return H.map(function (v) { return ('00000000' + (v >>> 0).toString(16)).slice(-8); }).join('');
  }
  function hashPw(pw, salt) { var h = salt + '|' + pw; for (var i = 0; i < 600; i++) h = sha256(salt + h); return h; }
  function sign(c, msg) { var s = c.env.secret(); return sha256(s + sha256(s + '|' + msg)).slice(0, 40); }

  // ---------- Tiện ích ----------
  function iso(ms) { return new Date(ms).toISOString(); }
  function dayKey(ms) { return new Date(ms + 7 * 3600e3).toISOString().slice(0, 10); }
  function weekKey(ms) { var d = new Date(ms + 7 * 3600e3), w = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - w * 864e5).toISOString().slice(0, 10); }
  function csv(s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function str(v, n) { return String(v == null ? '' : v).trim().slice(0, n || 200); }
  function normLop(s) { return String(s || '').replace(/^\s*lớp\s*/i, '').replace(/\s+/g, '').toUpperCase().slice(0, 12); }
  function khoiOf(lop) { var m = /^\d+/.exec(lop); return m ? m[0] : ''; }
  function noAccent(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'); }
  function r2(x) { return Math.round((x + 1e-9) * 100) / 100; }
  function find(a, f) { for (var i = 0; i < a.length; i++) if (f(a[i])) return a[i]; return null; }
  function byId(c, t, id) { return find(c.db.all(t), function (x) { return x.id === id; }); }
  function cfg(c) { var o = JSON.parse(JSON.stringify(DEFAULT_CFG)); c.db.all('CauHinh').forEach(function (r) { o[r.key] = r.value; }); return o; }
  function setCfg(c, k, v) { var r = find(c.db.all('CauHinh'), function (x) { return x.key === k; }); if (r) { r.value = v; c.db.update('CauHinh', r); } else c.db.insert('CauHinh', { key: k, value: v }); }
  function isStaff(u) { return u.role === 'gv' || u.role === 'qt'; }
  function log(c, u, ev, dev) { c.db.insert('NhatKy', { time: iso(c.now), userId: u.id, name: u.name, role: u.role, lop: u.lop, event: ev, dev: str(dev, 60) }); }
  function pubUser(u) { return { id: u.id, user: u.user, name: u.name, role: u.role, lop: u.lop, mon: csv(u.mon), lopDay: csv(u.lopDay), locked: !!u.locked, mustChange: !!u.mustChange, lastLogin: u.lastLogin, xp: u.xp || 0, streak: u.streak || 0, streakDay: u.streakDay, created: u.created }; }
  function pin(c) { var h = sha256(c.env.uuid() + c.env.uuid()); return String(100000 + parseInt(h.slice(0, 10), 16) % 900000); }

  // ---------- Câu hỏi: chấm điểm ----------
  var TYPES = { mcq: 1, multi: 1, tf: 1, short: 1, match: 1, order: 1, essay: 1 };
  function normAns(s) { return String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[\u200b\u00a0]/g, ' ').replace(/−/g, '-').replace(/\s+/g, ' ').trim().replace(/[.;,!?]+$/, '').trim(); }
  function numOf(s) { s = s.replace(/\s/g, ''); if (/^-?\d+([.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.')); var m = /^(-?\d+)\/(\d+)$/.exec(s); return m && +m[2] ? m[1] / m[2] : null; }
  function sameShort(a, b) { a = normAns(a); b = normAns(b); if (!a) return false; if (a === b) return true; var x = numOf(a), y = numOf(b); return x !== null && y !== null && Math.abs(x - y) < 1e-9; }
  function hasKey(q) {
    if (q.type === 'essay') return true;
    if (q.type === 'mcq') return typeof q.key === 'number' && q.key >= 0 && q.key < (q.opts || []).length;
    if (q.type === 'multi') return (q.key || []).length > 0;
    if (q.type === 'tf') return (q.key || []).length === (q.opts || []).length && q.key.every(function (k) { return k === true || k === false; });
    if (q.type === 'short') return !!normAns(q.key);
    if (q.type === 'match') return (q.pairs || []).length > 1;
    return (q.items || []).length > 1;
  }
  // Trả về tỉ lệ 0..1
  function gradeQ(q, a) {
    if (a == null) return 0;
    var n, ok;
    if (q.type === 'mcq') return a === q.key ? 1 : 0;
    if (q.type === 'multi') { a = Array.isArray(a) ? a.slice().sort() : []; return a.join() === (q.key || []).slice().sort().join() && a.length ? 1 : 0; }
    if (q.type === 'tf') { if (!Array.isArray(a)) return 0; n = q.key.length; ok = q.key.filter(function (k, i) { return a[i] === k; }).length; return n === 4 ? [0, 0.1, 0.25, 0.5, 1][ok] : (n ? ok / n : 0); }
    if (q.type === 'short') return String(q.key).split('|').some(function (k) { return sameShort(a, k); }) ? 1 : 0;
    if (q.type === 'match') { if (!Array.isArray(a)) return 0; n = q.pairs.length; ok = q.pairs.filter(function (p, i) { return a[i] === p[1]; }).length; return ok / n; }
    if (q.type === 'order') return Array.isArray(a) && a.length === q.items.length && q.items.every(function (x, i) { return a[i] === x; }) ? 1 : 0;
    return 0;
  }
  function shuffled(arr, seed) {
    var a = arr.slice(), h = parseInt(sha256(seed).slice(0, 8), 16);
    for (var i = a.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) & 0x7fffffff; var j = (h >> 8) % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
    if (a.length > 1 && a.join('\u0001') === arr.join('\u0001')) a.push(a.shift());
    return a;
  }
  // Bản câu hỏi KHÔNG có đáp án
  function pub(q, seed) {
    var o = { id: q.id, type: q.type, q: q.q, pts: q.pts }; if (q.ctx) o.ctx = q.ctx;
    if (q.opts) o.opts = q.opts;
    if (q.type === 'match') { o.left = q.pairs.map(function (p) { return p[0]; }); o.right = shuffled(q.pairs.map(function (p) { return p[1]; }), seed + q.id); }
    if (q.type === 'order') o.items = shuffled(q.items, seed + q.id);
    return o;
  }
  function cleanQ(q, i, seen) {
    var o = { id: str(q.id, 12) || 'q' + (i + 1), type: TYPES[q.type] ? q.type : 'essay', q: str(q.q, 12000), pts: Math.min(20, Math.max(0, Number(q.pts) || 0)) };
    while (seen[o.id]) o.id = o.id.slice(0, 8) + 'x' + i; seen[o.id] = 1;
    if (!o.pts) o.pts = { mcq: 0.25, multi: 0.5, tf: 1, short: 0.5, match: 1, order: 0.5, essay: 1 }[o.type];
    if (q.ctx) o.ctx = str(q.ctx, 15000); if (q.ex) o.ex = str(q.ex, 12000);
    function list(a) { return (a || []).slice(0, 12).map(function (x) { return str(x, 3000); }); }
    if (o.type === 'mcq' || o.type === 'multi' || o.type === 'tf') o.opts = list(q.opts);
    if (o.type === 'mcq') o.key = typeof q.key === 'number' ? q.key : -1;
    if (o.type === 'multi') o.key = (Array.isArray(q.key) ? q.key : []).map(Number).filter(function (k) { return k >= 0 && k < o.opts.length; }).sort();
    if (o.type === 'tf') o.key = o.opts.map(function (_, k) { var v = (q.key || [])[k]; return v === true ? true : v === false ? false : null; });
    if (o.type === 'short') o.key = str(q.key, 500);
    if (o.type === 'match') o.pairs = (q.pairs || []).slice(0, 12).map(function (p) { return [str(p[0], 500), str(p[1], 500)]; });
    if (o.type === 'order') o.items = list(q.items);
    return o;
  }
  var CHUNK = 8;
  function nNodes(s) { return s.practice ? Math.ceil((s.nObj || 0) / CHUNK) : 0; }

  // ---------- Quyền ----------
  function khoa(c, id) { if (!id) return null; if (!c._k) { c._k = {}; c.db.all('KhoaHoc').forEach(function (k) { c._k[k.id] = k; }); } return c._k[id] || null; }
  function isMember(k, u) { return u.role === 'hs' && (csv(k.hsIds).indexOf(u.id) >= 0 || csv(k.lops).indexOf(u.lop) >= 0 && csv(k.offIds).indexOf(u.id) < 0); }
  function teaches(u, k) { return csv(k.gvIds).indexOf(u.id) >= 0; }
  function members(c, k) { var h = {}, l = {}, x = {}; csv(k.hsIds).forEach(function (i) { h[i] = 1; }); csv(k.lops).forEach(function (i) { l[i] = 1; }); csv(k.offIds).forEach(function (i) { x[i] = 1; }); return c.db.all('NguoiDung').filter(function (u) { return u.role === 'hs' && (h[u.id] || l[u.lop] && !x[u.id]); }); }
  function setStudents(c, s) { var k = khoa(c, s.khoaId); return k ? members(c, k) : students(c, csv(s.lops)); }
  function setVisible(c, u, s) { if (u.role !== 'hs') return true; if (s.status === 'nhap') return false; var k = khoa(c, s.khoaId); return k ? isMember(k, u) : csv(s.lops).indexOf(u.lop) >= 0; }
  function setStatusOf(c, s) { var k = khoa(c, s.khoaId); return k && k.status === 'dong' && s.status === 'mo' ? 'dong' : s.status; }
  // Đề cương trong khoá học do giáo viên phụ trách khoá quản lý; ngoài khoá thì do người tạo quản lý.
  function canSet(c, s) { if (c.u.role === 'qt') return true; var k = khoa(c, s.khoaId); return k ? teaches(c.u, k) : s.ownerId === c.u.id; }
  function needSet(c, id) { var s = byId(c, 'DeCuong', id); if (!s) throw E('Không tìm thấy đề cương. Có thể giáo viên đã xoá.', 'NOSET'); return s; }
  function mySet(c, id) { var s = needSet(c, id); if (!canSet(c, s)) throw E('Bạn không phụ trách đề cương này.', 'DENY'); return s; }
  function canClass(u, lop) { return u.role === 'qt' || csv(u.lopDay).indexOf(lop) >= 0; }
  function canStu(c, x) { return canClass(c.u, x.lop) || c.db.all('KhoaHoc').some(function (k) { return teaches(c.u, k) && isMember(k, x); }); }
  function needKhoa(c, id) { var k = khoa(c, id); if (!k) throw E('Không tìm thấy khoá học.'); if (c.u.role !== 'qt' && !teaches(c.u, k)) throw E('Bạn không phụ trách khoá học này.', 'DENY'); return k; }
  function xpTo(u, n, now) {
    var d = dayKey(now), w = weekKey(now);
    if (u.weekKey !== w) { u.weekKey = w; u.xpWeek = 0; }
    u.xp = (u.xp || 0) + n; u.xpWeek = (u.xpWeek || 0) + n;
    if (u.streakDay !== d) { u.streak = u.streakDay === dayKey(now - 864e5) ? (u.streak || 0) + 1 : 1; u.streakDay = d; }
  }

  // ===== SỔ HỌC TẬP: mọi quy tắc XP, nhiệm vụ, huy hiệu, thống kê nằm ở đây. Máy chủ và ứng dụng dùng chung. =====
  var XP = { doc: 5, lesson: 10, perfect: 5, again: 3, better: 5, submit: 20, perQ: 1, maxQuick: 15, fix: 2, maxFix: 20, day: 10, week: 30 };
  function xpRule(k, i) {
    if (k === 'doc') return XP.doc; if (k === 'submit') return XP.submit;
    if (k === 'lesson') return i.old == null ? XP.lesson + (i.pct === 100 ? XP.perfect : 0) : XP.again + (i.pct - i.old >= 20 ? XP.better : 0);
    return Math.min(XP.maxQuick, (i.ok || 0) * XP.perQ);
  }
  function level(xp) { var l = 1; while (50 * l * (l + 1) <= xp) l++; var a = 50 * l * (l - 1), b = 50 * l * (l + 1); return { n: l, from: a, to: b, pct: Math.round((xp - a) / (b - a) * 100) }; }
  function newHt() { return { d: {}, sub: {}, top: {}, w: {}, mk: {}, c: { q: 0, ok: 0, fix: 0, sec: 0, les: 0, impr: 0, done: 0, sub: 0 }, best: 0, e: [], wk: { k: '', q: 0, d: 0, ms: [] } }; }
  function fullHt(h) { var n = newHt(), k; h = h || {}; for (k in n) if (h[k] == null) h[k] = n[k]; for (k in n.c) if (h.c[k] == null) h.c[k] = 0; return h; }
  function wrongOpen(h) { return Object.keys(h.w).filter(function (k) { return !h.w[k].f; }); }
  function dayOf(h, now) { return h.d[dayKey(now)] || { q: 0, ok: 0, sec: 0, xp: 0, fix: 0, les: 0, ms: [] }; }
  function missions(h, now) {
    var d = dayOf(h, now), w = h.wk.k === weekKey(now) ? h.wk : { q: 0, d: 0, ms: [] }, hasW = wrongOpen(h).length > 0 || d.fix > 0;
    return { day: [{ id: 'q10', t: 'Làm 10 câu hỏi', v: d.q, m: 10 }, { id: 'm15', t: 'Học 15 phút', v: Math.floor(d.sec / 60), m: 15 }, hasW ? { id: 'fix', t: 'Khắc phục 3 câu từng làm sai', v: d.fix, m: 3 } : { id: 'les', t: 'Hoàn thành 1 chặng luyện tập', v: d.les, m: 1 }].map(function (x) { x.xp = XP.day; x.done = d.ms.indexOf(x.id) >= 0 || x.v >= x.m; return x; }),
      week: [{ id: 'd5', t: 'Học 5 ngày trong tuần', v: w.d, m: 5 }, { id: 'q60', t: 'Làm 60 câu hỏi trong tuần', v: w.q, m: 60 }].map(function (x) { x.xp = XP.week; x.done = w.ms.indexOf(x.id) >= 0 || x.v >= x.m; return x; }) };
  }
  function badges(h) {
    var c = h.c; return [['b1', 'Bắt đầu hành trình', 'Hoàn thành hoạt động học đầu tiên', c.q || c.sec ? 1 : 0, 1], ['s3', 'Khởi động', 'Học 3 ngày liên tiếp', h.best, 3], ['s7', 'Chăm chỉ mỗi ngày', 'Học 7 ngày liên tiếp', h.best, 7], ['s30', 'Bền bỉ', 'Học 30 ngày liên tiếp', h.best, 30], ['f10', 'Khắc phục lỗi sai', 'Làm đúng lại 10 câu từng sai', c.fix, 10], ['t3', 'Chinh phục chủ đề', 'Luyện xong mọi chặng của 3 chủ đề', c.done, 3], ['i3', 'Tiến bộ vượt bậc', '3 lần luyện lại tốt hơn từ 20% trở lên', c.impr, 3], ['q100', 'Trăm câu', 'Trả lời 100 câu hỏi', c.q, 100], ['q500', 'Kho kiến thức', 'Trả lời 500 câu hỏi', c.q, 500]].map(function (b) { return { id: b[0], t: b[1], d: b[2], v: Math.min(b[3], b[4]), m: b[4], have: b[3] >= b[4] }; });
  }
  /* ev: { eid, k: doc|lesson|quick|wrong|mock|submit|time, sec, xp, items: [[mã đề cương, mã câu, đúng?, tên khoá, được đưa vào câu sai?]], impr, done } */
  function learn(h, u, ev, now) {
    if (ev.eid) { if (h.e.indexOf(ev.eid) >= 0) return { xp: 0, ms: [], bd: [], dup: true }; h.e.push(ev.eid); h.e = h.e.slice(-60); }
    var had = badges(h).filter(function (b) { return b.have; }).map(function (b) { return b.id; }), k = dayKey(now), fresh = !h.d[k], d = h.d[k] = dayOf(h, now), wk = weekKey(now), xp = ev.xp || 0, fx = 0, sec = Math.max(0, Math.min(3600, Math.round(+ev.sec || 0))), t = iso(now);
    if (h.wk.k !== wk) h.wk = { k: wk, q: 0, d: 0, ms: [] }; if (ev.k !== 'time' || fresh) { if (!d.on && ev.k !== 'time') { d.on = 1; h.wk.d++; } }
    d.sec += sec; h.c.sec += sec;
    (ev.items || []).forEach(function (x) {
      var ok = x[2] ? 1 : 0, key = x[0] + '|' + x[1], a = h.sub[x[3]] = h.sub[x[3]] || { n: 0, ok: 0 }, b = h.top[x[0]] = h.top[x[0]] || { n: 0, ok: 0 }, w = h.w[key];
      d.q++; d.ok += ok; h.wk.q++; h.c.q++; h.c.ok += ok; a.n++; a.ok += ok; b.n++; b.ok += ok;
      if (!x[4]) return; if (!ok) { h.w[key] = { n: (w ? w.n : 0) + 1, t: t }; } else if (w && !w.f) { w.f = t; d.fix++; h.c.fix++; fx++; }
    });
    if (fx) xp += Math.min(XP.maxFix, fx * XP.fix); if (ev.k === 'lesson') { d.les++; h.c.les++; } if (ev.k === 'submit') h.c.sub++; if (ev.impr) h.c.impr++; if (ev.done) h.c.done++;
    var ms = [], M = missions(h, now); M.day.forEach(function (m) { if (m.v >= m.m && d.ms.indexOf(m.id) < 0) { d.ms.push(m.id); ms.push(m); xp += m.xp; } }); M.week.forEach(function (m) { if (m.v >= m.m && h.wk.ms.indexOf(m.id) < 0) { h.wk.ms.push(m.id); ms.push(m); xp += m.xp; } });
    d.xp += xp; if (xp || ev.k !== 'time') xpTo(u, xp, now); h.best = Math.max(h.best, u.streak || 0);
    // giữ sổ gọn
    var ds = Object.keys(h.d).sort(); while (ds.length > 120) delete h.d[ds.shift()];
    var ws = Object.keys(h.w); if (ws.length > 500) ws.sort(function (a, b) { return (h.w[a].f ? 0 : 1) - (h.w[b].f ? 0 : 1) || (h.w[a].t < h.w[b].t ? -1 : 1); }).slice(0, ws.length - 500).forEach(function (x) { delete h.w[x]; });
    return { xp: xp, ms: ms, bd: badges(h).filter(function (b) { return b.have && had.indexOf(b.id) < 0; }) };
  }
  function doLearn(c, ev) { var h = fullHt(c.db.blobGet('HocTap', c.u.id)), r = learn(h, c.u, ev, c.now); c.u.lastLogin = iso(c.now); c.db.update('NguoiDung', c.u); c.db.blobSet('HocTap', c.u.id, h); r.user = pubUser(c.u); return r; }
  function label(c, s) { var k = khoa(c, s.khoaId); return k ? k.name : s.mon; }
  function evItems(c, list) {
    var ok = {}; return (Array.isArray(list) ? list : []).slice(0, 120).map(function (x) { var id = str(x[0], 20), s = ok[id]; if (s === undefined) { s = byId(c, 'DeCuong', id); s = ok[id] = s && s.practice && setVisible(c, c.u, s) ? { l: label(c, s) } : null; } return s ? [id, str(x[1], 20), !!x[2], s.l, true] : null; }).filter(Boolean);
  }
  function prog(c, setId, u) { u.lastLogin = iso(c.now); c.db.update('NguoiDung', u); return progRow(c, setId, u); }
  function progOf(c, setId, uid) { return byId(c, 'TienDo', setId + '_' + uid); }
  function dueOf(s, g) { return g && g.dueX || s.due; }
  function active(p) { return p.views > 0 || Object.keys(p.nodes || {}).length > 0; }
  function progRow(c, setId, u) {
    var id = setId + '_' + u.id, p = byId(c, 'TienDo', id);
    if (!p) { p = { id: id, setId: setId, userId: u.id, views: 0, firstAt: iso(c.now), lastAt: iso(c.now), readSec: 0, readPct: 0, nodes: {}, dueX: '', extra: 0, stop: false, note: '', noteAt: '' }; c.db.insert('TienDo', p); }
    if (!p.nodes) p.nodes = {};
    return p;
  }
  function content(c, id) { return c.db.blobGet('NoiDung', id) || { doc: { text: '', files: [] }, qs: [] }; }
  function canSeeAns(c, s, a) { if (s.practice) return true; if (!a || a.status === 'lam') return false; if (s.showAns === 'nop') return true; return (function (d) { return s.showAns === 'han' && !!d && c.now > Date.parse(d); })(dueOf(s, progOf(c, s.id, a.userId))); }
  function attPub(a) { var o = {}; COLS.BaiLam.forEach(function (k) { o[k.k] = a[k.k]; }); return o; }
  function setPub(c, s) { var o = {}, k = khoa(c, s.khoaId); COLS.DeCuong.forEach(function (k) { o[k.k] = s[k.k]; }); o.lops = csv(s.lops); o.nNodes = nNodes(s); o.khoaId = k ? k.id : ''; o.khoaName = k ? k.name : ''; if (k) o.lops = csv(k.lops); return o; }
  function rescore(a) { var m = (a.maxAuto || 0) + (a.maxEssay || 0); a.score = m ? String(r2(((a.ptAuto || 0) + (a.ptEssay || 0)) / m * 10)) : ''; }
  function autoGrade(a, qs, ans) {
    a.nOk = 0; a.nAuto = 0; a.ptAuto = 0; a.maxAuto = 0; a.maxEssay = 0;
    qs.forEach(function (q) { if (q.type === 'essay') { a.maxEssay += q.pts; return; } if (!hasKey(q)) return; var r = gradeQ(q, ans[q.id]); a.nAuto++; if (r === 1) a.nOk++; a.ptAuto += r * q.pts; a.maxAuto += q.pts; });
    a.ptAuto = r2(a.ptAuto); a.maxAuto = r2(a.maxAuto); a.maxEssay = r2(a.maxEssay);
  }
  function essayGrade(a, qs, marks) { var full = true, sum = 0; qs.forEach(function (q) { if (q.type !== 'essay') return; var m = marks[q.id]; if (!m || m.p == null) full = false; else sum += Math.min(m.p, q.pts); }); a.ptEssay = r2(sum); return full; }

  // ---------- Các chức năng ----------
  var A = {}, W = {}, R = {};
  function def(name, roles, write, fn) { A[name] = fn; R[name] = roles; if (write) W[name] = 1; }

  def('login', '*', 1, function (c, p) {
    var name = str(p.user, 60).toLowerCase(), u = find(c.db.all('NguoiDung'), function (x) { return x.user === name; });
    if (!u) throw E('Sai tên đăng nhập hoặc mật khẩu.', 'LOGIN');
    if (u.fail >= 8 && c.now - u.failAt < 6e5) throw E('Nhập sai quá nhiều lần. Hãy thử lại sau 10 phút hoặc nhờ thầy cô cấp lại mật khẩu.', 'LOGIN');
    if (hashPw(String(p.pass || ''), u.salt) !== u.hash) { u.fail = (c.now - u.failAt > 6e5 ? 0 : u.fail || 0) + 1; u.failAt = c.now; c.db.update('NguoiDung', u); throw E('Sai tên đăng nhập hoặc mật khẩu.', 'LOGIN'); }
    if (u.locked) throw E('Tài khoản đang bị khoá. Hãy liên hệ thầy cô.', 'LOGIN');
    u.fail = 0; u.lastLogin = iso(c.now); c.db.update('NguoiDung', u); log(c, u, 'Đăng nhập', p.dev);
    var body = u.id + '.' + (c.now + 90 * 864e5) + '.' + (u.ver || 0);
    return { token: body + '.' + sign(c, body), user: pubUser(u), cfg: cfg(c) };
  });
  def('me', '*u', 0, function (c) { return { user: pubUser(c.u), cfg: cfg(c) }; });
  def('changePass', '*u', 1, function (c, p) {
    var u = c.u, np = String(p.pass || '');
    if (hashPw(String(p.old || ''), u.salt) !== u.hash) throw E('Mật khẩu hiện tại chưa đúng.');
    if (np.length < 6) throw E('Mật khẩu mới cần ít nhất 6 ký tự.');
    if (np === String(p.old)) throw E('Mật khẩu mới phải khác mật khẩu cũ.');
    u.salt = c.env.uuid(); u.hash = hashPw(np, u.salt); u.mustChange = false; u.ver = (u.ver || 0) + 1; c.db.update('NguoiDung', u);
    var body = u.id + '.' + (c.now + 90 * 864e5) + '.' + u.ver; return { token: body + '.' + sign(c, body), user: pubUser(u) };
  });

  // ----- Tệp -----
  function putFiles(c, list) {
    var tot = 0, out = list.map(function (p) {
      var b = String(p.data || ''), kind = p.kind === 'bailam' ? 'bailam' : 'decuong', mime = str(p.mime, 80); tot += b.length;
      if (c.u.role === 'hs' && kind !== 'bailam') throw E('Không có quyền.', 'DENY');
      if (!/^(image\/(png|jpeg|gif|webp)|application\/pdf)$/.test(mime)) throw E('Chỉ nhận ảnh hoặc tệp PDF.');
      if (!b || b.length > 14e6 || tot > 20e6) throw E('Tệp quá lớn (tối đa 10 MB).');
      return { f: { id: c.env.uuid().replace(/-/g, '').slice(0, 20), ownerId: c.u.id, kind: kind, name: str(p.name, 100), mime: mime, size: Math.round(b.length * 0.75), created: iso(c.now) }, b: b };
    }).map(function (x) { x.f.ref = c.env.filePut(x.f, x.b); return x.f; });
    c.env.locked(function () { c.db.insertMany('Tep', out); });
    return out.map(function (f) { return { id: f.id, name: f.name, mime: f.mime }; });
  }
  def('upload', '*u', 0, function (c, p) { return putFiles(c, [p])[0]; });
  def('uploadMany', '*u', 0, function (c, p) { var l = p.files || []; if (!l.length || l.length > 12) throw E('Số tệp không hợp lệ.'); return { files: putFiles(c, l) }; });
  def('file', '*u', 0, function (c, p) {
    var f = byId(c, 'Tep', str(p.id, 40)); if (!f) throw E('Không tìm thấy tệp.');
    if (f.kind === 'bailam' && c.u.role === 'hs' && f.ownerId !== c.u.id) throw E('Không có quyền.', 'DENY');
    if (f.kind === 'bailam' && c.u.role === 'gv') { var o = byId(c, 'NguoiDung', f.ownerId), mine = {}; c.db.all('DeCuong').forEach(function (s) { if (canSet(c, s)) mine[s.id] = 1; });
      if (!(o && canStu(c, o)) && !c.db.all('BaiLam').some(function (a) { return a.userId === f.ownerId && mine[a.setId]; })) throw E('Không có quyền.', 'DENY'); }
    return { name: f.name, mime: f.mime, data: c.env.fileGet(f.ref) };
  });

  // ----- Học sinh -----
  def('home', 'hs', 0, function (c) {
    var u = c.u, P = {}, T = {};
    c.db.all('TienDo').forEach(function (p) { if (p.userId === u.id) P[p.setId] = p; });
    c.db.all('BaiLam').forEach(function (a) { if (a.userId === u.id) (T[a.setId] = T[a.setId] || []).push(attPub(a)); });
    return { user: pubUser(u), cfg: cfg(c), now: c.now, ht: fullHt(c.db.blobGet('HocTap', u.id)), khoa: c.db.all('KhoaHoc').filter(function (k) { return isMember(k, u); }).map(function (k) { return { id: k.id, name: k.name, mon: k.mon, desc: k.desc, status: k.status, gv: gvNames(c, k) }; }), sets: c.db.all('DeCuong').filter(function (s) { return setVisible(c, u, s); }).map(function (s) {
      var o = setPub(c, s), p = P[s.id]; delete o.lops; o.status = setStatusOf(c, s); o.due = dueOf(s, p); if (o.maxTry && p) o.maxTry += p.extra || 0; o.prog = p ? { stop: !!p.stop, note: p.note, noteAt: p.noteAt, views: p.views, readSec: p.readSec, readPct: p.readPct, nodes: p.nodes || {}, lastAt: p.lastAt } : null; o.atts = T[s.id] || []; return o; }) };
  });
  def('setOpen', 'hs', 0, function (c, p) {
    var s = needSet(c, p.id); if (!setVisible(c, c.u, s)) throw E('Đề cương này không giao cho lớp của em.', 'DENY');
    var d = content(c, s.id), full = !!s.practice;
    return { id: s.id, updated: s.updated, doc: d.doc, full: full, qs: full ? d.qs : d.qs.map(function (q) { return pub(q, c.u.id); }) };
  });
  def('practice', 'hs', 1, function (c, p) { var k = { quick: 'quick', wrong: 'wrong', mock: 'mock' }[p.k]; if (!k) throw E('Yêu cầu không hợp lệ.'); var it = evItems(c, p.items); return doLearn(c, { eid: str(p.eid, 24), k: k, sec: p.sec, items: it, xp: xpRule(k, { ok: it.filter(function (x) { return x[2]; }).length }) }); });
  def('mark', 'hs', 1, function (c, p) { var h = fullHt(c.db.blobGet('HocTap', c.u.id)), k = str(p.set, 20) + '|' + str(p.q, 20); if (p.on) { if (Object.keys(h.mk).length >= 300) throw E('Đã đánh dấu tối đa 300 câu.'); h.mk[k] = iso(c.now); } else delete h.mk[k]; c.db.blobSet('HocTap', c.u.id, h); return {}; });
  def('examStart', 'hs', 1, function (c, p) { var s = needSet(c, p.id); if (!setVisible(c, c.u, s)) throw E('Không có quyền.', 'DENY'); var r = openAtt(c, s, p); if (r.done) return { att: attPub(r.done), now: c.now }; if (!r.a.startAt) { r.a.startAt = iso(c.now); c.db.update('BaiLam', r.a); } return { att: attPub(r.a), now: c.now }; });
  def('view', 'hs', 1, function (c, p) {
    var s = needSet(c, p.id); if (!setVisible(c, c.u, s)) throw E('Không có quyền.', 'DENY');
    var g = prog(c, s.id, c.u), before = g.readPct || 0; if (p.open) g.views = (g.views || 0) + 1;
    g.readSec = (g.readSec || 0) + Math.min(3600, Math.max(0, Math.round(+p.sec || 0))); g.readPct = Math.max(before, Math.min(100, Math.round(+p.pct || 0))); g.lastAt = iso(c.now); c.db.update('TienDo', g);
    var fin = before < 90 && g.readPct >= 90; if (!fin && !(+p.sec > 0)) return { xp: 0, user: pubUser(c.u) };
    return doLearn(c, { eid: str(p.eid, 24), k: fin ? 'doc' : 'time', sec: p.sec, xp: fin ? xpRule('doc') : 0 });
  });
  def('lesson', 'hs', 1, function (c, p) {
    var s = needSet(c, p.id), n = Math.floor(+p.node); if (!setVisible(c, c.u, s) || !s.practice || !(n >= 1 && n <= nNodes(s))) throw E('Không ghi được chặng này.', 'DENY');
    var g = prog(c, s.id, c.u), k = 'l' + n, old = g.nodes[k], pct = Math.max(0, Math.min(100, Math.round(+p.pct || 0))), eid = str(p.eid, 24), h0 = eid && fullHt(c.db.blobGet('HocTap', c.u.id)); if (eid && h0.e.indexOf(eid) >= 0) return { xp: 0, dup: true, user: pubUser(c.u) };
    var ev = { eid: eid, k: 'lesson', sec: p.sec, xp: xpRule('lesson', { pct: pct, old: old ? old.b : null }), impr: old && pct - old.b >= 20, done: !old && Object.keys(g.nodes).length === nNodes(s) - 1, items: evItems(c, p.items) };
    g.nodes[k] = { b: Math.max(old ? old.b : 0, pct), n: (old ? old.n : 0) + 1 }; g.lastAt = iso(c.now); c.db.update('TienDo', g);
    return doLearn(c, ev);
  });
  function cleanAns(a, qs) {
    var o = {}, i; a = a || {};
    qs.forEach(function (q) {
      var v = a[q.id]; if (v == null) return;
      if (q.type === 'essay') { o[q.id] = { t: String(v.t || '').slice(0, 20000), f: (Array.isArray(v.f) ? v.f : []).slice(0, 8).map(function (x) { return str(x, 40); }) }; return; }
      if (Array.isArray(v)) o[q.id] = v.slice(0, 12).map(function (x) { return typeof x === 'string' ? x.slice(0, 500) : x; }); else o[q.id] = typeof v === 'string' ? v.slice(0, 500) : v;
    }); return o;
  }
  function openAtt(c, s, p) {
    var mine = c.db.all('BaiLam').filter(function (a) { return a.setId === s.id && a.userId === c.u.id; });
    var same = find(mine, function (a) { return a.id === p.att; }); if (same && same.status !== 'lam') return { done: same };
    var g = progOf(c, s.id, c.u.id); if (setStatusOf(c, s) !== 'mo') throw E('Đề cương này đã đóng, không nhận bài nữa.', 'CLOSED'); if (g && g.stop) throw E('Thầy cô đang tạm khoá phần làm bài của em. Em hãy hỏi thầy cô nhé.', 'CLOSED');
    var used = mine.filter(function (a) { return a.status === 'nop' || a.status === 'cham'; }).length;
    if (s.maxTry && used >= s.maxTry + (g && g.extra || 0)) throw E('Em đã dùng hết số lần nộp bài.', 'TRIES');
    var a = same || find(mine, function (x) { return x.status === 'lam'; });
    if (!a) { a = { id: /^[a-z0-9]{8,32}$/.test(p.att || '') ? p.att : c.env.uuid().replace(/-/g, '').slice(0, 16), setId: s.id, setTitle: s.title, mon: s.mon, userId: c.u.id, name: c.u.name, lop: c.u.lop, tryNo: mine.length + 1, status: 'lam', startAt: iso(c.now), submitAt: '', late: false, sec: 0, nOk: 0, nAuto: 0, ptAuto: 0, maxAuto: 0, ptEssay: 0, maxEssay: 0, score: '', comment: '', grader: '', gradedAt: '', seen: false };
      if (byId(c, 'BaiLam', a.id)) throw E('Mã bài làm bị trùng, hãy thử lại.'); c.db.insert('BaiLam', a); }
    return { a: a };
  }
  function finish(c, s, a, qs, ans) {
    var d = dueOf(s, progOf(c, s.id, a.userId)); autoGrade(a, qs, ans); a.submitAt = iso(c.now); a.late = !!d && c.now > Date.parse(d) || !!s.minutes && !!a.startAt && c.now > Date.parse(a.startAt) + s.minutes * 6e4 + 18e4; a.gradedAt = '';
    if (a.maxEssay) { a.status = 'nop'; a.score = ''; } else { a.status = 'cham'; a.seen = true; rescore(a); }
    c.db.blobSet('BaiLamChiTiet', a.id, { ans: ans, marks: {} }); c.db.update('BaiLam', a);
  }
  def('draftSave', 'hs', 1, function (c, p) {
    var s = needSet(c, p.id); if (!setVisible(c, c.u, s)) throw E('Không có quyền.', 'DENY');
    var r = openAtt(c, s, p); if (r.done) return { att: attPub(r.done) };
    r.a.sec = Math.min(360000, Math.round(+p.sec || 0)); var qs = content(c, s.id).qs, an = cleanAns(p.ans, qs); r.a.nAuto = qs.length; r.a.nOk = Object.keys(an).filter(function (k) { var v = an[k]; return typeof v === 'object' && v && 't' in v ? v.t.trim() || v.f.length : Array.isArray(v) ? v.some(function (x) { return x != null; }) : v !== ''; }).length; r.a.gradedAt = iso(c.now); c.db.update('BaiLam', r.a); c.db.blobSet('BaiLamChiTiet', r.a.id, { ans: an, marks: {} }); return { att: attPub(r.a) };
  });
  def('submit', 'hs', 1, function (c, p) {
    var s = needSet(c, p.id); if (!setVisible(c, c.u, s)) throw E('Không có quyền.', 'DENY');
    var r = openAtt(c, s, p); if (r.done) return { att: attPub(r.done), user: pubUser(c.u), xp: 0 };
    var a = r.a, qs = content(c, s.id).qs, ans = cleanAns(p.ans, qs);
    a.sec = Math.min(360000, Math.round(+p.sec || 0)); finish(c, s, a, qs, ans); prog(c, s.id, c.u);
    var see = canSeeAns(c, s, a), lr = doLearn(c, { eid: 'n' + a.id + '_' + a.tryNo + '_' + a.startAt, k: 'submit', sec: a.sec, xp: xpRule('submit'), items: qs.filter(function (q) { var v = ans[q.id]; return q.type !== 'essay' && hasKey(q) && v != null && v !== '' && !(Array.isArray(v) && !v.some(function (x) { return x != null; })); }).map(function (q) { return [s.id, q.id, gradeQ(q, ans[q.id]) === 1, label(c, s), !!s.practice && see]; }) }); log(c, c.u, 'Nộp bài: ' + s.title, p.dev);
    return { att: attPub(a), user: pubUser(c.u), xp: lr.xp, ms: lr.ms, bd: lr.bd, ht: fullHt(c.db.blobGet('HocTap', c.u.id)) };
  });
  def('attOpen', '*u', 0, function (c, p) {
    var a = byId(c, 'BaiLam', p.id); if (!a) throw E('Không tìm thấy bài làm.');
    var s = needSet(c, a.setId); if (c.u.role === 'hs' ? a.userId !== c.u.id : !canSet(c, s)) throw E('Không có quyền xem bài này.', 'DENY');
    var d = c.db.blobGet('BaiLamChiTiet', a.id) || { ans: {}, marks: {} }, qs = content(c, s.id).qs, see = isStaff(c.u) || canSeeAns(c, s, a);
    var o = { att: attPub(a), set: setPub(c, s), ans: d.ans, marks: d.marks || {}, see: see, qs: see ? qs : qs.map(function (q) { return pub(q, c.u.id); }) };
    if (c.u.role === 'hs' && a.status === 'nop') o.marks = {};
    return o;
  });
  def('attSeen', 'hs', 1, function (c, p) { var a = byId(c, 'BaiLam', p.id); if (a && a.userId === c.u.id && !a.seen && a.status !== 'nop') { a.seen = true; c.db.update('BaiLam', a); } return {}; });
  def('rank', 'hs', 0, function (c) {
    if (!cfg(c).rank) return { off: true, rows: [] }; var w = weekKey(c.now);
    return { rows: c.db.all('NguoiDung').filter(function (x) { return x.role === 'hs' && x.lop === c.u.lop && !x.locked; }).map(function (x) { return { name: x.name, xp: x.weekKey === w ? x.xpWeek || 0 : 0, me: x.id === c.u.id }; }).sort(function (a, b) { return b.xp - a.xp || a.name.localeCompare(b.name, 'vi'); }) };
  });

  // ----- Giáo viên -----
  function students(c, lops) { return c.db.all('NguoiDung').filter(function (x) { return x.role === 'hs' && (!lops || lops.indexOf(x.lop) >= 0); }); }
  def('staffHome', 'gv qt', 0, function (c, p) {
    var u = c.u, all = c.db.all('DeCuong'), mine = p.all ? all : all.filter(function (s) { return canSet(c, s); }), hs = students(c), n = {}, st = {}, tot = {};
    hs.forEach(function (x) { n[x.lop] = (n[x.lop] || 0) + 1; }); var act = {}; hs.forEach(function (x) { act[x.id] = 1; });
    c.db.all('TienDo').forEach(function (x) { if (act[x.userId] && active(x)) { var o = st[x.setId] = st[x.setId] || { seen: 0, nop: {}, wait: 0 }; o.seen++; } });
    c.db.all('BaiLam').forEach(function (a) { var o = st[a.setId] = st[a.setId] || { seen: 0, nop: {}, wait: 0 }; if (a.status === 'nop' || a.status === 'cham') o.nop[a.userId] = 1; if (a.status === 'nop') o.wait++; });
    var out = { user: pubUser(u), cfg: cfg(c), now: c.now, classes: n, sets: mine.map(function (s) { var o = setPub(c, s), q = st[s.id] || { seen: 0, nop: {}, wait: 0 }; o.mine = canSet(c, s); o.nHs = o.khoaId ? setStudents(c, s).length : o.lops.reduce(function (t, l) { return t + (n[l] || 0); }, 0); o.nSeen = q.seen; o.nNop = Object.keys(q.nop).length; o.nWait = q.wait; return o; }) };
    out.nKhoa = c.db.all('KhoaHoc').filter(function (k) { return teaches(u, k); }).length;
    if (u.role === 'qt') { tot = { hs: hs.length, gv: 0, active7: 0, never: 0 }; c.db.all('NguoiDung').forEach(function (x) { if (x.role === 'gv') tot.gv++; if (x.role === 'hs') { if (!x.lastLogin) tot.never++; else if (c.now - Date.parse(x.lastLogin) < 7 * 864e5) tot.active7++; } }); out.totals = tot; }
    return out;
  });
  def('setGet', 'gv qt', 0, function (c, p) { var s = needSet(c, p.id), d = content(c, s.id); return { set: setPub(c, s), doc: d.doc, qs: d.qs, mine: canSet(c, s) }; });
  def('setSave', 'gv qt', 1, function (c, p) {
    var m = p.set || {}, s = m.id ? mySet(c, m.id) : null, seen = {}, qs = (p.qs || []).slice(0, 400).map(function (q, i) { return cleanQ(q, i, seen); });
    var lops = (m.lops || []).map(normLop).filter(Boolean); var kh = m.khoaId ? needKhoa(c, m.khoaId) : null; if (kh) { lops = []; m.mon = kh.mon; }
    lops.forEach(function (l) { if (!canClass(c.u, l) && !(s && csv(s.lops).indexOf(l) >= 0)) throw E('Bạn chưa được phân công dạy lớp ' + l + '.', 'DENY'); });
    var title = str(m.title, 160); if (!title) throw E('Hãy đặt tên cho đề cương.'); if (!str(m.mon)) throw E('Hãy chọn môn học.');
    var doc = { text: String((p.doc || {}).text || '').slice(0, 300000), files: ((p.doc || {}).files || []).slice(0, 5).map(function (f) { return { id: str(f.id, 40), name: str(f.name, 100), mime: str(f.mime, 80) }; }) };
    if (!qs.length && !doc.text && !doc.files.length) throw E('Đề cương chưa có nội dung.');
    if (m.status === 'mo') { if (!lops.length && !kh) throw E('Hãy chọn khoá học hoặc ít nhất một lớp để giao.'); var bad = []; qs.forEach(function (q, i) { if (!hasKey(q)) bad.push(i + 1); }); if (bad.length) throw E('Chưa có đáp án ở câu: ' + bad.slice(0, 15).join(', ') + (bad.length > 15 ? '…' : '') + '. Hãy bổ sung rồi giao bài.', 'NOKEY'); }
    var o = s || { id: c.env.uuid().replace(/-/g, '').slice(0, 12), ownerId: c.u.id, ownerName: c.u.name, created: iso(c.now) };
    o.title = title; o.mon = str(m.mon, 60); o.lops = lops.join(','); o.khoaId = kh ? kh.id : ''; o.khoi = kh && kh.khoi || khoiOf(lops[0] || '') || str(m.khoi, 4); o.status = { mo: 'mo', dong: 'dong' }[m.status] || 'nhap'; o.due = m.due && !isNaN(Date.parse(m.due)) ? iso(Date.parse(m.due)) : '';
    o.practice = m.practice !== false; o.showAns = { nop: 'nop', han: 'han' }[m.showAns] || 'khong'; o.maxTry = Math.max(0, Math.min(20, Math.floor(+m.maxTry || 0))); o.minutes = Math.max(0, Math.min(300, Math.floor(+m.minutes || 0))); o.desc = str(m.desc, 500);
    o.nObj = qs.filter(function (q) { return q.type !== 'essay'; }).length; o.nEssay = qs.length - o.nObj; o.hasDoc = !!(doc.text || doc.files.length); o.updated = iso(c.now);
    c.db.blobSet('NoiDung', o.id, { doc: doc, qs: qs }); if (s) c.db.update('DeCuong', o); else { c.db.insert('DeCuong', o); log(c, c.u, 'Tạo đề cương: ' + title, ''); }
    return { set: setPub(c, o) };
  });
  def('setStatus', 'gv qt', 1, function (c, p) { var s = mySet(c, p.id); if (p.status === 'mo') { if (!csv(s.lops).length && !khoa(c, s.khoaId)) throw E('Hãy chọn lớp trước khi giao.'); if (content(c, s.id).qs.some(function (q) { return !hasKey(q); })) throw E('Còn câu chưa có đáp án. Hãy mở đề cương để bổ sung.', 'NOKEY'); } s.status = { mo: 'mo', dong: 'dong' }[p.status] || 'nhap'; s.updated = iso(c.now); c.db.update('DeCuong', s); return { set: setPub(c, s) }; });
  def('setCopy', 'gv qt', 1, function (c, p) { var s = needSet(c, p.id), o = {}; COLS.DeCuong.forEach(function (k) { o[k.k] = s[k.k]; }); o.id = c.env.uuid().replace(/-/g, '').slice(0, 12); o.title = str(s.title + ' (bản sao)', 160); o.ownerId = c.u.id; o.ownerName = c.u.name; o.status = 'nhap'; o.lops = ''; o.khoaId = ''; o.due = ''; o.created = o.updated = iso(c.now); c.db.blobSet('NoiDung', o.id, content(c, s.id)); c.db.insert('DeCuong', o); return { set: setPub(c, o) }; });
  def('setDelete', 'gv qt', 1, function (c, p) {
    var s = mySet(c, p.id), a = c.db.all('BaiLam').filter(function (x) { return x.setId === s.id; }); a.forEach(function (x) { c.db.blobDel('BaiLamChiTiet', x.id); });
    c.db.removeMany('BaiLam', a); c.db.removeMany('TienDo', c.db.all('TienDo').filter(function (x) { return x.setId === s.id; })); c.db.blobDel('NoiDung', s.id); c.db.removeMany('DeCuong', [s]); log(c, c.u, 'Xoá đề cương: ' + s.title, ''); return {};
  });
  def('track', 'gv qt', 0, function (c, p) {
    var s = mySet(c, p.id), P = {}, T = {};
    c.db.all('TienDo').forEach(function (x) { if (x.setId === s.id) P[x.userId] = x; }); c.db.all('BaiLam').forEach(function (a) { if (a.setId === s.id) (T[a.userId] = T[a.userId] || []).push(attPub(a)); });
    return { set: setPub(c, s), rows: setStudents(c, s).map(function (u) { var g = P[u.id], nd = g ? g.nodes || {} : {}; return { id: u.id, name: u.name, lop: u.lop, lastLogin: u.lastLogin, views: g ? g.views : 0, firstAt: g ? g.firstAt : '', lastAt: g ? g.lastAt : '', readSec: g ? g.readSec : 0, readPct: g ? g.readPct : 0, done: Object.keys(nd).length, dueX: g ? g.dueX : '', extra: g ? g.extra : 0, stop: !!(g && g.stop), note: g ? g.note : '', atts: T[u.id] || [] }; }) };
  });
  def('inbox', 'gv qt', 0, function (c) { var mine = {}; c.db.all('DeCuong').forEach(function (s) { if (canSet(c, s)) mine[s.id] = 1; }); return { atts: c.db.all('BaiLam').filter(function (a) { return mine[a.setId] && a.status !== 'lam'; }).map(attPub) }; });
  function gradeAtt(c, id) { var a = byId(c, 'BaiLam', id); if (!a) throw E('Không tìm thấy bài làm.'); mySet(c, a.setId); if (a.status === 'lam') throw E('Học sinh chưa nộp bài này.'); return a; }
  def('grade', 'gv qt', 1, function (c, p) {
    var a = gradeAtt(c, p.id), qs = content(c, a.setId).qs, d = c.db.blobGet('BaiLamChiTiet', a.id) || { ans: {} }, m = {};
    qs.forEach(function (q) { var v = (p.marks || {})[q.id]; if (!v) return; var x = { c: str(v.c, 3000) }; if (q.type === 'essay' && v.p != null && v.p !== '' && !isNaN(+v.p)) x.p = Math.max(0, Math.min(q.pts, r2(+v.p))); if (x.c || x.p != null) m[q.id] = x; });
    d.marks = m; var full = essayGrade(a, qs, m); a.comment = str(p.comment, 3000); a.grader = c.u.name;
    if (full) { a.status = 'cham'; a.gradedAt = iso(c.now); a.seen = false; rescore(a); } else { a.status = 'nop'; a.score = ''; }
    c.db.blobSet('BaiLamChiTiet', a.id, d); c.db.update('BaiLam', a); return { att: attPub(a), full: full };
  });
  def('giveBack', 'gv qt', 1, function (c, p) { var a = gradeAtt(c, p.id); a.status = 'tra'; a.comment = str(p.comment, 3000); a.grader = c.u.name; a.gradedAt = iso(c.now); a.seen = false; a.score = ''; c.db.update('BaiLam', a); return { att: attPub(a) }; });
  def('regrade', 'gv qt', 1, function (c, p) { var s = mySet(c, p.id), qs = content(c, s.id).qs, n = 0; c.db.all('BaiLam').forEach(function (a) { if (a.setId !== s.id || (a.status !== 'nop' && a.status !== 'cham')) return; var d = c.db.blobGet('BaiLamChiTiet', a.id) || { ans: {}, marks: {} }; autoGrade(a, qs, d.ans); var full = essayGrade(a, qs, d.marks || {}); if (full) { a.status = 'cham'; rescore(a); } else { a.status = 'nop'; a.score = ''; } c.db.update('BaiLam', a); n++; }); return { n: n }; });
  def('students', 'gv qt', 0, function (c) {
    var P = {}, T = {};
    c.db.all('TienDo').forEach(function (x) { if (active(x)) P[x.userId] = (P[x.userId] || 0) + 1; }); c.db.all('BaiLam').forEach(function (a) { if (a.status === 'nop' || a.status === 'cham') T[a.userId] = (T[a.userId] || 0) + 1; });
    return { rows: students(c).filter(function (x) { return canStu(c, x); }).map(function (u) { var o = pubUser(u); o.nSeen = P[u.id] || 0; o.nNop = T[u.id] || 0; return o; }) };
  });
  def('student', 'gv qt', 0, function (c, p) {
    var u = byId(c, 'NguoiDung', p.id); if (!u || u.role !== 'hs' || !canStu(c, u)) throw E('Không có quyền xem học sinh này.', 'DENY'); var P = {};
    c.db.all('TienDo').forEach(function (x) { if (x.userId === u.id) P[x.setId] = x; });
    var hh = fullHt(c.db.blobGet('HocTap', u.id)); return { user: pubUser(u), ht: { c: hh.c, sub: hh.sub, top: hh.top, d: hh.d, open: wrongOpen(hh).length }, sets: c.db.all('DeCuong').filter(function (s) { return setVisible(c, u, s); }).map(function (s) { var g = P[s.id]; return { id: s.id, title: s.title, mon: s.mon, due: s.due, nNodes: nNodes(s), views: g ? g.views : 0, readPct: g ? g.readPct : 0, readSec: g ? g.readSec : 0, done: g ? Object.keys(g.nodes || {}).length : 0, lastAt: g ? g.lastAt : '', mine: canSet(c, s), atts: c.db.all('BaiLam').filter(function (a) { return a.setId === s.id && a.userId === u.id; }).map(attPub) }; }),
      logs: c.db.all('NhatKy').filter(function (x) { return x.userId === u.id; }).slice(-30).reverse().map(function (x) { return { time: x.time, event: x.event, dev: x.dev }; }) };
  });
  function newPw(c, u) { var pw = pin(c); u.salt = c.env.uuid(); u.hash = hashPw(pw, u.salt); u.mustChange = true; u.fail = 0; u.ver = (u.ver || 0) + 1; return pw; }
  def('resetPass', 'gv qt', 1, function (c, p) {
    var out = []; (p.ids || []).slice(0, 400).forEach(function (id) { var u = byId(c, 'NguoiDung', id); if (!u) return; if (c.u.role !== 'qt' && (u.role !== 'hs' || !canStu(c, u))) throw E('Không có quyền với tài khoản này.', 'DENY'); if (u.id === c.u.id) throw E('Hãy dùng mục Đổi mật khẩu cho tài khoản của chính bạn.'); var pw = newPw(c, u); c.db.update('NguoiDung', u); out.push({ name: u.name, lop: u.lop, role: u.role, user: u.user, pass: pw }); });
    return { rows: out };
  });

  // ----- Quản lý quá trình làm bài -----
  def('adjust', 'gv qt', 1, function (c, p) {
    var s = mySet(c, p.id), ok = {}, n = 0; setStudents(c, s).forEach(function (u) { ok[u.id] = u; });
    if (p.due && isNaN(Date.parse(p.due))) throw E('Hạn nộp không hợp lệ.');
    (p.users || []).slice(0, 2000).forEach(function (id) { var u = ok[id]; if (!u) return; var g = progRow(c, s.id, u); if (p.due != null) g.dueX = p.due ? iso(Date.parse(p.due)) : ''; if (p.more) g.extra = Math.min(20, (g.extra || 0) + 1); if (p.stop != null) g.stop = !!p.stop; if (p.note != null) { g.note = str(p.note, 500); g.noteAt = iso(c.now); } c.db.update('TienDo', g); n++; });
    if (!n) throw E('Không có học sinh nào trong danh sách của đề cương này.'); log(c, c.u, 'Điều chỉnh cho ' + n + ' học sinh: ' + s.title, ''); return { n: n };
  });
  def('collect', 'gv qt', 1, function (c, p) {
    var s = mySet(c, p.id), qs = content(c, s.id).qs, n = 0, only = p.users || null;
    c.db.all('BaiLam').forEach(function (a) { if (a.setId !== s.id || a.status !== 'lam' || only && only.indexOf(a.userId) < 0) return; var d = c.db.blobGet('BaiLamChiTiet', a.id); if (!d || !Object.keys(d.ans || {}).length) return; finish(c, s, a, qs, d.ans); n++; });
    log(c, c.u, 'Thu ' + n + ' bài đang làm: ' + s.title, ''); return { n: n };
  });
  function anyAtt(c, id) { var a = byId(c, 'BaiLam', id); if (!a) throw E('Không tìm thấy bài làm.'); return { a: a, s: mySet(c, a.setId) }; }
  def('reopen', 'gv qt', 1, function (c, p) { var r = anyAtt(c, p.id), a = r.a; if (a.status === 'lam') return { att: attPub(a) }; if (c.db.all('BaiLam').some(function (x) { return x.setId === a.setId && x.userId === a.userId && x.status === 'lam'; })) throw E('Học sinh đang làm một lượt khác rồi.'); a.status = 'lam'; a.score = ''; a.submitAt = ''; if (r.s.minutes) a.startAt = ''; a.gradedAt = iso(c.now); a.nOk = 0; a.nAuto = 0; a.seen = false; c.db.update('BaiLam', a); log(c, c.u, 'Mở lại bài của ' + a.name + ': ' + r.s.title, ''); return { att: attPub(a) }; });
  def('attDelete', 'gv qt', 1, function (c, p) { var r = anyAtt(c, p.id); c.db.blobDel('BaiLamChiTiet', r.a.id); log(c, c.u, 'Xoá bài làm của ' + r.a.name + ': ' + r.s.title, ''); c.db.removeMany('BaiLam', [r.a]); return {}; });

  // ----- Khoá học -----
  function gvNames(c, k) { var g = csv(k.gvIds); return c.db.all('NguoiDung').filter(function (u) { return g.indexOf(u.id) >= 0; }).map(function (u) { return u.name; }); }
  function khoaPub(c, k) { return { id: k.id, name: k.name, mon: k.mon, khoi: k.khoi, desc: k.desc, status: k.status, gvIds: csv(k.gvIds), gv: gvNames(c, k), lops: csv(k.lops), nHs: members(c, k).length }; }
  function assign(c, uid, ids) { c.db.all('KhoaHoc').forEach(function (k) { var g = csv(k.gvIds), i = g.indexOf(uid), want = ids.indexOf(k.id) >= 0; if (want === i >= 0) return; if (want) g.push(uid); else g.splice(i, 1); k.gvIds = g.join(','); c.db.update('KhoaHoc', k); }); }
  function staffIds(c, a) { return (a || []).filter(function (id) { var u = byId(c, 'NguoiDung', id); return u && u.role !== 'hs'; }).join(','); }
  def('khoaList', 'gv qt', 0, function (c) {
    var n = {}, w = {}, of = {}; c.db.all('DeCuong').forEach(function (s) { if (s.khoaId) { n[s.khoaId] = (n[s.khoaId] || 0) + 1; of[s.id] = s.khoaId; } }); c.db.all('BaiLam').forEach(function (a) { if (a.status === 'nop' && of[a.setId]) w[of[a.setId]] = (w[of[a.setId]] || 0) + 1; });
    return { cfg: cfg(c), rows: c.db.all('KhoaHoc').filter(function (k) { return c.u.role === 'qt' || teaches(c.u, k); }).map(function (k) { var o = khoaPub(c, k); o.nSet = n[k.id] || 0; o.nWait = w[k.id] || 0; return o; }), staff: c.u.role === 'qt' ? c.db.all('NguoiDung').filter(function (u) { return u.role !== 'hs' && !u.locked; }).map(function (u) { return { id: u.id, name: u.name, mon: csv(u.mon), lopDay: csv(u.lopDay) }; }) : [] };
  });
  def('khoaGet', 'gv qt', 0, function (c, p) {
    var k = needKhoa(c, p.id), sets = c.db.all('DeCuong').filter(function (s) { return s.khoaId === k.id; }), inS = {}, P = {}, B = {}, hs = csv(k.hsIds), lops = csv(k.lops); sets.forEach(function (s) { inS[s.id] = 1; });
    c.db.all('TienDo').forEach(function (x) { if (inS[x.setId] && active(x)) (P[x.userId] = P[x.userId] || {})[x.setId] = 1; });
    c.db.all('BaiLam').forEach(function (a) { if (!inS[a.setId]) return; var o = B[a.userId] = B[a.userId] || {}, v = o[a.setId]; if (a.status === 'cham') { if (typeof v !== 'number' || +a.score > v) o[a.setId] = +a.score; } else if (typeof v !== 'number') o[a.setId] = a.status; });
    var mem = members(c, k), ids = {}; mem.forEach(function (u) { ids[u.id] = 1; });
    return { khoa: khoaPub(c, k), sets: sets.map(function (s) { var o = setPub(c, s), i; o.nHs = mem.length; o.nSeen = 0; o.nNop = 0; o.nWait = 0; for (i in P) if (ids[i] && P[i][s.id]) o.nSeen++; for (i in B) if (ids[i]) { var v = B[i][s.id]; if (typeof v === 'number' || v === 'nop') o.nNop++; if (v === 'nop') o.nWait++; } return o; }),
      rows: mem.map(function (u) { return { id: u.id, name: u.name, lop: u.lop, user: u.user, lastLogin: u.lastLogin, le: lops.indexOf(u.lop) < 0 || hs.indexOf(u.id) >= 0, seen: Object.keys(P[u.id] || {}), sc: B[u.id] || {} }; }) };
  });
  function mkKhoa(c, r) { var k = { id: c.env.uuid().replace(/-/g, '').slice(0, 12), name: str(r.name, 100), mon: str(r.mon, 60).replace(/,/g, ' '), khoi: str(r.khoi, 4), desc: str(r.desc, 500), gvIds: staffIds(c, r.gvIds), lops: (r.lops || []).map(normLop).filter(Boolean).join(','), hsIds: '', offIds: '', status: 'mo', created: iso(c.now) }; if (!k.name) throw E('Hãy đặt tên khoá học.'); if (!k.mon) throw E('Hãy chọn môn học.'); if (!k.khoi) k.khoi = khoiOf(csv(k.lops)[0] || ''); return k; }
  def('khoaAdd', 'qt', 1, function (c, p) {
    var have = {}, ins = [], skip = []; c.db.all('KhoaHoc').forEach(function (k) { have[k.name.toLowerCase()] = 1; });
    (p.rows || []).slice(0, 300).forEach(function (r) { var k = mkKhoa(c, r); if (have[k.name.toLowerCase()]) { skip.push(k.name); return; } have[k.name.toLowerCase()] = 1;
      if (r.auto) k.gvIds = c.db.all('NguoiDung').filter(function (u) { return u.role !== 'hs' && !u.locked && csv(u.mon).indexOf(k.mon) >= 0 && csv(k.lops).length && csv(k.lops).every(function (l) { return csv(u.lopDay).indexOf(l) >= 0; }); }).map(function (u) { return u.id; }).join(','); ins.push(k); });
    if (ins.length) { c.db.insertMany('KhoaHoc', ins); c._k = null; log(c, c.u, 'Tạo ' + ins.length + ' khoá học', ''); }
    return { rows: ins.map(function (k) { return khoaPub(c, k); }), skip: skip };
  });
  def('khoaEdit', 'gv qt', 1, function (c, p) {
    var k = needKhoa(c, p.id), q = c.u.role === 'qt'; if (p.name != null) { if (!str(p.name)) throw E('Hãy đặt tên khoá học.'); k.name = str(p.name, 100); } if (p.desc != null) k.desc = str(p.desc, 500); if (p.status) k.status = p.status === 'dong' ? 'dong' : 'mo';
    if (q) { if (p.gvIds) k.gvIds = staffIds(c, p.gvIds); if (p.lops) k.lops = p.lops.map(normLop).filter(Boolean).join(','); if (p.mon && str(p.mon) !== k.mon) { k.mon = str(p.mon, 60).replace(/,/g, ' '); c.db.all('DeCuong').forEach(function (s) { if (s.khoaId === k.id) { s.mon = k.mon; c.db.update('DeCuong', s); } }); } }
    c.db.update('KhoaHoc', k); return { khoa: khoaPub(c, k) };
  });
  def('khoaMem', 'qt', 1, function (c, p) {
    var k = needKhoa(c, p.id), hs = csv(k.hsIds), off = csv(k.offIds), lops = csv(k.lops), n = 0; function drop(a, x) { var i = a.indexOf(x); if (i >= 0) a.splice(i, 1); }
    (p.add || []).forEach(function (id) { var u = byId(c, 'NguoiDung', id); if (!u || u.role !== 'hs') return; n++; drop(off, id); if (lops.indexOf(u.lop) < 0 && hs.indexOf(id) < 0) hs.push(id); });
    (p.remove || []).forEach(function (id) { var u = byId(c, 'NguoiDung', id); if (!u) return; n++; drop(hs, id); if (lops.indexOf(u.lop) >= 0 && off.indexOf(id) < 0) off.push(id); });
    if (hs.length > 3000) throw E('Khoá học quá đông. Hãy thêm theo lớp.'); k.hsIds = hs.join(','); k.offIds = off.join(','); c.db.update('KhoaHoc', k); return { n: n, khoa: khoaPub(c, k) };
  });
  def('khoaDelete', 'qt', 1, function (c, p) { var k = needKhoa(c, p.id); if (c.db.all('DeCuong').some(function (s) { return s.khoaId === k.id; })) throw E('Khoá học còn đề cương. Hãy kết thúc khoá học, hoặc xoá các đề cương trước.'); c.db.removeMany('KhoaHoc', [k]); log(c, c.u, 'Xoá khoá học: ' + k.name, ''); return {}; });

  // ----- Quản trị -----
  def('users', 'qt', 0, function (c) { return { rows: c.db.all('NguoiDung').map(pubUser), cfg: cfg(c), khoa: c.db.all('KhoaHoc').map(function (k) { return { id: k.id, name: k.name, mon: k.mon, status: k.status, gvIds: csv(k.gvIds) }; }) }; });
  function mkUser(c, taken, x) {
    var parts = noAccent(x.name).toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean), base = (parts.length ? parts[parts.length - 1] + parts.slice(0, -1).map(function (w) { return w[0]; }).join('') : 'user') + (x.role === 'hs' ? x.lop.toLowerCase() : ''), n = base, i = 2;
    while (taken[n]) n = base + '_' + i++; taken[n] = 1;
    return { id: c.env.uuid().replace(/-/g, '').slice(0, 12), user: n, name: x.name, role: x.role, lop: x.lop || '', mon: x.mon || '', lopDay: x.lopDay || '', locked: false, created: iso(c.now), lastLogin: '', xp: 0, xpWeek: 0, weekKey: '', streak: 0, streakDay: '', fail: 0, failAt: 0, ver: 0 };
  }
  def('usersAdd', 'qt', 1, function (c, p) {
    var taken = {}, dup = {}, out = [], ins = [], skip = [], cl = cfg(c).classes; c.db.all('NguoiDung').forEach(function (u) { taken[u.user] = 1; dup[u.role + u.name.toLowerCase() + u.lop] = 1; });
    (p.rows || []).slice(0, 300).forEach(function (r) {
      var x = { name: str(r.name, 80).replace(/\s+/g, ' '), role: { gv: 'gv', qt: 'qt' }[r.role] || 'hs', lop: normLop(r.lop) }; if (!x.name) return;
      if (x.role === 'hs' && !x.lop) { skip.push(x.name + ' (thiếu lớp)'); return; }
      if (x.role !== 'hs') { x.lop = ''; x.mon = (r.mon || []).map(function (m) { return str(m, 60).replace(/,/g, ' '); }).join(','); x.lopDay = (r.lopDay || []).map(normLop).filter(Boolean).join(','); }
      if (dup[x.role + x.name.toLowerCase() + x.lop] && !r.force) { skip.push(x.name + (x.lop ? ' ' + x.lop : '') + ' (đã có)'); return; }
      dup[x.role + x.name.toLowerCase() + x.lop] = 1;
      var u = mkUser(c, taken, x), pw = newPw(c, u); ins.push(u); if (r.khoa) assign(c, u.id, r.khoa); out.push({ name: u.name, lop: u.lop, role: u.role, user: u.user, pass: pw });
      (x.role === 'hs' ? [x.lop] : csv(x.lopDay)).forEach(function (l) { if (cl.indexOf(l) < 0) cl.push(l); });
    });
    if (ins.length) { c.db.insertMany('NguoiDung', ins); setCfg(c, 'classes', sortLop(cl)); log(c, c.u, 'Tạo ' + ins.length + ' tài khoản', ''); }
    return { rows: out, skip: skip };
  });
  function sortLop(a) { return a.slice().sort(function (x, y) { return (parseInt(x) || 0) - (parseInt(y) || 0) || (x < y ? -1 : 1); }); }
  def('userEdit', 'qt', 1, function (c, p) {
    var u = byId(c, 'NguoiDung', p.id); if (!u) throw E('Không tìm thấy tài khoản.'); var self = u.id === c.u.id;
    if (p.name != null) { if (!str(p.name)) throw E('Họ tên không được trống.'); u.name = str(p.name, 80); }
    if (p.lop != null && u.role === 'hs') { u.lop = normLop(p.lop); if (!u.lop) throw E('Học sinh phải có lớp.'); }
    if (p.role && u.role !== 'hs' && !self) u.role = p.role === 'qt' ? 'qt' : 'gv';
    if (p.mon) u.mon = p.mon.map(function (m) { return str(m, 60).replace(/,/g, ' '); }).join(','); if (p.lopDay) u.lopDay = p.lopDay.map(normLop).filter(Boolean).join(',');
    if (p.khoa && u.role !== 'hs') assign(c, u.id, p.khoa);
    if (p.locked != null) { if (self) throw E('Không thể tự khoá tài khoản của mình.'); u.locked = !!p.locked; if (u.locked) u.ver = (u.ver || 0) + 1; }
    c.db.update('NguoiDung', u); return { user: pubUser(u) };
  });
  def('userDelete', 'qt', 1, function (c, p) { var u = byId(c, 'NguoiDung', p.id); if (!u) return {}; if (u.id === c.u.id) throw E('Không thể xoá tài khoản đang dùng.'); if (u.role !== 'hs' && c.db.all('DeCuong').some(function (s) { return s.ownerId === u.id; })) throw E('Giáo viên này còn đề cương. Hãy khoá tài khoản thay vì xoá.'); var a = c.db.all('BaiLam').filter(function (x) { return x.userId === u.id; }); a.forEach(function (x) { c.db.blobDel('BaiLamChiTiet', x.id); }); c.db.removeMany('BaiLam', a); c.db.removeMany('TienDo', c.db.all('TienDo').filter(function (x) { return x.userId === u.id; })); c.db.all('KhoaHoc').forEach(function (k) { ['gvIds', 'hsIds', 'offIds'].forEach(function (f) { k[f] = csv(k[f]).filter(function (i) { return i !== u.id; }).join(','); }); c.db.update('KhoaHoc', k); }); c.db.blobDel('HocTap', u.id); c.db.removeMany('NguoiDung', [u]); log(c, c.u, 'Xoá tài khoản: ' + u.name, ''); return {}; });
  def('cfgSave', 'qt', 1, function (c, p) { if (p.year != null) setCfg(c, 'year', str(p.year, 20)); if (p.classes) setCfg(c, 'classes', sortLop(p.classes.map(normLop).filter(function (x, i, a) { return x && a.indexOf(x) === i; }))); if (p.subjects) setCfg(c, 'subjects', p.subjects.map(function (x) { return str(x, 60).replace(/,/g, ' '); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; })); if (p.rank != null) setCfg(c, 'rank', !!p.rank); return { cfg: cfg(c) }; });
  def('logs', 'qt', 0, function (c, p) { return { rows: c.db.all('NhatKy').slice(-1500).reverse() }; });

  function auth(c, token) {
    var t = String(token || '').split('.'); if (t.length !== 4) throw E('Hãy đăng nhập lại.', 'AUTH');
    if (sign(c, t.slice(0, 3).join('.')) !== t[3] || +t[1] < c.now) throw E('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.', 'AUTH');
    var u = byId(c, 'NguoiDung', t[0]); if (!u || u.locked || String(u.ver || 0) !== t[2]) throw E('Phiên đăng nhập không còn hiệu lực. Hãy đăng nhập lại.', 'AUTH'); return u;
  }
  function handle(db, env, req) {
    try {
      var a = String(req.a || ''), fn = A.hasOwnProperty(a) && A[a]; if (!fn) throw E('Yêu cầu không hợp lệ.');
      var c = { db: db, env: env, now: env.now() }, p = req.p || {};
      if (R[a] !== '*') { c.u = auth(c, req.t); if (R[a] !== '*u' && R[a].split(' ').indexOf(c.u.role) < 0) throw E('Tài khoản này không có quyền dùng chức năng đó.', 'DENY'); if (c.u.mustChange && a !== 'changePass' && a !== 'me') throw E('Hãy đổi mật khẩu trước khi tiếp tục.', 'MUSTCHANGE'); }
      return { ok: true, data: fn(c, p) };
    } catch (e) { if (!e.user && typeof console !== 'undefined') console.error(e && e.stack || e); return { ok: false, err: e.user ? e.message : 'Máy chủ gặp lỗi: ' + (e && e.message || e), code: e.code || 'ERR' }; }
  }
  function ensureAdmin(db, env, force) {
    var c = { db: db, env: env, now: env.now() }, u = find(db.all('NguoiDung'), function (x) { return x.user === 'quantri'; });
    if (u && !force) return null;
    var isNew = !u; if (isNew) { u = mkUser(c, {}, { name: 'Quản trị viên', role: 'qt', lop: '' }); u.user = 'quantri'; }
    u.locked = false; var pw = newPw(c, u); if (isNew) db.insert('NguoiDung', u); else db.update('NguoiDung', u); return { user: 'quantri', pass: pw };
  }
  return { XP: XP, xpRule: xpRule, level: level, newHt: newHt, fullHt: fullHt, missions: missions, badges: badges, learn: learn, dayOf: dayOf, wrongOpen: wrongOpen, COLS: COLS, BLOBS: BLOBS, WRITES: W, handle: handle, ensureAdmin: ensureAdmin, gradeQ: gradeQ, hasKey: hasKey, pub: pub, CHUNK: CHUNK, dayKey: dayKey, weekKey: weekKey, normLop: normLop, khoiOf: khoiOf, noAccent: noAccent, sortLop: sortLop, sha256: sha256, r2: r2 };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Core;
