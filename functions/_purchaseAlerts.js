import {notifyPurchases, tierOfPrice, stripe} from './_lib.js';

export function money(amount,currency) {
  if (!Number.isInteger(amount) || !currency) return '';
  return new Intl.NumberFormat('en-US',{style:'currency',currency}).format(amount/100);
}

// Keep Discord failures separate from billing and access changes.
export async function postOnce(env,key,content,at) {
  if (!env.PURCHASES_WEBHOOK_URL || !key) return;
  try {
    const stamp = new Date(at*1000).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'});
    const db=env.DB;
    await db.prepare('CREATE TABLE IF NOT EXISTS purchase_posts (id TEXT PRIMARY KEY, created INTEGER)').run();
    const claim=await db.prepare('INSERT OR IGNORE INTO purchase_posts VALUES (?, unixepoch())').bind(key).run();
    if (!claim.meta.changes) return;
    try {
      for(let i=0;i<3;i++){
        const res=await notifyPurchases(env,content.slice(0,1900)+'\n'+stamp+' ET');
        if(res.ok)return;
        if(res.status!==429 && res.status<500)break;
        const delay=Number(res.headers.get('retry-after'))||1;
        if(delay>4 || i===2)break;
        await new Promise(resolve=>setTimeout(resolve,delay*1000));
      }
    } catch {}
    await db.prepare('DELETE FROM purchase_posts WHERE id=?').bind(key).run();
    console.error('Purchase alert not confirmed');
  } catch { console.error('Purchase alert unavailable'); }
}

export async function accepted(env,sub,content,at){
  if(!env.PURCHASES_WEBHOOK_URL)return;
  let invoice=sub.latest_invoice;
  try {
    if(typeof invoice==='string')invoice=await stripe(env,'GET','invoices/'+invoice);
    if(invoice?.status==='paid') content+=' · Paid '+money(invoice.amount_paid,invoice.currency);
  }catch{}
  return postOnce(env,'accepted:'+sub.id,content,at);
}

export async function billingAlert(env,event){
  if(!env.PURCHASES_WEBHOOK_URL || event.livemode!==true)return;
  const o=event.data.object;
  const prev=event.data.previous_attributes || {};
  let key,title;
  if(event.type==='invoice.paid'){
    // Checkout and manual waitlist acceptance already announce the initial sale.
    if(o.billing_reason==='subscription_create'||o.amount_paid<=0||o.paid_out_of_band)return;
    title=(o.billing_reason==='subscription_cycle'?'💰 **RENEWAL**':'💰 **MEMBERSHIP PAYMENT**')+' · '+money(o.amount_paid,o.currency);
    key='paid:'+o.id;
  }else if(event.type==='invoice.payment_failed'){
    title='🔴 **PAYMENT FAILED** · '+money(o.amount_remaining??o.amount_due,o.currency);
    key='failed:'+o.id+':'+(o.attempt_count??event.id);
  }else if(event.type==='customer.subscription.deleted'){
    title='⛔ **MEMBERSHIP ENDED**';
    key='ended:'+o.id;
  }else if(event.type==='customer.subscription.updated' && (o.cancel_at_period_end||o.cancel_at) &&
    (prev.cancel_at_period_end===false||prev.cancel_at===null)){
    title='⚠️ **CANCELLATION SCHEDULED**';
    key='scheduled:'+event.id;
  }else return;
  const lines=o.lines?.data || o.items?.data || [];
  const tier=lines.map(l=>l.pricing?.price_details?.price||l.price?.id||l.plan?.id)
    .filter(Boolean).map(id=>tierOfPrice(env,id)).find(Boolean);
  if(!tier || !o.id)return;
  const ref=typeof o.customer==='string'?o.customer:o.customer?.id;
  return postOnce(env,key,title+' · Tier '+tier+(ref?' · Customer …'+ref.slice(-6):''),event.created);
}
