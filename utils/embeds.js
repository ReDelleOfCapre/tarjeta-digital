const parseSafeUrl = (raw) => {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u;
  } catch {
    return null;
  }
};

const hostMatches = (hostname, domain) => {
  const h = hostname.toLowerCase();
  return h === domain || h.endsWith(`.${domain}`);
};

const parseYouTube = (url) => {
  const parsed = parseSafeUrl(url);
  if (!parsed) return null;
  if (!hostMatches(parsed.hostname, 'youtube.com') && !hostMatches(parsed.hostname, 'youtu.be')) {
    return null;
  }

  const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|\&v=)([a-zA-Z0-9_-]{11})(?:[&#?/]|$)/;
  const match = parsed.href.match(regExp);
  const videoId = match ? match[2] : null;

  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  return `<iframe width="100%" style="aspect-ratio: 16/9;" src="https://www.youtube-nocookie.com/embed/${videoId}" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
};

const parseSpotify = (url) => {
  const parsed = parseSafeUrl(url);
  if (!parsed || !hostMatches(parsed.hostname, 'spotify.com')) return null;

  const match = parsed.pathname.match(/\/(track|album|playlist|episode|show)\/([a-zA-Z0-9]+)/);
  if (!match) return null;

  const type = match[1];
  const id = match[2];

  return `<iframe style="border-radius:12px" src="https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
};

const parseTikTok = (url) => {
  const parsed = parseSafeUrl(url);
  if (!parsed || !hostMatches(parsed.hostname, 'tiktok.com')) return null;

  const match = parsed.pathname.match(/\/(?:@([a-zA-Z0-9._-]+)\/)?video\/(\d+)/);
  if (!match) return null;
  const handle = match[1] || '_';
  const videoId = match[2];
  const safeCanonicalUrl = `https://www.tiktok.com/@${handle}/video/${videoId}`;

  return `<blockquote class="tiktok-embed" cite="${safeCanonicalUrl}" data-video-id="${videoId}" style="max-width: 605px;min-width: 325px;" > <section> <a target="_blank" rel="noopener noreferrer" title="TikTok" href="https://www.tiktok.com">@tiktok</a> </section> </blockquote> <script async src="https://www.tiktok.com/embed.js"></script>`;
};

const parseTweet = (url) => {
  const parsed = parseSafeUrl(url);
  if (!parsed) return null;
  if (!hostMatches(parsed.hostname, 'twitter.com') && !hostMatches(parsed.hostname, 'x.com')) {
    return null;
  }

  const match = parsed.pathname.match(/\/status\/(\d+)/);
  if (!match) return null;
  const statusId = match[1];
  const safeCanonicalUrl = `https://x.com/i/status/${statusId}`;

  return `<blockquote class="twitter-tweet"><a href="${safeCanonicalUrl}"></a></blockquote> <script async src="https://platform.twitter.com/widgets.js" charset="utf-8"></script>`;
};

const getEmbed = (url) => {
  const parsed = parseSafeUrl(url);
  if (!parsed) {
    return { type: 'link', html: null, raw_url: typeof url === 'string' ? url : '' };
  }

  if (hostMatches(parsed.hostname, 'youtube.com') || hostMatches(parsed.hostname, 'youtu.be')) {
    const html = parseYouTube(parsed.href);
    if (html) return { type: 'youtube', html, raw_url: parsed.href };
  }

  if (hostMatches(parsed.hostname, 'spotify.com')) {
    const html = parseSpotify(parsed.href);
    if (html) return { type: 'spotify', html, raw_url: parsed.href };
  }

  if (hostMatches(parsed.hostname, 'tiktok.com')) {
    const html = parseTikTok(parsed.href);
    if (html) return { type: 'tiktok', html, raw_url: parsed.href };
  }

  if (hostMatches(parsed.hostname, 'twitter.com') || hostMatches(parsed.hostname, 'x.com')) {
    const html = parseTweet(parsed.href);
    if (html) return { type: 'tweet', html, raw_url: parsed.href };
  }

  return { type: 'link', html: null, raw_url: parsed.href };
};

module.exports = {
  parseYouTube,
  parseSpotify,
  parseTikTok,
  parseTweet,
  getEmbed
};
