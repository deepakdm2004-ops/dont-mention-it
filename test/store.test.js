import test from 'node:test';
import assert from 'node:assert/strict';
import fs, { existsSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { openStore } from '../store.mjs';
import { temp } from './help.js';

const chat = (...said) => said.map((text, i) => ({ who: i % 2 ? 'you' : 'me', text }));
const start = () => { const dir = temp('store'); return { dir, s: openStore(dir) }; };

test('files are swapped in whole and only you can read them', () => {
  const { dir, s } = start();
  s.saveTalk(s.era(), [], chat('hi', 'hello'));
  s.add(s.era(), 'posts.md', 'one');
  s.add(s.era(), 'posts.md', 'two');
  assert.deepEqual(s.list('posts.md'), ['one', 'two']);
  assert.deepEqual(readdirSync(dir).sort(), ['era.json', 'posts.md', 'talk.json']);
  if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'talk.json')).mode & 0o777, 0o600);
});

for (const [code, step] of [['ENOSPC', 'writeFileSync'], ['ENOSPC', 'fsyncSync'], ['EIO', 'renameSync']]) test(`${code} during ${step} keeps the old words`, () => {
  const { dir, s } = start();
  s.saveTalk(s.era(), [], chat('hi', 'hello'));
  const seen = s.era(), real = fs[step];
  fs[step] = () => { throw Object.assign(new Error(`${code} /secret/path`), { code }); };
  syncBuiltinESMExports();
  try { assert.throws(() => s.saveTalk(seen, chat('hi', 'hello'), chat('more', 'words')), code === 'ENOSPC' ? /disk is full/ : /EIO/); }
  finally { fs[step] = real; syncBuiltinESMExports(); }
  assert.deepEqual(s.talk(), chat('hi', 'hello'));
  assert.ok(!readdirSync(dir).some(f => f.endsWith('.tmp') || f === '.lock'));
});

test('a write cut off by a crash is cleared and the old file stays', () => {
  const { dir, s } = start();
  s.saveTalk(s.era(), [], chat('hi', 'hello'));
  writeFileSync(join(dir, '.talk.json.0123456789abcdef.tmp'), '[{"who":"me","te');
  assert.deepEqual(openStore(dir).talk(), chat('hi', 'hello'));
  assert.ok(!readdirSync(dir).some(f => f.endsWith('.tmp')));
});

for (const [name, bad] of Object.entries({ 'cut off': '[{"who":"me","text":"hi"},{"who":"you","te', empty: '', 'wrong shape': '{"who":"me"}', 'wrong inside': '[{"who":"me","text":5}]', 'not text': Buffer.from([0xff, 0xfe, 0x00]) }))
  test(`a damaged talk (${name}) is reported and never written over`, () => {
    const { dir, s } = start();
    writeFileSync(join(dir, 'talk.json'), bad);
    const before = readFileSync(join(dir, 'talk.json'));
    assert.throws(() => s.talk(), /damaged/);
    assert.throws(() => s.saveTalk(s.era(), [], chat('a', 'b')), /damaged/);
    assert.deepEqual(s.broken(), ['talk.json']);
    assert.deepEqual(readFileSync(join(dir, 'talk.json')), before);
  });

test('rescue keeps the broken file and saves what it can', () => {
  const { dir, s } = start();
  const bad = '[{"who":"me","text":"say \\"hi\\" {ok}"},{"who":"you","text":"hello"},{"who":"me","te';
  writeFileSync(join(dir, 'talk.json'), bad);
  writeFileSync(join(dir, 'posts.md'), Buffer.concat([Buffer.from('my old post'), Buffer.alloc(9)]));
  s.rescue();
  assert.deepEqual(s.talk(), chat('say "hi" {ok}', 'hello'));
  assert.equal(s.read('posts.md'), 'my old post');
  const aside = readdirSync(dir).filter(f => f.includes('damaged'));
  assert.equal(aside.length, 2);
  assert.equal(readFileSync(join(dir, aside.find(f => f.startsWith('talk'))), 'utf8'), bad);
  s.forget();
  assert.deepEqual(readdirSync(dir), ['era.json'], 'forget removes the broken copies too');
});

test('forget leaves files that are not ours', () => {
  const { dir, s } = start();
  writeFileSync(join(dir, 'taxes.pdf'), 'x');
  writeFileSync(join(dir, 'posts.backup.md'), 'x');
  s.forget();
  assert.ok(existsSync(join(dir, 'taxes.pdf')) && existsSync(join(dir, 'posts.backup.md')));
});

test('anything started before a forget or a new talk cannot save after it', () => {
  const { s } = start();
  const old = s.era();
  s.newTalk();
  assert.throws(() => s.saveTalk(old, [], chat('a', 'b')), { code: 'STALE' });
  s.add(old, 'kept.md', 'a draft from the last talk is still yours');
  s.forget();
  for (const go of [() => s.saveTalk(old, [], chat('a', 'b')), () => s.add(old, 'kept.md', 'x'), () => s.set(old, 'chats.md', 'x')]) assert.throws(go, { code: 'STALE' });
  assert.equal(s.read('kept.md'), '');
});

test('two rooms on one folder do not lose each other\'s writes', async () => {
  const { dir, s } = start();
  const code = `import { openStore } from ${JSON.stringify(new URL('../store.mjs', import.meta.url).href)}; const s = openStore(${JSON.stringify(dir)}); for (let i = 0; i < 15; i++) s.add(s.era(), 'kept.md', process.argv[1] + i);`;
  const codes = await Promise.all(['a', 'b', 'c'].map(n => new Promise(r => spawn(process.execPath, ['--input-type=module', '-e', code, n], { stdio: 'inherit' }).on('exit', r))));
  assert.deepEqual(codes, [0, 0, 0]);
  assert.equal(new Set(s.list('kept.md')).size, 45);
});

test('a lock left by a crash does not block forever', () => {
  const { dir, s } = start();
  writeFileSync(join(dir, '.lock'), '');
  utimesSync(join(dir, '.lock'), new Date(Date.now() - 60_000), new Date(Date.now() - 60_000));
  s.add(s.era(), 'kept.md', 'fine');
  assert.equal(s.read('kept.md'), 'fine');
});
