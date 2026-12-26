// Shared helpers for the Cloudflare Pages Functions (login, checkout, Stripe webhook).
// Secrets come from Cloudflare Pages > Settings > Variables and secrets (see SETUP-STRIPE.md).

const enc = new TextEncoder();

export function b64url(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64urlDecode(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const hex = u8 => [...u8].map(b => b.toString(16).padStart(2, '0')).join('');

// ---- signed session cookie ----
export const SESSION_COOKIE = 'oneind_session';
export async function signSession(secret, payload) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  return body + '.' + b64url(await hmac(secret, body));
}
export async function verifySession(secret, token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!safeEqual(sig, b64url(await hmac(secret, body)))) return null;
  try {
    const p = JSON.parse(new TextDecoder().decode(b64urlDecode(body)));
    if (!p.exp || p.exp < Date.now() / 1000) return null;
    return p;
  } catch { return null; }
}
export function getCookie(request, name) {
  const h = request.headers.get('Cookie') || '';
  for (const part of h.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}
export function cookie(name, value, maxAge) {
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax${maxAge == null ? '' : '; Max-Age=' + maxAge}`;
}
// Signed-in site account (row from the users table), or null.
export async function currentUser(context) {
  const sess = await verifySession(context.env.SESSION_SECRET, getCookie(context.request, SESSION_COOKIE));
  if (!sess || !sess.uid) return null;
  return getUser(context.env, sess.uid);
}
// remember = true: stay logged in 30 days. false: a browser-session cookie (gone when the browser closes), token good for 12 hours.
export async function startSession(env, uid, location, remember = true) {
  const life = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  const token = await signSession(env.SESSION_SECRET, { uid, exp: Math.floor(Date.now() / 1000) + life });
  const h = new Headers({ Location: location });
  h.append('Set-Cookie', cookie(SESSION_COOKIE, token, remember ? life : null));
  return h;
}
export function safeNext(n) {
  return n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/go';
}
// Form posts must come from our own pages.
export function sameOrigin(request, env) {
  const o = request.headers.get('Origin');
  if (!o) return true;
  try { return new URL(o).host === new URL(env.SITE_URL).host || new URL(o).host === new URL(request.url).host; } catch { return false; }
}

// ---- accounts (Cloudflare D1, binding DB) ----
let schemaReady = false;
export async function db(env) {
  if (!schemaReady) {
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, pw_salt TEXT NOT NULL,
      created INTEGER NOT NULL, stripe_customer TEXT, discord_id TEXT UNIQUE, discord_name TEXT,
      discord_username TEXT, discord_avatar TEXT, first_name TEXT)`).run();
    // Older tables were made before first_name existed.
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN first_name TEXT').run(); } catch { /* already there */ }
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN last_name TEXT').run(); } catch { /* already there */ }
    // Access given by the admin without a payment (0 none, 1 Tier 1, 2 Tier 2).
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN comp_tier INTEGER NOT NULL DEFAULT 0').run(); } catch { /* already there */ }
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN comp_note TEXT').run(); } catch { /* already there */ }
    // Website chat: a username for members without Discord, and a mute switch the admin controls (J 4:34pm ET 13 Dec).
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN web_name TEXT').run(); } catch { /* already there */ }
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN chat_muted INTEGER NOT NULL DEFAULT 0').run(); } catch { /* already there */ }
    // Email confirmed (J 4:26pm ET 17 Dec). Accounts made before this, and Discord/Google/login-link accounts, count as confirmed (1);
    // email + password sign-ups start at 0 and get a reminder until they click the link.
    try { await env.DB.prepare('ALTER TABLE users ADD COLUMN email_ok INTEGER NOT NULL DEFAULT 1').run(); } catch { /* already there */ }
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS email_checks (
      token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL, created INTEGER NOT NULL)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS logins (
      token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, next TEXT, exp INTEGER NOT NULL, created INTEGER NOT NULL)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS resets (
      token_hash TEXT PRIMARY KEY, uid TEXT NOT NULL, exp INTEGER NOT NULL, created INTEGER NOT NULL)`).run();
    // Member referral codes and what each one earned (see functions/_referrals.js).
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS ref_codes (
      code TEXT PRIMARY KEY, uid TEXT UNIQUE NOT NULL, promo_id TEXT UNIQUE NOT NULL, active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS referrals (
      buyer_uid TEXT PRIMARY KEY, referrer_uid TEXT NOT NULL, code TEXT NOT NULL, created INTEGER NOT NULL)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS commissions (
      invoice_id TEXT PRIMARY KEY, referrer_uid TEXT NOT NULL, buyer_uid TEXT NOT NULL, code TEXT NOT NULL,
      paid_cents INTEGER NOT NULL, rate INTEGER NOT NULL, amount_cents INTEGER NOT NULL, reversed_cents INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL, available_at INTEGER NOT NULL, credited_cents INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)`).run();
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)`).run();
    // Member bank: money taken out of earnings (used on their bill, or a cash withdrawal request).
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS bank_moves (
      id TEXT PRIMARY KEY, uid TEXT NOT NULL, kind TEXT NOT NULL, amount_cents INTEGER NOT NULL, status TEXT NOT NULL,
      method TEXT, note TEXT, created INTEGER NOT NULL, done_at INTEGER)`).run();
    // Proof that a buyer ticked the legal boxes before paying (one row per account per version of the documents).
    await env.DB.prepare(`CREATE TABLE IF NOT EXISTS agreements (
      uid TEXT NOT NULL, version TEXT NOT NULL, tier INTEGER, at INTEGER NOT NULL, ip TEXT, ua TEXT,
      PRIMARY KEY (uid, version))`).run();
    schemaReady = true;
  }
  return env.DB;
}
// Version of the legal documents (/terms/, /refund-policy/, /privacy/, /disclaimer/). Change it whenever their
// wording changes in a way buyers should agree to again: everyone is then asked to tick the boxes before their next purchase.
export const TERMS_VERSION = '2026-12-13';
export async function hasAgreed(env, uid) {
  return !!(await (await db(env)).prepare('SELECT 1 AS ok FROM agreements WHERE uid = ? AND version = ?').bind(uid, TERMS_VERSION).first());
}
export async function getUser(env, id) {
  return (await db(env)).prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
}
export async function getUserByEmail(env, email) {
  return (await db(env)).prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
}
export async function getUserByDiscord(env, discordId) {
  return (await db(env)).prepare('SELECT * FROM users WHERE discord_id = ?').bind(discordId).first();
}
export async function updateUser(env, id, fields) {
  const keys = Object.keys(fields);
  await (await db(env)).prepare(`UPDATE users SET ${keys.map(k => k + ' = ?').join(', ')} WHERE id = ?`)
    .bind(...keys.map(k => fields[k]), id).run();
}
// A name the person typed: trimmed, single spaces, max 40.
export const cleanName = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 40);
export const firstName = n => String(n || '').trim().split(/\s+/)[0].slice(0, 40) || null;
export const sha256hex = async t => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t))));

