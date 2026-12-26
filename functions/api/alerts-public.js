// GET /api/alerts-public -> the latest RADAR alerts for the home page pop-up.
// Public on purpose: ONLY ticker, price and time. The setup name and direction never leave the server.
import { json } from '../_lib.js';
import { alerts } from '../_feeds.js';

export async function onRequestGet(context) {
  try {
    const list = (await alerts(context.env, 5)).filter(x => x.price && x.sym).map(x => ({ at: x.at, sym: x.sym, price: x.price }));
    return json({ alerts: list });
  } catch { return json({ alerts: [] }); }
}
