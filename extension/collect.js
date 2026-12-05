(() => {
  if (!['https://www.instagram.com', 'https://instagram.com'].includes(location.origin) ||
      !/^\/[\w.]+\/saved(?:\/|$)/.test(location.pathname)) return [];

  const inView = rect => rect.width > 0 && rect.height > 0 &&
    rect.top < innerHeight && rect.bottom > 0 && rect.left < innerWidth && rect.right > 0;
  const visible = element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    inView(element.getBoundingClientRect());
  const posts = new Map();
  for (const anchor of document.querySelectorAll('main a[href], [role="main"] a[href]')) {
    if (!URL.canParse(anchor.href, location.href)) continue;
    const url = new URL(anchor.href, location.href);
    if (!['https://www.instagram.com', 'https://instagram.com'].includes(url.origin) ||
        url.username || url.password) continue;
    const match = url.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)\/?$/);
    if (!match || !visible(anchor)) continue;
    const [, kind, code] = match;
    const entry = posts.get(code) || {
      url: 'https://www.instagram.com/' + (kind === 'reels' ? 'reel' : kind) + '/' + code + '/',
      title: ''
    };
    const walker = document.createTreeWalker(anchor, NodeFilter.SHOW_TEXT);
    const words = [];
    let node;
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim() || !visible(node.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      if (Array.from(range.getClientRects()).some(inView)) words.push(node.textContent.trim());
    }
    if (!entry.title) entry.title = words.join(' ').replace(/\s+/g, ' ').slice(0, 500);
    posts.set(code, entry);
  }
  return [...posts.values()];
})()
