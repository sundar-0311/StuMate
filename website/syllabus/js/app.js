import { findTopics, pageUnits } from './matcher.js';
import { parseSyllabus, parseTranscript, youtubeId, otherScript, clock } from './parse.js';
import { askedIn, rankTopics, makePlan, daysBetween } from './plan.js';
import { fillNotebook } from '../../shared/sample.js';
import { el, icon, link, ask, fileDrop, progressOverview, nextUp, examForm, studyPlan, notesBox, showTopic, unitSection, topicRow, sourcePlaces, videoList, resourceItem, subjectItem } from './components.js';

const KEY = 'syllabus-tracker', $ = id => document.getElementById(id);
// state.subjects: [{ id, name, topics: [{ id, unit, name, also, done, notes }], sources: [{ id, kind, title, video, results }], exam, plan }]
// kind is 'book', 'video' or 'paper'. A paper shows what is asked, so it never counts as a place where a topic is taught.
// results[topicId] = { status, sections }. A missing entry means that topic was not checked in that source.
const state = load();
const texts = new Map(); // source id -> units. Kept only until the page closes, so edited topics can be checked again.
const files = new Map(); // source id -> blob link to the chosen PDF
const suggested = new Map(); // search text -> videos found for a missing topic
const hasHelper = () => !!document.documentElement.dataset.trackerHelper;
const syllabusPanel = $('syllabus-panel'); // sits in the page on the first screen, in the side panel after that
const opened = new Set(); // ids of the topics whose results are showing
let draft = null;        // topic list being edited
let examOpen = false, laterOpen = false; // parts of the study plan that are showing

function load() {
  const raw = localStorage.getItem(KEY);
  try { const s = JSON.parse(raw); if (Array.isArray(s?.subjects)) return s; } catch { /* handled below */ }
  if (raw) localStorage.setItem(`${KEY}-damaged`, raw); // keep it rather than overwrite it
  return { subjects: [], current: null };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { say('Could not save: this browser\'s storage is full or blocked. Your latest change will be lost when you close the page.', 'error'); }
}
// kind: '' disappears by itself, 'busy' stays until the next message, 'error' stays until dismissed.
function say(text, kind = '') {
  clearTimeout(say.timer);
  $('message').textContent = /[.!?] \S/.test(text) ? text : text.trim().replace(/\.$/, ''); // one short line needs no full stop
  $('toast').className = kind;
  $('toast').hidden = !text;
  if (text && !kind) say.timer = setTimeout(() => say(''), 8000);
}
const subject = () => state.subjects.find(s => s.id === state.current);

function addSubject(name) {
  const s = { id: crypto.randomUUID(), name, topics: [], sources: [] };
  state.subjects.push(s);
  state.current = s.id;
  return s;
}
function needSubject() {
  return subject() ?? addSubject('My subject');
}

function check(source, topics) {
  const units = texts.get(source.id);
  if (!units) return;
  findTopics(topics, units, { gap: source.kind === 'video' ? 90 : 1 }).forEach(({ status, sections }, i) => {
    source.results[topics[i].id] = { status, sections: sections.slice(0, 5).map(s => ({ ...s, quote: s.quote.slice(0, 160) })) };
  });
}

async function readPdf(file, onPage = () => {}) {
  const pdfjs = await import('../vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    const doc = await task.promise, pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const { items } = await (await doc.getPage(i)).getTextContent();
      pages.push(items.map(t => t.str + (t.hasEOL ? '\n' : '')).join(''));
      if (i % 20 === 0) onPage(i, doc.numPages);
    }
    // Scanner apps stamp a short line such as "Scanned with CamScanner" on each picture, so a few letters are not enough.
    if (pages.filter(p => p.trim().length > 40).length < pages.length / 4)
      throw new Error('This PDF has little or no text. It is probably scanned pictures, which cannot be searched.');
    return pages;
  } catch (e) {
    if (e.name === 'PasswordException') throw new Error('This PDF is locked with a password.');
    if (e.name === 'InvalidPDFException') throw new Error('This file is not a readable PDF.');
    throw e;
  } finally { task.destroy(); }
}

// Runs one job at a time and shows any error instead of failing silently.
async function busy(input, job) {
  const controls = [...document.querySelectorAll('#add, #syllabus-panel, #bar')].flatMap(x => [...x.querySelectorAll('input, button, select, textarea')]);
  controls.forEach(c => c.disabled = true);
  try { await job(); } catch (e) { say(e.message, 'error'); }
  finally {
    controls.forEach(c => c.disabled = false);
    if (input) input.value = '';
    render();
  }
}

