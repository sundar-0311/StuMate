// Works out what each paragraph is (chapter, heading, caption, normal text...) and how a whole report is formatted.
import { all, attr, kid, kids, up } from './word.js';

export const ROLES = {
  chapter: 'Chapter number line', h1: 'Chapter title', h2: 'Section heading', h3: 'Sub-section heading', h4: 'Small heading',
  body: 'Normal text', list: 'List', figcap: 'Figure caption', tabcap: 'Table caption', table: 'Text in tables', ref: 'References', keep: 'Leave as it is',
};
export const HEADINGS = ['h1', 'h2', 'h3', 'h4'];
// If the sample has no example of a part, the nearest part is used.
const NEAREST = { chapter: ['h1'], h2: ['h1'], h3: ['h2', 'h1'], h4: ['h3', 'h2', 'h1'], list: ['body'], ref: ['body'], figcap: ['tabcap'], tabcap: ['figcap'] };

const KNOWN = /^(abstract|synopsis|preface|acknowledge?ments?|declaration|(bonafide )?certificate|(table of )?contents|list of (figures|tables|abbreviations|symbols|acronyms)\b.*|references?|bibliography|appendi(x|ces)( [a-z0-9]{1,3})?|annexures?( [a-z0-9]{1,3})?|introduction|literature (survey|review)|conclusions?( (and|&) future (work|scope|enhancements?))?|future (work|scope|enhancements?))$/i;
const LISTING = /^((table of )?contents|list of .*)$/i, REFERENCES = /^(references?|bibliography)$/i;
export const FRONT = /^(abstract|synopsis|preface|acknowledge?ments?|declaration|(bonafide )?certificate|(table of )?contents|list of .*)$/i;
const CHAPTER = /^chapter\s*[-–:.]?\s*(\d+|[ivx]+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[-–:.]?$/i;
const CHAPTER_TITLE = /^chapter\s*[-–:.]?\s*(\d+|[ivx]+)\s*[-–:.]?\s+\S/i;
const NUMBERED = /^(\d{1,2}(?:\.\d{1,2})*)[.)]?\s+(?=\p{Lu})/u;
const CAPTION = /^(fig(?:ure)?|table)\s*\.?\s*(\d+|[ivx]+)(\s*[.-]\s*\d+)*/i;
const SENTENCE = /^(fig(?:ure)?|table)\s*\.?\s*[\d.-]+\s+(shows?|illustrates?|depicts?|gives?|represents?|is|are|presents?|lists?|describes?|contains?|compares?|summari[sz]es?|below|above|and)\b/i;
const TYPED_LIST = /^(\(?(\d{1,2}|[a-z]|[ivx]+)[.)]|[•●○▪■➢✓*–-])\s/i;
const LEADER = /(\.{4,}|(\. ){3,}|…{2,}|\t)\s*(\d+|[ivxlc]+)$/i, ENDS_IN_PAGE = /\s(\d+|[ivxlc]+)$/i;
const MONO = /courier|consolas|mono|lucida console|menlo/i;

export const bare = text => text.replace(/^\d+(\.\d+)*[.)]?\s+/, '').replace(/\s*:$/, '');
const mostly = (list, test) => { let yes = 0, total = 0; for (const [value, weight] of list) { total += weight; if (test(value)) yes += weight; } return total > 0 && yes / total >= .9; };
export function common(list) { // [[value, weight]] -> the value with the most weight
  const sum = new Map();
  for (const [value, weight] of list) if (value !== undefined) sum.set(value, (sum.get(value) ?? 0) + weight);
  return [...sum].sort((a, b) => b[1] - a[1])[0]?.[0];
}
const startsPage = s => (attr(kid(s, 'type'), 'val') ?? 'nextPage') !== 'continuous';
export const sectionsOf = word => all(word.body, 'sectPr').filter(s => !up(s, 'sectPrChange'));

