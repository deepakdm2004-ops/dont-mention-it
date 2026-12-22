# Privacy

The short version: your words are saved on your computer and sent to the AI you already use. The people who made this never get them.

It is not offline. Claude Code and Codex are run by Anthropic and OpenAI, and writing with them means sending them your words.

## What's saved, and where

Everything is in the `me/` folder, inside the folder you downloaded:

| File | What's in it |
|---|---|
| `talk.json` | Your talk on the page |
| `posts.md` | Old posts you added |
| `chats.md` | An AI chat you read and allowed |
| `kept.md` | Drafts you kept |
| `voice.md` | Notes on how you talk, if you use it from the terminal |
| `era.json` | Two random numbers, so old tabs can't bring back deleted words |
| `*.damaged-*` | A broken file, kept so you don't lose it |

They're plain files, not encrypted. They're set so only your user account can open them, but USB sticks and drives formatted as exFAT or FAT ignore that.

Your browser remembers one thing: whether you like the light on or off.

## What's sent, and when

Nothing goes until you press send or pick something for it to do. Then these go to Claude (Anthropic) or Codex (OpenAI), whichever the page is using:

- the writing prompt
- your message and the recent part of your talk
- your old posts, kept drafts and voice notes
- the AI chat you allowed, if there is one

Claude Code and Codex add some details of their own, such as your system version and the name of the empty folder they run in. They may also send your account details, as they do whenever you use them.

Your words go again with every message, because the AI doesn't remember the last one. What you type or paste yourself is sent as it is. Hiding only happens to imported AI chats.

What happens after that is up to your AI account and its settings: [Anthropic's policy](https://www.anthropic.com/legal/privacy), [OpenAI's policy](https://openai.com/policies/privacy-policy/).

## Your AI chats

Off until you ask, and one chat at a time. We don't look through your history.

1. You type the name of a Claude Code or Codex chat.
2. It looks at chat names on your computer to find that one. For Codex, that's a list of names. Claude Code keeps the name near the end of each chat's file, so it reads that last bit, uses the name and drops the rest.
3. It opens the chat you named, and no other. If a few share the name, you pick.
4. You see the exact text of what you typed in it, with secrets hidden where it spotted them. Edit it.
5. Only "yes, use this" saves it. It goes to your AI with your next message.

"My ai chat", then "take it out", removes it again.

**The hiding is a net, not a guarantee.** It looks for passwords, keys, tokens, connection strings, cookies, emails, phone numbers, bank and card numbers, some ID numbers, links and file paths. It will miss some, mostly:

- names, addresses, health, clients, and stories about people
- passwords written in an unusual way, or in a language other than English
- secrets split over several messages

It sometimes hides something harmless too. Read the text before you say yes.

## What the maker can see

Not your talks, posts, chats or drafts. There's no account, tracking or analytics, and no server of ours for your words.

What is visible: GitHub counts downloads. The [website](https://dont-mention-it.vercel.app) is hosted by Vercel, which handles visits like any host does, including your IP address. The chai link opens Razorpay, which has its own rules.

## Deleting

**New talk** deletes `talk.json`. Your posts, allowed chats and kept drafts stay.

**Forget me** deletes every file in the table above, broken copies too, and any `my-chats.md` in this folder. If it's in the middle of an answer, the answer is stopped and thrown away. Other open tabs are cleared. `era.json` stays, with new random numbers.

Neither one touches your real Claude Code or Codex history.

## What we can't delete or control

- What Anthropic or OpenAI already received. Use their settings.
- Talks you have in the terminal. If you open Claude Code or Codex in this folder and talk there, it keeps its own history, like any other session.
- Codex talks from version 1.0.0 of this page. That version let Codex keep a copy in `~/.codex/sessions`. Newer ones tell it not to.
- Backups, cloud sync, and anything you copied or posted.
- Your browser history. "Grab my posts" carries your public posts here in the page address, which your browser may remember.
- Other programs, or people, using your computer account. They can open these files, and the page while it's running.

Found a hole? [SECURITY.md](SECURITY.md) says how to report it privately.
