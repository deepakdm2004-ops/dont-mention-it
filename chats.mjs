#!/usr/bin/env node
// Collects what you typed to Claude Code and Codex into my-chats.md, in the folder you run it from.
// Runs on your computer. Sends nothing anywhere. Needs Node 18 or newer, installs nothing.
//
//   node chats.mjs              everything it can find, newest first
//   node chats.mjs --days 30    only the last 30 days
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const OUT = 'my-chats.md';
const MIN = 40;       // shorter than this is usually "yes" or "try again"
const MAX = 1500;     // longer than this is usually something you pasted
const TOTAL = 60_000; // characters, enough to know you, small enough to paste

if (existsSync(OUT)) {
  console.error(`${OUT} is already here. Move or delete it first, then run this again.`);
  process.exit(1);
}
const at = process.argv.indexOf('--days');
const days = at < 0 ? Infinity : Number(process.argv[at + 1]);
if (!(days > 0)) {
  console.error('Use it like this: node chats.mjs --days 30');
  process.exit(1);
}
const since = days === Infinity ? 0 : Date.now() - days * 864e5;

const files = dir => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap(f =>
    f.isDirectory() ? (f.name === 'subagents' ? [] : files(join(dir, f.name))) : f.name.endsWith('.jsonl') ? [join(dir, f.name)] : []);
};
const textOf = content => typeof content === 'string' ? content
  : (content ?? []).filter(b => b.type === 'text' || b.type === 'input_text').map(b => b.text).join('\n');

// Only lines a person typed. Tool results, summaries and automatic messages are left out.
function fromClaude(d) {
  if (d.type !== 'user' || d.isMeta || d.isSidechain || d.isCompactSummary || d.toolUseResult) return '';
  if (d.origin && d.origin.kind !== 'human') return '';
  return textOf(d.message?.content);
}
const fromCodex = d => d.type === 'response_item' && d.payload?.type === 'message' && d.payload.role === 'user' ? textOf(d.payload.content) : '';

const AUTOMATIC = /^\s*(<|[{[]\s*[\"{\[\]}]|# AGENTS\.md|Caveat:|\[Request interrupted|This session is being continued|Tool loaded\.)/;
const strip = t => t
  .replace(/<pasted_content[\s\S]*?<\/pasted_content[^>]*>/g, '')
  .replace(/<([a-z][\w-]*)[^>]*>[\s\S]*?<\/\1>/g, '')
  .replace(/```[\s\S]*?(```|$)/g, '')
  .replace(/\[(Image|Pasted text)[^\]]*\]/g, '')
  .trim();

// A net, not a guarantee. Read the file before you share it.
const hide = t => t
  .replace(/-----BEGIN[\s\S]*?(-----END[^\n]*|$)/g, '[hidden]')
  .replace(/\b(pass(word|code)?|pwd|pin|otp|secret|token|api[ _-]?key)\b(\s*(is|=|:)\s*|\s+)["']?(?=\S*[\d!@#$%^&*_])\S+/gi, '$1 [hidden]')
  .replace(/\S+@\S+\.\w+/g, '[email]')
  .replace(/https?:\/\/(?:www\.)?([^\s/?#]+)\S*/g, '[link: $1]')
  .replace(/(?:~|\/(?:Users|home|Volumes))\/\S+|[A-Z]:\\\S+/g, '[file]')
  .replace(/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}\b/gi, '[hidden]')
  .replace(/\+?\d(?:[\s().-]?\d){8,}/g, '[number]');

const seen = new Set();
const kept = [];
let long = 0;
const home = homedir();
for (const [dir, read] of [[join(home, '.claude', 'projects'), fromClaude], [join(home, '.codex', 'sessions'), fromCodex]]) {
  for (const file of files(dir)) for (const row of readFileSync(file, 'utf8').split('\n')) {
    let d;
    try { d = JSON.parse(row); } catch { continue; }
    const when = Date.parse(d.timestamp) || 0;
    if (when < since) continue;
    const raw = read(d);
    if (!raw || AUTOMATIC.test(raw)) continue;
    const text = hide(strip(raw)).trim();
    if (text.length < MIN || seen.has(text)) continue;
    seen.add(text);
    if (text.length > MAX) { long++; continue; }
    kept.push({ when, text });
  }
}
if (!kept.length) {
  console.error('Found nothing you typed in Claude Code or Codex on this computer.');
  process.exit(1);
}

kept.sort((a, b) => b.when - a.when);
const picked = [];
let size = 0;
for (const k of kept) {
  if (size + k.text.length > TOTAL) break;
  size += k.text.length;
  picked.push(`[${new Date(k.when).toISOString().slice(0, 10)}] ${k.text}`);
}
writeFileSync(OUT, picked.join('\n\n---\n\n') + '\n', { mode: 0o600 });
console.log(`${OUT}: ${picked.length} of your messages (${kept.length - picked.length} older ones and ${long} very long ones left out).

Read it before you share it. Passwords, keys, emails, phone numbers, links and
file paths are hidden where they were easy to spot, but names and private things are not.
Delete anything you wouldn't want your AI to see.`);
