// A .docx is a zip of XML files. Reads and writes one with the browser's own compression.

const LIMIT = 300 * 1024 * 1024; // unpacked size, so a tiny file cannot grow until the tab crashes
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
async function pipe(bytes, stream, limit = Infinity) {
  const chunks = []; let size = 0;
  for (const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { reader.cancel(); throw new Error('This file is too large when unpacked.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(size); let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

// -> Map of file name -> bytes, in the original order
export async function readZip(buffer) {
  const v = new DataView(buffer), files = new Map(), bad = () => new Error('This Word file is damaged and cannot be read.');
  let end = v.byteLength - 22, left = LIMIT;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw bad();
  try {
    let at = v.getUint32(end + 16, true);
    for (let n = v.getUint16(end + 10, true); n > 0; n--) {
      if (v.getUint32(at, true) !== 0x02014b50) throw bad();
      const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), nameLength = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
      const name = new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength));
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), raw = new Uint8Array(buffer, start, size);
      if (method !== 0 && method !== 8) throw bad();
      const bytes = method ? await pipe(raw, new DecompressionStream('deflate-raw'), left) : raw;
      left -= bytes.length;
      if (!name.endsWith('/')) files.set(name, bytes);
      at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
  } catch (e) { throw e instanceof RangeError || e instanceof TypeError ? bad() : e; }
  return files;
}

export async function writeZip(files) {
  const parts = [], directory = []; let at = 0, directorySize = 0;
  for (const [name, bytes] of files) {
    const path = new TextEncoder().encode(name), data = await pipe(bytes, new CompressionStream('deflate-raw'));
    const head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x04034b50, true); entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true);
    for (const [d, o] of [[head, 4], [entry, 6]]) {
      d.setUint16(o, 20, true); d.setUint16(o + 2, 0x0800, true); d.setUint16(o + 4, 8, true); d.setUint16(o + 8, 0x21, true); // UTF-8 names, deflate, 1980-01-01
      d.setUint32(o + 10, crc32(bytes), true); d.setUint32(o + 14, data.length, true); d.setUint32(o + 18, bytes.length, true); d.setUint16(o + 22, path.length, true);
    }
    entry.setUint32(42, at, true);
    parts.push(head, path, data); directory.push(entry, path);
    at += 30 + path.length + data.length; directorySize += 46 + path.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.size, true); end.setUint16(10, files.size, true); end.setUint32(12, directorySize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...directory, end], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
