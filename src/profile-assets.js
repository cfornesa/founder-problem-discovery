import crypto from 'node:crypto';

export function validateLink(value = {}) {
  const label = String(value.label || '').trim();
  if (!label || label.length > 30) throw Object.assign(new Error('Use a label from 1 to 30 characters.'), { status: 400 });
  const url = String(value.url || '').trim();
  try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error(); }
  catch { throw Object.assign(new Error('Enter a valid http or https link.'), { status: 400 }); }
  return { label, url };
}

export function validatePhoto(value = {}) {
  const bytes = Buffer.from(String(value.data || ''), 'base64');
  const altText = String(value.altText || '').trim();
  if (!altText) throw Object.assign(new Error('Add alt text before saving this photo.'), { status: 400 });
  if (altText.length > 500) throw Object.assign(new Error('Alt text can hold at most 500 characters.'), { status: 400 });
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw Object.assign(new Error('Choose an image under 5 MB.'), { status: 400 });
  let mimeType = null;
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) mimeType = 'image/jpeg';
  if (bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) mimeType = 'image/png';
  if (bytes.length >= 12 && bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') mimeType = 'image/webp';
  if (!mimeType) throw Object.assign(new Error('Choose a JPG, PNG, or WebP image.'), { status: 400 });
  return { bytes, mimeType, altText };
}

