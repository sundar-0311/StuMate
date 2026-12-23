// Serves the website folder on this computer only. Usage: npm start, or node serve.mjs <port>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(import.meta.dirname, 'website'), port = +(process.argv[2] ?? 8000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
createServer(async (request, response) => {
  const send = (code, body = '', headers = {}) => response.writeHead(code, { 'cache-control': 'no-cache', ...headers }).end(body);
  let file;
  try { file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); } catch { return send(400); }
  if (file !== root && !file.startsWith(root + path.sep)) return send(403);
  if (/[\\/]$/.test(file)) file += 'index.html';
  try { send(200, await readFile(file), { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); }
  catch (e) { if (e.code === 'EISDIR') send(301, '', { location: `${request.url}/` }); else send(404, 'Not found'); }
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. StuMate may already be running: open http://localhost:${port}` : e.message);
  process.exit(1);
}).listen(port, '127.0.0.1', () => console.log(`StuMate is running at http://localhost:${port}\nPress Ctrl + C to stop.`));
