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
import { onRequestPost as makeCode } from '../functions/api/referral.js';
import { onRequestPost as bankAct } from '../functions/api/bank.js';
import { onRequestPost as profile } from '../functions/api/profile.js';
import { onRequestPost as agree, onRequestGet as agreeState } from '../functions/api/agree.js';
import * as REF from '../functions/_referrals.js';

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
  STRIPE_SECRET_KEY: 'sk', SITE_URL: 'https://1indicators.com', SESSION_SECRET: 's3cret', BANK_OPEN: '1', DISCORD_CLIENT_ID: 'cid', DISCORD_CLIENT_SECRET: 'cs' };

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
assert(r.headers.get('Location').startsWith('/account/?mode=signup&tier=2&next=' + encodeURIComponent('/checkout/?tier=2')), 'checkout sends new buyers to create an account, then the review step');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'short', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location').includes('error=weak'), 'short password rejected');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'longenough1', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location').includes('error=name'), 'sign-up needs first and last name');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'longenough1', first_name: 'Jordan', last_name: 'Paul', username: 'a b', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location').includes('error=username'), 'sign-up needs a valid username');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'longenough1', first_name: 'Jordan', last_name: 'Paul', username: 'Discord_Mod', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location').includes('error=usertaken'), 'reserved usernames refused');
r = await signup({ request: form('/auth/signup', { email: 'A@x.com', password: 'longenough1', first_name: ' Jordan ', last_name: 'Paul', username: 'JordanP', next: '/api/checkout?tier=2' }), env });
assert(r.headers.get('Location') === '/api/checkout?tier=2', 'signup continues to checkout');
const cookie = sessCookie(r);
assert((await L.getUserByEmail(env, 'a@x.com')).first_name === 'Jordan' && (await L.getUserByEmail(env, 'a@x.com')).last_name === 'Paul', 'name saved at sign-up');
r = await signup({ request: form('/auth/signup', { email: 'a@x.com', password: 'longenough1', first_name: 'A', last_name: 'B', username: 'someoneelse' }), env });
assert(r.headers.get('Location').includes('error=exists'), 'duplicate email rejected');
r = await signup({ request: form('/auth/signup', { email: 'z@x.com', password: 'longenough1', first_name: 'A', last_name: 'B', username: 'jordanp' }), env });
assert(r.headers.get('Location').includes('error=usertaken'), 'usernames are unique (any case)');
r = await signin({ request: form('/auth/signin', { email: 'JordanP', password: 'longenough1' }), env });
assert(r.status === 302 && r.headers.get('Location') === '/go', 'log in with username works');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'wrongpass1' }), env });
assert(r.headers.get('Location').includes('error=badlogin'), 'bad login rejected');
r = await signin({ request: form('/auth/signin', { email: 'a@x.com', password: 'longenough1' }), env });
assert(r.status === 302 && r.headers.get('Location') === '/go', 'login works');
r = await signup({ request: new Request('https://1indicators.com/auth/signup', { method: 'POST', body: 'email=b@x.com&password=longenough1', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: 'https://evil.example' } }), env });
assert(r.status === 403, 'cross-site form post blocked');

// 2. Checkout with account
calls = [];
r = await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=1', { headers: { Cookie: cookie } }), env });
assert(r.headers.get('Location') === '/checkout/?tier=1' && !calls.some(x => x[1].includes('checkout/sessions')), 'no payment page before the legal boxes are ticked');
r = await agree({ request: form('/api/agree', { tier: '1', terms: 'yes', risk: 'yes' }, cookie), env });
assert(r.headers.get('Location') === '/checkout/?tier=1&error=boxes', 'a missing box sends them back');
assert((await (await agreeState({ request: new Request('https://1indicators.com/api/agree', { headers: { Cookie: cookie } }), env })).json()).agreed === false, 'not recorded with a box missing');
r = await agree({ request: form('/api/agree', { tier: '1', terms: 'yes', risk: 'yes', billing: 'yes' }), env });
assert(r.headers.get('Location').startsWith('/account/?mode=signup&tier=1'), 'agreeing needs an account first');
r = await agree({ request: form('/api/agree', { tier: '1', terms: 'yes', risk: 'yes', billing: 'yes' }, cookie), env });
assert(r.headers.get('Location') === '/api/checkout?tier=1', 'all boxes ticked -> on to payment');
const agr = await env.DB.prepare('SELECT * FROM agreements').first();
assert(agr && agr.version === L.TERMS_VERSION && agr.tier === 1 && agr.at > 0, 'agreement saved with version and time');
// Waitlist on (default): the card is saved (setup mode), no subscription
calls = [];
r = await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=1', { headers: { Cookie: cookie } }), env });
const ws = calls.find(x => x[1].includes('checkout/sessions'));
assert(ws && decodeURIComponent(ws[2]).includes('mode=setup') && !decodeURIComponent(ws[2]).includes('line_items'), 'waitlist saves the card, no charge');
assert(await env.DB.prepare("SELECT * FROM waitlist WHERE status = 'card'").first(), 'waitlist row made');
await env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)').run();
await env.DB.prepare("INSERT INTO settings (k, v) VALUES ('waitlist_on', ?)").bind('"0"').run();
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
assert(r.headers.get('Location') === '/go', 'new password works');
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
assert(A.revenue.last30 === 4499 && A.revenue.allTime === 9498 && A.revenue.months.length === 12, 'revenue totals');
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
assert(r.headers.get('Location') === '/account/?finish=1&next=%2Fapi%2Fcheckout%3Ftier%3D1' && r.headers.get('Set-Cookie'), 'login link signs in, asks for a name, then continues to checkout');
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
let gEmail = { email: 'Jordan@Gmail.com', email_verified: true, given_name: 'Jordan', family_name: 'Lee' };
globalThis.fetch = async (u, o = {}) => {
  u = String(u); calls.push([o.method || 'GET', u, o.body]);
  if (u.includes('oauth2.googleapis.com/token')) return new Response(JSON.stringify({ access_token: 'g' }));
  if (u.includes('openidconnect.googleapis.com')) return new Response(JSON.stringify(gEmail));
  return realFetch(u, o);
};
r = await gBack({ request: new Request('https://1indicators.com/auth/google-callback?code=c&state=' + gs, { headers: { Cookie: gCookies } }), env });
assert(r.headers.get('Location') === '/account/?finish=1&next=%2Fapi%2Fcheckout%3Ftier%3D2', 'Google sign-in (full name from Google) still asks for a username, then checkout');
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

