// Automatic emails (J 4:25pm ET 17 Dec "make automatic emails when you join"). Sent through Resend (sendEmail);
// every one quietly does nothing until RESEND_API_KEY is set in Cloudflare, so nothing breaks without it.
import { sendEmail, db, sha256hex, b64url } from './_lib.js';

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PLAN = t => (t === 1 ? 'Tier 1 INDICATORS' : 'Tier 2 ALL-ACCESS');
const site = env => env.SITE_URL || 'https://1indicators.com';

// One branded layout: dark card, green accent, one button. Plain-text copy goes along for mail apps that block HTML.
// Look: MAIL_STYLE env or STYLE below picks one of the layouts (J 4:27pm ET 17 Dec "let me pick different layouts"). A = dark card.
const STYLE = 'B'; // J 4:41pm ET 17 Dec "i like version B"
const ttl = (title, accent, c) => esc(title) + (accent ? `<br><span style="color:${c}">${esc(accent)}</span>` : '');
const FOOT = (S, c) => `#1 Indicators · <a href="${S}" style="color:${c}">${S.replace(/^https?:\/\//, '')}</a><br>Educational content only. Not financial advice. Futures trading involves substantial risk of loss.`;
export const LAYOUTS = {
  // B = bull banner on top, headline under it. Built for Gmail (J 4:54pm ET 17 Dec "its not themed right"): every dark colour is a bgcolor
  // attribute + background-color (Gmail drops background shorthand and background pictures), the bull is a real <img>, the button is a filled cell.
  B: (S, { kicker, title, accent, lines, button, after }) => `<!doctype html><html><head><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head><body bgcolor="#000000" style="margin:0;padding:0;background-color:#000000;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#e6ece6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#000000" style="background-color:#000000"><tr><td align="center" bgcolor="#000000" style="background-color:#000000;padding:24px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#070b07" style="width:100%;max-width:600px;background-color:#070b07;border-radius:18px;border:1px solid #173017">
<tr><td bgcolor="#070b07" style="background-color:#070b07;padding:0;line-height:0;border-radius:18px 18px 0 0;overflow:hidden"><img src="${S}/assets/email/bull-banner.jpg" width="600" alt="#1 INDICATORS" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:18px 18px 0 0;color:#39ff14;font-size:20px;font-weight:900;line-height:1.4"></td></tr>
<tr><td bgcolor="#070b07" style="background-color:#070b07;padding:6px 28px 4px"><div style="font-size:12px;letter-spacing:.16em;color:#39ff14;font-weight:800">${esc(kicker)}</div><div style="font-size:30px;line-height:1.15;font-weight:900;color:#ffffff;margin-top:4px">${ttl(title, accent, '#39ff14')}</div></td></tr>
${lines.map(l => `<tr><td bgcolor="#070b07" style="background-color:#070b07;padding:10px 28px 0;font-size:15px;line-height:1.65;color:#cfd6cf">${l.replace(/color:#fff\b/g, 'color:#ffffff')}</td></tr>`).join('')}
${button ? `<tr><td align="center" bgcolor="#070b07" style="background-color:#070b07;padding:26px 28px 8px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#39ff14" style="background-color:#39ff14;border-radius:999px"><a href="${button[1]}" style="display:inline-block;color:#03140a;text-decoration:none;font-weight:900;font-size:16px;padding:14px 30px;border-radius:999px;background-color:#39ff14">${esc(button[0])}</a></td></tr></table></td></tr>` : ''}
${after ? `<tr><td align="center" bgcolor="#070b07" style="background-color:#070b07;padding:12px 28px 0;font-size:13px;line-height:1.6;color:#8f9a8f">${after}</td></tr>` : ''}
<tr><td align="center" bgcolor="#070b07" style="background-color:#070b07;padding:26px 28px 26px;font-size:11px;line-height:1.6;color:#6f7a6f;border-radius:0 0 18px 18px">${FOOT(S, '#6f7a6f')}</td></tr></table></td></tr></table></body></html>`,
  // B2-B5 = more bull-banner versions (J 4:33pm ET 17 Dec "i like b but give me different layouts and themes")
  B2: (S, o) => bullMail(S, o, { look: 'split', img: 'assets/bulls/head.jpg', a: '#ffc53d', b: '#ff8a1f', bg: '#0b0904', line: '#3a2c0a', ink: '#1a1000', name: 'Gold split' }),
  B3: (S, o) => bullMail(S, o, { look: 'poster', img: 'assets/bulls/charge.jpg', a: '#5fd8ff', b: '#7c6bff', bg: '#05070d', line: '#16223a', ink: '#020814', name: 'Ice poster' }),
  B4: (S, o) => bullMail(S, o, { look: 'steps', img: 'assets/bulls/circuit.jpg', a: '#39ff14', b: '#2de0a6', bg: '#0a0d0b', line: '#1d2a21', ink: '#03140a', name: 'Step cards' }),
  B5: (S, o) => bullMail(S, o, { look: 'frame', img: 'assets/bulls/stand.jpg', a: '#e8ecef', b: '#39ff14', bg: '#0c0c0e', line: '#2a2a30', ink: '#050505', name: 'Silver frame' }),
  // C = trading terminal: black, green rule lines, monospace labels
  C: (S, { kicker, title, accent, lines, button, after }) => `<!doctype html><html><body style="margin:0;background:#000;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#d8e2d8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#000;border-top:3px solid #39ff14">
<tr><td style="padding:18px 4px 10px;font-family:Consolas,Menlo,monospace;font-size:12px;color:#39ff14;letter-spacing:.1em"><table role="presentation" width="100%"><tr><td><img src="${S}/assets/emblem-green.png" width="28" height="28" alt="" style="vertical-align:middle;border-radius:50%"> &nbsp;#1INDICATORS</td><td align="right" style="color:#5f6a5f">● ${esc(kicker)}</td></tr></table></td></tr>
<tr><td style="padding:14px 4px 6px;font-size:28px;line-height:1.2;font-weight:900;color:#fff;border-top:1px solid #163016">${ttl(title, accent, '#39ff14')}</td></tr>
${lines.map(l => `<tr><td style="padding:8px 4px 0 14px;font-size:15px;line-height:1.6;color:#cfd6cf;border-left:2px solid #1f3d1f">${l}</td></tr>`).join('')}
${button ? `<tr><td style="padding:24px 4px 6px"><a href="${button[1]}" style="display:inline-block;border:1px solid #39ff14;color:#39ff14;text-decoration:none;font-family:Consolas,Menlo,monospace;font-weight:700;font-size:14px;padding:12px 20px;border-radius:6px;letter-spacing:.06em">▶ ${esc(button[0]).toUpperCase()}</a></td></tr>` : ''}
${after ? `<tr><td style="padding:12px 4px 0;font-size:13px;line-height:1.6;color:#7d887d">${after}</td></tr>` : ''}
<tr><td style="padding:26px 4px 20px;font-family:Consolas,Menlo,monospace;font-size:11px;line-height:1.6;color:#4f5a4f;border-bottom:3px solid #39ff14">${FOOT(S, '#4f5a4f')}</td></tr></table></td></tr></table></body></html>`,
  // D = clean light: white card, easy to read in any inbox, green button
  D: (S, { kicker, title, accent, lines, button, after }) => `<!doctype html><html><body style="margin:0;background:#f2f5f2;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#1b241b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f2;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:0 6px 14px"><img src="${S}/assets/emblem-green.png" width="40" height="40" alt="#1 Indicators" style="vertical-align:middle;border-radius:50%;background:#000"> <b style="font-size:15px;vertical-align:middle;color:#0b120b">&nbsp;#1INDICATORS</b></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:14px;border:1px solid #dfe6df">
<tr><td style="padding:26px 28px 0;font-size:12px;letter-spacing:.14em;color:#17a30a;font-weight:800">${esc(kicker)}</td></tr>
<tr><td style="padding:6px 28px 4px;font-size:30px;line-height:1.15;font-weight:900;letter-spacing:-.5px;color:#0b120b">${ttl(title, accent, '#17a30a')}</td></tr>
${lines.map(l => `<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.6;color:#364236">${l.replace(/color:#fff/g, 'color:#0b120b')}</td></tr>`).join('')}
${button ? `<tr><td style="padding:22px 28px 6px"><a href="${button[1]}" style="display:inline-block;background:#0b120b;color:#39ff14;text-decoration:none;font-weight:800;font-size:15px;padding:12px 22px;border-radius:999px">${esc(button[0])}</a></td></tr>` : ''}
${after ? `<tr><td style="padding:14px 28px 0;font-size:13px;line-height:1.6;color:#6d786d">${after}</td></tr>` : ''}
<tr><td style="padding:22px 28px 24px"></td></tr></table>
<table role="presentation" width="100%" style="max-width:560px"><tr><td style="padding:16px 6px;font-size:11px;line-height:1.6;color:#7d887d">${FOOT(S, '#7d887d')}</td></tr></table></td></tr></table></body></html>`,
};
// Bull-banner family: one builder, four looks (split / poster / steps / frame) and colour themes.
function bullMail(S, { kicker, title, accent, lines, button, after }, t) {
  const img = `${S}/${t.img}`, grad = `linear-gradient(135deg,${t.a},${t.b})`, txt = 'font-size:15px;line-height:1.65;color:#cfd6cf';
  const btn = button ? `<a href="${button[1]}" style="display:inline-block;background:${t.a};background-image:${grad};color:${t.ink};text-decoration:none;font-weight:900;font-size:16px;padding:14px 30px;border-radius:${t.look === 'frame' ? '8px' : '999px'}">${esc(button[0])}</a>` : '';
  const kick = `<div style="font-size:12px;letter-spacing:.18em;color:${t.a};font-weight:800">${esc(kicker)}</div>`;
  const head = (sz, al) => `<div style="font-size:${sz}px;line-height:1.12;font-weight:900;color:#fff;letter-spacing:-.5px;text-align:${al}">${ttl(title, accent, t.look === 'frame' ? t.b : t.a)}</div>`;
  let top = '', body = '';
  if (t.look === 'split') {
    top = `<tr><td style="padding:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="46%" style="background:#000 url('${img}') center/cover no-repeat;height:230px" background="${img}">&nbsp;</td>
<td width="54%" valign="middle" style="padding:22px 24px;border-left:3px solid ${t.a}">${kick}${head(28, 'left')}<div style="height:3px;width:56px;margin-top:14px;background:${t.a};background-image:${grad};border-radius:3px"></div></td></tr></table></td></tr>`;
    body = lines.map(l => `<tr><td style="padding:12px 28px 0;${txt}">${l}</td></tr>`).join('');
  } else if (t.look === 'poster') {
    top = `<tr><td align="center" style="background:#000 url('${img}') center/cover no-repeat;height:300px;padding:0" background="${img}"><table role="presentation" width="100%" style="height:300px"><tr><td align="center" valign="bottom" style="padding:0 24px 26px;background:linear-gradient(180deg,rgba(0,0,0,0) 25%,${t.bg})">${kick}${head(36, 'center')}</td></tr></table></td></tr>`;
    body = lines.map(l => `<tr><td align="center" style="padding:12px 40px 0;${txt};text-align:center">${l}</td></tr>`).join('');
  } else if (t.look === 'steps') {
    top = `<tr><td style="background:#000 url('${img}') center 35%/cover no-repeat;height:170px" background="${img}">&nbsp;</td></tr>
<tr><td style="padding:22px 28px 0">${kick}${head(30, 'left')}</td></tr>`;
    body = lines.map(l => {
      if (!/<br/.test(l)) return `<tr><td style="padding:12px 28px 0;${txt}">${l}</td></tr>`;
      return `<tr><td style="padding:14px 28px 0">` + l.split(/<br\s*\/?>/).map(x => {
        const m = x.match(/^\s*(\d+)\.\s*([\s\S]*)$/);
        return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;background:#0f1511;border:1px solid ${t.line};border-radius:12px"><tr>${m ? `<td width="44" align="center" valign="top" style="padding:12px 0 12px 12px"><div style="width:30px;height:30px;line-height:30px;border-radius:50%;background:${t.a};background-image:${grad};color:${t.ink};font-weight:900;font-size:14px;text-align:center">${m[1]}</div></td>` : ''}<td style="padding:12px 14px;${txt}">${m ? m[2] : x}</td></tr></table>`;
      }).join('') + `</td></tr>`;
    }).join('');
  } else {
    top = `<tr><td align="center" style="padding:30px 28px 6px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding:4px;border-radius:50%;background:${t.b};background-image:linear-gradient(135deg,${t.a},${t.b})"><img src="${img}" width="150" height="150" alt="" style="display:block;width:150px;height:150px;object-fit:cover;border-radius:50%;border:4px solid ${t.bg}"></td></tr></table></td></tr>
<tr><td align="center" style="padding:14px 28px 0">${kick}${head(32, 'center')}</td></tr>`;
    body = lines.map(l => `<tr><td style="padding:12px 34px 0;${txt}">${l}</td></tr>`).join('');
  }
  return `<!doctype html><html><body style="margin:0;background:#000;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#e6ece6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#000;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${t.bg};border-radius:18px;overflow:hidden;border:1px solid ${t.line}${t.look === 'frame' ? `;border-top:3px solid ${t.b}` : ''}">
${top}${body}
${btn ? `<tr><td align="${t.look === 'split' || t.look === 'steps' ? 'left' : 'center'}" style="padding:26px 28px 8px">${btn}</td></tr>` : ''}
${after ? `<tr><td style="padding:14px 28px 0;font-size:13px;line-height:1.6;color:#8f9a8f">${after}</td></tr>` : ''}
<tr><td align="center" style="padding:26px 28px 26px;font-size:11px;line-height:1.6;color:#5f6a5f;border-top:1px solid ${t.line}">${FOOT(S, '#5f6a5f')}</td></tr></table></td></tr></table></body></html>`;
}
function layout(env, o) {
  const { kicker, title, accent, lines, button, after } = o, S = site(env), L = LAYOUTS[env.MAIL_STYLE || STYLE];
  const html = L ? L(S, o) : `<!doctype html><html><body style="margin:0;background:#050805;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#e6ece6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050805;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0b120b;border:1px solid #1f2b1f;border-radius:16px">
<tr><td style="padding:26px 28px 6px"><img src="${S}/assets/emblem-green.png" width="54" height="54" alt="#1 Indicators" style="display:block;border-radius:50%"></td></tr>
<tr><td style="padding:10px 28px 0;font-size:12px;letter-spacing:.14em;color:#39ff14;font-weight:700">${esc(kicker)}</td></tr>
<tr><td style="padding:6px 28px 4px;font-size:26px;line-height:1.2;font-weight:800;color:#ffffff">${ttl(title, accent, '#39ff14')}</td></tr>
${lines.map(l => `<tr><td style="padding:8px 28px 0;font-size:15px;line-height:1.6;color:#cfd6cf">${l}</td></tr>`).join('')}
${button ? `<tr><td style="padding:22px 28px 6px"><a href="${button[1]}" style="display:inline-block;background:#39ff14;background-image:linear-gradient(135deg,#39ff14,#2de0a6);color:#03140a;text-decoration:none;font-weight:800;font-size:15px;padding:12px 22px;border-radius:999px">${esc(button[0])}</a></td></tr>` : ''}
${after ? `<tr><td style="padding:14px 28px 0;font-size:13px;line-height:1.6;color:#9aa59a">${after}</td></tr>` : ''}
<tr><td style="padding:24px 28px 26px;font-size:11px;line-height:1.6;color:#6d786d;border-top:1px solid #1a241a">#1 Indicators · <a href="${S}" style="color:#6d786d">${S.replace(/^https?:\/\//, '')}</a><br>Educational content only. Not financial advice. Futures trading involves substantial risk of loss.</td></tr>
</table></td></tr></table></body></html>`;
  const strip = s => String(s).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const text = [title + (o.accent ? ' ' + o.accent : ''), '', ...lines.map(strip), button ? `\n${button[0]}: ${button[1]}` : '', after ? '\n' + strip(after) : '', '\n#1 Indicators · ' + S].join('\n');
  return { html, text };
}
async function send(env, to, subject, parts) {
  if (env.__cap) { env.__cap.push({ subject, ...parts }); return true; } // preview pages only
  if (!env.RESEND_API_KEY || !to) return false;
  try { await sendEmail(env, to, subject, parts.html, parts.text); return true; } catch (e) { console.error('mail', subject, e.message); return false; }
}
const W = '<b style="color:#fff">';
const hi = u => (u && u.first_name ? `Hey ${esc(u.first_name)},` : 'Hey,');

