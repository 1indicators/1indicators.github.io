// Automatic emails (J 4:25pm ET 17 Dec "make automatic emails when you join"). Sent through Resend (sendEmail);
// every one quietly does nothing until RESEND_API_KEY is set in Cloudflare, so nothing breaks without it.
import { sendEmail, db, sha256hex, b64url } from './_lib.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PLAN = t => (t === 1 ? 'Tier 1 INDICATORS' : 'Tier 2 ALL-ACCESS');
const site = env => env.SITE_URL || 'https://1indicators.com';

// One branded layout: dark card, green accent, one button. Plain-text copy goes along for mail apps that block HTML.
function layout(env, { kicker, title, lines, button, after }) {
  const S = site(env);
  const html = `<!doctype html><html><body style="margin:0;background:#050805;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#e6ece6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050805;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0b120b;border:1px solid #1f2b1f;border-radius:16px">
<tr><td style="padding:26px 28px 6px"><img src="${S}/assets/emblem-green.png" width="54" height="54" alt="#1 Indicators" style="display:block;border-radius:50%"></td></tr>
<tr><td style="padding:10px 28px 0;font-size:12px;letter-spacing:.14em;color:#39ff14;font-weight:700">${esc(kicker)}</td></tr>
<tr><td style="padding:6px 28px 4px;font-size:26px;line-height:1.2;font-weight:800;color:#ffffff">${esc(title)}</td></tr>
${lines.map(l => `<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.6;color:#cfd6cf">${l}</td></tr>`).join('')}
${button ? `<tr><td style="padding:22px 28px 6px"><a href="${button[1]}" style="display:inline-block;background:#39ff14;background-image:linear-gradient(135deg,#39ff14,#2de0a6);color:#03140a;text-decoration:none;font-weight:800;font-size:15px;padding:12px 22px;border-radius:999px">${esc(button[0])}</a></td></tr>` : ''}
${after ? `<tr><td style="padding:14px 28px 0;font-size:13px;line-height:1.6;color:#9aa59a">${after}</td></tr>` : ''}
<tr><td style="padding:24px 28px 26px;font-size:11px;line-height:1.6;color:#6d786d;border-top:1px solid #1a241a">#1 Indicators · <a href="${S}" style="color:#6d786d">${S.replace(/^https?:\/\//, '')}</a><br>Educational content only. Not financial advice. Futures trading involves substantial risk of loss.</td></tr>
</table></td></tr></table></body></html>`;
  const strip = s => String(s).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const text = [title, '', ...lines.map(strip), button ? `\n${button[0]}: ${button[1]}` : '', after ? '\n' + strip(after) : '', '\n#1 Indicators · ' + S].join('\n');
  return { html, text };
}
async function send(env, to, subject, parts) {
  if (!env.RESEND_API_KEY || !to) return false;
  try { await sendEmail(env, to, subject, parts.html, parts.text); return true; } catch (e) { console.error('mail', subject, e.message); return false; }
}
const hi = u => (u && u.first_name ? `Hey ${esc(u.first_name)},` : 'Hey,');

// 1. A new account was made (email sign-up, Discord, Google or login link)
export function mailWelcome(env, user) {
  const S = site(env);
  return send(env, user.email, 'Welcome to #1INDICATORS', layout(env, {
    kicker: 'WELCOME', title: 'Your account is ready.',
    lines: [hi(user), 'Thanks for making a #1 Indicators account. This is where you join, manage your plan and get into the Member Zone.',
      '<b style="color:#fff">Already a member in our Discord?</b> Link your Discord on your account page and your tier comes with you. Nothing more to pay.'],
    button: ['Go to my account', S + '/account/'],
    after: `Didn't make this account? You can ignore this email.`,
  }));
}
// 2. Card saved, now on the waitlist
export function mailWaitlist(env, user, tier) {
  const S = site(env);
  return send(env, user.email, "You're on the #1INDICATORS waitlist", layout(env, {
    kicker: "YOU'RE ON THE LIST", title: "You're on the waitlist.",
    lines: [hi(user), `Plan: <b style="color:#fff">${PLAN(tier)}</b>. Your card is saved and <b style="color:#fff">has not been charged</b>.`,
      "We let people in by hand, a few at a time. When you're accepted your card is charged, your membership starts, and we tell you by email and on Discord.",
      'Add your TradingView username on the waitlist page so your indicators can be switched on the moment you are in.'],
    button: ['Check my spot', S + '/waitlist/'],
  }));
}
// 3. Paid straight away (no waitlist)
export function mailPurchase(env, user, email, tier) {
  const S = site(env), linked = !!(user && user.discord_id);
  return send(env, (user && user.email) || email, `Welcome to ${PLAN(tier)}`, layout(env, {
    kicker: 'PAYMENT RECEIVED', title: "You're in. Welcome to the team.",
    lines: [hi(user), `Your <b style="color:#fff">${PLAN(tier)}</b> membership is active. Here's what happens next:`,
      `1. ${linked ? 'Your Discord role is on its way.' : '<b style="color:#fff">Link your Discord</b> on your account page so your role and channels unlock.'}<br>2. We switch on your TradingView indicators within 24 hours.<br>3. Open the Member Zone and take the short tour.`],
    button: [linked ? 'Open the Member Zone' : 'Link my Discord', S + (linked ? '/members/' : '/account/')],
    after: 'Manage or cancel your plan any time from your account page. Questions? Open a ticket in our Discord.',
  }));
}
// 4. Accepted off the waitlist (card charged)
export function mailAccepted(env, user, tier) {
  const S = site(env), linked = !!user.discord_id;
  return send(env, user.email, "You're in: #1INDICATORS", layout(env, {
    kicker: 'ACCEPTED', title: "You're in. 🎉",
    lines: [hi(user), `Your spot on the waitlist was accepted and your <b style="color:#fff">${PLAN(tier)}</b> membership has started.`,
      `1. ${linked ? 'Your Discord role is on its way.' : '<b style="color:#fff">Link your Discord</b> on your account page so your role and channels unlock.'}<br>2. We switch on your TradingView indicators within 24 hours.<br>3. Open the Member Zone and take the short tour.`],
    button: ['Open the Member Zone', S + '/members/'],
    after: 'Manage or cancel your plan any time from your account page. Questions? Open a ticket in our Discord.',
  }));
}

