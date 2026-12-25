import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import pg from 'pg';
import { ensureSchema } from '../src/db-schema.js';
import { validatePhoto, savePhoto, readPhoto, canReadPhoto } from '../src/profile-assets.js';

assert.ok(process.env.TEST_DATABASE_URL, 'Set a fresh disposable local test database URL.');
const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
assert.match(url.pathname, /^\/x3_[a-z0-9_]+$/);
const db = new pg.Pool({ connectionString: url.href });
const jpg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64');
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVQI12P4//8/AAX+Av7czFnnAAAAAElFTkSuQmCC', 'base64');
const webp = Buffer.from('UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAgA0JaQAA3AA/vuUAAA=', 'base64');

// Synthetic TIFF with a camera make and a GPS IFD. No real location is used.
const tiff = Buffer.alloc(106);
tiff.write('II'); tiff.writeUInt16LE(42, 2); tiff.writeUInt32LE(8, 4);
tiff.writeUInt16LE(2, 8);
tiff.writeUInt16LE(0x010f, 10); tiff.writeUInt16LE(2, 12); tiff.writeUInt32LE(4, 14); tiff.write('CAM', 18);
tiff.writeUInt16LE(0x8825, 22); tiff.writeUInt16LE(4, 24); tiff.writeUInt32LE(1, 26); tiff.writeUInt32LE(38, 30);
tiff.writeUInt16LE(3, 38);
tiff.writeUInt16LE(0, 40); tiff.writeUInt16LE(1, 42); tiff.writeUInt32LE(4, 44); tiff[48] = 2; tiff[49] = 3;
tiff.writeUInt16LE(1, 52); tiff.writeUInt16LE(2, 54); tiff.writeUInt32LE(2, 56); tiff.write('N', 60);
tiff.writeUInt16LE(2, 64); tiff.writeUInt16LE(5, 66); tiff.writeUInt32LE(3, 68); tiff.writeUInt32LE(82, 72);
for (let i = 0; i < 3; i++) { tiff.writeUInt32LE(1, 82 + i * 8); tiff.writeUInt32LE(1, 86 + i * 8); }
const exif = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
function segment(marker, data) {
  const h = Buffer.alloc(4); h[0] = 255; h[1] = marker; h.writeUInt16BE(data.length + 2, 2);
  return Buffer.concat([h, data]);
}
const dirtyJpg = Buffer.concat([jpg.subarray(0, 2), segment(0xe1, exif),
  segment(0xe1, Buffer.from('http://ns.adobe.com/xap/1.0/\0fixture')), jpg.subarray(2)]);
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const h = Buffer.alloc(4); h.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([h, body, crc]);
}
const dirtyPng = Buffer.concat([png.subarray(0, 33), pngChunk('eXIf', tiff),
  pngChunk('tEXt', Buffer.from('Note\0fixture')), pngChunk('iTXt', Buffer.from('Note\0\0\0\0\0fixture')),
  pngChunk('zTXt', Buffer.concat([Buffer.from('Note\0\0'), deflateSync(Buffer.from('fixture'))])), png.subarray(33)]);
function riffChunk(type, data) {
  const h = Buffer.alloc(8); h.write(type); h.writeUInt32LE(data.length, 4);
  return Buffer.concat([h, data, Buffer.alloc(data.length % 2)]);
}
function riff(chunks) {
  const data = Buffer.concat(chunks);
  const h = Buffer.alloc(12); h.write('RIFF'); h.writeUInt32LE(data.length + 4, 4); h.write('WEBP', 8);
  return Buffer.concat([h, data]);
}
const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c;
const dirtyWebp = riff([riffChunk('VP8X', vp8x), webp.subarray(12), riffChunk('EXIF', tiff), riffChunk('XMP ', Buffer.from('fixture'))]);
vp8x[0] = 0;
const cleanWebp = riff([riffChunk('VP8X', vp8x), webp.subarray(12)]);

