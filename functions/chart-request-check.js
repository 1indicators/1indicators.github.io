// Preview-only compatibility test. No subrequests, account data or credentials.
export function onRequestGet({request}) {
  if (!new URL(request.url).hostname.endsWith('.1indicators.pages.dev')) return new Response(null,{status:404});
  function supported(redirect) {
    try { return new Request('https://example.invalid/', {redirect}).redirect === redirect; }
    catch { return false; }
  }
  return Response.json({errorMode: supported('error'), manualMode: supported('manual')},
    {headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
}
