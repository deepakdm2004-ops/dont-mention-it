# Security

Found a way for this to leak someone's words, or for a website to reach the local page? Please report it privately: open the **Security** tab of this repository and choose **Report a vulnerability**. Don't open a public issue.

What it's meant to guarantee:

- The page only listens on your own computer (`127.0.0.1`).
- Other websites can't send it requests.
- Your words are saved only in `me/`, and go only to the Claude Code or Codex account you're signed in to.

The chat collector hides secrets that are easy to spot. It can miss some, so read what it found before you allow it.