// ---- email (Resend) ----
export async function sendEmail(env, to, subject, html, text, replyTo) {
  if (!env.RESEND_API_KEY) throw new Error('email not set up');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || '#1 Indicators <info@1indicators.com>', to: [to], subject, html, text, reply_to: replyTo || env.MAIL_REPLY_TO || 'info@1indicators.com' }),
  });
  if (!r.ok) throw new Error('Resend ' + r.status + ': ' + (await r.text()).slice(0, 200));
}
// Find the account for a verified email, or make one (no password: they log in by link or Google).
export async function findOrCreateUser(env, email, firstName, lastName) {
  let user = await getUserByEmail(env, email);
  if (!user) {
    const id = crypto.randomUUID();
    try {
      await (await db(env)).prepare('INSERT INTO users (id, email, pw_hash, pw_salt, created, first_name, last_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(id, email, '!', '', Math.floor(Date.now() / 1000), firstName || null, lastName || null).run();
    } catch { /* made at the same moment by another request */ }
    user = await getUserByEmail(env, email);
    if (user && user.id === id) { user.isNew = true; try { const { mailWelcome } = await import('./_mail.js'); await mailWelcome(env, user); } catch { /* email is extra */ } }
  } else if (!user.first_name && firstName) {
    await updateUser(env, user.id, lastName && !user.last_name ? { first_name: firstName, last_name: lastName } : { first_name: firstName });
    user = await getUserByEmail(env, email);
  }
  return user;
}
// Usernames (J 4:35pm ET 13 Dec): everyone picks one; it also logs in. 3-20 letters, numbers, _ or .
export const cleanUsername = n => { const s = String(n || '').trim(); return /^[A-Za-z0-9_.]{3,20}$/.test(s) ? s : null; };
export const RESERVED_USERNAME = /discord|clyde|admin|moderator|jpeezy|1ndicators|1indicators|support|official/i;
export async function usernameTaken(env, name, exceptId = '') {
  return !!(await (await db(env)).prepare('SELECT id FROM users WHERE lower(web_name) = lower(?) AND id != ?').bind(name, exceptId).first());
}
export async function getUserByUsername(env, name) {
  return (await db(env)).prepare('SELECT * FROM users WHERE lower(web_name) = lower(?)').bind(String(name || '')).first();
}
// After a sign-in: an account still missing its first or last name goes to the one-time "finish your account" step first.
export function afterLogin(user, next) {
  return user && user.first_name && user.last_name && user.web_name ? next : '/account/?finish=1&next=' + encodeURIComponent(next);
}
export const normEmail = e => String(e || '').trim().toLowerCase();
export const validEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;

// PBKDF2-SHA256, 100k rounds (the Workers maximum).
export async function hashPassword(password, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g).map(h => parseInt(h, 16))) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 100000 }, key, 256);
  return { hash: hex(new Uint8Array(bits)), salt: hex(salt) };
}
export async function checkPassword(user, password) {
  if (!user.pw_salt) return false; // account made by login link or Google, no password yet
  const { hash } = await hashPassword(password, user.pw_salt);
  return safeEqual(hash, user.pw_hash);
}

