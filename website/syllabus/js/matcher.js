// Keyword matcher shared by the website and the extension. No AI, no dependencies.
// units: [{ pos, text }] in order. pos = seconds for a video, page number for a book.

const SKIP = new Set('a an and by for from in of on the to using with algorithm introduction'.split(' '));

export function words(text) {
  return (text.toLowerCase().replace(/['’]s\b/g, '').replace(/-\n(?=[a-z])/g, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map(stem);
}
// shortcut: crude English endings only, use a real stemmer if other languages need it
function stem(w) {
  for (const end of ['ings', 'ing', 'als', 'al', 'es', 'ed', 's', 'e'])
    if (w.endsWith(end) && w.length - end.length >= 3) return w.slice(0, -end.length);
  return w;
}

// Contents and index pages name every topic, so they would make everything look covered.
export function isListingPage(text) {
  const lines = text.split('\n');
  return (text.match(/(\. ){4,}/g) ?? []).length >= 5 || lines.filter(l => /, \d+(–\d+)?$/.test(l.trim())).length >= 10;
}

// near: how many words apart a topic's words may be. gap: hits closer than this in pos form one section.
export function findTopics(topics, units, { near = 10, gap = 1 } = {}) {
  const tokens = units.flatMap(u => words(u.text).map(w => ({ w, u })));
  return topics.map(({ name, also = [] }) => {
    const hits = new Map(); // token index -> unit
    for (const phrase of [name, ...also]) {
      const need = [...new Set(words(phrase).filter(w => !SKIP.has(w)))];
      if (!need.length) continue;
      const last = new Map();
      tokens.forEach(({ w, u }, i) => {
        if (!need.includes(w)) return;
        last.set(w, i);
        if (last.size < need.length) return;
        const start = Math.min(...last.values());
        if (i - start < Math.max(near, need.length)) { hits.set(start, tokens[start].u); last.clear(); }
      });
    }
    const sections = [];
    for (const [, u] of [...hits].sort((a, b) => a[0] - b[0])) {
      const s = sections.at(-1);
      if (s && u.pos - s.to <= gap) { s.to = u.pos; s.count++; }
      else sections.push({ from: u.pos, to: u.pos, count: 1, quote: u.text });
    }
    sections.sort((a, b) => b.count - a.count);
    const status = !sections.length ? 'not found' : sections[0].count >= 3 ? 'discussed' : 'mentioned';
    return { name, status, sections };
  });
}

// Book pages (text per page) -> units, one per line, so a result can quote the line it came from.
// Past papers keep every page: they have no contents page, and dotted lines for answers look like one.
export function pageUnits(pages, skipListings = true) {
  return pages.flatMap((text, i) => skipListings && isListingPage(text) ? [] :
    text.replace(/-\n(?=[a-z])/g, '').split('\n').filter(l => l.trim()).map(line => ({ pos: i + 1, text: line })));
}
