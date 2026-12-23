// Reusable interface pieces. They only draw what they are given: no saved data and no app rules in here.

// Text always goes in as text, never as HTML, because it comes from PDFs and transcripts.
export function el(tag, props = {}, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'use'));
  svg.firstChild.setAttribute('href', `#i-${name}`);
  return svg;
}
export const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener', textContent: text });
const KIND = { book: { icon: 'book-open', label: 'Textbook' }, video: { icon: 'circle-play', label: 'YouTube lecture' }, paper: { icon: 'clipboard-list', label: 'Past paper' } };
const kindTile = kind => el('span', { className: `tile ${kind}` }, icon(KIND[kind].icon));

export const STATUS = { discussed: 'Discussed', mentioned: 'Mentioned', 'not found': 'Not found', '': 'Not checked' };
const statusClass = status => status.replace(' ', '-') || 'unchecked';
export const statusBadge = status => el('span', { className: `badge ${statusClass(status)}`, textContent: STATUS[status] });

export function progressBar(label) {
  const fill = el('span'), bar = el('div', { className: 'bar', role: 'progressbar', ariaLabel: label, ariaValueMin: '0', ariaValueMax: '100' }, fill);
  bar.set = (value, max) => {
    const percent = max ? Math.round(value / max * 100) : 0;
    fill.style.transform = `scaleX(${percent / 100})`;
    bar.ariaValueNow = percent;
    return percent;
  };
  return bar;
}

// "UNIT III HASHING" -> "UNIT III" and "HASHING". The student's own wording is kept.
function splitUnit(unit) {
  const m = unit.match(/^((?:unit|module|chapter)\s*[-–—:.]?\s*(?:[ivx]+|\d+))\b[\s:.–—-]*(.*)$/i);
  return m?.[2] ? [m[1], m[2]] : ['', unit];
}

// Opens a topic in the list and moves to it.
export function showTopic(id) {
  const details = document.getElementById(`done-${id}`).nextElementSibling;
  details.open = true;
  details.firstChild.scrollIntoView({ block: 'center' });
  details.firstChild.focus({ preventScroll: true });
}

// How much is done, then the syllabus as a map: one mark per topic, in order. A mark opens its topic.
export function progressOverview(topics, statusOf) {
  const status = new Map(topics.map(t => [t.id, statusOf(t)]));
  const count = k => topics.filter(t => status.get(t.id) === k).length;
  const percent = el('strong', { className: 'figure' }), text = el('span'), bar = progressBar('Topics completed');
  // The topic list below says the same and works with a keyboard, so the marks are a mouse and touch shortcut only.
  const marks = new Map(topics.map(t => [t.id, el('button', { className: `mark ${statusClass(status.get(t.id))}`, title: `${t.name}: ${STATUS[status.get(t.id)].toLowerCase()}`, tabIndex: -1, onclick: () => showTopic(t.id) })]));
  const map = el('div', { className: 'map', ariaHidden: 'true' }, ...[...Map.groupBy(topics, t => t.unit)].map(([unit, list]) =>
    el('div', {}, ...(unit ? [el('small', { textContent: splitUnit(unit)[0] || unit, title: unit })] : []), el('div', {}, ...list.map(t => marks.get(t.id))))));
  // Marks grow as the cursor comes near, which makes small ones easier to hit.
  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    map.onpointermove = e => {
      const places = [...marks.values()].map(m => { const s = m.parentElement.getBoundingClientRect(); return [m, s.left + m.offsetLeft - m.parentElement.offsetLeft + 12, s.top + m.offsetTop - m.parentElement.offsetTop + 12]; });
      for (const [m, x, y] of places) { const near = Math.max(0, 1 - Math.hypot(e.clientX - x, e.clientY - y) / 64); m.style.scale = 1 + near * .3; m.style.zIndex = near > .6 ? 1 : ''; }
    };
    map.onpointerleave = () => { for (const m of marks.values()) m.style.scale = m.style.zIndex = ''; };
  }
  const box = el('section', { className: 'card overview', ariaLabel: 'Progress' },
    el('div', {}, el('h3', { textContent: 'Completed' }), el('p', { className: 'reading' }, percent, text), bar),
    el('div', {}, el('h3', {}, 'Covered by your resources ', el('b', { textContent: `${count('discussed') + count('mentioned')} of ${topics.length}` })), map,
      el('ul', { className: 'legend' }, ...Object.keys(STATUS).filter(count).map(k =>
        el('li', {}, el('span', { className: `mark ${statusClass(k)}` }), `${STATUS[k]} `, el('b', { textContent: count(k) }))))));
  box.update = () => {
    const done = topics.filter(t => t.done).length;
    percent.textContent = `${bar.set(done, topics.length)}%`;
    text.textContent = `${done} of ${topics.length} topics`;
    for (const t of topics) marks.get(t.id).classList.toggle('done', !!t.done);
  };
  return box;
}

