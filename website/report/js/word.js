// Opens a Word file and works out how each piece of text really looks. No report rules here.
import { readZip, writeZip } from './zip.js';

export const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const RELS = 'http://schemas.openxmlformats.org/package/2006/relationships', TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types';

export const kids = (e, name) => e ? [...e.children].filter(c => c.localName === name && c.namespaceURI === W) : [];
export const kid = (e, name) => kids(e, name)[0];
export const all = (e, name) => [...e.getElementsByTagNameNS(W, name)];
export const attr = (e, name) => e?.getAttributeNS(W, name) || null;
export const up = (e, name) => { while ((e = e.parentElement)) if (e.localName === name) return e; return null; };
const on = e => !['0', 'false', 'off', 'none'].includes(attr(e, 'val'));
const num = (e, name) => { const n = parseFloat(attr(e, name)); return Number.isFinite(n) ? n : undefined; };

// Word calls a file damaged when these children are in another order.
const ORDER = {
  pPr: 'pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange',
  rPr: 'rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange',
  sectPr: 'headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange',
  style: 'name aliases basedOn next link autoRedefine hidden uiPriority semiHidden unhideWhenUsed qFormat locked personal personalCompose personalReply rsid pPr rPr tblPr trPr tcPr tblStylePr',
  p: 'pPr', r: 'rPr', numPr: 'ilvl numId',
  settings: 'writeProtection view zoom removePersonalInformation removeDateAndTime doNotDisplayPageBoundaries displayBackgroundShape printPostScriptOverText printFractionalCharacterWidth printFormsData embedTrueTypeFonts embedSystemFonts saveSubsetFonts saveFormsData mirrorMargins alignBordersAndEdges bordersDoNotSurroundHeader bordersDoNotSurroundFooter gutterAtTop hideSpellingErrors hideGrammaticalErrors activeWritingStyle proofState formsDesign attachedTemplate linkStyles stylePaneFormatFilter stylePaneSortMethod documentType mailMerge revisionView trackRevisions doNotTrackMoves doNotTrackFormatting documentProtection autoFormatOverride styleLockTheme styleLockQFSet defaultTabStop autoHyphenation consecutiveHyphenLimit hyphenationZone doNotHyphenateCaps showEnvelope summaryLength clickAndTypeStyle defaultTableStyle evenAndOddHeaders bookFoldRevPrinting bookFoldPrinting bookFoldPrintingSheets drawingGridHorizontalSpacing drawingGridVerticalSpacing displayHorizontalDrawingGridEvery displayVerticalDrawingGridEvery doNotUseMarginsForDrawingGridOrigin drawingGridHorizontalOrigin drawingGridVerticalOrigin doNotShadeFormData noPunctuationKerning characterSpacingControl printTwoOnOne strictFirstAndLastChars noLineBreaksAfter noLineBreaksBefore savePreviewPicture doNotValidateAgainstSchema saveInvalidXml ignoreMixedContent alwaysShowPlaceholderText doNotDemarcateInvalidXml saveXmlDataOnly useXSLTWhenSaving saveThroughXslt showXMLTags alwaysMergeEmptyNamespace updateFields',
};
for (const k in ORDER) ORDER[k] = ORDER[k].split(' ');

export const make = (parent, name) => parent.ownerDocument.createElementNS(W, `w:${name}`);
// Gets or creates a child in the right place and sets its attributes. A null value removes the attribute.
export function put(parent, name, attrs = {}) {
  let e = kid(parent, name);
  if (!e) {
    const order = ORDER[parent.localName] ?? [], rank = order.indexOf(name);
    e = make(parent, name);
    const next = [...parent.children].find(c => order.indexOf(c.localName) > rank || (rank >= 0 && !order.includes(c.localName) && parent.localName !== 'style'));
    parent.insertBefore(e, next ?? null);
  }
  for (const [k, v] of Object.entries(attrs)) if (v === null) e.removeAttributeNS(W, k); else e.setAttributeNS(W, `w:${k}`, v);
  return e;
}
export const drop = (parent, ...names) => { for (const n of names) for (const e of kids(parent, n)) e.remove(); };

