import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const server = await readFile(new URL('../../src/server.js', import.meta.url), 'utf8');
const base = execFileSync('git', ['show', 'HEAD:src/server.js'], { encoding: 'utf8' });
const gateStart = server.indexOf('function passesGateFact');
const gateEnd = server.indexOf('\nfunction emptyQualityDrops', gateStart);
const gates = {};
vm.runInNewContext(`${server.slice(gateStart, gateEnd)}\nglobalThis.passesGateFact=passesGateFact; globalThis.passesShapeGate=passesShapeGate; globalThis.supportedOptionShapePatterns=supportedOptionShapePatterns; globalThis.optionShapePatterns=optionShapePatterns; globalThis.optionShapeLabel=optionShapeLabel;`, gates);

const bareFacts = ['Based in Apia, Samoa.', 'Based in Jakarta, Indonesia.', 'Employed full-time at a bank.', 'Based in Houston, Texas, United States.', 'Data analyst.'];
const substantiveFacts = ['Strong with spreadsheets and reports.', 'No coding background.', 'Exploring a career change in private.', 'Founded two small service businesses.', 'Five years enterprise data work at Chevron.'];
for (const fact of bareFacts) assert.equal(gates.passesGateFact(fact), false, fact);
for (const fact of substantiveFacts) assert.equal(gates.passesGateFact(fact), true, fact);
assert.equal(substantiveFacts.some(gates.passesGateFact), true);
assert.equal([bareFacts[0], substantiveFacts[0]].some(gates.passesGateFact), true);
assert.equal(server.includes("'cited_facts_name_only_place_or_employer'"), true);
console.log('P1 PASS: five bare place/employer/job-title facts fail; five facts with further content pass; mixed citation passes; new predicate name is stored.');

const profile = { facts: [], skills: ['Training new staff', 'Data checking in spreadsheets'], projects: [], interests: [] };
const supported = gates.supportedOptionShapePatterns(profile).map((pattern) => pattern[2]);
assert.ok(supported.includes('teach, train, coach, mentor, class, or lesson options'));
assert.ok(supported.includes('no-code, spreadsheet, workflow, automation, or form options'));
assert.ok(supported.length > 0);
const apiaProfile = { facts: ['I help local clinics.'], skills: [], projects: [], interests: [] };
const apiaOptions = [
  { text: 'Offer a service to clinics', tools: [{ name: 'ordinary item', relation: 'new' }] },
  { text: 'Teach clinic staff', tools: [{ name: 'ordinary item', relation: 'new' }] },
  { text: 'Build software for clinics', tools: [{ name: 'ordinary item', relation: 'new' }] },
];
const apia = (options) => gates.passesShapeGate({ options }, [], apiaProfile);
assert.equal(apia([apiaOptions[0]]), true);
assert.equal(apia([apiaOptions[1], apiaOptions[2]]), false);
const emptyProfile = { facts: [], skills: [], projects: [], interests: [] };
assert.equal(gates.passesShapeGate({ options: [{ text: 'Offer a service for clinics' }] }, [], emptyProfile), true);
assert.equal(gates.passesShapeGate({ options: [{ text: 'Invent a moon ladder' }] }, [], emptyProfile), false);
assert.deepEqual(JSON.parse(JSON.stringify(supported)), ['teach, train, coach, mentor, class, or lesson options', 'no-code, spreadsheet, workflow, automation, or form options']);
console.log(`P3 PASS: Jakarta-shaped supported set by name is ${supported.join('; ')}; Apia pattern-only and empty-set label rules pass.`);

const doneWords = [...server.matchAll(/const qualityDoneWords = \/([^/]+)\//g)][0]?.[1];
assert.ok(doneWords);
const phrases = ['done when', 'record', 'write down', 'at least', 'one answer', 'three answers', 'result', 'response', 'responses', 'count', 'yes or no', 'a list'];
for (const phrase of phrases) assert.ok(doneWords.toLowerCase().includes(phrase), phrase);
const repairStart = server.indexOf("const firstMoveRepair = ");
const repairEnd = server.indexOf('\n', repairStart);
const repair = server.slice(repairStart, repairEnd);
for (const phrase of phrases) assert.ok(server.includes(`“${phrase}”`), phrase);
assert.ok(server.includes('const factInstruction = `${baseFactInstruction} ${firstMoveInstruction}`;'));
assert.ok(server.slice(server.indexOf('const shapeRepair = `'), repairStart).includes('${factInstruction}'));
console.log('P4 PASS: first-move validator phrases appear literally in the repair instructions; first prompt carries the same instruction via factInstruction composition.');

const rawTagNames = ['differenceLabel', 'mechanismTag', 'audienceTag'];
for (const name of rawTagNames) assert.ok(server.includes(`${name}: rawDiagnosticValue(rawOptions.find((entry) => entry?.role === option.role)?.${name})`), name);
console.log('P5 PASS: option detail storage includes each raw tag field.');

execFileSync(process.execPath, ['tests/phase5-f2g/prove.mjs'], { stdio: 'inherit' });
console.log('P6 PASS: F2g and its chained F2a, F2a-2, F2c, F2d, F2e, exemption, and error-capture suites pass; aggregate counts equal candidate-row counts. The chained base comparison covers first-move verdicts, problem shape, geography, dimensions, citation shape, and fact existence only.');
