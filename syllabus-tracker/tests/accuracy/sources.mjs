import { readFileSync } from 'node:fs';
import { pageUnits } from '../../../website/syllabus/js/matcher.js';
const read = (file, as) => readFileSync(new URL(file, import.meta.url), as);
export function vtt(file) {
  return read(file, 'utf8').replace(/\r/g, '').split('\n\n').flatMap(b => {
    const m = b.match(/(\d+):(\d+):(\d+)\.\d+ -->.*\n([\s\S]*)/);
    return m ? [{ pos: m[1] * 3600 + m[2] * 60 + +m[3], text: m[4].replace(/\n/g, ' ') }] : [];
  });
}
// The text of each page of data/textbook.pdf, as pdf.js reads it.
export const book = () => pageUnits(JSON.parse(read('data/textbook-pages.json', 'utf8')));