function importSyllabus(text) {
  const s = needSubject(), list = draft ?? structuredClone(s.topics);
  const have = new Set(list.map(t => t.name.toLowerCase()));
  const found = parseSyllabus(text).filter(t => !have.has(t.name.toLowerCase()));
  if (!found.length) throw new Error('No new topics found in that text. You can add topics by hand with "Edit topics".');
  draft = [...list, ...found.map(t => ({ id: crypto.randomUUID(), also: [], ...t }))];
  syllabusPanel.open = false;
  say(`Found ${found.length} topics. Correct the list and add other names, then save.`);
}

// Asks the helper extension (extension/bridge.js). ask = { video } for a transcript or { search } for videos.
function askHelper(ask) {
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const finish = (settle, value) => { clearTimeout(timer); removeEventListener('message', onReply); settle(value); };
    const timer = setTimeout(() => finish(reject, new Error('YouTube took too long. Try again.')), 100000);
    const onReply = e => {
      if (e.source !== window || e.data?.type !== 'helper-reply' || e.data.id !== id) return;
      if (e.data.error) finish(reject, new Error(e.data.error)); else finish(resolve, e.data);
    };
    addEventListener('message', onReply);
    postMessage({ type: 'helper-request', id, ask }, location.origin);
  });
}

function addSource(source, units) {
  const s = subject();
  // Adding the same book or video again replaces it, which also checks topics changed since.
  const old = s.sources.find(o => o.kind === source.kind && (source.video ? o.video === source.video : o.title === source.title));
  const full = { id: old?.id ?? crypto.randomUUID(), results: {}, ...source };
  if (old) s.sources[s.sources.indexOf(old)] = full; else s.sources.push(full);
  texts.set(full.id, units);
  full.note = otherScript(units.map(u => u.text).join(' '), s.topics.map(t => t.name).join(' '))
    ? 'Not in English letters, so most topics will be missed. Add other names in the same letters, e.g. கிராப் or ग्राफ for graph.' : '';
  check(full, s.topics);
  save();
  const n = Object.values(full.results).filter(r => r.sections.length).length;
  say(`${full.title}: found ${n} of ${s.topics.length} topics. ${full.note}`);
  return full;
}
function needTopics() {
  if (draft) throw new Error('Save your topic list first.');
  if (!subject()?.topics.length) throw new Error('Add your syllabus first, so there are topics to look for.');
}

async function saveDraft() {
  const left = new Set(draft.filter(t => t.name.trim()).map(t => t.id));
  const lost = needSubject().topics.filter(t => t.notes && !left.has(t.id));
  if (lost.length && !await ask({ title: 'Delete notes too?', text: `You removed topics that have notes: ${lost.map(t => t.name).join(', ')}`, action: 'Delete', danger: true })) return;
  const s = needSubject(), before = new Map(s.topics.map(t => [t.id, JSON.stringify([t.name, t.also])]));
  s.topics = draft.map(t => ({ ...t, name: t.name.trim() })).filter(t => t.name);
  const changed = s.topics.filter(t => before.get(t.id) !== JSON.stringify([t.name, t.also]));
  const keep = new Set(s.topics.map(t => t.id));
  for (const src of s.sources) {
    for (const id of Object.keys(src.results)) if (!keep.has(id) || changed.some(t => t.id === id)) delete src.results[id];
    check(src, changed);
  }
  draft = null;
  if (s.exam) replan(s);
  if (s.topics.length && !s.sources.length) $('book-panel').open = true; // the next step
  say('');
  save();
  render();
}
function edit(topics) { draft = topics; say(''); render(); }
const newTopic = unit => ({ id: crypto.randomUUID(), unit, name: '', also: [] });

const pageHead = (title, text, ...more) => $('head').replaceChildren(el('div', { className: 'page-head' }, el('h2', { textContent: title }), el('p', { textContent: text }), ...more));

