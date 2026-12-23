import test from 'node:test';
import assert from 'node:assert/strict';
import { findTopics, isListingPage } from '../../website/syllabus/js/matcher.js';
const one = (name, texts, also) => findTopics([{ name, also }], texts.map((text, i) => ({ pos: i, text })))[0];
test('ignores capitals, hyphens and plurals', () => assert.equal(one('Directed Graphs', ['a DIRECTED-graph here']).status, 'mentioned'));
test('matches across caption lines', () => assert.equal(one('Hash Function', ['this is a hash', 'function']).sections[0].from, 0));
test('three close hits means discussed', () => assert.equal(one('heap', ['heap', 'heap', 'heap']).status, 'discussed'));
test('words far apart do not match', () => assert.equal(one('Hash Function', ['hash ' + 'x '.repeat(20) + 'function']).status, 'not found'));
test('other names count', () => assert.equal(one('Depth First Search', ['now DFS'], ['DFS']).status, 'mentioned'));
test('a topic with only skipped words finds nothing', () => assert.equal(one('Introduction to the', ['introduction to the']).status, 'not found'));
test('Tamil and Hindi letters are kept whole', () => assert.equal(one('வரைபடம்', ['இது வரைபடம் ஆகும்']).status, 'mentioned'));
test('contents page is skipped, normal page is not', () => {
  assert.ok(isListingPage('Heaps . . . . . . 211\n'.repeat(6)));
  assert.ok(!isListingPage('A heap is a tree.\nIt has a root.'));
});
