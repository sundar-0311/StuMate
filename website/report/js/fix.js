// Gives a report the format of the sample. Only formatting is changed, and lossCheck() proves it.
import { W, R, all, attr, drop, kid, kids, make, openWord, put, up } from './word.js';
import { FRONT, HEADINGS, KEEP_FONT, ROLES, bare, common, differences, formatOf, profile, readPageNumbers, readReport, sectionsOf, target } from './report.js';

const STYLE = { body: ['ReportBody', 'Report Body'], chapter: ['ReportChapter', 'Report Chapter'], ref: ['ReportReference', 'Report Reference'], figcap: ['ReportFigureCaption', 'Report Figure Caption'], tabcap: ['ReportTableCaption', 'Report Table Caption'] };
const flag = v => v ? '1' : '0', half = pt => String(Math.round(pt * 2));

function setFont(rPr, f) {
  put(rPr, 'rFonts', { ascii: f.font, hAnsi: f.font, cs: f.font, asciiTheme: null, hAnsiTheme: null, cstheme: null });
  put(rPr, 'sz', { val: half(f.size) }); put(rPr, 'szCs', { val: half(f.size) });
}
const setSpacing = (pPr, f) => { drop(pPr, 'spacing', 'contextualSpacing'); put(pPr, 'spacing', { before: f.before, beforeAutospacing: '0', after: f.after, afterAutospacing: '0', line: f.line, lineRule: f.rule }); };

const indent = f => ({ left: f.left, right: f.right, ...(f.first < 0 ? { hanging: -f.first } : { firstLine: f.first }) });

function writeStyle(word, role, f) {
  const level = HEADINGS.indexOf(role), root = word.styles.documentElement, name = level < 0 ? STYLE[role][1] : `heading ${level + 1}`;
  let s = word.findStyle(name.toLowerCase());
  if (!s) {
    const used = new Set(all(word.styles, 'style').map(x => attr(x, 'styleId'))); let id = level < 0 ? STYLE[role][0] : `Heading${level + 1}`;
    while (used.has(id)) id += 'x';
    s = make(root, 'style'); s.setAttributeNS(W, 'w:type', 'paragraph'); s.setAttributeNS(W, 'w:styleId', id);
    if (level < 0) s.setAttributeNS(W, 'w:customStyle', '1');
    root.append(s); put(s, 'name', { val: name }); put(s, 'qFormat');
  }
  const pPr = put(s, 'pPr'), rPr = put(s, 'rPr'), heading = !['body', 'ref'].includes(role);
  drop(pPr, 'pageBreakBefore', 'ind', 'jc', 'outlineLvl', 'keepNext', 'pBdr', 'shd');
  setSpacing(pPr, f);
  put(pPr, 'ind', indent(f));
  put(pPr, 'jc', { val: f.jc === 'justify' ? 'both' : f.jc });
  if (level >= 0) put(pPr, 'outlineLvl', { val: String(level) });
  if (level >= 0 || role === 'chapter' || role === 'tabcap') put(pPr, 'keepNext');
  rPr.replaceChildren();
  setFont(rPr, f);
  for (const k of ['b', 'i']) { put(rPr, k, { val: flag(heading && f[k]) }); put(rPr, `${k}Cs`, { val: flag(heading && f[k]) }); }
  put(rPr, 'caps', { val: flag(heading && f.caps) });
  put(rPr, 'color', { val: f.color }); put(rPr, 'u', { val: heading && f.u ? f.u : 'none' });
  word.refresh();
  return attr(s, 'styleId');
}

