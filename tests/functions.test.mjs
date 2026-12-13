// Run: node tests/functions.test.mjs   (Node 22+, uses node:sqlite as a stand-in for Cloudflare D1)
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import * as L from '../functions/_lib.js';
import { onRequestPost as hook } from '../functions/api/stripe-webhook.js';
import { onRequestGet as checkout } from '../functions/api/checkout.js';
import { onRequestGet as me } from '../functions/api/me.js';
import { onRequestPost as signup } from '../functions/auth/signup.js';
import { onRequestPost as signin } from '../functions/auth/signin.js';
import { onRequestGet as linkStart } from '../functions/auth/discord.js';
import { onRequestGet as callback } from '../functions/auth/callback.js';
import { onRequestPost as forgot } from '../functions/auth/forgot.js';
import { onRequestPost as reset } from '../functions/auth/reset.js';
import { onRequestGet as admin } from '../functions/api/admin.js';
import { onRequestPost as adminAct } from '../functions/api/admin-action.js';
import { onRequestPost as magic } from '../functions/auth/magic.js';
import { onRequestPost as magicVerify } from '../functions/auth/magic-verify.js';
import { onRequestGet as gStart } from '../functions/auth/google.js';
import { onRequestGet as gBack } from '../functions/auth/google-callback.js';

const assert = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('ok', m); };

// Minimal D1 shim
function d1() {
  const s = new DatabaseSync(':memory:');
  return { prepare(sql) { let args = []; const st = { bind(...a) { args = a; return st; },
    async first() { return s.prepare(sql).get(...args) ?? null; },
    async run() { s.prepare(sql).run(...args); return { success: true }; },
    async all() { return { results: s.prepare(sql).all(...args) }; } }; return st; } };
}
const env = { DB: d1(), STRIPE_WEBHOOK_SECRET: 'whsec_x', GUILD_ID: 'G', TIER1_ROLE_ID: 'R1', TIER2_ROLE_ID: 'R2',
  STRIPE_PRICE_TIER1: 'p1', STRIPE_PRICE_TIER2: 'p2', DISCORD_BOT_TOKEN: 'b', PURCHASES_WEBHOOK_URL: 'https://hook',
  STRIPE_SECRET_KEY: 'sk', SITE_URL: 'https://1indicators.com', SESSION_SECRET: 's3cret', DISCORD_CLIENT_ID: 'cid', DISCORD_CLIENT_SECRET: 'cs' };

// session + signatures
const tok = await L.signSession('s3cret', { uid: '1', exp: Date.now() / 1000 + 60 });
assert((await L.verifySession('s3cret', tok))?.uid === '1', 'session roundtrip');
assert(!(await L.verifySession('other', tok)), 'wrong secret rejected');
assert(!(await L.verifySession('s3cret', tok.slice(0, -2) + 'xx')), 'tampered rejected');
assert(!(await L.verifySession('s3cret', await L.signSession('s3cret', { uid: '1', exp: 1 }))), 'expired rejected');
const payload = JSON.stringify({ type: 'x' }), t = Math.floor(Date.now() / 1000);
const sig = createHmac('sha256', 'whsec_x').update(`${t}.${payload}`).digest('hex');
assert(await L.verifyStripeSignature('whsec_x', payload, `t=${t},v1=${sig}`), 'stripe sig ok');
assert(!(await L.verifyStripeSignature('whsec_x', payload + ' ', `t=${t},v1=${sig}`)), 'stripe sig tampered');
const h = await L.hashPassword('hunter22x');
assert(await L.checkPassword({ pw_hash: h.hash, pw_salt: h.salt }, 'hunter22x'), 'password ok');
assert(!(await L.checkPassword({ pw_hash: h.hash, pw_salt: h.salt }, 'hunter22y')), 'wrong password rejected');

