const defaults = {
  heroTitle: 'Your Kind of Problem.',
  tagline: 'Your Kind of Change',
  introText: 'Each week, My Own Making finds real problems that fit your skills, interests, and limits.',
  showcaseLinkText: "See the founder's problem sets",
  showcaseOn: 'true',
  appearance: 'system',
  logo: '',
  logoDisplay: 'name',
};

const caps = { heroTitle: 120, tagline: 80, introText: 300, showcaseLinkText: 80 };
const keys = Object.keys(defaults);
const logoData = /^data:image\/(?:png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/;

export async function readContent(db) {
  const result = await db.query('SELECT key, value FROM site_content WHERE key = ANY($1::text[])', [keys]);
  return { ...defaults, ...Object.fromEntries(result.rows.map(({ key, value }) => [key, value])) };
}

export async function saveContent(db, fields) {
  for (const key of keys) {
    const value = fields?.[key];
    if (typeof value !== 'string' ||
        (key === 'showcaseOn' ? !['true', 'false'].includes(value)
          : key === 'appearance' ? !['day', 'night', 'system'].includes(value)
          : key === 'logoDisplay' ? !['name', 'logo', 'both'].includes(value)
          : key === 'logo' ? value.length > 350000 || (value !== '' && !logoData.test(value))
          : value.length > caps[key] || /[\u0000-\u001f\u007f]|<[^>]*>/.test(value))) {
      const error = new Error('Use plain text within the field limits.');
      error.status = 400;
      throw error;
    }
  }
  await db.query(`
    INSERT INTO site_content (key, value)
    SELECT * FROM unnest($1::text[], $2::text[]) WHERE true
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
  `, [keys, keys.map((key) => fields[key])]);
  return readContent(db);
}
