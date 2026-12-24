/* NỀN TẢNG GIAO DIỆN: biểu tượng, gọi máy chủ, hiển thị công thức, hộp thoại, câu hỏi */
var S = { token: '', user: null, cfg: null }, DEMO = !(window.CONFIG && CONFIG.apiUrl);
var mem = {}, store = { get: function (k) { try { var v = localStorage.getItem('td_' + k); return v ? JSON.parse(v) : mem[k] || null; } catch (e) { return mem[k] || null; } }, set: function (k, v) { mem[k] = v; try { localStorage.setItem('td_' + k, JSON.stringify(v)); } catch (e) { } }, del: function (k) { delete mem[k]; try { localStorage.removeItem('td_' + k); } catch (e) { } } };
function ukey(k) { return (S.user ? S.user.id : '') + '_' + k; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function el(html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
function $(s, r) { return (r || document).querySelector(s); } function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function uid(n) { var a = new Uint8Array(n || 14); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return (x % 36).toString(36); }).join(''); }
var LET = 'ABCDEFGHIJKL';
var TYPE = { mcq: 'Trắc nghiệm', multi: 'Nhiều đáp án', tf: 'Đúng / Sai', short: 'Trả lời ngắn', match: 'Ghép đôi', order: 'Sắp xếp', essay: 'Tự luận' };

