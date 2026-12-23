import test from 'node:test';
import assert from 'node:assert/strict';
import { askedIn, rankTopics, makePlan, addDays, daysBetween } from '../../website/syllabus/js/plan.js';
const topics = (n, done = []) => Array.from({ length: n }, (_, i) => ({ id: `t${i}`, done: done.includes(i) }));
const paper = (...asked) => ({ kind: 'paper', results: Object.fromEntries(['t0', 't1', 't2'].map(id => [id, { sections: asked.includes(id) ? [{}] : [] }])) });
const sizes = plan => plan.days.map(d => d.topics.length);
const plan = (s, today = '2026-12-23') => makePlan({ sources: [], ...s }, today);

test('counts only past papers that checked the topic', () => {
  const book = { kind: 'book', results: { t0: { sections: [{}] } } }, unchecked = { kind: 'paper', results: {} };
  assert.deepEqual(askedIn([paper('t0'), paper('t1'), book, unchecked], 't0'), { asked: 1, papers: 2 });
});
test('most asked first, ties keep syllabus order, nothing dropped', () =>
  assert.deepEqual(rankTopics(topics(3), [paper('t2'), paper('t2', 't1')]).map(t => t.id), ['t2', 't1', 't0']));
test('days cross months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-12-23', '2027-01-02'), 10);
});
test('spreads topics evenly and stops the day before the exam', () => {
  const p = plan({ topics: topics(10), exam: '2026-12-27' });
  assert.deepEqual(sizes(p), [3, 3, 2, 2]);
  assert.equal(p.days.at(-1).day, '2026-12-26');
});
test('more days than topics leaves free days at the end', () => assert.deepEqual(sizes(plan({ topics: topics(2), exam: '2027-01-20' })), [1, 1]));
test('an exam today or tomorrow puts everything today', () => {
  for (const exam of ['2026-12-23', '2026-12-24']) assert.deepEqual(sizes(plan({ topics: topics(5), exam })), [5]);
});
test('missed topics are spread again the next day', () => {
  const s = { topics: topics(4), exam: '2026-12-25' };
  const p = plan({ ...s, plan: plan(s) }, '2026-12-24');
  assert.deepEqual(sizes(p), [4]);
});
test('planning again on the same day keeps what is finished today', () => {
  const s = { topics: topics(6), exam: '2026-12-26' }, first = plan(s); // t0 and t1 today
  const p = plan({ topics: topics(6, [0, 1]), exam: s.exam, plan: first });
  assert.deepEqual(p.days[0].topics, ['t0', 't1']);
  assert.deepEqual(p.days.flatMap(d => d.topics).sort(), ['t0', 't1', 't2', 't3', 't4', 't5']);
});
test('all finished gives no days', () => assert.deepEqual(plan({ topics: topics(2, [0, 1]), exam: '2027-01-01' }).days, []));
