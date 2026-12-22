import { $, copy, crowd, rematch, say, scene, win } from '/stage.js';

$('copy').addEventListener('click', async () => {
  $('copy').disabled = true;
  await copy($('copy'), $('line').textContent, 'copied');
  if (!document.body.classList.contains('room')) await win();
  $('copy').disabled = false;
  if (await say("good. paste that in claude code or codex.\ni'll be waiting on your side.\nyou didn't get it from me.")) $('acts').hidden = false;
});
$('again').addEventListener('click', rematch);

$('what').addEventListener('click', () => {
  scene.hush(6);
  $('hint').textContent = 'your own ai, writing the way you do. free, built from over 600 posts by people who are good at this. it runs on your computer and talks to your own ai. we never see a word.';
});
$('other').addEventListener('click', () => $('slip').showModal());
$('prompt').addEventListener('click', async () => {
  const res = await fetch('/framework/PROMPT.md');
  if (res.ok) copy($('prompt'), await res.text());
});

setTimeout(() => { if ($('says').hidden) crowd("new here? you're up"); }, 1400);