// fetch mock (Stripe + Discord)
let calls = [], customerMeta = {}, subs = [];
globalThis.fetch = async (u, o = {}) => {
  u = String(u); calls.push([o.method || 'GET', u, o.body]);
  let body = { id: 'cus_1', url: 'https://checkout.stripe.com/x', data: [] };
  if (u.includes('/oauth2/token')) body = { access_token: 'at' };
  else if (u.endsWith('/users/@me')) body = { id: 'D1', username: 'jp', global_name: 'JP', avatar: null };
  else if (u.includes('api.stripe.com/v1/customers/cus_1') && (o.method || 'GET') === 'GET') body = { id: 'cus_1', metadata: customerMeta };
  else if (u.includes('api.stripe.com/v1/subscriptions')) body = { data: subs };
  return new Response(JSON.stringify(body), { status: 200 });
};
const form = (path, fields, cookie) => new Request('https://1indicators.com' + path, { method: 'POST', body: new URLSearchParams(fields),
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://1indicators.com', ...(cookie ? { Cookie: cookie } : {}) } });
const sessCookie = res => res.headers.get('Set-Cookie').split(';')[0];

// 1. Join now while signed out -> create account
let r = await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=2'), env });
assert(r.headers.get('Location').startsWith('/account/?mode=signup&tier=2&next='), 'checkout sends new buyers to create an account');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'short', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location').includes('error=weak'), 'short password rejected');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'longenough1', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location') === '/api/checkout?tier=2', 'signup continues to checkout');
const cookie = sessCookie(r);
r = await signup({ request: form('/auth/signup', { email: 'a@x.com', password: 'longenough1' }), env });
assert(r.headers.get('Location').includes('error=exists'), 'duplicate email rejected');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'wrongpass1' }), env });
assert(r.headers.get('Location').includes('error=badlogin'), 'bad login rejected');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'longenough1' }), env });
assert(r.status === 302 && r.headers.get('Location') === '/account/', 'login works');
r = await signup({ request: new Request('https://1indicators.com/auth/signup', { method: 'POST', body: 'email=b@x.com&password=longenough1', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://evil.example' } }), env });
assert(r.status === 403, 'cross-site form post blocked');

// 2. Checkout with account
calls = [];
r = await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=1', { headers: { Cookie: cookie } }), env });
assert(r.headers.get('Location') === 'https://checkout.stripe.com/x', 'checkout redirects to stripe');
const cs = calls.find(x => x[1].includes('checkout/sessions'));
assert(cs && decodeURIComponent(cs[2]).includes('line_items[0][price]=p1') && decodeURIComponent(cs[2]).includes('allow_promotion_codes=true'), 'checkout params incl. promo codes');
const user = await L.getUserByEmail(env, 'a@x.com');
assert(user.stripe_customer === 'cus_1', 'stripe customer saved on account');

// 3. Webhooks before Discord is linked: no role call, alert says not linked
async function send(ev) { const p = JSON.stringify(ev), t = Math.floor(Date.now() / 1000); const s = createHmac('sha256', 'whsec_x').update(`${t}.${p}`).digest('hex'); calls = []; return hook({ request: new Request('https://x/api/stripe-webhook', { method: 'POST', body: p, headers: { 'Stripe-Signature': `t=${t},v1=${s}` } }), env }); }
r = await send({ type: 'checkout.session.completed', data: { object: { mode: 'subscription', client_reference_id: user.id, metadata: { tier: '1' }, customer_details: { name: 'Jordan Paul', email: 'a@x.com' }, custom_fields: [{ key: 'tradingview', text: { value: 'TVNAME' } }] } } });
assert(r.status === 200 && !calls.some(c => c[1].includes('/roles/')), 'no role before Discord linked');
assert(calls.some(c => c[1] === 'https://hook' && c[2].includes('not linked yet') && c[2].includes('TVNAME') && c[2].includes('Jordan Paul')), 'purchase alert posted');
assert((await L.getUser(env, user.id)).first_name === 'Jordan', 'first name saved from checkout');

// 4. Link Discord -> role given because a plan is active
subs = [{ status: 'active', items: { data: [{ price: { id: 'p1' } }] } }];
r = await linkStart({ request: new Request('https://1indicators.com/auth/discord', { headers: { Cookie: cookie } }), env });
const state = new URL(r.headers.get('Location')).searchParams.get('state');
assert(r.headers.get('Location').startsWith('https://discord.com/oauth2/authorize'), 'link goes to Discord');
calls = [];
r = await callback({ request: new Request('https://1indicators.com/auth/callback?code=c&state=' + state, { headers: { Cookie: cookie + '; oneind_oauth=' + state } }), env });
assert(r.headers.get('Location') === '/account/?linked=1', 'link callback ok');
assert(calls.some(c => c[0] === 'PUT' && c[1].endsWith('/guilds/G/members/D1/roles/R1')), 'tier 1 role given on link');
assert(calls.some(c => c[1].includes('/v1/customers/cus_1') && decodeURIComponent(c[2] || '').includes('metadata[discord_id]=D1')), 'discord id saved on stripe customer');
const meRes = await (await me({ request: new Request('https://1indicators.com/api/me', { headers: { Cookie: cookie } }), env })).json();
assert(meRes.user.discord.id === 'D1' && meRes.plan.tier === 1 && meRes.user.firstName === 'Jordan', '/api/me shows Discord + plan + first name');

// 5. Later subscription events use the linked Discord
customerMeta = { discord_id: 'D1' };
await send({ type: 'customer.subscription.updated', data: { object: { customer: 'cus_1', status: 'active', metadata: {}, items: { data: [{ price: { id: 'p2' } }] } } } });
assert(calls.some(c => c[0] === 'PUT' && c[1].endsWith('/roles/R2')), 'upgrade gives tier 2');
await send({ type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1', status: 'canceled', metadata: {}, items: { data: [{ price: { id: 'p2' } }] } } } });
assert(calls.filter(c => c[0] === 'DELETE' && c[1].includes('/roles/')).length === 2, 'cancel removes both roles');
const bad = await hook({ request: new Request('https://x', { method: 'POST', body: '{}', headers: { 'Stripe-Signature': 't=1,v1=00' } }), env });
assert(bad.status === 400, 'unsigned webhook rejected');

// 6. Forgot password
r = await forgot({ request: form('/auth/forgot', { email: 'a@x.com' }), env });
assert(r.headers.get('Location').includes('error=nomail'), 'forgot says email not set up when no Resend key');
env.RESEND_API_KEY = 're_test';
calls = [];
r = await forgot({ request: form('/auth/forgot', { email: 'nobody@x.com' }), env });
assert(r.headers.get('Location').startsWith('/account/?mode=signin&sent=1') && !calls.some(c => c[1].includes('resend')), 'unknown email: same answer, no email sent');
calls = [];
r = await forgot({ request: form('/auth/forgot', { email: 'A@x.com ' }), env });
const mail = calls.find(c => c[1] === 'https://api.resend.com/emails');
assert(r.headers.get('Location').includes('sent=1') && mail && JSON.parse(mail[2]).to[0] === 'a@x.com' && JSON.parse(mail[2]).html.includes('Hey Jordan'), 'reset email sent');
const token = JSON.parse(mail[2]).text.match(/token=([\w-]+)/)[1];
calls = [];
await forgot({ request: form('/auth/forgot', { email: 'a@x.com' }), env });
assert(!calls.some(c => c[1].includes('resend')), 'second request within a minute sends nothing');
r = await reset({ request: form('/auth/reset', { token, password: 'short' }), env });
assert(r.headers.get('Location').includes('error=weak'), 'reset rejects short password');
r = await reset({ request: form('/auth/reset', { token: 'wrong', password: 'brandnew99' }), env });
assert(r.headers.get('Location').includes('error=badtoken'), 'reset rejects a bad link');
r = await reset({ request: form('/auth/reset', { token, password: 'brandnew99' }), env });
assert(r.headers.get('Location') === '/account/?reset=1' && r.headers.get('Set-Cookie'), 'reset sets password and logs in');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'brandnew99' }), env });
assert(r.headers.get('Location') === '/account/', 'new password works');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'longenough1' }), env });
assert(r.headers.get('Location').includes('badlogin'), 'old password no longer works');
r = await reset({ request: form('/auth/reset', { token, password: 'another999' }), env });
assert(r.headers.get('Location').includes('error=badtoken'), 'reset link only works once');