// Read dimensions from the container fields used by these fixtures.
function dimensions(b, type) {
  if (type === 'image/png') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (type === 'image/webp') {
    if (b.toString('ascii', 12, 16) === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  }
  let i = 2;
  while (i < b.length) {
    assert.equal(b[i++], 255);
    const marker = b[i++], length = b.readUInt16BE(i);
    if (marker === 0xc0) return [b.readUInt16BE(i + 5), b.readUInt16BE(i + 3)];
    i += length;
  }
  throw Error('Missing image dimensions');
}
const input = b => ({ data: b.toString('base64'), altText: 'Fixture image' });
async function stored(id) {
  return (await db.query("SELECT bytes, mime_type, alt_text FROM owner_photos WHERE owner_kind='profile' AND owner_id=$1", [id])).rows[0];
}
try {
  const existing = await db.query("SELECT to_regclass('public.owner_photos') AS photos");
  assert.equal(existing.rows[0].photos, null, 'Use a fresh database.');
  await ensureSchema(db);
  await savePhoto(db, 'owner', 'profile', 'new', input(dirtyJpg));
  assert.deepEqual((await stored('new')).bytes, jpg);
  assert.deepEqual((await readPhoto(db, 'profile', 'new')).bytes, jpg);
  assert.equal((await stored('new')).alt_text, 'Fixture image');
  console.log('P1 PASS: JPEG EXIF and XMP removed on save and read.');
  await db.query("INSERT INTO owner_photos(id,user_id,owner_kind,owner_id,mime_type,bytes,alt_text) VALUES('old','owner','profile','old','image/jpeg',$1,'Fixture image')", [dirtyJpg]);
  assert.deepEqual((await readPhoto(db, 'profile', 'old')).bytes, jpg);
  assert.deepEqual((await stored('old')).bytes, dirtyJpg);
  console.log('P2 PASS: old JPEG read is clean; stored bytes unchanged.');
  await savePhoto(db, 'owner', 'profile', 'clean', input(jpg));
  assert.deepEqual((await stored('clean')).bytes, jpg);
  assert.deepEqual((await readPhoto(db, 'profile', 'clean')).bytes, jpg);
  console.log('P3 PASS: clean JPEG is byte-identical on save and read.');
  for (const [id, dirty, clean, type] of [
    ['png', dirtyPng, png, 'image/png'], ['webp', dirtyWebp, cleanWebp, 'image/webp'],
    ['jpeg', dirtyJpg, jpg, 'image/jpeg'],
  ]) {
    await db.query("INSERT INTO owner_photos(id,user_id,owner_kind,owner_id,mime_type,bytes,alt_text) VALUES($1,'owner','profile',$1,$2,$3,'Fixture image')", [id, type, dirty]);
    const result = (await readPhoto(db, 'profile', id)).bytes;
    assert.deepEqual(result, clean);
    assert.deepEqual((await stored(id)).bytes, dirty);
    assert.equal(validatePhoto(input(result)).mimeType, type);
    assert.deepEqual(dimensions(result, type), dimensions(dirty, type));
    await savePhoto(db, 'owner', 'profile', id + '-save', input(dirty));
    assert.deepEqual((await stored(id + '-save')).bytes, clean);
  }
  console.log('P4 PASS: PNG and WebP metadata removed; image chunks preserved.');
  console.log('P5 PASS: JPEG, PNG, WebP detection and dimensions unchanged.');
  await assert.rejects(savePhoto(db, 'owner', 'profile', 'bad', input(Buffer.from('not image'))), /Choose a JPG, PNG, or WebP image\./);
  await assert.rejects(savePhoto(db, 'owner', 'profile', 'large', input(Buffer.alloc(5 * 1024 * 1024 + 1))), /Choose an image under 5 MB\./);
  await assert.rejects(savePhoto(db, 'owner', 'profile', 'no-alt', { data: jpg.toString('base64') }), /Add alt text before saving this photo\./);
  assert.equal(canReadPhoto({ ownerId: 'owner', viewerId: 'other', kind: 'profile' }), false);
  assert.equal(canReadPhoto({ ownerId: 'owner', viewerId: 'other', kind: 'profile', profilePublic: true }), true);
  assert.equal(canReadPhoto({ ownerId: 'owner', viewerId: 'other', kind: 'project', profilePublic: true }), false);
  for (const [i, malformed] of [dirtyJpg.subarray(0, 15), dirtyPng.subarray(0, 40), dirtyWebp.subarray(0, 20)].entries()) {
    await savePhoto(db, 'owner', 'profile', 'broken-' + i, input(malformed));
    assert.deepEqual((await readPhoto(db, 'profile', 'broken-' + i)).bytes, malformed);
  }
  console.log('P6 PASS: upload errors unchanged. Visibility and malformed inputs checked.');
} finally {
  await db.end();
}