function renderEditor(box) {
  const rows = el('div', { className: 'edit-rows' });
  const row = t => {
    const r = el('div', { className: 'edit' },
      el('input', { value: t.name, ariaLabel: 'Topic', placeholder: 'Topic', oninput: e => t.name = e.target.value }),
      el('input', { value: t.also.join(', '), ariaLabel: `Other names for ${t.name || 'this topic'}`, placeholder: 'e.g. DFS',
        oninput: e => t.also = e.target.value.split(',').map(x => x.trim()).filter(Boolean) }),
      el('button', { className: 'ghost square', title: 'Remove', ariaLabel: `Remove ${t.name || 'topic'}`, onclick: () => { draft.splice(draft.indexOf(t), 1); r.remove(); } }, icon('trash-2')));
    return r;
  };
  let unit = null;
  for (const t of draft) {
    if (t.unit !== unit) { unit = t.unit; if (unit) rows.append(el('h3', { textContent: unit })); }
    rows.append(row(t));
  }
  pageHead('Edit topics', 'Add other names a teacher might say, separated by commas. This finds many more topics.');
  box.append(el('section', { className: 'card editor' },
      el('div', { className: 'edit labels', ariaHidden: 'true' }, el('span', { textContent: 'Topic' }), el('span', { textContent: 'Other names' })), rows,
      el('div', { className: 'edit-actions' },
        el('button', { className: 'primary', textContent: 'Save topics', onclick: saveDraft }),
        el('button', { onclick: () => {
          const t = newTopic(draft.at(-1)?.unit ?? '');
          draft.push(t); const r = row(t); rows.append(r); r.querySelector('input').focus();
        } }, icon('plus'), 'Add a topic'),
        el('button', { className: 'ghost', textContent: 'Cancel', onclick: () => edit(null) }))));
}

function place(source, s) {
  if (source.kind === 'video') return link(`https://www.youtube.com/watch?v=${source.video}&t=${s.from}s`, clock(s.from));
  const pages = s.from === s.to ? `${s.from}` : `${s.from}–${s.to}`;
  const label = `p. ${pages}`;
  if (!files.has(source.id)) return el('b', { textContent: label });
  return Object.assign(link(`${files.get(source.id)}#page=${s.from}`, label), { ariaLabel: `PDF page ${pages}` });
}

const HELP = {
  'not found': 'Not found in your books and videos. It may be there in other words, so check before you skip it.',
  '': 'Add a textbook or a YouTube lecture to see where this is taught',
};
const teaching = s => s.sources.filter(x => x.kind !== 'paper');
function statusOf(s, t) {
  const all = teaching(s).map(x => x.results[t.id]?.status);
  return ['discussed', 'mentioned', 'not found'].find(k => all.includes(k)) ?? '';
}

function findVideos(s, t) {
  const search = `${s.name === 'My subject' ? '' : s.name} ${t.name}`.trim();
  if (suggested.has(search)) return videoList(suggested.get(search));
  // Without the extension a website cannot read YouTube, so open the search page instead.
  if (!hasHelper()) return link('https://www.youtube.com/results?' + new URLSearchParams({ search_query: search }), 'Search YouTube');
  const label = text => button.replaceChildren(icon('search'), text);
  const button = el('button', { className: 'find', ariaLabel: `Find videos for ${t.name}`, onclick: async () => {
    button.disabled = true;
    label('Searching…');
    try {
      const { videos } = await askHelper({ search });
      if (!videos.length) throw new Error(`YouTube found no videos for "${search}".`);
      suggested.set(search, videos);
      button.replaceWith(videoList(videos));
    } catch (e) { say(e.message, 'error'); button.disabled = false; label('Find videos'); }
  } });
  label('Find videos');
  return button;
}

const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const dayName = day => new Date(day).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const replan = s => { s.plan = makePlan(s, today()); };
const askedText = (s, t) => { const { asked, papers } = askedIn(s.sources, t.id); return asked ? `Asked in ${asked} of ${papers} paper${papers === 1 ? '' : 's'}` : ''; };

