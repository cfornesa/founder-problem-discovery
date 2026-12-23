import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('public/app.js', root), 'utf8');
const pin = execFileSync('git', ['show', '4ab575b059a5c21d2c2247f371f22af5f05ef15d:public/app.js'], {
  cwd: root, encoding: 'utf8',
});
const oldRole = "    appendText(details, 'strong', `${title}${roleLabels[option.role] || option.role} · ${option.differenceLabel}`);";
const newRole = "    appendText(details, 'strong', `${title}${roleLabels[option.role] || option.role}${typeof option.differenceLabel === 'string' && option.differenceLabel.trim() ? ` · ${option.differenceLabel}` : ''}`);";
const oldTags = "    appendText(details, 'span', `${option.mechanismTag} · ${option.audienceTag}`, 'option-tags');";
const newTags = "    const tags = [option.mechanismTag, option.audienceTag].filter((tag) => typeof tag === 'string' && tag.trim());\n" +
  "    if (tags.length) appendText(details, 'span', tags.join(' · '), 'option-tags');";

// P1: Check the guarded forms and the removal of the two unguarded prints.
for (const guarded of [newRole, newTags]) assert.ok(source.includes(guarded));
for (const unguarded of [oldRole, oldTags]) assert.ok(!source.includes(unguarded));
const fieldLines = source.split('\n').filter((line) => /differenceLabel|mechanismTag|audienceTag/.test(line));
for (const line of fieldLines) {
  assert.ok(line.includes("typeof option.differenceLabel === 'string' && option.differenceLabel.trim()") ||
    line.includes(".filter((tag) => typeof tag === 'string' && tag.trim())") ||
    line.includes('option.mechanismTag || option.audienceTag ?') ||
    line.includes('idea.mechanismTag, idea.audienceTag'), `Review field use: ${line}`);
}

// P2: Revert only the two print changes in memory. All other lines must match the pin.
assert.equal(source.replace(newRole, oldRole).replace(newTags, oldTags), pin,
  'The role labels, option text, tools, cues and all other source must match the pin.');
console.log('P1 PASS (source guard proof)');
console.log('P2 PASS (source comparison with pin)');
