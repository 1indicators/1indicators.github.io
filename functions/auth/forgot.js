// POST /auth/forgot  (form: email) -> emails a one-hour reset link.
// Always answers the same way, so nobody can use it to check which emails have accounts.
import { db, getUserByEmail, normEmail, sameOrigin, sendEmail, sha256hex, b64url, redirect } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  if (!env.RESEND_API_KEY) return redirect('/account/?mode=forgot&error=nomail');
  const email = normEmail((await request.formData()).get('email'));
  const user = email && await getUserByEmail(env, email);
  if (user) {
    const d = await db(env), now = Math.floor(Date.now() / 1000);
    await d.prepare('DELETE FROM resets WHERE exp < ?').bind(now).run();
    const recent = await d.prepare('SELECT 1 FROM resets WHERE uid = ? AND created > ?').bind(user.id, now - 60).first();
    if (!recent) {
      const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
      await d.prepare('INSERT INTO resets (token_hash, uid, exp, created) VALUES (?, ?, ?, ?)')
        .bind(await sha256hex(token), user.id, now + 3600, now).run();
      const link = `${env.SITE_URL}/account/?mode=reset&token=${token}`;
      const hi = user.first_name ? `Hey ${user.first_name},` : 'Hey,';
      try {
        await sendEmail(env, user.email, 'Reset your #1 Indicators password',
          `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:480px">
            <p>${hi}</p><p>Someone asked to reset the password for your #1 Indicators account. Click below to pick a new one. The link works for 1 hour.</p>
            <p><a href="${link}" style="display:inline-block;background:#39ff14;color:#000;font-weight:bold;padding:12px 20px;border-radius:8px;text-decoration:none">Reset password</a></p>
            <p style="color:#666;font-size:13px">Didn't ask for this? Ignore this email and your password stays the same.</p>
            <p style="color:#666;font-size:13px">#1 Indicators · 1indicators.com</p></div>`,
          `${hi}\n\nReset your #1 Indicators password (link works for 1 hour):\n${link}\n\nDidn't ask for this? Ignore this email.`);
      } catch (e) {
        return redirect('/account/?mode=forgot&error=mailfail');
      }
    }
  }
  return redirect('/account/?mode=signin&sent=1&email=' + encodeURIComponent(email));
}
