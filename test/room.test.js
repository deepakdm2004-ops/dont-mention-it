import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// A stand-in for claude that repeats what it was sent.
const bin = mkdtempSync(join(tmpdir(), 'bin-'));
writeFileSync(join(bin, 'claude'), `#!/usr/bin/env node
if (process.argv.includes('--version')) process.exit(0);
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  if (s.includes('BREAK')) { console.log(JSON.stringify({ type: 'result', is_error: true, result: 'limit' })); process.exit(1); }
  console.log(JSON.stringify({ type: 'stream_event', event: { delta: { type: 'text_delta', text: 'heard: ' + s } } }));
});`);
chmodSync(join(bin, 'claude'), 0o755);

const port = 4900 + (process.pid % 90);
const me = mkdtempSync(join(tmpdir(), 'me-'));
const home = `http://127.0.0.1:${port}`;
const child = spawn('node', [resolve('start.mjs')], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PORT: port, DMI_ME: me, DMI_QUIET: '1' } });
await new Promise(r => child.stdout.once('data', r));
test.after(() => child.kill());

const post = (path, text, origin = home) => fetch(home + path, { method: 'POST', headers: { origin }, body: JSON.stringify({ text }) });

test('talks, remembers, and shares notes through files', async () => {
  assert.equal((await (await post('/posts', 'tea first.\n---\nthen work.')).json()).posts, 2);
  assert.match(await (await post('/say', 'hello there')).text(), /tea first[\s\S]*ME: hello there/);
  assert.match(await (await post('/say', 'second thing')).text(), /ME: hello there[\s\S]*YOU: heard[\s\S]*ME: second thing/);
  await post('/keep', 'a good one');
  writeFileSync(join(me, 'kept.md'), readFileSync(join(me, 'kept.md'), 'utf8') + '\n---\nfrom the terminal');
  const state = await (await fetch(home + '/me')).json();
  assert.deepEqual(state.kept, ['a good one', 'from the terminal']);
  assert.equal(state.talk.length, 4);
});

test('a failed answer is reported and not remembered', async () => {
  const before = (await (await fetch(home + '/me')).json()).talk.length;
  assert.match(await (await post('/say', 'BREAK')).text(), /\[error\]/);
  assert.equal((await (await fetch(home + '/me')).json()).talk.length, before);
  assert.equal((await post('/say', '  ')).status, 400);
});

test('other websites and odd paths get nothing', async () => {
  assert.equal((await post('/say', 'hi', 'https://evil.example')).status, 403);
  assert.equal((await fetch(home + '/say', { method: 'POST', body: '{"text":"hi"}' })).status, 403);
  const code = (path, host) => new Promise(r => request({ port, host: '127.0.0.1', path, headers: { host } }, res => { res.resume(); r(res.statusCode); }).end());
  assert.equal(await code('/me', 'evil.example'), 403);
  assert.equal(await code('/../me/posts.md', `localhost:${port}`), 404);
  assert.equal(await code('/', `localhost:${port}`), 200);
});

test('forget me deletes everything', async () => {
  const state = await (await post('/forget', '')).json();
  assert.deepEqual([state.posts, state.kept, state.talk, state.chats], [0, [], [], false]);
});
