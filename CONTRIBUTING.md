# Contributing

Thanks for looking. Small, focused changes are easiest to accept.

## Run it

```
node start.mjs
npm test
```

The tests use a made-up AI and throwaway folders. They never read your real chats or use your account.

Turn on the check that stops private notes and keys being committed:

```
git config core.hooksPath .githooks
```

There is nothing to install. Please keep it that way: no dependencies.

## Where things are

| File | What it does |
|---|---|
| `PROMPT.md` | How the double talks and writes. Most improvements belong here. |
| `start.mjs` | The local server between the page and your AI |
| `room/` | The writing page |
| `store.mjs` | Saves and deletes everything in `me/` |
| `chats.mjs` | Finds what you typed to Claude Code and Codex |
| `hide.mjs` | Hides secrets in imported chats. Add an example to `test/hide.test.js` with any change. |
| `scripts/` | The check for private things in commits |
| `site/` | The public website |
| `test/` | Tests. They use a stand-in for the AI, so they cost nothing to run. |

## Changing the prompt

Show a before and after in your pull request, using made-up posts. Examples in the prompt must be your own, never copied from a real person.

## Please don't

- Commit anything from `me/`, or use real people's words in tests.
- Add tracking, accounts or a server that sees people's words.