const LINKED = /hyperlink|reference|page number/;
function cleanRun(word, x, { r, format }, f, role) {
  const styled = ['list', 'table'].includes(role) === false, heading = styled && !['body', 'ref'].includes(role), old = kid(r, 'rPr'), rPr = old ?? put(r, 'rPr');
  if (KEEP_FONT.test(format.font) || kid(r, 'sym')) { put(rPr, 'rFonts', { ascii: format.font, hAnsi: format.font, asciiTheme: null, hAnsiTheme: null }); put(rPr, 'sz', { val: half(f.size) }); return; }
  const linked = LINKED.test(word.styleName(attr(kid(rPr, 'rStyle'), 'val')) || '');
  if (!linked) drop(rPr, 'rStyle');
  if (!styled) { setFont(rPr, f); if (role === 'list' && !linked) put(rPr, 'color', { val: f.color }); }
  else { drop(rPr, 'sz', 'szCs', 'shd', 'spacing', 'w', 'kern', ...(linked ? [] : ['color'])); const fonts = kid(rPr, 'rFonts'); if (fonts) for (const k of ['ascii', 'hAnsi', 'cs', 'asciiTheme', 'hAnsiTheme', 'cstheme']) fonts.removeAttributeNS(W, k); if (fonts && !fonts.attributes.length) fonts.remove(); }
  drop(rPr, 'b', 'bCs', 'i', 'iCs', 'caps', 'u');
  if (heading) drop(rPr, 'smallCaps');
  // Bold, italic and underlined words in normal text are the student's own emphasis
  else {
    const own = word.run(x.p, r);
    for (const k of ['b', 'i', 'caps']) if (format[k] !== own[k]) { put(rPr, k, { val: flag(format[k]) }); if (k !== 'caps') put(rPr, `${k}Cs`, { val: flag(format[k]) }); }
    if (format.u !== own.u) put(rPr, 'u', { val: format.u || 'none' });
  }
  if (!rPr.children.length) rPr.remove();
}

function fixParagraph(word, x, role, f, styles) {
  const pPr = put(x.p, 'pPr'), mark = put(pPr, 'rPr');
  if (styles[role]) {
    put(pPr, 'pStyle', { val: styles[role] });
    drop(pPr, 'spacing', 'contextualSpacing', 'ind', 'jc', 'shd', 'pBdr', 'outlineLvl', 'keepNext', 'pageBreakBefore', 'numPr');
    // Keep an automatic number exactly as it was: neither lost nor added twice
    const now = word.para(x.p);
    if ((x.para.numId || 0) !== (now.numId || 0) || (x.para.numId && (x.para.level || 0) !== (now.level || 0))) { const n = put(pPr, 'numPr'); put(n, 'ilvl', { val: String(x.para.level || 0) }); put(n, 'numId', { val: String(x.para.numId || 0) }); if (x.para.numId) put(pPr, 'ind', indent(f)); } // the number's own indent would win over the style
    drop(mark, 'rStyle', 'rFonts', 'sz', 'szCs', 'b', 'bCs', 'i', 'iCs', 'u', 'color', 'caps', 'smallCaps', 'shd', 'spacing');
  } else {
    setFont(mark, f);
    if (role === 'list') { setSpacing(pPr, f); put(pPr, 'jc', { val: f.jc === 'justify' ? 'both' : f.jc }); }
  }
  if (!mark.children.length) mark.remove();
  for (const run of x.runs) cleanRun(word, x, run, f, role);
  // A fixed line height would cut a picture that sits in the line
  if (x.drawn && f.rule === 'exact') put(pPr, 'spacing', { line: '240', lineRule: 'auto' });
}

// Only the font name, for text that keeps its own layout: typed contents lists, footnotes, headers and footers
function fontOnly(word, p, runs, font) {
  for (const r of runs) {
    if (KEEP_FONT.test(word.run(p, r).font) || kid(r, 'sym')) continue;
    put(put(r, 'rPr'), 'rFonts', { ascii: font, hAnsi: font, cs: font, asciiTheme: null, hAnsiTheme: null, cstheme: null });
  }
}
// Tables made for the old margins would stick out of the new ones
function fitTables(word, page) {
  for (const t of all(word.body, 'tbl')) {
    if (up(t, 'tbl') || up(t, 'txbxContent')) continue;
    const section = sectionsOf(word).find(s => t.compareDocumentPosition(s) & 4), size = kid(section, 'pgSz'), margin = kid(section, 'pgMar');
    const n = (e, k) => parseFloat(attr(e, k)) || 0, room = n(size, 'w') - n(margin, 'left') - n(margin, 'right') - page.gutter;
    const columns = kids(kid(t, 'tblGrid'), 'gridCol'), width = columns.reduce((sum, c) => sum + n(c, 'w'), 0);
    if (width <= room + 30) continue;
    const scale = e => { if (e && (attr(e, 'type') ?? 'dxa') === 'dxa' && n(e, 'w')) e.setAttributeNS(W, 'w:w', String(Math.floor(n(e, 'w') * room / width))); };
    columns.forEach(scale); scale(kid(kid(t, 'tblPr'), 'tblW'));
    for (const c of all(t, 'tcW')) if (up(c, 'tbl') === t) scale(c);
  }
}
// Blank lines that pushed a chapter to the next page now only make an empty page
function trimBefore(p) {
  for (let q = p.previousElementSibling; q?.localName === 'p'; q = p.previousElementSibling) {
    if ([...q.children].some(c => c.localName !== 'pPr') || kid(kid(q, 'pPr'), 'sectPr')) break;
    if (q.previousElementSibling?.localName === 'tbl' && p.localName === 'tbl') break;
    q.remove();
  }
}

