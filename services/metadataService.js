const https = require('https');
const http = require('http');
const net = require('net');
const { URL } = require('url');

/**
 * SSRF Guard: bloquea loopback, IPs privadas RFC1918, link-local / cloud metadata (169.254.169.254)
 * y hostnames internos (.local, .internal, localhost).
 */
function isBlockedHost(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[|\]$/g, '').trim();
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  const ipType = net.isIP(h);
  if (ipType === 4) {
    const parts = h.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  } else if (ipType === 6) {
    if (h === '::1' || h === '::' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('::ffff:127.') || h.startsWith('::ffff:10.') || h.startsWith('::ffff:169.254.') || h.startsWith('::ffff:192.168.')) {
      return true;
    }
  }
  return false;
}

function isSafePublicUrl(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (isBlockedHost(parsed.hostname)) return false;
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Universal Open Graph & Metadata Scraper Service
 * Safely extracts og:title, og:description, og:image, and Favicon with 4s timeout & fallbacks.
 */
async function fetchUrlMetadata(targetUrl) {
  if (!targetUrl || typeof targetUrl !== 'string') {
    return getFallback(targetUrl);
  }

  let normalizedUrl = targetUrl.trim();
  if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  if (!isSafePublicUrl(normalizedUrl)) {
    return {
      title: 'enlace',
      description: '',
      image: '',
      favicon: '',
      domain: '',
      blocked: true,
      success: false
    };
  }

  try {
    const parsedUrl = new URL(normalizedUrl);
    const domain = parsedUrl.hostname.replace(/^www\./, '');
    const defaultFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

    const html = await fetchHtmlWithTimeout(normalizedUrl, 4000, 3);
    if (!html) {
      return {
        title: domain,
        description: '',
        image: '',
        favicon: defaultFavicon,
        domain: domain,
        success: false
      };
    }

    // Extract Metadata using RegEx
    const ogTitle = matchMetaContent(html, ['og:title', 'twitter:title', 'title']) || matchTitleTag(html) || domain;
    const ogDescription = matchMetaContent(html, ['og:description', 'twitter:description', 'description']) || '';
    let ogImage = matchMetaContent(html, ['og:image', 'twitter:image', 'thumbnail']) || '';
    let favicon = matchFaviconTag(html) || defaultFavicon;

    // Resolve relative URLs
    if (ogImage && !ogImage.startsWith('http://') && !ogImage.startsWith('https://')) {
      try {
        ogImage = new URL(ogImage, normalizedUrl).href;
      } catch(e) {}
    }

    if (favicon && !favicon.startsWith('http://') && !favicon.startsWith('https://')) {
      try {
        favicon = new URL(favicon, normalizedUrl).href;
      } catch(e) {
        favicon = defaultFavicon;
      }
    }

    return {
      title: cleanText(ogTitle),
      description: cleanText(ogDescription),
      image: ogImage,
      favicon: favicon || defaultFavicon,
      domain: domain,
      success: true
    };

  } catch (err) {
    console.error('⚠️ [metadataService] Non-blocking scraper error:', err.message);
    return getFallback(targetUrl);
  }
}

function getFallback(targetUrl) {
  let domain = 'enlace';
  try {
    const p = new URL(targetUrl.startsWith('http') ? targetUrl : 'https://' + targetUrl);
    domain = p.hostname.replace(/^www\./, '');
  } catch(e) {}

  return {
    title: domain,
    description: '',
    image: '',
    favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
    domain: domain,
    success: false
  };
}

function fetchHtmlWithTimeout(urlStr, timeoutMs = 4000, redirectsLeft = 3) {
  return new Promise((resolve) => {
    try {
      if (timeoutMs <= 200 || !isSafePublicUrl(urlStr)) {
        resolve(null);
        return;
      }
      const parsed = new URL(urlStr);
      const client = parsed.protocol === 'https:' ? https : http;

      const req = client.get(urlStr, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
        }
      }, (res) => {
        // Handle redirects safely (bounded depth + SSRF re-validation)
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            resolve(null);
            return;
          }
          try {
            const redirectUrl = new URL(res.headers.location, urlStr).href;
            if (!isSafePublicUrl(redirectUrl)) {
              resolve(null);
              return;
            }
            fetchHtmlWithTimeout(redirectUrl, Math.max(timeoutMs - 500, 500), redirectsLeft - 1).then(resolve);
            return;
          } catch(e) {
            resolve(null);
            return;
          }
        }

        if (res.statusCode !== 200) {
          resolve(null);
          return;
        }

        let body = '';
        res.setEncoding('utf-8');
        res.on('data', chunk => {
          body += chunk;
          if (body.length > 500000) { // Limit 500KB HTML read
            req.destroy();
            resolve(body);
          }
        });
        res.on('end', () => resolve(body));
      });

      req.on('error', () => resolve(null));
      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve(null);
      });
    } catch(e) {
      resolve(null);
    }
  });
}

function matchMetaContent(html, properties) {
  for (const prop of properties) {
    // Matches property="..." content="..." OR name="..." content="..."
    const regex1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
    const regex2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
    const match1 = html.match(regex1);
    if (match1 && match1[1]) return match1[1];
    const match2 = html.match(regex2);
    if (match2 && match2[1]) return match2[1];
  }
  return null;
}

function matchTitleTag(html) {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match && match[1] ? match[1] : null;
}

function matchFaviconTag(html) {
  const match = html.match(/<link[^>]+rel=["'](?:shortcut icon|icon)["'][^>]+href=["']([^"']+)["']/i);
  return match && match[1] ? match[1] : null;
}

function cleanText(text) {
  if (!text) return '';
  return text
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .trim();
}

module.exports = {
  fetchUrlMetadata,
  isSafePublicUrl,
  isBlockedHost
};