// ---- Stripe REST (form-encoded) ----
export function formEncode(obj, prefix = '', out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') formEncode(v, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  }
  return out.join('&');
}
export async function stripe(env, method, path, params, idempotencyKey) {
  const url = 'https://api.stripe.com/v1/' + path + (method === 'GET' && params ? '?' + formEncode(params) : '');
  const headers = { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch(url, {
    method,
    headers,
    body: method === 'GET' ? undefined : formEncode(params || {}),
  });
  const json = await res.json();
  if (!res.ok) throw new Error('Stripe ' + path + ': ' + (json.error && json.error.message));
  return json;
}
export async function findCustomer(env, discordId) {
  const r = await stripe(env, 'GET', 'customers/search', { query: `metadata['discord_id']:'${discordId}'`, limit: 1 });
  return r.data[0] || null;
}
// Active-ish subscriptions for a customer, newest first.
export async function customerSubs(env, customerId) {
  // A customer id saved while the site ran on Stripe test mode does not exist in live mode: treat it as no subscription.
  let r; try { r = await stripe(env, 'GET', 'subscriptions', { customer: customerId, status: 'all', limit: 10 }); }
  catch (e) { if (/No such customer/i.test(String(e && e.message))) return []; throw e; }
  return r.data.filter(s => ['active', 'trialing', 'past_due'].includes(s.status));
}
export function tierOfPrice(env, priceId) {
  if (priceId === env.STRIPE_PRICE_TIER2) return 2;
  if (priceId === env.STRIPE_PRICE_TIER1) return 1;
  return 0;
}

// Stripe-Signature check (v1 scheme, 5 minute tolerance).
export async function verifyStripeSignature(secret, payload, header, nowSec = Date.now() / 1000) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k, v]));
  const t = Number(parts.t);
  const sigs = header.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!t || !sigs.length || Math.abs(nowSec - t) > 300) return false;
  const expected = hex(await hmac(secret, `${t}.${payload}`));
  return sigs.some(s => safeEqual(s, expected));
}

// ---- Discord ----
export async function discord(env, method, path, body) {
  const res = await fetch('https://discord.com/api/v10' + path, {
    method,
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json', 'X-Audit-Log-Reason': 'Website purchase (Stripe)' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok && res.status !== 404) throw new Error(`Discord ${method} ${path}: ${res.status} ${await res.text()}`);
  return res;
}
// Sets the member's website tier role: tier 1, 2 or 0 (none). Removes the other one.
export async function setTierRole(env, discordId, tier) {
  const g = env.GUILD_ID;
  const roles = { 1: env.TIER1_ROLE_ID, 2: env.TIER2_ROLE_ID };
  for (const t of [1, 2]) {
    const method = t === tier ? 'PUT' : 'DELETE';
    await discord(env, method, `/guilds/${g}/members/${discordId}/roles/${roles[t]}`);
  }
}
export async function notifyPurchases(env, content) {
  if (!env.PURCHASES_WEBHOOK_URL) return;
  return await fetch(env.PURCHASES_WEBHOOK_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  });
}

export const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export const redirect = (url, headers = {}) => new Response(null, { status: 302, headers: { Location: url, ...headers } });
