// Runs on x.com from a bookmark, in the visitor's own browser. Scrolls the open profile,
// reads the posts on screen and carries them back in the URL fragment, which is never sent to a server.
export async function grab(home) {
  const handle = location.pathname.split('/')[1];
  if (!/(^|\.)x\.com$/.test(location.hostname) || !/^\w{1,15}$/.test(handle) || ['home', 'explore', 'search', 'i', 'messages', 'notifications'].includes(handle)) {
    location.href = 'https://x.com/profile';
    return;
  }
  const note = document.createElement('div');
  note.style.cssText = 'position:fixed;z-index:2147483647;left:50%;top:24px;translate:-50%;padding:12px 20px;border-radius:26px;background:#f7edd8;color:#241a14;font:16px system-ui;box-shadow:0 8px 30px #0008';
  document.body.append(note);
  const posts = new Map();
  const part = (post, name) => post.querySelector(`[id$="-${name}"]`)?.innerText.trim() ?? '';
  const read = () => {
    for (const post of document.querySelectorAll('[role=article][data-href]')) {
      const [, author, , id] = post.dataset.href.split('/');
      const text = part(post, 'text');
      if (author.toLowerCase() !== handle.toLowerCase() || !text || posts.has(id)) continue;
      const likes = [...post.querySelectorAll('button')].map(b => /^([\d,]+) likes?\b/i.exec(b.getAttribute('aria-label'))).find(Boolean);
      posts.set(id, {
        text,
        likes: likes ? Number(likes[1].replace(/,/g, '')) : 0,
        at: new Date(Number((BigInt(id) >> 22n) + 1288834974657n)).toISOString().slice(0, 10),
        attached: post.querySelector('video, img[src*="/media/"]') ? 'media' : null,
        reply: Boolean(part(post, 'reply')),
      });
    }
  };
  scrollTo(0, 0);
  for (let quiet = 0; quiet < 8 && posts.size < 80; ) {
    const before = posts.size;
    await new Promise(r => setTimeout(r, 500));
    read();
    quiet = posts.size > before ? 0 : quiet + 1;
    note.textContent = `${posts.size} posts. keep this tab open`;
    scrollBy(0, innerHeight * 0.9);
  }
  if (posts.size < 3) {
    note.textContent = 'could not read this page. paste a few posts instead';
    return;
  }
  location.href = `${home}/#posts=${encodeURIComponent(JSON.stringify({ handle, posts: [...posts.values()] }))}`;
}
