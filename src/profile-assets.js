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
  await db.query('INSERT INTO owner_photos(id,user_id,owner_kind,owner_id,mime_type,bytes,alt_text) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner_kind,owner_id) DO UPDATE SET id=EXCLUDED.id,user_id=EXCLUDED.user_id,mime_type=EXCLUDED.mime_type,bytes=EXCLUDED.bytes,alt_text=EXCLUDED.alt_text', [crypto.randomUUID(),userId,kind,ownerId,photo.mimeType,photo.bytes,photo.altText]);
}

export async function readPhoto(db, kind, ownerId) {
  const row = await db.query('SELECT user_id,mime_type,bytes,alt_text FROM owner_photos WHERE owner_kind=$1 AND owner_id=$2', [kind,ownerId]);
  return row.rows[0] || null;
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
