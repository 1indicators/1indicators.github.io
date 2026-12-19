// Server only. No customer contact details in logs, messages or delivery keys.
function describe(env, event) {
  const o = event.data.object;
  const wait = event.type === 'site.waitlist';
  if (!wait && event.livemode !== true) return;
  const lines = o.lines?.data || o.items?.data || [];
  const prices = lines.map(l => l.pricing?.price_details?.price || l.price?.id || l.plan?.id).filter(Boolean);
  const tier = wait ? Number(o.tier) : prices.includes(env.STRIPE_PRICE_TIER2) ? 2 :
    prices.includes(env.STRIPE_PRICE_TIER1) ? 1 : 0;
  if (![1,2].includes(tier) || !o.id) return;
  let title, key;
  if (wait) {
    title = 'Waitlist signup (no charge)';
    key = 'wait:' + o.id;
  } else if (event.type === 'customer.subscription.deleted') {
    title = 'Membership ended';
    key = 'ended:' + o.id;
  } else if (event.type === 'customer.subscription.updated' &&
    (o.cancel_at_period_end || o.cancel_at) &&
    (event.data.previous_attributes?.cancel_at_period_end === false ||
     event.data.previous_attributes?.cancel_at === null)) {
    title = 'Cancellation scheduled';
    key = 'scheduled:' + event.id;
  } else if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
    const paid = event.type === 'invoice.paid';
    const amount = paid ? o.amount_paid : o.amount_remaining ?? o.amount_due;
    if (!(amount > 0) || (paid && o.paid_out_of_band)) return;
    const money = new Intl.NumberFormat('en-US',{style:'currency',currency:o.currency}).format(amount/100);
    const label = o.billing_reason === 'subscription_create' ? 'New membership' :
      o.billing_reason === 'subscription_cycle' ? 'Renewal' : 'Membership payment';
    title = (paid ? label : 'Payment failed') + ' ' + money;
    key = paid ? 'paid:' + o.id : 'failed:' + o.id + ':' + (o.attempt_count ?? event.id);
  } else return;
  const time = new Date(event.created*1000).toLocaleString('en-US',{
    timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'
  });
  return { key, body: '#1INDICATORS | ' + title + ' | Tier ' + tier + ' | ' + time + ' ET' };
}

async function deliver(env, event) {
  const alert = describe(env,event);
  if (!alert) return;
  const db = env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS owner_sms (id TEXT PRIMARY KEY, state TEXT, created INTEGER)').run();
  const claim = await db.prepare("INSERT OR IGNORE INTO owner_sms VALUES (?, 'pending', unixepoch())").bind(alert.key).run();
  if (!claim.meta.changes) return;
  let state = 'unknown';
  try {
    const response = await fetch('https://api.twilio.com/2010-04-01/Accounts/'+env.TWILIO_ACCOUNT_SID+'/Messages.json',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Basic '+btoa(env.TWILIO_API_KEY+':'+env.TWILIO_API_SECRET)},
      body:new URLSearchParams({From:env.TWILIO_FROM,To:env.OWNER_SMS_TO,Body:alert.body})
    });
    state = response.ok ? 'accepted' : 'rejected';
    if (!response.ok) console.error('Owner SMS rejected',response.status);
  } finally {
    await db.prepare('UPDATE owner_sms SET state=? WHERE id=?').bind(state,alert.key).run();
  }
}

export function ownerSms(context,event) {
  const {env} = context;
  if (env.OWNER_SMS_ENABLED !== '1' || !env.TWILIO_API_SECRET || !/^SK[a-f0-9]{32}$/i.test(env.TWILIO_API_KEY) ||
      !/^AC[a-f0-9]{32}$/i.test(env.TWILIO_ACCOUNT_SID) ||
      ![env.TWILIO_FROM,env.OWNER_SMS_TO].every(n=>/^\+[1-9]\d{7,14}$/.test(n))) return;
  context.waitUntil(deliver(env,event).catch(()=>console.error('Owner SMS delivery unconfirmed')));
}