// ---------- Biểu tượng (vẽ riêng) ----------
var P = { cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M8 3.500v4M16 3.500v4M4 10.500h16M8.500 14h.01M12 14h.01M15.500 14h.01"/>', up2: '<path d="M7 17 17 7M9 7h8v8"/>', chev: '<path d="m6 9.500 6 6 6-6"/>', flag: '<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>', home: '<path d="M4 11 12 4l8 7v8a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z"/>', list: '<rect x="5" y="4.500" width="14" height="16" rx="2.500"/><path d="M9 3h6v3H9zM8.500 11h7M8.500 15h5"/>', trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 14v3M8 20.500h8M9.500 20.500c0-2 1-3.500 2.500-3.500s2.500 1.500 2.500 3.500"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>', book: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>', cap: '<path d="M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.500V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.7 5.500-2.200v-4.500M21.500 9.500V15"/>', star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z"/>', send: '<path d="M20.500 3.500 3.500 10.500l6.500 3 3 6.500zM10 13.500l5-5"/>', check: '<path d="m5 12.500 4.500 4.500L19 7"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', chart: '<path d="M5 20V11M12 20V4M19 20v-6"/>', pen: '<path d="m4 20 1-4.500L16 4.500 19.500 8 8.500 19zM14 6.500 17.500 10"/>', users: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.6-3.500 3-5.500 6.500-5.500s5.900 2 6.500 5.500M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.500 3.500 5"/>', gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200"/>', cam: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.200"/>', up: '<path d="M12 16V4.500M7 9l5-5 5 5M4.500 15.500V20h15v-4.500"/>', plus: '<path d="M12 5v14M5 12h14"/>', more: '<path d="M5.500 12h.01M12 12h.01M18.500 12h.01"/>', left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5.500l3.500 2"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/>', eye: '<path d="M2.500 12c2.300-4.300 5.500-6.500 9.500-6.500s7.200 2.200 9.500 6.500c-2.300 4.300-5.500 6.500-9.500 6.500S4.800 16.300 2.500 12z"/><circle cx="12" cy="12" r="3"/>', grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>', down: '<path d="M12 4v11.500M7 11l5 5 5-5M4.500 20h15"/>' };
function ic(n, sw) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2.4) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[n] + '</svg>'; }
var FIRE = '<svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true"><path d="M11 1c1 4 8 7 8 14.500A8 8 0 0 1 3 16c0-3 1.500-5 3-6.500 0 2 1 3 2 3C9.500 9 8.500 5 11 1z" fill="#FFB31A"/><path d="M11 13c.5 2 3.500 3 3.500 6a3.500 3.500 0 0 1-7 0c0-2.500 2.500-3.500 3.500-6z" fill="#FFE7A8"/></svg>', GEM = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="m11 2 8 6-8 12L3 8z" fill="#3C95F5"/><path d="m11 2 3.500 6L11 20 7.500 8z" fill="#8CC4FF"/></svg>';
var APP = window.CONFIG && CONFIG.tenApp || 'Studymate';
// Linh vật riêng: robot học tập Mate, đội mũ cử nhân, ôm sách vàng
function mate(mood, w) {
  var up = mood === 'vui', sad = mood === 'buon', b = '#2878F0', n = '#1F4F9A', y = '#FFC83D', y2 = '#E8A500';
  var arm = up ? '<path d="M66 128C50 124 40 112 36 98M134 128c16-4 26-16 30-30" fill="none" stroke="' + n + '" stroke-width="11" stroke-linecap="round"/><circle cx="35" cy="95" r="9" fill="' + y + '"/><circle cx="165" cy="95" r="9" fill="' + y + '"/>' : '<path d="M66 130c-10 4-14 12-8 20M134 130c10 4 14 12 8 20" fill="none" stroke="' + n + '" stroke-width="11" stroke-linecap="round"/>';
  var eye = up ? '<path d="M70 80q9-12 18 0M112 80q9-12 18 0" fill="none" stroke="#8FE3FF" stroke-width="6" stroke-linecap="round"/><path d="M90 90q10 9 20 0" fill="none" stroke="#8FE3FF" stroke-width="5" stroke-linecap="round"/>' : sad ? '<circle cx="79" cy="80" r="7" fill="#8FE3FF"/><circle cx="121" cy="80" r="7" fill="#8FE3FF"/><path d="M68 68l14 4M132 68l-14 4" stroke="#8FE3FF" stroke-width="4" stroke-linecap="round"/><path d="M92 94q8-6 16 0" fill="none" stroke="#8FE3FF" stroke-width="5" stroke-linecap="round"/>' : '<rect x="72" y="70" width="14" height="19" rx="7" fill="#8FE3FF"/><rect x="114" y="70" width="14" height="19" rx="7" fill="#8FE3FF"/><circle cx="82" cy="75" r="2.500" fill="#fff"/><circle cx="124" cy="75" r="2.500" fill="#fff"/><path d="M93 91q7 6 14 0" fill="none" stroke="#8FE3FF" stroke-width="4.500" stroke-linecap="round"/>';
  return '<svg class="mate" width="' + w + '" height="' + Math.round(w * .9) + '" viewBox="10 0 180 170" role="img" aria-label="Robot Mate"><ellipse cx="100" cy="164" rx="44" ry="5" fill="#1F4F9A" opacity=".12"/><rect x="34" y="66" width="16" height="30" rx="8" fill="' + y + '"/><rect x="150" y="66" width="16" height="30" rx="8" fill="' + y + '"/><path d="M72 112h56l6 34a14 14 0 0 1-14 15H80a14 14 0 0 1-14-15z" fill="' + n + '"/>' + arm + '<rect x="42" y="38" width="116" height="82" rx="32" fill="' + b + '"/><path d="M58 46q42-12 84 0" fill="none" stroke="#7DB1FA" stroke-width="5" stroke-linecap="round" opacity=".8"/><rect x="56" y="56" width="88" height="50" rx="22" fill="#12305F"/>' + eye + '<path d="M100 8 150 27 100 46 50 27z" fill="' + n + '"/><path d="M74 38v9q26 12 52 0v-9l-26 10z" fill="#173E7C"/><path d="M100 27l38 8v17" fill="none" stroke="' + y + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="138" cy="55" r="5" fill="' + y + '"/>' + (up ? '<path d="m100 126 4.500 9 10 1.500-7.200 7 1.700 9.900-9-4.700-9 4.700 1.700-9.900-7.200-7 10-1.500z" fill="' + y + '"/>' : '<path d="M100 132c-8-5-18-6-28-4v24c10-2 20-1 28 4 8-5 18-6 28-4v-24c-10-2-20-1-28 4z" fill="' + y + '"/><path d="M100 132v24" stroke="' + y2 + '" stroke-width="3"/><path d="M79 136q8-1 14 2M121 136q-8-1-14 2M79 143q8-1 14 2M121 143q-8-1-14 2" stroke="' + y2 + '" stroke-width="2.500" fill="none" stroke-linecap="round"/>') + '</svg>';
}
var crab = mate;

