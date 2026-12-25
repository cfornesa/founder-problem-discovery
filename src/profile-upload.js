import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { fileURLToPath } from 'node:url';

const maxFileBytes = 2 * 1024 * 1024;
const maxSetChars = 40000;
const maxPdfPages = 30;

export function parseMultipart(buffer, contentType) {
  if (!Buffer.isBuffer(buffer)) throw new Error('The file set could not be read. Choose the files again.');
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || '');
  if (!boundary) throw new Error('The file set could not be read. Choose the files again.');
  const marker = Buffer.from(`--${boundary[1] || boundary[2]}`);
  const entries = [];
  let cursor = buffer.indexOf(marker);
  while (cursor >= 0) {
    cursor += marker.length;
    if (buffer.subarray(cursor, cursor + 2).toString() === '--') break;
    if (buffer.subarray(cursor, cursor + 2).toString() === '\r\n') cursor += 2;
    const headersEnd = buffer.indexOf('\r\n\r\n', cursor);
    if (headersEnd < 0) break;
    const headers = buffer.subarray(cursor, headersEnd).toString('latin1');
    const next = buffer.indexOf(marker, headersEnd + 4);
    if (next < 0) break;
    const bodyEnd = next >= 2 && buffer.subarray(next - 2, next).toString() === '\r\n' ? next - 2 : next;
    const body = buffer.subarray(headersEnd + 4, bodyEnd);
    const name = /filename="([^"]*)"/i.exec(headers)?.[1];
    if (name !== undefined) entries.push({ name: name.replaceAll('\\"', '"'), bytes: body });
    else {
      const field = /name="([^"]+)"/i.exec(headers)?.[1];
      if (field) entries.push({ field, value: body.toString('utf8') });
    }
    cursor = next;
  }
  return entries;
}

async function pdfText(bytes) {
  const task = getDocument({ data: new Uint8Array(bytes), standardFontDataUrl: fileURLToPath(new URL('../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)), useSystemFonts: false, isEvalSupported: false });
  const pdf = await task.promise;
  const pages = [];
  try {
    if (pdf.numPages > maxPdfPages) throw Object.assign(new Error(), { code: 'PDF_PAGE_LIMIT' });
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      pages.push(content.items.map((item) => item.str || '').join(' '));
    }
  } finally { await pdf.destroy(); }
  return pages.join('\n').trim();
}

export async function extractProfileFiles(files) {
  if (!files.length) return { error: 'Add at least one file.' };
  const errors = [];
  if (files.length > 5) errors.push({ name: 'File set', reason: 'The limit is 5 files.' });
  const extracted = [];
  for (const file of files) {
    const name = String(file.name || 'Unnamed file').slice(0, 160);
    const ext = name.toLowerCase().split('.').pop();
    if (file.bytes.length > maxFileBytes) { errors.push({ name, reason: 'The limit is 2 MB per file.' }); continue; }
    let text = '';
    try {
      if (ext === 'pdf' && file.bytes.subarray(0, 5).toString() === '%PDF-') text = await pdfText(file.bytes);
      else if (ext === 'txt' || ext === 'md') {
        if (file.bytes.includes(0) || file.bytes.subarray(0, 5).toString() === '%PDF-' || file.bytes.some((byte) => byte < 9 || (byte > 13 && byte < 32))) throw new Error();
        text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes).trim();
      } else throw new Error();
    } catch (error) {
      errors.push({ name, reason: ext === 'pdf' && error?.code === 'PDF_PAGE_LIMIT' ? 'The limit is 30 pages per PDF.' : ext === 'pdf' ? 'This PDF is invalid or has no readable text.' : 'Use a readable .txt, .md, or text-layer PDF file.' });
      continue;
    }
    if (!text) errors.push({ name, reason: 'The file has no readable text.' });
    else extracted.push({ name, text });
  }
  if (extracted.reduce((sum, item) => sum + item.text.length, 0) > maxSetChars) errors.push({ name: 'File set', reason: 'The limit is 40,000 extracted characters.' });
  if (errors.length) return { errors };
  return { files: extracted, text: extracted.map((item) => `File: ${item.name}\n${item.text}`).join('\n\n') };
}
