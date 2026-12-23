// Fills a notebook page with a made-up subject: a different one, with different pages and times, on every visit.
const SUBJECTS = {
  'Data Structures': ['Hash functions', 'Separate chaining', 'Open addressing', 'Breadth-first traversal', 'Depth-first traversal', 'Topological sort', 'Shortest path'],
  'Operating Systems': ['Process states', 'CPU scheduling', 'Semaphores', 'Deadlock avoidance', 'Paging', 'Page replacement', 'Disk scheduling'],
  'Engineering Physics': ['Simple harmonic motion', 'Interference of light', 'Diffraction grating', 'Laser action', 'Optical fibres', 'Photoelectric effect', 'Energy bands'],
  'Database Systems': ['ER diagrams', 'Relational algebra', 'SQL joins', 'Normal forms', 'Transactions', 'Two-phase locking', 'B+ tree indexing'],
  'Computer Networks': ['OSI model', 'Error detection', 'Sliding window', 'Subnetting', 'Distance vector routing', 'TCP handshake', 'Congestion control'],
  'Thermodynamics': ['Zeroth law', 'Work and heat', 'First law', 'Carnot cycle', 'Entropy', 'Rankine cycle', 'Otto cycle'],
};
const between = (low, high) => low + Math.floor(Math.random() * (high - low + 1));

export function fillNotebook(page) {
  const names = Object.keys(SUBJECTS), name = names[between(0, names.length - 1)], done = between(1, 4);
  let at = between(12, 90), minute = between(1, 6);
  page.querySelector('b').textContent = name;
  page.style.setProperty('--line', done); // the marker sits on the next topic to study
  page.querySelector('ul').replaceChildren(...SUBJECTS[name].map((topic, i) => {
    at += between(3, 28); minute += between(3, 9);
    const row = document.createElement('li'), title = document.createElement('span'), place = document.createElement('small');
    row.className = i < done ? 'done' : '';
    title.textContent = topic;
    place.textContent = Math.random() < .65 ? `p. ${at}` : `${minute}:${String(between(0, 59)).padStart(2, '0')}`;
    row.append(title, place);
    return row;
  }));
}