// What's next, beside the study plan.
function guide(s, redraw) {
  const now = today(), byId = new Map(s.topics.map(t => [t.id, t])), ahead = s.exam >= now;
  const planned = new Set(s.plan?.days.flatMap(d => d.topics));
  // A new day, or an unticked topic that is in no day, needs a new plan.
  if (ahead && (s.plan?.made !== now || s.topics.some(t => !t.done && !planned.has(t.id)))) { replan(s); save(); }
  const days = ahead ? s.plan.days.map(d => ({ day: d.day, topics: d.topics.map(id => byId.get(id)).filter(Boolean) })) : [];
  const todays = days[0]?.topics ?? [];
  const next = (ahead ? days.flatMap(d => d.topics) : rankTopics(s.topics, s.sources)).find(t => !t.done);
  const tick = t => $(`done-${t.id}`).click(); // the topic row does the saving
  const setExam = exam => { s.exam = exam; if (exam) replan(s); else delete s.plan; examOpen = false; save(); redraw(); };

  const doneToday = todays.length && !todays.includes(next) ? 'Today\u2019s topics are done. This one is from a later day.' : '';
  const nextPart = next ? nextUp({ name: next.name, reason: doneToday || askedText(s, next),
    places: teaching(s).filter(x => x.results[next.id]?.sections.length).slice(0, 3).map(x => [place(x, x.results[next.id].sections[0]), x.title]),
    onShow: () => showTopic(next.id), onDone: () => tick(next) })
    : nextUp({ name: 'Every topic is done', reason: 'Untick a topic to study it again', places: [] });

  const left = ahead ? daysBetween(now, s.exam) : 0, form = !ahead || examOpen;
  const plan = el('div', { className: 'plan' },
    el('header', {}, el('h3', {}, 'Study plan', ...(ahead ? [el('small', { textContent: `Exam ${dayName(s.exam)}, ${left === 0 ? 'today' : left === 1 ? 'tomorrow' : `${left} days left`}` })] : [])),
      ...(ahead ? [el('button', { id: 'exam-change', className: 'ghost', textContent: examOpen ? 'Cancel' : 'Change', onclick: () => { examOpen = !examOpen; redraw(); } })] : [])),
    form ? examForm({ value: ahead ? s.exam : '', min: now, onSave: setExam, onRemove: ahead ? () => setExam(undefined) : null,
      hint: s.exam && !ahead ? 'Your last exam date has passed. Choose the next one.' : 'Your unfinished topics are spread over the days left, most asked first' })
      : studyPlan({ today: todays, later: days.slice(1).map(d => [dayName(d.day), d.topics]), free: Math.max(0, Math.max(1, left) - Math.max(1, days.length)),
        laterOpen, onLater: open => laterOpen = open, onDone: tick }));
  return el('section', { className: 'card guide', ariaLabel: 'What to study' }, nextPart, plan);
}

// Redrawing replaces the focused control, so give focus back to the new one.
function keepFocus(draw) {
  const { id, selectionStart: from, selectionEnd: to, tagName } = document.activeElement ?? {};
  draw();
  if (!id || document.activeElement?.id === id) return;
  $(id)?.focus({ preventScroll: true });
  if (tagName === 'TEXTAREA') $(id)?.setSelectionRange(from, to);
}

function renderTopics(box, s) {
  const doneIn = list => list.filter(t => t.done).length;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const kinds = k => s.sources.filter(x => x.kind === k).length;
  const overview = progressOverview(s.topics, t => statusOf(s, t));
  overview.update();
  const redrawGuide = () => keepFocus(() => {
    const old = guideCard, scroll = old.querySelector('.plan-days')?.scrollTop;
    guideCard = guide(s, redrawGuide);
    old.replaceWith(guideCard);
    guideCard.querySelector('.plan-days')?.scrollTo(0, scroll ?? 0);
  });
  let guideCard = guide(s, redrawGuide);
  pageHead(s.name, `${plural(s.topics.length, 'topic')}, ${plural(kinds('book'), 'textbook')}, ${plural(kinds('video'), 'lecture')}, ${plural(kinds('paper'), 'past paper')}`,
    el('button', { className: 'to-resources', onclick: () => {
      $('add').scrollIntoView(); $('book-panel').querySelector('summary').focus({ preventScroll: true });
    } }, icon('plus'), 'Add resources'));
  box.append(guideCard, overview, el('div', { className: 'list-head' }, el('h2', { textContent: 'Topics' }),
    el('button', { onclick: () => edit(structuredClone(s.topics)) }, icon('list-checks'), 'Edit topics')));
  for (const [unit, topics] of Map.groupBy(s.topics, t => t.unit)) {
    const section = unitSection(unit, topics.length, topics.map(t => {
      const status = statusOf(s, t), found = teaching(s).filter(src => src.results[t.id]?.sections.length);
      const papers = s.sources.filter(src => src.kind === 'paper' && src.results[t.id]?.sections.length);
      const places = list => list.map(src => sourcePlaces(src.title, src.kind, src.results[t.id].sections.map(p => [place(src, p), p.quote])));
      const row = topicRow({ id: t.id, name: t.name, asked: askedText(s, t), hasNotes: !!t.notes, status, done: !!t.done, open: opened.has(t.id), kinds: [...new Set(found.map(src => src.kind))],
        content: [...(found.length ? places(found) : [el('p', { className: 'hint', textContent: HELP[status] }), findVideos(s, t)]), ...places(papers),
          notesBox({ id: t.id, name: t.name, value: t.notes ?? '', onChange: text => { t.notes = text.trim() ? text : ''; row.setNoted(!!t.notes); save(); } })],
        onOpen: open => { if (open) opened.add(t.id); else opened.delete(t.id); },
        onDone: done => {
          t.done = done;
          save();
          overview.update();
          section.update(doneIn(topics));
          redrawGuide();
        } });
      return row;
    }));
    section.update(doneIn(topics));
    box.append(section);
  }
}