// 11. Member referral codes
{
  const S = { subs: [], promos: {}, coupons: 0, txns: [], deactivated: [] };
  let refCalls = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); const m = o.method || 'GET'; refCalls.push([m, u, o.body, o.headers || {}]);
    const out = b => new Response(JSON.stringify(b));
    if (u.includes('/v1/subscriptions')) return out({ data: S.subs });
    if (u.includes('/v1/coupons') && m === 'POST') { S.coupons++; return out({ id: 'coup_R' }); }
    if (u.includes('/v1/promotion_codes') && m === 'GET') { const c = new URL(u).searchParams.get('code'); return out({ data: S.promos[c] ? [S.promos[c]] : [] }); }
    if (/\/v1\/promotion_codes\/promo_/.test(u)) { if ((o.body || '').includes('active=false')) S.deactivated.push(u); return out({}); }
    if (u.includes('/v1/promotion_codes') && m === 'POST') { const code = new URLSearchParams(o.body).get('code'); return out({ id: 'promo_' + code }); }
    if (u.includes('/balance_transactions')) { S.txns.push([u, new URLSearchParams(o.body).get('amount'), (o.headers || {})['Idempotency-Key']]); return out({ id: 'cbtxn' }); }
    if (/\/v1\/customers\/cus_\w+$/.test(u) && m === 'GET') return out({ id: 'cus_1', balance: -1440, metadata: {} });
    if (u.includes('checkout/sessions')) return out({ url: 'https://checkout.stripe.com/x' });
    return out({ data: [] });
  };
  const owner = await L.getUserByEmail(env, 'a@x.com');            // referrer, Stripe customer cus_1
  const buyer = await L.getUserByEmail(env, 'new@yahoo.com');       // buyer
  await L.updateUser(env, buyer.id, { stripe_customer: 'cus_2' });
  const ownerCookie = 'oneind_session=' + encodeURIComponent(await L.signSession('s3cret', { uid: owner.id, exp: Date.now() / 1000 + 600 }));
  const buyerCookie = 'oneind_session=' + encodeURIComponent(await L.signSession('s3cret', { uid: buyer.id, exp: Date.now() / 1000 + 600 }));
  const mk = (code, ck) => makeCode({ request: form('/api/referral', { code }, ck), env });

  r = await mk('jp20', ownerCookie);
  assert(r.headers.get('Location').includes('referror=members'), 'only paying members can make a code');
  S.subs = [{ status: 'active', items: { data: [{ price: { id: 'p2' } }] } }];
  r = await mk('j p', ownerCookie);
  assert(r.headers.get('Location').includes('referror=format'), 'bad code format rejected');
  S.promos.MIKE20 = { id: 'promo_M', code: 'MIKE20', active: true };
  r = await mk('mike20', ownerCookie);
  assert(r.headers.get('Location').includes('referror=taken'), 'code already in Stripe rejected');
  r = await mk('jp20', ownerCookie);
  assert(r.headers.get('Location').includes('refmade=1'), 'member makes a code');
  const promoPost = refCalls.find(c => c[0] === 'POST' && c[1].endsWith('/v1/promotion_codes'));
  const pb = decodeURIComponent(promoPost[2]);
  assert(pb.includes('code=JP20') && pb.includes('promotion[coupon]=coup_R') && pb.includes('restrictions[first_time_transaction]=true'), 'Stripe promo: uppercase, shared coupon, first-time buyers only');
  assert((await REF.codeOf(env, owner.id)).promo_id === 'promo_JP20', 'code saved');
  r = await mk('other1', ownerCookie);
  assert(r.headers.get('Location').includes('referror=have'), 'one code per member');
  r = await mk('jp20', buyerCookie);
  assert(r.headers.get('Location').includes('referror=taken'), 'someone else cannot take the same code');
  assert(S.coupons === 1, 'coupon made once and reused');

  // Share link fills the code in at checkout; your own code does not apply to you
  S.subs = [];
  for (const c of [buyerCookie, ownerCookie]) await agree({ request: form('/api/agree', { tier: '2', terms: 'yes', risk: 'yes', billing: 'yes' }, c), env });
  r = await agree({ request: form('/api/agree', { tier: '2', code: 'jp20', terms: 'yes', risk: 'yes', billing: 'yes' }, buyerCookie), env });
  assert(r.headers.get('Location') === '/api/checkout?tier=2&code=JP20', 'code survives the review step');
  refCalls = [];
  await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=2&code=jp20', { headers: { Cookie: buyerCookie } }), env });
  let cs2 = decodeURIComponent(refCalls.find(c => c[1].includes('checkout/sessions'))[2]);
  assert(cs2.includes('discounts[0][promotion_code]=promo_JP20') && !cs2.includes('allow_promotion_codes'), 'share link applies the code at checkout');
  refCalls = [];
  await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=2', { headers: { Cookie: buyerCookie + '; oneind_ref=JP20' } }), env });
  cs2 = decodeURIComponent(refCalls.find(c => c[1].includes('checkout/sessions'))[2]);
  assert(cs2.includes('promotion_code]=promo_JP20'), 'code remembered from the pricing page cookie');
  refCalls = [];
  await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=2&code=JP20', { headers: { Cookie: ownerCookie } }), env });
  cs2 = decodeURIComponent(refCalls.find(c => c[1].includes('checkout/sessions'))[2]);
  assert(!cs2.includes('promotion_code]') && cs2.includes('allow_promotion_codes=true'), 'own code not applied to yourself');
  r = await checkout({ request: new Request('https://1indicators.com/api/checkout?tier=1&code=JP20'), env });
  assert(decodeURIComponent(r.headers.get('Location')).includes('/checkout/?tier=1&code=JP20'), 'code survives the sign-up step');

  // Payments: 20% of the first, 10% after
  const paid = (id, cust, amt, reason, promo) => ({ type: 'invoice.paid', data: { object: { id, customer: cust, amount_paid: amt, billing_reason: reason, status_transitions: { paid_at: Math.floor(Date.now() / 1000) }, discounts: promo ? [{ promotion_code: promo }] : [] } } });
  await send(paid('in_a', 'cus_2', 7199, 'subscription_create', 'promo_JP20'));
  const c1 = await (await L.db(env)).prepare('SELECT * FROM commissions WHERE invoice_id = ?').bind('in_a').first();
  assert(c1 && c1.rate === 20 && c1.amount_cents === 1440 && c1.referrer_uid === owner.id && c1.status === 'pending', 'first payment earns 20% ($14.40 on $71.99)');
  await send(paid('in_a', 'cus_2', 7199, 'subscription_create', 'promo_JP20'));
  await send(paid('in_b', 'cus_2', 8999, 'subscription_cycle', null));
  const all = (await (await L.db(env)).prepare('SELECT * FROM commissions ORDER BY created, invoice_id').bind().all()).results;
  assert(all.length === 2 && all.find(x => x.invoice_id === 'in_b').amount_cents === 900 && all.find(x => x.invoice_id === 'in_b').rate === 10, 'later months earn 10%, repeats not double-counted');
  await send(paid('in_self', 'cus_1', 7199, 'subscription_create', 'promo_JP20'));
  assert(!(await (await L.db(env)).prepare('SELECT 1 AS x FROM commissions WHERE invoice_id = ?').bind('in_self').first()), 'using your own code earns nothing');
  assert(S.txns.length === 0, 'nothing credited during the hold');

  // Refunds shrink earnings
  await send({ type: 'charge.refunded', data: { object: { invoice: 'in_b', amount: 8999, amount_refunded: 4500 } } });
  const rb = await (await L.db(env)).prepare('SELECT * FROM commissions WHERE invoice_id = ?').bind('in_b').first();
  assert(rb.reversed_cents === 450 && rb.status === 'pending', 'half refund halves the earning');

  // Member bank: held 30 days, then ready to use on the bill or withdraw
  let B = await REF.bank(env, owner.id);
  assert(B.available === 0 && B.onHold === 1890 && B.earned === 1890 && B.upcoming.length === 2, 'bank: everything on hold for 30 days');
  const bk = (body, ck = ownerCookie) => bankAct({ request: new Request('https://1indicators.com/api/bank', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: 'https://1indicators.com', Cookie: ck } }), env });
  r = await bk({ action: 'withdraw', method: 'PayPal: me@x.com' });
  assert(r.status === 400, 'cannot withdraw money still on hold');
  await (await L.db(env)).prepare('UPDATE commissions SET available_at = 0 WHERE invoice_id = ?').bind('in_a').run();
  B = await REF.bank(env, owner.id);
  assert(B.available === 1440 && B.onHold === 450, 'cleared after the hold');
  r = await bk({ action: 'withdraw', method: 'x' });
  assert(r.status === 400, 'withdraw needs where to send it');
  r = await bk({ action: 'withdraw', cents: 500, method: 'PayPal: me@x.com' });
  assert(r.status === 400, '$10 minimum withdrawal');
  r = await bk({ action: 'withdraw', cents: 1000, method: 'PayPal: me@x.com' });
  assert((await r.json()).ok && (await REF.bank(env, owner.id)).available === 440 && (await REF.bank(env, owner.id)).requested === 1000, 'withdrawal requested, held out of the bank');
  r = await bk({ action: 'credit', cents: 9999 });
  assert(r.status === 400, 'cannot use more than is ready');
  r = await bk({ action: 'credit' });
  assert((await r.json()).ok && S.txns.length === 1 && S.txns[0][1] === '-440' && S.txns[0][0].includes('/customers/cus_1/'), 'use on membership: Stripe credit for the rest');
  assert((await REF.bank(env, owner.id)).available === 0, 'bank empty after using it');
  r = await bankAct({ request: new Request('https://1indicators.com/api/bank', { method: 'POST', body: '{"action":"credit"}', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example', Cookie: ownerCookie } }), env });
  assert(r.status === 403, 'bank blocked cross-site');
  const wr = await REF.withdrawRequests(env);
  assert(wr.length === 1 && wr[0].method === 'PayPal: me@x.com', 'admin sees the withdrawal request');
  r = await act({ action: 'withdraw_paid', id: wr[0].id });
  assert((await r.json()).ok && (await REF.bank(env, owner.id)).withdrawn === 1000 && !(await REF.withdrawRequests(env)).length, 'admin marks it paid');
  r = await act({ action: 'withdraw_paid', id: wr[0].id });
  assert(r.status === 400, 'cannot mark paid twice');
  await send({ type: 'charge.refunded', data: { object: { invoice: 'in_a', amount: 7199, amount_refunded: 7199 } } });
  assert((await REF.bank(env, owner.id)).available === -1440, 'refund after spending leaves the bank below zero');

  // Account page numbers
  S.subs = [{ status: 'active', items: { data: [{ price: { id: 'p2' }, current_period_end: 1 }] } }];
  const mr = await (await me({ request: new Request('https://1indicators.com/api/me', { headers: { Cookie: ownerCookie } }), env })).json();
  assert(mr.referral.code.code === 'JP20' && mr.referral.code.referred === 1 && mr.referral.bank.earned === 450 && mr.referral.bank.history.length >= 4 && mr.referral.rates.later === 10, '/api/me shows the code and bank');

  // Membership ends -> code off; admin can give MIKE20 to an account
  S.subs = [];
  await send({ type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1', status: 'canceled', metadata: {}, items: { data: [{ price: { id: 'p2' } }] } } } });
  assert(S.deactivated.some(u => u.endsWith('/promo_JP20')) && !(await REF.codeOf(env, owner.id)).active, 'code switched off when the member stops paying');
  r = await act({ action: 'assign_code', code: 'mike20', email: 'nobody@x.com' });
  assert(r.status === 400, 'assign needs a site account');
  r = await act({ action: 'assign_code', code: 'mike20', email: 'new@yahoo.com' });
  assert((await r.json()).ok && (await REF.codeOf(env, buyer.id)).promo_id === 'promo_M', 'admin gives existing MIKE20 to a member');
  const L2 = await REF.adminList(env);
  assert(L2.length === 2 && L2.find(x => x.code === 'JP20').earned === 450 && L2.find(x => x.code === 'JP20').paidOut === 1440, 'admin list of codes');
  // Sample data (test mode)
  r = await act({ action: 'sample_fill', email: 'jordan@gmail.com' });
  const jg = await L.getUserByEmail(env, 'jordan@gmail.com');
  const sb = await REF.bank(env, jg.id);
  assert((await r.json()).ok && sb.available > 0 && sb.onHold > 0 && (await REF.summary(env, jg)).code.demo, 'sample fill gives ready + on-hold money');
  await act({ action: 'sample_fill', email: 'jordan@gmail.com' });
  assert((await REF.bank(env, jg.id)).earned === sb.earned, 'sample fill twice does not double');
  await act({ action: 'sample_clear', email: 'jordan@gmail.com' });
  assert((await REF.bank(env, jg.id)).earned === 0 && !(await REF.codeOf(env, jg.id)), 'sample clear');
  env.STRIPE_SECRET_KEY = 'sk_live_x';
  r = await act({ action: 'sample_fill', email: 'jordan@gmail.com' });
  assert(r.status === 400, 'no sample data in live mode');
  env.STRIPE_SECRET_KEY = 'sk';
  globalThis.fetch = realFetch;
}

// 12. Name on accounts made without one (login link)
{
  const nu2 = await L.getUserByEmail(env, 'new@yahoo.com');
  const ck = 'oneind_session=' + encodeURIComponent(await L.signSession('s3cret', { uid: nu2.id, exp: Date.now() / 1000 + 600 }));
  let r2 = await profile({ request: form('/api/profile', { first_name: 'Sam', last_name: '' }, ck), env });
  assert(r2.headers.get('Location').includes('error=name'), 'profile needs both names');
  r2 = await profile({ request: form('/api/profile', { first_name: 'Sam', last_name: 'Member' }, ck), env });
  assert(r2.headers.get('Location').includes('error=username'), 'profile needs a username too');
  r2 = await profile({ request: form('/api/profile', { first_name: 'Sam', last_name: 'Member', username: 'sammy' }, ck), env });
  const m2 = await (await me({ request: new Request('https://1indicators.com/api/me', { headers: { Cookie: ck } }), env })).json();
  assert(r2.headers.get('Location') === '/account/?named=1' && m2.user.firstName === 'Sam' && m2.user.lastName === 'Member' && m2.user.username === 'sammy', 'name and username saved from account page');
}

// 13. Access given by the admin, Discord-role access, top menu
{
  const { onRequestGet: whoami } = await import('../functions/api/whoami.js');
  const AX = await import('../functions/_access.js');
  let roleCalls = [], memberRoles = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); roleCalls.push([o.method || 'GET', u]);
    if (u.includes('/guilds/G/members/') && (o.method || 'GET') === 'GET') return new Response(JSON.stringify({ roles: memberRoles }));
    if (u.includes('/v1/subscriptions')) return new Response(JSON.stringify({ data: [] }));
    return new Response(JSON.stringify({ data: [] }));
  };
  const sam = await L.getUserByEmail(env, 'new@yahoo.com');
  const ck = 'oneind_session=' + encodeURIComponent(await L.signSession('s3cret', { uid: sam.id, exp: Date.now() / 1000 + 600 }));
  assert((await AX.accessFor(env, sam)).tier === 0, 'no access without a plan, grant or role');
  let r3 = await act({ action: 'grant', email: 'nobody@x.com', tier: 2 });
  assert(r3.status === 400, 'grant needs a site account');
  await L.updateUser(env, sam.id, { discord_id: 'D77' });
  roleCalls = [];
  r3 = await act({ action: 'grant', email: 'new@yahoo.com', tier: 2, note: 'giveaway' });
  assert((await r3.json()).ok && roleCalls.some(c => c[0] === 'PUT' && c[1].endsWith('/members/D77/roles/R2')), 'admin gives Tier 2 and the Discord role');
  const sam2 = await L.getUserByEmail(env, 'new@yahoo.com');
  assert((await AX.accessFor(env, sam2)).tier === 2 && (await AX.accessFor(env, sam2)).source === 'admin', 'given access counts for the members area');
  const m3 = await (await me({ request: new Request('https://1indicators.com/api/me', { headers: { Cookie: ck } }), env })).json();
  assert(m3.access.tier === 2 && m3.referral && m3.referral.rates, '/api/me: access + bank for a given member');
  roleCalls = [];
  r3 = await act({ action: 'grant', email: 'new@yahoo.com', tier: 0 });
  assert((await r3.json()).ok && roleCalls.filter(c => c[0] === 'DELETE' && c[1].includes('/members/D77/roles/')).length === 2, 'removing given access removes the role');
  memberRoles = ['1581429307136417974'];
  assert((await AX.accessFor(env, await L.getUserByEmail(env, 'new@yahoo.com'))).tier === 1, 'Whop/Server Shop buyers get in by their Discord role');
  memberRoles = ['1524670145463582730'];
  assert((await AX.accessFor(env, await L.getUserByEmail(env, 'new@yahoo.com'))).source === 'discord', 'Tier 2 Discord role counts');
  const w = await (await whoami({ request: new Request('https://1indicators.com/api/whoami', { headers: { Cookie: ck } }), env })).json();
  assert(w.signedIn && w.firstName === 'Sam', 'top menu shows the name');
  const w2 = await (await whoami({ request: new Request('https://1indicators.com/api/whoami'), env })).json();
  assert(!w2.signedIn, 'top menu signed out');
  globalThis.fetch = realFetch;
}

// 14. Dashboard feeds (digest, inputs, audio, alerts) and code change/delete
{
  const { onRequestGet: dailyApi } = await import('../functions/api/daily.js');
  const { onRequestGet: alertsApi } = await import('../functions/api/alerts.js');
  const { webcrypto } = await import('node:crypto');
  const keyRaw = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const b64u = u => Buffer.from(u).toString('base64url');
  const k = await webcrypto.subtle.importKey('raw', keyRaw, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify({ date: '2026-12-14', block: 'DATE,2026-12-14\nL1,7042' }))));
  const enc = JSON.stringify({ v: 1, iv: b64u(iv), ct: b64u(ct) });
  const discordMsgs = {
    '1528697996651401258': [{ timestamp: '2026-12-11T22:43:00Z', content: `📋 **One-tap inputs:** [Copy today's inputs](<https://jpeezy4197.github.io/copy-inputs/#k=${b64u(keyRaw)}>)`, attachments: [{ filename: '1DAILY_DIGEST_December-14-2026.pdf', url: 'https://cdn.discordapp.com/x.pdf' }] }],
    '1515934075368636497': [{ timestamp: '2026-12-12T00:01:00Z', content: 'hi', attachments: [] }, { timestamp: '2026-12-11T23:59:00Z', content: '', attachments: [{ filename: 'market-overview-2026-12-11.mp3', url: 'https://cdn.discordapp.com/a.mp3' }] }],
    '1570865451708186634': [{ timestamp: '2026-12-11T20:52:06Z', content: '', embeds: [{ description: '**YM1!** · 🟢⬆️ FBD sweep · 49065' }] }, { timestamp: '2026-12-11T15:32:01Z', content: '', embeds: [{ description: '**ES1!** · 🔴⬇️ FBO sweep · 7084.50' }] }],
  };
  let tierRoles = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u);
    const m = /channels\/(\d+)\/messages/.exec(u);
    if (m) return new Response(JSON.stringify(discordMsgs[m[1]] || []));
    if (u.includes('inputs.enc.json')) return new Response(enc);
    if (u.includes('/guilds/G/members/')) return new Response(JSON.stringify({ roles: tierRoles }));
    if (u.startsWith('https://cdn.discordapp.com/')) return new Response('FILE', { headers: { 'Content-Length': '4' } });
    return new Response(JSON.stringify({ data: [] }));
  };
  const sam = await L.getUserByEmail(env, 'new@yahoo.com');
  const ck = 'oneind_session=' + encodeURIComponent(await L.signSession('s3cret', { uid: sam.id, exp: Date.now() / 1000 + 600 }));
  const get = (fn, path) => fn({ request: new Request('https://1indicators.com' + path, { headers: { Cookie: ck } }), env });
  await L.updateUser(env, sam.id, { comp_tier: 0 });
  tierRoles = [];
  assert((await get(dailyApi, '/api/daily')).status === 403 && (await get(alertsApi, '/api/alerts')).status === 403, 'dashboard feeds need a membership');
  tierRoles = ['1581429307136417974'];
  let dj = await (await get(dailyApi, '/api/daily')).json();
  assert(dj.locked && dj.tier === 1, 'Tier 1: digest locked');
  assert((await get(dailyApi, '/api/daily?file=pdf')).status === 403, 'Tier 1 cannot download the digest');
  const al = await (await get(alertsApi, '/api/alerts')).json();
  assert(al.alerts.length === 2 && al.alerts[0].sym === 'YM' && al.alerts[0].dir === 'up' && al.alerts[0].label === 'FBD sweep' && al.alerts[1].price === '7084.50' && al.alerts[1].dir === 'down', 'Tier 1 sees RADAR alerts, parsed');
  tierRoles = ['1524670145463582730'];
  dj = await (await get(dailyApi, '/api/daily')).json();
  assert(dj.digest.date === '2026-12-14' && dj.audio.date === '2026-12-11' && dj.inputs.block.includes('L1,7042') && !dj.digest.url, 'Tier 2: digest, audio and decrypted inputs (no raw CDN links)');
  const pf = await get(dailyApi, '/api/daily?file=pdf');
  assert(pf.status === 200 && pf.headers.get('Content-Type') === 'application/pdf' && (await pf.text()) === 'FILE', 'PDF streamed through the site');
  const af = await get(dailyApi, '/api/daily?file=audio');
  assert(af.headers.get('Content-Type') === 'audio/mpeg', 'audio streamed through the site');

  // Code change / delete
  const { onRequestPost: refApi } = await import('../functions/api/referral.js');
  let promos = {};
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); const meth = o.method || 'GET';
    if (u.includes('/guilds/G/members/')) return new Response(JSON.stringify({ roles: tierRoles }));
    if (u.includes('/v1/promotion_codes') && meth === 'GET') { const c = new URL(u).searchParams.get('code'); return new Response(JSON.stringify({ data: promos[c] ? [promos[c]] : [] })); }
    if (/\/v1\/promotion_codes\/promo_/.test(u)) { const id = u.split('/').pop(); for (const p of Object.values(promos)) if (p.id === id) p.active = !(o.body || '').includes('active=false'); return new Response('{}'); }
    if (u.includes('/v1/promotion_codes')) { const c = new URLSearchParams(o.body).get('code'); promos[c] = { id: 'promo_' + c, code: c, active: true }; return new Response(JSON.stringify(promos[c])); }
    return new Response(JSON.stringify({ id: 'coup', data: [] }));
  };
  const post = fields => refApi({ request: form('/api/referral', fields, ck), env });
  await REF.deleteCode(env, sam.id);
  let rr = await post({ code: 'sam10' });
  assert(rr.headers.get('Location').includes('refmade=1') && (await REF.codeOf(env, sam.id)).code === 'SAM10', 'Discord-role member can make a code');
  rr = await post({ action: 'change', code: 'sam10' });
  assert(rr.headers.get('Location').includes('referror=same'), 'change to the same code refused');
  rr = await post({ action: 'change', code: 'SAMMY' });
  assert(rr.headers.get('Location').includes('refchanged=1') && (await REF.codeOf(env, sam.id)).code === 'SAMMY' && promos.SAM10.active === false && promos.SAMMY.active, 'member changes code: old off, new on');
  rr = await post({ action: 'delete' });
  assert(rr.headers.get('Location').includes('refdeleted=1') && !(await REF.codeOf(env, sam.id)) && promos.SAMMY.active === false, 'member deletes code');
  await post({ code: 'SAM10' });
  assert((await REF.codeOf(env, sam.id))?.code === 'SAM10', 'an old switched-off code can be made again');
  let ra = await act({ action: 'code_change', userId: sam.id, code: 'mikey' });
  assert((await ra.json()).ok && (await REF.codeOf(env, sam.id)).code === 'MIKEY', 'admin changes a code');
  ra = await act({ action: 'code_delete', userId: sam.id });
  assert((await ra.json()).ok && !(await REF.codeOf(env, sam.id)), 'admin deletes a code');
  globalThis.fetch = realFetch;
}

