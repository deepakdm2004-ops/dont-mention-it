import { grab } from './grab.js';

// The support page. Empty means the words show without a link.
const COFFEE = 'https://rzp.io/rzp/dontmentionit';

const HELLO = `hey. i'm your double.
i help you write in your own words, not the stuff ai usually hands you.

so what are you up to? what do you want to write about today?
paste a rough draft and i'll fix it the way you'd say it. or just talk.`;
const MOODS = [
  ['something annoyed me', () => send('something annoyed me')],
  ['i made something', () => send('i made something')],
  ['i have a draft', () => { hint("paste it in. i'll keep your grammar"); $('text').focus(); }],
  ["i've got nothing", () => send("i've got nothing. get me talking")],
];
const DEAF = "i can't hear you. is start.mjs still running?";
const $ = id => document.getElementById(id);
const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });
const hint = text => ($('hint').textContent = text);
const resting = () => hint(me.posts || me.chats ? 'only you and your ai can see this' : 'no old posts? fine. it learns from how you talk');
const down = () => document.body.classList.contains('fresh') || scrollTo({ top: document.body.scrollHeight });
let me = { posts: 0, chats: false, kept: [], talk: [] };

async function call(path, text) {
  const res = await fetch(path, text === undefined ? {} : { method: 'POST', body: JSON.stringify({ text }) }).catch(() => { throw new Error(DEAF); });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
}
function know(next) {
  me = next;
  $('posts').textContent = me.posts ? `my old posts (${me.posts})` : 'my old posts';
  $('chats').textContent = me.chats ? 'my ai chats (in)' : 'my ai chats';
  $('kept').textContent = me.kept.length ? `kept (${me.kept.length})` : 'kept';
}

// The answer is talk, sometimes with one post in a ```post block, then where it came from. It may still be arriving.
function part(answer) {
  const m = /```(?:post)?[ \t]*\n([\s\S]*?)(?:\n?```|$)/.exec(answer);
  if (!m) return { words: answer.replace(/`+\w*$/, '').trim(), draft: '', from: '' };
  return { words: answer.slice(0, m.index).trim(), draft: m[1].replace(/\n?`+$/, '').trim(), from: answer.slice(m.index + m[0].length).trim() };
}

function acts(list) {
  const row = make('div', 'acts');
  row.append(...list.map(([label, run]) => {
    const b = make('button', '', label);
    b.type = 'button';
    b.addEventListener('click', () => run(b));
    return b;
  }));
  return row;
}
const mine = text => { document.body.classList.remove('fresh'); $('talk').append(make('p', 'mine', text)); };
function its() {
  const box = make('div', 'its');
  const [words, draft, from] = ['words', 'draft', 'from'].map(c => make('p', c));
  box.append(words, draft, from);
  $('talk').append(box);
  const show = text => {
    const now = part(text);
    words.textContent = now.words;
    draft.textContent = now.draft;
    from.textContent = now.from;
    draft.classList.toggle('long', now.draft.length > 280);
    words.hidden = !now.words; draft.hidden = !now.draft; from.hidden = !now.from;
    return now.draft;
  };
  const finish = text => {
    const post = show(text);
    if (post) box.append(acts([
      ['copy', async b => {
        try { await navigator.clipboard.writeText(post); b.textContent = 'copied. say nothing'; } catch { b.textContent = "couldn't copy"; }
        setTimeout(() => (b.textContent = 'copy'), 2200);
      }],
      ['keep it', async b => { try { know(await call('/keep', post)); b.textContent = 'kept'; b.disabled = true; } catch (err) { hint(err.message); } }],
    ]));
  };
  return { box, show, finish };
}
// Only the newest post can be argued with.
function more() {
  const row = $('talk').lastElementChild?.querySelector('.draft:not([hidden]) ~ .acts');
  if (!row) return resting();
  row.append(...acts([
    ['shorter', () => send('shorter')],
    ['another angle', () => send('another angle')],
    ["i'd never say that", () => { $('text').value = "i'd never say "; $('text').focus(); }],
  ]).children);
  hint(`${$('talk').lastElementChild.querySelector('.draft').textContent.length} characters`);
}
const settle = () => { for (const b of document.querySelectorAll('.acts button')) if (!/^(cop|kep|keep)/.test(b.textContent)) b.remove(); };