function fixPage(word, page) {
  for (const s of sectionsOf(word)) {
    const size = kid(s, 'pgSz'), wide = parseFloat(attr(size, 'w')) > parseFloat(attr(size, 'h')), p = page;
    put(s, 'pgSz', { ...(wide ? { w: p.h, h: p.w } : { w: p.w, h: p.h }), code: null });
    // A sideways page is turned, so the binding edge moves to the top
    const m = wide ? { top: p.left, right: p.top, bottom: p.right, left: p.bottom } : { top: p.top, right: p.right, bottom: p.bottom, left: p.left };
    put(s, 'pgMar', { ...m, header: p.header, footer: p.footer, gutter: p.gutter });
    if (p.borders) { drop(s, 'pgBorders'); const at = put(s, 'pgBorders'); at.replaceWith(word.doc.importNode(p.borders, true)); }
  }
}

// The first real chapter, after the certificate, abstract and contents pages
const firstChapter = paras => paras.find((x, i) => {
  if (x.role === 'chapter') return true;
  return x.role === 'h1' && !FRONT.test(bare(x.text)) && (/^chapter|^\d/i.test(x.text) || /^introduction$/i.test(bare(x.text)) || !paras.slice(i + 1).some(y => y.role === 'chapter' || (y.role === 'h1' && FRONT.test(bare(y.text)))));
});

// Starts a new section at the first chapter so that its pages can count from 1. Gives false when that is not possible.
function splitBefore(word, x) {
  if (x.p.parentElement !== word.body) return false;
  const first = [...word.body.children].slice(0, [...word.body.children].indexOf(x.p));
  if (!first.length || kid(kid(first.at(-1), 'pPr'), 'sectPr')) return first.length > 0;
  const next = sectionsOf(word).find(s => x.p.compareDocumentPosition(s) & 4), copy = next.cloneNode(true);
  let holder = first.at(-1);
  if (holder.localName !== 'p' || holder.textContent.trim() || holder.getElementsByTagName('*').length > 12) { holder = make(word.body, 'p'); x.p.before(holder); }
  // The new section already starts a page, so a page break just before it would leave an empty page
  const lead = all(x.p, 'br')[0];
  if (x.newPage && lead && attr(lead, 'type') === 'page' && !all(x.p, 't').some(t => t.textContent.trim() && t.compareDocumentPosition(lead) & 4)) lead.remove();
  for (const p of first.reverse()) {
    if (p.localName !== 'p') break;
    const end = all(p, 'br').filter(b => attr(b, 'type') === 'page').at(-1), text = p.textContent.trim();
    if (end && !(end.parentElement.nextElementSibling && text && end.compareDocumentPosition([...all(p, 't')].at(-1) ?? end) & 4)) { end.remove(); break; }
    if (text || all(p, 'drawing').length) break;
  }
  put(holder, 'pPr').append(copy);
  if (kid(next, 'type')) put(next, 'type', { val: 'nextPage' });
  drop(next, 'titlePg');
  return true;
}

