// Node 22+ with node:sqlite. The only network calls are local test doubles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { db, SESSION_COOKIE, signSession } from '../functions/_lib.js';
import { staffTable } from '../functions/_staff.js';
import * as page from '../functions/members/charting.js';
import * as api from '../functions/api/chart-inputs.js';

const sql = new DatabaseSync(':memory:');
const env = {
  ADMIN_EMAILS: 'owner@example.test,other@example.test',
  CHART_BUILD_REF: 'ab'.repeat(20),
  SESSION_SECRET: crypto.randomUUID(), GITHUB_TOKEN: crypto.randomUUID(),
  DIGEST_CHANNEL_ID: '26', DISCORD_BOT_TOKEN: 'mock-discord',
  DB: { prepare(query) {
    const statement = sql.prepare(query);
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      async first() { return statement.get(...args) ?? null; },
      async run() { statement.run(...args); return {success:true}; }
    };
  } }
};
await db(env);
await staffTable(env);
const insert = sql.prepare("INSERT INTO users (id,email,pw_hash,pw_salt,created,email_ok,comp_tier) VALUES (?,?,'!','',0,?,?)");
for (const [id,verified,tier] of [['owner',1,0],['staff',1,0],['other',0,2],
  ['paid',1,2],['guest',1,0],['former',1,2],['unverified',0,0],['bad',1,0]]) {
  insert.run(id, id === 'bad' ? 'not-an-email' : id+'@example.test', verified, tier);
}
sql.exec("INSERT INTO staff (email,active,perms) VALUES ('staff@example.test',1,'{}')," +
  "('former@example.test',0,'{}'),('unverified@example.test',1,'{}'),('not-an-email',1,'{}')");

const chart = '<!doctype html><title>Private chart fixture</title>';
const endpoints = [[page,'/members/charting'],[api,'/api/chart-inputs']];
async function cookie(uid, exp = Math.floor(Date.now()/1000)+120, secret = env.SESSION_SECRET) {
  return SESSION_COOKIE+'='+encodeURIComponent(await signSession(secret,{uid,exp}));
}
function call([route,path], auth = '', custom = env, method = 'GET') {
  const request = new Request('https://example.test'+path+'?ref=untrusted&repo=untrusted&file=other', {
    method, headers: {Cookie:auth, Authorization:'client-only'}
  });
  return (method === 'GET' ? route.onRequestGet : route.onRequest)({request,env:custom});
}
function safe(response) {
  const h = response.headers;
  assert.equal(h.get('cache-control'),'private, no-store');
  assert.equal(h.get('cdn-cache-control'),'no-store');
  assert.equal(h.get('x-content-type-options'),'nosniff');
  assert.equal(h.get('x-frame-options'),'DENY');
  assert.equal(h.get('referrer-policy'),'no-referrer');
  assert.equal(h.get('cross-origin-resource-policy'),'same-origin');
  assert.equal(h.get('location'),null);
  assert.equal(h.get('set-cookie'),null);
  assert.match(h.get('content-security-policy'),/frame-ancestors 'none'/);
  assert.doesNotMatch(h.get('content-security-policy'),/unsafe-eval|https:|\*/);
}
async function denied(response, status) {
  safe(response);
  assert.equal(response.status,status);
  const text = await response.text();
  assert.ok(!text.includes(env.GITHUB_TOKEN));
  assert.doesNotMatch(text,/Private chart fixture|bot-token|voice-bot|github|upstream|stack|discord/i);
}

test('unauthenticated, malformed, expired, deleted and wrong-role requests cannot reach either source', async t => {
  const network = t.mock.method(globalThis,'fetch',async () => { throw new Error('unexpected network'); });
  const valid = await cookie('owner');
  for (const endpoint of endpoints) {
    for (const auth of ['',SESSION_COOKIE+'=%', SESSION_COOKIE+'=bad', valid+'.extra', valid+'; '+valid,
        await cookie('owner',1), await cookie('owner','invalid'), await cookie('deleted'),
        await cookie('owner',Date.now()/1000 + 200,'wrong-secret')]) {
      await denied(await call(endpoint,auth),401);
    }
    for (const id of ['paid','guest','former','other','unverified','bad']) {
      await denied(await call(endpoint,await cookie(id)),403);
    }
    await denied(await call(endpoint,valid,{...env,SESSION_SECRET:''}),401);
    await denied(await call(endpoint,valid,{...env,DB:null}),503);
    for (const method of ['POST','PUT','HEAD','OPTIONS']) {
      const res = await call(endpoint,valid,env,method);
      await denied(res,405);
      assert.equal(res.headers.get('allow'),'GET');
    }
  }
  assert.equal(network.mock.callCount(),0);
});

