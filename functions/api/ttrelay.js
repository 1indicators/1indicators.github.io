// SEND TO TIKTOK (J 11:42am ET 20 Dec "can we set it up in the studio so we can go tik tok live here").
// TikTok only takes RTMP, which a browser can't speak, and Cloudflare Stream can't restream a WebRTC input.
// So the Studio tab encodes the vertical picture itself (assets/ttsend.js: H.264 + AAC packed as RTMP messages)
// and sends them over a WebSocket to this relay. The relay opens the TCP connection to TikTok, does the RTMP
// handshake and the connect / createStream / publish steps with the stream key (kept only in D1, settings rtc_tt,
// saved by the head admin in the Studio, never sent to a browser), then passes the media bytes straight through.
//
// INSTAGRAM (J 11:46am ET 20 Dec "can we also replicate it to instagram"): same relay, ?p=ig, settings rtc_ig (RTMPS from Instagram Live Producer).
// GET /api/ttrelay?p=tt|ig  (Upgrade: websocket)   -> text {ok:true} when TikTok accepted the stream, {error} if not.
import { connect } from 'cloudflare:sockets';
import { currentUser, json, db, sameOrigin } from '../_lib.js';
import { isAdmin } from './admin.js';
import { staffOf } from '../_staff.js';

const S = (d, k) => d.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first().then(r => r?.v || null);
const CHUNK = 4096;

// ---- AMF0 ----
const te = new TextEncoder();
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
const aStr = s => { const b = te.encode(s); return cat(Uint8Array.of(2, b.length >> 8, b.length & 255), b); };
const aNum = n => { const b = new Uint8Array(9); b[0] = 0; new DataView(b.buffer).setFloat64(1, n); return b; };
const aNull = () => Uint8Array.of(5);
const aObj = o => cat(Uint8Array.of(3), ...Object.entries(o).map(([k, v]) => { const kb = te.encode(k); return cat(Uint8Array.of(kb.length >> 8, kb.length & 255), kb, typeof v === 'number' ? aNum(v) : aStr(String(v))); }), Uint8Array.of(0, 0, 9));

// one RTMP message, cut into chunks (type 0 header first, type 3 after)
export function rtmpMsg(csid, type, msid, ts, body, size = CHUNK) {
  const ext = ts >= 0xffffff, t = ext ? 0xffffff : ts, parts = [];
  const h = new Uint8Array(12 + (ext ? 4 : 0)); const dv = new DataView(h.buffer);
  h[0] = csid & 63; h[1] = t >> 16; h[2] = (t >> 8) & 255; h[3] = t & 255;
  h[4] = body.length >> 16; h[5] = (body.length >> 8) & 255; h[6] = body.length & 255; h[7] = type; dv.setUint32(8, msid, true);
  if (ext) dv.setUint32(12, ts);
  for (let o = 0; o < body.length || o === 0; o += size) {
    if (o) { const c = new Uint8Array(1 + (ext ? 4 : 0)); c[0] = 0xc0 | (csid & 63); if (ext) new DataView(c.buffer).setUint32(1, ts); parts.push(c); } else parts.push(h);
    parts.push(body.subarray(o, o + size)); if (!body.length) break;
  }
  return cat(...parts);
}
const cmd = (msid, ...vals) => rtmpMsg(3, 20, msid, 0, cat(...vals)); /* Set Chunk Size goes out first, so everything after uses 4096 */

// "rtmp://push.example.com:1935/app/sub" -> parts. RTMPS uses TLS on port 443.
export function parseUrl(raw) {
  const m = /^(rtmps?):\/\/([A-Za-z0-9.-]+)(?::(\d{2,5}))?\/(.+?)\/?$/.exec(String(raw || '').trim());
  if (!m) return null;
  const tls = m[1] === 'rtmps', port = +(m[3] || (tls ? 443 : 1935));
  return { tls, host: m[2], port, app: m[4], tcUrl: `${m[1]}://${m[2]}${m[3] ? ':' + m[3] : ''}/${m[4]}` };
}