const PAGE_XML = (tag, f, jc) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:${tag} xmlns:w="${W}">${pageParagraph(f, jc)}</w:${tag}>`;
function pageParagraph(f, jc) {
  const x = make(document.implementation.createDocument(W, 'w:x').documentElement, 'p');
  put(put(x, 'pPr'), 'jc', { val: jc });
  const run = (name, attrs, text) => { const r = make(x, 'r'); x.append(r); setFont(put(r, 'rPr'), f); const e = make(r, name); if (attrs) e.setAttributeNS(W, 'w:fldCharType', attrs); if (text) e.textContent = text; r.append(e); };
  run('fldChar', 'begin'); run('instrText', null, 'PAGE'); run('fldChar', 'separate'); run('t', null, '1'); run('fldChar', 'end');
  return new XMLSerializer().serializeToString(x);
}

function fixPageNumbers(word, sample, paras, f, notes) {
  const wanted = sample.numbers.filter(n => n.where).at(-1);
  if (!wanted) return;
  const font = { font: wanted.run?.font ?? f.font, size: wanted.run?.size ?? f.size }, have = readPageNumbers(word), jc = wanted.jc === 'justify' ? 'left' : wanted.jc;
  if (have.some(n => n.where)) {
    const done = new Set();
    for (const n of have.filter(y => y.where && !done.has(y.p))) {
      done.add(n.p);
      if (n.where !== wanted.where || (n.placed && n.jc !== jc)) { notes.push(`Move the page number: the sample has it at the ${wanted.where === 'footer' ? 'bottom' : 'top'} ${jc}`); continue; }
      if (!n.placed) put(put(n.p, 'pPr'), 'jc', { val: jc });
      for (const r of all(n.p, 'r')) setFont(put(r, 'rPr'), font);
    }
  } else {
    const parts = new Map(word.relations(word.main).map(r => [r.id, r.part])), done = new Set(); let has = false;
    for (const s of sectionsOf(word)) for (const ref of kids(s, `${wanted.where}Reference`).filter(r => (attr(r, 'type') ?? 'default') === 'default')) {
      const part = parts.get(ref.getAttributeNS(R, 'id')), d = word.get(part);
      if (s === sectionsOf(word)[0]) has = true;
      if (!d || done.has(part)) continue;
      done.add(part);
      d.documentElement.append(d.importNode(new DOMParser().parseFromString(pageParagraph(font, jc), 'application/xml').documentElement, true));
    }
    if (!has) {
      const tag = wanted.where === 'footer' ? 'ftr' : 'hdr', id = word.addPart(`${wanted.where}Fix1.xml`, PAGE_XML(tag, font, jc), wanted.where), s = sectionsOf(word)[0], ref = make(s, `${wanted.where}Reference`);
      ref.setAttributeNS(W, 'w:type', 'default'); ref.setAttributeNS(R, 'r:id', id); s.prepend(ref);
      if (paras.some(x => x.cover)) put(s, 'titlePg'); // no number on the cover
    }
  }
  // i, ii, iii first, then 1, 2, 3 from the first chapter
  const roman = sample.numbers.find(n => n.where && /roman/i.test(n.format)), chapter = firstChapter(paras);
  if (!roman || /roman/i.test(wanted.format)) return;
  if (!chapter || chapter === paras.find(x => x.text)) return;
  if (!splitBefore(word, chapter)) { notes.push('Start page 1 at your first chapter: this could not be done automatically'); return; }
  let main = false;
  for (const s of sectionsOf(word)) {
    const begins = !main && !!(chapter.p.compareDocumentPosition(s) & 4);
    main ||= begins;
    put(s, 'pgNumType', { fmt: main ? 'decimal' : roman.format, start: begins ? '1' : null });
  }
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function checkYourself(word, sample, report, wanted) {
  const notes = [], { paras } = report, known = r => new Set(r.paras.filter(x => x.role === 'h1' && x.sure && FRONT.test(bare(x.text))).map(x => bare(x.text).toLowerCase()));
  const mine = known(report), loose = s => s.replace(/^(bonafide |table of )/, '').replace(/^list of (\w+).*/, 'list of $1').replace(/dge?ment/, 'dgment').replace(/s$/, '');
  const missing = [...known(sample)].filter(n => ![...mine].some(m => loose(m) === loose(n)));
  if (missing.length) notes.push(`The sample has these pages but your report does not: ${missing.join(', ')}`);
  const xml = n => all(word.doc, n), codes = xml('instrText').map(e => e.textContent).join(' ') + xml('fldSimple').map(e => attr(e, 'instr')).join(' ');
  if (/\bTOC\b/.test(codes)) notes.push('Update the contents page: click it in Word, press F9 and choose "Update entire table"');
  else if (known(sample).has('contents') || known(sample).has('table of contents')) notes.push('Your contents page is typed by hand or missing. In Word, use References, then Table of Contents. Your headings are ready for it.');
  const typed = /^\d+(\.\d+)+/, share = r => { const l = r.paras.filter(x => x.role === 'h2'); return l.length ? l.filter(x => typed.test(x.text) || x.para.numId).length / l.length : null; };
  if (share(sample) >= .5 && share(report) !== null && share(report) < .5) notes.push('The sample numbers its section headings (1.1, 1.2). Yours have no numbers, and none were added.');
  if (share(sample) === 0 && share(report) >= .5) notes.push('The sample does not number its section headings. Your numbers were kept.');
  // Typed numbers such as 2.1, 2.3 that miss or repeat one
  const last = {}, wrong = [];
  for (const x of paras.filter(y => HEADINGS.includes(y.role) && !y.para.numId)) {
    const n = x.text.match(typed)?.[0].split('.').map(Number); if (!n) continue;
    const parent = n.slice(0, -1).join('.'), expected = (last[parent] ?? 0) + 1;
    if (n.at(-1) !== expected && !(last[parent] === undefined && n.at(-1) === 0)) wrong.push(n.join('.'));
    last[parent] = n.at(-1);
  }
  if (wrong.length) notes.push(`Heading numbers that skip or repeat: ${wrong.slice(0, 6).join(', ')}`);
  for (const role of ['chapter', ...HEADINGS]) if (wanted[role] && !wanted[role].caps && paras.some(x => x.role === role && /\p{L}{3}/u.test(x.text) && x.text === x.text.toUpperCase())) notes.push(`${ROLES[role]}: you typed some in CAPITALS but the sample does not. The words were not changed.`);
  let blank = 0, gaps = 0;
  for (const x of paras) { if (!x.text && !x.drawn && !x.inTable) { if (++blank === 3) gaps++; } else blank = 0; }
  if (gaps) notes.push(`${count(gaps, 'place has', 'places have')} 3 or more blank lines. Check for large gaps or empty pages.`);
  if (xml('ins').length || xml('del').length) notes.push('This report has tracked changes. Accept or reject them in Word.');
  if (xml('commentReference').length) notes.push('This report has comments. Delete them before you submit.');
  if (xml('highlight').length) notes.push('Some words are highlighted. The highlighting was kept.');
  if (xml('txbxContent').length) notes.push('Text boxes were not changed');
  if (paras.some(x => x.runs.some(r => r.text.trim() && KEEP_FONT.test(r.format.font)))) notes.push('Symbols and text in special fonts kept their own font, because another font would change the letters');
  if (paras.some(x => x.cover)) notes.push('The cover page keeps its own fonts and layout. Compare it with the sample.');
  const p = sample.page, room = (p.w - p.left - p.right - p.gutter) * 635, wide = [...word.doc.getElementsByTagName('wp:inline')].filter(e => +[...e.children].find(c => c.localName === 'extent')?.getAttribute('cx') > room + 9525).length;
  if (wide) notes.push(`${count(wide, 'picture is', 'pictures are')} wider than the new text area. Make ${wide === 1 ? 'it' : 'them'} smaller.`);
  return notes;
}

// What must be exactly the same before and after
function contents(word) {
  const n = name => all(word.doc, name).length, tag = name => word.doc.getElementsByTagName(name).length;
  return { text: all(word.doc, 't').map(e => e.textContent).join(''), equations: [...word.doc.getElementsByTagName('m:t')].map(e => e.textContent).join(''),
    ...Object.fromEntries(['tbl', 'tr', 'tc', 'drawing', 'pict', 'object', 'tab', 'sym', 'hyperlink', 'footnoteReference', 'endnoteReference', 'commentReference', 'bookmarkStart', 'fldChar', 'instrText', 'fldSimple', 'sdt'].filter(k => k !== 'tab').map(k => [k, n(k)])),
    math: tag('m:oMath') };
}
export function lossCheck(before, beforeFiles, after) {
  const a = contents(after), lost = Object.keys(before).filter(k => before[k] !== a[k]);
  const text = bytes => [...new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml').getElementsByTagNameNS(W, 't')].map(e => e.textContent).join('');
  for (const [name, bytes] of beforeFiles) {
    const now = after.files.get(name);
    if (!now) lost.push(name);
    else if (/\/(header|footer|footnotes|endnotes|comments)[^/]*\.xml$/.test(name)) { if (!text(now).startsWith(text(bytes))) lost.push(name); }
    else if (!/\.(xml|rels)$/.test(name) && (now.length !== bytes.length || now.some((b, i) => b !== bytes[i]))) lost.push(name);
  }
  return lost;
}

// Compares the two reports part by part
export function compare(sample, report) {
  const wanted = profile(sample), mine = profile(report);
  return Object.keys(mine).map(role => {
    const f = target(wanted, role), list = report.paras.filter(x => x.role === role);
    return { role, wanted: f, mine: mine[role], total: list.length, right: f ? list.filter(x => !differences(formatOf(x), f, role).length).length : 0 };
  });
}

// buffer: the student's file. choices: Map of paragraph number -> part, from the student's corrections.
export async function fixReport(sample, buffer, choices = new Map()) {
  const word = await openWord(buffer), report = readReport(word), before = contents(word), beforeFiles = new Map(word.files);
  for (const [i, role] of choices) Object.assign(report.paras[i], { role, sure: true, cover: false, chosen: true });
  const learned = profile(sample);
  if (!learned.body) throw new Error('The sample has no normal text to copy the format from.');
  const wanted = Object.fromEntries(Object.keys(ROLES).filter(r => r !== 'keep').map(r => [r, target(learned, r)])), notes = checkYourself(word, sample, report, wanted);
  const changes = compareCounts(report, wanted);

  // The sample starts its chapters on a new page if most of them do. The first one says nothing.
  const tops = r => r.paras.filter((x, i) => x.role === 'chapter' || (x.role === 'h1' && r.paras.slice(0, i).findLast(y => y.text)?.role !== 'chapter'));
  const learnedTops = tops(sample).filter(x => x !== sample.paras.find(y => y.text)), fresh = learnedTops.length > 0 && learnedTops.filter(x => x.newPage).length / learnedTops.length >= .5;
  const mineTops = new Set(tops(report)), styles = {};
  for (const role of new Set(report.paras.map(x => x.role))) if (wanted[role] && (STYLE[role] || HEADINGS.includes(role))) styles[role] = writeStyle(word, role, wanted[role]);
  // Pictures stand where the sample puts them, or in line with its figure captions
  const pictures = r => r.paras.filter(x => x.drawn && !x.text && !x.inTable && !x.cover && x.p.getElementsByTagName('wp:inline').length);
  const pictureSide = common(pictures(sample).map(x => [x.para.jc, 1])) ?? learned.figcap?.jc;
  if (pictureSide) for (const x of pictures(report)) { const pPr = put(x.p, 'pPr'); put(pPr, 'jc', { val: pictureSide === 'justify' ? 'left' : pictureSide }); put(pPr, 'ind', { left: '0', right: '0', firstLine: '0', start: null, end: null, hanging: null }); }
  for (const x of report.paras) {
    if (x.role === 'keep' && x.text && !x.cover && !x.chosen && !x.look.mono) fontOnly(word, x.p, x.runs.map(r => r.r), wanted.body.font);
    if (!wanted[x.role]) continue;
    fixParagraph(word, x, x.role, wanted[x.role], styles);
    if (styles[x.role] && !x.pageGiven && (x.para.newPage || (fresh && mineTops.has(x) && x !== report.paras.find(y => y.text)))) { put(put(x.p, 'pPr'), 'pageBreakBefore'); trimBefore(x.p); }
  }
  for (const { type, part } of word.relations(word.main)) if (/^(header|footer|footnotes|endnotes)$/.test(type)) for (const p of all(word.get(part), 'p')) fontOnly(word, p, all(p, 'r').filter(r => up(r, 'p') === p), wanted.body.font);
  fixPage(word, sample.page);
  fitTables(word, sample.page);
  fixPageNumbers(word, sample, report.paras, wanted.body, notes);
  const settings = word.settings();
  if (settings && notes.some(n => n.startsWith('Update the contents'))) put(settings.documentElement, 'updateFields', { val: '1' });

  const blob = await word.save(), lost = lossCheck(before, beforeFiles, await openWord(await blob.arrayBuffer()));
  if (lost.length) throw new Error(`Stopped, because the fixed file did not keep everything (${lost.slice(0, 3).join(', ')}). Your own file is not changed.`);
  return { blob, changes, notes };
}
function compareCounts(report, wanted) {
  return Object.keys(wanted).flatMap(role => {
    const list = wanted[role] ? report.paras.filter(x => x.role === role) : [], what = new Map(); let n = 0;
    for (const x of list) { const d = differences(formatOf(x), wanted[role], role); if (d.length) n++; for (const k of d) what.set(k, (what.get(k) ?? 0) + 1); }
    return n ? [{ role, changed: n, total: list.length, what: [...what].sort((a, b) => b[1] - a[1]).map(([k]) => k), from: wanted[role].from }] : [];
  });
}
