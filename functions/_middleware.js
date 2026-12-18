// J 5:38pm ET 17 Dec "why is the dev page still there?": 1indicators.pages.dev sends people to the real address.
// Only once SITE_URL is the real domain (until then logins and checkout still finish on pages.dev),
// only plain page visits (GET/HEAD), never /api/ (the Stripe webhook may still post here), and only the main
// pages.dev address (preview builds like abc123.1indicators.pages.dev stay reachable for testing).
import { channelLive } from './api/live.js';
import { announceLive } from './_announce.js';
// "We're live" Discord post also fires from ordinary page visits, at most once a minute, so it doesn't wait for a member on the Livestream page
async function liveTick(env) {
  const c = typeof caches !== 'undefined' ? caches.default : null, key = new Request('https://cache.1indicators/livetick');
  if (!c || await c.match(key)) return;
  await c.put(key, new Response('1', { headers: { 'Cache-Control': 'max-age=60' } }));
  const ch = await env.DB.prepare("SELECT v FROM settings WHERE k = 'live_dc_ch'").first().catch(() => null);
  if (!ch || !ch.v) return;
  await announceLive(env, await channelLive(env));
}
export async function onRequest(context) {
  const { request, env } = context;
  // J 5:40pm ET 17 Dec "can you change it for me": the real address is used even while the Cloudflare SITE_URL variable
  // still says pages.dev (logins, checkout, emails, the redirect below). Change the variable any time; this then does nothing.
  if (!env.SITE_URL || /\.pages\.dev/i.test(env.SITE_URL)) env.SITE_URL = 'https://1indicators.com';
  try {
    const url = new URL(request.url);
    const site = env.SITE_URL ? new URL(env.SITE_URL) : null;
    // www and pages.dev both forward to the one real address, so the login cookie and the Discord sign-in always sit on the same host (J 5:43pm: Discord fail then works, Member Zone locked)
    if (site && (url.hostname === '1indicators.pages.dev' || url.hostname === 'www.' + site.hostname) && site.hostname !== url.hostname && !site.hostname.endsWith('.pages.dev')
      && (request.method === 'GET' || request.method === 'HEAD') && !url.pathname.startsWith('/api/')) {
      return Response.redirect(site.origin + url.pathname + url.search, 301);
    }
  } catch { /* any doubt: serve the page as usual */ }
  try { const u = new URL(request.url); if (env.DB && request.method === 'GET' && !/\.[a-z0-9]{2,5}$/i.test(u.pathname) && context.waitUntil) context.waitUntil(liveTick(env).catch(() => {})); } catch { /* never blocks a page */ }
  return context.next();
}
