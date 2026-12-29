/* Gerador de PDF sem dependências: texto, títulos e listas em A4. */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

const WINANSI = {
  'á': 0xe1, 'à': 0xe0, 'â': 0xe2, 'ã': 0xe3, 'ä': 0xe4,
  'Á': 0xc1, 'À': 0xc0, 'Â': 0xc2, 'Ã': 0xc3, 'Ä': 0xc4,
  'é': 0xe9, 'è': 0xe8, 'ê': 0xea, 'ë': 0xeb,
  'É': 0xc9, 'È': 0xc8, 'Ê': 0xca, 'Ë': 0xcb,
  'í': 0xed, 'ì': 0xec, 'î': 0xee, 'ï': 0xef,
  'Í': 0xcd, 'Ì': 0xcc, 'Î': 0xce, 'Ï': 0xcf,
  'ó': 0xf3, 'ò': 0xf2, 'ô': 0xf4, 'õ': 0xf5, 'ö': 0xf6,
  'Ó': 0xd3, 'Ò': 0xd2, 'Ô': 0xd4, 'Õ': 0xd5, 'Ö': 0xd6,
  'ú': 0xfa, 'ù': 0xf9, 'û': 0xfb, 'ü': 0xfc,
  'Ú': 0xda, 'Ù': 0xd9, 'Û': 0xdb, 'Ü': 0xdc,
  'ç': 0xe7, 'Ç': 0xc7, 'ñ': 0xf1, 'Ñ': 0xd1,
  'º': 0xba, 'ª': 0xaa, '°': 0xb0, '—': 0x97, '–': 0x96,
  '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '…': 0x85,
  '•': 0x95, '€': 0x80, '·': 0xb7, 'ª': 0xaa,
};

function encode(text) {
  const bytes = [];
  for (const ch of String(text ?? '')) {
    if (WINANSI[ch] !== undefined) bytes.push(WINANSI[ch]);
    else if (ch.charCodeAt(0) < 256) bytes.push(ch.charCodeAt(0));
    else bytes.push(0x3f);
  }
  return bytes;
}

function escapeBytes(bytes) {
  let out = '';
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) out += '\\' + String.fromCharCode(b);
    else if (b === 0x0a) out += '\\n';
    else if (b === 0x0d) out += '';
    else out += String.fromCharCode(b);
  }
  return out;
}

// Larguras aproximadas (em milésimos de em) para quebra de linha razoável.
const NARROW = 'ijlI.,;:!|\'’‘()[]{}';
const WIDE = 'mwMWÁÂÃÀÉÊÍÓÔÕÚÇmw@%&';
function charWidth(ch) {
  if (ch === ' ') return 0.28;
  if (NARROW.includes(ch)) return 0.28;
  if (WIDE.includes(ch)) return 0.85;
  if (ch >= 'A' && ch <= 'Z') return 0.68;
  if (ch >= '0' && ch <= '9') return 0.56;
  return 0.52;
}
function textWidth(text, size) {
  let w = 0;
  for (const ch of String(text)) w += charWidth(ch) * size;
  return w;
}