// Walk container structures only. If a structure is incomplete, keep the input.
function stripPhotoMetadata(bytes, mimeType) {
  try {
    const parts = [];
    let removed = false;
    if (mimeType === 'image/jpeg') {
      if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8) return bytes;
      parts.push(bytes.subarray(0, 2));
      let offset = 2;
      while (offset < bytes.length) {
        const start = offset;
        if (bytes[offset++] !== 0xff) return bytes;
        while (offset < bytes.length && bytes[offset] === 0xff) offset++;
        if (offset >= bytes.length) return bytes;
        const marker = bytes[offset++];
        if (marker === 0 || marker === 0xd8 || marker === 0xd9) return bytes;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          parts.push(bytes.subarray(start, offset));
          continue;
        }
        if (offset + 2 > bytes.length) return bytes;
        const length = bytes.readUInt16BE(offset);
        if (length < 2 || offset + length > bytes.length) return bytes;
        if (marker === 0xda) {
          parts.push(bytes.subarray(start));
          return removed ? Buffer.concat(parts) : bytes;
        }
        if (marker === 0xe1) removed = true;
        else parts.push(bytes.subarray(start, offset + length));
        offset += length;
      }
      return bytes;
    }
    if (mimeType === 'image/png') {
      if (!bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return bytes;
      parts.push(bytes.subarray(0, 8));
      let offset = 8;
      while (offset + 12 <= bytes.length) {
        const length = bytes.readUInt32BE(offset);
        const end = offset + 12 + length;
        if (end > bytes.length) return bytes;
        const type = bytes.toString('ascii', offset + 4, offset + 8);
        if (['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(type)) removed = true;
        else parts.push(bytes.subarray(offset, end));
        offset = end;
        if (type === 'IEND') {
          if (length !== 0 || offset !== bytes.length) return bytes;
          return removed ? Buffer.concat(parts) : bytes;
        }
      }
      return bytes;
    }
    if (mimeType === 'image/webp') {
      if (bytes.length < 12 || bytes.toString('ascii', 0, 4) !== 'RIFF' ||
          bytes.toString('ascii', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) return bytes;
      let offset = 12;
      let image = false;
      while (offset + 8 <= bytes.length) {
        const type = bytes.toString('ascii', offset, offset + 4);
        const length = bytes.readUInt32LE(offset + 4);
        const end = offset + 8 + length + (length % 2);
        if (end > bytes.length) return bytes;
        if (type === 'EXIF' || type === 'XMP ') removed = true;
        else if (type === 'VP8X') {
          if (length !== 10 || offset !== 12) return bytes;
          const flags = bytes[offset + 8];
          if (flags & 0x0c) {
            const chunk = Buffer.from(bytes.subarray(offset, end));
            chunk[8] &= ~0x0c;
            parts.push(chunk);
            removed = true;
          } else parts.push(bytes.subarray(offset, end));
        } else {
          if (['VP8 ', 'VP8L', 'ANMF'].includes(type)) image = true;
          parts.push(bytes.subarray(offset, end));
        }
        offset = end;
      }
      if (offset !== bytes.length || !image || !removed) return bytes;
      const header = Buffer.from(bytes.subarray(0, 12));
      header.writeUInt32LE(4 + parts.reduce((size, part) => size + part.length, 0), 4);
      return Buffer.concat([header, ...parts]);
    }
  } catch {
    return bytes;
  }
  return bytes;
}

export function canReadPhoto({ ownerId, viewerId, kind, profilePublic = false, projectPublic = false }) {
  const visible = kind === 'profile' ? profilePublic : profilePublic && projectPublic;
  return Boolean(visible || (viewerId && viewerId === ownerId));
}

export async function listOwnerLinks(db, userId, kind, ownerId) {
  const rows = await db.query('SELECT id,label,url FROM owner_links WHERE user_id=$1 AND owner_kind=$2 AND owner_id=$3 ORDER BY position', [userId,kind,ownerId]);
  return rows.rows;
}

export async function deleteUserAssets(db, userId) {
  await db.query('DELETE FROM owner_links WHERE user_id=$1', [userId]);
  await db.query('DELETE FROM owner_photos WHERE user_id=$1', [userId]);
}

export async function savePhoto(db, userId, kind, ownerId, input) {
  const photo = validatePhoto(input);
  await db.query('INSERT INTO owner_photos(id,user_id,owner_kind,owner_id,mime_type,bytes,alt_text) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner_kind,owner_id) DO UPDATE SET id=EXCLUDED.id,user_id=EXCLUDED.user_id,mime_type=EXCLUDED.mime_type,bytes=EXCLUDED.bytes,alt_text=EXCLUDED.alt_text', [crypto.randomUUID(),userId,kind,ownerId,photo.mimeType,stripPhotoMetadata(photo.bytes, photo.mimeType),photo.altText]);
}

export async function readPhoto(db, kind, ownerId) {
  const row = await db.query('SELECT user_id,mime_type,bytes,alt_text FROM owner_photos WHERE owner_kind=$1 AND owner_id=$2', [kind,ownerId]);
  const photo = row.rows[0];
  if (!photo) return null;
  return { ...photo, bytes: stripPhotoMetadata(photo.bytes, photo.mime_type) };
}

export async function removePhoto(db, userId, kind, ownerId) {
  const row = await db.query('DELETE FROM owner_photos WHERE owner_kind=$1 AND owner_id=$2 AND user_id=$3', [kind,ownerId,userId]);
  return row.rowCount > 0;
}

export async function saveLink(db, userId, kind, ownerId, input, legacyCount = 0) {
  const { label, url } = validateLink(input);
  const rows = await db.query('SELECT position FROM owner_links WHERE user_id=$1 AND owner_kind=$2 AND owner_id=$3 ORDER BY position', [userId,kind,ownerId]);
  if (legacyCount + rows.rowCount >= 5) throw Object.assign(new Error('This owner already has five links.'), { status: 400 });
  const used = new Set(rows.rows.map(row => Number(row.position)));
  let position = 1; while (position <= legacyCount || used.has(position)) position += 1;
  if (position > 5) throw Object.assign(new Error('This owner already has five links.'), { status: 400 });
  const id = crypto.randomUUID();
  await db.query('INSERT INTO owner_links(id,user_id,owner_kind,owner_id,label,url,position) VALUES($1,$2,$3,$4,$5,$6,$7)', [id,userId,kind,ownerId,label,url,position]);
  return { id, label, url };
}
