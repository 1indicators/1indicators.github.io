// GET /go -> where to land after logging in: Members zone with a plan, the account page without one (J 3:15am ET 13 Dec).
import { currentUser } from './_lib.js';
import { accessFor } from './_access.js';

export async function onRequestGet(context) {
  const u = await currentUser(context);
  let to = '/account/';
  if (u) { try { if ((await accessFor(context.env, u)).tier > 0) to = '/members/welcome/'; } catch { /* account page */ } }
  return new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
}