// ---------- Gọi máy chủ ----------
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function Err(m, c) { var e = new Error(m); e.code = c; return e; }
async function api(a, p, opt) {
  var r;
  if (DEMO) { await sleep(60); r = Demo.call({ t: S.token, a: a, p: JSON.parse(JSON.stringify(p || {})) }); }
  else for (var i = 0; ; i++) {
    var ab = new AbortController(), tm = setTimeout(function () { ab.abort(); }, 60000), net = false; r = null;
    try { var res = await fetch(CONFIG.apiUrl, { method: 'POST', body: JSON.stringify({ t: S.token, a: a, p: p || {} }), signal: ab.signal }); var tx = await res.text(); try { r = JSON.parse(tx); } catch (e) { } } catch (e) { net = true; } clearTimeout(tm);
    if (r && r.code !== 'BUSY') break;
    var safe = !Core.WRITES[a] || a === 'view' || a === 'submit' || a === 'draftSave' || a === 'login' || a === 'grade' || r && r.code === 'BUSY';
    if (i >= 3 || !safe || net && !navigator.onLine) { throw r ? Err(r.err, 'BUSY') : Err(net ? 'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.' : 'Máy chủ chưa trả lời đúng. Hãy thử lại sau ít phút.', 'NET'); }
    await sleep(900 * Math.pow(2, i) + Math.random() * 1500);
  }
  if (r.ok) return r.data;
  if (r.code === 'AUTH' && S.token) { logout(true); toast(r.err, 1); }
  if (r.code === 'MUSTCHANGE' && S.user) { S.user.mustChange = true; route(); }
  throw Err(r.err, r.code);
}
// Hàng chờ gửi: giữ lại khi mất mạng, tự gửi khi có mạng
var flushing = false;
function queue(a, p) { var q = store.get(ukey('ob')) || []; q.push({ a: a, p: p }); store.set(ukey('ob'), q.slice(-200)); return flush(); }
async function flush() {
  if (flushing || !S.token || S.user.role !== 'hs') return; flushing = true; var k = ukey('ob');
  try { for (;;) { var q = store.get(k) || []; if (!q.length) break; var j = q[0]; try { var r = await api(j.a, j.p); if (r.user) setUser(r.user); if (j.a === 'submit') { store.del(ukey('ex_' + j.p.id)); toast('Đã gửi bài làm đang chờ.'); } } catch (e) { if (e.code === 'NET' || e.code === 'BUSY' || e.code === 'AUTH' || e.code === 'MUSTCHANGE') break; if (j.a === 'submit') toast('Bài làm chưa nộp được: ' + e.message, 1); } q = store.get(k) || []; q.shift(); store.set(k, q); } } finally { flushing = false; }
}
window.addEventListener('online', function () { flush(); });
function setUser(u) { S.user = Object.assign(S.user || {}, u); store.set('sess', { token: S.token, user: S.user, cfg: S.cfg }); $$('[data-xp]').forEach(function (e) { e.textContent = S.user.xp; }); $$('[data-streak]').forEach(function (e) { e.textContent = streakNow(); }); }
function streakNow() { var u = S.user, n = Date.now(); return u.streakDay === Core.dayKey(n) || u.streakDay === Core.dayKey(n - 864e5) ? u.streak : 0; }
function logout(silent) { S.token = ''; S.user = null; S.pw = null; S.wait = 0; HS.home = null; store.del('sess'); location.hash = ''; route(); }