function renderStart(box) {
  pageHead(subject() ? `Add the syllabus for ${subject().name}` : 'Find where each syllabus topic is taught',
    'Your syllabus becomes a topic list. Then add a textbook or a YouTube lecture to see the pages and times for each topic.');
  box.append(syllabusPanel,
    el('button', { className: 'ghost', onclick: () => { needSubject(); edit([newTopic('')]); } }, icon('type'), 'Type the topics yourself'));
}

function render() { keepFocus(draw); }
function draw() {
  const s = subject(), box = $('topics'), start = !draft && !s?.topics.length;
  $('subject-list').replaceChildren(...state.subjects.map(x => subjectItem({ name: x.name, current: x.id === state.current,
    summary: x.topics.length ? `${x.topics.filter(t => t.done).length} of ${x.topics.length} topics done` : 'No topics yet',
    onOpen: () => openSubject(x.id), onDelete: () => deleteSubject(x) })));
  $('subjects-button').hidden = !state.subjects.length;
  $('options-button').hidden = !s;
  $('layout').classList.toggle('start', start);
  $('add').hidden = start;
  $('example').hidden = !start;
  $('book-panel').hidden = $('video-panel').hidden = $('paper-panel').hidden = !!draft;
  $('sources-count').textContent = s?.sources.length || '';
  $('sources-empty').hidden = !!s?.sources.length;
  $('sources').replaceChildren(...(s?.sources ?? []).map(src => {
    const unchecked = s.topics.filter(t => !src.results[t.id]).length;
    const note = unchecked ? `${unchecked} topic${unchecked > 1 ? 's' : ''} not checked. Add it again to check.`
      : src.kind === 'book' && !files.has(src.id) ? 'Choose this PDF again to open its pages' : '';
    return resourceItem({ title: src.title, kind: src.kind, note: [src.note, note].filter(Boolean).join(' '),
      summary: `${src.kind === 'paper' ? 'Asks about' : 'Covers'} ${s.topics.filter(t => src.results[t.id]?.sections.length).length} of ${s.topics.length} topics`,
      onRemove: async () => {
        if (!await ask({ title: `Remove "${src.title}"?`, text: src.kind === 'paper' ? 'Its questions are removed from your topics' : 'Its pages and times are removed from your topics', action: 'Remove', danger: true })) return;
        s.sources.splice(s.sources.indexOf(src), 1); if (src.kind === 'paper' && s.exam) replan(s); save(); render();
      } });
  }));
  const view = `${s?.id} ${start} ${!!draft}`; // a different screen starts at its top
  if (box.dataset.view !== view) { box.dataset.view = view; scrollTo(0, 0); }
  box.replaceChildren();
  if (start) { renderStart(box); syllabusPanel.open = true; return; }
  if (syllabusPanel.parentElement !== $('add')) { syllabusPanel.open = false; $('add').append(syllabusPanel); }
  if (draft) renderEditor(box); else renderTopics(box, s);
}