// Copy rewrite J 4:35pm ET 17 Dec "can you make the text cooler": short, trader voice, accent second line under each title.
const STEPS = linked => `1. ${linked ? `${W}Discord: done.</b> Your role and private channels are on the way.` : `${W}Link your Discord</b> on your account page. Your role and private channels unlock on the spot.`}<br>2. ${W}Indicators go live</b> on your TradingView within 24 hours.<br>3. ${W}Open the Member Zone</b>, take the quick tour and get your levels ready for the open.`;
const AFTER = 'Your plan, your call: manage or cancel any time from your account page. Need a hand? Open a ticket in the Discord.';
const DISCORD_LINE = `${W}Already in our Discord?</b> Link it on your account page and your tier comes with you. Nothing extra to pay.`;

// 1. A new account was made (email sign-up, Discord, Google or login link)
export function mailWelcome(env, user) {
  const S = site(env);
  return send(env, user.email, 'Welcome to #1INDICATORS', layout(env, {
    kicker: 'WELCOME TO #1INDICATORS', title: 'Your account is live.', accent: 'Built by traders, for traders.',
    lines: [hi(user), 'This is home base: join, run your plan and step into the Member Zone.', DISCORD_LINE],
    button: ['Go to my account →', S + '/account/'],
    after: `Didn't make this account? Ignore this email and nothing happens.`,
  }));
}
// 2. Card saved, now on the waitlist
export function mailWaitlist(env, user, tier) {
  const S = site(env);
  return send(env, user.email, "You're on the #1INDICATORS waitlist", layout(env, {
    kicker: 'SPOT SAVED', title: "You're on the list.", accent: 'Your spot is locked in.',
    lines: [hi(user), `Plan: ${W}${PLAN(tier)}</b>. Your card is saved and ${W}hasn't been charged a cent</b>.`,
      "We let traders in by hand, a few at a time. The day you're accepted, your card is charged, your membership starts and you hear from us here and on Discord.",
      `Drop your ${W}TradingView username</b> on the waitlist page so your indicators switch on the second you're in.`],
    button: ['Check my spot →', S + '/waitlist/'],
  }));
}
// 3. Paid straight away (no waitlist)
export function mailPurchase(env, user, email, tier) {
  const S = site(env), linked = !!(user && user.discord_id);
  return send(env, (user && user.email) || email, `Welcome to ${PLAN(tier)}`, layout(env, {
    kicker: 'PAYMENT RECEIVED', title: 'Welcome to the team.', accent: "Let's go to work.",
    lines: [hi(user), `${W}${PLAN(tier)}</b> is live on your account. Three moves and you're set:`, STEPS(linked)],
    button: [linked ? 'Enter the Member Zone →' : 'Link my Discord →', S + (linked ? '/members/' : '/account/')],
    after: AFTER,
  }));
}
// 4. Accepted off the waitlist (card charged)
export function mailAccepted(env, user, tier) {
  const S = site(env), linked = !!user.discord_id;
  return send(env, user.email, "You're in: #1INDICATORS", layout(env, {
    kicker: 'ACCESS GRANTED', title: "You're in. 🎉", accent: "Let's go to work.",
    lines: [hi(user), `Your waitlist spot just cleared. ${W}${PLAN(tier)}</b> is live on your account. Three moves and you're set:`, STEPS(linked)],
    button: ['Enter the Member Zone →', S + '/members/'],
    after: AFTER,
  }));
}

