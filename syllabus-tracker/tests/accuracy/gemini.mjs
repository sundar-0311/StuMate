// Usage: GEMINI_API_KEY=... node gemini.mjs text|link [hash|bfs|dfs]
// text = send the transcript. link = send only the YouTube link, no transcript needed.
// Answers are saved in data/, so re-scoring does not use up the free limit. Delete them to ask again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { topics, videos } from './truth.mjs';
import { words } from '../../../website/syllabus/js/matcher.js';
import { vtt } from './sources.mjs';
import { score } from './score.mjs';
const [mode, only] = process.argv.slice(2), key = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL ?? 'gemini-flash-latest';
if (!['text', 'link'].includes(mode) || (only && !videos[only])) { console.error('Usage: node gemini.mjs text|link [hash|bfs|dfs]'); process.exit(1); }
const id = { hash: 'Nu8YGneFCWE', bfs: 'oFVYVzlvk9c', dfs: 'IBfWDYSffUU' };
const ask = `For each syllabus topic below, find where this lecture TEACHES it (not just mentions it).
Return only topics that are taught. Never guess: leave a topic out if you are unsure.
topic = its number, from and to = seconds from the start, quote = 5 to 15 words exactly as spoken there.
${topics.map((t, i) => `${i}. ${t.name}`).join('\n')}`;
const schema = { type: 'ARRAY', items: { type: 'OBJECT', required: ['topic', 'from', 'to', 'quote'],
  properties: { topic: { type: 'INTEGER' }, from: { type: 'INTEGER' }, to: { type: 'INTEGER' }, quote: { type: 'STRING' } } } };

async function answer(src) {
  const file = new URL(`data/gemini-${mode}-${src}.json`, import.meta.url);
  if (existsSync(file)) return JSON.parse(readFileSync(file));
  if (!key) throw new Error('Set GEMINI_API_KEY first');
  const parts = mode === 'link'
    ? [{ file_data: { file_uri: `https://www.youtube.com/watch?v=${id[src]}` } }, { text: ask }]
    : [{ text: `${ask}\n\nTRANSCRIPT (seconds: text)\n${vtt(videos[src]).map(u => `${u.pos}: ${u.text}`).join('\n')}` }];
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: 'application/json', responseSchema: schema,
      ...(mode === 'link' && { mediaResolution: 'MEDIA_RESOLUTION_LOW' }) } }),
  });
  const body = await r.json();
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${body.error?.message}`);
  const text = body.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('');
  if (!text) throw new Error(`Gemini returned no answer: ${body.candidates?.[0]?.finishReason ?? body.promptFeedback?.blockReason}`);
  const found = JSON.parse(text);
  console.log(src, 'tokens used:', body.usageMetadata?.totalTokenCount);
  writeFileSync(file, JSON.stringify(found));
  return found;
}
await score(`Gemini ${mode} (${model})`, async src => {
  const said = ' ' + words(vtt(videos[src]).map(u => u.text).join(' ')).join(' ') + ' ';
  const all = await answer(src);
  // Drop invented matches: the quote must really be in the transcript. A link-only website cannot do this check.
  const real = mode === 'link' ? all : all.filter(a => a.quote.trim() && said.includes(' ' + words(a.quote).join(' ') + ' '));
  console.log(src, `${all.length - real.length} of ${all.length} answers dropped, quote not in transcript`);
  return topics.map((t, i) => ({ name: t.name, sections: real.filter(a => a.topic === i) }));
}, only ? [only] : Object.keys(videos), true).catch(e => { console.error(e.message); process.exitCode = 1; });