function readParagraphs(word) {
  const sections = sectionsOf(word), list = [];
  let section = 0, fresh = false; // fresh: the next paragraph starts a new page
  for (const p of all(word.body, 'p')) {
    if (up(p, 'txbxContent') || up(p, 'del')) continue;
    const runs = all(p, 'r').filter(r => up(r, 'p') === p && !up(r, 'del')).map(r => ({ r, text: '', format: word.run(p, r) }));
    let text = '', breakBefore = false, breakAfter = false;
    for (const run of runs) {
      for (const c of run.r.children) {
        if (c.localName === 't') run.text += c.textContent;
        else if (c.localName === 'tab') run.text += '\t';
        else if (c.localName === 'noBreakHyphen') run.text += '-';
        else if (c.localName === 'br' || c.localName === 'cr') {
          if (attr(c, 'type') === 'page') { if ((text + run.text).trim()) breakAfter = true; else breakBefore = true; }
          run.text += '\n';
        }
      }
      text += run.text;
    }
    const para = word.para(p), own = kid(kid(p, 'pPr'), 'sectPr'), clean = text.trim().replace(/[^\S\t]+/g, ' ');
    const drawn = ['drawing', 'pict', 'object'].some(n => all(p, n).some(e => up(e, 'p') === p)) || [...p.getElementsByTagName('m:oMathPara')].length > 0;
    const newPage = fresh || breakBefore || !!para.newPage;
    if (clean || drawn) fresh = breakAfter; else fresh = newPage;
    list.push({ p, runs, para, text: clean, drawn, newPage: newPage && (!!clean || drawn), pageGiven: newPage && !para.newPage, section,
      inTable: !!up(p, 'tbl'), style: word.styleOf(p).name, inToc: !!all(up(p, 'sdt') ?? p, 'docPartGallery').some(g => /contents/i.test(attr(g, 'val'))) });
    if (own) { section++; fresh = !!sections[section] && startsPage(sections[section]); }
  }
  return list;
}

