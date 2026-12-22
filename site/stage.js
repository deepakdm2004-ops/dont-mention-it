// The basement, shared by the front door and the writing room.
import { createScene } from './scene.js';

const RULES = [
  "you don't talk about this place.",
  "seriously. you don't talk about it.",
  'if anyone asks, you wrote it yourself.',
  'one idea at a time.',
  'no hashtags. no em dashes.',
  "if it didn't happen, you don't post it.",
  'posts go on as long as they have to.',
  "if it's your first night, you have to post.",
];
const LINES = ['hit him with a hook', 'my money is on the red one', 'they look related', 'what fight?', 'i write all my own posts', 'finish the sentence!', 'no hashtags!', 'never seen them before'];
const DARK = ['ow.', 'that was my foot', 'who turned that off?', 'wait. which one am i?'];

export const $ = id => document.getElementById(id);
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const scene = createScene($('scene'));

// Talks one letter at a time. Screen readers get the whole line at once.
let line = 0;
export const quiet = () => { line++; scene.talk(false); $('says').hidden = true; };
export async function say(text) {
  const mine = ++line;
  $('says').hidden = false;
  $('acts').hidden = true;
  $('heard').textContent = text;
  $('words').textContent = '';
  $('aside').hidden = true;
  scene.talk(true);
  if (still) $('words').textContent = text;
  else for (const ch of text) {
    $('words').textContent += ch;
    await wait(/[.!?\n]/.test(ch) ? 80 : 14);
    if (mine !== line) return false;
  }
  scene.talk(false);
  return true;
}
export async function win() {
  scene.knock();
  await wait(still ? 0 : 900);
  document.body.classList.add('room');
  scene.step(true);
}
export function rematch() {
  quiet();
  document.body.classList.remove('room');
  scene.fight();
  scene.step(false);
}

let n = 0, hush;
export function murmur(x, y, text) {
  const a = $('aside');
  a.textContent = text;
  a.style.left = `${Math.max(70, Math.min(innerWidth - 170, x))}px`;
  a.style.top = `${Math.max(90, y)}px`;
  a.hidden = false;
  clearTimeout(hush);
  hush = setTimeout(() => (a.hidden = true), 2600);
}
export const crowd = text => murmur(innerWidth / 2 + Math.min(330, innerWidth * 0.24), innerHeight * 0.27, text ?? LINES[n++ % LINES.length]);
$('scene').addEventListener('click', e => {
  const hit = scene.hit(e.clientX, e.clientY);
  if (hit?.bulb) $('lights').click();
  else if (hit?.fighter) scene.punch(hit.fighter);
  else if (hit) murmur(hit.x, hit.y, LINES[n++ % LINES.length]);
});
$('lights').addEventListener('click', () => {
  const on = $('lights').getAttribute('aria-pressed') === 'false';
  $('lights').setAttribute('aria-pressed', String(on));
  scene.lights(on);
  if (!on) murmur(innerWidth / 2, innerHeight * 0.4, DARK[n++ % DARK.length]);
});

// House rules, one at a time. Press to hold one.
let rule = 0, held = false;
setInterval(() => {
  if (held || document.hidden) return;
  rule = (rule + 1) % RULES.length;
  $('rule').classList.add('out');
  setTimeout(() => {
    $('rule-n').textContent = `rule ${rule + 1}`;
    $('rule-t').textContent = RULES[rule];
    $('rule').classList.remove('out');
  }, still ? 0 : 220);
}, 4200);
$('rule').addEventListener('click', () => { held = !held; $('rule').setAttribute('aria-pressed', String(held)); });

for (const b of document.querySelectorAll('.shut')) b.addEventListener('click', () => b.closest('dialog').close());

export async function copy(button, text, done = 'copied. say nothing') {
  const was = button.dataset.was ??= button.textContent;
  try { await navigator.clipboard.writeText(text); button.textContent = done; }
  catch { button.textContent = "couldn't copy"; }
  setTimeout(() => (button.textContent = was), 2200);
}
