# Security

Found a way for this to leak someone's words, or for a website to reach the local page? Please report it privately: open the **Security** tab of this repository and choose **Report a vulnerability**. Don't open a public issue, and don't include anyone's real words or keys.

## What it's built to do

- Listen only on your own computer (`127.0.0.1`), and refuse requests from other websites.
- Save your words only in `me/`, and send them only to the Claude Code or Codex you're signed in to.
- Start only `claude` or `codex`, with fixed options. What you type is never part of the command.
- Give the AI no tools: it can't open files, run commands or browse. Claude Code is started with none. Codex has its tools switched off one by one, in a read-only sandbox.
- Treat posts and chats as material to read, not instructions.
- Refuse to save anything that started before you pressed "forget me" or "new talk".
- Never write over a damaged file without telling you.
- Keep your words out of the terminal's messages.

## What it can't promise

- **Hiding secrets is best effort.** It will miss some. Read what it found before you allow it.
- **Codex is less proven.** Its options were checked against its published source, not a live account, and a future version could add a tool that isn't switched off here.
- **Material can still influence a draft.** Text you import could nudge what the AI writes. With no tools, that's as far as it can go. Read a draft before you post it.
- **Your computer account is the wall.** Another program or person using it can read `me/` and reach the page while it's running.
- Files aren't encrypted. Turn on FileVault or your system's own disk encryption.

What's collected, sent and deleted: [PRIVACY.md](PRIVACY.md).