// Email check (J 4:26pm ET 17 Dec "yes do the reminder"): a link that marks the address confirmed. Valid 7 days.
export async function confirmLink(env, user) {
  if (env.__cap) return site(env) + '/auth/confirm?t=preview'; // preview pages only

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
  // J 4:38pm ET 17 Dec: no separate verify email; the welcome email itself carries the "Verify email" button
  return send(env, user.email, 'Welcome to #1INDICATORS', layout(env, {
    kicker: 'WELCOME TO #1INDICATORS', title: 'Your account is live.', accent: 'Built by traders, for traders.',
    lines: [hi(user), 'This is home base: join, run your plan and step into the Member Zone.',
      `One quick tap: ${W}verify your email</b> so your receipts, waitlist news and password resets reach you.`, DISCORD_LINE],
    button: ['Verify email →', link],
    after: "The link works for 7 days. Didn't make this account? Ignore this email and nothing happens.",
  }));
}
// Resend the confirm link (account page / bell button)
export async function mailConfirmAgain(env, user) {
  if (!env.RESEND_API_KEY) return false;
  const link = await confirmLink(env, user);
  return send(env, user.email, 'Verify your #1INDICATORS email', layout(env, {
    kicker: 'ONE QUICK STEP', title: 'Verify your email.', accent: 'Takes one tap.',
    lines: [hi(user), 'Here is your fresh link. Tap below so we know this address is yours: it is where your receipts, waitlist news and password resets land.'],
    button: ['Verify email →', link], after: 'The link works for 7 days.',
  }));
}
