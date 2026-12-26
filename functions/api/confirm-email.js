// POST /api/confirm-email -> sends the confirm-your-email link again (account page / bell). Once a minute at most.
import { currentUser, db, json, sameOrigin } from '../_lib.js';
import { mailConfirmAgain } from '../_mail.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOrigin(request, env)) return json({ error: 'forbidden' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'Log in first.' }, 401);
  if (user.email_ok !== 0) return json({ ok: true, already: true });
  if (!env.RESEND_API_KEY) return json({ error: "Email isn't switched on yet." }, 503);
  const last = await (await db(env)).prepare('SELECT MAX(created) AS c FROM email_checks WHERE uid = ?').bind(user.id).first();
  if (last && last.c && Date.now() / 1000 - last.c < 60) return json({ error: 'Just sent one. Check your inbox (and spam), or try again in a minute.' }, 429);
  const ok = await mailConfirmAgain(env, user);
  return ok ? json({ ok: true, to: user.email }) : json({ error: 'Could not send right now. Try again soon.' }, 502);
}
