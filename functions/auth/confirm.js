// GET /auth/confirm?t=… -> marks the account's email as confirmed (link from the welcome email). J 4:26pm ET 17 Dec.
import { db, sha256hex, redirect } from '../_lib.js';

export async function onRequestGet({ request, env }) {
  const t = new URL(request.url).searchParams.get('t') || '';
  const d = await db(env), now = Math.floor(Date.now() / 1000);
  const row = t && await d.prepare('SELECT * FROM email_checks WHERE token_hash = ?').bind(await sha256hex(t)).first();
  if (!row || row.exp < now) return redirect('/account/?error=badconfirm');
  await d.prepare('UPDATE users SET email_ok = 1 WHERE id = ?').bind(row.uid).run();
  await d.prepare('DELETE FROM email_checks WHERE uid = ?').bind(row.uid).run();
  return redirect('/account/?confirmed=1');
}