// 7. Admin dashboard
const now = Math.floor(Date.now() / 1000);
const adminReq = () => admin({ request: new Request('https://1indicators.com/api/admin', { headers: { Cookie: cookie } }), env });
r = await admin({ request: new Request('https://1indicators.com/api/admin'), env });
assert(r.status === 401, 'admin needs login');
r = await adminReq();
assert(r.status === 403, 'admin blocked for non-admin accounts');
env.ADMIN_EMAILS = 'boss@x.com, A@X.com';
subs = [
  { status: 'active', cancel_at_period_end: false, items: { data: [{ price: { id: 'p2', unit_amount: 8999 }, quantity: 1 }] } },
  { status: 'active', cancel_at_period_end: true, items: { data: [{ price: { id: 'p1', unit_amount: 4999 }, quantity: 1 }] } },
  { status: 'canceled', ended_at: now - 86400, items: { data: [{ price: { id: 'p1', unit_amount: 4999 } }] } },
];
const invoices = [
  { amount_paid: 4499, currency: 'usd', customer: 'cus_1', customer_name: 'Jordan Paul', customer_email: 'a@x.com', billing_reason: 'subscription_create', status_transitions: { paid_at: now - 3600 }, lines: { data: [{ pricing: { price_details: { price: 'p2' } } }] }, discounts: [{ promotion_code: { code: 'MIKE20' } }] },
  { amount_paid: 4999, currency: 'usd', customer: 'cus_9', customer_name: 'Old Buyer', billing_reason: 'subscription_cycle', status_transitions: { paid_at: now - 200 * 86400 }, lines: { data: [{ price: { id: 'p1' } }] }, discounts: [] },
];
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => String(u).includes('/v1/invoices') ? new Response(JSON.stringify({ data: invoices })) : realFetch(u, o);
r = await adminReq();
const A = await r.json();
globalThis.fetch = realFetch;
assert(r.status === 200 && A.mode === 'test', 'admin allowed for listed email');
assert(A.members.tier2 === 1 && A.members.tier1 === 1 && A.members.cancelling === 1 && A.members.cancelled30 === 1 && A.members.mrr === 8999, 'member counts and MRR');
assert(A.revenue.last30 === 4499 && A.revenue.allTime === 9498 && A.revenue.months.length === 6, 'revenue totals');
assert(A.sales[0].name === 'Jordan Paul' && A.sales[0].tier === 2 && A.sales[0].promo === 'MIKE20' && A.sales[0].discord === 'jp' && A.sales[0].kind === 'new', 'sale row details');
assert(A.accounts.total === 1 && A.accounts.paid === 1 && A.accounts.discordLinked === 1, 'account counts');
const me2 = await (await me({ request: new Request('https://1indicators.com/api/me', { headers: { Cookie: cookie } }), env })).json();
assert(me2.user.admin === true, '/api/me flags the admin');