// ---- contact form ----
{
  const { onRequestPost: contact } = await import('../functions/api/contact.js');
  const sent = []; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o) => { if (String(u).includes('api.resend.com')) { sent.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); } return realFetch(u, o); };
  const cenv = { ...env, RESEND_API_KEY: 're_test' };
  let cr = await contact({ request: form('/api/contact', { name: 'Sam', email: 'bad', message: 'Hello there, a question.' }), env: cenv });
  assert(cr.status === 400, 'contact refuses a bad email');
  cr = await contact({ request: form('/api/contact', { name: 'Sam', email: 'sam@x.com', message: 'short' }), env: cenv });
  assert(cr.status === 400, 'contact refuses a too-short message');
  cr = await contact({ request: form('/api/contact', { name: 'Bot', email: 'b@x.com', message: 'Buy my stuff right now', website: 'http://spam' }), env: cenv });
  assert(cr.status === 200 && sent.length === 0, 'contact silently drops a bot that fills the trap box');
  cr = await contact({ request: form('/api/contact', { name: 'Sam', email: 'Sam@x.com', message: 'Does <b>this</b> work on NQ?' }), env: cenv });
  assert(cr.status === 200 && sent.length === 1, 'contact sends the message');
  assert(sent[0].reply_to === 'sam@x.com' && sent[0].html.includes('&lt;b&gt;this') && !sent[0].html.includes('<b>this'), 'contact sets reply-to and escapes the message');
  await contact({ request: form('/api/contact', { name: 'Sam', email: 'sam@x.com', message: 'Second message here.' }), env: cenv });
  await contact({ request: form('/api/contact', { name: 'Sam', email: 'sam@x.com', message: 'Third message here.' }), env: cenv });
  cr = await contact({ request: form('/api/contact', { name: 'Sam', email: 'sam@x.com', message: 'Fourth message here.' }), env: cenv });
  assert(cr.status === 429, 'contact limits to 3 messages an hour');
  globalThis.fetch = realFetch;
}

