import test from 'node:test';
import assert from 'node:assert/strict';
import { readResults } from '../extension/search.js';
const video = (id, length) => ({ videoRenderer: { videoId: id, title: { runs: [{ text: `T ${id}` }] }, ownerText: { runs: [{ text: 'C' }] }, ...(length && { lengthText: { simpleText: length } }) } });
const page = data => `<script>var ytInitialData = ${JSON.stringify(data)};</script>`;
test('reads videos, skips live ones and repeats, keeps 5', () => {
  const r = readResults(page({ a: [video('live'), video('v1', '1:00'), video('v1', '1:00'), ...[2, 3, 4, 5, 6].map(i => video('v' + i, '2:00'))] }));
  assert.deepEqual(r.map(v => v.video), ['v1', 'v2', 'v3', 'v4', 'v5']);
  assert.deepEqual(r[0], { video: 'v1', title: 'T v1', channel: 'C', length: '1:00' });
});
test('no results is empty, a changed page is an error', () => {
  assert.deepEqual(readResults(page({})), []);
  assert.throws(() => readResults('<html>'), /changed/);
});