// Email check (J 4:26pm ET 17 Dec "yes do the reminder"): a link that marks the address confirmed. Valid 7 days.
export async function confirmLink(env, user) {
  const raw = b64url(crypto.getRandomValues(new Uint8Array(24))), now = Math.floor(Date.now() / 1000);
  const d = await db(env);
  await d.prepare('DELETE FROM email_checks WHERE uid = ? OR exp < ?').bind(user.id, now).run();
  await d.prepare('INSERT INTO email_checks (token_hash, uid, exp, created) VALUES (?, ?, ?, ?)').bind(await sha256hex(raw), user.id, now + 7 * 86400, now).run();
  return site(env) + '/auth/confirm?t=' + raw;
}
// 1b. Email + password sign-up: welcome with the confirm button
export async function mailWelcomeConfirm(env, user) {
  if (!env.RESEND_API_KEY) return false;
  const link = await confirmLink(env, user);
  return send(env, user.email, 'Welcome to #1INDICATORS: confirm your email', layout(env, {
    kicker: 'WELCOME', title: 'Confirm your email.',
    lines: [hi(user), 'Thanks for making a #1 Indicators account. Tap the button so we know this address is yours. It is where your receipts, your waitlist news and password resets go.',
      '<b style="color:#fff">Already a member in our Discord?</b> Link your Discord on your account page and your tier comes with you. Nothing more to pay.'],
    button: ['Confirm my email', link],
    after: "The link works for 7 days. Didn't make this account? You can ignore this email.",
  }));
}
// Resend the confirm link (account page / bell button)
export async function mailConfirmAgain(env, user) {
  if (!env.RESEND_API_KEY) return false;
  const link = await confirmLink(env, user);
  return send(env, user.email, 'Confirm your #1INDICATORS email', layout(env, {
    kicker: 'ONE QUICK STEP', title: 'Confirm your email.',
    lines: [hi(user), 'Tap the button so we know this address is yours. It is where your receipts, your waitlist news and password resets go.'],
    button: ['Confirm my email', link], after: 'The link works for 7 days.',
  }));
}