function wrap(text, size, maxWidth) {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (textWidth(candidate, size) <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export function buildPdf(blocks, meta = {}) {
  const pages = [];
  let ops = [];
  let y = PAGE_H - MARGIN;

  const newPage = () => {
    if (ops.length) pages.push(ops);
    ops = [];
    y = PAGE_H - MARGIN;
  };
  const ensure = (needed) => {
    if (y - needed < MARGIN + 18) newPage();
  };
  const draw = (text, font, size, indent = 0, color = '0 0 0') => {
    const lines = wrap(text, size, CONTENT_W - indent);
    const lead = size * 1.42;
    for (const line of lines) {
      ensure(lead);
      ops.push(`${color} rg BT /${font} ${size} Tf 1 0 0 1 ${(MARGIN + indent).toFixed(2)} ${y.toFixed(2)} Tm (${escapeBytes(encode(line))}) Tj ET`);
      y -= lead;
    }
  };

  if (meta.title) {
    draw(meta.title, 'F2', 18);
    y -= 2;
  }
  if (meta.subtitle) {
    draw(meta.subtitle, 'F1', 10, 0, '0.35 0.35 0.32');
    y -= 4;
  }
  ops.push(`0.8 0.78 0.72 RG 0.8 w ${MARGIN} ${y.toFixed(2)} m ${(PAGE_W - MARGIN).toFixed(2)} ${y.toFixed(2)} l S`);
  y -= 14;

  for (const block of blocks) {
    switch (block.type) {
      case 'h1':
        ensure(104);
        y -= 6;
        draw(block.text, 'F2', 15);
        y -= 2;
        break;
      case 'h2':
        ensure(78);
        y -= 6;
        draw(block.text, 'F2', 11.5, 0, '0.18 0.29 0.2');
        y -= 1;
        break;
      case 'p':
        draw(block.text, 'F1', 10.5);
        y -= 3;
        break;
      case 'muted':
        draw(block.text, 'F1', 9, 0, '0.42 0.42 0.38');
        y -= 2;
        break;
      case 'li':
        ensure(16);
        ops.push(`0 0 0 rg BT /F1 10.5 Tf 1 0 0 1 ${(MARGIN + 2).toFixed(2)} ${y.toFixed(2)} Tm (\\225) Tj ET`);
        draw(block.text, 'F1', 10.5, 14);
        y -= 1;
        break;
      case 'kv': {
        const LABEL_W = 116;
        const label = String(block.label ?? '');
        const wide = textWidth(label, 10.5) > LABEL_W - 6;
        const kvLines = wrap(block.value, 10.5, CONTENT_W - LABEL_W);
        ensure(kvLines.length * 15 + (wide ? 15 : 0) + 4);
        ops.push(`0 0 0 rg BT /F2 10.5 Tf 1 0 0 1 ${MARGIN.toFixed(2)} ${y.toFixed(2)} Tm (${escapeBytes(encode(label))}) Tj ET`);
        if (wide) y -= 14.9;
        const valueLines = kvLines;
        valueLines.forEach((line, i) => {
          if (i > 0) ensure(15);
          ops.push(`0 0 0 rg BT /F1 10.5 Tf 1 0 0 1 ${(MARGIN + LABEL_W).toFixed(2)} ${y.toFixed(2)} Tm (${escapeBytes(encode(line))}) Tj ET`);
          if (i < valueLines.length - 1) y -= 14.9;
        });
        y -= 16;
        break;
      }
      case 'rule':
        ensure(10);
        ops.push(`0.85 0.82 0.76 RG 0.7 w ${MARGIN} ${y.toFixed(2)} m ${(PAGE_W - MARGIN).toFixed(2)} ${y.toFixed(2)} l S`);
        y -= 10;
        break;
      case 'space':
      default:
        y -= block.size || 8;
    }
  }
  if (ops.length) pages.push(ops);
  if (!pages.length) pages.push(['BT /F1 11 Tf 1 0 0 1 48 790 Tm (Sem dados para este relatorio.) Tj ET']);

  // numeração
  pages.forEach((pageOps, i) => {
    pageOps.push(`0.45 0.45 0.4 rg BT /F1 8 Tf 1 0 0 1 ${MARGIN} 30 Tm (Diário do Condado - página ${i + 1} de ${pages.length}) Tj ET`);
  });

  const objects = [];
  const pageIds = [];
  let nextId = 5;
  const contentIds = [];
  pages.forEach(() => {
    contentIds.push(nextId++);
    pageIds.push(nextId++);
  });

  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pages.forEach((pageOps, i) => {
    const stream = pageOps.join('\n');
    objects[contentIds[i]] = `<< /Length ${encode(stream).length} >>\nstream\n${stream}\nendstream`;
    objects[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[i]} 0 R >>`;
  });

  let out = '%PDF-1.4\n';
  const offsets = [];
  for (let id = 1; id < nextId; id++) {
    offsets[id] = out.length;
    out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefStart = out.length;
  out += `xref\n0 ${nextId}\n0000000000 65535 f \n`;
  for (let id = 1; id < nextId; id++) out += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
}

export function downloadPdf(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