export function readReport(word) {
  const paras = readParagraphs(word);
  for (const x of paras) {
    const written = x.runs.filter(r => r.text.trim()).map(r => [r.format, r.text.trim().length]);
    x.look = { bold: mostly(written, f => f.b), size: common(written.map(([f, n]) => [f.size, n])) ?? 0, mono: mostly(written, f => MONO.test(f.font)), caps: /\p{L}{3}/u.test(x.text) && x.text === x.text.toUpperCase() || mostly(written, f => f.caps) };
  }
  const outside = paras.filter(x => x.text && !x.inTable && !x.inToc);
  const long = outside.filter(x => x.text.length > 100), bodySize = common((long.length ? long : outside).map(x => [x.look.size, x.text.length])) ?? 12;

  let listing = false, references = false, previous = null;
  outside.forEach((x, i) => {
    const { text, look, para } = x, name = bare(text), brief = text.length <= 120 && text.split(' ').length <= 16;
    const give = (role, sure = true) => { x.role = role; x.sure = sure; };
    const strong = look.bold || look.size > bodySize || (look.caps && text.length > 4), number = text.match(NUMBERED)?.[1];
    const outline = para.outline < 9 ? para.outline : undefined;
    // Pages such as a typed contents list look like headings but are not.
    if (listing && (x.newPage || (KNOWN.test(name) && !ENDS_IN_PAGE.test(text)) || (outline !== undefined && !ENDS_IN_PAGE.test(text)))) listing = false;
    if (/^(toc|table of figures)/.test(x.style) || LEADER.test(text)) give('keep');
    else if (listing) give('keep');
    else if (/^(title|subtitle)$/.test(x.style)) give('keep');
    else if (look.mono) give('keep');
    else if (CHAPTER.test(text)) give('chapter');
    else if (CHAPTER_TITLE.test(text) && brief) give('h1');
    else if (CAPTION.test(text) && !SENTENCE.test(text) && text.length <= 150 && !(text.length > 100 && /[^.\d]\.\s\p{Lu}.*\.$/u.test(text))) give(/^t/i.test(text) ? 'tabcap' : 'figcap');
    else if (outline !== undefined && text.length <= 200) give(HEADINGS[Math.min(outline, 3)]);
    else if (previous?.role === 'chapter' && text.length <= 100 && !/[.;,]$/.test(text)) give('h1');
    else if (KNOWN.test(name) && !para.numId) give(number ? HEADINGS[Math.min(number.split('.').length - 1, 3)] : 'h1', !number || strong);
    else if (number && brief && !/[.;,]$/.test(text) && (number.includes('.') || strong)) give(HEADINGS[Math.min(number.split('.').length - 1, 3)], strong);
    else if (para.numId && look.bold && brief && !/[.;,:]$/.test(text) && word.numberFormat(para.numId, para.level) !== 'bullet') give(HEADINGS[Math.min(para.level ?? 0, 3)], false);
    else if (para.numId) give(references ? 'ref' : 'list');
    else if (brief && text.length <= 80 && (look.bold || look.size >= bodySize + 2) && !/[.;,]$/.test(text) && !TYPED_LIST.test(text)) { give('body', false); x.guess = !text.endsWith(':'); }
    else if (references) give('ref');
    else if (TYPED_LIST.test(text)) give('list');
    else give('body');
    if (x.role === 'h1' && x.sure) references = REFERENCES.test(name);
    if (x.role === 'h1' && LISTING.test(name)) listing = true;
    previous = x;
  });

  // Bold lines without a number: compare with the headings that are certain to find the level.
  const certain = HEADINGS.map(h => outside.filter(x => x.role === h && x.sure)), usual = certain.map(l => common(l.map(x => [`${x.look.size} ${x.look.caps}`, 1])));
  const looks = [...new Set(outside.filter(x => x.guess).map(x => x.look.size))].sort((a, b) => b - a);
  for (const x of outside.filter(y => y.guess)) {
    const same = usual.indexOf(`${x.look.size} ${x.look.caps}`);
    x.role = same >= 0 ? HEADINGS[same] : usual.some(Boolean) ? (usual[1] ? 'h3' : 'h2') : HEADINGS[Math.min(looks.indexOf(x.look.size), 2)];
  }
  // Everything before the first certain heading is the cover, which has its own design.
  const first = outside.findIndex(x => x.sure && (x.role === 'chapter' || HEADINGS.includes(x.role)));
  if (first > 0 && first <= 60) {
    for (const x of outside.slice(0, first)) { x.role = 'keep'; x.sure = true; }
    for (const x of paras.slice(0, paras.indexOf(outside[first]))) x.cover = true;
  }
  for (const x of paras) x.role ??= x.inToc ? 'keep' : x.inTable && x.text ? 'table' : 'none'; // none: blank lines and pictures
  return { word, paras, page: readPage(word, paras), numbers: readPageNumbers(word) };
}

const letters = x => x.look.caps;
export function formatOf(x) {
  const written = x.runs.filter(r => r.text.trim()).map(r => [r.format, r.text.trim().length]), most = k => common(written.map(([f, n]) => [f[k], n]));
  const { jc, line, rule, before, after, left, right, first } = x.para;
  return { font: most('font'), size: most('size'), b: x.look.bold, i: mostly(written, f => f.i), u: mostly(written, f => f.u) ? most('u') : '', color: common(x.runs.filter(r => r.text.trim() && !up(r.r, 'hyperlink')).map(r => [r.format.color, r.text.length])) ?? 'auto', caps: letters(x), jc, line, rule, before, after, left, right, first };
}
// The usual format of each part. Long paragraphs count for more in normal text.
export function profile(report) {
  const out = {};
  for (const role of Object.keys(ROLES)) {
    if (role === 'keep') continue;
    const list = report.paras.filter(x => x.role === role);
    if (!list.length) continue;
    const formats = list.map(x => [formatOf(x), HEADINGS.includes(role) ? 1 : x.text.length]);
    // Line spacing only has a meaning together with its rule
    const spacing = common(formats.map(([f, n]) => [`${f.line} ${f.rule}`, n])).split(' ');
    out[role] = Object.fromEntries(Object.keys(formats[0][0]).map(k => [k, common(formats.map(([f, n]) => [f[k], n]))]));
    Object.assign(out[role], { line: +spacing[0], rule: spacing[1], count: list.length });
    if (role === 'body' || role === 'list' || role === 'ref' || role === 'table') Object.assign(out[role], { b: false, i: false, u: '', caps: false });
  }
  return out;
}
export function target(sample, role) {
  if (sample[role]) return { ...sample[role], from: role };
  const from = NEAREST[role]?.find(r => sample[r]);
  return from ? { ...sample[from], from } : null;
}

