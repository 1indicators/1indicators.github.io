import { privateChart } from '../_chartGuard.js';

// Only the private, pinned build is served. No client URL, ref or headers
// are forwarded. Never redirect the browser to a private upstream resource.
async function loadChart(env, classic) {
  const ref = env.CHART_BUILD_REF ?? 'cbfb51f7bdd5fec30a214e536bc53bcc5d32bb72';
  const repo = env.DIGEST_REPO || 'jpeezy4197/voice-bot';
  const token = typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  if (typeof ref !== 'string' || !/^[0-9a-f]{40}$/.test(ref) ||
      typeof repo !== 'string' || !/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo) ||
      /\/\.{1,2}$/.test(repo) || !token) {
    return {failure: 'setup'};
  }
  const documentName = classic ? 'classic.html' : 'index.html';
  const url = `https://api.github.com/repos/${repo}/contents/charting/${documentName}?ref=${ref}`;
  try {
    const result = await fetch(url, {
      // Older Pages runtimes reject "error" before making the request.
      // Never follow a redirect with the private authorization header.
      redirect: 'manual',
      cf: { cacheTtl: 0 },
      headers: {
        'Cache-Control': 'no-store',
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github.raw+json',
        'User-Agent': '1indicators-site'
      }
    });
    if (result.redirected || (result.status >= 300 && result.status < 400)) return {failure: 'redirect'};
    if ([401,403,404].includes(result.status)) return {failure: 'source'};
    if (result.status !== 200) return {failure: 'response'};
    return (await result.text()).trimStart();
  } catch {
    return {failure: 'connection'};
  }
}

export function onRequestGet(context) {
  const classic = new URL(context.request.url).searchParams.get('view') === 'classic';
  return privateChart(context, env => loadChart(env, classic), true);
}
export const onRequest = onRequestGet;
