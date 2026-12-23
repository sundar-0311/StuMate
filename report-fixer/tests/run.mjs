// Runs tests/checks.js in Chrome, because reading Word files needs the browser. Usage: npm test
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!chrome) throw new Error('Chrome was not found. Set CHROME to its path.');
const page = '<!doctype html><script type="module" src="/report-fixer/tests/checks.js"></script>';
let finish; const result = new Promise(r => finish = r);
const server = createServer(async (q, s) => {
  if (q.method === 'POST') { let t = ''; for await (const c of q) t += c; s.end(); return finish(t); }
  if (q.url.split('?')[0] === '/') { s.setHeader('content-type', 'text/html'); return s.end(page); }
  const file = path.join(root, decodeURIComponent(q.url));
  if (!file.startsWith(root + path.sep)) { s.statusCode = 403; return s.end(); }
  try { const data = await readFile(file); s.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream'); s.end(data); } catch { s.statusCode = 404; s.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const profile = await mkdtemp(path.join(tmpdir(), 'report-fixer-'));
const browser = spawn(chrome, ['--headless=new', `--user-data-dir=${profile}`, '--no-first-run', `http://127.0.0.1:${server.address().port}/${process.argv[2] ?? ''}`], { stdio: 'ignore' });
const text = await Promise.race([result, new Promise(r => setTimeout(r, 60000, 'FAIL no answer from Chrome in 60 seconds'))]);
console.log(text);
const closed = new Promise(r => browser.once('exit', r)); browser.kill(); await closed; server.close(); server.closeAllConnections();
await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {});
process.exitCode = /^FAIL/m.test(text) ? 1 : 0;