// ---------- Tệp và ảnh ----------
var fcache = {};
function fileUrl(id) {
  if (!fcache[id]) fcache[id] = (async function () {
    var c = null, key = 'https://tep.local/' + id; try { c = await caches.open('tanduc-tep'); var h = await c.match(key); if (h) return URL.createObjectURL(await h.blob()); } catch (e) { }
    var d = await api('file', { id: id }), b = b64blob(d.data, d.mime); if (c && !DEMO) try { await c.put(key, new Response(b)); } catch (e) { } return URL.createObjectURL(b);
  })().catch(function (e) { delete fcache[id]; throw e; }); return fcache[id];
}
function b64blob(b, m) { var s = atob(b), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return new Blob([a], { type: m }); }
function toB64(b) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result.split(',')[1]); }; r.onerror = no; r.readAsDataURL(b); }); }
async function shrink(b, max) {
  if (b.type === 'image/gif') return b; var u = URL.createObjectURL(b), im = new Image(); try { await new Promise(function (ok, no) { im.onload = ok; im.onerror = function () { no(Err('Không đọc được ảnh này. Hãy dùng ảnh JPG hoặc PNG.')); }; im.src = u; }); } finally { setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }
  var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)); if (k === 1 && b.size < 4e5 && /png|jpeg|webp/.test(b.type)) return b;
  var c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', .82); });
}
async function upload(blob, name, kind) { if (/^image\//.test(blob.type)) blob = await shrink(blob, 1600); if (blob.size > 10e6) throw Err('Tệp lớn hơn 10 MB.'); return api('upload', { kind: kind, name: name, mime: blob.type, data: await toB64(blob) }); }
// Gửi nhiều tệp cùng lúc: gộp thành gói, chạy 3 gói song song. each(i, tệp) được gọi khi từng tệp xong.
async function uploadAll(list, kind, each) {
  var q = list.map(function (x, i) { return i; }), err = null;
  async function prep(i) { var b = list[i].blob; if (/^image\//.test(b.type)) b = await shrink(b, 1200); if (b.size > 10e6) throw Err('Tệp lớn hơn 10 MB.'); return { kind: kind, name: list[i].name, mime: b.type, data: await toB64(b) }; }
  async function worker() {
    while (q.length) {
      var ids = [], fs = [], sz = 0, n = S.oldApi ? 1 : 8;
      while (q.length && ids.length < n && sz < 2.5e6) { var i = q.shift(); try { var f = await prep(i); ids.push(i); fs.push(f); sz += f.data.length; } catch (e) { err = err || e; } }
      if (!ids.length) continue;
      try { var r = S.oldApi ? [await api('upload', fs[0])] : (await api('uploadMany', { files: fs })).files; ids.forEach(function (k, j) { each(k, r[j]); }); }
      catch (e) { if (!S.oldApi && /không hợp lệ/.test(e.message)) { S.oldApi = true; q = ids.concat(q); } else err = err || e; }
    }
  }
  await Promise.all([worker(), worker(), worker()]); if (err) throw err;
}
function pick(accept, multi, cb, cap) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multi; if (cap) i.setAttribute('capture', 'environment'); i.style.display = 'none'; document.body.appendChild(i); i.onchange = function () { var f = Array.prototype.slice.call(i.files); i.remove(); if (f.length) cb(f); }; i.click(); }
var loaded = {};
function script(src) { return loaded[src] = loaded[src] || new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { delete loaded[src]; no(Err('Không tải được ' + src + '. Hãy kiểm tra mạng.', 'NET')); }; document.head.appendChild(s); }); }
function katexLib() { if (!loaded.kcss) { loaded.kcss = 1; document.head.appendChild(el('<link rel="stylesheet" href="vendor/katex/katex.min.css">')); } return script('vendor/katex/katex.min.js').then(function () { return script('vendor/katex/mhchem.min.js'); }); }
async function pdfLib() { if (!window._pdf) { window._pdf = await import(new URL('vendor/pdf/pdf.min.js', document.baseURI).href); window._pdf.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf/pdf.worker.min.js', document.baseURI).href; } return window._pdf; }

// ---------- Hiển thị nội dung ----------
function texHtml(x) { if (window.katex) try { return '<span class="tex" data-ok="1" data-t="' + esc(x) + '">' + katex.renderToString(x, { throwOnError: false, strict: false }) + '</span>'; } catch (e) { } return '<span class="tex" data-t="' + esc(x) + '">' + esc(x) + '</span>'; }
function md(t) {
  var keep = [], s = String(t || '');
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, '$$$1$$').replace(/(^|[^\\])\$([^$\n]*[^\\$\n])\$/g, function (_, p, x) { keep.push(texHtml(x)); return p + '\u0002' + (keep.length - 1) + '\u0003'; });
  s = esc(s.replace(/\\\$/g, '$')).replace(/\[(\/?)(b|i|u|sub|sup)\]/g, '<$1$2>').replace(/\[img:([\w-]+)\]/g, '<img data-file="$1" alt="Hình minh hoạ">').replace(/\[table\]([\s\S]*?)\[\/table\]\n?/g, function (_, x) { return '<table>' + x.trim().split('\n').map(function (r) { return '<tr>' + r.split('||').map(function (c) { return '<td>' + c.trim() + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; });
  return s.replace(/\u0002(\d+)\u0003/g, function (_, i) { return keep[i]; });
}
function hydrate(root) {
  root = root || document; var tx = $$('.tex:not([data-ok])', root); if (tx.length) katexLib().then(function () { tx.forEach(function (e) { e.dataset.ok = 1; try { katex.render(e.dataset.t, e, { throwOnError: false, strict: false }); } catch (x) { } }); }).catch(function () { });
  $$('img[data-file]:not([src])', root).forEach(function (im) { fileUrl(im.dataset.file).then(function (u) { im.src = u; im.onclick = function () { zoom(u); }; }).catch(function () { im.alt = 'Không tải được ảnh. Hãy kiểm tra mạng.'; }); }); return root;
}
function zoom(u) {
  var r = 0, z = 1, o = el('<div class="zoom" role="dialog" aria-label="Xem ảnh"><div class="v"><img src="' + u + '" alt="Ảnh phóng to"></div><div class="bar2"><button class="btn alt s" data-a="r">Xoay</button><button class="btn alt s" data-a="-">Nhỏ lại</button><button class="btn alt s" data-a="+">Phóng to</button><button class="btn s" data-a="x">Đóng</button></div></div>'), im = $('img', o);
  o.onclick = function (e) { var a = e.target.dataset.a; if (!a) return; if (a === 'x') return o.remove(); if (a === 'r') r += 90; if (a === '+') z = Math.min(4, z * 1.4); if (a === '-') z = Math.max(1, z / 1.4); im.style.maxWidth = z * 100 + '%'; im.style.width = z > 1 ? z * 100 + '%' : ''; im.style.transform = 'rotate(' + r + 'deg)'; }; $('#layer').appendChild(o);
}
function toast(m, bad) { var t = el('<div class="toast' + (bad ? ' bad' : '') + '">' + esc(m) + '</div>'); $('#toasts').appendChild(t); setTimeout(function () { t.remove(); }, bad ? 5500 : 3000); }
function fail(e) { if (e && e.code !== 'AUTH' && e.code !== 'MUSTCHANGE') toast(e.message || String(e), 1); if (!e || !e.code) console.error(e); }
function sheet(html, wide) {
  var prev = document.activeElement, o = el('<div class="ov"><div class="sheet' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div></div>'), h = { el: o, box: $('.sheet', o), close: function () { o.remove(); document.removeEventListener('keydown', k); if (h.onclose) h.onclose(); if (prev && prev.focus) prev.focus({ preventScroll: true }); } };
  function k(e) { if (e.key === 'Escape') h.close(); } document.addEventListener('keydown', k); o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-close]')) h.close(); }); $('#layer').appendChild(o); h.box.focus(); hydrate(o); return h;
}
function ask(title, text, yes, cls) { return new Promise(function (ok) { var v = false, h = sheet('<h2>' + esc(title) + '</h2><p class="pre">' + esc(text) + '</p><button class="btn w ' + (cls || '') + '" data-y>' + esc(yes) + '</button><button class="btn alt w" data-close>Để sau</button>'); h.onclose = function () { ok(v); }; $('[data-y]', h.el).onclick = function () { v = true; h.close(); }; }); }
async function busy(b, fn) { if (b.disabled) return; b.disabled = true; try { return await fn(); } catch (e) { fail(e); } finally { b.disabled = false; } }
var ac; function beep(ok) { if (store.get('mute')) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); (ok ? [660, 880] : [220, 180]).forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .11; o.type = ok ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .2); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .22); }); } catch (e) { } }