function readRun(rPr, base) {
  if (!rPr) return base;
  const out = { ...base };
  for (const e of rPr.children) {
    if (e.namespaceURI !== W) continue;
    switch (e.localName) {
      case 'rFonts': out.font = attr(e, 'asciiTheme') ? { theme: attr(e, 'asciiTheme') } : attr(e, 'ascii') ?? attr(e, 'hAnsi') ?? out.font; break;
      case 'sz': out.size = num(e, 'val') / 2 || out.size; break;
      case 'b': case 'i': case 'caps': out[e.localName] = on(e); break;
      case 'u': out.u = on(e) ? attr(e, 'val') ?? 'single' : ''; break;
      case 'color': out.color = attr(e, 'val') === '000000' ? 'auto' : attr(e, 'val') ?? out.color; break;
    }
  }
  return out;
}
function readPara(pPr, base) {
  if (!pPr) return base;
  const out = { ...base }, set = (k, v) => { if (v !== undefined) out[k] = v; };
  for (const e of pPr.children) {
    if (e.namespaceURI !== W) continue;
    switch (e.localName) {
      case 'jc': out.jc = { both: 'justify', start: 'left', end: 'right', distribute: 'justify' }[attr(e, 'val')] ?? attr(e, 'val'); break;
      case 'spacing':
        set('before', num(e, 'before')); set('after', num(e, 'after')); set('line', num(e, 'line'));
        if (attr(e, 'line')) out.rule = attr(e, 'lineRule') ?? 'auto';
        for (const k of ['before', 'after']) if (attr(e, `${k}Autospacing`) && !['0', 'false'].includes(attr(e, `${k}Autospacing`))) out[k] = 280;
        break;
      case 'ind':
        set('left', num(e, 'left') ?? num(e, 'start')); set('right', num(e, 'right') ?? num(e, 'end'));
        if (num(e, 'hanging') !== undefined) out.first = -num(e, 'hanging') || 0; else set('first', num(e, 'firstLine'));
        break;
      case 'numPr': set('numId', num(kid(e, 'numId'), 'val')); set('level', num(kid(e, 'ilvl'), 'val')); break;
      case 'outlineLvl': out.outline = num(e, 'val'); break;
      case 'pageBreakBefore': out.newPage = on(e); break;
    }
  }
  return out;
}

const parse = bytes => {
  const d = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'application/xml');
  if (d.getElementsByTagName('parsererror').length) throw new Error('This Word file is damaged and cannot be read.');
  return d;
};

