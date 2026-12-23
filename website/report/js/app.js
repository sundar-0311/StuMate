import { openWord } from './word.js';
import { HEADINGS, ROLES, readReport } from './report.js';
import { compare, fixReport } from './fix.js';

const $ = id => document.getElementById(id);
// Text from the files always goes in as text, never as HTML.
const el = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
const state = { sample: null, report: null }; // each: { name, buffer, data }
let choices = new Map(); // paragraph number -> part chosen by the student
let url = null;

const say = (text, error = false) => { $('message').textContent = text; $('message').className = error ? 'error' : ''; $('message').hidden = !text; };
const cm = twips => `${+(twips / 567).toFixed(1)} cm`, points = twips => +(twips / 20).toFixed(1), plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const SIDE = { left: 'left', center: 'centred', right: 'right', justify: 'justified' };

function describe(f, role) {
  const line = f.rule === 'auto' ? `${+(f.line / 240).toFixed(2)} line spacing` : `${points(f.line)} pt lines`, plain = ['body', 'list', 'ref', 'table'].includes(role);
  const style = plain ? '' : [f.b && 'bold', f.i && 'italic', f.u && 'underlined', f.caps && 'capitals'].filter(Boolean).join(' ');
  return [`${f.font} ${f.size}`, style, ...(role === 'table' ? [] : [SIDE[f.jc] ?? f.jc, line, f.before ? `${points(f.before)} pt before` : '', f.after ? `${points(f.after)} pt after` : '', role !== 'list' && f.first > 0 ? `first line ${cm(f.first)} in` : ''])].filter(Boolean).join(', ');
}
function describePage(p) {
  const long = Math.max(p.w, p.h), size = Math.abs(long - 16838) < 60 ? 'A4' : Math.abs(long - 15840) < 60 ? 'Letter' : `${cm(p.w)} × ${cm(p.h)}`;
  return `${size}, margins: left ${cm(p.left)}, right ${cm(p.right)}, top ${cm(p.top)}, bottom ${cm(p.bottom)}`;
}
function describeNumbers(list) {
  const last = list.filter(n => n.where).at(-1);
  if (!last) return 'None';
  const roman = list.some(n => n.where && /roman/i.test(n.format)) && !/roman/i.test(last.format);
  return `${last.where === 'footer' ? 'Bottom' : 'Top'} ${SIDE[last.jc] ?? last.jc}${roman ? ', i ii iii then 1 2 3' : ''}`;
}

function drawCompare() {
  const { data: sample } = state.sample, { data: report } = state.report;
  const row = (part, wanted, mine, right, note) => el('tr', {}, el('th', { scope: 'row', textContent: part }), el('td', {}, wanted, ...(note ? [el('small', { textContent: note })] : [])), el('td', { textContent: mine }), el('td', {}, el('span', { className: right.ok === undefined ? '' : right.ok ? 'right' : 'wrong', textContent: right.text })));
  const yes = ok => ({ ok, text: ok ? 'Yes' : 'No' }), page = [describePage(sample.page), describePage(report.page)], numbers = [describeNumbers(sample.numbers), describeNumbers(report.numbers)];
  $('compare').replaceChildren(row('Page', ...page, yes(page[0] === page[1])),
    row('Page number', ...numbers, numbers[0] === 'None' ? { text: 'Not changed' } : yes(numbers[0] === numbers[1])),
    ...compare(sample, report).map(c => row(ROLES[c.role], c.wanted ? describe(c.wanted, c.role) : 'Not in the sample', describe(c.mine, c.role),
      c.wanted ? { ok: c.right === c.total, text: `${c.right} of ${c.total}` } : { text: 'Not changed' },
      c.wanted && c.wanted.from !== c.role ? `Not in the sample, so it copies "${ROLES[c.wanted.from]}"` : '')));
}

function drawParts() {
  const every = $('everything').checked, { paras } = state.report.data;
  const shown = paras.map((x, i) => ({ x, i })).filter(({ x, i }) => x.text && !x.inTable && !x.inToc && (every || choices.has(i) || !x.sure || x.role === 'chapter' || HEADINGS.includes(x.role) || /cap$/.test(x.role)));
  const unsure = shown.filter(({ x, i }) => !x.sure && !choices.has(i)).length;
  $('unsure').textContent = unsure ? `${plural(unsure, 'line')} marked "Check" could be a heading or normal text. Change any that are wrong.` : 'Change any that are wrong';
  $('parts').replaceChildren(...shown.map(({ x, i }) => el('li', {}, el('span', { className: x.role, textContent: x.text.slice(0, 160), title: x.text.slice(0, 400) }),
    x.sure || choices.has(i) ? '' : el('span', { className: 'check', textContent: 'Check' }),
    el('select', { id: `part-${i}`, ariaLabel: `Part: ${x.text.slice(0, 60)}`, onchange: e => {
      choices.set(i, x.role = e.target.value); x.cover = false;
      $('done').hidden = true; drawParts(); drawCompare(); $(`part-${i}`).focus({ preventScroll: true });
    } }, ...Object.entries(ROLES).filter(([r]) => r !== 'table').map(([value, text]) => el('option', { value, textContent: text, selected: value === x.role }))))));
}