// ---- where an external member manages billing ----
{
  const { discordAccess } = await import('../functions/_access.js');
  const realFetch = globalThis.fetch; let roles = [];
  globalThis.fetch = async (u) => String(u).includes('/members/') ? new Response(JSON.stringify({ roles }), { status: 200 }) : realFetch(u);
  const e2 = { GUILD_ID: 'g', DISCORD_BOT_TOKEN: 't', TIER1_ROLE_ID: '1581429307136417974', TIER2_ROLE_ID: '1524670145463582730' };
  roles = ['1570899541170061502']; let a = await discordAccess(e2, '9');
  assert(a.tier === 1 && a.via === 'discord', 'Server Shop Tier 1 role = manage on Discord');
  roles = ['1524670145463582730']; a = await discordAccess(e2, '9');
  assert(a.tier === 2 && a.via === 'whop', 'Whop Tier 2 role = manage on Whop');
  roles = ['1570901721549381825', '1581429307136417974']; a = await discordAccess(e2, '9');
  assert(a.tier === 2 && a.via === 'discord', 'highest tier decides where to manage');
  roles = ['555']; a = await discordAccess(e2, '9');
  assert(a.tier === 0 && a.via === null, 'no tier role = no access');
  roles = ['1571236425985298552']; a = await discordAccess(e2, '9');
  assert(a.tier === 2 && a.via === 'staff', 'moderator role = Tier 2');
  roles = ['1571236425985298552', '1570899541170061502']; a = await discordAccess(e2, '9');
  assert(a.tier === 2 && a.via === 'staff', 'moderator with a Tier 1 role = Tier 2');
  roles = ['1571236425985298552', '1524670145463582730']; a = await discordAccess(e2, '9');
  assert(a.tier === 2 && a.via === 'whop', 'moderator who pays for Tier 2 still manages it where they pay');
  { const { accessFor } = await import('../functions/_access.js'); roles = ['1571236425985298552'];
    const x = await accessFor(e2, { discord_id: '9' }); assert(x.tier === 2 && x.source === 'admin' && !x.manage, 'moderator = Tier 2, given by the team'); }
  globalThis.fetch = realFetch;
}

