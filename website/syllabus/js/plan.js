// Decides what to study first and on which day. No page code here. Days are text like '2026-12-23'.

const DAY = 864e5;
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const addDays = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

// How many of the checked past papers ask about a topic.
export function askedIn(sources, topicId) {
  const checked = sources.filter(s => s.kind === 'paper' && s.results[topicId]);
  return { asked: checked.filter(s => s.results[topicId].sections.length).length, papers: checked.length };
}

// Most asked first, then syllabus order. Every topic stays in the list, because papers can ask it in other words.
export function rankTopics(topics, sources) {
  const share = new Map(topics.map(t => { const { asked, papers } = askedIn(sources, t.id); return [t.id, papers ? asked / papers : 0]; }));
  return [...topics].sort((a, b) => share.get(b.id) - share.get(a.id));
}

// Spreads the unfinished topics from today to the day before the exam. Days left over at the end stay free.
// Topics already finished today stay in today's list, so planning again does not hand out extra work.
export function makePlan({ topics, sources, exam, plan }, today) {
  const kept = plan?.made === today ? plan.days[0]?.topics.filter(id => topics.some(t => t.id === id && t.done)) ?? [] : [];
  const left = [...kept, ...rankTopics(topics.filter(t => !t.done), sources).map(t => t.id)];
  const total = Math.max(1, daysBetween(today, exam)), days = [];
  for (let i = 0; i < total && left.length; i++) {
    const n = Math.ceil(left.length / (total - i));
    days.push({ day: addDays(today, i), topics: left.splice(0, i ? n : Math.max(n, kept.length)) });
  }
  return { made: today, days };
}
