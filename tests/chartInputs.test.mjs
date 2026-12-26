// Run with node --test tests/chartInputs.test.mjs. All feeds are mocked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chartInputs } from '../functions/_chartInputs.js';
import { daily } from '../functions/_feeds.js';

const env = { DIGEST_CHANNEL_ID: '51', AUDIO_CHANNEL_ID: '52', DISCORD_BOT_TOKEN: 'test' };
const date = '2026-12-14', monday = new Date('2026-12-14T15:00:00Z');
const data = {date, block: 'DATE,' + date + '\r\nL1,7042.25\r\n'};
const empty = (session, state) => ({session, state, date: null, block: null});
const link = key => ({content: '[Copy](<https://example.test/copy-inputs/#k=' + key + '>)'});
const b64 = bytes => Buffer.from(bytes).toString('base64url');

async function fixture(value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.generateKey({name: 'AES-GCM', length: 256}, true, ['encrypt']);
  const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, new TextEncoder().encode(JSON.stringify(value)));
  const message = link(b64(await crypto.subtle.exportKey('raw', key)));
  return {message, file: {v: 1, iv: b64(iv), ct: b64(ct)}};
}

function feeds(t) {
  const mock = {messages: [], calls: [], status: 200, digestStatus: 200};
  t.mock.method(globalThis, 'fetch', async url => {
    const u = new URL(url);
    if (u.hostname === 'discord.com' && u.pathname.endsWith('/channels/51/messages')) {
      mock.calls.push('digest');
      return Response.json(mock.messages, {status: mock.digestStatus});
    }
    if (u.hostname === 'discord.com' && u.pathname.endsWith('/channels/52/messages')) {
      mock.calls.push('audio');
      return Response.json([{attachments: [{filename:'market-overview-2026-12-14.mp3'}]}]);
    }
    if (u.pathname.endsWith('/inputs.enc.json')) {
      mock.calls.push('inputs');
      mock.onFile?.();
      return Response.json(mock.file, {status: mock.status});
    }
    mock.calls.push('unexpected');
    throw new Error('Unexpected network call');
  });
  mock.set = async value => {
    const {message, file} = await fixture(value);
    mock.file = file;
    mock.messages = [{content:'unrelated'}, message, link('older')];
  };
  return mock;
}

test('latest link only, exact public contract, no audio or PDF required', async t => {
  const mock = feeds(t);
  await mock.set({...data, privateField: 'not returned'});
  assert.deepEqual(await chartInputs(env, monday), {session:date, state:'ready', ...data});
  assert.deepEqual(mock.calls, ['digest','inputs']);
});

test('winter, summer, DST transitions, maintenance, weekend and calendar rollover', async t => {
  const mock = feeds(t);
  for (const [timestamp, session, state] of [
    ['2026-12-13T22:59:59Z','2026-12-13','closed'],
    ['2026-12-13T23:00:00Z','2026-12-14','waiting'],
    ['2026-12-14T05:00:00Z','2026-12-14','waiting'],
    ['2026-12-14T21:59:59Z','2026-12-14','waiting'],
    ['2026-12-14T22:00:00Z','2026-12-14','closed'],
    ['2026-12-14T23:00:00Z','2026-12-15','waiting'],
    ['2026-12-18T23:30:00Z','2026-12-19','closed'],
    ['2026-12-19T14:00:00Z','2026-12-19','closed'],
    ['2026-03-08T21:59:59Z','2026-03-08','closed'],
    ['2026-03-08T22:00:00Z','2026-03-09','waiting'],
    ['2026-11-01T22:59:59Z','2026-11-01','closed'],
    ['2026-11-01T23:00:00Z','2026-11-02','waiting'],
    ['2026-08-31T21:00:00Z','2026-08-31','closed'],
    ['2026-08-31T22:00:00Z','2026-09-01','waiting'],
    ['2026-12-31T23:00:00Z','2027-01-01','waiting']
  ]) {
    mock.calls = [];
    assert.deepEqual(await chartInputs(env, new Date(timestamp)), empty(session, state), timestamp);
    assert.deepEqual(mock.calls, state === 'closed' ? [] : ['digest']);
  }
});

test('both dates and a positive numeric CSV row are required', async t => {
  const mock = feeds(t);
  for (const block of [null, '', 'L1,7042', 'DATE,'+date, 'DATE,'+date+'\nTITLE,text',
      'DATE,'+date+'\nL1,0', 'DATE,'+date+'\nL1,5x', 'DATE,'+date+'\nL1,NaN',
      'DATE,2026-12-11\nL1,7042', 'DATE,'+date+',extra\nL1,7042',
      data.block+'DATE,'+date, data.block+' date,2026-12-11']) {
    await mock.set({date, block});
    assert.deepEqual(await chartInputs(env, monday), empty(date,'unavailable'));
  }
  await mock.set({date:'2026-12-11', block:data.block});
  assert.deepEqual(await chartInputs(env, monday), empty(date,'unavailable'));
});

test('stale and future sessions never return a previous or premature block', async t => {
  const mock = feeds(t);
  await mock.set(data);
  for (const d of ['2026-12-11', '2026-12-15']) {
    assert.deepEqual(await chartInputs(env, new Date(d+'T15:00:00Z')), empty(d, 'waiting'));
  }
});

test('a failure never retries older messages or leaks earlier input data', async t => {
  const mock = feeds(t);
  await mock.set(data);
  mock.messages.unshift(link('bad'));
  assert.deepEqual(await chartInputs(env, monday), empty(date,'unavailable'));
  assert.deepEqual(mock.calls, ['digest','inputs']);
  mock.messages.shift();
  mock.status = 503;
  assert.deepEqual(await chartInputs(env, monday), empty(date,'unavailable'));
  mock.status = 200;
  mock.digestStatus = 429;
  assert.deepEqual(await chartInputs(env, monday), empty(date,'unavailable'));
});

test('an in-flight production request crossing the session close discards the old block', async t => {
  t.mock.timers.enable({apis:['Date'], now:new Date('2026-12-14T21:59:59Z')});
  const mock = feeds(t);
  await mock.set(data);
  mock.onFile = () => t.mock.timers.tick(1000);
  assert.deepEqual(await chartInputs(env), empty(date,'closed'));
});

test('existing daily feed keeps opt-in decryption, PDF, audio and graceful failure', async t => {
  const mock = feeds(t);
  await mock.set(data);
  mock.messages[1].attachments = [{filename:'DIGEST_December-14-2026.pdf'}];
  assert.equal((await daily(env,false)).inputs, null);
  assert.deepEqual(mock.calls, ['digest','audio']);
  const full = await daily(env,true);
  assert.deepEqual(full.inputs, data);
  assert.equal(full.digest.date, date);
  assert.equal(full.audio.date, date);
  mock.status = 503;
  assert.equal((await daily(env,true)).inputs, null);
});
