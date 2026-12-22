import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { codexTyped, day, history, temp, typed } from './help.js';

const script = resolve('chats.mjs');
function run(rows, codex = [], args = ['--all'], setup = () => {}) {
  const home = temp('home'), cwd = temp('cwd');
  if (rows.length) history(home, 'claude', 'shop', 'x', rows);
  if (codex.length) history(home, 'codex', 'app', 'x', codex);
  setup(home);
  const go = (...a) => spawnSync(process.execPath, [script, ...(a.length ? a : args)], { cwd, env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home }, encoding: 'utf8' });
  const first = go(), out = join(cwd, 'my-chats.md');
  return { first, go, home, text: existsSync(out) ? readFileSync(out, 'utf8') : '' };
}

test('keeps only what the person typed', () => {
  const { text } = run([
    typed('i honestly think most landing pages are written to impress other founders'),
    typed([{ type: 'text', text: 'why does every cafe website look like the same three photos' }]),
    typed('AUTO a finished background job reported something long enough to keep', { origin: { kind: 'task-notification' } }),
    typed('META a reminder that was added by the app and not typed by anyone', { isMeta: true }),
    typed('SUMMARY of an earlier conversation, written by the assistant itself', { isCompactSummary: true }),
    typed([{ type: 'tool_result', content: 'TOOL output that is long enough to be kept by mistake' }]),
    typed('{ "mcpServers": { "CONFIG": { "command": "npx", "args": ["something"] } } }'),
    typed('ok do it'), typed(null), typed([null, 5]),
    { type: 'assistant', timestamp: day(1), message: { content: 'REPLY from the assistant that should never be in the file' } },
  ], [codexTyped('codex also heard me complain about slow kitchens all week')]);
  for (const want of ['impress other founders', 'same three photos', 'slow kitchens']) assert.ok(text.includes(want), want);
  for (const no of ['AUTO', 'META', 'SUMMARY', 'TOOL', 'CONFIG', 'REPLY', 'ok do it']) assert.ok(!text.includes(no), no);
});

test('hides secrets before anything is written', () => {
  const { text } = run([typed('log in with password: sunshine then mail sam@example.com or call +91 98765 43210, see https://example.org/private/abc?token=zzz9 in /Users/sam/secret/plan.md')]);
  for (const no of ['sunshine', 'sam@', '98765', 'private/abc', 'zzz9', 'plan.md']) assert.ok(!text.includes(no), `${no} in ${text}`);
});

test('with no choice made it lists projects and saves nothing', () => {
  const { first, text } = run([typed('this is a message that is long enough to be counted here')], [], ['--days', '9999']);
  assert.ok(first.status === 0 && text);
  const none = run([typed('this is a message that is long enough to be counted here')], [], ['--from', 'claude']);
  assert.equal(none.first.status, 1);
  assert.match(none.first.stdout, /shop \(claude\): 1 messages in 1 chats/);
  assert.equal(none.text, '');
});

test('days, project and app each limit it, and an existing file is never overwritten', () => {
  const rows = [typed('this is the recent message and it should be kept in the file'), typed('this is an ancient message and it should be left out of it', { timestamp: day(90) })];
  const { text, go } = run(rows, [], ['--days', '30']);
  assert.ok(text.includes('recent') && !text.includes('ancient'));
  assert.equal(go().status, 1);
  const both = [rows, [codexTyped('codex also heard me complain about slow kitchens all week')]];
  assert.ok(!run(...both, ['--project', 'app']).text.includes('recent'));
  assert.ok(!run(...both, ['--all', '--from', 'claude']).text.includes('kitchens'));
  for (const bad of [['--days', 'soon'], ['--days'], ['--from', 'other'], ['--project']]) assert.equal(run(rows, [], bad).first.status, 1, bad.join(' '));
});

test('no history, and history it should not follow', () => {
  assert.equal(run([]).first.status, 1);
  const outside = join(temp('outside'), 'x.jsonl');
  writeFileSync(outside, JSON.stringify(typed('this lives outside the history folder and must not be read')));
  const { text } = run([typed('this is a message that is long enough to be counted here')], [], ['--all'], home => symlinkSync(outside, join(home, '.claude/projects/shop/link.jsonl')));
  assert.ok(text.includes('counted') && !text.includes('outside'));
});

test('a very long history is trimmed to a readable size, newest first', () => {
  const rows = Array.from({ length: 20_000 }, (_, i) => typed(`message number ${i} about something i was building that week`, { timestamp: new Date(Date.now() - i * 1000).toISOString() }));
  rows.push({ type: 'user', timestamp: day(1), toolUseResult: 'x'.repeat(5_000_000), message: { content: [] } });
  const start = Date.now(), { text } = run(rows);
  assert.ok(text.includes('message number 0 ') && !text.includes('message number 19999 '));
  assert.ok(text.length < 90_000);
  assert.ok(Date.now() - start < 15_000);
});