// ---- Continue with Discord (signed out) ----
{
  const realFetch = globalThis.fetch; let dme = {};
  globalThis.fetch = async (u, o) => {
    u = String(u);
    if (u.includes('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'at' }), { status: 200 });
    if (u.endsWith('/users/@me')) return new Response(JSON.stringify(dme), { status: 200 });
    if (u.includes('discord.com')) return new Response('{}', { status: 200 });
    return realFetch(u, o);
  };
  const start = async () => { const r0 = await linkStart({ request: new Request('https://1indicators.com/auth/discord?next=/members/'), env }); const loc = new URL(r0.headers.get('Location')); return { st: loc.searchParams.get('state'), scope: loc.searchParams.get('scope'), cookies: r0.headers.getSetCookie().join('; ') }; };
  const cb = st => callback({ request: new Request('https://1indicators.com/auth/callback?code=c&state=' + st, { headers: { Cookie: 'oneind_oauth=' + st + '; oneind_next=/members/' } }), env });
  let s0 = await start();
  assert(s0.scope.includes('email') && s0.cookies.includes('oneind_next='), 'signed-out Discord start asks for email and keeps where to go');
  dme = { id: 'D900', username: 'newbie', global_name: 'New Bie', email: 'Newbie@x.com', verified: true };
  let rr = await cb(s0.st);
  let nu = await L.getUserByEmail(env, 'newbie@x.com');
  assert(rr.status === 302 && rr.headers.get('Location') === '/account/?finish=1&next=%2Fmembers%2F' && nu && nu.discord_id === 'D900' && nu.first_name === 'New' && rr.headers.getSetCookie().some(c => c.startsWith('oneind_session=') || /session/i.test(c)), 'Discord sign-in makes the account, links Discord and logs in');
  dme = { id: 'D900', username: 'newbie', global_name: 'New Bie' }; // second visit: found by Discord id, no email needed
  s0 = await start(); rr = await cb(s0.st);
  assert(rr.headers.get('Location') === '/account/?finish=1&next=%2Fmembers%2F', 'returning Discord sign-in finds the linked account (still asked for a last name)');
  await L.updateUser(env, nu.id, { last_name: 'Bie', web_name: 'newbie' });
  s0 = await start(); rr = await cb(s0.st);
  assert(rr.headers.get('Location') === '/members/', 'once the name is complete, sign-in goes straight through');
  dme = { id: 'D901', username: 'noemail', email: 'u@x.com', verified: false };
  s0 = await start(); rr = await cb(s0.st);
  assert(rr.headers.get('Location').includes('error=discordemail') && !(await L.getUserByEmail(env, 'u@x.com')), 'unverified Discord email cannot sign in');
  dme = { id: 'D902', username: 'other', email: 'newbie@x.com', verified: true };
  s0 = await start(); rr = await cb(s0.st);
  assert(rr.headers.get('Location').includes('error=discordother') && (await L.getUserByEmail(env, 'newbie@x.com')).discord_id === 'D900', 'an account linked to another Discord is not taken over');
  rr = await callback({ request: new Request('https://1indicators.com/auth/callback?code=c&state=bad', { headers: { Cookie: 'oneind_oauth=good' } }), env });
  assert(rr.headers.get('Location').includes('error=discord'), 'wrong state is refused');
  globalThis.fetch = realFetch;
}
{
  assert(L.afterLogin({ first_name: 'A', last_name: 'B', web_name: 'ab' }, '/go') === '/go' && L.afterLogin({ first_name: 'A', last_name: 'B' }, '/go') !== '/go', 'full name: no finish step');
  assert(L.afterLogin({ first_name: 'A' }, '/members/') === '/account/?finish=1&next=%2Fmembers%2F', 'missing last name: finish step');
  assert(L.afterLogin({}, '/go') === '/account/?finish=1&next=%2Fgo', 'no name: finish step');
  assert(L.safeNext('/\\evil.com') === '/go' && L.safeNext('//evil.com') === '/go' && L.safeNext('/pricing/') === '/pricing/', 'safeNext refuses other sites');
}
{ // Channels tab: Discord permission maths + message shape (J 4:24pm ET 13 Dec)
  const C = await import('../functions/_chat.js');
  const G = '100', T1 = '201', T2 = '202', VIEW = 1n << 10n, SEND = 1n << 11n, HIST = 1n << 16n;
  const roles = [{ id: G, permissions: String(VIEW | SEND | HIST) }, { id: T1, permissions: '0' }, { id: T2, permissions: '0' }];
  const priv = { id: 'c1', permission_overwrites: [{ id: G, allow: '0', deny: String(VIEW) }, { id: T2, allow: String(VIEW), deny: '0' }] };
  const ro = { id: 'c2', permission_overwrites: [{ id: G, allow: '0', deny: String(VIEW | SEND) }, { id: T2, allow: String(VIEW), deny: '0' }] };
  const m1 = { roles: [T1], user: { id: 'u1' } }, m2 = { roles: [T2], user: { id: 'u2' } };
  assert(!(C.permsFor(G, roles, m1, priv) & VIEW) && (C.permsFor(G, roles, m2, priv) & VIEW), 'private channel: only the tier with access sees it');
  assert((C.permsFor(G, roles, m2, ro) & VIEW) && !(C.permsFor(G, roles, m2, ro) & SEND), 'read-only channel: can read, cannot post');
  const pick = C.pickChannels({}, [{ id: '1577566715582353559', type: 4 }, { id: 'n1', type: 0, parent_id: '1577566715582353559', position: 5 }, { id: '1515952519602376735', type: 0, position: 1 }, { id: 'x', type: 0, parent_id: 'other' }]);
  assert(pick.map(c => c.id).join() === '1515952519602376735,n1', 'fixed channels first, then every channel in TRADES, nothing else');
  const sm = C.shapeMessage({ id: '9', timestamp: 't', content: 'hi <@5>', mentions: [{ id: '5', username: 'bob' }], author: { id: '7', username: 'al' }, webhook_id: 'w', attachments: [{ filename: 'a.png', url: 'u', content_type: 'image/png' }], reactions: [{ emoji: { name: '🔥' }, count: 3 }] });
  assert(sm.text === 'hi @bob' && sm.author.app && sm.files[0].type === 'image' && sm.reactions[0].n === 3, 'messages keep mentions, pictures, reactions and the APP mark');
  assert(C.hookName('My Discord Name') === 'My D1scord Name', 'webhook names avoid words Discord refuses');
  { const t = { id: '900', content: 'Took the [long](https://x.y) at 6990\nnice', author: { id: '55', username: 'mike', global_name: 'Mike' } };
    const rl = C.replyLine('1', '2', t);
    assert(rl.ping === '55' && rl.line.startsWith('-# ↪ <@55>: Took the long at 6990 nice · [jump]('), 'reply line pings a real member with a clean snippet');
    const back = C.shapeMessage({ id: '901', timestamp: '2026-12-13T00:00:00Z', content: rl.line + 'agreed', mentions: [{ id: '55', global_name: 'Mike' }], author: { id: '77', username: 'J' }, webhook_id: '77' });
    assert(back.text === 'agreed' && back.ref && back.ref.name === 'Mike' && back.ref.id === '900', 'site shows a website reply as a reply');
    const w = C.replyLine('1', '2', { id: '3', content: '', attachments: [{}], webhook_id: 'h', author: { id: 'h', username: 'sam · web' } });
    assert(!w.ping && w.line.includes('**sam · web**: picture'), 'reply to a website post names it without a ping'); }
  const LV = await import('../functions/api/live.js');
  assert(LV.videoId('https://www.youtube.com/live/abcdefghijk?si=x') === 'abcdefghijk' && LV.videoId('https://youtu.be/abcdefghijk') === 'abcdefghijk' && !LV.videoId('nope'), 'live: video id from any YouTube link');
  assert(LV.parseLive('<link rel="canonical" href="https://www.youtube.com/watch?v=abcdefghijk">"isLiveNow":true').live && !LV.parseLive('<link rel="canonical" href="https://www.youtube.com/channel/x">').live, 'live: finds the live video on the channel page');
  assert(LV.parseStatus('"isLiveContent":true,"isLiveNow":true') === 'live' && LV.parseStatus('"isLiveContent":true') === 'ended' && LV.parseStatus('"playabilityStatus":{"status":"LOGIN_REQUIRED"') === 'bad' && LV.parseStatus('"isLiveContent":false') === 'video' && LV.parseStatus('consent') === 'unknown', 'live: reads a video\'s state');
  { const own = { live: false, video: null }, list = [{ id: 'aaaaaaaaaaa', status: 'ended' }, { id: 'bbbbbbbbbbb', status: 'live' }, { id: null, status: null }];
    assert(LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'live', list }).video === 'sssssssssss', 'live: Show this plays while it is live');
    const p = LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'ended', list }); assert(p.video === 'bbbbbbbbbbb' && p.source === 'list' && p.slot === 2, 'live: ended Show this switches to the first live backup');
    assert(LV.pick({ set: 'sssssssssss', mode: 'pin', own, setStatus: 'ended', list }).video === 'bbbbbbbbbbb', 'live: Always mode also falls to a backup when ended');
    assert(LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'ended', list: [list[0]] }).video === 'sssssssssss', 'live: no live backup keeps the link');
    assert(LV.pick({ set: 'sssssssssss', mode: 'backup', own: { live: true, video: 'ooooooooooo' }, setStatus: 'ended', list }).video === 'ooooooooooo', 'live: our own stream still comes first');
    assert(LV.parseStatus('"playabilityStatus":{"status":"LOGIN_REQUIRED","reason":"Sign in to confirm you’re not a bot"') === 'unknown' && LV.parseStatus('"playabilityStatus":{"status":"UNPLAYABLE","reason":"This live stream recording is not available."') === 'ended', 'live: bot wall = unknown, missing recording = ended');
    assert(LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'ended', list: [list[0], { id: 'ccccccccccc', status: 'unknown' }] }).video === 'ccccccccccc' && LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'unknown', list }).video === 'sssssssssss', 'live: unchecked backup can take over; unchecked Show this stays');
    { const pr = LV.pick({ set: null, mode: 'backup', own, setStatus: null, list, primary: 'ppppppppppp', primaryStatus: 'unknown' }); assert(pr.video === 'ppppppppppp' && pr.source === 'primary', 'live: primary plays when Show this is empty');
      assert(LV.pick({ set: 'sssssssssss', mode: 'backup', own, setStatus: 'live', list, primary: 'ppppppppppp' }).video === 'sssssssssss' && LV.pick({ set: null, mode: 'backup', own: { live: true, video: 'ooooooooooo' }, setStatus: null, list, primary: 'ppppppppppp' }).video === 'ooooooooooo' && LV.pick({ set: null, mode: 'backup', own, setStatus: null, list, primary: 'ppppppppppp', primaryStatus: 'ended' }).video === 'bbbbbbbbbbb', 'live: Show this and our own stream beat the primary; ended primary falls to a backup'); }
    assert(LV.pick({ set: null, mode: 'backup', own, setStatus: null, list }).video === 'bbbbbbbbbbb' && LV.readList('["aaaaaaaaaaa","bad"]').length === 5, 'live: backups also cover no link; 5 slots'); }
}