// 8. Admin actions
const act = (body, origin = 'https://1indicators.com', ck = cookie) => adminAct({ request: new Request('https://1indicators.com/api/admin-action', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: ck } }), env });
r = await act({ action: 'cancel_now', sub: 'sub_1' }, 'https://evil.example');
assert(r.status === 403, 'admin action blocked cross-site');
r = await act({ action: 'cancel_now', sub: 'sub_1' }, 'https://1indicators.com', '');
assert(r.status === 403, 'admin action blocked when logged out');
calls = [];
r = await act({ action: 'cancel_now', sub: 'sub_1' });
assert((await r.json()).ok && calls.some(c => c[0] === 'DELETE' && c[1].endsWith('/v1/subscriptions/sub_1')), 'cancel now');
calls = [];
await act({ action: 'cancel_end', sub: 'sub_1' });
assert(calls.some(c => c[0] === 'POST' && c[1].endsWith('/subscriptions/sub_1') && c[2].includes('cancel_at_period_end=true')), 'cancel at period end');
calls = [];
await act({ action: 'resume', sub: 'sub_1' });
assert(calls.some(c => c[2] && c[2].includes('cancel_at_period_end=false')), 'undo cancel');
globalThis.fetch = async (u, o = {}) => {
  u = String(u); calls.push([o.method || 'GET', u, o.body]);
  let body = { id: 'x', amount: 4499 };
  if (u.includes('/v1/subscriptions/sub_1') && (o.method || 'GET') === 'GET') body = { id: 'sub_1', status: 'active', items: { data: [{ id: 'si_1', price: { id: 'p1' } }] } };
  if (u.includes('invoice_payments?invoice=')) body = { data: [{ payment: { type: 'payment_intent', payment_intent: 'pi_9' } }] };
  return new Response(JSON.stringify(body));
};
calls = [];
await act({ action: 'switch', sub: 'sub_1', tier: 2 });
const sw = calls.find(c => c[0] === 'POST' && c[1].endsWith('/subscriptions/sub_1'));
assert(sw && decodeURIComponent(sw[2]).includes('items[0][id]=si_1') && decodeURIComponent(sw[2]).includes('items[0][price]=p2'), 'switch tier');
calls = [];
r = await act({ action: 'refund', invoice: 'in_1' });
const rf = calls.find(c => c[1].endsWith('/v1/refunds'));
assert((await r.json()).message === 'Refunded $44.99.' && rf && rf[2].includes('payment_intent=pi_9'), 'refund');
calls = [];
await act({ action: 'sync_role', sub: 'sub_1', discordId: '123456' });
assert(calls.some(c => c[0] === 'PUT' && c[1].endsWith('/members/123456/roles/R1')), 're-sync role');
globalThis.fetch = realFetch;
calls = [];
r = await act({ action: 'unlink', userId: user.id });
assert((await r.json()).ok && !(await L.getUser(env, user.id)).discord_id && calls.filter(c => c[0] === 'DELETE').length === 2, 'unlink Discord');
r = await act({ action: 'nope' });
assert(r.status === 400, 'unknown action rejected');