// ---------- Thời gian ----------
function two(n) { return ('0' + n).slice(-2); }
function dt(s, noTime) { if (!s) return ''; var d = new Date(s); return (noTime ? '' : two(d.getHours()) + ':' + two(d.getMinutes()) + ' ') + two(d.getDate()) + '/' + two(d.getMonth() + 1) + (d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : ''); }
function ago(s) { if (!s) return ''; var m = Math.round((Date.now() - Date.parse(s)) / 6e4); return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : m < 1440 ? Math.round(m / 60) + ' giờ trước' : m < 10080 ? Math.round(m / 1440) + ' ngày trước' : dt(s, 1); }
function dur(s) { return s < 60 ? Math.round(s) + ' giây' : s < 3600 ? Math.round(s / 60) + ' phút' : Math.floor(s / 3600) + ' giờ ' + Math.round(s % 3600 / 60) + ' phút'; }
function dueTag(s) { if (!s) return ''; var h = (Date.parse(s) - Date.now()) / 36e5; return h < 0 ? '<span class="tag">Hạn ' + dt(s) + '</span>' : '<span class="tag ' + (h < 48 ? 'sun' : '') + '">' + ic('clock').replace('class="ic"', 'width="15" height="15"') + 'Hạn ' + dt(s) + '</span>'; }
function vn(n) { return String(n).replace('.', ','); }
function ini(n) { var p = String(n).trim().split(/\s+/); return (p[p.length - 1] || '?')[0].toUpperCase(); }
function csvFile(name, rows) { var t = '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); if (/^[=+@]/.test(c)) c = "'" + c; return /[",\n;]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
function copy(t) { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast('Đã sao chép.'); }).catch(function () { sheet('<h2>Sao chép danh sách</h2><textarea rows="10" readonly>' + esc(t) + '</textarea><button class="btn w" data-close>Xong</button>'); }); }