// These fonts draw other letters or symbols on normal keys, so another font would turn the text into nonsense.
export const KEEP_FONT = /symbol|wingdings|webdings|cambria math|mt extra|bamini|tscii|^tam|shree|kruti|devlys|chanakya|baraha|nudi|vanavil|senthamil|elango|stmzh/i;

const same = (a, b, slack = 0) => a === b || Math.abs((a ?? 0) - (b ?? 0)) <= slack;
// What is different between two formats, in words
export function differences(a, b, role) {
  const out = [], heading = !['body', 'list', 'ref', 'table'].includes(role);
  if (a.font !== b.font && !KEEP_FONT.test(a.font)) out.push('font');
  if (!same(a.size, b.size)) out.push('size');
  if (heading && (a.b !== b.b || a.i !== b.i || !a.u !== !b.u || (b.caps && !a.caps))) out.push('bold, italic or capitals');
  if (role !== 'table') {
    if (a.color !== b.color) out.push('colour');
    if (a.jc !== b.jc) out.push('alignment');
    if (a.rule !== b.rule || !same(a.line, b.line, 2)) out.push('line spacing');
    if (!same(a.before, b.before, 10) || !same(a.after, b.after, 10)) out.push('space before or after');
    if (role !== 'list' && (!same(a.first, b.first, 20) || !same(a.left, b.left, 20))) out.push('indent');
  }
  return out;
}

function readPage(word, paras) {
  const sections = sectionsOf(word), read = s => {
    const size = kid(s, 'pgSz'), margin = kid(s, 'pgMar'), n = (e, k) => Math.abs(parseFloat(attr(e, k) ?? 0)), w = n(size, 'w') || 12240, h = n(size, 'h') || 15840;
    return { w, h, wide: w > h, ...Object.fromEntries(['top', 'right', 'bottom', 'left', 'header', 'footer', 'gutter'].map(k => [k, n(margin, k)])), borders: kid(s, 'pgBorders') };
  };
  const use = sections.map((s, i) => ({ ...read(s), text: paras.filter(x => x.section === i && x.text).length }));
  return [...use].sort((a, b) => a.wide - b.wide || b.text - a.text)[0] ?? read(null);
}

const PAGE = /^\s*PAGE\b/;
const pageField = part => [...all(part, 'instrText').filter(e => PAGE.test(e.textContent)), ...all(part, 'fldSimple').filter(e => PAGE.test(attr(e, 'instr') ?? ''))][0];
// Where the page number is in each section
export function readPageNumbers(word) {
  const parts = new Map(word.relations(word.main).map(r => [r.id, r.part])), now = {};
  return sectionsOf(word).map(s => {
    for (const where of ['header', 'footer']) for (const ref of kids(s, `${where}Reference`))
      if ((attr(ref, 'type') ?? 'default') === 'default') now[where] = parts.get(ref.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const type = kid(s, 'pgNumType'), out = { ...now, format: attr(type, 'fmt') ?? 'decimal', start: attr(type, 'start') };
    for (const where of ['footer', 'header']) {
      const part = now[where] && word.get(now[where]), field = part && pageField(part);
      if (!field || out.where) continue;
      const p = up(field, 'p'), r = up(field, 'r') ?? all(field, 'r')[0], tabs = all(p, 'tab').filter(t => up(t, 'r') && t.compareDocumentPosition(field) & 4).length;
      const frame = attr(kid(kid(p, 'pPr'), 'framePr'), 'xAlign');
      Object.assign(out, { where, p, jc: frame ?? (tabs ? ['left', 'center', 'right'][Math.min(tabs, 2)] : word.para(p).jc), placed: !!(frame || tabs || up(p, 'txbxContent')), run: r ? word.run(p, r) : null });
    }
    return out;
  });
}
