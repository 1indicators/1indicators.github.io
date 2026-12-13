import { createHmac } from 'node:crypto';
import * as L from '../functions/_lib.js';
import { onRequestPost as hook } from '../functions/api/stripe-webhook.js';
import { onRequestGet as checkout } from '../functions/api/checkout.js';
const assert=(c,m)=>{if(!c){console.log('FAIL',m);process.exitCode=1}else console.log('ok',m)};
// session
const tok=await L.signSession('s3cret',{id:'1',exp:Date.now()/1000+60});
assert((await L.verifySession('s3cret',tok))?.id==='1','session roundtrip');
assert(!(await L.verifySession('other',tok)),'wrong secret rejected');
assert(!(await L.verifySession('s3cret',tok.slice(0,-2)+'xx')),'tampered rejected');
const old=await L.signSession('s3cret',{id:'1',exp:1});assert(!(await L.verifySession('s3cret',old)),'expired rejected');
// stripe sig
const payload=JSON.stringify({type:'x'}),t=Math.floor(Date.now()/1000);
const sig=createHmac('sha256','whsec_x').update(`${t}.${payload}`).digest('hex');
assert(await L.verifyStripeSignature('whsec_x',payload,`t=${t},v1=${sig}`),'stripe sig ok');
assert(!(await L.verifyStripeSignature('whsec_x',payload+' ',`t=${t},v1=${sig}`)),'stripe sig tampered');
assert(!(await L.verifyStripeSignature('whsec_x',payload,`t=${t-1000},v1=${createHmac('sha256','whsec_x').update(`${t-1000}.${payload}`).digest('hex')}`)),'stripe old ts rejected');
assert(L.formEncode({a:{0:{price:'p',quantity:1}},b:'x y'})==='a%5B0%5D%5Bprice%5D=p&a%5B0%5D%5Bquantity%5D=1&b=x%20y','formEncode');
// webhook with mocked fetch
const env={STRIPE_WEBHOOK_SECRET:'whsec_x',GUILD_ID:'G',TIER1_ROLE_ID:'R1',TIER2_ROLE_ID:'R2',STRIPE_PRICE_TIER1:'p1',STRIPE_PRICE_TIER2:'p2',DISCORD_BOT_TOKEN:'b',PURCHASES_WEBHOOK_URL:'https://hook',STRIPE_SECRET_KEY:'sk',SITE_URL:'https://1indicators.com',SESSION_SECRET:'s3cret'};
let calls=[];globalThis.fetch=async(u,o={})=>{calls.push([o.method||'GET',String(u),o.body]);return new Response(JSON.stringify({data:[],id:'cus_1',url:'https://checkout.stripe.com/x'}),{status:200});};
async function send(ev){const p=JSON.stringify(ev),t=Math.floor(Date.now()/1000);const s=createHmac('sha256','whsec_x').update(`${t}.${p}`).digest('hex');calls=[];return hook({request:new Request('https://x/api/stripe-webhook',{method:'POST',body:p,headers:{'Stripe-Signature':`t=${t},v1=${s}`}}),env});}
let r=await send({type:'checkout.session.completed',data:{object:{mode:'subscription',client_reference_id:'U1',metadata:{tier:'2'},custom_fields:[{key:'tradingview',text:{value:'TVNAME'}}]}}});
assert(r.status===200,'webhook 200');
assert(calls.some(c=>c[0]==='PUT'&&c[1].endsWith('/guilds/G/members/U1/roles/R2')),'tier2 role added');
assert(calls.some(c=>c[0]==='DELETE'&&c[1].endsWith('/roles/R1')),'tier1 role removed');
assert(calls.some(c=>c[1]==='https://hook'&&c[2].includes('TVNAME')),'purchase posted with TV name');
await send({type:'customer.subscription.deleted',data:{object:{status:'canceled',metadata:{discord_id:'U1'},items:{data:[{price:{id:'p2'}}]}}}});
assert(calls.filter(c=>c[0]==='DELETE').length===2,'cancel removes both roles');
await send({type:'customer.subscription.updated',data:{object:{status:'active',metadata:{discord_id:'U1'},items:{data:[{price:{id:'p1'}}]}}}});
assert(calls.some(c=>c[0]==='PUT'&&c[1].endsWith('/roles/R1')),'downgrade gives tier1');
const bad=await hook({request:new Request('https://x',{method:'POST',body:'{}',headers:{'Stripe-Signature':'t=1,v1=00'}}),env});
assert(bad.status===400,'unsigned webhook rejected');
// checkout: not signed in -> login redirect
let c=await checkout({request:new Request('https://1indicators.com/api/checkout?tier=1'),env});
assert(c.headers.get('Location').startsWith('/auth/login?next='),'checkout requires login');
c=await checkout({request:new Request('https://1indicators.com/api/checkout?tier=1',{headers:{Cookie:'oneind_session='+encodeURIComponent(tok)}}),env});
assert(c.headers.get('Location')==='https://checkout.stripe.com/x','checkout redirects to stripe');
const cs=calls.find(x=>x[1].includes('checkout/sessions'));assert(cs&&decodeURIComponent(cs[2]).includes('line_items[0][price]=p1')&&decodeURIComponent(cs[2]).includes('custom_fields[0][key]=tradingview'),'checkout params');
