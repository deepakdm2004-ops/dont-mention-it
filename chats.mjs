#!/usr/bin/env node
// Finds what you typed to Claude Code and Codex. Runs on your computer and sends nothing anywhere.
//
//   node chats.mjs                                   what's there, by project. saves nothing
//   node chats.mjs --days 30 --project my-app        saves those to my-chats.md, for you to read
//   node chats.mjs --all --from claude               everything from one of them
import { createHash } from 'node:crypto';
import { createReadStream, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { hide } from './hide.mjs';

const MIN = 40;       // shorter than this is usually "yes" or "try again"
const MAX = 1500;     // longer than this is usually something you pasted
const TOTAL = 60_000; // characters, enough to know you, small enough to read through

const folders = {
  claude: () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects'),
  codex: () => join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions'),
};
export const APPS = Object.keys(folders);

function files(dir) {
  let inside;
  try { inside = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return inside.flatMap(f =>
    f.isDirectory() ? (f.name === 'subagents' ? [] : files(join(dir, f.name))) : f.isFile() && f.name.endsWith('.jsonl') && !f.name.startsWith('._') ? [join(dir, f.name)] : []);
}
const textOf = content => typeof content === 'string' ? content
  : Array.isArray(content) ? content.filter(b => b?.type === 'text' || b?.type === 'input_text').map(b => String(b.text ?? '')).join('\n') : '';

// Only lines a person typed. Tool results, summaries and automatic messages are left out.
const typed = {
  claude(d) {
    if (d.type !== 'user' || d.isMeta || d.isSidechain || d.isCompactSummary || d.toolUseResult) return '';
    if (d.origin && d.origin.kind !== 'human') return '';
    return textOf(d.message?.content);
  },
  codex: d => d.type === 'response_item' && d.payload?.type === 'message' && d.payload.role === 'user' ? textOf(d.payload.content) : '',
};
const AUTOMATIC = /^\s*(<|[{[]\s*[\"{\[\]}]|# AGENTS\.md|Caveat:|\[Request interrupted|This session is being continued|Tool loaded\.)/;
const strip = t => t
  .replace(/<pasted_content[\s\S]*?<\/pasted_content[^>]*>/g, '')
  .replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/```[\s\S]*?(```|$)/g, '')
  .replace(/\[(Image|Pasted text)[^\]]*\]/g, '')
  .trim();

async function conversation(file, app, since) {
  const said = [];
  let folder = '', long = 0;
  try {
    for await (const row of createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) {
      if (!/"user"|"cwd"/.test(row)) continue;
      let d;
      try { d = JSON.parse(row); } catch { continue; }
      if (!d || typeof d !== 'object') continue;
      folder ||= String(d.cwd ?? d.payload?.cwd ?? '');
      const when = Date.parse(d.timestamp) || 0;
      if (when < since) continue;
      const raw = typed[app](d);
      if (!raw || AUTOMATIC.test(raw.slice(0, 200))) continue;
      const words = strip(raw);
      if (words.length < MIN) continue;
      if (words.length > MAX) { long++; continue; }
      const { text, count } = hide(words);
      if (text.trim().length >= MIN) said.push({ when, text: text.trim(), hidden: count });
    }
  } catch { return null; } // can't be read, so it's left alone
  return { id: createHash('sha256').update(file).digest('hex').slice(0, 16), app, folder, said, long };
}
async function* walk({ apps = APPS, days = Infinity }) {
  const since = days === Infinity ? 0 : Date.now() - days * 864e5;
  for (const app of apps) for (const file of files(folders[app]())) {
    const c = await conversation(file, app, since);
    if (c?.said.length) yield c;
  }
}

// What's there: projects, conversations and how many messages in each. The messages themselves are dropped.
export async function look(want) {
  const projects = new Map();
  for await (const { id, app, folder, said } of walk(want)) {
    const key = `${app} ${folder}`;
    if (!projects.has(key)) projects.set(key, { app, name: hide(basename(folder)).text || 'no folder', chats: [] });
    const first = said[0].text.replace(/\s+/g, ' ');
    projects.get(key).chats.push({ id, when: said.at(-1).when, messages: said.length, start: first.length > 60 ? `${first.slice(0, 60).trim()}...` : first });
  }
  const list = [...projects.values()];
  for (const p of list) p.chats.sort((a, b) => b.when - a.when);
  return list.sort((a, b) => b.chats[0].when - a.chats[0].when);
}

// The chosen conversations as one page to read, newest first.
export async function gather({ ids, ...want }) {
  const seen = new Set(), kept = [];
  let found = 0, long = 0;
  for await (const c of walk(want)) {
    found += c.said.length;
    if (!ids.includes(c.id)) continue;
    long += c.long;
    for (const m of c.said) if (!seen.has(m.text)) { seen.add(m.text); kept.push(m); }
  }
  kept.sort((a, b) => b.when - a.when);
  let size = 0;
  const picked = kept.filter(k => (size += k.text.length) <= TOTAL);
  const line = k => `[${k.when ? new Date(k.when).toISOString().slice(0, 10) : 'no date'}] ${k.text}`;
  return { text: picked.map(line).join('\n\n---\n\n'), found, picked: picked.length, older: kept.length - picked.length, long, hidden: picked.reduce((n, k) => n + k.hidden, 0) };
}

async function main(args) {
  const OUT = 'my-chats.md';
  const stop = message => { console.error(message); process.exitCode = 1; };
  const opt = name => { const at = args.indexOf(name); return at < 0 ? undefined : args[at + 1] ?? ''; };
  const all = args.includes('--all'), from = opt('--from'), project = opt('--project');
  const days = opt('--days') === undefined ? Infinity : Number(opt('--days'));
  if (!(days > 0) || (from !== undefined && !APPS.includes(from)) || project === '') return stop('Use it like this: node chats.mjs --days 30 --from claude --project my-app');
  const want = { apps: from ? [from] : APPS, days };
  const projects = (await look(want)).filter(p => project === undefined || p.name === project);
  if (!projects.length) return stop('Found nothing you typed in Claude Code or Codex there.');
  if (!all && days === Infinity && project === undefined) {
    for (const p of projects) console.log(`${p.name} (${p.app}): ${p.chats.reduce((n, c) => n + c.messages, 0)} messages in ${p.chats.length} chats`);
    return stop('\nNothing was saved. Choose what to collect with --days 30, --project NAME or --from claude, or --all for everything.');
  }
  const got = await gather({ ...want, ids: projects.flatMap(p => p.chats.map(c => c.id)) });
  try { writeFileSync(OUT, `${got.text}\n`, { mode: 0o600, flag: 'wx' }); } catch (err) {
    return stop(err.code === 'EEXIST' ? `${OUT} is already here. Move or delete it first, then run this again.` : `Couldn't save ${OUT} (${err.code}).`);
  }
  console.log(`${OUT}: ${got.picked} of your messages (${got.older} older ones and ${got.long} very long ones left out). ${got.hidden} private-looking things hidden.

Read it before you share it. Passwords, keys, emails, phone numbers, links and
file paths are hidden where they were easy to spot, but some can be missed, and
names and private stories are not hidden. Delete anything you wouldn't want your AI to see.`);
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main(process.argv.slice(2));