// ---------- Câu hỏi ----------
function answered(q, a) { if (a == null) return false; if (q.type === 'essay') return !!((a.t || '').trim() || (a.f || []).length); if (q.type === 'tf') return q.opts.every(function (_, i) { return typeof a[i] === 'boolean'; }); if (q.type === 'match') return q.left.every(function (_, i) { return a[i]; }); if (q.type === 'order') return a.length === q.items.length; if (Array.isArray(a)) return a.length > 0; return String(a).trim() !== ''; }
/* q: câu đã bỏ đáp án (Core.pub) ; o: {ans, on(a), lock, full (câu có đáp án để hiện đúng/sai), noctx} */
function qView(q, o) {
  var a = o.ans, full = o.full, lock = o.lock || full, dis = lock ? ' disabled' : '', root = el('<div class="q">' + (q.ctx && !o.noctx ? '<div class="ctx md">' + md(q.ctx) + '</div>' : '') + '<div class="qt md">' + md(q.q) + '</div><div class="ans"></div></div>'), box = $('.ans', root);
  function set(v) { a = v; if (o.on) o.on(a); draw(); }
  function draw() {
    var h = '', T = q.type;
    if (T === 'mcq' || T === 'multi') h = (T === 'multi' ? '<p class="hint" style="margin-bottom:10px">Chọn tất cả các đáp án đúng.</p>' : '') + q.opts.map(function (x, i) { var sel = T === 'mcq' ? a === i : (a || []).indexOf(i) >= 0, k = full && (T === 'mcq' ? full.key === i : full.key.indexOf(i) >= 0); return '<button type="button" class="opt ' + (full ? (k ? 'good' : sel ? 'wrong' : '') : sel ? 'sel' : '') + '" data-i="' + i + '" aria-pressed="' + sel + '"' + dis + '><span class="l">' + LET[i] + '</span><span class="md">' + md(x) + '</span></button>'; }).join('');
    if (T === 'tf') h = q.opts.map(function (x, i) { var v = a ? a[i] : null, c = function (t) { if (full) return full.key[i] === t ? 'good' : v === t ? 'wrong' : ''; return v === t ? 'sel' : ''; }; return '<div class="tf"><span class="md"><b>' + LET[i].toLowerCase() + ')</b> ' + md(x) + '</span><button type="button" data-t="1" data-i="' + i + '" class="' + c(true) + '" aria-pressed="' + (v === true) + '"' + dis + '>Đúng</button><button type="button" data-t="0" data-i="' + i + '" class="' + c(false) + '" aria-pressed="' + (v === false) + '"' + dis + '>Sai</button></div>'; }).join('');
    if (T === 'short') { if (!$('input', box) || full) { var g = full && Core.gradeQ(full, a) === 1; h = '<input type="text" autocomplete="off" autocapitalize="off" placeholder="Nhập câu trả lời" aria-label="Câu trả lời" value="' + esc(a || '') + '"' + dis + (full ? ' style="border-color:var(--' + (g ? 'ok' : 'bad') + ')"' : '') + '>' + (full && !g ? '<p style="margin-top:10px">Đáp án đúng: <b>' + md(String(full.key).split('|')[0].trim()) + '</b></p>' : ''); } else return; }
    if (T === 'order') h = '<p class="hint" style="margin-bottom:10px">' + (full ? 'Số bên trái là thứ tự đúng.' : 'Bấm lần lượt theo thứ tự đúng. Bấm lại để bỏ chọn.') + '</p>' + (full ? full.items : q.items).map(function (x, i) { var p = (a || []).indexOf(x), k = full && (a || [])[i] === x; return '<button type="button" class="opt ' + (full ? (k ? 'good' : 'wrong') : p >= 0 ? 'sel' : '') + '" data-i="' + i + '"' + dis + '><span class="l">' + (full ? i + 1 : p >= 0 ? p + 1 : '') + '</span><span class="md">' + md(x) + '</span></button>'; }).join('');
    if (T === 'match') {
      var used = {}, m = q.left.map(function (_, i) { var v = (a || [])[i]; if (!v) return -1; for (var j = 0; j < q.right.length; j++) if (q.right[j] === v && !used[j]) { used[j] = 1; return j; } return -1; });
      if (full) h = q.left.map(function (x, i) { var v = (a || [])[i], g = v === full.pairs[i][1]; return '<div class="opt ' + (g ? 'good' : 'wrong') + '"><span class="l">' + (i + 1) + '</span><span class="md">' + md(x) + ' → <b>' + md(full.pairs[i][1]) + '</b>' + (g ? '' : '<br><span class="sm">Em chọn: ' + (v ? md(v) : 'chưa ghép') + '</span>') + '</span></div>'; }).join('');
      else h = '<p class="hint" style="margin-bottom:10px">Bấm một ô bên trái, rồi bấm ô phù hợp bên phải.</p><div class="mt">' + q.left.map(function (x, i) { var y = q.right[i]; return '<button type="button" class="opt ' + (root._l === i || m[i] >= 0 ? 'sel' : '') + '"' + (root._l === i ? ' style="outline:3px solid var(--blue-m)"' : '') + ' data-l="' + i + '"' + dis + '><span class="l">' + (i + 1) + '</span><span class="md">' + md(x) + '</span></button><button type="button" class="opt ' + (used[i] ? 'sel' : '') + '" data-r="' + i + '"' + dis + '><span class="l">' + (used[i] ? m.indexOf(i) + 1 : '') + '</span><span class="md">' + md(y) + '</span></button>'; }).join('') + '</div>';
    }
    if (T === 'essay') {
      var v0 = a || {}; if (lock) h = '<div class="card pre">' + (esc(v0.t) || '<span class="mute">Không có phần chữ.</span>') + '</div>' + ((v0.f || []).length ? '<div class="ph" style="margin-top:12px">' + v0.f.map(function (f) { return '<span class="im"><img data-file="' + esc(f) + '" alt="Ảnh bài làm"></span>'; }).join('') + '</div>' : '');
      else { var ta = $('textarea', box); if (ta) { var ph = $('.ph', box); ph.innerHTML = photos(v0.f); hydrate(ph); return; } h = '<textarea rows="8" placeholder="Viết bài làm ở đây, hoặc chụp ảnh bài làm trên giấy" aria-label="Bài làm">' + esc(v0.t || '') + '</textarea><div class="row wrap" style="margin:12px 0"><button type="button" class="btn alt s" data-cam>' + ic('cam') + 'Chụp ảnh</button><button type="button" class="btn alt s" data-pic>' + ic('up') + 'Chọn ảnh có sẵn</button></div><div class="ph">' + photos(v0.f) + '</div>'; }
    }
    box.innerHTML = h; hydrate(box);
    var inp = $('input[type=text]', box); if (inp && !lock) inp.oninput = function () { a = inp.value; if (o.on) o.on(a); }; var t = $('textarea', box); if (t) t.oninput = function () { a = Object.assign({ f: [] }, a, { t: t.value }); if (o.on) o.on(a); };
  }
  function photos(f) { return (f || []).map(function (x, i) { return '<span class="im"><img data-file="' + esc(x) + '" alt="Ảnh bài làm ' + (i + 1) + '"><button type="button" class="x" data-del="' + i + '" aria-label="Xoá ảnh">×</button></span>'; }).join(''); }
  async function addPics(fs) { for (var i = 0; i < fs.length; i++) { if (((a || {}).f || []).length >= 8) { toast('Mỗi câu tối đa 8 ảnh.', 1); break; } toast('Đang tải ảnh lên…'); try { var r = await upload(fs[i], 'bai-lam.jpg', 'bailam'); set(Object.assign({ t: '' }, a, { f: ((a || {}).f || []).concat([r.id]) })); } catch (e) { fail(e); } } }
  box.addEventListener('click', function (e) {
    if (lock) return; var b = e.target.closest('button'); if (!b) return; var i = +b.dataset.i;
    if (b.dataset.cam !== undefined) return pick('image/*', false, addPics, true); if (b.dataset.pic !== undefined) return pick('image/*', true, addPics); if (b.dataset.del) { var f = a.f.slice(); f.splice(+b.dataset.del, 1); return set(Object.assign({}, a, { f: f })); }
    if (q.type === 'mcq') set(i); if (q.type === 'multi') { var m = (a || []).slice(), k = m.indexOf(i); if (k >= 0) m.splice(k, 1); else m.push(i); set(m.sort()); }
    if (q.type === 'tf') { var t = q.opts.map(function (_, j) { return a ? a[j] : null; }); t[i] = b.dataset.t === '1'; set(t); }
    if (q.type === 'order') { var r = (a || []).slice(), x = q.items[i], p = r.indexOf(x); if (p >= 0) r.splice(p, 1); else r.push(x); set(r); }
    if (q.type === 'match') { if (b.dataset.l) { i = +b.dataset.l; root._l = i; var c = q.left.map(function (_, j) { return a ? a[j] || null : null; }); c[i] = null; set(c); } else if (root._l != null) { var v = q.right[+b.dataset.r], n = q.left.map(function (_, j) { return a ? a[j] || null : null; }), cnt = q.right.filter(function (z) { return z === v; }).length, us = n.map(function (z, j) { return z === v ? j : -1; }).filter(function (j) { return j >= 0; }); if (us.length >= cnt) n[us[0]] = null; n[root._l] = v; root._l = null; var nx = n.indexOf(null); if (nx >= 0) root._l = nx; set(n); } else toast('Hãy bấm một ô bên trái trước.'); }
  });
  if (q.type === 'match' && !lock) { var f0 = q.left.findIndex(function (_, j) { return !(a || [])[j]; }); root._l = f0 >= 0 ? f0 : null; }
  draw(); hydrate(root); return root;
}
