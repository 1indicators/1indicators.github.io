// J 5:38pm ET 17 Dec "why is the dev page still there?": 1indicators.pages.dev sends people to the real address.
// Only once SITE_URL is the real domain (until then logins and checkout still finish on pages.dev),
// only plain page visits (GET/HEAD), never /api/ (the Stripe webhook may still post here), and only the main
// pages.dev address (preview builds like abc123.1indicators.pages.dev stay reachable for testing).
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
  return context.next();
}
