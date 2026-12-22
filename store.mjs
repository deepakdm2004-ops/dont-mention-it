// Saves someone's words so a crash, a full disk or a second window can't lose them, and so forgotten words stay forgotten.
import { randomBytes } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MINE = ['talk.json', 'posts.md', 'chats.md', 'voice.md', 'kept.md'];
const id = () => randomBytes(8).toString('hex');
const isTalk = t => Array.isArray(t) && t.every(m => m && ['me', 'you'].includes(m.who) && typeof m.text === 'string');
const say = (message, code) => Object.assign(new Error(message), { code });
const TROUBLE = {
  ENOSPC: "your disk is full, so i couldn't save that. nothing you had was touched.",
  EDQUOT: "your disk is full, so i couldn't save that. nothing you had was touched.",
  EACCES: "i'm not allowed to use the me folder. check its permissions, then try again.",
  EPERM: "i'm not allowed to use the me folder. check its permissions, then try again.",
  EROFS: "the me folder is read-only, so i couldn't save that.",
};
const plain = err => TROUBLE[err.code] ? say(TROUBLE[err.code], err.code) : err;

export function openStore(dir) {
  const at = name => join(dir, name);
  const damaged = name => say(`${name} is damaged. i haven't touched it.`, 'DAMAGED');
  try { mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch (err) { throw plain(err); }

  // '' only when there's no file. Anything unreadable is an error, so it can never be mistaken for empty and written over.
  function read(name) {
    let raw;
    try { raw = readFileSync(at(name)); } catch (err) { if (err.code === 'ENOENT') return ''; throw plain(err); }
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(raw); } catch { throw damaged(name); }
    if (text.includes('\0')) throw damaged(name);
    return text.trim();
  }
  function talk() {
    let raw;
    try { raw = readFileSync(at('talk.json')); } catch (err) { if (err.code === 'ENOENT') return []; throw plain(err); }
    try {
      const t = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
      if (isTalk(t)) return t;
    } catch {}
    throw damaged('talk.json');
  }

  // Written beside the real file, then swapped in. You always have the old one or the new one, never half.
  function write(name, text) {
    const temp = at(`.${name}.${id()}.tmp`);
    let file;
    try {
      file = openSync(temp, 'wx', 0o600);
      writeFileSync(file, text);
      fsyncSync(file);
      closeSync(file);
      file = undefined;
      renameSync(temp, at(name));
    } catch (err) {
      if (file !== undefined) try { closeSync(file); } catch {}
      try { rmSync(temp, { force: true }); } catch {}
      throw plain(err);
    }
  }

  // One writer at a time, even if two copies of the room are open. A lock left by a crash is ignored after ten seconds.
  function locked(work) {
    const lock = at('.lock');
    for (let tries = 0; ; tries++) {
      try { closeSync(openSync(lock, 'wx', 0o600)); break; } catch (err) {
        if (err.code !== 'EEXIST') throw plain(err);
        try { if (Date.now() - statSync(lock).mtimeMs > 10_000) { rmSync(lock, { force: true }); continue; } } catch { continue; }
        if (tries > 40) throw say('another window is saving. try again in a moment.', 'BUSY');
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      }
    }
    try { return work(); } finally { rmSync(lock, { force: true }); }
  }

  // Two random numbers, no words. `life` changes when someone is forgotten, `talk` when a talk ends too.
  // Anything that started under an old number is not allowed to save.
  function era() {
    try {
      const e = JSON.parse(readFileSync(at('era.json'), 'utf8'));
      if (typeof e.life === 'string' && typeof e.talk === 'string') return { life: e.life, talk: e.talk };
    } catch (err) { if (err.code && err.code !== 'ENOENT') throw plain(err); }
    const e = { life: id(), talk: id() };
    write('era.json', JSON.stringify(e));
    return e;
  }
  const stale = () => say('this page was out of date, so i caught it up. send that again if you still want to.', 'STALE');
  const sweep = also => {
    const left = [];
    for (const f of readdirSync(dir)) {
      const temp = /^\.[\w.]+\.[0-9a-f]{16}\.tmp$/.test(f);
      const mine = MINE.includes(f) || /^(talk|posts|chats|voice|kept)\.damaged-[\w-]+\.(json|md)$/.test(f);
      if (temp || (also && mine)) try { rmSync(at(f), { force: true }); } catch { left.push(f); }
    }
    return left;
  };

  locked(() => { sweep(false); era(); }); // half-written files from a crash

  return {
    read, talk, era, stale,
    list: name => read(name).split(/\n\s*---+\s*\n/).map(t => t.trim()).filter(Boolean),
    broken: () => MINE.filter(f => { try { f === 'talk.json' ? talk() : read(f); } catch (err) { return err.code === 'DAMAGED'; } }),
    check(seen, whole = false) {
      const now = era();
      if (seen?.life !== now.life || (whole && seen?.talk !== now.talk)) throw stale();
    },
    set: (seen, name, text) => locked(() => { if (seen.life !== era().life) throw stale(); write(name, text); }),
    add: (seen, name, text) => locked(() => {
      if (seen.life !== era().life) throw stale();
      const old = read(name);
      write(name, `${old ? `${old}\n\n---\n\n` : ''}${text.trim()}`);
    }),
    // Saves a finished exchange, unless the talk it belongs to has ended or moved on.
    saveTalk: (seen, before, more) => locked(() => {
      const now = era();
      if (seen.life !== now.life || seen.talk !== now.talk || JSON.stringify(talk()) !== JSON.stringify(before)) throw stale();
      write('talk.json', JSON.stringify([...before, ...more], null, 1));
    }),
    newTalk: () => locked(() => {
      write('era.json', JSON.stringify({ life: era().life, talk: id() }));
      try { rmSync(at('talk.json'), { force: true }); } catch (err) { throw plain(err); }
    }),
    forget: () => locked(() => {
      write('era.json', JSON.stringify({ life: id(), talk: id() }));
      const left = sweep(true);
      if (left.length) throw say(`i couldn't delete ${left.join(', ')} from the me folder. delete it by hand.`, 'LEFT');
    }),
    // Sets the broken file aside untouched, then carries on with whatever can still be read.
    rescue: () => locked(() => {
      for (const name of MINE) {
        let raw;
        try { name === 'talk.json' ? talk() : read(name); continue; } catch (err) { if (err.code !== 'DAMAGED') throw err; }
        raw = readFileSync(at(name), 'utf8');
        const [base, ext] = name.split('.');
        try { renameSync(at(name), at(`${base}.damaged-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}-${id().slice(0, 4)}.${ext}`)); } catch (err) { throw plain(err); }
        if (name === 'talk.json') {
          const saved = [];
          for (const [piece] of raw.matchAll(/\{\s*"who"\s*:\s*"(?:me|you)"\s*,\s*"text"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}/g)) try { saved.push(JSON.parse(piece)); } catch {}
          if (saved.length) write(name, JSON.stringify(saved, null, 1));
        } else {
          const saved = raw.replace(/[\0\uFFFD]+/g, '').trim();
          if (saved) write(name, saved);
        }
      }
      write('era.json', JSON.stringify({ life: era().life, talk: id() }));
    }),
  };
}
