// Discord quickstart on the Resources tab: #get-started-here for the member's tier, read live through /api/quickstart.
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BLANK = /^[\s⠀]*$/;
// Channel names the bot can't see (private channels, forum posts), so links still read right.
const KNOWN = { '1572337071236980816': 'Futures 101', '1572355126096699440': '1STRAT Course', '1578139097225101503': 'Trading Toolkit', '1572336871395168457': 'Trading Psychology', '1572068832175063110': 'member-resources',
  '1515938178660438116': '🃏｜jpeezy-trades', '1569366253439811635': '📈｜member-trades', '1569366443496054866': '〽️｜mikes-trades', '1570863868090253554': '📝｜quote-of-the-day',
  '1570913283043496116': 'stream-schedule', '1574205190519652472': '🔥｜the-pit', '1577568163137069146': '🎬｜trading-vids', '1578239232860749904': '‼️｜live-newsfeed',
  '1578251674844270653': '📆｜econ-calendar', '1515939701658357921': '🔊 LIVESTREAMS' };

export function inline(s, ctx) {
  const links = [];
  const keep = h => `\u0000${links.push(h) - 1}\u0000`;
  const chan = id => { const n = ctx.names[id] || KNOWN[id]; return keep(`<a class="qch" href="https://discord.com/channels/${ctx.guild}/${id}" target="_blank" rel="noopener">${n ? '#' + esc(n) : 'Open in Discord'}</a>`); };
  s = s.replace(/<#(\d+)>/g, (_, id) => chan(id))
    .replace(/https:\/\/discord\.com\/channels\/\d+\/(\d+)(?:\/\d+)?/g, (_, id) => chan(id))
    .replace(/<a?:(\w+):(\d+)>/g, (_, n, id) => keep(`<img class="qemo" alt=":${esc(n)}:" src="https://cdn.discordapp.com/emojis/${id}.webp?size=48">`))
    .replace(/<@&?\d+>/g, '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, u) => keep(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`))
    .replace(/https?:\/\/[^\s<>)]+/g, u => {
      const yt = /youtu\.be\/([\w-]{6,})|youtube\.com\/watch\?v=([\w-]{6,})/.exec(u);
      if (yt) ctx.videos.push(yt[1] || yt[2]);
      return keep(`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, ''))}</a>`);
    });
  s = esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => links[i]);
}

export function block(text, ctx) {
  const out = []; let quote = [], list = [];
  const flush = () => {
    if (list.length) { out.push(`<ul>${list.map(l => `<li>${l}</li>`).join('')}</ul>`); list = []; }
    if (quote.length) { out.push(`<blockquote>${quote.join('<br>')}</blockquote>`); quote = []; }
  };
  for (const raw of text.split('\n')) {
    if (BLANK.test(raw)) { flush(); continue; }
    let m;
    if ((m = /^>\s?(.*)$/.exec(raw))) { if (list.length) flush(); quote.push(inline(m[1], ctx)); continue; }
    if ((m = /^\s*[•\-]\s+(.*)$/.exec(raw)) && !/^-#/.test(raw)) { if (quote.length) flush(); list.push(inline(m[1], ctx)); continue; }
    flush();
    if ((m = /^(#{1,3})\s+(.*)$/.exec(raw))) { const h = m[1].length + 1; out.push(`<h${h}>${inline(m[2], ctx)}</h${h}>`); continue; }
    if ((m = /^-#\s+(.*)$/.exec(raw))) { out.push(`<p class="qsmall">${inline(m[1], ctx)}</p>`); continue; }
    out.push(`<p>${inline(raw, ctx)}</p>`);
  }
  flush();
  return out.join('');
}

export const isDivider = a => /^div/i.test(a.name);
export function media(att) {
  return att.filter(a => !isDivider(a)).map(a => {
    if (/^video\//.test(a.type) || /\.(mov|mp4|webm)$/i.test(a.name))
      return `<video class="qimg" controls playsinline preload="metadata" src="${esc(a.url)}"></video>`;
    if (/^image\//.test(a.type)) return `<img class="qimg" loading="lazy" alt="" src="${esc(a.url)}"${a.w ? ` width="${a.w}" height="${a.h}"` : ''}>`;
    return `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>`;
  }).join('');
}

// Turn the channel's messages into sections: a new section starts at every big "# " heading or divider image.
export function render(d) {
  const ctx = { names: d.names || {}, guild: d.guild, videos: [] };
  const secs = [[]];
  let banner = '';
  d.msgs.forEach((m, i) => {
    const onlyImg = BLANK.test(m.content) && m.att.length;
    if (i === 0 && onlyImg) { banner = media(m.att); return; }
    if (BLANK.test(m.content) && m.att.length && m.att.every(isDivider)) { secs.push([]); return; }
    if (BLANK.test(m.content) && !m.att.length) return;
    if (/^[\s⠀]*#\s/.test(m.content) && secs[secs.length - 1].length) secs.push([]);
    ctx.videos = [];
    let h = block(m.content, ctx);
    h += ctx.videos.map(v => `<div class="qvid"><iframe loading="lazy" src="https://www.youtube-nocookie.com/embed/${v}" title="Video" allow="encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`).join('');
    h += media(m.att);
    secs[secs.length - 1].push(h);
  });
  const body = secs.filter(s => s.length).map((s, i) => `<section class="qsec${i ? '' : ' first'}">${s.join('')}</section>`).join('');
  return `${banner ? `<div class="qbanner">${banner}</div>` : ''}${body}`;
}

export async function mount(el, opts = {}) {
  el.innerHTML = '<p class="note">Loading the quickstart…</p>';
  try {
    const r = await fetch('/api/quickstart' + (opts.tier ? '?tier=' + opts.tier : ''), { credentials: 'same-origin' });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.detail || d.error || r.status);
    el.innerHTML = render(d);
    el.dataset.tier = d.tier;
    return d;
  } catch (e) {
    console.error(e);
    el.innerHTML = '<p class="note">The quickstart could not load right now. It is also pinned at the top of #get-started-here in the Discord.</p>';
  }
}
