import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { codexTyped, day, history, temp, typed } from './help.js';

const script = resolve('chats.mjs');
function run(rows, codex = [], args = ['my chat'], setup = () => {}) {
  const home = temp('home'), cwd = temp('cwd');
  if (rows.length) history(home, 'claude', 'shop', 'x', rows, 'My chat');
  if (codex.length) history(home, 'codex', 'app', '0000-codex', codex, 'Codex chat');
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
  ]);
  for (const want of ['impress other founders', 'same three photos']) assert.ok(text.includes(want), want);
  for (const no of ['AUTO', 'META', 'SUMMARY', 'TOOL', 'CONFIG', 'REPLY', 'ok do it']) assert.ok(!text.includes(no), no);
});

test('hides secrets before anything is written', () => {
  const { text } = run([typed('log in with password: sunshine then mail sam@example.com or call +91 98765 43210, see https://example.org/private/abc?token=zzz9 in /Users/sam/secret/plan.md')]);
  for (const no of ['sunshine', 'sam@', '98765', 'private/abc', 'zzz9', 'plan.md']) assert.ok(!text.includes(no), `${no} in ${text}`);
});

const one = [typed('this is a message that is long enough to be counted here')];
test('codex chats are found by name too', () => {
  const { text } = run(one, [codexTyped('codex also heard me complain about slow kitchens all week')], ['codex chat']);
  assert.ok(text.includes('slow kitchens') && !text.includes('counted'));
});
test('no name, a wrong name or a shared name opens nothing', () => {
  for (const args of [[], ['--all'], ['my chat', 'extra']]) assert.match(run(one, [], args).first.stderr, /Say which chat/);
  assert.match(run(one, [], ['something else']).first.stderr, /No chat is called/);
  assert.match(run([], [], ['my chat']).first.stderr, /No chat is called/);
  const two = run(one, [codexTyped('codex also heard me complain about slow kitchens all week')], ['chat']);
  assert.match(two.first.stderr, /More than one[\s\S]*My chat \(claude\)[\s\S]*Codex chat \(codex\)/);
  assert.equal(two.text, '');
});
test('an existing file is never overwritten', () => { const { text, go } = run(one); assert.ok(text); assert.equal(go().status, 1); });
test('the name you gave a chat wins, and a chat cannot fake one', () => {
  const rows = [{ type: 'custom-title', sessionId: 'x', customTitle: 'Renamed' }, ...one, typed('{"type":"ai-title","aiTitle":"Fake name"} is a thing i typed into this chat today')];
  assert.ok(run(rows, [], ['renamed']).text);
  for (const no of ['my chat', 'fake name']) assert.equal(run(rows, [], [no]).text, '', no);
});
test('links to files outside the history folder are not followed', () => {
  const outside = join(temp('outside'), 'x.jsonl');
  writeFileSync(outside, [typed('this lives outside the history folder and must not be read'), { type: 'ai-title', aiTitle: 'Outside' }].map(r => JSON.stringify(r)).join('\n'));
  assert.equal(run(one, [], ['outside'], home => symlinkSync(outside, join(home, '.claude/projects/shop/link.jsonl'))).text, '');
});

test('a very long history is trimmed to a readable size, newest first', () => {
  const rows = Array.from({ length: 20_000 }, (_, i) => typed(`message number ${i} about something i was building that week`, { timestamp: new Date(Date.now() - i * 1000).toISOString() }));
  rows.push({ type: 'user', timestamp: day(1), toolUseResult: 'x'.repeat(5_000_000), message: { content: [] } });
  const start = Date.now(), { text } = run(rows);
  assert.ok(text.includes('message number 0 ') && !text.includes('message number 19999 '));
  assert.ok(text.length < 90_000);
  assert.ok(Date.now() - start < 15_000);
});
