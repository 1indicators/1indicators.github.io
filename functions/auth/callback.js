// GET /auth/callback  <- Discord sends people back here after they approve linking
import { getCookie, cookie, currentUser, getUserByDiscord, updateUser, stripe, customerSubs, tierOfPrice, setTierRole, findOrCreateUser, normEmail, firstName, safeNext, startSession, afterLogin } from '../_lib.js';

const back = (q, clear = true) => new Response(null, {
  status: 302,
  headers: { Location: '/account/' + q, ...(clear ? { 'Set-Cookie': cookie('oneind_oauth', '', 0) } : {}) },
});

export async function onRequestGet(context) {
  const { request, env } = context;
  let user = await currentUser(context);
  const login = !user; // signed out = "Continue with Discord"
  const url = new URL(request.url);
  const state = getCookie(request, 'oneind_oauth');
  if (!url.searchParams.get('code') || !state || url.searchParams.get('state') !== state) return back(login ? '?mode=signin&error=discord' : '?error=discord');

  const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID,
      client_secret: env.DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code: url.searchParams.get('code'),
      redirect_uri: env.SITE_URL + '/auth/callback',
    }),
  });
  if (!tokenRes.ok) return back('?error=discord');
  const tok = await tokenRes.json();
  const me = await (await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token } })).json();
  if (!me.id) return back('?error=discord');

  const other = await getUserByDiscord(env, me.id);
  if (login) {
    // Signing in with Discord: the account this Discord is linked to, else the account for its verified email (made if new).
    if (other) user = other;
    else {
      const email = me.verified === true ? normEmail(me.email) : null;
      if (!email) return back('?mode=signin&error=discordemail');
      user = await findOrCreateUser(env, email, firstName(me.global_name), null);
      if (user.discord_id && user.discord_id !== me.id) return back('?mode=signin&error=discordother');
    }
  } else if (other && other.id !== user.id) return back('?error=discordtaken');

  await updateUser(env, user.id, {
    discord_id: me.id,
    discord_name: me.global_name || me.username,
    discord_username: me.username,
    discord_avatar: me.avatar || null,
  });

  // Put them in the server if they aren't in it yet (no-op when they already are).
  await fetch(`https://discord.com/api/v10/guilds/${env.GUILD_ID}/members/${me.id}`, {
    method: 'PUT',
    headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ access_token: tok.access_token }),
  }).catch(() => {});

  // Already paid? Tell Stripe who they are on Discord and give the role now.
  let tier = Number(user.comp_tier) || 0; // access the admin gave by hand
  if (user.stripe_customer) {
    await stripe(env, 'POST', 'customers/' + user.stripe_customer, { metadata: { discord_id: me.id, discord_username: me.username } });
    const sub = (await customerSubs(env, user.stripe_customer))[0];
    if (sub && !Number(user.comp_tier)) tier = tierOfPrice(env, sub.items.data[0].price.id); // admin's pick wins
  }
  if (tier) await setTierRole(env, me.id, tier);
  if (login) {
    const h = await startSession(env, user.id, afterLogin(user, safeNext(getCookie(request, 'oneind_next'))));
    h.append('Set-Cookie', cookie('oneind_oauth', '', 0));
    h.append('Set-Cookie', cookie('oneind_next', '', 0));
    return new Response(null, { status: 302, headers: h });
  }
  const nx = getCookie(request, 'oneind_next');
  if (nx) { const go = safeNext(nx); if (go && go !== '/go') { const h = new Headers({ Location: go }); h.append('Set-Cookie', cookie('oneind_oauth', '', 0)); h.append('Set-Cookie', cookie('oneind_next', '', 0)); return new Response(null, { status: 302, headers: h }); } }
  return back('?linked=1');
}
