/* ĐỌC WORD / PDF / VĂN BẢN -> CÂU HỎI. Kết quả là chữ có mã [b] [i] [u] [sub] [sup] [img:..] [table] và công thức $...$ */
var DocImport = (function () {
  'use strict';
  var U = 1, C = 2, B = 4, I = 8, SUB = 16, SUP = 32;
  function L(s, f) { this.s = s || ''; this.f = f || []; if (!f) for (var i = 0; i < this.s.length; i++) this.f.push(0); }
  L.prototype.sub = function (a, b) { return new L(this.s.slice(a, b), this.f.slice(a, b)); };
  L.prototype.trim = function () { var a = /^\s*/.exec(this.s)[0].length, b = this.s.replace(/\s+$/, '').length; return this.sub(a, Math.max(a, b)); };
  L.prototype.add = function (s, f) { for (var i = 0; i < s.length; i++) this.f.push(f || 0); this.s += s; return this; };
  // che công thức và ảnh để không nhận nhầm "A." bên trong
  function mask(s) { return s.replace(/(^|[^\\])\$[^$\n]*[^\\$]\$|\[img:[^\]]+\]|\[table\][\s\S]*?\[\/table\]/g, function (m) { return m.replace(/[\s\S]/g, '\uFFFC'); }); }
  var TAGS = [[B, 'b'], [I, 'i'], [U, 'u'], [SUB, 'sub'], [SUP, 'sup']];
  function markup(l, drop) {
    var out = '', open = [], cur = 0, i, k; drop = (drop || 0) | C;
    function close(to) { while (open.length > to) out += '[/' + open.pop()[1] + ']'; }
    for (i = 0; i <= l.s.length; i++) {
      var f = i < l.s.length ? l.f[i] & ~drop : 0;
      if (i < l.s.length && /\s/.test(l.s[i]) && open.length) { var nx = i; while (nx < l.s.length && /\s/.test(l.s[nx])) nx++; if (nx < l.s.length && (l.f[nx] & ~drop) === cur) f = cur; else f = 0; }
      if (f !== cur) { for (k = 0; k < open.length; k++) if (!(f & open[k][0])) break; close(k); TAGS.forEach(function (t) { if ((f & t[0]) && !open.some(function (o) { return o[0] === t[0]; })) { open.push(t); out += '[' + t[1] + ']'; } }); cur = f; }
      if (i < l.s.length) out += l.s[i];
    }
    return out.replace(/^\n+|\s+$/g, '');
  }

  // ---------- Công thức Word (OMML) -> LaTeX ----------
  var FN = /^(sin|cos|tan|cot|log|ln|lim|max|min|exp|arcsin|arccos|arctan)$/;
  function kids(n, name) { var a = []; for (var c = n && n.firstElementChild; c; c = c.nextElementSibling) if (!name || c.localName === name) a.push(c); return a; }
  function kid(n, name) { return kids(n, name)[0]; }
  function val(n, name) { var c = kid(n, name); return c ? c.getAttribute('m:val') || c.getAttribute('w:val') || '' : null; }
  function tx(s) {
    if (/[À-ỹ]/.test(s) || /[A-Za-z]{2,}\s+[A-Za-z]/.test(s)) return '\\text{' + s.replace(/[{}\\$]/g, '') + '}';
    return s.replace(/\\/g, '\\backslash ').replace(/([%#&_{}$])/g, '\\$1').replace(/∞/g, '\\infty ').replace(/→/g, '\\to ').replace(/⇒/g, '\\Rightarrow ').replace(/⇔/g, '\\Leftrightarrow ').replace(/≤/g, '\\le ').replace(/≥/g, '\\ge ').replace(/≠/g, '\\ne ').replace(/∈/g, '\\in ').replace(/∉/g, '\\notin ').replace(/⊂/g, '\\subset ').replace(/∪/g, '\\cup ').replace(/∩/g, '\\cap ').replace(/∅/g, '\\varnothing ').replace(/∀/g, '\\forall ').replace(/∃/g, '\\exists ').replace(/±/g, '\\pm ').replace(/[·⋅]/g, '\\cdot ').replace(/×/g, '\\times ').replace(/÷/g, '\\div ').replace(/°/g, '^{\\circ}').replace(/π/g, '\\pi ').replace(/\u00a0/g, '\\ ');
  }
  function om(n) { return kids(n).map(om1).join(''); }
  function g(n, k) { return '{' + om(kid(n, k)) + '}'; }
  function dl(c) { return c === '' ? '.' : { '{': '\\{', '}': '\\}', '|': '|', '‖': '\\|', '⌊': '\\lfloor', '⌋': '\\rfloor', '⟨': '\\langle', '⟩': '\\rangle' }[c] || c; }
  function om1(n) {
    var p, t, a;
    switch (n.localName) {
      case 'r': t = kids(n, 't').map(function (x) { return x.textContent; }).join(''); p = kid(n, 'rPr'); if (FN.test(t.trim())) return '\\' + t.trim() + ' '; return p && kid(p, 'nor') ? '\\text{' + t.replace(/[{}\\$]/g, '') + '}' : tx(t);
      case 'f': p = kid(n, 'fPr'); t = p && val(p, 'type'); return t === 'noBar' ? '\\genfrac{}{}{0pt}{}' + g(n, 'num') + g(n, 'den') : '\\frac' + g(n, 'num') + g(n, 'den');
      case 'sSup': return g(n, 'e') + '^' + g(n, 'sup'); case 'sSub': return g(n, 'e') + '_' + g(n, 'sub');
      case 'sSubSup': return g(n, 'e') + '_' + g(n, 'sub') + '^' + g(n, 'sup'); case 'sPre': return '{}_' + g(n, 'sub') + '^' + g(n, 'sup') + g(n, 'e');
      case 'rad': t = om(kid(n, 'deg')); return '\\sqrt' + (t ? '[' + t + ']' : '') + g(n, 'e');
      case 'd': p = kid(n, 'dPr'); a = p ? [val(p, 'begChr'), val(p, 'endChr'), val(p, 'sepChr')] : [null, null, null]; t = kids(n, 'e').map(om).join(a[2] === null ? '|' : a[2]); return '\\left' + dl(a[0] === null ? '(' : a[0]) + t + '\\right' + dl(a[1] === null ? ')' : a[1]);
      case 'nary': p = kid(n, 'naryPr'); t = p && val(p, 'chr'); t = { '∑': '\\sum', '∏': '\\prod', '∬': '\\iint', '∮': '\\oint', '⋃': '\\bigcup', '⋂': '\\bigcap' }[t] || '\\int'; return t + (om(kid(n, 'sub')) ? '_' + g(n, 'sub') : '') + (om(kid(n, 'sup')) ? '^' + g(n, 'sup') : '') + g(n, 'e');
      case 'func': return om(kid(n, 'fName')) + g(n, 'e'); case 'limLow': return '\\underset' + g(n, 'lim') + '{' + om(kid(n, 'e')).trim() + '}'; case 'limUpp': return '\\overset' + g(n, 'lim') + g(n, 'e');
      case 'acc': p = kid(n, 'accPr'); t = p && val(p, 'chr'); return ({ '\u20d7': '\\overrightarrow', '→': '\\overrightarrow', '\u0304': '\\overline', '\u0305': '\\overline', '¯': '\\overline', '\u0303': '\\tilde', '\u0307': '\\dot', '\u0302': '\\widehat' }[t] || '\\widehat') + g(n, 'e');
      case 'bar': p = kid(n, 'barPr'); return (p && val(p, 'pos') === 'bot' ? '\\underline' : '\\overline') + g(n, 'e');
      case 'groupChr': p = kid(n, 'groupChrPr'); t = p && val(p, 'chr'); return (t === '→' ? '\\overrightarrow' : '\\underbrace') + g(n, 'e');
      case 'm': return '\\begin{matrix}' + kids(n, 'mr').map(function (r) { return kids(r, 'e').map(om).join('&'); }).join('\\\\') + '\\end{matrix}';
      case 'eqArr': return '\\begin{array}{l}' + kids(n, 'e').map(function (e) { return om(e).replace(/\\&/g, ''); }).join('\\\\') + '\\end{array}';
      default: return /Pr$/.test(n.localName) ? '' : om(n);
    }
  }

  // ---------- DOCX ----------
  function xml(s) { return new DOMParser().parseFromString(s, 'application/xml'); }
  function roman(n) { var r = '', m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; m.forEach(function (x) { while (n >= x[0]) { r += x[1]; n -= x[0]; } }); return r; }
  function fmtNum(n, f) { if (f === 'upperLetter' || f === 'lowerLetter') { var c = String.fromCharCode(65 + (n - 1) % 26); return f === 'upperLetter' ? c : c.toLowerCase(); } if (f === 'upperRoman') return roman(n); if (f === 'lowerRoman') return roman(n).toLowerCase(); return String(n); }
  async function fromDocx(buf) {
    var zip = await JSZip.loadAsync(buf), warn = [], images = {}, lines = [], get = async function (p) { var f = zip.file(p); return f ? xml(await f.async('string')) : null; };
    var doc = await get('word/document.xml'); if (!doc) throw new Error('Tệp Word không đọc được. Hãy lưu lại dạng .docx rồi thử lại.');
    var rel = {}, rd = await get('word/_rels/document.xml.rels'); if (rd) Array.prototype.forEach.call(rd.getElementsByTagName('Relationship'), function (r) { rel[r.getAttribute('Id')] = r.getAttribute('Target'); });
    var absn = {}, nums = {}, nd = await get('word/numbering.xml'), cnt = {};
    if (nd) { kids(nd.documentElement, 'abstractNum').forEach(function (a) { var o = {}; kids(a, 'lvl').forEach(function (l) { o[l.getAttribute('w:ilvl')] = { f: val(l, 'numFmt'), t: val(l, 'lvlText') || '', s: +(val(l, 'start') || 1), b: !!(kid(l, 'rPr') && kid(kid(l, 'rPr'), 'b')) }; }); absn[a.getAttribute('w:abstractNumId')] = o; });
      kids(nd.documentElement, 'num').forEach(function (n) { var id = n.getAttribute('w:numId'); nums[id] = { a: val(n, 'abstractNumId'), o: {} }; kids(n, 'lvlOverride').forEach(function (v) { var s = val(v, 'startOverride'); if (s) nums[id].o[v.getAttribute('w:ilvl')] = +s; }); }); }
    var byPath = {}, nImg = 0, bad = 0, jobs = [];
    function img(id) { var t = rel[id]; if (!t) return ''; var p = t.charAt(0) === '/' ? t.slice(1) : 'word/' + t.replace(/^\.\//, ''), ext = (/\.(\w+)$/.exec(p) || [])[1] || ''; ext = ext.toLowerCase(); if (!/^(png|jpe?g|gif|webp)$/.test(ext)) { bad++; return ' [?] '; } if (byPath[p]) return '[img:' + byPath[p] + ']'; var key = 'tmp' + (++nImg), f = zip.file(p); if (!f) return ''; byPath[p] = key; jobs.push(f.async('blob').then(function (b) { images[key] = new Blob([b], { type: 'image/' + ext.replace('jpg', 'jpeg') }); })); return '[img:' + key + ']'; }
    function on(p, n) { var c = kid(p, n); if (!c) return false; var v = c.getAttribute('w:val'); return v !== '0' && v !== 'false' && v !== 'none'; }
    function runFlags(r) { var p = kid(r, 'rPr'), f = 0, v; if (!p) return 0; if (on(p, 'b')) f |= B; if (on(p, 'i')) f |= I; if (kid(p, 'u') && on(p, 'u')) f |= U; if (kid(p, 'highlight') && on(p, 'highlight')) f |= C;
      v = val(p, 'color'); if (v && /^[0-9a-f]{6}$/i.test(v)) { var R = parseInt(v.slice(0, 2), 16), G = parseInt(v.slice(2, 4), 16), Bl = parseInt(v.slice(4), 16); if (R > 170 && G < 110 && Bl < 110) f |= C; }
      v = val(p, 'vertAlign'); if (v === 'subscript') f |= SUB; if (v === 'superscript') f |= SUP; return f; }
    function walk(n, st) {
      kids(n).forEach(function (c) {
        var t = c.localName, i;
        if (t === 'r') { var f = runFlags(c); kids(c).forEach(function (x) { var q = x.localName; if (q === 't') st.cur.add(x.textContent.replace(/\$/g, '\\$'), f); else if (q === 'tab') st.cur.add('\t', 0); else if (q === 'br' || q === 'cr') { if (x.getAttribute('w:type') !== 'page') st.nl(); } else if (q === 'noBreakHyphen') st.cur.add('-', f); else walk1(x, st); }); }
        else if (t === 'oMathPara') kids(c, 'oMath').forEach(function (m) { st.cur.add('$' + om(m).trim().replace(/\n/g, ' ') + '$', 0); });
        else if (t === 'oMath') { i = om(c).trim(); if (i) st.cur.add('$' + i + '$', 0); }
        else if (t === 'pPr' || t === 'del' || t === 'moveFrom') return; else if (/^(hyperlink|ins|moveTo|smartTag|sdt|sdtContent|fldSimple)$/.test(t)) walk(c, st); else walk1(c, st);
      });
    }
    function walk1(x, st) {
      if (x.localName === 'AlternateContent') { var ch = kid(x, 'Choice'); if (ch) kids(ch).forEach(function (y) { walk1(y, st); }); return; }
      if (x.localName === 'object' && x.innerHTML.indexOf('Equation') >= 0) { bad++; st.cur.add(' [?] ', 0); return; }
      if (!/^(drawing|pict|object)$/.test(x.localName)) return;
      var b = x.getElementsByTagName('a:blip'), v = x.getElementsByTagName('v:imagedata'), i;
      for (i = 0; i < b.length; i++) st.cur.add(img(b[i].getAttribute('r:embed')), 0); for (i = 0; i < v.length; i++) st.cur.add(img(v[i].getAttribute('r:id')), 0);
    }
    function para(p) {
      var out = [new L('')], st = { get cur() { return out[out.length - 1]; }, nl: function () { out.push(new L('')); } }, pp = kid(p, 'pPr'), np = pp && kid(pp, 'numPr');
      walk(p, st);
      if (np) { var id = val(np, 'numId'), lv = +(val(np, 'ilvl') || 0), nm = nums[id], ab = nm && absn[nm.a], d = ab && ab[lv];
        if (d && d.f !== 'bullet' && d.f !== 'none' && out.some(function (o) { return o.s.trim(); })) { var key = nm.a, k = cnt[key] = cnt[key] || {}; if (nm.o[lv] != null && !nm.used) { delete k[lv]; nm.used = 1; k[lv] = nm.o[lv] - 1; } k[lv] = k[lv] == null ? d.s : k[lv] + 1; Object.keys(k).forEach(function (x) { if (+x > lv) delete k[x]; });
          var lab = d.t.replace(/%(\d)/g, function (_, z) { var q = ab[z - 1] || d; return fmtNum(k[z - 1] || q.s, q.f); }), fl = 0, rp = kid(pp, 'rPr'); if (rp) { var fake = p.ownerDocument.createElementNS(p.namespaceURI, 'w:r'); fake.appendChild(rp.cloneNode(true)); fl = runFlags(fake); }
          var pre = new L(''); pre.add(lab, fl); pre.add(' ', 0); out[0] = new L(pre.s + out[0].s, pre.f.concat(out[0].f)); }
        else if (d && d.f === 'bullet') { var q = new L('• '); out[0] = new L(q.s + out[0].s, q.f.concat(out[0].f)); } }
      return out;
    }
    function table(t) {
      var rows = kids(t, 'tr').map(function (r) { return kids(r, 'tc').map(function (c) { return block(c); }); }), txt = rows.map(function (r) { return r.map(function (c) { return c.map(function (l) { return l.s.trim(); }).join(' ').trim(); }); });
      var flat = [].concat.apply([], txt), ne = flat.filter(Boolean);
      // bảng đáp án
      var pairs = [], i, j; ne.forEach(function (x) { var m = /^(?:Câu\s*)?(\d{1,3})\s*[.\-:)]?\s*([A-D]|[ĐS]{4})$/i.exec(x); if (m) pairs.push(m[1] + '.' + m[2].toUpperCase()); });
      if (pairs.length < 2) { pairs = []; for (i = 0; i + 1 < txt.length; i++) for (j = 0; j < txt[i].length; j++) { var a = (/^(?:câu\s*)?(\d{1,3})[.:]?$/i.exec(txt[i][j]) || [])[1], b = txt[i + 1][j] || ''; if (a && /^([A-D](\s*,\s*[A-D])*|[ĐSđs]{4}|-?\d+([.,]\d+)?)$/.test(b) && (/đáp|đ\/?a|^$|câu/i.test(txt[i + 1][0]) || /^[A-DĐS]/.test(b))) pairs.push(a + '.' + b); }
        if (pairs.length < 2) { pairs = []; txt.forEach(function (r) { for (j = 0; j + 1 < r.length; j += 2) { var m = /^(?:câu\s*)?(\d{1,3})[.:]?$/i.exec(r[j]); if (m && /^([A-D]|[ĐSđs]{4})$/.test(r[j + 1])) pairs.push(m[1] + '.' + r[j + 1]); } }); } }
      if (pairs.length >= 2) { var kl = new L(pairs.join('   ')); kl.key = true; return [kl]; }
      if (flat.some(function (x) { return /^(Câu|Question)\s*\d+/i.test(x); }) || ne.filter(function (x) { return /^[A-D]\s*[.)]/.test(x); }).length >= 2 || rows.length === 1 && rows[0].length === 1) return [].concat.apply([], [].concat.apply([], rows));
      if (!ne.length) return [];
      return [new L('[table]' + txt.map(function (r) { return r.join(' || '); }).join('\n') + '[/table]')];
    }
    function block(n) { var o = []; kids(n).forEach(function (c) { if (c.localName === 'p') o = o.concat(para(c)); else if (c.localName === 'tbl') o = o.concat(table(c)); else if (c.localName === 'sdt') o = o.concat(block(kid(c, 'sdtContent'))); }); return o; }
    lines = block(kid(doc.documentElement, 'body')); await Promise.all(jobs);
    if (bad) warn.push('Có ' + bad + ' công thức MathType hoặc hình vẽ dạng cũ không đọc được (hiện thành [?]). Trong Word, hãy chuyển sang công thức có sẵn của Word (MathType > Convert Equations > OMML) hoặc dán lại thành ảnh PNG, rồi tải lên lại.');
    return { lines: lines, images: images, warn: warn };
  }

  // ---------- PDF ----------
  function lowStart(s) { var c = s.trim().charAt(0); return /[(,;]/.test(c) || c !== c.toUpperCase(); }
  async function fromPdf(buf, lib) {
    var pdf = await lib.getDocument({ data: buf }).promise, lines = [], chars = 0;
    for (var p = 1; p <= Math.min(pdf.numPages, 60); p++) {
      var pg = await pdf.getPage(p), tc = await pg.getTextContent(), it = tc.items.filter(function (x) { return x.str !== ''; }).map(function (x) { return { s: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h: x.height || 10 }; }), rows = [];
      it.forEach(function (x) { var r = rows.find(function (q) { return Math.abs(q.y - x.y) < Math.max(3, x.h * 0.35); }); if (!r) rows.push(r = { y: x.y, it: [] }); r.it.push(x); });
      rows.sort(function (a, b) { return b.y - a.y; }).forEach(function (r) { var s = '', e = null; r.it.sort(function (a, b) { return a.x - b.x; }).forEach(function (x) { if (e !== null) { var gap = x.x - e; if (gap > x.h * 1.5) s += '\t'; else if (gap > x.h * 0.18 && !/\s$/.test(s) && !/^\s/.test(x.s)) s += ' '; } s += x.s; e = x.x + x.w; }); s = s.normalize('NFC').replace(/\s+$/, ''); if (/^\s*(Trang\s*)?\d+(\s*\/\s*\d+)?\s*$/i.test(s)) return; chars += s.trim().length; if (s.trim()) lines.push(new L(s.replace(/\$/g, '\\$'))); });
    }
    // nối dòng bị ngắt
    var out = []; lines.forEach(function (l) { var pr = out[out.length - 1]; if (pr && pr.s.length > 60 && lowStart(l.s) && !/^\s*[a-h]\s*[).]/.test(l.s) && !/[.?:!]\s*$/.test(pr.s)) pr.add(' ' + l.s.trim(), 0); else out.push(l); });
    return { lines: out, images: {}, warn: chars < 40 ? ['Tệp PDF này là ảnh quét nên không đọc được chữ. Bạn vẫn có thể đính kèm để học sinh xem, còn câu hỏi thì cần tệp Word hoặc nhập tay.'] : ['Tệp PDF không giữ được gạch chân, màu chữ và công thức. Hãy xem lại kĩ đáp án và các công thức; nếu có tệp Word thì nên dùng Word.'] };
  }
  function fromText(t) {
    var a = [], re = /\[(\/?)(b|i|u)\]|([\s\S])/g; String(t).replace(/\r/g, '').split('\n').forEach(function (row) { var l = new L(''), m, f = 0; re.lastIndex = 0; while ((m = re.exec(row))) { if (m[2]) { var bit = { b: B, i: I, u: U }[m[2]]; f = m[1] ? f & ~bit : f | bit; } else l.add(m[3], f); } a.push(l); });
    return { lines: a, images: {}, warn: [] };
  }

  // ---------- Nhận dạng câu hỏi ----------
  var ST = { tf: /đúng\s*[-\/,–]?\s*(hay|hoặc)?\s*sai|true\s*\/?\s*false/i, short: /trả lời ngắn|điền (từ|khuyết|vào|số)|short answer/i, essay: /tự luận|bài tập viết|writing/i, match: /ghép (đôi|nối|cột)|nối (cột|ý)|matching/i, order: /sắp xếp/i, mcq: /trắc nghiệm|nhiều (lựa chọn|phương án)|chọn (đáp án|phương án|câu trả lời)|multiple choice/i, theory: /lý thuyết|lí thuyết|kiến thức (cần nhớ|trọng tâm|cơ bản)|tóm tắt/i };
  function section(s) {
    if (s.length > 170) return null; if (/^\s*[\-–—*]*\s*(bảng\s*)?(đáp án|hướng dẫn chấm)(\s*(chi tiết|và (thang điểm|hướng dẫn chấm|lời giải)|tham khảo))?\s*[\-–—*]*\s*$/i.test(s)) return 'key'; var h = /^\s*(PHẦN|Phần|Part|PART|[IVX]{1,4}\s*[.\-:)\/]|[A-H]\s*[.\-:)\/]|[1-9]\s*[.)\/]\s*(?=(trắc|tự|phần|câu hỏi|bài tập))|Dạng)/i.test(s), t = s.trim(), up = t === t.toUpperCase() && /[A-ZÀ-Ỹ]{4}/.test(t);
    if (!h && !up && !/^(trắc nghiệm|tự luận|câu hỏi|bài tập)/i.test(t)) return null; if (/[?]\s*$/.test(t)) return null;
    if (/(đáp án|hướng dẫn chấm|lời giải)/i.test(t) && !/chọn|mỗi câu/i.test(t)) return 'key';
    var k = ['tf', 'short', 'match', 'order', 'essay', 'mcq', 'theory']; for (var i = 0; i < k.length; i++) if (ST[k[i]].test(t)) return k[i]; return /^\s*(PHẦN|Phần|Part)\s*([IVX]+|\d+)/i.test(t) && t.length < 40 ? 'any' : null;
  }
  var RQ = /^\s*(?:Câu(?:\s*hỏi)?|Question|Bài(?:\s*tập)?)\s*(\d{1,3})\s*(?:[.:)\-–]|(?=\s|\())\s*/i, RN = /^\s*(\d{1,3})\s*[.)]\s*(?=\S)/, RC = /^\s*(?:Câu(?:\s*hỏi)?|Question)\s*\d{1,3}/i;
  var RK = /^\s*(?:=+>?\s*)?(?:Đáp án(?:\s*đúng)?|Đáp số|ĐA|Đ\/A|ĐS|Answer|Key|Trả lời)\s*(?:là)?\s*[:.]\s*/i, RE = /^\s*(?:Lời giải(?:\s*chi tiết)?|Hướng dẫn(?:\s*(?:giải|chấm|trả lời))?|Giải thích|Gợi ý(?:\s*trả lời)?|HDG|HD|Giải|Explanation)\s*(?:[:.]\s*|$)/i;
  var RCTX = /(?:đọc|dựa vào|sử dụng|quan sát|cho|xét|read|trả lời|dùng cho)[\s\S]*?(?:câu(?:\s*hỏi)?|questions?|từ)\s*(?:số\s*)?(\d{1,3})\s*(?:đến|tới|–|-|to|và|,)\s*(?:câu\s*)?(\d{1,3})/i;
  function tfVal(s) { s = s.trim().toLowerCase(); return /^(đ|đúng|t|true)$/.test(s) ? true : /^(s|sai|f|false)$/.test(s) ? false : null; }
  function tfKey(s) {
    var t = s.replace(/[\s.,;\-–:|()\/]/g, ''), m, a = [], re = /([a-h])\s*[).:\-–]?\s*(đúng|sai|đ|s)(?![a-zà-ỹ])/gi;
    if (/^[ĐS]{2,8}$/i.test(t)) return t.toUpperCase().split('').map(function (x) { return x === 'Đ'; });
    while ((m = re.exec(s))) a[m[1].toLowerCase().charCodeAt(0) - 97] = tfVal(m[2]); if (a.length > 1) return a;
    m = s.match(/đúng|sai/gi); return m && m.length > 1 && !s.replace(/đúng|sai|[\s,;.\-–]/gi, '') ? m.map(tfVal) : null;
  }
  function letters(s) { var m = /^\s*(?:Chọn\s*)?([A-H](?:\s*[,;&]\s*[A-H]|\s+và\s+[A-H])*)\s*(?:[.:)]|$)/.exec(s); return m ? m[1].match(/[A-H]/g).map(function (c) { return c.charCodeAt(0) - 65; }) : null; }
  function share(l, bit) { var n = 0, t = 0; for (var i = 0; i < l.s.length; i++) if (/\S/.test(l.s[i])) { t++; if (l.f[i] & bit) n++; } return t ? n / t : 0; }
  // tách "A. ... B. ... C. ..." trong một dòng
  function splitOpts(l, next, lower) {
    var m = mask(l.s), base = lower ? 97 : 65, pos = [], want = next, re, x, from = 0;
    for (;;) { re = new RegExp('(^|\\s|\\*)(\\*?)' + String.fromCharCode(base + want) + '\\s*[.)' + (lower ? '' : ':') + ']', 'g'); re.lastIndex = Math.max(0, from - 1); x = re.exec(m); if (!x) break; var st = x.index + (x[1] === '*' ? 0 : x[1].length); pos.push({ a: st, lab: x.index + x[0].length, star: x[0].indexOf('*') >= 0, i: want }); from = x.index + x[0].length; want++; if (want > 7) break; }
    return pos.map(function (p, k) { var e = k + 1 < pos.length ? pos[k + 1].a : l.s.length; return { i: p.i, lab: l.sub(p.a, p.lab), t: l.sub(p.lab, e).trim(), star: p.star, start: p.a }; });
  }
  function parse(src) {
    var lines = src.lines.filter(function (l) { return l.s.trim(); }), useN = lines.filter(function (l) { return RC.test(l.s); }).length < 2, qs = [], sec = 'any', secNo = 0, cur = null, mode = 'theory', theory = [], ctx = null, ctxs = [], keys = [], keySec = 0, warn = src.warn.slice(), kq = null, title = '', sawQ = false;
    function qStart(l) { var m = RQ.exec(l.s); if (m && /^\s*bài/i.test(m[0]) && !(sec === 'essay' || useN && sawQ && sec !== 'theory')) m = null; if (!m && useN && sec !== 'theory') { var n = RN.exec(l.s); if (n && (+n[1] === (cur && !cur.closed ? cur.n + 1 : 1) || +n[1] === 1 || cur && +n[1] === cur.n + 1)) m = n; } return m; }
    lines.forEach(function (l) {
      var s = l.s, sc = section(s), m;
      if (l.key) { s.replace(/(\d+)\.(\S+)/g, function (_, n, v) { keys.push({ sec: mode === 'key' ? keySec : null, n: +n, v: v }); }); return; }
      if (sc && !(cur && mode === 'opts' && /^\s*[A-H]\s*[.)]/.test(s) && !(s === s.toUpperCase())) ) {
        if (sc === 'key') { mode = 'key'; keySec = 0; kq = null; return; }
        if (mode === 'key') { keySec++; kq = null; return; }
        if (sc === 'theory') { sec = 'theory'; mode = 'theory'; theory.push(l); cur = null; return; }
        sec = sc; secNo++; cur = null; mode = 'sec'; return;
      }
      if (mode === 'key') { // phần đáp án cuối tài liệu
        m = /^\s*(?:Câu|Bài)?\s*(\d{1,3})\s*[.:)\-–]?\s*(.*)$/i.exec(s);
        if (m && m[2] && !/^\d/.test(m[2])) { var many = s.match(/(\d{1,3})\s*[.\-:)]?\s*[A-D](?![\wÀ-ỹ])/g); if (many && many.length > 1) { many.forEach(function (x) { var y = /(\d+)\D*([A-D])$/.exec(x); keys.push({ sec: keySec, n: +y[1], v: y[2] }); }); kq = null; } else { kq = { sec: keySec, n: +m[1], v: m[2].replace(RK, ''), l: l.sub(s.length - m[2].length), more: [] }; keys.push(kq); } }
        else if (m && m[2]) { s.replace(/(\d{1,3})\s*[.\-:)]\s*(\S+)/g, function (_, n, v) { keys.push({ sec: keySec, n: +n, v: v }); }); }
        else if (kq) kq.more.push(l); return;
      }
      m = qStart(l);
      if (m) {
        sawQ = true; if (sec === 'theory') { sec = 'any'; secNo++; } if (cur && +m[1] <= cur.n && sec === 'any') secNo++;
        cur = { n: +m[1], sec: sec, no: secNo, stem: [], opts: [], subs: [], pairs: [], items: [], key: null, ex: [] }; qs.push(cur); mode = 'stem'; l = l.sub(m[0].length); s = l.s;
        var pt = /^\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)\s*\)?\s*[.:]?\s*/i.exec(s) || /\(\s*(\d+(?:[.,]\d+)?)\s*(?:điểm|đ)\s*\)/i.exec(s); if (pt) { cur.pts = parseFloat(pt[1].replace(',', '.')); if (pt.index === 0) { l = l.sub(pt[0].length); s = l.s; } }
        s = l.s; if (!s.trim()) return;
      } else if ((m = RCTX.exec(s)) && s.length < 260 && +m[2] > +m[1] && mode !== 'ex') { ctx = { a: +m[1], b: +m[2], no: secNo, l: [l] }; ctxs.push(ctx); mode = 'ctx'; cur = null; return; }
      if (mode === 'ctx') { ctx.l.push(l); return; }
      if (!cur) { if (mode === 'theory') theory.push(l); return; }
      if (RK.test(s)) { var kt = s.replace(RK, ''); cur.key = kt.trim(); cur.keyL = l.sub(s.length - kt.length); mode = 'key1'; return; }
      if (RE.test(s)) { mode = 'ex'; l = l.sub(RE.exec(s)[0].length); if (l.s.trim()) cur.ex.push(l); return; }
      if (mode === 'ex') { cur.ex.push(l); return; }
      if (mode === 'key1') { if (cur.key === '') { cur.key = s.trim(); cur.keyL = l; } else cur.ex.push(l); return; }
      if ((m = /^\s*\[(\d)\]\s*/.exec(s))) { cur.items.push(l.sub(m[0].length)); return; }
      if ((m = /^(.+?)\s*(?:=>|<=>|↔|⇔)\s*(.+)$/.exec(s)) && (sec === 'match' || cur.pairs.length || /ghép|nối|match/i.test(cur.stem.map(function (x) { return x.s; }).join(' ')))) { var ix = s.indexOf(m[2], m[1].length); cur.pairs.push([l.sub(0, m[1].length), l.sub(ix)]); return; }
      if (sec !== 'essay') { // phương án A B C D
        var next = cur.opts.length, os = splitOpts(l, next, false);
        if (os.length && (os[0].start <= 1 + /^\s*/.exec(s)[0].length || next === 0 && os.length >= 3)) { var hd = l.sub(0, os[0].start).trim(); if (hd.s) cur.stem.push(hd); os.forEach(function (o) { cur.opts.push(o); }); mode = 'opts'; return; }
        if (!cur.opts.length) { os = splitOpts(l, cur.subs.length, true); if (os.length && os[0].start <= 1 + /^\s*/.exec(s)[0].length) { if (sec === 'tf') os.forEach(function (o) { cur.subs.push(o); }); else { os[0].t = l.sub(os[0].lab.s.length + os[0].start).trim(); cur.subs.push(os[0]); } cur.rawSubs = (cur.rawSubs || []).concat([l]); mode = 'subs'; return; } }
      }
      if (mode === 'opts' && cur.opts.length) { var lo = cur.opts[cur.opts.length - 1]; lo.t.add('\n', 0); lo.t = new L(lo.t.s + l.s, lo.t.f.concat(l.f)); return; }
      if (mode === 'subs') { var ls = cur.subs[cur.subs.length - 1]; ls.t = new L(ls.t.s + '\n' + l.s, ls.t.f.concat([0], l.f)); cur.rawSubs.push(l); return; }
      cur.stem.push(l);
    });
    // gán đáp án cuối tài liệu
    var secs = qs.map(function (q) { return q.no; }).filter(function (x, i, a) { return a.indexOf(x) === i; });
    keys.forEach(function (k) { var c = qs.filter(function (q) { return q.n === k.n; }), t = k.v.trim(); if (!c.length) return; var q = null; if (c.length > 1) { if (k.sec !== null && k.sec > 0) q = c.find(function (x) { return x.no === secs[k.sec - 1]; }); if (!q) { var isL = /^[A-D]$/.test(t), isT = !!tfKey(t); q = c.find(function (x) { return isL ? x.opts.length : isT ? x.subs.length : !x.opts.length && !x.subs.length; }) || c[0]; } } else q = c[0]; if (q.key == null) q.key = t; if (k.l) q.keyL = k.l; if (k.more && k.more.length) q.ex = q.ex.concat(k.more); });
    function ml(a, drop) { return a.map(function (x) { return markup(x, drop); }).join('\n').trim(); }
    var out = qs.map(function (q, i) {
      var o = { id: 'c' + (i + 1), pts: q.pts || 0 }, bold = q.stem.length && share(q.stem[0], B) > 0.95 && q.stem.length === 1 ? B : 0, stem = ml(q.stem, bold), kt = q.key || '';
      if (q.ex.length) { o.ex = ml(q.ex); }
      if (q.pairs.length > 1) { o.type = 'match'; o.q = stem; o.pairs = q.pairs.map(function (p) { return [markup(p[0].trim()), markup(p[1].trim())]; }); return o; }
      if (q.items.length > 1) { o.type = 'order'; o.q = stem; o.items = q.items.map(function (x) { return markup(x.trim()); }); return o; }
      if (q.opts.length >= 2) {
        var n = q.opts.length, ks = letters(kt) || [], pick = function (f) { var r = []; q.opts.forEach(function (x, j) { if (f(x)) r.push(j); }); return r.length && r.length < n ? r : null; };
        if (!ks.length) ks = pick(function (x) { return x.star; }) || pick(function (x) { return share(x.lab, U | C) > 0.4; }) || pick(function (x) { return x.t.s && share(x.t, U | C) > 0.9; }) || [];
        if (!ks.length) { var bb = pick(function (x) { return share(x.lab, B) > 0.4 && share(x.t, B) > 0.9; }); if (bb && bb.length === 1) ks = bb; }
        if (!ks.length && o.ex) { var cm = /(?:chọn|đáp án)\s*(?:đáp án\s*|là\s*)?([A-D])(?![\wÀ-ỹ])/i.exec(o.ex); if (cm) ks = [cm[1].toUpperCase().charCodeAt(0) - 65]; }
        ks = ks.filter(function (k) { return k < n; });
        o.opts = q.opts.map(function (x, j) { return markup(x.t, ks.indexOf(j) >= 0 && share(x.t, U) > 0.9 ? U | B : 0); }); o.q = stem; if (ks.length > 1) { o.type = 'multi'; o.key = ks; } else { o.type = 'mcq'; o.key = ks.length ? ks[0] : -1; } return o;
      }
      if (q.subs.length >= 2 && q.sec !== 'essay') {
        var tk = tfKey(kt), tails = q.subs.map(function (x) { var m = /[\s.\-–:]*[\[(]?\s*(Đúng|Sai|Đ|S)\s*[\])]?\s*\.?$/.exec(x.t.s); return m && /[\[(\-–:]/.test(m[0]) || m && /\s(Đ|S)\s*$/.test(m[0]) ? [m[0].length, tfVal(m[1])] : null; }), um = q.subs.map(function (x) { return x.star || share(x.lab, U | C) > 0.4 || share(x.t, C) > 0.9; });
        if (q.sec === 'tf' || tk || tails.every(Boolean) || um.some(Boolean) && q.sec !== 'short' || /đúng\s*(hay|hoặc|\/|,)?\s*sai/i.test(stem)) {
          o.type = 'tf'; o.q = stem; o.key = q.subs.map(function (_, j) { return tk && tk[j] != null ? tk[j] : tails[j] ? tails[j][1] : um.some(Boolean) ? um[j] : null; });
          o.opts = q.subs.map(function (x, j) { return markup(tails[j] ? x.t.sub(0, x.t.s.length - tails[j][0]) : x.t); }); return o; }
      }
      if (q.rawSubs) stem = (stem + '\n' + ml(q.rawSubs)).trim(); o.q = stem;
      if (q.sec !== 'essay' && !q.rawSubs && (q.sec === 'short' || kt && kt.length <= 60)) { o.type = 'short'; o.key = kt.replace(/\\\$/g, '$').replace(/^\$(.*)\$$/, '$1').replace(/\.$/, ''); return o; }
      o.type = 'essay'; if (kt) o.ex = (q.keyL ? markup(q.keyL) : kt) + (o.ex ? '\n' + o.ex : ''); return o;
    });
    ctxs.forEach(function (c) { var t = ml(c.l); qs.forEach(function (q, i) { if (q.no === c.no && q.n >= c.a && q.n <= c.b) out[i].ctx = t; }); });
    var th = theory.map(function (l) { return markup(l); }); if (theory.length) { var ti = theory.find(function (l) { return /đề cương|ôn tập|bài \d|chủ đề|đề (kiểm tra|thi)/i.test(l.s) && l.s.trim().length < 120; }); title = ti ? ti.s.trim().replace(/\s+/g, ' ') : ''; }
    return { title: title, theory: th.join('\n').trim(), qs: out, images: src.images, warn: warn };
  }
  return { fromDocx: fromDocx, fromPdf: fromPdf, fromText: fromText, parse: parse };
})();