test('owner and active staff get only the pinned raw HTML with minimal browser permissions', async t => {
  const requests = [];
  t.mock.method(globalThis,'fetch',async (url,opts) => {
    requests.push([url,opts]);
    return new Response(chart,{headers:{'Set-Cookie':'private-header','Cache-Control':'public'}});
  });
  for (const [id,repo] of [['owner',undefined],['staff','my-team/private.repo']]) {
    const r = await call(endpoints[0],await cookie(id),{...env,DIGEST_REPO:repo});
    safe(r);
    assert.equal(r.status,200);
    assert.match(r.headers.get('content-type'),/^text\/html/);
    const csp = r.headers.get('content-security-policy');
    for (const rule of ["default-src 'none'", "script-src 'unsafe-inline'", "style-src 'unsafe-inline'",
        "font-src 'self'", "img-src 'self'", "connect-src 'self'", "base-uri 'none'", "form-action 'none'"]) {
      assert.ok(csp.split('; ').includes(rule));
    }
    assert.equal(await r.text(),chart);
    const [url,opts] = requests.at(-1);
    const parsed = new URL(url);
    assert.equal(parsed.origin,'https://api.github.com');
    assert.equal(parsed.pathname,'/repos/'+(repo || 'jpeezy4197/voice-bot')+'/contents/charting/index.html');
    assert.equal(parsed.search,'?ref='+env.CHART_BUILD_REF);
    assert.equal(opts.redirect,'manual');
    assert.equal(opts.cf.cacheTtl,0);
    assert.equal(opts.headers['Cache-Control'],'no-store');
    assert.equal(opts.headers.Accept,'application/vnd.github.raw+json');
    assert.equal(opts.headers.Authorization,'Bearer '+env.GITHUB_TOKEN);
    assert.equal(new Headers(opts.headers).has('Cookie'),false);
    assert.equal(JSON.stringify(opts).includes('client-only'),false);
  }
  assert.equal(requests.length,2);
});

test('a Pages runtime without redirect error mode can load the chart and never follows a redirect', async t => {
  const auth = await cookie('owner');
  const network = t.mock.method(globalThis,'fetch',async (url,opts) => {
    if (!['follow','manual'].includes(opts.redirect)) throw new TypeError('Unsupported redirect mode');
    assert.equal(opts.redirect,'manual');
    assert.equal(opts.headers.Authorization,'Bearer '+env.GITHUB_TOKEN);
    return new Response('\n' + chart);
  });
  const response = await call(endpoints[0],auth,{...env,GITHUB_TOKEN:' ' + env.GITHUB_TOKEN + '\n'});
  assert.equal(response.status,200);
  assert.equal(await response.text(),chart);
  for (const status of [301,302,303,307,308]) {
    network.mock.mockImplementation(async () => Response.redirect('https://example.test/other',status));
    const r = await call(endpoints[0],auth);
    await denied(r.clone(),503);
    assert.match(await r.text(),/CHART-REDIRECT/);
  }
  assert.equal(network.mock.callCount(),6);
});

test('only authorized users receive a fixed failure code and no private error details', async t => {
  const network = t.mock.method(globalThis,'fetch',async () => { throw new Error(env.GITHUB_TOKEN); });
  const auth = await cookie('staff');
  const verify = async (code,custom=env) => {
    const r = await call(endpoints[0],auth,custom);
    await denied(r.clone(),503);
    assert.ok((await r.text()).includes('CHART-'+code));
  };
  await verify('SETUP',{...env,GITHUB_TOKEN:''});
  await verify('CONNECTION');
  for (const [status,code] of [[401,'SOURCE'],[403,'SOURCE'],[404,'SOURCE'],[503,'RESPONSE'],[200,'DOCUMENT']]) {
    network.mock.mockImplementation(async () => new Response(env.GITHUB_TOKEN,{status}));
    await verify(code);
  }
  for (const token of ['',await cookie('paid')]) {
    const r = await call(endpoints[0],token);
    assert.doesNotMatch(await r.text(),/CHART-/);
  }
  assert.equal(network.mock.callCount(),6);
});

