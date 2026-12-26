import { privateChart } from '../_chartGuard.js';

// Only the private, pinned build is served. No client URL, ref or headers
// are forwarded. Never redirect the browser to a private upstream resource.
async function loadChart(env) {
  const ref = env.CHART_BUILD_REF ?? 'dd7fa0e067baf1b7a4fa467b14eae824e0707d72';
  if (typeof ref !== 'string' || !/^[0-9a-f]{40}$/.test(ref)) return null;
  const repo = env.DIGEST_REPO || 'jpeezy4197/voice-bot';
  if (typeof repo !== 'string' || !/^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/.test(repo) ||
      /\/\.{1,2}$/.test(repo) || typeof env.GITHUB_TOKEN !== 'string' || !env.GITHUB_TOKEN.trim()) {
    return null;
  }
  const url = `https://api.github.com/repos/${repo}/contents/charting/index.html?ref=${ref}`;
  const result = await fetch(url, {
    redirect: 'error',
    cf: { cacheTtl: 0 },
    headers: {
      'Cache-Control': 'no-store',
      Authorization: 'Bearer ' + env.GITHUB_TOKEN,
      Accept: 'application/vnd.github.raw+json',
      'User-Agent': '1indicators-site'
    }
  });
  if (result.status !== 200 || result.redirected) return null;
  return result.text();
}

export function onRequestGet(context) {
  return privateChart(context, loadChart, true);
}
export const onRequest = onRequestGet;