$('syllabus-file').onchange = e => { const f = e.target.files[0]; if (f) busy(e.target, async () => { say('Reading your syllabus…', 'busy'); importSyllabus((await readPdf(f)).join('\n')); }); };
$('syllabus-form').onsubmit = e => { e.preventDefault(); busy(null, () => { importSyllabus($('syllabus-text').value); e.target.reset(); }); };
$('book-file').onchange = e => { const f = e.target.files[0]; if (f) busy(e.target, async () => {
  needTopics();
  say(`Reading ${f.name}…`, 'busy');
  const pages = await readPdf(f, (i, n) => say(`Reading ${f.name}: page ${i} of ${n}`, 'busy'));
  const src = addSource({ kind: 'book', title: f.name.replace(/\.pdf$/i, '') }, pageUnits(pages));
  if (files.has(src.id)) URL.revokeObjectURL(files.get(src.id));
  files.set(src.id, URL.createObjectURL(f));
  $('book-panel').open = false;
}); };
$('paper-file').onchange = e => { const list = [...e.target.files]; if (list.length) busy(e.target, async () => {
  needTopics();
  const s = subject(), added = [], failed = [];
  for (const f of list) {
    say(`Reading ${f.name}…`, 'busy');
    try {
      const src = addSource({ kind: 'paper', title: f.name.replace(/\.pdf$/i, '') }, pageUnits(await readPdf(f), false));
      if (files.has(src.id)) URL.revokeObjectURL(files.get(src.id));
      files.set(src.id, URL.createObjectURL(f));
      added.push(src);
    } catch (err) { failed.push(`Could not use ${f.name}: ${err.message}`); } // one bad file must not stop the others
  }
  if (added.length && s.exam) { replan(s); save(); }
  const asked = s.topics.filter(t => added.some(src => src.results[t.id]?.sections.length)).length;
  const text = added.length ? `Added ${added.length} past paper${added.length === 1 ? '' : 's'}, asking about ${asked} of ${s.topics.length} topics.` : '';
  say([text, ...failed, ...new Set(added.map(src => src.note))].filter(Boolean).join(' '), failed.length ? 'error' : '');
  if (added.length) $('paper-panel').open = false;
}); };
$('video-form').onsubmit = e => { e.preventDefault(); busy(null, async () => {
  needTopics();
  const video = youtubeId($('video-link').value), pasted = $('video-text').value.trim();
  if (!video) throw new Error('That does not look like a YouTube video link.');
  if (!pasted && !hasHelper()) {
    $('paste-panel').open = true;
    throw new Error('Install the helper extension to use only a link, or paste the transcript.');
  }
  if (!pasted) say('Getting the transcript from YouTube. Leave the new tab open, it closes by itself…', 'busy');
  const { units, title } = pasted ? { units: parseTranscript(pasted) } : await askHelper({ video });
  if (!units.length) throw new Error('No times found in the transcript. Copy it with the times showing, like 0:15.');
  addSource({ kind: 'video', title: $('video-title').value.trim() || title || `Video ${video}`, video }, units);
  e.target.reset();
  $('paste-panel').open = $('video-panel').open = false;
}); };
const leaveDraft = async () => !draft || ask({ title: 'Leave without saving?', text: 'Your topic changes will be lost', action: 'Leave', danger: true });
async function openSubject(id) {
  $('subjects').hidePopover();
  if (id === state.current || !await leaveDraft()) return;
  draft = null; state.current = id; say(''); save(); render();
}
async function deleteSubject({ id, name }) {
  if (!await ask({ title: `Delete "${name}"?`, text: 'Its topics, notes, ticks and results are deleted. This cannot be undone.', action: 'Delete subject', danger: true })) return;
  state.subjects = state.subjects.filter(s => s.id !== id); // by id, because another tab may have saved while the question was open
  if (id === state.current) { state.current = state.subjects[0]?.id ?? null; draft = null; }
  save(); render(); say(`Deleted "${name}"`);
}
$('new-subject').onclick = async () => {
  if (!await leaveDraft()) return;
  const name = await ask({ title: 'New subject', text: 'Use the full name, such as Data Structures. Video searches use it too.', value: '', action: 'Create subject' });
  if (!name) return;
  draft = null; addSubject(name); say(''); save(); render();
};
// The bar moves when the page scrolls, so place each menu under its button when it opens
for (const menu of [$('subjects'), $('options')]) menu.onbeforetoggle = () => {
  const { bottom, right } = $(`${menu.id}-button`).getBoundingClientRect();
  menu.style.setProperty('--top', `${bottom + 4}px`);
  menu.style.setProperty('--right', `${right}px`);
};
$('options').onclick = () => $('options').hidePopover();
$('edit-topics').onclick = () => { if (!draft) edit(subject().topics.length ? structuredClone(subject().topics) : [newTopic('')]); };
$('rename-subject').onclick = async () => {
  const s = subject(), name = await ask({ title: 'Rename subject', value: s.name, action: 'Rename' });
  if (name) { s.name = name; save(); render(); }
};
$('delete-subject').onclick = () => deleteSubject(subject());
// Another tab saved: take its data, or this tab would later write old notes over it.
addEventListener('storage', e => {
  if (e.key !== KEY) return;
  const { current } = state;
  Object.assign(state, load());
  if (state.subjects.some(s => s.id === current)) state.current = current;
  if (!draft) render();
});
$('toast-close').onclick = () => say('');
fillNotebook(document.querySelector('.notebook'));
document.querySelectorAll('.drop').forEach(fileDrop);
render();