test('the deployed default is a fixed private revision when no override is configured', async t => {
  const {CHART_BUILD_REF, ...withoutOverride} = env;
  const network = t.mock.method(globalThis, 'fetch', async () => new Response(chart));
  const r = await call(endpoints[0], await cookie('staff'), withoutOverride);
  assert.equal(r.status, 200);
  const upstream = new URL(network.mock.calls[0].arguments[0]);
  assert.match(upstream.search, /^\?ref=[a-f0-9]{40}$/);
});

test('invalid repository configuration, failed fetches, redirects, partial files and invalid markup all fail closed', async t => {
  const auth = await cookie('owner');
  const network = t.mock.method(globalThis,'fetch',async () => { throw new Error('upstream '+env.GITHUB_TOKEN); });
  for (const changes of [{CHART_BUILD_REF:'main'}, {CHART_BUILD_REF:''}, {GITHUB_TOKEN:''},{DIGEST_REPO:'../x'},{DIGEST_REPO:'a/..'},
      {DIGEST_REPO:'a/b?ref=oops'},{DIGEST_REPO:'https://example.test/other'}]) {
    await denied(await call(endpoints[0],auth,{...env,...changes}),503);
  }
  assert.equal(network.mock.callCount(),0);
  await denied(await call(endpoints[0],auth),503);
  for (const res of [Response.redirect('https://example.test/x'), new Response(chart,{status:206}),
      new Response('upstream '+env.GITHUB_TOKEN,{status:404}), Response.json({error:'upstream'}),
      new Response('error '+chart),{status:200,redirected:true,text:async () => chart}]) {
    network.mock.mockImplementation(async () => res);
    await denied(await call(endpoints[0],auth),503);
  }
});

test('API uses the digest only, does not grant membership, and immediately honors staff revocation', async t => {
  t.mock.timers.enable({apis:['Date'], now:new Date('2026-12-14T15:00:00Z')});
  const network = t.mock.method(globalThis,'fetch',async () => Response.json([]));
  for (const uid of ['owner','staff']) {
    const response = await call(endpoints[1],await cookie(uid));
    safe(response);
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{session:'2026-12-14',state:'waiting',date:null,block:null});
    assert.equal(sql.prepare('SELECT comp_tier FROM users WHERE id=?').get(uid).comp_tier,0);
    assert.equal(network.mock.calls.at(-1).arguments[0],'https://discord.com/api/v10/channels/26/messages?limit=50');
  }
  const auth = await cookie('staff');
  sql.exec("UPDATE staff SET active=0 WHERE email='staff@example.test'");
  try {
    for (const endpoint of endpoints) await denied(await call(endpoint,auth),403);
    assert.equal(network.mock.callCount(),2);
  } finally {
    sql.exec("UPDATE staff SET active=1 WHERE email='staff@example.test'");
  }
});

test('replay and classic views require the same staff access and request fixed documents', async t => {
  const network = t.mock.method(globalThis, 'fetch', async () => new Response(chart));
  for (const [query,name] of [['replay=1','index.html'],['view=classic','classic.html'],['view=../other','index.html']]) {
    const request = async auth => page.onRequestGet({
      env, request:new Request('https://example.test/members/charting/?'+query,{headers:{Cookie:auth}})
    });
    await denied(await request(''),401);
    await denied(await request(await cookie('paid')),403);
    const result=await request(await cookie('staff'));
    assert.equal(result.status,200);
    safe(result);
    const url=new URL(network.mock.calls.at(-1).arguments[0]);
    assert.equal(url.pathname,'/repos/jpeezy4197/voice-bot/contents/charting/'+name);
    assert.equal(url.search,'?ref='+env.CHART_BUILD_REF);
  }
  assert.equal(network.mock.callCount(),3);
});