function draw() {
  const ready = !!(state.sample && state.report);
  $('review').hidden = $('action').hidden = !ready;
  $('about').hidden = ready;
  $('done').hidden = true;
  if (ready) { drawCompare(); drawParts(); }
}

async function load(which, file) {
  const box = $(which).closest('.drop'), label = box.querySelector('span');
  $('sample').disabled = $('report').disabled = $('fix').disabled = true;
  say(`Reading ${file.name}…`);
  try {
    if (file.size > 100 * 1024 * 1024) throw new Error('This file is over 100 MB. In Word, use Compress Pictures and try again.');
    const buffer = await file.arrayBuffer(), data = readReport(await openWord(buffer)), text = data.paras.filter(x => x.text).length;
    if (!text) throw new Error('This file has no text.');
    if (which === 'sample' && !data.paras.some(x => x.role === 'body')) throw new Error('This sample has no normal text to copy the format from.');
    state[which] = { name: file.name, buffer, data };
    if (which === 'report') choices = new Map();
    box.classList.add('loaded');
    box.querySelector('use').setAttribute('href', '#i-check');
    label.replaceChildren(el('b', { textContent: file.name }), el('br'), 'Choose another file');
    const headings = data.paras.filter(x => x.role === 'chapter' || HEADINGS.includes(x.role)).length;
    $(`${which}-info`).textContent = `${plural(headings, 'heading')} and ${plural(data.paras.filter(x => x.role === 'body').length, 'paragraph')} found`;
    say('');
  } catch (e) { say(`${file.name}: ${e.message}`, true); }
  finally { $('sample').disabled = $('report').disabled = $('fix').disabled = false; $(which).value = ''; }
  draw();
}

function pageChanges() {
  const { data: a } = state.sample, { data: b } = state.report, numbers = describeNumbers(a.numbers);
  return [...(describePage(a.page) !== describePage(b.page) ? ['Page size and margins'] : []), ...(numbers !== 'None' && numbers !== describeNumbers(b.numbers) ? [`Page numbers: ${numbers.toLowerCase()}`] : [])];
}

async function fix() {
  $('fix').disabled = true; $('done').hidden = true; say('Fixing your report…');
  try {
    const { blob, changes, notes } = await fixReport(state.sample.data, state.report.buffer, choices), name = state.report.name.replace(/\.docx$/i, '') + ' (fixed).docx';
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    const link = el('a', { className: 'button', href: url, download: name, textContent: 'Download again' });
    const list = items => el('ul', {}, ...items.map(textContent => el('li', { textContent })));
    $('done').replaceChildren(el('h3', { id: 'done-title', textContent: 'Your report is fixed' }),
      el('p', { className: 'hint', textContent: `Saved as "${name}". Every word, table, picture and equation was compared with your file and is still there.` }), link,
      el('div', { className: 'lists' },
        el('div', {}, el('h4', { textContent: 'Check these yourself in Word' }), list([...notes, 'Look through every page once before you submit'])),
        el('div', {}, el('h4', { textContent: 'What was changed' }), list([...pageChanges(), ...changes.map(c => `${ROLES[c.role]}: ${c.changed} of ${c.total} (${c.what.join(', ')})`)]))));
    $('done').hidden = false; say('');
    link.click();
    $('done').scrollIntoView({ block: 'start' }); $('done').focus({ preventScroll: true });
  } catch (e) { say(e.message, true); $('message').scrollIntoView({ block: 'center' }); }
  finally { $('fix').disabled = false; }
}

for (const which of ['sample', 'report']) {
  const input = $(which), box = input.closest('.drop');
  input.onchange = () => { if (input.files[0]) load(which, input.files[0]); };
  box.ondragover = e => { e.preventDefault(); if (!input.disabled) box.classList.add('over'); };
  box.ondragleave = () => box.classList.remove('over');
  box.ondrop = e => { e.preventDefault(); box.classList.remove('over'); if (!input.disabled && e.dataTransfer.files[0]) load(which, e.dataTransfer.files[0]); };
}
$('everything').onchange = drawParts;
$('fix').onclick = fix;
