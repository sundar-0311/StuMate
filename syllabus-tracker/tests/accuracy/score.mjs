import { topics, videos } from './truth.mjs';
// run(sourceName) -> results in the shape findTopics returns. Video positions are seconds.
export async function score(label, run, sources = [...Object.keys(videos), 'book'], show = false) {
  for (const group of [sources.filter(s => s !== 'book'), sources.filter(s => s === 'book')]) {
    if (!group.length) continue;
    const n = { taught: 0, found: 0, top: 0, absent: 0, alarm: 0 }, missed = [], alarms = [];
    for (const src of group) {
      const res = await run(src), unit = src === 'book' ? 1 : 60;
      topics.forEach((t, i) => {
        const truth = t[src], secs = res[i].sections;
        if (truth === 'm') return;
        if (!truth) { n.absent++; if (secs.length) { n.alarm++; alarms.push(`${src}:${t.name}`); } return; }
        const ok = s => Math.floor(s.to / unit) >= truth[0] - 1 && Math.floor(s.from / unit) <= truth[1] + 1;
        n.taught++;
        if (secs.slice(0, 3).some(ok)) n.found++; else missed.push(`${src}:${t.name}`);
        if (secs[0] && ok(secs[0])) n.top++;
      });
    }
    console.log(`${label.padEnd(34)} ${group[0] === 'book' ? 'BOOK ' : 'VIDEO'} found ${n.found}/${n.taught}  best guess right ${n.top}/${n.taught}  false alarms ${n.alarm}/${n.absent}`);
    if (show) console.log('   missed:', missed.join(', ') || '-', '\n   alarms:', alarms.join(', ') || '-');
  }
}
