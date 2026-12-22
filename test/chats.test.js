import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const script = resolve('chats.mjs');
const day = n => new Date(Date.now() - n * 864e5).toISOString();
const me = (content, more = {}) => ({ type: 'user', timestamp: day(1), origin: { kind: 'human' }, message: { content }, ...more });

function run(rows, codex = [], args = []) {
  const home = mkdtempSync(join(tmpdir(), 'chats-'));
  for (const [dir, list] of [['.claude/projects/a', rows], ['.codex/sessions/2026', codex]]) {
    mkdirSync(join(home, dir), { recursive: true });
    writeFileSync(join(home, dir, 'x.jsonl'), list.map(r => JSON.stringify(r)).join('\n') + '\nnot json');
  }
  const go = () => spawnSync('node', [script, ...args], { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home }, encoding: 'utf8' });
  const first = go();
  return { first, go, text: first.status === 0 ? readFileSync(join(home, 'my-chats.md'), 'utf8') : '' };
}

test('keeps only what the person typed', () => {
  const { text } = run([
    me('i honestly think most landing pages are written to impress other founders'),
    me([{ type: 'text', text: 'why does every cafe website look like the same three photos' }]),
    me('AUTO a finished background job reported something long enough to keep', { origin: { kind: 'task-notification' } }),
    me('META a reminder that was added by the app and not typed by anyone', { isMeta: true }),
    me('SUMMARY of an earlier conversation, written by the assistant itself', { isCompactSummary: true }),
    me([{ type: 'tool_result', content: 'TOOL output that is long enough to be kept by mistake' }]),
    me('{ "mcpServers": { "CONFIG": { "command": "npx", "args": ["something"] } } }'),
    me('ok do it'),
    { type: 'assistant', timestamp: day(1), message: { content: 'REPLY from the assistant that should never be in the file' } },
  ], [{ type: 'response_item', timestamp: day(1), payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'codex also heard me complain about slow kitchens all week' }] } }]);
  for (const want of ['impress other founders', 'same three photos', 'slow kitchens']) assert.ok(text.includes(want), want);
  for (const no of ['AUTO', 'META', 'SUMMARY', 'TOOL', 'CONFIG', 'REPLY', 'ok do it']) assert.ok(!text.includes(no), no);
});

test('hides secrets and contact details', () => {
  const key = ['sk', 'ant', 'abcdefghij0123456789KLMNOP'].join('-');
  const { text } = run([me(`log in with password: Hunter22! and key ${key} then mail sam@example.com or call +91 98765 43210, see https://example.org/private/abc?token=zzz9 in /Users/sam/secret/plan.md`)]);
  for (const no of ['Hunter22', 'abcdefghij', 'sam@', '98765', 'private/abc', 'zzz9', 'plan.md']) assert.ok(!text.includes(no), `${no} in ${text}`);
});

test('--days limits it, and an existing file is never overwritten', () => {
  const rows = [me('this is the recent message and it should be kept in the file'), me('this is an ancient message and it should be left out of it', { timestamp: day(90) })];
  const { text, go } = run(rows, [], ['--days', '30']);
  assert.ok(text.includes('recent') && !text.includes('ancient'));
  assert.equal(go().status, 1);
  assert.equal(run(rows, [], ['--days', 'soon']).first.status, 1);
});
