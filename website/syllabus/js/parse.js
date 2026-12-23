// Turns what a student gives us (syllabus text, YouTube link, copied transcript) into data. No page code here.

const UNIT = /^\s*(unit|module|chapter)\s*[-–—:.]?\s*([ivx]+|\d+)\b.*$/i;
const END = /^\s*(text\s*-?\s*books?|references?|reference books|course outcomes?|outcomes|total\s*:?.*(periods|hours))\b/i;

// A guess the student then corrects. Returns [{ unit, name }].
export function parseSyllabus(text) {
  const units = [{ unit: '', lines: [] }];
  let skipping = false;
  for (const line of text.replace(/\r/g, '').split('\n')) {
    if (UNIT.test(line)) { units.push({ unit: line.trim().replace(/\s+\d+(\s*(hours|hrs|periods))?$/i, ''), lines: [] }); skipping = false; }
    else if (END.test(line)) skipping = true;
    else if (!skipping && line.trim()) units.at(-1).lines.push(line.trim());
  }
  // Text above the first unit is the course title and objectives, not topics.
  const used = units.length > 1 ? units.slice(1) : units;
  const seen = new Set();
  return used.flatMap(({ unit, lines }) => {
    // Dashes or many commas mean topics run across lines; otherwise it is one topic per line.
    const flowing = (lines.join('\n').match(/ [-–—] |[–—;]|, /g) ?? []).length >= lines.length;
    return lines.join(flowing ? ' ' : '\n')
      .split(/\n|\s+-\s+|[–—;,•●▪:]|\.\s|\.$/)
      .map(t => t.replace(/^\s*(\d+(\.\d+)*[.)]?\s+|[-*]\s*)/, '').replace(/\s+/g, ' ').trim())
      .filter(t => t.length > 2 && t.length <= 100 && /\p{L}/u.test(t))
      .filter(t => !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
      .map(name => ({ unit, name }));
  });
}

export function youtubeId(link) {
  return link.trim().match(/^(?:https?:\/\/)?(?:(?:www|m)\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|live\/|embed\/)|youtu\.be\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

// Text copied from YouTube's transcript panel -> [{ pos: seconds, text }]
export function parseTranscript(text) {
  const out = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const m = raw.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?!\d)\s*(.*)$/);
    const line = m ? m[4] : raw.trim();
    if (m) out.push({ pos: (m[1] ?? 0) * 3600 + m[2] * 60 + +m[3], text: '' });
    // YouTube adds hidden lines such as "1 minute, 5 seconds" for screen readers.
    if (!line || !out.length || /^(\d+ (hours?|minutes?|seconds?)(, )?)+$/.test(line)) continue;
    const last = out.at(-1);
    last.text = last.text ? `${last.text} ${line}` : line;
  }
  return out.filter(u => u.text);
}

// True when the text is mostly in another script (Tamil, Hindi...) but the topic names are in English letters.
// YouTube writes even spoken English words in that script, so the names cannot match.
export function otherScript(text, names) {
  const latin = t => (t.match(/\p{Script=Latin}/gu) ?? []).length / ((t.match(/\p{L}/gu) ?? []).length || 1);
  return latin(text) < 0.5 && latin(names) > 0.5;
}

export function clock(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
