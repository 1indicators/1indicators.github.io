// POST /auth/magic  (form: email, next) -> emails a one-time login link (15 min). Works for new and existing emails.
import { db, normEmail, validEmail, safeNext, sameOrigin, sendEmail, sha256hex, b64url, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  const email = normEmail(f.get('email')), next = safeNext(f.get('next'));
  const back = e => redirect('/account/?mode=link&error=' + e + '&next=' + encodeURIComponent(next) + '&email=' + encodeURIComponent(email));
  if (!env.RESEND_API_KEY) return back('nomail');
  if (!validEmail(email)) return back('email');
  const d = await db(env), now = Math.floor(Date.now() / 1000);
  await d.prepare('DELETE FROM logins WHERE exp < ?').bind(now).run();
  const recent = await d.prepare('SELECT 1 FROM logins WHERE email = ? AND created > ?').bind(email, now - 30).first();
  if (!recent) {
    const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
    await d.prepare('INSERT INTO logins (token_hash, email, next, exp, created) VALUES (?, ?, ?, ?, ?)')
      .bind(await sha256hex(token), email, next, now + 900, now).run();
    const link = `${env.SITE_URL}/account/?mode=magic&token=${token}`;
    try {
      await sendEmail(env, email, 'Your #1 Indicators login link',
        `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:480px">
          <p>Hey,</p><p>Click below to log in to #1 Indicators. The link works once, for 15 minutes.</p>
          <p><a href="${link}" style="display:inline-block;background:#39ff14;color:#000;font-weight:bold;padding:12px 20px;border-radius:8px;text-decoration:none">Log in</a></p>
          <p style="color:#666;font-size:13px">Didn't ask for this? Ignore this email. Nobody can log in without clicking the link.</p>
          <p style="color:#666;font-size:13px">#1 Indicators · 1indicators.com</p></div>`,
        `Log in to #1 Indicators (works once, for 15 minutes):\n${link}\n\nDidn't ask for this? Ignore this email.`);
    } catch {
      return back('mailfail');
    }
  }
  return redirect('/account/?mode=link&linksent=1&email=' + encodeURIComponent(email));
}
