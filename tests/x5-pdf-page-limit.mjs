import assert from 'node:assert/strict';
import { extractProfileFiles } from '../src/profile-upload.js';

function makePdf(count) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${count} /Kids [${Array.from({ length: count }, (_, i) => `${4 + i * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (let i = 1; i <= count; i++) {
    const stream = `BT /F1 12 Tf 20 100 Td (PageWord${i}) Tj ET\n`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + (i - 1) * 2} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`);
  }
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

const file = (name, count) => ({ name, bytes: makePdf(count) });
const limit = 'The limit is 30 pages per PDF.';
const over = await extractProfileFiles([file('long.pdf', 31)]);
assert.deepEqual(over, { errors: [{ name: 'long.pdf', reason: limit }] });
console.log('P1 PASS: 31 pages refused without text');

const boundary = await extractProfileFiles([file('boundary.pdf', 30)]);
assert.equal(boundary.errors, undefined);
assert.match(boundary.files[0].text, /PageWord1\b/);
assert.match(boundary.files[0].text, /PageWord30\b/);
console.log('P2 PASS: first and last pages extracted at boundary');

const one = await extractProfileFiles([file('one.pdf', 1)]);
assert.match(one.files[0].text, /PageWord1\b/);
const invalid = await extractProfileFiles([{ name: 'bad.pdf', bytes: Buffer.from('not a PDF') }]);
assert.deepEqual(invalid, { errors: [{ name: 'bad.pdf', reason: 'This PDF is invalid or has no readable text.' }] });
const txt = await extractProfileFiles([{ name: 'profile.txt', bytes: Buffer.from('Readable profile') }]);
assert.equal(txt.files[0].text, 'Readable profile');
console.log('P3 PASS: one-page PDF, invalid PDF and text paths');

const set = await extractProfileFiles([file('good.pdf', 1), file('long.pdf', 31)]);
assert.deepEqual(set, { errors: [{ name: 'long.pdf', reason: limit }] });
console.log('P4 PASS: whole set refused');
