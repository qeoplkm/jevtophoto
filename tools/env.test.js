// The API key in .env must reach Jev without its quotes, and gen-secrets.sh must be able
// to write Secrets.plist on a fresh checkout (the Resources directory is not in git).
//   node --test tools/env.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readDotenvValue } = require('./env');

const root = path.join(__dirname, '..');

test('quotes, export, and a trailing comment are not part of the key', () => {
  const text = [
    '# OPENROUTER_API_KEY=not-this',
    'OPENROUTER_API_KEY="sk-or-v1-old"',
    'export OPENROUTER_API_KEY="sk-or-v1-abc" # dashboard copy',
    "OPENROUTER_API_KEY='sk-or-v1-quoted'",
  ].join('\n');
  assert.equal(readDotenvValue(text, 'OPENROUTER_API_KEY'), 'sk-or-v1-quoted');
  assert.equal(readDotenvValue('OPENROUTER_API_KEY=sk-or-v1-plain\r\n', 'OPENROUTER_API_KEY'), 'sk-or-v1-plain');
  assert.equal(readDotenvValue('OPENROUTER_API_KEY=sk-or-v1-plain # note\n', 'OPENROUTER_API_KEY'), 'sk-or-v1-plain');
  assert.equal(readDotenvValue('OPENROUTER_API_KEY=\n', 'OPENROUTER_API_KEY'), null);
  // An empty later line does not wipe a key that was already set.
  assert.equal(readDotenvValue('OPENROUTER_API_KEY=sk-or-v1-keep\nOPENROUTER_API_KEY=\n', 'OPENROUTER_API_KEY'), 'sk-or-v1-keep');
  assert.equal(readDotenvValue('\uFEFFOPENROUTER_API_KEY=sk-or-v1-bom\n', 'OPENROUTER_API_KEY'), 'sk-or-v1-bom');
});

test('gen-secrets.sh refuses an empty key and a missing .env', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jev-env-'));
  try {
    const envFile = path.join(dir, '.env');
    const plist = path.join(dir, 'Secrets.plist');
    fs.writeFileSync(envFile, 'OPENROUTER_API_KEY=\n');
    const empty = spawnSync('sh', [path.join(root, 'ios', 'gen-secrets.sh'), envFile, plist], { encoding: 'utf8' });
    assert.notEqual(empty.status, 0);
    assert.match(empty.stderr, /empty/);
    assert.equal(fs.existsSync(plist), false);
    const missing = spawnSync('sh', [path.join(root, 'ios', 'gen-secrets.sh'), path.join(dir, 'nope.env'), plist], { encoding: 'utf8' });
    assert.notEqual(missing.status, 0);
    assert.match(missing.stdout, /No \.env/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('gen-secrets.sh creates the plist and does not keep the quotes', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jev-env-'));
  try {
    const envFile = path.join(dir, '.env');
    // Resources/ is not in the repo, so the output directory has to be created.
    const plist = path.join(dir, 'Resources', 'Secrets.plist');
    fs.writeFileSync(envFile, 'export OPENROUTER_API_KEY="sk-or-v1-test&key"\n');
    const run = spawnSync('sh', [path.join(root, 'ios', 'gen-secrets.sh'), envFile, plist], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    const xml = fs.readFileSync(plist, 'utf8');
    assert.match(xml, /<string>sk-or-v1-test&amp;key<\/string>/);
    assert.equal(xml.includes('"sk-or-v1'), false);
    assert.match(run.stdout, /key prefix sk-or-v1/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
