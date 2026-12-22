<p align="center"><img src="room/icon.svg" width="96" alt="A hanging light bulb"></p>

<h1 align="center">Don't Mention It</h1>

<p align="center">Your own AI, writing posts the way you do.<br>Built with tech founders in mind. Free, and it runs on your computer.</p>

<p align="center">
  <a href="https://github.com/deepakdm2004-ops/dont-mention-it/actions/workflows/test.yml"><img src="https://github.com/deepakdm2004-ops/dont-mention-it/actions/workflows/test.yml/badge.svg" alt="Tests"></a>
  <a href="https://github.com/deepakdm2004-ops/dont-mention-it/releases"><img src="https://img.shields.io/github/v/release/deepakdm2004-ops/dont-mention-it" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT licence"></a>
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen" alt="No dependencies">
</p>

<p align="center"><a href="https://dont-mention-it.vercel.app">Website</a> · <a href="#start">Start</a> · <a href="PRIVACY.md">Privacy</a> · <a href="CHANGELOG.md">Changelog</a></p>

![The website: two fighters under a hanging bulb, a crowd around them, and one line to copy.](docs/website.jpg)

It asks what you're up to, listens to how you talk, and gives you one post at a time. Under each draft it shows which of your own words it came from.

<p align="center"><img src="docs/page.png" width="620" alt="The writing page. A founder describes launch week and gets one draft back in their own words."></p>

<p align="center"><sub>A real answer to a made-up founder.</sub></p>

## Start

Paste this into Claude Code or Codex:

```
set up github.com/deepakdm2004-ops/dont-mention-it and start it
```

Or do it yourself. You need Node 18 or newer, and there's nothing to install:

```
git clone https://github.com/deepakdm2004-ops/dont-mention-it
cd dont-mention-it
node start.mjs
```

A page opens at http://localhost:4322. Talk to it there, or open Claude Code or Codex in this folder and say hi. Both share the same notes, so you can switch.

**No Claude Code or Codex?** Copy [`PROMPT.md`](PROMPT.md) into any AI chat.

| | Status |
|---|---|
| Mac with Claude Code | Works, tested |
| Codex | Written, not tested yet |
| Linux | Automated tests only |
| Windows | Not supported yet |

## What to give it

Any of these, or none:

- **Nothing.** It gets you talking and learns from how you answer.
- **A rough draft.** It fixes it with your grammar and your vocabulary.
- **Your old posts.** Your best ten is plenty.
- **One of your AI chats.** You're more honest there than in public. Press "my ai chat" and type the name of one that sounds like you. It opens that one and leaves the rest shut. You read it, delete what you like, then decide if it can use it.

## For founders

Launch day is one post. The weeks around it are the hard part. The prompt works out where you are, then asks for the thing worth posting:

| Where you are | What it looks for |
|---|---|
| Before it's out | One thing it does, shown |
| Launch day | What you used it for yourself |
| The week after | Someone using it in a way you didn't plan |
| A few weeks in | A real number, and what's still broken |
| Keep going or stop | The decision, and what nearly changed it |
| Nothing to launch | A doubt, a habit, a person who helped |

Not a founder? It works the same way. That part stays out of your way.

## How it works

```mermaid
flowchart LR
  A[You, on the page] <--> B[start.mjs<br>on your computer]
  C[You, in the terminal] <--> D
  B <--> D[Your own<br>Claude Code or Codex]
  B <--> E[(me/<br>your private notes)]
  D -.-> E
```

## Where your words go

- Everything is saved in the `me/` folder here. Git ignores it. Don't upload it.
- With every message, your talk, posts, kept drafts and allowed chats go to your own Claude (Anthropic) or Codex (OpenAI). So it isn't offline. They don't come to us, and there's no tracking.
- It never looks through your AI chats. You name one, it opens that one, you read the text and say yes. Passwords, keys, emails and phone numbers are hidden when they're spotted. Some will be missed, so read it.
- "Start over", then "forget me", deletes what it saved. It can't delete what your AI's company already received.

The whole story, with the limits: [PRIVACY.md](PRIVACY.md).

It uses your own Claude or Codex plan, so long talks count towards your limits.

## What it's based on

Built after studying over 600 public posts, plus summaries of 377 posts by a tech founder from 2022 to 2026. It borrows how good posts are put together, never their words. None of those posts are in this repo.

The voice has to be yours, which is why your own words beat everything else in the prompt.

## Help out

Bug reports and "it didn't sound like me" reports are both welcome in [issues](https://github.com/deepakdm2004-ops/dont-mention-it/issues). To change something, read [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, read [SECURITY.md](SECURITY.md).

If it helped, you can [buy me a chai](https://rzp.io/rzp/dontmentionit).

## Licence

[MIT](LICENSE). The font, Host Grotesk, is under the [SIL Open Font License](room/OFL.txt).
