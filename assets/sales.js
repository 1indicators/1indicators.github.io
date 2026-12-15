// Admin sales dashboard (J 2:44am ET 15 Dec: "a better and more comprehensive sales dashboard").
// Everything is worked out in the browser from /api/admin: d.sales (paid invoices), d.list (subscriptions), d.signups.
// Website (Stripe) sales only: Whop and Discord Server Shop money never reaches Stripe.
const DAY = 86400;
const PER = [['7d', '7D'], ['30d', '30D'], ['90d', '90D'], ['mtd', 'This month'], ['ytd', 'This year'], ['12m', '12M'], ['all', 'All']];
const KIND = { new: 'New', renewal: 'Renewal', change: 'Plan change', other: 'Other' };
const KC = { new: '#39ff14', renewal: '#2fb4ff', change: '#ffd400', other: '#9aa39a' };

export function mount(box, d, { money, esc }) {
  const LS = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const SS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const S = { per: LS('oneind_sd_per') || '30d', tier: +(LS('oneind_sd_tier') || 0), q: '', kind: '', more: 25 };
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

  const tile = (k, label, value, sub, dl, tone) => `<div class="sd-k${tone ? ' ' + tone : ''}"><small>${label}</small><b>${value}</b><span>${dl || ''}${sub ? ` <em>${sub}</em>` : ''}</span></div>`;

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
    const per = PER.find(p => p[0] === S.per)[1];
    const money0 = (c, short) => short && c >= 100000 ? '$' + (c / 100000).toFixed(c >= 1000000 ? 0 : 1) + 'K' : short ? '$' + Math.round(c / 100) : money(c);

    box.innerHTML = `<div class="sd">
      <div class="sd-bar0"><div class="sd-seg">${PER.map(([k, l]) => `<button type="button" data-per="${k}" class="${S.per === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="sd-seg">${[[0, 'All plans'], [2, 'Tier 2'], [1, 'Tier 1']].map(([k, l]) => `<button type="button" data-tier="${k}" class="${S.tier === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="sd-sp"></span><small class="note">${dlong(a)} to ${dlong(b)} · vs the ${per === 'All' ? 'time before' : 'period before'}</small></div>
      <div class="sd-ks">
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
      <div class="sd-g2">
        <div class="sd-c"><h4>Revenue · ${per}</h4><div class="sd-lg">${['new', 'renewal', 'change', 'other'].map(k => `<span><i style="background:${KC[k]}"></i>${KIND[k]}</span>`).join('')}</div>${stack(revRows, ['new', 'renewal', 'change', 'other'], money0)}</div>
        <div class="sd-c"><h4>Plan mix (now)</h4>${donut([['Tier 2 · ALL-ACCESS', t2, '#39ff14'], ['Tier 1 · INDICATORS', t1, '#ffd400']].filter(p => !S.tier || p[0].includes('Tier ' + S.tier)))}
          <h4 class="sd-mt">Funnel (all time)</h4><div class="sd-fun">${fun.map(([n, v], i) => `<div><span>${n}</span><i style="width:${Math.max(2, v / fmax * 100)}%"></i><b>${v}</b><small>${i ? (fun[i - 1][1] ? Math.min(100, Math.round(v / fun[i - 1][1] * 100)) + '%' : '–') : ''}</small></div>`).join('')}</div></div>
      </div>
      <div class="sd-g2 even">
        <div class="sd-c"><h4>Paying members over time</h4><div class="sd-lg">${memSeries.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>${lines(memSeries)}</div>
        <div class="sd-c"><h4>Sign-ups vs new buyers</h4><div class="sd-lg"><span><i style="background:#9aa39a"></i>Sign-ups</span><span><i style="background:#39ff14"></i>New buyers</span></div>${lines([{ name: 'Sign-ups', color: '#9aa39a', pts: suRows.map(r => [r[0], r[1].su]) }, { name: 'New buyers', color: '#39ff14', pts: suRows.map(r => [r[0], r[1].buy]) }])}</div>
      </div>
      <div class="sd-g3">
        <div class="sd-c"><h4>Coming in · next 30 days</h4><b class="sd-bigv">${money(sum(up, x => x.amount || 0))}</b><small class="note">${up.length} renewal${up.length === 1 ? '' : 's'} due</small>${stack(upWk, ['renewal'], money0)}
          <ul class="sd-ul">${up.slice(0, 6).map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${tn(x.tier)}<em>${dshort(x.periodEnd)}</em><b>${money(x.amount || 0)}</b></li>`).join('') || '<li class="note">Nothing due.</li>'}</ul></div>
        <div class="sd-c"><h4>At risk</h4><ul class="sd-ul">${risk.map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${x.status === 'past_due' ? '<i class="warnc">card failed</i>' : `<i class="warnc">ends ${dshort(x.periodEnd)}</i>`}<b>${money(x.amount || 0)}</b></li>`).join('') || '<li class="note">Nobody. 🎉</li>'}</ul>
          <h4 class="sd-mt">Ended · ${per}</h4><ul class="sd-ul">${ended.slice(0, 8).map(x => `<li><span>${esc(x.name || x.email || '—')}</span>${tn(x.tier)}<em>${dshort(x.endedAt)}</em>${x.reason ? `<i class="note">${esc(x.reason.replace(/_/g, ' '))}</i>` : ''}</li>`).join('') || '<li class="note">No one left.</li>'}</ul></div>
        <div class="sd-c"><h4>Promo codes · ${per}</h4>${promoRows.length ? `<table class="sd-t"><tr><th>Code</th><th class="num">Uses</th><th class="num">New</th><th class="num">Revenue</th></tr>${promoRows.map(([c, p]) => `<tr><td><b>${esc(c)}</b></td><td class="num">${p.n}</td><td class="num">${p.nw}</td><td class="num">${money(p.rev)}</td></tr>`).join('')}</table>` : '<p class="note">No codes used in this period.</p>'}
          <h4 class="sd-mt">Best days</h4><ul class="sd-ul">${Object.entries(cur.reduce((o, s) => { const k = Math.floor(s.at / DAY) * DAY; o[k] = (o[k] || 0) + net(s); return o; }, {})).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `<li><span>${dlong(+k)}</span><b>${money(v)}</b></li>`).join('') || '<li class="note">No sales yet.</li>'}</ul></div>
      </div>
      <div class="sd-c"><div class="sd-th"><h4>Payments · ${per} · ${list.length}</h4><span class="sd-sp"></span>
        <input type="search" class="sd-q" placeholder="Search name, email, code, Discord" value="${esc(S.q)}">
        <select class="sd-kind"><option value="">Every type</option>${Object.entries(KIND).map(([k, l]) => `<option value="${k}"${S.kind === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
        <button type="button" class="btn ghost sm" data-csv>Export CSV</button></div>
        ${list.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Date</th><th>Buyer</th><th>Plan</th><th>Type</th><th class="num">Paid</th><th>Promo</th><th>Discord</th><th></th></tr></thead><tbody>${list.slice(0, S.more).map(s => `<tr><td>${dshort(s.at)}</td>
          <td><b>${esc(s.name || '—')}</b><br><small>${esc(s.email)}</small></td><td>${tn(s.tier)}</td><td><span class="sd-kt" style="--c:${KC[s.kind]}">${KIND[s.kind] || esc(s.kind)}</span></td>
          <td class="num">${money(s.amount)}${s.refunded ? `<br><small class="warnc">−${money(s.refunded)} refunded</small>` : ''}</td><td>${esc(s.promo || '')}</td><td>${s.discord ? '@' + esc(s.discord) : '<span class="warnc">not linked</span>'}</td>
          <td>${s.refunded >= s.amount || !s.amount ? '' : `<button class="act" data-a="refund" data-invoice="${esc(s.id)}" data-max="${s.amount - s.refunded}" data-who="${esc(s.name || s.email)}">Refund</button>`}</td></tr>`).join('')}</tbody></table></div>
          ${list.length > S.more ? `<button type="button" class="btn ghost sm sd-more" data-more>Show ${Math.min(50, list.length - S.more)} more</button>` : ''}` : '<p class="note">No payments match.</p>'}
      </div>
      <p class="note">Website (Stripe) money only, after refunds${d.capped ? ', newest 1,000 payments' : ''}. Whop and Discord Server Shop sales aren't in Stripe, so they aren't here. Churn = plans that ended in the period ÷ plans active at its start. Lifetime value = average per member ÷ monthly churn (a rough guide).</p>
    </div>`;
    const keep = document.activeElement && document.activeElement.classList.contains('sd-q');
    box.querySelectorAll('[data-per]').forEach(x => x.onclick = () => { S.per = x.dataset.per; SS('oneind_sd_per', S.per); S.more = 25; redraw(); });
    box.querySelectorAll('[data-tier]').forEach(x => x.onclick = () => { S.tier = +x.dataset.tier; SS('oneind_sd_tier', S.tier); S.more = 25; redraw(); });
    const qi = box.querySelector('.sd-q'); qi.oninput = () => { S.q = qi.value; S.more = 25; redraw(true); };
    if (keep) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
    box.querySelector('.sd-kind').onchange = e => { S.kind = e.target.value; redraw(); };
    const mb = box.querySelector('[data-more]'); if (mb) mb.onclick = () => { S.more += 50; redraw(); };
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
