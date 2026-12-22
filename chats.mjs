#!/usr/bin/env node
// Opens one AI chat, the one you name, and keeps what you typed in it. The rest stay shut.
// Runs on your computer and sends nothing anywhere.
//
//   node chats.mjs "name of the chat"     saves it to my-chats.md, for you to read
import { createHash } from 'node:crypto';
import { closeSync, createReadStream, fstatSync, openSync, readdirSync, readFileSync, readSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { hide } from './hide.mjs';

const MIN = 40;       // shorter than this is usually "yes" or "try again"
const MAX = 1500;     // longer than this is usually something you pasted
const TOTAL = 60_000; // characters, enough to know you, small enough to read through

const CLAUDE = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
const CODEX = () => process.env.CODEX_HOME || join(homedir(), '.codex');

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

// Claude Code writes a chat's name on a short line of its own near the end of the file.
// Only those lines are looked at. Everything around them is dropped unread.
function claudeName(file) {
  const END = 65_536;
  let fd, own = '', given = '';
  try {
    fd = openSync(file, 'r');
    const { size } = fstatSync(fd), from = Math.max(0, size - END), tail = Buffer.alloc(size - from);
    readSync(fd, tail, 0, tail.length, from);
    const lines = tail.toString('utf8').split('\n');
    if (from) lines.shift(); // the first one is cut in half
    for (const line of lines) {
      if (line.length > 2000 || !/^\{[^{]*"type":"(ai|custom)-title"/.test(line)) continue;
      try {
        const d = JSON.parse(line);
        if (d.type === 'custom-title') own = String(d.customTitle ?? '');
        if (d.type === 'ai-title') given = String(d.aiTitle ?? '');
      } catch {}
    }
  } catch {} finally { if (fd !== undefined) closeSync(fd); }
  return own || given; // the name you gave it wins
}
// Codex keeps one list of names, so no chat is opened at all.
function codexNames() {
  const names = new Map();
  try {
    for (const line of readFileSync(join(CODEX(), 'session_index.jsonl'), 'utf8').split('\n')) try {
      const { id, thread_name: name } = JSON.parse(line);
      if (/^[\w-]{8,}$/.test(id) && name) names.set(id, String(name));
    } catch {}
  } catch {}
  return names;
}
function* named() {
  for (const file of files(join(CLAUDE(), 'projects'))) { const name = claudeName(file); if (name) yield { app: 'claude', file, name }; }
  const names = codexNames();
  if (names.size) for (const file of files(join(CODEX(), 'sessions'))) { const id = [...names.keys()].find(i => basename(file).endsWith(`${i}.jsonl`)); if (id) yield { app: 'codex', file, name: names.get(id) }; }
}

// The chats with that name. Exact matches if there are any, otherwise names that contain it.
const plain = t => t.normalize('NFKC').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d"]/g, '').replace(/(\.\.\.|\u2026)$/, '').replace(/\s+/g, ' ').trim();
export function findChats(name) {
  const want = plain(name);
  if (want.length < 3) return [];
  const near = [...named()].filter(c => plain(c.name).includes(want)), exact = near.filter(c => plain(c.name) === want);
  return (exact.length ? exact : near).map(({ app, file, name }) => ({ id: createHash('sha256').update(file).digest('hex').slice(0, 16), app, file, name: hide(name).text }));
}

// What you typed in those chats and nothing else, as one page to read, newest first.
export async function openChats(list) {
  const seen = new Set(), kept = [];
  let long = 0;
  for (const { app, file } of list) for await (const row of createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) {
    if (!row.includes('"user"')) continue;
    let d;
    try { d = JSON.parse(row); } catch { continue; }
    if (!d || typeof d !== 'object') continue;
    const raw = typed[app](d);
    if (!raw || AUTOMATIC.test(raw.slice(0, 200))) continue;
    const words = strip(raw);
    if (words.length < MIN) continue;
    if (words.length > MAX) { long++; continue; }
    const { text, count } = hide(words);
    if (text.trim().length < MIN || seen.has(text)) continue;
    seen.add(text);
    kept.push({ when: Date.parse(d.timestamp) || 0, text: text.trim(), hidden: count });
  }
  kept.sort((a, b) => b.when - a.when);
  let size = 0;
  const picked = kept.filter(k => (size += k.text.length) <= TOTAL);
  const line = k => `[${k.when ? new Date(k.when).toISOString().slice(0, 10) : 'no date'}] ${k.text}`;
  return { text: picked.map(line).join('\n\n---\n\n'), picked: picked.length, left: kept.length - picked.length + long, hidden: picked.reduce((n, k) => n + k.hidden, 0) };
}

async function main([name, ...more]) {
  const OUT = 'my-chats.md';
  const stop = message => { console.error(message); process.exitCode = 1; };
  if (!name || more.length || name.startsWith('--')) return stop('Say which chat, with its name in quotes: node chats.mjs "fixing the login page"');
  const chats = findChats(name);
  if (!chats.length) return stop(`No chat is called "${name}". In Claude Code, /resume shows the names and /rename changes one.`);
  if (chats.length > 1) return stop(`More than one chat matches, so none were opened. Use the full name:\n${chats.map(c => `  ${c.name} (${c.app})`).join('\n')}`);
  const got = await openChats(chats);
  if (!got.picked) return stop("There's nothing long enough to learn from in that chat.");
  try { writeFileSync(OUT, `${got.text}\n`, { mode: 0o600, flag: 'wx' }); } catch (err) {
    return stop(err.code === 'EEXIST' ? `${OUT} is already here. Move or delete it first, then run this again.` : `Couldn't save ${OUT} (${err.code}).`);
  }
  console.log(`${OUT}: ${got.picked} of your messages from "${chats[0].name}" (${got.left} left out for length). ${got.hidden} private-looking things hidden.

Read it before you share it. Passwords, keys, emails, phone numbers, links and
file paths are hidden where they were easy to spot, but some can be missed, and
names and private stories are not hidden. Delete anything you wouldn't want your AI to see.`);
}
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main(process.argv.slice(2));