export async function onRequestGet(context) {
  const { env, request } = context;
  if ((request.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ error: 'ws' }, 426);
  if (!sameOrigin(request, env)) return json({ error: 'origin' }, 403);
  const user = await currentUser(context);
  if (!user) return json({ error: 'signin' }, 401);
  if (!isAdmin(env, user) && !(await staffOf(env, user))) return json({ error: 'host' }, 403);
  const d = await db(env);
  const pq = new URL(request.url).searchParams.get('p'), plat = pq === 'ig' ? 'ig' : pq === 'yv' ? 'yv' : 'tt'; /* yv = YouTube vertical: a second YouTube stream key (J 3:08pm ET 20 Dec) */
  let cfg = null; try { cfg = JSON.parse((await S(d, 'rtc_' + plat)) || 'null'); } catch { /* none */ }
  const u = cfg && parseUrl(cfg.url);

  const pair = new WebSocketPair(), [client, ws] = Object.values(pair);
  ws.accept();
  const say = o => { try { ws.send(JSON.stringify(o)); } catch { /* closed */ } };
  if (!u || !cfg.key) { say({ error: 'nokey' }); ws.close(1000, 'nokey'); return new Response(null, { status: 101, webSocket: client }); }

  let sock = null, w = null, open = true, ready = false, chain = Promise.resolve();
  const end = (why) => { if (!open) return; open = false; if (why) say({ error: why }); try { ws.close(1000, 'end'); } catch { /* */ } try { w && w.releaseLock(); } catch { /* */ } try { sock && sock.close(); } catch { /* */ } };
  const write = b => { chain = chain.then(() => open && w.write(b)).catch(() => end('tiktok-closed')); return chain; };

  ws.addEventListener('message', e => { if (!ready || !open || typeof e.data === 'string') return; write(new Uint8Array(e.data)); });
  ws.addEventListener('close', () => end());
  ws.addEventListener('error', () => end());

  const run = async () => {
    try { sock = connect({ hostname: u.host, port: u.port }, { secureTransport: u.tls ? 'on' : 'off', allowHalfOpen: false }); await sock.opened; }
    catch { return end('connect'); }
    w = sock.writable.getWriter();
    const rd = sock.readable.getReader();
    let buf = new Uint8Array(0);
    const more = async () => { const { value, done } = await rd.read(); if (done) throw new Error('closed'); buf = cat(buf, value); };
    const need = async n => { while (buf.length < n) await more(); };
    try {
      // handshake: C0 C1 -> S0 S1 S2 -> C2
      const c1 = new Uint8Array(1536); crypto.getRandomValues(c1.subarray(8)); c1.fill(0, 0, 8);
      await write(cat(Uint8Array.of(3), c1));
      await need(1 + 1536 * 2); const s1 = buf.slice(1, 1537); buf = buf.slice(3073);
      await write(s1);
      // our chunk size, then connect
      const cs = new Uint8Array(4); new DataView(cs.buffer).setUint32(0, CHUNK);
      await write(rtmpMsg(2, 1, 0, 0, cs, 128));
      await write(cmd(0, aStr('connect'), aNum(1), aObj({ app: u.app, type: 'nonprivate', flashVer: 'FMLE/3.0 (compatible; FMSc/1.0)', tcUrl: u.tcUrl })));
      const txt = () => new TextDecoder('latin1').decode(buf);
      const waitFor = async (re, ms) => { const until = Date.now() + ms; while (!re.test(txt())) { if (Date.now() > until) throw new Error('timeout'); await Promise.race([more(), new Promise(r => setTimeout(r, 250))]); } };
      await waitFor(/_result|_error/, 10000);
      if (/_error|Connect\.Rejected/.test(txt())) throw new Error('rejected');
      buf = new Uint8Array(0);
      // these go out with our chunk size (4096) now
      const c2 = (...v) => rtmpMsg(3, 20, 0, 0, cat(...v));
      await write(c2(aStr('releaseStream'), aNum(2), aNull(), aStr(cfg.key)));
      await write(c2(aStr('FCPublish'), aNum(3), aNull(), aStr(cfg.key)));
      await write(c2(aStr('createStream'), aNum(4), aNull()));
      await waitFor(/_result[\s\S]*?\x00\x40\x10\x00{6}\x05\x00/, 10000); // _result for transaction 4, then the stream id
      const t = buf, mark = [0x00, 0x40, 0x10, 0, 0, 0, 0, 0, 0, 0x05, 0x00]; let sid = 1;
      for (let i = 0; i + mark.length + 8 <= t.length; i++) { if (mark.every((b, j) => t[i + j] === b)) { sid = new DataView(t.buffer, t.byteOffset + i + mark.length, 8).getFloat64(0) || 1; break; } }
      buf = new Uint8Array(0);
      await write(rtmpMsg(4, 20, sid, 0, cat(aStr('publish'), aNum(5), aNull(), aStr(cfg.key), aStr('live'))));
      await waitFor(/onStatus/, 10000);
      if (/BadName|Publish\.Denied|Failed|Rejected/.test(txt()) && !/Publish\.Start/.test(txt())) throw new Error('denied');
      ready = true; say({ ok: true, sid, chunk: CHUNK });
    } catch (e) { return end(e.message === 'denied' || e.message === 'rejected' ? 'denied' : e.message === 'timeout' ? 'timeout' : 'tiktok-closed'); }
    // keep reading (and drop) what TikTok sends, so its side never stalls; tell the Studio when it hangs up
    try { for (;;) { const { done } = await rd.read(); if (done) break; } } catch { /* closed */ }
    end('tiktok-closed');
  };
  context.waitUntil ? context.waitUntil(run()) : run();
  return new Response(null, { status: 101, webSocket: client });
}
