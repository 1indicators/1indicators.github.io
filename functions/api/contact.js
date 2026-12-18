// POST /api/contact  (form: name, email, message; "website" is a hidden trap box for bots)
// Emails the message to the business inbox (env CONTACT_EMAIL) with the visitor as reply-to,
// and keeps a copy in D1 so nothing is lost if the email fails. Max 3 per hour per IP.
import { db, json, normEmail, sameOrigin, sendEmail } from '../_lib.js';

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request, env)) return new Response('Forbidden', { status: 403 });
  const f = await request.formData();
  if (f.get('website')) return json({ ok: true }); // bot filled the trap box: pretend it worked
  const name = String(f.get('name') || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  const email = normEmail(f.get('email'));
  const message = String(f.get('message') || '').trim().slice(0, 4000);
  if (!name || !email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: 'Add your name and a valid email.' }, 400);
  if (message.length < 10) return json({ error: 'Write a little more so we can help.' }, 400);

  const d = await db(env), now = Math.floor(Date.now() / 1000), ip = request.headers.get('CF-Connecting-IP') || '';
  await d.prepare('CREATE TABLE IF NOT EXISTS contact_msgs (id TEXT PRIMARY KEY, at INTEGER, ip TEXT, name TEXT, email TEXT, message TEXT, sent INTEGER)').run();
  const recent = await d.prepare('SELECT COUNT(*) AS n FROM contact_msgs WHERE ip = ? AND at > ?').bind(ip, now - 3600).first();
  if (recent && recent.n >= 3) return json({ error: 'Too many messages. Try again in an hour.' }, 429);
  const id = crypto.randomUUID();
  await d.prepare('INSERT INTO contact_msgs (id, at, ip, name, email, message, sent) VALUES (?, ?, ?, ?, ?, ?, 0)').bind(id, now, ip, name, email, message).run();

  const to = env.CONTACT_EMAIL || 'info@1indicators.com' /* J 10:26pm ET 17 Dec: no gmail, it's 1indicators.com now */;
  try {
    await sendEmail(env, to, `Website message from ${name}`,
      `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111;max-width:560px">
        <p><b>${esc(name)}</b> &lt;${esc(email)}&gt; wrote from the website contact form:</p>
        <p style="white-space:pre-wrap;border-left:3px solid #39ff14;padding-left:12px">${esc(message)}</p>
        <p style="color:#666;font-size:13px">Hit reply to answer them directly.</p></div>`,
      `${name} <${email}> wrote from the website contact form:\n\n${message}\n\nHit reply to answer them directly.`, email);
    await d.prepare('UPDATE contact_msgs SET sent = 1 WHERE id = ?').bind(id).run();
  } catch (e) {
    return json({ error: 'We could not send that right now. Please open a ticket in the Discord instead.' }, 502);
  }
  return json({ ok: true });
}
