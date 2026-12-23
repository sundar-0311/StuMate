import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSyllabus, parseTranscript, youtubeId, otherScript, clock } from '../../website/syllabus/js/parse.js';
const names = t => parseSyllabus(t).map(x => x.name);
test('dash-separated units that wrap across lines', () => {
  const t = parseSyllabus('CS301 DATA STRUCTURES\nOBJECTIVES: learn things\nUNIT IV GRAPHS 9\nRepresentation of Graphs – Breadth-first\ntraversal – Topological Sort\nTEXT BOOKS\n1. Some Author, Some Book');
  assert.deepEqual(t.map(x => x.name), ['Representation of Graphs', 'Breadth-first traversal', 'Topological Sort']);
  assert.equal(t[0].unit, 'UNIT IV GRAPHS');
});
test('one topic per line, numbered', () => assert.deepEqual(names('1. Hash Functions\n2. Open Addressing\n2.1 B-Trees'), ['Hash Functions', 'Open Addressing', 'B-Trees']));
test('commas, and repeats removed', () => assert.deepEqual(names('Module 1: Lists\nStacks, Queues, stacks'), ['Stacks', 'Queues']));
test('transcript: times on their own line, same line, hours, hidden lines', () => assert.deepEqual(
  parseTranscript('0:05\n5 seconds\nhello there\n1:02 next bit\n1:00:03\nlate'),
  [{ pos: 5, text: 'hello there' }, { pos: 62, text: 'next bit' }, { pos: 3603, text: 'late' }]));
test('transcript without times gives nothing', () => assert.deepEqual(parseTranscript('just words'), []));
test('YouTube links', () => {
  for (const l of ['https://www.youtube.com/watch?v=oFVYVzlvk9c&t=3s', 'https://youtu.be/oFVYVzlvk9c?si=x', 'https://m.youtube.com/watch?list=a&v=oFVYVzlvk9c'])
    assert.equal(youtubeId(l), 'oFVYVzlvk9c');
  assert.equal(youtubeId('https://evil.example/watch?v=oFVYVzlvk9c'), null);
});
test('clock', () => assert.deepEqual([clock(65), clock(3661)], ['1:05', '1:01:01']));
test('warns when captions are in another script', () => {
  assert.equal(otherScript('ஒரு கிராப் இருக்கும்', 'Graph'), true);
  assert.equal(otherScript('ஒரு கிராப் இருக்கும்', 'கிராப்'), false);
  assert.equal(otherScript('a graph has edges', 'Graph'), false);
});
