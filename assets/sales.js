// Admin sales dashboard (J 2:44am ET 15 Dec: "a better and more comprehensive sales dashboard").
// Everything is worked out in the browser from /api/admin: d.sales (paid invoices), d.list (subscriptions), d.signups.
// Stripe sales plus outside sales (Whop, Discord Server Shop) typed into the admin (src set on those rows).
import { enhance } from '/assets/sales-fx.js?v=1';
const DAY = 86400;
const PER = [['7d', '7D'], ['30d', '30D'], ['90d', '90D'], ['mtd', 'This month'], ['ytd', 'This year'], ['12m', '12M'], ['all', 'All']];
const KIND = { new: 'New', renewal: 'Renewal', change: 'Plan change', other: 'Other' };
const KC = { new: '#39ff14', renewal: '#2fb4ff', change: '#ffd400', other: '#9aa39a' };

export function mount(box, d, { money, esc }) {
  const LS = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const SS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const S = { per: LS('oneind_sd_per') || '30d', tier: +(LS('oneind_sd_tier') || 0), q: '', kind: '', more: 25, tab: LS('oneind_sd_tab') || 'overview' };
  const now = d.now || Math.floor(Date.now() / 1000);
  const m0 = (t => { const x = new Date(t * 1000); return Math.floor(new Date(x.getFullYear(), x.getMonth(), 1) / 1000); });
  const first = Math.min(now, ...d.sales.map(s => s.at), ...d.list.map(s => s.started || s.created || now), ...(d.signups || []).map(x => x[0]));
  const range = () => {
    const p = S.per, y = new Date(now * 1000).getFullYear();
    const a = p === '7d' ? now - 7 * DAY : p === '30d' ? now - 30 * DAY : p === '90d' ? now - 90 * DAY : p === 'mtd' ? m0(now) : p === 'ytd' ? Math.floor(new Date(y, 0, 1) / 1000) : p === '12m' ? now - 365 * DAY : first;
    return [a, now, now - a];
  };
  const tierOk = t => !S.tier || t === S.tier;
  const net = s => s.amount - (s.refunded || 0);
  const sum = (a, f) => a.reduce((x, y) => x + f(y), 0);
  const dshort = t => new Date(t * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const dlong = t => new Date(t * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const pct = (a, b) => (!b ? (a ? null : 0) : (a - b) / Math.abs(b) * 100);
  const delta = (a, b, inverse) => { const p = pct(a, b); if (p == null) return '<i class="sd-up">new</i>'; if (!p) return '<i class="sd-flat">no change</i>';
    const good = inverse ? p < 0 : p > 0; return `<i class="${good ? 'sd-up' : 'sd-dn'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p).toFixed(0)}%</i>`; };
  const live = x => ['active', 'trialing', 'past_due'].includes(x.status);
  const activeAt = (x, t) => (x.started || x.created || 0) <= t && (!x.endedAt || x.endedAt > t) && x.status !== 'incomplete' && x.status !== 'incomplete_expired';
  const subsT = () => d.list.filter(x => tierOk(x.tier));
  const salesT = () => d.sales.filter(s => tierOk(s.tier));

  // buckets for the charts: days up to 31 days, weeks up to ~100 days, else months
  const buckets = (a, b) => {
    const span = b - a, out = [];
    if (span <= 32 * DAY) { for (let t = Math.floor(a / DAY) * DAY; t <= b; t += DAY) out.push([t, t + DAY, dshort(t)]); }
    else if (span <= 100 * DAY) { for (let t = a; t <= b; t += 7 * DAY) out.push([t, t + 7 * DAY, dshort(t)]); }
    else { let x = new Date(a * 1000); x = new Date(x.getFullYear(), x.getMonth(), 1);
      while (x / 1000 <= b) { const n = new Date(x.getFullYear(), x.getMonth() + 1, 1); out.push([x / 1000, n / 1000, x.toLocaleDateString(undefined, { month: 'short', year: '2-digit' })]); x = n; } }
    return out;
  };

  const tile = (k, label, value, sub, dl, tone) => `<div class="sd-k${tone ? ' ' + tone : ''}" data-k="${k}"><small>${label}</small><b>${value}</b><span>${dl || ''}${sub ? ` <em>${sub}</em>` : ''}</span></div>`;

  // stacked bar chart: rows [[label, {key: value}]], keys with colours
  const stack = (rows, keys, fmt) => {
    const W = 640, H = 200, pad = 26, max = Math.max(1, ...rows.map(r => sum(keys, k => r[1][k] || 0)));
    const bw = (W - pad) / Math.max(1, rows.length), gap = Math.min(6, bw * .25);
    const ticks = [0, .5, 1].map(f => `<line x1="${pad}" x2="${W}" y1="${H - 18 - f * (H - 30)}" y2="${H - 18 - f * (H - 30)}" class="sd-gl"/><text x="${pad - 4}" y="${H - 14 - f * (H - 30)}" class="sd-ax" text-anchor="end">${fmt(max * f, 1)}</text>`).join('');
    const every = Math.ceil(rows.length / 10);
    const bars = rows.map((r, i) => { let y = H - 18; const x = pad + i * bw + gap / 2, w = Math.max(1, bw - gap);
      const segs = keys.map(k => { const v = r[1][k] || 0, h = v / max * (H - 30); y -= h; return v ? `<rect x="${x}" y="${y}" width="${w}" height="${Math.max(h, .5)}" rx="2" fill="${KC[k] || k}"/>` : ''; }).join('');
      const tot = sum(keys, k => r[1][k] || 0), tip = `${r[0]}: ${fmt(tot)}${keys.length > 1 ? ' (' + keys.filter(k => r[1][k]).map(k => (KIND[k] || k) + ' ' + fmt(r[1][k])).join(', ') + ')' : ''}`;
      return `<g class="sd-bar"><title>${esc(tip)}</title><rect x="${pad + i * bw}" y="0" width="${bw}" height="${H - 18}" fill="transparent"/>${segs}${i % every === 0 ? `<text x="${x + w / 2}" y="${H - 4}" class="sd-ax" text-anchor="middle">${esc(r[0])}</text>` : ''}</g>`; }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="sd-svg">${ticks}${bars}</svg>`;
  };
  // lines: series [{name, color, pts:[[label, v]]}]
  const lines = (series) => {
    const W = 640, H = 200, pad = 26, n = Math.max(1, ...series.map(s => s.pts.length)), max = Math.max(1, ...series.flatMap(s => s.pts.map(p => p[1])));
    const X = i => pad + (n === 1 ? (W - pad) / 2 : i / (n - 1) * (W - pad - 6)), Y = v => H - 18 - v / max * (H - 30);
    const every = Math.ceil(n / 8), lab = series[0] ? series[0].pts : [];
    const ticks = [0, .5, 1].map(f => `<line x1="${pad}" x2="${W}" y1="${Y(max * f)}" y2="${Y(max * f)}" class="sd-gl"/><text x="${pad - 4}" y="${Y(max * f) + 4}" class="sd-ax" text-anchor="end">${Math.round(max * f)}</text>`).join('');
    const xl = lab.map((p, i) => i % every === 0 ? `<text x="${X(i)}" y="${H - 4}" class="sd-ax" text-anchor="middle">${esc(p[0])}</text>` : '').join('');
    const ps = series.map(s => `<path d="${s.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"/>${s.pts.length ? `<circle cx="${X(s.pts.length - 1)}" cy="${Y(s.pts[s.pts.length - 1][1])}" r="3.5" fill="${s.color}"/>` : ''}`).join('');
    const hits = lab.map((p, i) => `<rect x="${X(i) - (W - pad) / n / 2}" y="0" width="${(W - pad) / n}" height="${H - 18}" fill="transparent"><title>${esc(p[0] + ': ' + series.map(s => s.name + ' ' + (s.pts[i] ? s.pts[i][1] : 0)).join(' · '))}</title></rect>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="sd-svg">${ticks}${ps}${xl}${hits}</svg>`;
  };
  const donut = (parts) => { const tot = sum(parts, p => p[1]); if (!tot) return '<p class="note">No active members yet.</p>';
    let a = 0; const R = 54, C = 2 * Math.PI * R;
    const arcs = parts.map(([n, v, c]) => { const l = v / tot * C, s = `<circle r="${R}" cx="70" cy="70" fill="none" stroke="${c}" stroke-width="20" stroke-dasharray="${l} ${C - l}" stroke-dashoffset="${-a}" transform="rotate(-90 70 70)"><title>${esc(n)}: ${v}</title></circle>`; a += l; return s; }).join('');
    return `<div class="sd-dn2"><svg viewBox="0 0 140 140" width="140" height="140">${arcs}<text x="70" y="68" text-anchor="middle" class="sd-dnn">${tot}</text><text x="70" y="86" text-anchor="middle" class="sd-ax">active</text></svg>
      <ul>${parts.map(([n, v, c]) => `<li><i style="background:${c}"></i>${esc(n)}<b>${v}</b><small>${Math.round(v / tot * 100)}%</small></li>`).join('')}</ul></div>`; };

  const draw = () => {
    const [a, b, span] = range(), pa = a - span, SL = salesT(), SB = subsT();
    const inP = s => s.at >= a && s.at <= b, inPrev = s => s.at >= pa && s.at < a;
    const cur = SL.filter(inP), prev = SL.filter(inPrev);
    const rev = sum(cur, net), revP = sum(prev, net);
    const nNew = cur.filter(s => s.kind === 'new').length, nNewP = prev.filter(s => s.kind === 'new').length;
    const ren = cur.filter(s => s.kind === 'renewal'), renP = prev.filter(s => s.kind === 'renewal');
    const refunds = sum(cur, s => s.refunded || 0), refundsP = sum(prev, s => s.refunded || 0);
    const act = SB.filter(live), mrr = sum(act.filter(x => !x.cancelAtPeriodEnd), x => x.amount || 0);
    const t1 = act.filter(x => x.tier === 1).length, t2 = act.filter(x => x.tier === 2).length;
    const startAct = SB.filter(x => activeAt(x, a)).length, ended = SB.filter(x => x.endedAt && x.endedAt >= a && x.endedAt <= b);
    const churn = startAct ? ended.length / startAct * 100 : 0, monthly = span ? churn * (30 * DAY / span) : 0;
    const arpu = act.length ? mrr / Math.max(1, act.filter(x => !x.cancelAtPeriodEnd).length) : 0;
    const ltv = monthly > 0 ? arpu / (monthly / 100) : 0;
    const risk = act.filter(x => x.cancelAtPeriodEnd || x.status === 'past_due'), riskMrr = sum(risk, x => x.amount || 0);
    const upg = cur.filter(s => s.kind === 'change').length;
    const avgSale = cur.length ? rev / cur.length : 0;
    // charts
    const B = buckets(a, b);
    const revRows = B.map(([x, y, l]) => { const o = {}; SL.filter(s => s.at >= x && s.at < y).forEach(s => { o[s.kind] = (o[s.kind] || 0) + net(s); }); return [l, o]; });
    const memPts = B.map(([x, y, l]) => { const t = Math.min(y, b); return [l, SB.filter(s => activeAt(s, t))]; });
    const memSeries = (S.tier ? [[S.tier, S.tier === 2 ? '#39ff14' : '#ffd400']] : [[2, '#39ff14'], [1, '#ffd400']]).map(([t, c]) => ({ name: 'Tier ' + t, color: c, pts: memPts.map(([l, xs]) => [l, xs.filter(s => s.tier === t).length]) }));
    const SU = d.signups || [];
    const suRows = B.map(([x, y, l]) => [l, { su: SU.filter(s => s[0] >= x && s[0] < y).length, buy: SL.filter(s => s.kind === 'new' && s.at >= x && s.at < y).length }]);
    // upcoming renewals (next 30 days) from active plans that will renew
    const up = act.filter(x => !x.cancelAtPeriodEnd && x.status !== 'past_due' && x.periodEnd && x.periodEnd <= now + 30 * DAY).sort((x, y) => x.periodEnd - y.periodEnd);
    const upWk = [0, 1, 2, 3].map(w => [`Week ${w + 1}`, { renewal: sum(up.filter(x => x.periodEnd >= now + w * 7 * DAY && x.periodEnd < now + (w + 1) * 7 * DAY + (w === 3 ? 2 * DAY : 0)), x => x.amount || 0) }]);
    // promo codes in the period
    const promos = {}; cur.filter(s => s.promo).forEach(s => s.promo.split(', ').forEach(c => { const p = promos[c] || (promos[c] = { n: 0, rev: 0, nw: 0 }); p.n++; p.rev += net(s); if (s.kind === 'new') p.nw++; }));
    const promoRows = Object.entries(promos).sort((x, y) => y[1].rev - x[1].rev);
    // funnel (all time, sign-ups to paying now)
    const fun = [['Made an account', SU.length], ['Bought on the website', SU.filter(s => s[1]).length], ['Linked Discord', SU.filter(s => s[1] && s[2]).length], ['Paying now', act.length]];
    const fmax = Math.max(1, fun[0][1]);
    // sales table
    const q = S.q.toLowerCase();
    const list = SL.filter(s => s.at >= a && s.at <= b && (!S.kind || s.kind === S.kind) && (!q || [s.name, s.email, s.promo, s.discord].join(' ').toLowerCase().includes(q)));
    const tn = t => t === 1 ? '<span class="t1c">Tier 1</span>' : t === 2 ? '<span class="t2c">Tier 2</span>' : '?';
    // ---- advanced (J 2:55am ET 15 Dec "as ADVANCED as can be possible") ----
    const NY = t => new Date(new Date(t * 1000).toLocaleString('en-US', { timeZone: 'America/New_York' }));
    // this month vs goal + pace
    const nowD = NY(now), mStart = m0(now), dim = new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate(), dIn = Math.max(1, nowD.getDate() - 1 + nowD.getHours() / 24);
    const mRev = sum(SL.filter(x => x.at >= mStart), net), pace = mRev / dIn * dim, goal = +(LS('oneind_sd_goal') || 0);
    // MRR movement in the period
    const started = SB.filter(x => (x.started || x.created) >= a && (x.started || x.created) <= b && x.status !== 'incomplete' && x.status !== 'incomplete_expired');
    const newMrr = sum(started, x => x.amount || 0), lostMrr = sum(ended, x => x.amount || 0);
    const changes = cur.filter(x => x.kind === 'change'), chMrr = sum(changes, net);
    // forecast: today's MRR, losing the monthly churn, adding the average new MRR a month (last 90 days)
    const new90 = sum(SB.filter(x => (x.started || x.created) >= now - 90 * DAY), x => x.amount || 0) / 3;
    const end90 = SB.filter(x => x.endedAt && x.endedAt >= now - 90 * DAY).length, act90 = Math.max(1, SB.filter(x => activeAt(x, now - 90 * DAY)).length);
    const ch90 = Math.min(.9, end90 / act90 / 3);
    const fc = [['Now', mrr]]; for (let i = 1, m = mrr; i <= 6; i++) { m = m * (1 - ch90) + new90; const dt = new Date(nowD.getFullYear(), nowD.getMonth() + i, 1); fc.push([dt.toLocaleDateString(undefined, { month: 'short' }), Math.round(m)]); }
    const fcD = fc.map(([l, v]) => [l, Math.round(v / 100)]);
    // cohorts: members who started each month, still paying N months later
    const coh = []; { const st = new Date(nowD.getFullYear(), nowD.getMonth() - 11, 1);
      for (let i = 0; i < 12; i++) { const x = new Date(st.getFullYear(), st.getMonth() + i, 1), y = new Date(st.getFullYear(), st.getMonth() + i + 1, 1);
        const c = SB.filter(z => { const t = (z.started || z.created) * 1000; return t >= x && t < y && z.status !== 'incomplete' && z.status !== 'incomplete_expired'; });
        if (!c.length) continue;
        const cells = []; for (let k = 1; k <= 6; k++) { const at = new Date(x.getFullYear(), x.getMonth() + k, x.getDate()) / 1000; if (at > now) break; cells.push(Math.round(c.filter(z => !z.endedAt || z.endedAt > at).length / c.length * 100)); }
        coh.push([x.toLocaleDateString(undefined, { month: 'short', year: '2-digit' }), c.length, cells]); } }
    // weekday x hour heat map (New York time) of payments in the period
    const hm = Array.from({ length: 7 }, () => Array(24).fill(0)); cur.forEach(x => { const t = NY(x.at); hm[t.getDay()][t.getHours()] += net(x); });
    const hmMax = Math.max(1, ...hm.flat());
    const hmBest = (() => { let bd = 0, bh = 0; hm.forEach((r, d) => r.forEach((v, h) => { if (v > hm[bd][bh]) { bd = d; bh = h; } })); return hm[bd][bh] ? `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][bd]} ${((bh + 11) % 12) + 1}${bh < 12 ? 'am' : 'pm'}` : null; })();
    // sign-up to first purchase
    const firstBuy = {}; SL.filter(x => x.kind === 'new' && x.cust).forEach(x => { if (!firstBuy[x.cust] || x.at < firstBuy[x.cust]) firstBuy[x.cust] = x.at; });
    const waits = Object.entries(firstBuy).map(([c, t]) => d.joined && d.joined[c] ? Math.max(0, (t - d.joined[c]) / DAY) : null).filter(v => v != null).sort((x, y) => x - y);
    const wb = [['Same day', v => v < 1], ['1 to 7 days', v => v >= 1 && v < 7], ['1 to 4 weeks', v => v >= 7 && v < 30], ['Over a month', v => v >= 30]].map(([l, f]) => [l, waits.filter(f).length]);
    const wMed = waits.length ? waits[Math.floor(waits.length / 2)] : null;
    // top customers (all time, after refunds)
    const byC = {}; SL.forEach(x => { const k = x.cust || x.email; if (!k) return; const o = byC[k] || (byC[k] = { name: x.name, email: x.email, tot: 0, n: 0, first: x.at, tier: x.tier }); o.tot += net(x); o.n++; o.first = Math.min(o.first, x.at); o.tier = x.tier || o.tier; });
    const topC = Object.values(byC).sort((x, y) => y.tot - x.tot).slice(0, 8);
    // more numbers
    const grossAll = sum(SL, x => x.amount), refAll = sum(SL, x => x.refunded || 0);
    const tenure = SB.filter(x => x.status !== 'incomplete' && x.status !== 'incomplete_expired').map(x => ((x.endedAt || now) - (x.started || x.created)) / (30 * DAY));
    const avgTen = tenure.length ? sum(tenure, v => v) / tenure.length : 0;
    const suP = SU.filter(x => x[0] >= a && x[0] <= b).length;
    const t2share = act.length ? Math.round(t2 / act.length * 100) : 0;
    const renRate = (() => { const due = SB.filter(x => x.periodEnd && x.periodEnd >= a && x.periodEnd <= b).length + ren.length; return due ? Math.round(ren.length / due * 100) : null; })();
    const per = PER.find(p => p[0] === S.per)[1];
    const money0 = (c, short) => short && c >= 100000 ? '$' + (c / 100000).toFixed(c >= 1000000 ? 0 : 1) + 'K' : short ? '$' + Math.round(c / 100) : money(c);

    // expenses log (J 1:45am ET 16 Dec): one-off or monthly; a monthly one lands on its day each month until stopped
    const EX = d.expenses || (d.expenses = []);
    const WK = { weekly: 7, biweekly: 14, triweekly: 21 }, REPL = { weekly: 'every week', biweekly: 'every 2 weeks', triweekly: 'every 3 weeks', monthly: 'every month', yearly: 'every year' };
    const PERM = { weekly: 52 / 12, biweekly: 26 / 12, triweekly: 52 / 36, monthly: 1, yearly: 1 / 12 }; // times a month, for the fixed costs tile
    const occ = (x, lo, hi) => { if (hi >= now) hi += DAY; /* today's entry is stamped at noon UTC, which can be later than now */ if (!REPL[x.rep]) return x.at >= lo && x.at <= hi ? 1 : 0;
      let n = 0; const end = Math.min(hi, x.ended || hi), t = new Date(x.at * 1000);
      if (WK[x.rep]) { const st = WK[x.rep] * DAY; if (end < x.at) return 0; const first = lo <= x.at ? 0 : Math.ceil((lo - x.at) / st); return Math.max(0, Math.floor((end - x.at) / st) - first + 1); }
      const m = x.rep === 'yearly' ? 12 : 1;
      for (let i = 0; i < 600; i++) { const o = Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + i * m, Math.min(t.getUTCDate(), 28), 12) / 1000; if (o > end) break; if (o >= lo) n++; }
      return n; };
    const exRows = EX.map(x => [x, occ(x, a, b)]).filter(r => r[1]);
    const exTot = sum(exRows, r => r[0].amount * r[1]), exPrev = sum(EX, x => x.amount * occ(x, pa, a - 1));
    const profit = rev - exTot, fixedM = Math.round(sum(EX.filter(x => REPL[x.rep] && !x.ended), x => x.amount * PERM[x.rep]));
    const byCat = {}; exRows.forEach(([x, n]) => { const c = x.cat || 'Other'; byCat[c] = (byCat[c] || 0) + x.amount * n; });
    const catRows = Object.entries(byCat).sort((x, y) => y[1] - x[1]), catMax = Math.max(1, ...catRows.map(c => c[1]));
    const cats = [...new Set(['Software', 'Ads', 'Data feeds', 'Contractors', 'Fees', 'Giveaways', 'Other', ...EX.map(x => x.cat).filter(Boolean)])];
    const today = (() => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); })();
    const signed = v => (v < 0 ? '−' : '') + money(Math.abs(v));
    const P = d.perms || { sales: true, payments: true, expenses: true }, owner = d.role !== 'staff';
    const expCard = `<div class="sd-c sd-exp" data-tab="expenses"><div class="sd-th"><h4>💸 ${P.sales ? 'Expenses and profit' : 'Expenses'} · ${S.per === 'all' ? 'All' : PER.find(p => p[0] === S.per)[1]}</h4><span class="sd-sp"></span><small class="note">Every admin can log expenses here.</small></div>
        <div class="sd-ks sd-ks3">
          ${tile('exp', 'Expenses', money(exTot), `${exRows.length} item${exRows.length === 1 ? '' : 's'}`, exTot || exPrev ? delta(exTot, exPrev, true) : '')}
          ${P.sales ? tile('profit', 'Profit', signed(profit), rev ? `${Math.round(profit / rev * 100)}% margin` : 'revenue − expenses', '', profit < 0 ? 'bad' : 'big') : ''}
          ${tile('fixed', 'Monthly fixed costs', money(fixedM), 'recurring ones still running, per month', '')}
        </div>
        <form class="sd-exf" autocomplete="off"><input type="date" name="date" value="${today}" required aria-label="Date"><input name="what" placeholder="What was it? (TradingView Premium)" maxlength="120" required aria-label="What"><input name="cat" list="sdexcats" placeholder="Category" maxlength="40" aria-label="Category"><datalist id="sdexcats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist><label class="sd-exa"><span>$</span><input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required aria-label="Amount"></label><input name="why" class="sd-exw" placeholder="Reason (why we paid for it)" maxlength="200" required aria-label="Reason"><select name="kind" aria-label="One time or recurring"><option value="once">One time</option><option value="rec">Recurring</option></select><select name="rep" aria-label="How often" hidden><option value="weekly">Weekly</option><option value="biweekly">Biweekly</option><option value="triweekly">Triweekly</option><option value="monthly" selected>Monthly</option><option value="yearly">Yearly</option></select><button class="btn sm" type="submit">Add expense</button></form>
        <p class="sd-exm note" role="status"></p>
        <div class="sd-exg">
          <div class="sd-exl">${EX.length ? EX.map(x => `<div class="sd-exrow${x.ended ? ' dim' : ''}"><time>${dlong(x.at)}</time><span><b>${esc(x.what)}</b><small>${esc(x.cat || 'Other')}${REPL[x.rep] ? (x.ended ? ' · ' + REPL[x.rep] + ', stopped ' + dshort(x.ended) : ' · ' + REPL[x.rep]) : ' · one time'}${x.why ? ' · ' + esc(x.why) : ''}${x.by ? ' · by ' + esc(String(x.by).split('@')[0]) : ''}</small></span><b class="num">${money(x.amount)}</b><span class="sd-exb">${owner || x.by === d.me ? `${REPL[x.rep] && !x.ended ? `<button type="button" class="act" data-exstop="${x.id}">Stop</button>` : ''}<button type="button" class="act" data-exdel="${x.id}">Remove</button>` : ''}</span></div>`).join('') : '<p class="note">Nothing logged yet. Add your first expense above.</p>'}</div>
          <div class="sd-exc"><h4>By category</h4>${catRows.length ? `<div class="sd-fun">${catRows.map(([c, v]) => `<div><span>${esc(c)}</span><i style="width:${Math.max(2, v / catMax * 100)}%"></i><b>${money0(v)}</b><small>${Math.round(v / exTot * 100)}%</small></div>`).join('')}</div>` : '<p class="note">No expenses in this period.</p>'}</div>
        </div></div>`;
    const TABS = [['overview', 'Overview', 'sales'], ['members', 'Members', 'sales'], ['insights', 'Insights', 'sales'], ['payments', 'Payments', 'payments']].filter(t => P[t[2]]);
    if (!TABS.some(t => t[0] === S.tab)) S.tab = TABS.length ? TABS[0][0] : 'none';
    const tabN = { members: act.length, payments: list.length };
    box.innerHTML = `<div class="sd" data-view="${S.tab}">
      <div class="sd-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab-go="${k}" aria-selected="${S.tab === k}" class="${S.tab === k ? 'on' : ''}">${l}${tabN[k] != null && tabN[k] !== '' ? `<i>${tabN[k]}</i>` : ''}</button>`).join('')}</div>
      <div class="sd-bar0"><div class="sd-seg">${PER.map(([k, l]) => `<button type="button" data-per="${k}" class="${S.per === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="sd-seg">${[[0, 'All plans'], [2, 'Tier 2'], [1, 'Tier 1']].map(([k, l]) => `<button type="button" data-tier="${k}" class="${S.tier === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="sd-sp"></span><small class="note">${dlong(a)} to ${dlong(b)} · vs the ${per === 'All' ? 'time before' : 'period before'}</small></div>
      <div class="sd-ks" data-tab="overview">
        ${tile('rev', 'Net revenue', money(rev), `${cur.length} payments`, delta(rev, revP), 'big')}
        ${tile('mrr', 'Monthly recurring (MRR)', money(mrr), `${money(mrr * 12)} a year`, '')}
        ${tile('act', 'Paying members', act.length, `${t2} Tier 2 · ${t1} Tier 1`, '')}
        ${tile('new', 'New members', nNew, 'first payments', delta(nNew, nNewP))}
        ${tile('ren', 'Renewals', ren.length, money(sum(ren, net)), delta(ren.length, renP.length))}
        ${tile('arpu', 'Average per member', money(arpu), 'MRR ÷ members renewing', '')}
        ${tile('churn', 'Churn', churn.toFixed(1) + '%', `${ended.length} ended of ${startAct} at the start`, '', churn > 10 ? 'bad' : '')}
        ${tile('ltv', 'Lifetime value (est.)', ltv ? money(ltv) : '–', ltv ? `at ${monthly.toFixed(1)}% churn a month` : 'needs some churn to work out', '')}
        ${tile('avg', 'Average payment', money(avgSale), `${upg} plan change${upg === 1 ? '' : 's'}`, '')}
        ${tile('ref', 'Refunds', money(refunds), '', refunds || refundsP ? delta(refunds, refundsP, true) : '', refunds ? 'bad' : '')}
        ${tile('risk', 'At risk', money(riskMrr), `${risk.length} cancelling or card failed`, '', risk.length ? 'warn' : '')}
        ${tile('su', 'Sign-ups', SU.filter(s => s[0] >= a && s[0] <= b).length, `${SU.length} accounts in all`, delta(SU.filter(s => s[0] >= a && s[0] <= b).length, SU.filter(s => s[0] >= pa && s[0] < a).length))}
      </div>
      <div class="sd-g2" data-tab="overview">
        <div class="sd-c"><h4>Revenue · ${per}</h4><div class="sd-lg">${['new', 'renewal', 'change', 'other'].map(k => `<span><i style="background:${KC[k]}"></i>${KIND[k]}</span>`).join('')}</div>${stack(revRows, ['new', 'renewal', 'change', 'other'], money0)}</div>
        <div class="sd-c"><h4>Plan mix (now)</h4>${donut([['Tier 2 · ALL-ACCESS', t2, '#39ff14'], ['Tier 1 · INDICATORS', t1, '#ffd400']].filter(p => !S.tier || p[0].includes('Tier ' + S.tier)))}
          <h4 class="sd-mt">Funnel (all time)</h4><div class="sd-fun">${fun.map(([n, v], i) => `<div><span>${n}</span><i style="width:${Math.max(2, v / fmax * 100)}%"></i><b>${v}</b><small>${i ? (fun[i - 1][1] ? Math.min(100, Math.round(v / fun[i - 1][1] * 100)) + '%' : '–') : ''}</small></div>`).join('')}</div></div>
      </div>
      <div class="sd-g2 even" data-tab="members">
        <div class="sd-c"><h4>Paying members over time</h4><div class="sd-lg">${memSeries.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>${lines(memSeries)}</div>
        <div class="sd-c"><h4>Sign-ups vs new buyers</h4><div class="sd-lg"><span><i style="background:#9aa39a"></i>Sign-ups</span><span><i style="background:#39ff14"></i>New buyers</span></div>${lines([{ name: 'Sign-ups', color: '#9aa39a', pts: suRows.map(r => [r[0], r[1].su]) }, { name: 'New buyers', color: '#39ff14', pts: suRows.map(r => [r[0], r[1].buy]) }])}</div>
      </div>
      <div class="sd-g3" data-tab="members">
        <div class="sd-c"><h4>Coming in · next 30 days</h4><b class="sd-bigv">${money(sum(up, x => x.amount || 0))}</b><small class="note">${up.length} renewal${up.length === 1 ? '' : 's'} due</small>${stack(upWk, ['renewal'], money0)}
          <ul class="sd-ul">${up.slice(0, 6).map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${tn(x.tier)}<em>${dshort(x.periodEnd)}</em><b>${money(x.amount || 0)}</b></li>`).join('') || '<li class="note">Nothing due.</li>'}</ul></div>
        <div class="sd-c"><h4>At risk</h4><ul class="sd-ul">${risk.map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${x.status === 'past_due' ? '<i class="warnc">card failed</i>' : `<i class="warnc">ends ${dshort(x.periodEnd)}</i>`}<b>${money(x.amount || 0)}</b></li>`).join('') || '<li class="note">Nobody. 🎉</li>'}</ul>
          <h4 class="sd-mt">Ended · ${per}</h4><ul class="sd-ul">${ended.slice(0, 8).map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${tn(x.tier)}<em>${dshort(x.endedAt)}</em>${x.reason ? `<i class="note">${esc(x.reason.replace(/_/g, ' '))}</i>` : ''}</li>`).join('') || '<li class="note">No one left.</li>'}</ul></div>
        <div class="sd-c"><h4>Promo codes · ${per}</h4>${promoRows.length ? `<table class="sd-t"><tr><th>Code</th><th class="num">Uses</th><th class="num">New</th><th class="num">Revenue</th></tr>${promoRows.map(([c, p]) => `<tr><td><b>${esc(c)}</b></td><td class="num">${p.n}</td><td class="num">${p.nw}</td><td class="num">${money(p.rev)}</td></tr>`).join('')}</table>` : '<p class="note">No codes used in this period.</p>'}
          <h4 class="sd-mt">Best days</h4><ul class="sd-ul">${Object.entries(cur.reduce((o, s) => { const k = Math.floor(s.at / DAY) * DAY; o[k] = (o[k] || 0) + net(s); return o; }, {})).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `<li><span>${dlong(+k)}</span><b>${money(v)}</b></li>`).join('') || '<li class="note">No sales yet.</li>'}</ul></div>
      </div>
      <div class="sd-ks sd-ks2" data-tab="insights">
        ${tile('pace', 'This month so far', money(mRev), `on pace for ${money(pace)}`, goal ? `<i class="${pace >= goal ? 'sd-up' : 'sd-dn'}">${Math.round(mRev / goal * 100)}% of goal</i>` : '')}
        ${tile('rr', 'Refund rate', grossAll ? (refAll / grossAll * 100).toFixed(1) + '%' : '–', `${money(refAll)} of ${money(grossAll)} all time`, '', refAll / Math.max(1, grossAll) > .05 ? 'bad' : '')}
        ${tile('rps', 'Revenue per sign-up', suP ? money(rev / suP) : '–', `${per} · ${suP} sign-ups`, '')}
        ${tile('ten', 'Average membership', avgTen ? avgTen.toFixed(1) + ' mo' : '–', 'paying months, ended or not', '')}
        ${tile('t2s', 'On ALL-ACCESS', t2share + '%', `${t2} of ${act.length} paying`, '')}
        ${tile('rnr', 'Renewal rate', renRate == null ? '–' : renRate + '%', `${per}: renewed ÷ due`, '', renRate != null && renRate < 80 ? 'warn' : '')}
      </div>
      ${expCard}
      <div class="sd-c sd-goal" data-tab="overview"><div class="sd-th"><h4>🎯 ${nowD.toLocaleDateString(undefined, { month: 'long' })} goal</h4><span class="sd-sp"></span>
        <form class="sd-gf"><span>$</span><input name="g" inputmode="numeric" placeholder="Set a goal" value="${goal ? Math.round(goal / 100) : ''}"><button class="btn ghost sm">Save</button></form></div>
        ${goal ? `<div class="sd-gbar"><i style="width:${Math.min(100, mRev / goal * 100)}%"></i><b style="left:${Math.min(100, pace / goal * 100)}%" title="Pace"></b></div>
          <small class="note">${money(mRev)} of ${money(goal)} · ${dim - Math.floor(dIn)} days left · ${pace >= goal ? 'on pace to hit it ✅' : `need ${money(Math.max(0, goal - mRev) / Math.max(1, dim - dIn))} a day`}</small>` : '<small class="note">Type a monthly revenue goal to track it here (saved on this browser).</small>'}</div>
      <div class="sd-g2" data-tab="members">
        <div class="sd-c"><h4>MRR movement · ${per}</h4>${(() => { const it = [['New', newMrr, '#39ff14'], ['Plan changes', chMrr, '#ffd400'], ['Lost', -lostMrr, '#ff4d4d'], ['Net', newMrr + chMrr - lostMrr, '#2fb4ff']]; const mx = Math.max(1, ...it.map(x => Math.abs(x[1])));
          return `<div class="sd-mv">${it.map(([l, v, c]) => `<div><span>${l}</span><i><em style="width:${Math.abs(v) / mx * 50}%;${v < 0 ? 'right:50%' : 'left:50%'};background:${c}"></em></i><b class="${v < 0 ? 'warnc' : ''}">${v < 0 ? '−' : v > 0 && l !== 'Net' ? '+' : ''}${money(Math.abs(v))}</b></div>`).join('')}</div>
          <small class="note">${started.length} started · ${ended.length} ended · ${changes.length} plan change${changes.length === 1 ? '' : 's'}</small>`; })()}
          <h4 class="sd-mt">MRR forecast · 6 months</h4>${lines([{ name: 'MRR', color: '#2fb4ff', pts: fcD }])}
          <small class="note">From today's MRR, losing ${(ch90 * 100).toFixed(1)}% a month and adding ${money(new90)} new MRR a month (the last 90 days). A guide, not a promise.</small></div>
        <div class="sd-c"><h4>Cohorts · still paying after N months</h4>${coh.length ? `<div class="tblwrap"><table class="sd-t sd-coh"><tr><th>Started</th><th class="num">Members</th>${[1, 2, 3, 4, 5, 6].map(k => `<th class="num">${k}</th>`).join('')}</tr>
          ${coh.map(([l, n, c]) => `<tr><td>${esc(l)}</td><td class="num">${n}</td>${[0, 1, 2, 3, 4, 5].map(k => c[k] == null ? '<td></td>' : `<td class="num sd-cc" style="--p:${c[k]}">${c[k]}%</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="note">No members yet.</p>'}
          <h4 class="sd-mt">Sign-up to first purchase</h4>${waits.length ? `<div class="sd-fun">${wb.map(([l, v]) => `<div><span>${l}</span><i style="width:${Math.max(2, v / waits.length * 100)}%"></i><b>${v}</b><small>${Math.round(v / waits.length * 100)}%</small></div>`).join('')}</div>
          <small class="note">Middle wait: ${wMed < 1 ? 'under a day' : Math.round(wMed) + ' day' + (Math.round(wMed) === 1 ? '' : 's')} (${waits.length} buyers with a site account)</small>` : '<p class="note">No buyers with a site account yet.</p>'}</div>
      </div>
      <div class="sd-g2" data-tab="insights">
        <div class="sd-c"><h4>When people buy · ${per} (New York time)</h4><div class="sd-hm">${hm.map((r, dd) => `<span class="sd-hl">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dd]}</span>${r.map((v, h) => `<i style="--a:${v ? .15 + v / hmMax * .85 : 0}" title="${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dd]} ${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}: ${money(v)}"></i>`).join('')}`).join('')}
          <span></span>${Array.from({ length: 24 }, (_, h) => `<em>${h % 6 ? '' : ((h + 11) % 12) + 1 + (h < 12 ? 'a' : 'p')}</em>`).join('')}</div>
          <small class="note">${hmBest ? 'Busiest hour: ' + hmBest + '. Good time to post or go live.' : 'No payments in this period.'}</small></div>
        <div class="sd-c"><h4>Top customers · all time</h4><ul class="sd-ul sd-top">${topC.map((x, i) => `<li><span>${i + 1}. ${esc(x.name || x.email || '—')}</span>${tn(x.tier)}<em>${x.n}×</em><b>${money(x.tot)}</b></li>`).join('') || '<li class="note">No sales yet.</li>'}</ul></div>
      </div>
      <div class="sd-c" data-tab="payments"><div class="sd-th"><h4>Payments · ${per} · ${list.length}</h4><span class="sd-sp"></span>
        <input type="search" class="sd-q" placeholder="Search name, email, code, Discord" value="${esc(S.q)}">
        <select class="sd-kind"><option value="">Every type</option>${Object.entries(KIND).map(([k, l]) => `<option value="${k}"${S.kind === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="btn ghost sm" data-csv>Export CSV</button></div>
        ${list.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Buyer</th><th>Plan</th><th>Type</th><th class="num">Paid</th><th>Promo</th><th>Discord</th><th></th></tr></thead><tbody>${list.slice(0, S.more).map(s => `<tr><td>${dshort(s.at)}</td>
          <td><b>${esc(s.name || '—')}</b><br><small>${esc(s.email)}</small></td><td>${tn(s.tier)}</td><td><span class="sd-kt" style="--c:${KC[s.kind]}">${KIND[s.kind] || esc(s.kind)}</span></td>
          <td class="num">${money(s.amount)}${s.refunded ? `<br><small class="warnc">−${money(s.refunded)} refunded</small>` : ''}</td><td>${s.src ? `<span class="sd-kt" style="--c:#8fa3ff">${s.src === 'whop' ? 'Whop' : 'Discord Shop'}</span>` : esc(s.promo || '')}</td><td>${s.discord ? '@' + esc(s.discord) : '<span class="warnc">not linked</span>'}</td>
          <td>${s.src || s.refunded >= s.amount || !s.amount ? '' : `<button class="act" data-a="refund" data-invoice="${esc(s.id)}" data-max="${s.amount - s.refunded}" data-who="${esc(s.name || s.email)}">Refund</button>`}</td></tr>`).join('')}</tbody></table></div>
          ${list.length > S.more ? `<button type="button" class="btn ghost sm sd-more" data-more>Show ${Math.min(50, list.length - S.more)} more</button>` : ''}` : '<p class="note">No payments match.</p>'}
      </div>
      <p class="note">Website (Stripe) money after refunds${d.capped ? ', newest 1,000 payments' : ''}, plus the Whop and Discord Server Shop sales added under Memberships › Outside sales. Churn = plans that ended in the period ÷ plans active at its start. Lifetime value = average per member ÷ monthly churn (a rough guide).</p>
    </div>`;
    const keep = document.activeElement && document.activeElement.classList.contains('sd-q');
    box.querySelectorAll('[data-tab-go]').forEach(x => x.onclick = () => { S.tab = x.dataset.tabGo; SS('oneind_sd_tab', S.tab); box.firstElementChild.dataset.view = S.tab;
      box.querySelectorAll('[data-tab-go]').forEach(y => { const on = y === x; y.classList.toggle('on', on); y.setAttribute('aria-selected', on); }); });
    box.querySelectorAll('[data-per]').forEach(x => x.onclick = () => { S.per = x.dataset.per; SS('oneind_sd_per', S.per); S.more = 25; redraw(); });
    box.querySelectorAll('[data-tier]').forEach(x => x.onclick = () => { S.tier = +x.dataset.tier; SS('oneind_sd_tier', S.tier); S.more = 25; redraw(); });
    const qi = box.querySelector('.sd-q'); qi.oninput = () => { S.q = qi.value; S.more = 25; redraw(true); };
    if (keep) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
    box.querySelector('.sd-kind').onchange = e => { S.kind = e.target.value; redraw(); };
    box.querySelector('.sd-gf').onsubmit = e => { e.preventDefault(); const v = Math.round(parseFloat(String(e.target.g.value).replace(/[^0-9.]/g, '')) * 100) || 0; if (v) SS('oneind_sd_goal', v); else { try { localStorage.removeItem('oneind_sd_goal'); } catch { /* */ } } redraw(); };
    const mb = box.querySelector('[data-more]'); if (mb) mb.onclick = () => { S.more += 50; redraw(); };
    { const post = async body => { try { return await (await fetch('/api/admin-action', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json(); } catch { return { error: 'Network error. Try again.' }; } };
      const ef = box.querySelector('.sd-exf'), em = box.querySelector('.sd-exm'), fail = r => { em.textContent = '⚠️ ' + (r.error || 'Something went wrong'); };
      ef.kind.onchange = () => { ef.rep.hidden = ef.kind.value !== 'rec'; };
      ef.onsubmit = async e => { e.preventDefault(); const bt = ef.querySelector('button'); bt.disabled = true;
        const r = await post({ action: 'exp_add', date: ef.date.value, what: ef.what.value, cat: ef.cat.value, amount: ef.amount.value, why: ef.why.value, rep: ef.kind.value === 'rec' ? ef.rep.value : '' });
        if (r.ok && r.expense) { d.expenses.push(r.expense); d.expenses.sort((x, y) => y.at - x.at); redraw(); } else { bt.disabled = false; fail(r); } };
      box.querySelectorAll('[data-exdel]').forEach(x => x.onclick = async () => { if (!x.dataset.arm) { x.dataset.arm = 1; x.textContent = 'Sure?'; x.classList.add('warn'); setTimeout(() => { if (x.isConnected) { delete x.dataset.arm; x.textContent = 'Remove'; x.classList.remove('warn'); } }, 4000); return; }
        const r = await post({ action: 'exp_del', id: +x.dataset.exdel }); if (r.ok) { d.expenses = d.expenses.filter(y => y.id !== +x.dataset.exdel); redraw(); } else fail(r); });
      box.querySelectorAll('[data-exstop]').forEach(x => x.onclick = async () => { const r = await post({ action: 'exp_stop', id: +x.dataset.exstop }); if (r.ok) { const y = d.expenses.find(z => z.id === +x.dataset.exstop); if (y) y.ended = r.ended; redraw(); } else fail(r); }); }
    try { enhance(box, { rev: revRows.map(r => sum(Object.values(r[1]), v => v)), ren: revRows.map(r => r[1].renewal || 0), act: memPts.map(p => p[1].length), new: suRows.map(r => r[1].buy), su: suRows.map(r => r[1].su) }); } catch (e) { console.error(e); }
    box.querySelector('[data-csv]').onclick = () => {
      const c = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      const csv = ['Date,Name,Email,Plan,Type,Paid,Refunded,Net,Promo,Discord', ...list.map(s => [new Date(s.at * 1000).toISOString().slice(0, 10), s.name, s.email, s.tier ? 'Tier ' + s.tier : '', KIND[s.kind] || s.kind, (s.amount / 100).toFixed(2), ((s.refunded || 0) / 100).toFixed(2), (net(s) / 100).toFixed(2), s.promo, s.discord].map(c).join(','))].join('\n');
      const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), l = document.createElement('a');
      l.href = u; l.download = `sales-${S.per}${S.tier ? '-tier' + S.tier : ''}.csv`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
    };
  };
  // redraws keep your place on the page (site rule)
  const redraw = () => { const y = scrollY; box.style.minHeight = box.offsetHeight + 'px'; draw(); scrollTo(0, y); box.style.minHeight = ''; };
  draw();
}
