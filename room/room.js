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
let me = { posts: 0, chats: false, kept: [], talk: [], broken: [], seen: {} };
const tabs = new BroadcastChannel('dmi'); // other tabs of this page, nothing leaves the browser

// Every request says which talk it belongs to, so an old tab can't bring back something you deleted.
const post = (path, body, signal) => fetch(path, { method: 'POST', signal, body: JSON.stringify({ ...body, seen: me.seen }) }).catch(() => { throw new Error(DEAF); });
async function wrong({ error, code }) {
  if (code !== 'STALE') return new Error(error);
  const { life } = me.seen;
  stop();
  await catchUp();
  return Object.assign(new Error(error), { stale: true, forgotten: life !== me.seen.life });
}
async function call(path, body) {
  const res = body ? await post(path, body) : await fetch(path).catch(() => { throw new Error(DEAF); });
  const out = await res.json();
  if (!res.ok) throw await wrong(out);
  return out;
}
function know(next) {
  me = next;
  $('posts').textContent = me.posts ? `my old posts (${me.posts})` : 'my old posts';
  $('chats').textContent = me.chats ? 'my ai chat (in)' : 'my ai chat';
  $('kept').textContent = me.kept.length ? `kept (${me.kept.length})` : 'kept';
}

// Another tab may have moved on, ended the talk or forgotten everything.
let going = null; // the message being answered in this tab
async function catchUp() {
  const next = await call('/me').catch(() => null);
  if (!next) return;
  const forgotten = next.seen.life !== me.seen.life, ended = next.seen.talk !== me.seen.talk;
  if (!ended && (going || (next.talk.length === me.talk.length && next.broken.length === me.broken.length))) return going || know(next);
  if (forgotten) wipe();
  if (ended) stop();
  know(next);
  draw();
}
function stop() { going?.abort(); going = null; }
// Nothing private is left on the page, in its boxes or in its memory.
function wipe() {
  stop();
  for (const box of document.querySelectorAll('textarea, #chats-name')) box.value = '';
  for (const name of ['kept-list', 'chats-list', 'talk']) $(name).replaceChildren();
  for (const slip of document.querySelectorAll('dialog[open]')) slip.close();
  found = null;
}
tabs.onmessage = catchUp;
addEventListener('focus', catchUp);
document.addEventListener('visibilitychange', () => document.hidden || catchUp());
addEventListener('pageshow', e => e.persisted && catchUp());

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
// Who's talking: you on the right, your double on the left, facing each other.
const fighter = corner => { const f = $('fighter').content.firstElementChild.cloneNode(true); f.classList.add('fighter', corner); return f; };
function who(name, corner) {
  const line = make('p', 'who');
  line.append(fighter(corner), make('span', '', name));
  return line;
}
function mine(text) {
  document.body.classList.remove('fresh');
  const box = make('div', 'mine');
  box.append(who('you', 'you'), make('p', 'said', text));
  $('talk').append(box);
}
function its() {
  const box = make('div', 'its');
  const [words, big, from] = ['words', 'draft', 'from'].map(c => make('p', c));
  box.append(who('your double', 'double'), words, big, from);
  $('talk').append(box);
  const show = text => {
    const now = part(text);
    words.textContent = now.words;
    big.textContent = now.draft;
    from.textContent = now.from;
    big.classList.toggle('long', now.draft.length > 280);
    words.hidden = !now.words; big.hidden = !now.draft; from.hidden = !now.from;
    return now.draft;
  };
  const finish = text => {
    const draft = show(text);
    if (!draft) return;
    const row = acts([
      ['copy', async b => {
        try { await navigator.clipboard.writeText(draft); b.textContent = 'copied. say nothing'; } catch { b.textContent = "couldn't copy"; }
        setTimeout(() => (b.textContent = 'copy'), 2200);
      }],
      ['keep it', async b => { try { know(await call('/keep', { text: draft })); b.textContent = 'kept'; b.disabled = true; } catch (err) { hint(err.message); } }],
    ]);
    row.firstElementChild.className = 'copy';
    box.append(row);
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
  $('talk').lastElementChild.classList.add('new');
  down();
  let reply;
  const turn = going = new AbortController();
  try {
    const res = await post('/say', { text, at: me.talk.length }, turn.signal);
    if (!res.ok) throw await wrong(await res.json());
    let all = '';
    const words = new TextDecoder();
    for (const reader = res.body.getReader(); ;) {
      const { value, done } = await reader.read().catch(() => { throw new Error(DEAF); });
      if (done) break;
      all += words.decode(value, { stream: true });
      if (going !== turn) break;
      const failed = all.indexOf('\x1e');
      if (failed >= 0) throw await wrong(JSON.parse(all.slice(failed + 1)));
      if (!reply) { settle(); $('talk').setAttribute('aria-busy', 'true'); reply = its(); reply.box.classList.add('new'); }
      reply.show(all);
      down();
    }
    if (going === turn) {
      reply.finish(all);
      more();
      const next = await call('/me');
      if (going === turn && next.seen.talk === me.seen.talk) know(next);
      tabs.postMessage('said');
    }
  } catch (err) {
    if (going !== turn) { // ended or forgotten while it was writing. leave no trace
      if (err.stale) { $('text').value = err.forgotten ? '' : typed || text; hint(err.message); }
      return settled();
    }
    // Nothing was saved, so put it back the way it was.
    while ($('talk').children.length > before) $('talk').lastElementChild.remove();
    if ($('talk').children.length === 1 && !me.talk.length) document.body.classList.add('fresh');
    $('text').value = typed || text;
    hint(err.message.toLowerCase());
    if (/damaged/.test(err.message)) catchUp();
  }
  if (going === turn) going = null;
  settled();
  $('text').focus();
  down();
}
function settled() {
  if (going) return; // a newer message is being answered
  $('talk').removeAttribute('aria-busy');
  $('busy').hidden = true;
  document.querySelector('.go').disabled = false;
}
$('door').addEventListener('submit', e => { e.preventDefault(); const text = $('text').value.trim(); if (text) send(text); });
$('text').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('door').requestSubmit(); } });

