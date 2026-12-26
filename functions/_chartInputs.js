// Server only. Call after the private chart's access check.
import { channels, readChannel, digestInputs } from './_feeds.js';

const eastern = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York', year: 'numeric', month: '2-digit',
  day: '2-digit', hour: '2-digit', hourCycle: 'h23'
});

// Use the exchange's local calendar, including DST. This is the normal
// weekly futures schedule, not a holiday or early-close calendar.
function sessionAt(now) {
  const p = {};
  for (const part of eastern.formatToParts(now)) p[part.type] = Number(part.value);
  const day = new Date(Date.UTC(p.year, p.month - 1, p.day + (p.hour >= 18 ? 1 : 0)));
  const closed = p.hour === 17 || day.getUTCDay() === 0 || day.getUTCDay() === 6;
  return {session: day.toISOString().slice(0, 10), closed};
}

function hasInputs({date, block}) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof block !== 'string') return false;
  const rows = block.split(/\r\n?|\n/);
  const headers = rows.filter(row => /^\s*DATE\b/i.test(row));
  if (headers.length !== 1 || headers[0] !== 'DATE,' + date) return false;
  // Check only CSV structure here. The private chart interprets row types.
  return rows.some(row => {
    const price = /^[A-Z][A-Z0-9_-]*,\s*(\d+(?:\.\d+)?)\s*(?:,|$)/i.exec(row);
    return price && Number.isFinite(Number(price[1])) && Number(price[1]) > 0;
  });
}

const empty = (session, state) => ({session, state, date: null, block: null});

export async function chartInputs(env, now = new Date()) {
  const {session, closed} = sessionAt(now);
  if (closed) return empty(session, 'closed');
  try {
    const messages = await readChannel(env, channels(env).digest);
    const data = await digestInputs(messages);
    // A real request can cross the close while waiting for Discord or the
    // encrypted file. An explicitly supplied timestamp is a fixed test clock.
    const current = arguments[1] === undefined ? sessionAt(new Date()) : {session, closed};
    if (current.closed) return empty(current.session, 'closed');
    if (current.session !== session || !data) return empty(current.session, 'waiting');
    if (!hasInputs(data)) return empty(session, 'unavailable');
    if (data.date !== session) return empty(session, 'waiting');
    return {session, state: 'ready', date: session, block: data.block};
  } catch {
    return empty(session, 'unavailable');
  }
}
