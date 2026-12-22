# Changelog

## 1.2.0 (2026-12-23)

- You can see who's talking: you're on the right in blue, your double is on the left in a paler red. They spar while it writes.
- Copy, keep it, shorter and the rest are proper buttons now.

## 1.1.0 (2026-12-23)

Privacy and safety. Please update.

- Fixed: pressing "forget me" or "new talk" while it was writing could bring the deleted talk back.
- Fixed: a damaged `talk.json` was treated as empty and written over. It's now left alone, and you can rescue what's readable.
- Fixed: half an answer could be saved as a whole one when the AI failed or you closed the tab.
- Fixed: Codex kept its own copy of every message in its history.
- Fixed: one odd web address could stop the room.
- Fixed: passwords made only of letters, and many other kinds of secret, weren't hidden in imported chats.
- AI chats: it no longer looks through your history. You name one chat and it opens only that one. `node chats.mjs` needs a name too.
- "Take it out" removes an imported chat without forgetting everything.
- Several tabs stay in step, and an old tab can't write.
- New: PRIVACY.md, and a check that stops private notes being committed.

## 1.0.0 (2026-12-23)

First release.

- A writing page that runs on your computer and uses your own Claude Code or Codex.
- Works from old posts, a rough draft, your AI chats, or nothing at all.
- One draft at a time, with the words of yours it came from.
- 20 post shapes, a plan for long posts, and a guide for founders posting through a launch.
- A chat collector that hides passwords, keys, emails and phone numbers when they're easy to spot.
- "Forget me" deletes everything it saved.
