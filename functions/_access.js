// Who gets into the members area, and at which tier.
// Highest of: a website (Stripe) plan, access given by the admin, or a tier role in Discord
// (covers Whop and Discord Server Shop buyers once their Discord is linked).
import { customerSubs, tierOfPrice } from './_lib.js';

// Discord tier roles from every way to buy. Override with env DISCORD_TIER1_ROLES / DISCORD_TIER2_ROLES (comma lists).
const T1 = ['1570899541170061502', '1581429307136417974']; // Server Shop Tier 1, Whop/website Tier 1
const T2 = ['1570901721549381825', '1524670145463582730']; // Server Shop (managed) Tier 2, Tier 2 ALL-ACCESS
const list = (v, d) => (v ? String(v).split(/[,\s]+/).filter(Boolean) : d);

export async function discordTier(env, discordId) {
  if (!discordId || !env.DISCORD_BOT_TOKEN) return 0;
  const r = await fetch(`https://discord.com/api/v10/guilds/${env.GUILD_ID}/members/${discordId}`, { headers: { Authorization: 'Bot ' + env.DISCORD_BOT_TOKEN } });
  if (!r.ok) return 0;
  const roles = (await r.json()).roles || [];
  const t2 = [...list(env.DISCORD_TIER2_ROLES, T2), env.TIER2_ROLE_ID], t1 = [...list(env.DISCORD_TIER1_ROLES, T1), env.TIER1_ROLE_ID];
  if (roles.some(x => t2.includes(x))) return 2;
  if (roles.some(x => t1.includes(x))) return 1;
  return 0;
}

export async function websiteTier(env, user) {
  if (!user.stripe_customer) return { tier: 0, sub: null };
  const sub = (await customerSubs(env, user.stripe_customer))[0];
  return { tier: sub ? tierOfPrice(env, sub.items.data[0].price.id) : 0, sub };
}

export async function accessFor(env, user, known) {
  const web = known || await websiteTier(env, user);
  const comp = Number(user.comp_tier) || 0;
  let disc = 0;
  if (web.tier < 2 && comp < 2) { try { disc = await discordTier(env, user.discord_id); } catch { /* Discord down: website + comp still count */ } }
  const tier = Math.max(web.tier, comp, disc);
  const source = !tier ? null : web.tier === tier ? 'website' : comp === tier ? 'admin' : 'discord';
  return { tier, source };
}