// 9. Login link (any email)
calls = [];
r = await magic({ request: form('/auth/magic', { email: 'New@Yahoo.com', next: '/api/checkout?tier=1' }), env });
const ml = calls.find(c => c[1] === 'https://api.resend.com/emails');
assert(r.headers.get('Location').startsWith('/account/?mode=link&linksent=1') && ml && JSON.parse(ml[2]).to[0] === 'new@yahoo.com', 'login link emailed');
const mtoken = JSON.parse(ml[2]).text.match(/token=([\w-]+)/)[1];
r = await magicVerify({ request: form('/auth/magic-verify', { token: mtoken }), env });
assert(r.headers.get('Location') === '/api/checkout?tier=1' && r.headers.get('Set-Cookie'), 'login link signs in and continues to checkout');
const nu = await L.getUserByEmail(env, 'new@yahoo.com');
assert(nu && nu.pw_hash === '!', 'login link made a new account with no password');
r = await signin({ request: form('/auth/signin', { email: 'new@yahoo.com', password: '!' }), env });
assert(r.headers.get('Location').includes('badlogin'), 'password-less account cannot log in with a password');
r = await magicVerify({ request: form('/auth/magic-verify', { token: mtoken }), env });
assert(r.headers.get('Location').includes('error=badlink'), 'login link works once');

// 10. Continue with Google
r = await gStart({ request: new Request('https://1indicators.com/auth/google?next=/api/checkout?tier=2'), env });
assert(r.headers.get('Location').includes('error=nogoogle'), 'Google off until configured');
env.GOOGLE_CLIENT_ID = 'gid'; env.GOOGLE_CLIENT_SECRET = 'gsec';
r = await gStart({ request: new Request('https://1indicators.com/auth/google?next=' + encodeURIComponent('/api/checkout?tier=2')), env });
const gs = new URL(r.headers.get('Location')).searchParams.get('state');
assert(r.headers.get('Location').startsWith('https://accounts.google.com/o/oauth2/v2/auth') && gs, 'Google start redirects');
const gCookies = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
let gEmail = { email: 'Jordan@Gmail.com', email_verified: true, given_name: 'Jordan' };
globalThis.fetch = async (u, o = {}) => {
  u = String(u); calls.push([o.method || 'GET', u, o.body]);
  if (u.includes('oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'g' }));
  if (u.includes('openidconnect.googleapis.com')) return new Response(JSON.stringify(gEmail));
  return realFetch(u, o);
};
r = await gBack({ request: new Request('https://1indicators.com/auth/google-callback?code=c&state=' + gs, { headers: { Cookie: gCookies } }), env });
assert(r.headers.get('Location') === '/api/checkout?tier=2', 'Google sign-in continues to checkout');
assert((await L.getUserByEmail(env, 'jordan@gmail.com'))?.first_name === 'Jordan', 'Google makes account with first name');
r = await gBack({ request: new Request('https://1indicators.com/auth/google-callback?code=c&state=wrong', { headers: { Cookie: gCookies } }), env });
assert(r.headers.get('Location').includes('error=google'), 'Google state checked');
gEmail = { email: 'a@x.com', email_verified: false };
r = await gBack({ request: new Request('https://1indicators.com/auth/google-callback?code=c&state=' + gs, { headers: { Cookie: gCookies } }), env });
assert(r.headers.get('Location').includes('error=google'), 'unverified Google email rejected');
gEmail = { email: 'a@x.com', email_verified: true, given_name: 'Zed' };
r = await gBack({ request: new Request('https://1indicators.com/auth/google-callback?code=c&state=' + gs, { headers: { Cookie: gCookies } }), env });
assert(r.status === 302 && r.headers.get('Set-Cookie') && (await L.getUser(env, user.id)).first_name === 'Jordan' && (await L.getUserByEmail(env, 'a@x.com')).id === user.id, 'Google logs into existing account, keeps its name');
globalThis.fetch = realFetch;