export async function openWord(buffer) {
  const first = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  if (first[0] === 0xd0 && first[1] === 0xcf) throw new Error('This is an old .doc file or it has a password. In Word, use Save As, choose .docx and remove any password.');
  if (first[0] !== 0x50 || first[1] !== 0x4b) throw new Error('This is not a Word .docx file.');
  const files = await readZip(buffer), xml = new Map();
  const get = name => { if (!xml.has(name) && files.has(name)) xml.set(name, parse(files.get(name))); return xml.get(name); };
  const relsOf = part => part.replace(/([^/]*)$/, '_rels/$1.rels');
  const relations = part => [...get(relsOf(part))?.documentElement.children ?? []].filter(r => r.getAttribute('TargetMode') !== 'External').map(r => {
    const t = r.getAttribute('Target');
    return { id: r.getAttribute('Id'), type: r.getAttribute('Type').split('/').pop(), part: t.startsWith('/') ? t.slice(1) : part.replace(/[^/]*$/, '') + t };
  });
  const main = [...get('_rels/.rels')?.documentElement.children ?? []].find(r => r.getAttribute('Type').endsWith('/officeDocument'))?.getAttribute('Target').replace(/^\//, '');
  if (!main || !files.has(main)) throw new Error('This is not a Word .docx file.');
  const doc = get(main), root = doc.documentElement, body = kid(root, 'body');
  if (!body) throw new Error('This file is saved as "Strict Open XML". In Word, use Save As and choose the normal "Word Document (.docx)".');
  const partOf = type => get(relations(main).find(r => r.type === type)?.part);
  const styles = partOf('styles'), theme = partOf('theme'), numbering = partOf('numbering');

  if (!styles) throw new Error("This Word file is damaged and cannot be read.");
  const themeFont = name => {
    const e = theme?.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', name.startsWith('major') ? 'majorFont' : 'minorFont')[0];
    return [...e?.children ?? []].find(c => c.localName === 'latin')?.getAttribute('typeface');
  };
  const styleById = () => new Map(all(styles, 'style').map(s => [attr(s, 'styleId'), s]));
  let byId = styles ? styleById() : new Map(), cache = new Map();
  const defaults = kid(styles?.documentElement, 'docDefaults');
  const baseRun = readRun(kid(kid(defaults, 'rPrDefault'), 'rPr'), { font: 'Times New Roman', size: 10, b: false, i: false, u: '', caps: false, color: 'auto' });
  const basePara = readPara(kid(kid(defaults, 'pPrDefault'), 'pPr'), { jc: 'left', before: 0, after: 0, line: 240, rule: 'auto', left: 0, right: 0, first: 0 });
  const defaultStyle = [...byId.values()].find(s => attr(s, 'type') === 'paragraph' && on({ getAttributeNS: () => attr(s, 'default') ?? '0' }));
  // A style with everything it takes from the styles it is based on
  function style(id, kind = 'paragraph', seen = new Set()) {
    if (cache.has(id)) return cache.get(id);
    const s = byId.get(id);
    if (!s || seen.has(id)) return { run: kind === 'character' ? {} : baseRun, para: basePara, name: '' };
    const parentId = attr(kid(s, 'basedOn'), 'val');
    const parent = parentId ? style(parentId, kind, seen.add(id)) : { run: kind === 'character' ? {} : baseRun, para: basePara };
    const out = { run: readRun(kid(s, 'rPr'), parent.run), para: readPara(kid(s, 'pPr'), parent.para), name: (attr(kid(s, 'name'), 'val') ?? '').toLowerCase() };
    cache.set(id, out);
    return out;
  }
  const styleOf = p => style(attr(kid(kid(p, 'pPr'), 'pStyle'), 'val') ?? attr(defaultStyle, 'styleId'));
  const settle = run => typeof run.font === 'object' ? { ...run, font: themeFont(run.font.theme) || 'Times New Roman' } : run;

  return {
    files, main, doc, body, styles, get, relations,
    settings: () => partOf('settings'),
    styleOf, styleName: id => style(id, 'character').name,
    findStyle: name => [...byId.values()].find(s => attr(s, 'type') === 'paragraph' && attr(kid(s, 'name'), 'val')?.toLowerCase() === name),
    refresh() { byId = styleById(); cache = new Map(); },
    para: p => readPara(kid(p, 'pPr'), styleOf(p).para),
    run(p, r) {
      const rPr = kid(r, 'rPr'), id = attr(kid(rPr, 'rStyle'), 'val');
      return settle(readRun(rPr, { ...styleOf(p).run, ...(id ? style(id, 'character').run : {}) }));
    },
    numberFormat(numId, level = 0) {
      const n = numbering && all(numbering, 'num').find(x => num(x, 'numId') === numId);
      const a = n && all(numbering, 'abstractNum').find(x => attr(x, 'abstractNumId') === attr(kid(n, 'abstractNumId'), 'val'));
      return attr(kid(kids(a, 'lvl').find(l => num(l, 'ilvl') === level), 'numFmt'), 'val') ?? 'decimal';
    },
    // The parts Word needs told about when a header or footer is added. Gives the relation id.
    addPart(name, text, type) {
      const path = main.replace(/[^/]*$/, '') + name, rels = get(relsOf(main)), types = get('[Content_Types].xml');
      let n = 1; while ([...rels.documentElement.children].some(r => r.getAttribute('Id') === `rIdFix${n}`)) n++;
      files.set(path, new TextEncoder().encode(text));
      const rel = rels.createElementNS(RELS, 'Relationship');
      rel.setAttribute('Id', `rIdFix${n}`); rel.setAttribute('Type', `${R}/${type}`); rel.setAttribute('Target', name);
      rels.documentElement.append(rel);
      const over = types.createElementNS(TYPES, 'Override');
      over.setAttribute('PartName', `/${path}`); over.setAttribute('ContentType', `application/vnd.openxmlformats-officedocument.wordprocessingml.${type}+xml`);
      types.documentElement.append(over);
      return `rIdFix${n}`;
    },
    save() {
      const out = new Map(files);
      for (const [name, d] of xml) out.set(name, new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + new XMLSerializer().serializeToString(d.documentElement)));
      return writeZip(out);
    },
  };
}