// The one topic to study now. places: [[link or page number, book or video title]]
export function nextUp({ name, reason, places, onShow, onDone }) {
  return el('div', { className: 'next ruled' }, el('h3', { textContent: 'What\u2019s next' }),
    el('p', { className: 'next-name', textContent: name }),
    ...(reason ? [el('p', { className: 'hint', textContent: reason })] : []),
    ...(places.length ? [el('ul', {}, ...places.map(([where, title]) => el('li', {}, where, el('small', { textContent: title }))))] : []),
    ...(onDone ? [el('div', { className: 'next-actions' },
      el('button', { id: 'next-show', className: 'primary', textContent: 'Open topic', onclick: onShow }),
      el('button', { id: 'next-done', textContent: 'Mark as done', onclick: onDone }))] : []));
}

export function examForm({ value, min, hint, onSave, onRemove }) {
  const input = el('input', { type: 'date', id: 'exam-date', required: true, min, value });
  return el('form', { className: 'exam-form', onsubmit: e => { e.preventDefault(); onSave(input.value); } },
    el('label', {}, 'Exam date', input), el('button', { textContent: value ? 'Save date' : 'Make plan' }),
    ...(onRemove ? [el('button', { type: 'button', className: 'ghost', textContent: 'Remove plan', onclick: onRemove })] : []),
    el('p', { className: 'hint', textContent: hint }));
}

const planDay = (topics, onDone) => el('ul', {}, ...topics.map(t => el('li', { className: t.done ? 'done' : '' },
  el('input', { type: 'checkbox', className: 'tick', id: `plan-${t.id}`, checked: !!t.done, ariaLabel: `${t.name} is completed`, onchange: () => onDone(t) }),
  el('button', { className: 'name', textContent: t.name, onclick: () => showTopic(t.id) }))));

// today: topics. later: [[day name, topics]]. free: days left without topics before the exam.
export function studyPlan({ today, later, free, laterOpen, onLater, onDone }) {
  return el('div', { className: 'plan-days' },
    el('h4', { textContent: 'Today' }),
    today.length ? planDay(today, onDone) : el('p', { className: 'hint', textContent: 'Nothing left to study' }),
    ...(later.length ? [el('details', { open: laterOpen, ontoggle: e => onLater(e.target.open) },
      el('summary', { id: 'plan-later' }, `Next ${later.length === 1 ? 'day' : `${later.length} days`}`, icon('chevron-down')),
      ...later.flatMap(([day, topics]) => [el('h4', { textContent: day }), planDay(topics, onDone)]))] : []),
    ...(free ? [el('p', { className: 'hint', textContent: `${free} free ${free === 1 ? 'day' : 'days'} before the exam to revise` })] : []));
}

