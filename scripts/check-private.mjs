#!/usr/bin/env node
// Stops private things being committed. Says where and what kind, never the thing itself.
//   node scripts/check-private.mjs            everything git tracks
//   node scripts/check-private.mjs --staged   what you're about to commit
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILES = [
  [/(^|\/)me\//, 'private notes folder'],
  [/(^|\/)(talk|era)\.json$|^(?!\.github\/)(.*\/)?(posts|chats|voice|kept|my-chats)\.md$|\.damaged-|(^|\/)\.[^/]*\.tmp$/, 'saved talk, posts or chats'],
  [/\.jsonl$|(^|\/)\.(claude|codex)\//, 'AI session data'],
  [/(^|\/)\.env(?!\.example$)/, 'environment file'],
  [/(^|\/)\.vercel\//, 'Vercel project settings'],
  [/\.(pem|key|p12|pfx|keystore|sqlite3?|db|dump|bak|csv|zip)$/i, 'key, database or backup'],
];
const WORDS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'private key'],
  [/\b(gh[pousr]_|github_pat_|glpat-|xox[abprs]-|sbp_|sb_secret_|npm_|hf_|sk-ant-|sk-proj-|sk_live_|rzp_live_|AIza)[\w-]{16,}/, 'access key'],
  [/\b(AKIA|ASIA)[A-Z0-9]{16}\b/, 'AWS key'],
  [/\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\./, 'signed token'],
  [/\b[a-z][a-z0-9+]*:\/\/[^\s/:@'"`]+:[^\s/@'"`]+@(?![\w.-]*example\.)/i, 'connection string with a password'],
  [/(\/Users\/|\/home\/|\\Users\\)(?!sam\b|sampleuser\b|runner\b)[a-z][\w.-]*/i, 'path with a username'],
  [/\b[\w.%+-]+@(?!example\.|users\.noreply\.github\.com|noreply\.)(gmail|yahoo|hotmail|outlook|icloud|proton(mail)?|live)\.[a-z.]{2,}/i, 'personal email'],
];
export function problems(path, body) {
  const file = FILES.filter(([re]) => re.test(path)).map(([, kind]) => `${path}: ${kind}`);
  if (path === 'scripts/check-private.mjs' || body.includes(0)) return [...file, ...hasMetadata(path, body)];
  return [...file, ...body.toString('utf8').split('\n').flatMap((line, i) => WORDS.filter(([re]) => re.test(line)).map(([, kind]) => `${path}:${i + 1}: ${kind}`))];
}
// Photos and screenshots can carry a place, a name or a computer.
const hasMetadata = (path, body) => /\.(png|jpe?g)$/i.test(path) && /GPS|<x:xmpmeta|tEXt(Author|Software|Comment|Source)|(Exif[\s\S]{0,400}(iPhone|MacBook|Canon|NIKON|Adobe))/.test(body.toString('latin1')) ? [`${path}: details hidden inside an image`] : [];

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const git = (...args) => execFileSync('git', args, { maxBuffer: 1 << 28 });
  const staged = process.argv.includes('--staged');
  const names = git(...(staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-z'])).toString().split('\0').filter(Boolean);
  const bad = names.flatMap(n => problems(n, git('show', `:${n}`)));
  if (bad.length) { console.error(`Private things found:\n${bad.map(b => `  ${b}`).join('\n')}\nTake them out before you commit.`); process.exit(1); }
  console.log(`${names.length} files checked. Nothing private spotted.`);
}