async function send(text) {
  if (!$('busy').hidden) return;
  const go = document.querySelector('.go');
  const typed = $('text').value;
  go.disabled = true;
  $('busy').hidden = false;
  $('text').value = '';
  hint('');
  const before = $('talk').children.length;
  mine(text);
  down();
  let reply;
  try {
    const res = await fetch('/say', { method: 'POST', body: JSON.stringify({ text }) }).catch(() => { throw new Error(DEAF); });
    if (!res.ok) throw new Error((await res.json()).error);
    let all = '';
    const words = new TextDecoder();
    for (const reader = res.body.getReader(); ;) {
      const { value, done } = await reader.read().catch(() => { throw new Error(DEAF); });
      if (done) break;
      all += words.decode(value, { stream: true });
      const failed = /\n?\[error\] (.*)$/.exec(all);
      if (failed) throw new Error(failed[1]);
      if (!reply) { settle(); $('talk').setAttribute('aria-busy', 'true'); reply = its(); }
      reply.show(all);
      down();
    }
    reply.finish(all);
    more();
  } catch (err) {
    // Nothing was saved, so put it back the way it was.
    while ($('talk').children.length > before) $('talk').lastElementChild.remove();
    if (before === 1) document.body.classList.add('fresh');
    $('text').value = typed || text;
    hint(err.message.toLowerCase());
  }
  $('talk').removeAttribute('aria-busy');
  $('busy').hidden = true;
  go.disabled = false;
  $('text').focus();
  down();
}
$('door').addEventListener('submit', e => { e.preventDefault(); const text = $('text').value.trim(); if (text) send(text); });
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('door').requestSubmit(); } });

function draw() {
  $('talk').replaceChildren();
  const hello = its();
  hello.show(HELLO);
  document.body.classList.toggle('fresh', !me.talk.length);
  if (!me.talk.length) hello.box.append(acts(MOODS));
  for (const m of me.talk) m.who === 'me' ? mine(m.text) : its().finish(m.text);
  more();
  down();
}

// The lamp. Pull it for a dark room.
function light(dark) {
  document.documentElement.classList.toggle('dark', dark);
  $('lights').setAttribute('aria-pressed', String(dark));
  document.querySelector('meta[name=theme-color]').content = dark ? '#141512' : '#fbf6ea';
}
light(localStorage.dark ? localStorage.dark === '1' : matchMedia('(prefers-color-scheme: dark)').matches);
$('lights').addEventListener('click', () => { const dark = !document.documentElement.classList.contains('dark'); localStorage.dark = dark ? '1' : '0'; light(dark); });
if (COFFEE) $('coffee').href = COFFEE;
for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', () => b.closest('dialog').close());

// Old posts.
$('grab').href = `javascript:(${encodeURIComponent(grab.toString())})(${encodeURIComponent(JSON.stringify(location.origin))})`;
$('grab').addEventListener('click', e => { e.preventDefault(); $('grab').textContent = "drag me, don't click me"; });
$('posts').addEventListener('click', () => $('posts-slip').showModal());
$('posts-add').addEventListener('click', async () => {
  try {
    know(await call('/posts', $('posts-text').value));
    $('posts-text').value = '';
    $('posts-slip').close();
    hint(`got them. ${me.posts} in. now tell me what's going on`);
  } catch (err) { $('posts-add').textContent = err.message; setTimeout(() => ($('posts-add').textContent = 'add them'), 2200); }
});
function arrive() {
  if (!location.hash.startsWith('#posts=')) return;
  let bag;
  try { bag = JSON.parse(decodeURIComponent(location.hash.slice(7))); } catch {}
  history.replaceState(null, '', '/');
  if (!bag?.posts?.length) return;
  $('posts-text').value = bag.posts.map(p => p.text).join('\n\n---\n\n');
  $('posts-slip').showModal();
}
addEventListener('hashchange', arrive);

// AI chats. Two steps: find, then the person reads and allows it.
const NOTE = $('chats-note').textContent;
$('chats').addEventListener('click', () => {
  $('chats-note').textContent = NOTE;
  $('chats-sheet').hidden = true;
  $('chats-text').value = '';
  $('chats-go').textContent = 'let me look';
  $('chats-slip').showModal();
});
$('chats-go').addEventListener('click', async () => {
  const found = !$('chats-sheet').hidden;
  $('chats-go').disabled = true;
  try {
    if (found) {
      know(await call('/chats/use', $('chats-text').value));
      $('chats-slip').close();
      hint("i'm in. ask me for a post you didn't know you had");
      $('text').value = "find me a post i didn't know i had";
      $('text').focus();
    } else {
      $('chats-text').value = (await call('/chats/find', '')).text;
      $('chats-sheet').hidden = false;
      $('chats-note').textContent = "this is what i found. i hid passwords, emails and links where i spotted them, but not names or private stories. delete anything you don't want your ai to read.";
      $('chats-go').textContent = 'use this';
    }
  } catch (err) { $('chats-note').textContent = err.message; }
  $('chats-go').disabled = false;
});

// Kept drafts, from here or from the terminal.
$('kept').addEventListener('click', async () => {
  try { know(await call('/me')); } catch (err) { return hint(err.message); }
  const say = me.kept.length ? me.kept : ['nothing yet. when a draft sounds like you, keep it.'];
  $('kept-list').replaceChildren(...say.map(t => Object.assign(document.createElement('p'), { className: 'keep', textContent: t })));
  $('kept-slip').showModal();
});

$('over').addEventListener('click', () => $('over-slip').showModal());
for (const [id, path] of [['over-talk', '/over'], ['over-all', '/forget']]) $(id).addEventListener('click', async () => {
  try { know(await call(path, '')); } catch (err) { return hint(err.message); }
  $('over-slip').close();
  draw();
});

try { know(await call('/me')); draw(); } catch (err) { hint(err.message); }
$('text').focus();
arrive();