// The student's own text, with any web links in it made clickable below.
export function notesBox({ id, name, value, onChange }) {
  const links = el('div', { className: 'note-links' });
  const showLinks = text => links.replaceChildren(...(text.match(/https?:\/\/[^\s<>"]+/g) ?? []).map(url => link(url, url)));
  showLinks(value);
  return el('div', { className: 'notes' }, el('label', {}, 'Notes',
    el('textarea', { id: `notes-${id}`, rows: 2, value, maxLength: 5000, ariaLabel: `Notes for ${name}`, placeholder: 'Formulas, doubts or links',
      oninput: e => { showLinks(e.target.value); onChange(e.target.value); } })), links);
}

export function unitSection(unit, total, rows) {
  const [number, name] = splitUnit(unit);
  const count = el('span', { className: 'count' }), bar = progressBar(`${unit || 'Topics'} completed`);
  const box = el('section', { className: 'card unit' },
    el('header', {}, el('h3', {}, ...(number ? [el('span', { textContent: number }), ` ${name}`] : [unit || 'Topics'])), count, bar),
    el('ul', {}, ...rows));
  box.update = done => { bar.set(done, total); count.textContent = `${done} of ${total}`; };
  return box;
}

export function topicRow({ id, name, asked, hasNotes, status, done, open, kinds, content, onDone, onOpen }) {
  const noted = el('span', { className: 'noted', title: 'Has notes', hidden: !hasNotes }, icon('pencil'), el('span', { className: 'sr', textContent: 'Has notes' }));
  const row = el('li', { className: 'topic' },
    el('input', { type: 'checkbox', className: 'tick', id: `done-${id}`, checked: done, ariaLabel: `${name} is completed`, onchange: e => {
      row.classList.toggle('done', e.target.checked);
      onDone(e.target.checked);
    } }),
    el('details', { open, ontoggle: e => onOpen(e.target.open) },
      el('summary', {}, el('span', { className: 'label' }, el('span', { className: 'name', textContent: name }), ...(asked ? [el('small', { textContent: asked })] : [])),
        noted,
        ...(kinds.length ? [el('span', { className: 'kinds' }, ...kinds.map(k => icon(KIND[k].icon)))] : []),
        statusBadge(status), icon('chevron-down')),
      el('div', { className: 'result' }, ...content)));
  row.classList.toggle('done', done);
  row.setNoted = on => noted.hidden = !on;
  return row;
}

// All places in one book, video or past paper. rows: [[link or page number, quote]]
export function sourcePlaces(title, kind, rows) {
  return el('section', { className: 'found-in' },
    el('h4', {}, kindTile(kind), el('span', { textContent: title }), el('small', { textContent: kind === 'video' ? 'Times' : 'PDF pages' })),
    el('ul', {}, ...rows.map(([where, quote]) => el('li', {}, where, el('q', { textContent: quote })))));
}

export function videoList(videos) {
  return el('ul', { className: 'videos' }, ...videos.map(v => el('li', {}, icon('circle-play'),
    el('span', {}, link(`https://www.youtube.com/watch?v=${v.video}`, v.title), el('small', { textContent: v.channel })),
    el('small', { textContent: v.length }))));
}

export function resourceItem({ title, kind, summary, note, onRemove }) {
  return el('li', {}, kindTile(kind),
    el('div', {}, el('b', { textContent: title }), el('small', { textContent: summary }), ...(note ? [el('small', { className: 'note', textContent: note })] : [])),
    el('button', { type: 'button', className: 'ghost square', title: 'Remove', ariaLabel: `Remove ${title}`, onclick: onRemove }, icon('trash-2')));
}

export function subjectItem({ name, summary, current, onOpen, onDelete }) {
  const open = el('button', { type: 'button', className: 'subject-open', onclick: onOpen }, el('span', { textContent: name }), el('small', { textContent: summary }));
  if (current) open.ariaCurrent = 'true';
  return el('li', {}, open, el('button', { type: 'button', className: 'ghost square', title: 'Delete', ariaLabel: `Delete ${name}`, onclick: onDelete }, icon('trash-2')));
}

// One dialog for names and confirmations. With `value` it asks for text and gives the text, otherwise true. Cancel gives null.
export async function ask({ title, text = '', value, action, danger = false }) {
  const d = document.getElementById('dialog'), input = d.querySelector('input'), ok = d.querySelector('[value=ok]');
  d.querySelector('h2').textContent = title;
  d.querySelector('p').textContent = text;
  d.querySelector('p').hidden = !text;
  input.hidden = input.disabled = value === undefined;
  input.value = value ?? '';
  ok.textContent = action;
  ok.className = danger ? 'danger' : 'primary';
  d.returnValue = '';
  d.showModal();
  await new Promise(r => d.addEventListener('close', r, { once: true }));
  if (d.returnValue !== 'ok') return null;
  return value === undefined ? true : input.value.trim() || null;
}

// Lets a PDF be dropped on an upload box. The hidden file input stays in charge.
export function fileDrop(box) {
  const input = box.querySelector('input');
  box.addEventListener('dragover', e => { e.preventDefault(); if (!input.disabled) box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', e => {
    e.preventDefault();
    box.classList.remove('over');
    if (input.disabled || !e.dataTransfer.files.length) return;
    input.files = e.dataTransfer.files;
    input.dispatchEvent(new Event('change'));
  });
}