function draw() {
  $('talk').replaceChildren();
  const hello = its();
  hello.show(HELLO);
  document.body.classList.toggle('fresh', !me.talk.length);
  if (me.broken.length) {
    its().show(`one of your files got damaged: ${me.broken.join(', ')}. i haven't touched it.\n\ni can save what's readable and keep the broken one next to it.`);
    $('talk').lastElementChild.append(acts([['save what you can', async () => { try { know(await call('/rescue', {})); draw(); hint('done. the broken file is still in your me folder'); tabs.postMessage('rescued'); } catch (err) { hint(err.message); } }]]));
  } else if (!me.talk.length) hello.box.append(acts(MOODS));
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
    know(await call('/posts', { text: $('posts-text').value }));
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
  const words = Array.isArray(bag?.posts) ? bag.posts.map(p => p?.text).filter(t => typeof t === 'string') : [];
  if (!words.length) return;
  $('posts-text').value = words.join('\n\n---\n\n');
  $('posts-slip').showModal();
}
addEventListener('hashchange', arrive);
$('busy').prepend(fighter('double'), fighter('you'));

// AI chats. They name one, only that one is opened, then they read it and allow it.
const NOTE = $('chats-note').textContent;
const WHO = { claude: 'claude code', codex: 'codex' };
let found = null; // the text they were shown
const many = (n, what) => `${n.toLocaleString('en')} ${what}${n === 1 ? '' : 's'}`;
function step(name, note, button) {
  $('chats-where').hidden = name !== 'where';
  $('chats-list').hidden = name !== 'list';
  $('chats-sheet').hidden = name !== 'read';
  $('chats-drop').hidden = !(name === 'where' && me.chats);
  $('chats-note').textContent = note;
  $('chats-go').textContent = button;
  $('chats-go').dataset.step = name;
  $('chats-go').disabled = false;
}
const ticked = () => [...$('chats-list').querySelectorAll('input:checked')].map(i => i.value);
async function read(chats) {
  const ids = chats.map(c => c.id);
  $('chats-go').textContent = 'opening';
  const got = await call('/chats/find', { ids });
  if (!$('chats-slip').open) return;
  found = got;
  $('chats-text').value = got.text;
  step('read', `i opened ${chats.map(c => `"${c.name}"`).join(' and ')} and nothing else, and took ${many(got.picked, 'message')} you typed${got.left ? `, leaving out ${got.left.toLocaleString('en')} for length` : ''}. i hid ${many(got.hidden, 'private-looking thing')}, but i can miss some, and i don't hide names or stories. so read it and delete what you like.\n\nif you say yes, the text below goes to ${me.ai === 'codex' ? 'codex (openai)' : 'claude (anthropic)'} with every message you send me. nothing has gone yet.`, 'yes, use this');
}
$('chats').addEventListener('click', () => {
  $('chats-name').value = $('chats-text').value = '';
  step('where', me.chats ? 'a chat is in. your ai reads it with every message. you can name another one instead, or take it out.' : NOTE, 'find it');
  $('chats-slip').showModal();
  $('chats-name').focus();
});
$('chats-slip').addEventListener('close', () => { $('chats-name').value = $('chats-text').value = ''; $('chats-list').replaceChildren(); found = null; });
$('chats-name').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); $('chats-go').click(); } });
$('chats-drop').addEventListener('click', async () => {
  try { know(await call('/chats/drop', {})); $('chats-slip').close(); hint('gone. your ai still has what it already read'); } catch (err) { $('chats-note').textContent = err.message; }
});
$('chats-go').addEventListener('click', async () => {
  const at = $('chats-go').dataset.step;
  $('chats-go').disabled = true;
  try {
    if (at === 'where') {
      const { chats } = await call('/chats/look', { text: $('chats-name').value });
      if (!$('chats-slip').open) return;
      if (!chats.length) return step('where', "i can't find a chat with that name. i only looked at names, i didn't open any. in claude code you can name one with /rename.", 'find it');
      if (chats.length === 1) return await read(chats);
      step('list', 'a few chats match. i only looked at their names. tick the one you mean.', 'open it');
      $('chats-list').replaceChildren(...chats.map(c => {
        const label = document.createElement('label'), box = Object.assign(document.createElement('input'), { type: 'checkbox', value: c.id });
        box.addEventListener('change', () => ($('chats-go').disabled = !ticked().length));
        label.append(box, make('span', '', c.name), make('small', '', WHO[c.app]));
        return label;
      }));
      $('chats-go').disabled = true;
      $('chats-list').focus();
    } else if (at === 'list') await read(ticked().map(id => ({ id, name: $('chats-list').querySelector(`input[value="${id}"]`).nextElementSibling.textContent })));
    else {
      know(await call('/chats/use', { text: $('chats-text').value, pass: found?.pass, yes: true }));
      $('chats-slip').close();
      hint("i'm in. ask me for a post you didn't know you had");
      $('text').value = "find me a post i didn't know i had";
      $('text').focus();
    }
  } catch (err) {
    $('chats-note').textContent = err.message;
    $('chats-go').textContent = { where: 'find it', list: 'open it', read: 'yes, use this' }[at];
    $('chats-go').disabled = false;
  }
});

// Kept drafts, from here or from the terminal.
$('kept').addEventListener('click', async () => {
  try { know(await call('/me')); } catch (err) { return hint(err.message); }
  const say = me.kept.length ? me.kept : ['nothing yet. when a draft sounds like you, keep it.'];
  $('kept-list').replaceChildren(...say.map(t => Object.assign(document.createElement('p'), { className: 'keep', textContent: t })));
  $('kept-slip').showModal();
});

$('over').addEventListener('click', () => { $('over-note').textContent = ''; $('over-slip').showModal(); });
for (const [id, path] of [['over-talk', '/over'], ['over-all', '/forget']]) $(id).addEventListener('click', async () => {
  stop(); // stop listening before asking, so nothing late lands on the page
  let next;
  try { next = await call(path, {}); } catch (err) { $('over-note').textContent = err.message; return settled(); }
  if (path === '/forget') wipe();
  $('text').value = '';
  $('over-slip').close();
  know(next);
  draw();
  settled();
  tabs.postMessage('over');
});

try { know(await call('/me')); draw(); } catch (err) { hint(err.message); }
$('text').focus();
arrive();
