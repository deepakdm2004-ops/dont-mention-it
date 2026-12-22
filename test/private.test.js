import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { problems } from '../scripts/check-private.mjs';
import { temp } from './help.js';

const script = resolve('scripts/check-private.mjs');
const join2 = (...p) => p.join('');

test('nothing private is in this repository', { skip: !existsSync('.git') }, () => {
  const { status, stderr } = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(status, 0, stderr);
});
test('private files and keys are caught without repeating them', () => {
  const has = (path, text = '') => problems(path, Buffer.from(text));
  for (const path of ['me/talk.json', 'x/me/posts.md', 'my-chats.md', 'a.jsonl', '.env', '.env.local', '.vercel/project.json', 'a.pem', 'talk.damaged-1-a.json']) assert.equal(has(path).length > 0, true, path);
  const key = join2('gh', 'p_', 'a1'.repeat(18));
  for (const text of [key, join2('postgres://sam:', 'tea@db.internal/x'), join2('/Us', 'ers/realname/x'), join2('real.name@', 'gmail.com')]) {
    const found = has('notes.txt', `line one\n${text}`);
    assert.match(found[0], /^notes\.txt:2: /);
    assert.ok(!found[0].includes(text));
  }
  assert.deepEqual(has('README.md', 'mail sam@example.com'), []);
});
test('a forced commit of private notes is stopped', () => {
  const dir = temp('git'), git = (...a) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, stdio: 'pipe' });
  git('init', '-q');
  mkdirSync(join(dir, 'me'));
  writeFileSync(join(dir, 'me/talk.json'), '[]');
  git('add', '-f', '.');
  assert.equal(spawnSync(process.execPath, [script, '--staged'], { cwd: dir }).status, 1);
});
