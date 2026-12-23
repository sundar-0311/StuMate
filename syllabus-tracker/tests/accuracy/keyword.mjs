import { topics, videos } from './truth.mjs';
import { findTopics } from '../../../website/syllabus/js/matcher.js';
import { vtt, book } from './sources.mjs';
import { score } from './score.mjs';
const src = { book: book() };
for (const [k, f] of Object.entries(videos)) src[k] = vtt(f);
const plain = topics.map(t => ({ name: t.name }));
for (const near of [1, 10, 25]) for (const [lab, list] of [['topic name only', plain], ['with other names', topics]])
  await score(`${near === 1 ? 'words together' : `words within ${near}`}, ${lab}`, s => findTopics(list, src[s], { near, gap: s === 'book' ? 1 : 90 }), undefined, near === 10);
