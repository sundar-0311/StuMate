import { openWord, all, attr, kid } from '/website/report/js/word.js';
import { readReport, profile } from '/website/report/js/report.js';
import { compare, fixReport, lossCheck } from '/website/report/js/fix.js';
import { readZip, writeZip } from '/website/report/js/zip.js';

const out = [];
const test = async (name, job) => { try { await job(); out.push(`ok    ${name}`); } catch (e) { out.push(`FAIL  ${name}\n      ${e.message}`); } };
const equal = (a, b, what = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} got ${JSON.stringify(a)}, wanted ${JSON.stringify(b)}`); };
const get = async name => (await fetch(`/report-fixer/tests/data/${name}.docx`)).arrayBuffer();
const read = async buffer => readReport(await openWord(buffer));
const [sampleFile, messyFile, styledFile] = await Promise.all(['sample', 'messy', 'styled'].map(get));
const sample = await read(sampleFile), roles = r => r.paras.filter(x => x.text && !x.inTable && x.role !== 'body').map(x => `${x.role}: ${x.text.slice(0, 24)}`);
const fix = async (s, file, choices) => { const f = await fixReport(s, file, choices), buffer = await f.blob.arrayBuffer(); return { ...f, buffer, report: await read(buffer) }; };
const refuses = async (job, text) => { try { await job(); } catch (e) { if (e.message.includes(text)) return; throw new Error(`said "${e.message}"`); } throw new Error('was accepted'); };

await test('learns the format of the sample', () => {
  const p = profile(sample), pick = ({ font, size, b, i, jc, line, first }) => [font, size, b, i, jc, line, first];
  equal(pick(p.body), ['Times New Roman', 12, false, false, 'justify', 360, 720]);
  equal(pick(p.h1), ['Times New Roman', 16, true, false, 'center', 360, 0]);
  equal(pick(p.h3), ['Times New Roman', 12, true, true, 'left', 360, 0]);
  equal([sample.page.w, sample.page.left, sample.page.right], [11906, 2160, 1440]);
  equal(sample.numbers.map(n => [n.where, n.jc, n.format]), [['footer', 'center', 'lowerRoman'], ['footer', 'center', 'decimal']]);
});
const messy = await read(messyFile);
await test('finds headings that are only bold text', () => equal(roles(messy), ['keep: SMART IRRIGATION SYSTEM', 'keep: A PROJECT REPORT', 'keep: Submitted by', 'keep: R. STUDENT', 'h1: Abstract', 'h1: CONTENTS', 'keep: CHAPTER 1 INTRODUCTION\t1', 'keep: 1.1 Overview\t1', 'keep: CHAPTER 2 METHOD\t3',
  'chapter: CHAPTER 1', 'h1: INTRODUCTION', 'h2: 1.1 Overview', 'h2: Problem statement', 'list: Saves water', 'list: Works without a network', 'list: Needs little power', 'chapter: CHAPTER 2', 'h1: METHOD', 'h2: 2.1 Block diagram', 'figcap: Fig 2.1: Block diagram', 'h2: 2.3 Results', 'tabcap: Table 2.1: Readings', 'h1: REFERENCES', 'ref: [1] B. Rao, "Watering cr', 'ref: [2] C. Iyer, "Soil senso']));
const fixed = await fix(sample, messyFile);
await test('every paragraph matches the sample afterwards', () => { for (const c of compare(sample, fixed.report)) equal([c.role, c.right], [c.role, c.total]); });
await test('the page and page numbers match the sample', () => {
  equal([fixed.report.page.w, fixed.report.page.h, fixed.report.page.left], [11906, 16838, 2160]);
  equal(fixed.report.numbers.map(n => [n.where, n.jc, n.format, n.start]), [['footer', 'center', 'lowerRoman', null], ['footer', 'center', 'decimal', '1']]);
});
await test('the words, bold words and small letters stay', () => {
  const text = r => r.paras.map(x => x.text).filter(Boolean); equal(text(fixed.report), text(messy));
  const bold = r => r.paras.filter(x => x.role === 'body').flatMap(x => x.runs.filter(y => y.format.b || y.format.i).map(y => y.text.trim())); equal(bold(fixed.report), bold(messy));
  equal(all(fixed.report.word.doc, 'vertAlign').map(e => attr(e, 'val')).filter(v => /script/.test(v)).slice(0, 2), ['subscript', 'superscript']);
});
await test('no blank lines are left before a chapter', () => { const i = fixed.report.paras.findIndex(x => x.text === 'CHAPTER 2'); equal(!!fixed.report.paras[i - 1].text, true); });
await test('a table fits inside the new margins', () => equal(all(kid(all(fixed.report.word.body, 'tbl')[0], 'tblGrid'), 'gridCol').reduce((n, c) => n + +attr(c, 'w'), 0) <= 8306, true));
await test('fixing twice changes nothing more', async () => { const again = await fix(sample, fixed.buffer); equal(again.changes, []); equal(again.report.paras.length, fixed.report.paras.length); equal(again.report.numbers.length, 2); });
await test('the sample already matches itself', async () => equal((await fix(sample, sampleFile)).changes, []));
await test('the student can correct a guess', async () => {
  const i = messy.paras.findIndex(x => x.text === 'Problem statement'), r = (await fix(sample, messyFile, new Map([[i, 'body']]))).report;
  equal(r.word.styleOf(r.paras.find(x => x.text === 'Problem statement').p).name, 'report body');
});
const styled = await fix(sample, styledFile);
await test('automatic heading numbers are neither lost nor added twice', async () => {
  const numbers = r => r.paras.filter(x => ['Introduction', 'Aim', 'Results', 'Speed', 'CONTENTS'].includes(x.text)).map(x => [x.text, x.para.numId || 0, x.para.level || 0]);
  const a = numbers(await read(styledFile)); equal(numbers(styled.report), a); equal(a.filter(x => x[1]).length, 4);
});
await test('a Tamil font, code and a sideways page are kept', () => {
  const font = t => styled.report.paras.find(x => x.text.startsWith(t)).runs[0].format.font;
  equal([font('jkpo'), font('print')], ['Bamini', 'Courier New']);
  equal(all(styled.report.word.body, 'pgSz').map(s => +attr(s, 'w') > +attr(s, 'h')).at(-1), true);
});
await test('footer text stays when a page number is added', () => { const f = styled.report.numbers.at(-1); equal([f.where, styled.report.word.get(f.footer).documentElement.textContent.includes('Department of ECE')], ['footer', true]); });
await test('says what to check by hand', () => {
  for (const s of ['tracked changes', 'Update the contents', 'special fonts']) equal([s, styled.notes.some(n => n.includes(s))], [s, true]);
  for (const s of ['comments', 'repeat: 2.3', 'typed by hand', 'acknowledgement']) equal([s, fixed.notes.some(n => n.includes(s))], [s, true]);
});
await test('a very different sample also works', async () => { for (const f of [sampleFile, styledFile]) for (const c of compare(messy, (await fix(messy, f)).report)) if (c.wanted && c.role !== 'keep') equal([c.role, c.right], [c.role, c.total]); });
await test('the safety check notices lost text', async () => {
  const word = await openWord(messyFile), t = all(word.doc, 't').map(e => e.textContent).join('');
  equal(lossCheck({ text: t }, word.files, word), []); all(word.doc, 't')[20].textContent = ''; equal(lossCheck({ text: t }, word.files, word), ['text']);
});
await test('refuses files it cannot read, with a clear reason', async () => {
  await refuses(() => openWord(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0]).buffer), 'old .doc');
  await refuses(() => openWord(new TextEncoder().encode('%PDF-1.7 hello').buffer), 'not a Word');
  await refuses(() => openWord(new ArrayBuffer(0)), 'not a Word');
  await refuses(() => openWord(messyFile.slice(0, 9000)), 'damaged');
  const other = await writeZip(new Map([['a.txt', new Uint8Array(3)]])); equal([...await readZip(await other.arrayBuffer())].map(([n, b]) => [n, b.length]), [['a.txt', 3]]);
  await refuses(async () => openWord(await other.arrayBuffer()), 'not a Word');
});
if (new URLSearchParams(location.search).has('files') ) for (const [n, f] of [['fixed', fixed], ['styled', styled]]) { const b = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); out.push(`FILE ${n} ${btoa(s)}`); }
await fetch('/', { method: 'POST', body: out.join('\n') });
