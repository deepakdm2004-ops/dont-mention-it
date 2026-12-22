// A room to test in: its own home folder, its own notes, and a made-up AI. Never touches real chats or a real account.
import { spawn } from 'node:child_process';
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const made = [];
export const temp = name => { const dir = mkdtempSync(join(tmpdir(), `test-${name}-`)); made.push(dir); return dir; };
process.on('exit', () => made.forEach(dir => { try { rmSync(dir, { recursive: true, force: true }); } catch {} }));
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const until = async (ok, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(20)) if (await ok()) return true; throw new Error('waited too long'); };

// Answers by repeating what it was sent. A word in the last message changes how it behaves. Notes its own pid, arguments and folder.
const FAKE = `#!/usr/bin/env node
const fs = require('fs'), codex = process.argv[1].endsWith('codex');
if (process.argv.includes('--version')) process.exit(0);
let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
  fs.appendFileSync(process.env.HOME + '/ran', JSON.stringify({ pid: process.pid, args: process.argv.slice(2), cwd: process.cwd(), files: fs.readdirSync('.') }) + '\\n');
  const last = s.slice(s.lastIndexOf('ME: '));
  const say = t => codex ? process.stdout.write(t) : console.log(JSON.stringify({ type: 'stream_event', event: { delta: { type: 'text_delta', text: t } } }));
  const fail = why => { codex ? console.error(why) : console.log(JSON.stringify({ type: 'result', is_error: true, result: why })); process.exitCode = 1; };
  if (last.includes('SILENT')) return;
  if (last.includes('SIGNEDOUT')) return fail('Please run /login. PRIVATEDETAIL');
  if (last.includes('BREAK')) return fail('PRIVATEDETAIL');
  if (last.includes('HALFWAY')) { say('half an answer'); return setTimeout(() => fail('PRIVATEDETAIL'), 50); }
  if (last.includes('STUBBORN')) { process.on('SIGTERM', () => {}); say('part one. '); return setTimeout(() => say('LATE'), 60000); }
  if (last.includes('SLOW')) { say('part one. '); return setTimeout(() => say('part two.'), 900); }
  say('heard: ' + s);
});`;

let next = 20000 + (process.pid * 7) % 30000;
const free = async () => { for (;;) { const p = next++; if (await new Promise(r => { const s = createServer().on('error', () => r(false)).listen(p, '127.0.0.1', () => s.close(() => r(true))); })) return p; } };

export async function room({ me = temp('me'), home = temp('home'), ai = ['claude'], app, env = {} } = {}) {
  // A copy, so nothing here can delete a file in the real folder.
  if (!app) { app = temp('app'); for (const f of ['start.mjs', 'store.mjs', 'chats.mjs', 'hide.mjs', 'PROMPT.md', 'room']) cpSync(resolve(f), join(app, f), { recursive: true }); }
  const bin = temp('bin'), tmp = temp('tmp'), port = await free(), url = `http://127.0.0.1:${port}`;
  for (const name of ai) { writeFileSync(join(bin, name), FAKE); chmodSync(join(bin, name), 0o755); }
  writeFileSync(join(bin, 'node'), `#!/bin/sh\nexec "${process.execPath}" "$@"\n`); chmodSync(join(bin, 'node'), 0o755);
  const child = spawn(process.execPath, [join(app, 'start.mjs')], { env: { PATH: `${bin}:/usr/bin:/bin`, HOME: home, USERPROFILE: home, TMPDIR: tmp, PORT: port, DMI_ME: me, DMI_QUIET: '1', ...env } });
  let log = '';
  child.stdout.on('data', d => (log += d));
  child.stderr.on('data', d => (log += d));
  const ended = new Promise(r => child.on('exit', r));
  await Promise.race([until(() => log.includes('ctrl + c')), ended]);
  const r = {
    me, home, tmp, port, url, app, child, ended, log: () => log,
    state: async () => (await fetch(`${url}/me`)).json(),
    // Sends what an up-to-date page would send, unless told otherwise.
    async post(path, body = {}, { origin = url, signal } = {}) {
      const s = body.seen && 'at' in body ? {} : await r.state();
      return fetch(url + path, { method: 'POST', signal, headers: { origin }, body: JSON.stringify({ seen: s.seen, at: s.talk?.length, ...body }) });
    },
    say: async (text, more) => (await r.post('/say', { text, ...more })).text(),
    file: name => join(me, name),
    has: name => existsSync(join(me, name)),
    read: name => readFileSync(join(me, name), 'utf8'),
    everything: () => readdirSync(me).filter(f => f !== 'era.json').map(f => `${f}\n${readFileSync(join(me, f), 'utf8')}`).join('\n'),
    ran: () => existsSync(join(home, 'ran')) ? readFileSync(join(home, 'ran'), 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [],
    stop: async (signal = 'SIGTERM') => { child.kill(signal); await ended; },
  };
  return r;
}

export const day = n => new Date(Date.now() - n * 864e5).toISOString();
export const typed = (content, more = {}) => ({ type: 'user', timestamp: day(1), origin: { kind: 'human' }, message: { content }, ...more });
export const codexTyped = (text, when = day(1)) => ({ type: 'response_item', timestamp: when, payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } });
export function history(home, app, project, name, rows, title) {
  const dir = join(home, app === 'claude' ? `.claude/projects/${project}` : '.codex/sessions/2026');
  if (title && app === 'claude') rows = [...rows, { type: 'ai-title', sessionId: name, aiTitle: title }];
  if (title && app === 'codex') { mkdirSync(join(home, '.codex'), { recursive: true }); appendFileSync(join(home, '.codex/session_index.jsonl'), `${JSON.stringify({ id: name, thread_name: title, updated_at: day(1) })}\n`); }
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${app === 'codex' ? 'rollout-2026-12-01T10-00-00-' : ''}${name}.jsonl`);
  const list = app === 'claude' ? rows.map(r => r.aiTitle || r.customTitle ? r : { cwd: `/work/${project}`, ...r }) : [{ type: 'session_meta', timestamp: day(1), payload: { cwd: `/work/${project}` } }, ...rows];
  writeFileSync(file, list.map(r => typeof r === 'string' ? r : JSON.stringify(r)).join('\n') + '\nnot json\nnull\n');
  return file;
}
