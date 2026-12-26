// SEND TO YOUTUBE (J 8:38pm ET 17 Dec "i want a send to youtube").
// Cloudflare can't restream a browser stream, so the lead's Studio does it: every frame of the Studio preview (exactly what
// members see) is drawn onto a 1080p canvas, the stream's sound is mixed, both are encoded in the browser (WebCodecs:
// H.264 + AAC), cut into 2-second MPEG-TS pieces and sent through /api/ytpush to YouTube's HLS upload.
// YouTube runs about 10-20 seconds behind the site, like any YouTube live stream.

const W = 1920, H = 1080, FPS = 30, GOP = FPS * 2, VBR = 6000000, ABR = 128000, RATE = 44100;
const OFF = 126000; /* 1.4 s added to every timestamp so the clock (PCR) always runs ahead of zero */
// one silent AAC frame (44.1 kHz stereo), used when this browser can't encode AAC (only on Linux): the picture still goes out
const SILENT = new Uint8Array([0xff, 0xf1, 0x50, 0x80, 0x01, 0xbf, 0xfc, 0x21, 0x10, 0x04, 0x60, 0x8c, 0x1c]);
const AFRAME = 1024 / RATE * 1e6; // µs per AAC frame

export async function support() {
  if (!('VideoEncoder' in window)) return { ok: false, why: 'This browser can\'t send to YouTube. Use Chrome or Edge.' };
  const v = await pickVideo(); if (!v) return { ok: false, why: 'This computer can\'t encode H.264 video in the browser.' };
  const a = 'AudioEncoder' in window && (await AudioEncoder.isConfigSupported(aCfg()).catch(() => ({}))).supported;
  return { ok: true, sound: !!a };
}
const vCfg = (codec, hw) => ({ codec, width: W, height: H, bitrate: VBR, framerate: FPS, latencyMode: 'realtime', avc: { format: 'annexb' }, hardwareAcceleration: hw });
const aCfg = () => ({ codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: ABR, aac: { format: 'adts' } });
async function pickVideo() {
  for (const c of ['avc1.640028', 'avc1.4d4028']) for (const hw of ['prefer-hardware', 'no-preference']) {
    try { if ((await VideoEncoder.isConfigSupported(vCfg(c, hw))).supported) return vCfg(c, hw); } catch { /* next */ }
  }
  return null;
}

// ---------- drawing: copies the Studio preview box (videos, name tags, the Be right back / Starting soon card) ----------
export function painter(box, opt = {}) {
  const cv = document.createElement('canvas'); cv.width = opt.size ? opt.size.w : W; cv.height = opt.size ? opt.size.h : H;
  const ctx = cv.getContext('2d', { alpha: !!opt.animOnly });
  const shown = el => { for (let e = el; e && e !== box.parentNode; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05) return false; } return true; };
  const rad = el => { const v = getComputedStyle(el).borderTopLeftRadius, r = el.getBoundingClientRect(); return v.endsWith('%') ? Math.min(r.width, r.height) * parseFloat(v) / 100 : parseFloat(v) || 0; };
  const paint = () => {
    // ANIMATIONS ONLY, re-fitted to another shape (J 4:24pm ET 20 Dec "if you do one on the main livestream it's ratio'd on the vertical"):
    // big backgrounds stretch over the whole canvas, pictures and words keep their shape and grow (opt.zoom x the width), small pieces
    // (a lower third) are enlarged and centered. Transparent canvas, drawn over the vertical frame.
    if (opt.animOnly) { const CW = cv.width, CH = cv.height; ctx.clearRect(0, 0, CW, CH); paint.has = false; const R = box.getBoundingClientRect(), an = box.querySelector('.lr-anim.on'); if (!an || !R.width || !R.height) return cv;
      const fontOf = (cs, m) => `${cs.fontStyle === 'italic' ? 'italic ' : ''}${cs.fontWeight} ${parseFloat(cs.fontSize) * m}px ${cs.fontFamily}`, txOf = (n, cs) => (cs.textTransform === 'uppercase' ? n.textContent.toUpperCase() : n.textContent).replace(/\s+/g, ' ').trim();
      const texts = e => [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
      for (const c of an.children) { const cr = c.getBoundingClientRect(); if (!cr.width || !cr.height) continue; const full = cr.width >= R.width * 0.8 && cr.height >= R.height * 0.8, els = [c, ...c.querySelectorAll('*')];
        let k = Math.min(0.9 * CW / cr.width, 2.6 * CW / R.width);
        if (full) { let mw = R.width * 0.3; for (const e of els) { const cs = getComputedStyle(e); if (e.tagName === 'IMG') mw = Math.max(mw, Math.min(e.offsetWidth || 0, R.width)); else for (const n of texts(e)) { ctx.font = fontOf(cs, 1); const t = txOf(n, cs); mw = Math.max(mw, Math.min(R.width, ctx.measureText(t).width + (parseFloat(cs.letterSpacing) || 0) * t.length)); } }
          k = Math.min((opt.zoom || 1.9) * CW / R.width, 0.78 * CW / mw); }
        const pox = CW / 2 - (cr.left - R.left + cr.width / 2) * k, poy = CH * (0.18 + 0.64 * ((cr.top - R.top + cr.height / 2) / R.height)) - (cr.top - R.top + cr.height / 2) * k;
        const map = (r, stretch) => { if (!full) return { x: pox + (r.left - R.left) * k, y: poy + (r.top - R.top) * k, w: r.width * k, h: r.height * k };
          if (stretch) return { x: (r.left - R.left) / R.width * CW, y: (r.top - R.top) / R.height * CH, w: r.width / R.width * CW, h: r.height / R.height * CH };
          return { x: CW / 2 + (r.left - R.left - R.width / 2) * k, y: CH / 2 + (r.top - R.top - R.height / 2) * k, w: r.width * k, h: r.height * k }; };
        for (const e of els) { let op = 1; for (let p = e; p && p !== box; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < 0.03) continue; const cs = getComputedStyle(e), r = e.getBoundingClientRect(), tn = texts(e); if (!r.width || !r.height || cs.display === 'none' || cs.visibility === 'hidden') continue;
          const b = map(r, e.tagName !== 'IMG' && !tn.length && (r.width >= R.width * 0.5 || r.height >= R.height * 0.5));
          ctx.save(); ctx.globalAlpha = Math.min(1, op);
          if (e.tagName === 'IMG') { if (e.complete && e.naturalWidth) ctx.drawImage(e, b.x, b.y, b.w, b.h); }
          else { if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) { ctx.save(); ctx.beginPath(); const r0 = rad(e) * k; if (r0 && ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(r0, b.w / 2, b.h / 2)); else ctx.rect(b.x, b.y, b.w, b.h); ctx.clip(); ctx.fillStyle = cs.backgroundColor; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.restore(); }
            const sc = e.offsetWidth ? r.width / e.offsetWidth : 1;
            for (const n of tn) { const rg = document.createRange(); rg.selectNodeContents(n); const tr = rg.getBoundingClientRect(); if (!tr.width) continue; const tb = map(tr, false);
              ctx.fillStyle = cs.color; ctx.font = fontOf(cs, k * sc); if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : `${parseFloat(cs.letterSpacing) * k * sc}px`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(txOf(n, cs), tb.x + tb.w / 2, tb.y + tb.h / 2); } }
          ctx.restore(); }
        paint.has = true; }
      return cv; }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const R = box.getBoundingClientRect(); if (!R.width || !R.height) return cv; const noCams = !!(opt.noCams && opt.noCams()), noBan = !!(opt.noBan && opt.noBan());
    const k = Math.min(W / R.width, H / R.height), ox = (W - R.width * k) / 2, oy = (H - R.height * k) / 2;
    const at = el => { const r = el.getBoundingClientRect(); return { x: ox + (r.left - R.left) * k, y: oy + (r.top - R.top) * k, w: r.width * k, h: r.height * k }; };
    const clip = (b, r, fn) => { ctx.save(); ctx.beginPath(); if (r && ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, r * k); else ctx.rect(b.x, b.y, b.w, b.h); ctx.clip(); fn(); ctx.restore(); };
    [...box.querySelectorAll('video')].map((v, i) => [v, i]).sort((a, b) => (a[0].closest('.lr-cams') ? 1e4 : (+a[0].style.zIndex || 0)) - (b[0].closest('.lr-cams') ? 1e4 : (+b[0].style.zIndex || 0)) || a[1] - b[1]).forEach(([v]) => {
      if (!v.srcObject || !v.videoWidth || !shown(v)) return;
      if (noCams && (v.closest('.lr-cams') || v.classList.contains('cam'))) return; /* camera tiles of the 2x2 layout too (J 5:03pm ET 20 Dec "i dont want the redundant camera") */ // the vertical shows its own camera (J 1:28pm ET 20 Dec)
      const b = at(v); if (b.w < 2 || b.h < 2) return;
      const cr = v.dataset.crop ? v.dataset.crop.split(',').map(Number) : null, sX = cr ? cr[0] * v.videoWidth : 0, sY = cr ? cr[1] * v.videoHeight : 0, sW = cr ? cr[2] * v.videoWidth : v.videoWidth, sH = cr ? cr[3] * v.videoHeight : v.videoHeight; /* cropped screens: draw only that part */
      const holder = v.closest('.lr-cb'), fit = getComputedStyle(v).objectFit, vr = sW / sH, br = b.w / b.h;
      let dw = b.w, dh = b.h;
      if (fit === 'cover' ? vr > br : vr < br) dw = b.h * vr; else dh = b.w / vr;
      if (fit !== 'cover' && fit !== 'contain') { dw = b.w; dh = b.h; }
      clip(b, holder ? rad(holder) : rad(v), () => {
        const mirror = getComputedStyle(v).transform.startsWith('matrix(-1');
        if (mirror) { ctx.translate(b.x + b.w, 0); ctx.scale(-1, 1); ctx.drawImage(v, sX, sY, sW, sH, (b.w - dw) / 2, b.y + (b.h - dh) / 2, dw, dh); }
        else ctx.drawImage(v, sX, sY, sW, sH, b.x + (b.w - dw) / 2, b.y + (b.h - dh) / 2, dw, dh);
      });
      if (holder) { const cs = getComputedStyle(holder); const bw = parseFloat(cs.borderTopWidth) || 0;
        if (bw) { ctx.save(); ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = bw * k; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, rad(holder) * k); else ctx.rect(b.x, b.y, b.w, b.h); ctx.stroke(); ctx.restore(); } }
    });
    const text = el => { if (!el || !el.textContent.trim() || !shown(el)) return; const cs = getComputedStyle(el), b = at(el);
      if (cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) clip(b, rad(el), () => { ctx.fillStyle = cs.backgroundColor; ctx.fillRect(b.x, b.y, b.w, b.h); });
      ctx.fillStyle = cs.color; ctx.font = `${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`; ctx.textBaseline = 'middle';
      const al = cs.textAlign === 'center' || getComputedStyle(el.parentElement).alignItems === 'center' ? 'center' : 'left'; ctx.textAlign = al;
      const pl = parseFloat(cs.paddingLeft) * k || 0; ctx.fillText(el.textContent.trim(), al === 'center' ? b.x + b.w / 2 : b.x + pl, b.y + b.h / 2, b.w); };
    if (!noCams) box.querySelectorAll('.lr-cb > span').forEach(text);
    // overlays: banner, ticker, chat message, countdown, logo (J 9:07pm ET 17 Dec)
    // animations: paint every piece (backgrounds, pictures, words) at its current spot, size and fade
    const all = root => root.querySelectorAll('*').forEach(e => { let op = 1; for (let p = e; p && p !== box; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < 0.03) return; const b = at(e), cs = getComputedStyle(e); if (!b.w || !b.h) return;
      ctx.save(); ctx.globalAlpha = Math.min(1, op);
      if (e.tagName === 'IMG') { if (e.complete && e.naturalWidth) ctx.drawImage(e, b.x, b.y, b.w, b.h); }
      else { if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) clip(b, rad(e), () => { ctx.fillStyle = cs.backgroundColor; ctx.fillRect(b.x, b.y, b.w, b.h); });
        if (!e.children.length && e.textContent.trim()) { const tx = cs.textTransform === 'uppercase' ? e.textContent.trim().toUpperCase() : e.textContent.trim(); ctx.fillStyle = cs.color; ctx.font = `${cs.fontStyle === 'italic' ? 'italic ' : ''}${cs.fontWeight} ${parseFloat(cs.fontSize) * k}px ${cs.fontFamily}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(tx, b.x + b.w / 2, b.y + b.h / 2, b.w); } }
      ctx.restore(); });
    // YouTube end card (J 1:41am ET 18 Dec; styles 1:47am): gradients, glows, every text run where the browser put it, clipped like the page
    const SH = v => { const m = v && v !== 'none' && v.match(/(rgba?\([^)]*\)|#[0-9a-f]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+([\d.]+)px)?/i); return m ? { c: m[1], b: +(m[4] || 0) } : null; };
    const GR = (v, b) => { const m = v && v.match(/^(linear|radial)-gradient\((.*)\)$/); if (!m || /gradient\(/.test(m[2])) return null;
      const st = [...m[2].matchAll(/(rgba?\([^)]*\)|#[0-9a-f]{3,8})(?:\s+(-?[\d.]+)%)?/gi)]; if (st.length < 2) return null; let g;
      if (m[1] === 'radial') { const p = m[2].match(/at\s+([\d.]+)%\s+([\d.]+)%/), cx = b.x + b.w * (p ? p[1] / 100 : .5), cy = b.y + b.h * (p ? p[2] / 100 : .5); g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(b.w, b.h) / 2); }
      else { const dg = m[2].match(/^\s*(-?[\d.]+)deg/), a = (dg ? +dg[1] : /^\s*to right/.test(m[2]) ? 90 : 180) * Math.PI / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2, L = (Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a))) / 2;
        g = ctx.createLinearGradient(cx - Math.sin(a) * L, cy + Math.cos(a) * L, cx + Math.sin(a) * L, cy - Math.cos(a) * L); }
      st.forEach((x, i) => { try { g.addColorStop(Math.max(0, Math.min(1, x[2] != null ? x[2] / 100 : i / (st.length - 1))), x[1]); } catch { /* */ } }); return g; };
    const deep = root => { const els = [root, ...root.querySelectorAll('*')];
      for (const e of els) { const cs = getComputedStyle(e); if (cs.display === 'none') continue; let op = 1; for (let p = e; p && p !== box; p = p.parentElement) op *= +getComputedStyle(p).opacity; if (op < 0.03) continue;
        const b = at(e); if (!b.w || !b.h) continue; ctx.save(); ctx.globalAlpha = Math.min(1, op);
        for (let p = e.parentElement; p && p !== box; p = p.parentElement) { const ps = getComputedStyle(p); if (ps.overflow === 'hidden' || p === root) { const pb = at(p), r = rad(p); ctx.beginPath(); if (r && ctx.roundRect) ctx.roundRect(pb.x, pb.y, pb.w, pb.h, r * k); else ctx.rect(pb.x, pb.y, pb.w, pb.h); ctx.clip(); } }
        const r = rad(e), fill = f => { ctx.save(); const s = SH(cs.boxShadow); if (s && s.b) { ctx.shadowColor = s.c; ctx.shadowBlur = s.b * k; } ctx.fillStyle = f; ctx.beginPath(); if (r && ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(r * k, b.h / 2, b.w / 2)); else ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.restore(); };
        if (e.tagName === 'IMG') { if (e.complete && e.naturalWidth) ctx.drawImage(e, b.x, b.y, b.w, b.h); ctx.restore(); continue; }
        if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) fill(cs.backgroundColor);
        const g = cs.backgroundImage !== 'none' && !/,\s*(linear|radial)-gradient/.test(cs.backgroundImage) && GR(cs.backgroundImage, b); if (g) fill(g);
        const bw = parseFloat(cs.borderTopWidth) || 0; if (bw >= 1 && cs.borderTopStyle === 'solid' && !/rgba\(0, 0, 0, 0\)/.test(cs.borderTopColor)) { ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = bw * k; ctx.beginPath(); const h2 = bw * k / 2; if (r && ctx.roundRect) ctx.roundRect(b.x + h2, b.y + h2, b.w - h2 * 2, b.h - h2 * 2, Math.max(0, Math.min(r * k, b.h / 2) - h2)); else ctx.rect(b.x + h2, b.y + h2, b.w - h2 * 2, b.h - h2 * 2); ctx.stroke(); }
        const sc = e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1;
        for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(n); const tr = rg.getBoundingClientRect(); if (!tr.width) continue;
          const tx = (cs.textTransform === 'uppercase' ? n.textContent.toUpperCase() : n.textContent).replace(/\s+/g, ' ').trim(), s = SH(cs.textShadow);
          ctx.save(); if (s && s.b) { ctx.shadowColor = s.c; ctx.shadowBlur = s.b * k; } ctx.fillStyle = cs.color; ctx.font = `${cs.fontStyle === 'italic' ? 'italic ' : ''}${cs.fontWeight} ${parseFloat(cs.fontSize) * k * sc}px ${cs.fontFamily}`;
          if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : `${parseFloat(cs.letterSpacing) * k * sc}px`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          ctx.fillText(tx, ox + (tr.left - R.left) * k, oy + (tr.top - R.top + tr.height / 2) * k); ctx.restore(); }
        ctx.restore(); } };
    const yte = box.querySelector('.lr-yte'); if (yte && !yte.hidden && shown(yte)) { deep(yte); return cv; }
    const card = box.querySelector('.lr-card');
    // Edit desk (J 2:11pm ET 20 Dec): the host sees the desk, but YouTube/recording/vertical still get the break card
    if(card && (shown(card) || (box.classList.contains('peekdesk') && /^(brb|soon)$/.test(box.dataset.scene || ''))) && card.shadowRoot){
      const root=card.shadowRoot, get=s=>root.querySelector(s), scene=get('#scene'), b=at(card),br=scene.classList.contains('brb'), id=Number(scene.className.slice(-1))||0;
      const style=getComputedStyle(scene),a=style.getPropertyValue('--lime').trim()||'#8eff62',c=style.getPropertyValue('--aqua').trim()||'#13edb6',t=performance.now()/1000;
      clip(b,0,()=>{
        const cx=b.x+b.w*([1,2].includes(id)?.5:br?.245:.74), cy=b.y+b.h*(id===2?.27:id===1?.33:.5),w=b.w;
        const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,w*.65);bg.addColorStop(0,[br?'#123e40':'#17432f',br?'#163071':'#381376',br?'#243347':'#422c12',br?'#733111':'#922011',br?'#06382e':'#0c315a'][id]);bg.addColorStop(1,'#04060a');ctx.fillStyle=bg;ctx.fillRect(b.x,b.y,b.w,b.h);
        const line=(x,y,u,v,color,l=1)=>{ctx.strokeStyle=color;ctx.lineWidth=l;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()};
        if(id===1){ctx.save();ctx.beginPath();ctx.arc(cx,cy,.15*w,0,7);ctx.clip();const g=ctx.createLinearGradient(0,cy-w*.15,0,cy+w*.15);g.addColorStop(0,'#ffac67');g.addColorStop(1,'#9b28e5');ctx.fillStyle=g;for(let i=0;i<15;i++)ctx.fillRect(cx-.16*w,cy-.15*w+.021*w*i,.32*w,.017*w);ctx.restore();for(let i=-16;i<=16;i++)line(cx+i*w*.025,b.y+b.h*.6,cx+i*w*.11,b.y+b.h,'#c16afa66');for(let i=0;i<10;i++){const y=b.y+b.h*(.6+.4*Math.pow((i+t*.75)%10/10,2));line(b.x,y,b.x+w,y,'#be71ff77')}}
        else if(id===3){for(let j=0;j<26;j++){let x=b.x+((t*.75+j*.38)%1.5-.25)*w,y=b.y+(j*47%26)*b.h/26;line(x,y,x+.16*w,y-.03*w,a+'66',j%5?1:4)}line(cx+w*.15,b.y,cx-w*.1,b.y+b.h,c+'88',w*.03)}
        else{for(let j=0;j<3;j++){ctx.beginPath();ctx.strokeStyle=j?c+'66':a+'88';ctx.lineWidth=1.5;const angle=t*.4+j*1.9;ctx.arc(cx,cy,w*((id===2?.105:.19)+j*.009),angle,angle+(j?4.6:6.29));ctx.stroke()}if(id===4)line(cx,cy,cx+w*.185*Math.cos(t),cy+w*.185*Math.sin(t),a+'99',2)}
        for(let j=0;j<72;j++){ctx.fillStyle=a+'77';ctx.fillRect(b.x+w*((j*237)%1000)/1000,b.y+b.h*(1-((j*.473+t*.024)%1)),2,2)}
        for(const img of root.querySelectorAll('img')){if(!img.naturalWidth)continue;const p=at(img),s=Math.min(p.w/img.naturalWidth,p.h/img.naturalHeight),iw=img.naturalWidth*s,ih=img.naturalHeight*s;ctx.save();ctx.filter=getComputedStyle(img).filter.split('drop-shadow')[0].trim()||'none';ctx.drawImage(img,p.x+(p.w-iw)/2,p.y+(p.h-ih)/2,iw,ih);ctx.restore()}
        for(const el of root.querySelectorAll('.cap strong,time,.eyebrow,h1,h1 span,.subtitle,.counter small,#remain,.base span')){
          if(!el.offsetWidth && !el.getClientRects().length)continue;const st=getComputedStyle(el);for(const n of el.childNodes){if(n.nodeType!==3||!n.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(n);const tr=range.getBoundingClientRect();if(!tr.width)continue;const x=ox+(tr.left-R.left)*k,y=oy+(tr.top+tr.height/2-R.top)*k;ctx.save();ctx.font=st.fontStyle+' '+st.fontWeight+' '+parseFloat(st.fontSize)*k+'px '+st.fontFamily;ctx.textAlign='left';ctx.textBaseline='middle';if('letterSpacing'in ctx)ctx.letterSpacing=(parseFloat(st.letterSpacing)||0)*k+'px';ctx.fillStyle=st.color;if(el.matches('h1 span')){const g=ctx.createLinearGradient(x,y,x+tr.width*k,y);g.addColorStop(0,a);g.addColorStop(1,c);ctx.fillStyle=g}ctx.fillText(st.textTransform==='uppercase'?n.textContent.toUpperCase():n.textContent,x,y,Math.min(tr.width,el.clientWidth||tr.width)*k);ctx.restore()}
        }
      });
    } else if (card && shown(card)) { const b = at(card), cs = getComputedStyle(card);
      clip(b, rad(card), () => { ctx.fillStyle = /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) ? '#030504' : cs.backgroundColor; ctx.fillRect(b.x, b.y, b.w, b.h);
        const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 0, b.x + b.w / 2, b.y + b.h / 2, b.w / 2); g.addColorStop(0, '#39ff1418'); g.addColorStop(1, '#0000'); ctx.fillStyle = g; ctx.fillRect(b.x, b.y, b.w, b.h); });
      all(card); }
    const an = !(opt.noAnim && opt.noAnim()) && box.querySelector('.lr-anim.on'); if (an) clip(at(an), rad(an), () => all(an));
    box.querySelectorAll('.lr-ovs > .on').forEach(o => { if (!shown(o) || o.classList.contains('lr-anim') || (noBan && o.matches('.lr-ban, .lr-tick'))) return; const b = at(o), cs = getComputedStyle(o);
      if (o.tagName === 'IMG') { if (o.complete && o.naturalWidth) ctx.drawImage(o, b.x, b.y, b.w, b.h); return; }
      clip(b, rad(o), () => {
        if (!/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor)) { ctx.fillStyle = cs.backgroundColor; ctx.fillRect(b.x, b.y, b.w, b.h); }
        const bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
        if (bl > bt) { ctx.fillStyle = cs.borderLeftColor; ctx.fillRect(b.x, b.y, bl * k, b.h); }
        if (bt) { ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = bt * k * 2; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(b.x, b.y, b.w, b.h, rad(o) * k); else ctx.rect(b.x, b.y, b.w, b.h); ctx.stroke(); }
        o.querySelectorAll('img').forEach(im => { if (im.complete && im.naturalWidth && shown(im)) { const ib = at(im); ctx.drawImage(im, ib.x, ib.y, ib.w, ib.h); } });
        o.querySelectorAll('b, span, small').forEach(t => { if (t.hidden || !t.textContent.trim()) return; const ts = getComputedStyle(t), tb = at(t);
          ctx.fillStyle = ts.color; ctx.font = `${ts.fontStyle === 'italic' ? 'italic ' : ''}${ts.fontWeight} ${parseFloat(ts.fontSize) * k}px ${ts.fontFamily}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          ctx.fillText((ts.textTransform === 'uppercase' ? t.textContent.toUpperCase() : t.textContent).replace(/\s+$/,''), tb.x + (parseFloat(ts.paddingLeft) || 0) * k, tb.y + tb.h / 2); });
      }); });
    return cv;
  };
  return paint;
}

// ---------- MPEG-TS ----------
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i << 24; for (let j = 0; j < 8; j++) c = c & 0x80000000 ? (c << 1) ^ 0x04c11db7 : c << 1; t[i] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = ((c << 8) ^ CRC[((c >>> 24) ^ x) & 0xff]) >>> 0; return c; };
const PMT = 0x1000, VPID = 0x100, APID = 0x101;
function section(bytes) { const c = crc32(bytes); return [0, ...bytes, c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255, c & 255]; }
const PAT = () => section([0x00, 0xb0, 13, 0x00, 0x01, 0xc1, 0x00, 0x00, 0x00, 0x01, 0xe0 | (PMT >> 8), PMT & 255]);
const PMTS = () => section([0x02, 0xb0, 23, 0x00, 0x01, 0xc1, 0x00, 0x00, 0xe0 | (VPID >> 8), VPID & 255, 0xf0, 0x00,
  0x1b, 0xe0 | (VPID >> 8), VPID & 255, 0xf0, 0x00, 0x0f, 0xe0 | (APID >> 8), APID & 255, 0xf0, 0x00]);
const ts5 = (pfx, t) => { const hi = Math.floor(t / 2 ** 30) & 7, lo = t % 2 ** 30; return [(pfx << 4) | (hi << 1) | 1, (lo >>> 22) & 255, (((lo >>> 15) & 127) << 1) | 1, (lo >>> 7) & 255, ((lo & 127) << 1) | 1]; };
const pcr6 = t => { const b = Math.floor(t); const hi = Math.floor(b / 2); return [Math.floor(hi / 2 ** 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, ((b & 1) << 7) | 0x7e, 0]; };
class Muxer {
  constructor(cc) { this.cc = cc || {}; this.out = []; this.len = 0; } /* continuity counters carry on from piece to piece */
  push(a) { this.out.push(a); this.len += a.length; }
  packets(pid, payload, { pcr = null, rai = false } = {}) {
    let i = 0, first = true;
    while (i < payload.length || first) {
      const rest = payload.length - i, af = [];
      if (first && (pcr !== null || rai)) { af.push((rai ? 0x40 : 0) | (pcr !== null ? 0x10 : 0)); if (pcr !== null) af.push(...pcr6(pcr)); }
      let afLen = af.length ? af.length + 1 : 0;
      if (rest < 184 - afLen) { const need = 184 - afLen - rest; if (!afLen) { afLen = need; if (need >= 2) af.push(0x00); } else afLen += need; }
      const p = new Uint8Array(188); p[0] = 0x47; p[1] = (first ? 0x40 : 0) | ((pid >> 8) & 0x1f); p[2] = pid & 255;
      const cc = this.cc[pid] = ((this.cc[pid] ?? -1) + 1) & 15;
      p[3] = (afLen ? 0x30 : 0x10) | cc; let o = 4;
      if (afLen) { p[o++] = afLen - 1; for (let j = 0; j < afLen - 1; j++) p[o++] = j < af.length ? af[j] : 0xff; }
      const n = 188 - o; p.set(payload.subarray(i, i + n), o); i += n; first = false; this.push(p);
    }
  }
  tables() { this.packets(0, new Uint8Array(PAT())); this.packets(PMT, new Uint8Array(PMTS())); }
  pes(pid, sid, pts, data, opts) {
    const len = pid === APID ? data.length + 8 : 0;
    const h = [0, 0, 1, sid, (len >> 8) & 255, len & 255, 0x80, 0x80, 5, ...ts5(2, pts)];
    const b = new Uint8Array(h.length + data.length); b.set(h); b.set(data, h.length); this.packets(pid, b, opts);
  }
  bytes() { const b = new Uint8Array(this.len); let o = 0; for (const a of this.out) { b.set(a, o); o += a.length; } this.out = []; this.len = 0; return b; }
}
const AUD = new Uint8Array([0, 0, 0, 1, 9, 0xf0]);
const nalTypes = d => { const t = []; for (let i = 0; i + 3 < d.length; i++) if (d[i] === 0 && d[i + 1] === 0 && (d[i + 2] === 1 || (d[i + 2] === 0 && d[i + 3] === 1))) { const s = d[i + 2] === 1 ? i + 3 : i + 4; t.push(d[s] & 31); i = s; } return t; };
function avcCtoAnnexB(desc) { // avcC record -> 00 00 00 01 SPS 00 00 00 01 PPS
  const d = new Uint8Array(desc.buffer ? desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength) : desc); const out = []; let o = 5;
  const ns = d[o++] & 31; for (let i = 0; i < ns; i++) { const l = (d[o] << 8) | d[o + 1]; o += 2; out.push(0, 0, 0, 1, ...d.subarray(o, o + l)); o += l; }
  const np = d[o++]; for (let i = 0; i < np; i++) { const l = (d[o] << 8) | d[o + 1]; o += 2; out.push(0, 0, 0, 1, ...d.subarray(o, o + l)); o += l; }
  return new Uint8Array(out);
}

// ---------- the sender ----------
// box: the Studio preview element. tracks(): the audio tracks to mix (your mic, your screen's sound, the others on stream).
// on(state): { status: 'starting'|'live'|'error'|'off', msg, behind, kbps }
export function start({ box, tracks, on = () => {}, push = (f, body) => fetch('/api/ytpush?f=' + f, { method: 'POST', credentials: 'same-origin', body }).then(r => r.json().catch(() => ({ ok: false, status: r.status }))) }) {
  let stopped = false, venc = null, aenc = null, ac = null, dest = null, reader = null, tick = null, frameN = 0;
  const t0 = performance.now(), id = Date.now().toString(36), list = `p${id}.m3u8`;
  const paint = painter(box), srcs = new Map();
  let spsPps = null, seg = null, segN = 0, aBase = null, aNext = 0, sound = false;
  const audioQ = [], done = [], queue = [], ccs = {}; let sending = false, lastErr = '', sentBytes = 0, sentAt = performance.now();
  const fail = m => { if (stopped) return; on({ status: 'error', msg: m }); stop(); };

  const cut = (endUs, nextKey) => {
    if (seg && seg.v.length) {
      if (!sound) { while (aNext < endUs) { audioQ.push({ t: aNext, d: SILENT }); aNext += AFRAME; } }
      const mux = new Muxer(ccs); mux.tables();
      const au = audioQ.filter(a => a.t < endUs); audioQ.splice(0, au.length);
      // interleave by time; audio goes out ~4 frames per PES
      const items = seg.v.map(v => ({ t: v.t, v }));
      for (let i = 0; i < au.length; i += 4) { const g = au.slice(i, i + 4); const n = g.reduce((s, x) => s + x.d.length, 0), d = new Uint8Array(n); let o = 0; g.forEach(x => { d.set(x.d, o); o += x.d.length; }); items.push({ t: g[0].t, a: d }); }
      items.sort((x, y) => x.t - y.t);
      items.forEach((it, i) => {
        const p90 = Math.round(it.t * 0.09) + OFF;
        if (it.v) mux.pes(VPID, 0xe0, p90, it.v.d, { pcr: i === 0 || it.v.key ? p90 - 63000 : null, rai: it.v.key });
        else mux.pes(APID, 0xc0, p90, it.a);
      });
      const n = segN++, dur = (endUs - seg.t) / 1e6;
      queue.push({ name: `s${id}_${n}.ts`, body: mux.bytes(), dur, n });
      send();
    }
    seg = nextKey === undefined ? null : { t: endUs, v: [] };
  };
  const playlist = () => { const last = done.slice(-5); const td = Math.ceil(Math.max(2, ...last.map(x => x.dur)));
    return `#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:${td}\n#EXT-X-MEDIA-SEQUENCE:${last.length ? last[0].n : 0}\n` + last.map(x => `#EXTINF:${x.dur.toFixed(3)},\n${x.name}\n`).join(''); };
  async function send() {
    if (sending || stopped) return; sending = true;
    try {
      while (queue.length && !stopped) {
        if (queue.length > 6) queue.splice(0, queue.length - 3); /* fell far behind (slow upload): skip ahead rather than lag forever */
        const s = queue[0]; let r = null;
        for (let k = 0; k < 4 && !stopped; k++) { r = await push(s.name, s.body).catch(() => null); if (r && (r.ok || r.status === 401 || r.status === 400 || r.error)) break; await new Promise(z => setTimeout(z, 500 * 2 ** k)); }
        if (!r || !r.ok) {
          const why = r && r.error === 'nokey' ? 'No YouTube stream URL saved yet.' : r && r.status === 401 ? 'YouTube refused the stream key. Make a new HLS stream key and paste its URL again.' : r && r.error === 'notlead' ? 'Only the lead can send to YouTube.' : 'YouTube is not answering. Still trying…';
          if (r && (r.status === 401 || r.error === 'nokey' || r.error === 'notlead')) { fail(why); break; }
          lastErr = why; queue.shift(); on({ status: 'live', msg: why, behind: queue.length }); continue;
        }
        queue.shift(); done.push(s); sentBytes += s.body.length; lastErr = '';
        await push(list, new TextEncoder().encode(playlist())).catch(() => null);
        const secs = (performance.now() - sentAt) / 1000;
        on({ status: 'live', msg: '', behind: queue.length, kbps: secs > 0 ? Math.round(sentBytes * 8 / secs / 1000) : 0, pieces: done.length });
      }
    } finally { sending = false; }
  }

  (async () => {
    on({ status: 'starting', msg: 'Starting…' });
    const vc = await pickVideo(); if (!vc) return fail('This computer can\'t encode H.264 video in the browser.');
    venc = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !spsPps) spsPps = avcCtoAnnexB(meta.decoderConfig.description);
        let d = new Uint8Array(chunk.byteLength); chunk.copyTo(d);
        const key = chunk.type === 'key';
        if (key && spsPps && !nalTypes(d).includes(7)) { const x = new Uint8Array(spsPps.length + d.length); x.set(spsPps); x.set(d, spsPps.length); d = x; }
        const all = new Uint8Array(AUD.length + d.length); all.set(AUD); all.set(d, AUD.length);
        const t = chunk.timestamp;
        if (key) cut(t, true);
        if (seg) seg.v.push({ t, d: all, key });
      },
      error: e => fail('Video encoder stopped: ' + e.message),
    });
    venc.configure(vc);
    // sound: everything on the stream mixed into one track
    try {
      sound = 'AudioEncoder' in window && !!(await AudioEncoder.isConfigSupported(aCfg()).catch(() => ({}))).supported && 'MediaStreamTrackProcessor' in window;
      if (sound) {
        ac = new AudioContext({ sampleRate: RATE }); dest = ac.createMediaStreamDestination(); dest.channelCount = 2;
        const keep = ac.createConstantSource(); keep.offset.value = 0; keep.connect(dest); keep.start(); /* silence still flows when nobody talks */
        const sync = () => { const want = new Map((tracks() || []).filter(t => t && t.readyState === 'live').map(t => [t.id, t]));
          srcs.forEach((n, k) => { if (!want.has(k)) { n.disconnect(); srcs.delete(k); } });
          want.forEach((t, k) => { if (!srcs.has(k)) { const n = ac.createMediaStreamSource(new MediaStream([t])); n.connect(dest); srcs.set(k, n); } }); };
        sync(); srcs.sync = setInterval(sync, 1000);
        aenc = new AudioEncoder({ output: chunk => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); audioQ.push({ t: chunk.timestamp, d }); }, error: () => { sound = false; aNext = performance.now() - t0 > 0 ? (performance.now() - t0) * 1000 : 0; } });
        aenc.configure(aCfg());
        reader = new MediaStreamTrackProcessor({ track: dest.stream.getAudioTracks()[0] }).readable.getReader();
        (async () => { while (!stopped) { const { value, done: end } = await reader.read().catch(() => ({ done: true })); if (end) break;
          if (aBase === null) aBase = value.timestamp - (performance.now() - t0) * 1000;
          const ts = value.timestamp - aBase;
          if (aenc && aenc.state === 'configured' && sound) { const f = new AudioData({ format: value.format, sampleRate: value.sampleRate, numberOfFrames: value.numberOfFrames, numberOfChannels: value.numberOfChannels, timestamp: ts, data: (() => { const b = new ArrayBuffer(value.allocationSize({ planeIndex: 0 }) * (value.format.endsWith('planar') ? value.numberOfChannels : 1)); if (value.format.endsWith('planar')) { const per = value.allocationSize({ planeIndex: 0 }); for (let p = 0; p < value.numberOfChannels; p++) value.copyTo(new Uint8Array(b, p * per, per), { planeIndex: p }); } else value.copyTo(b, { planeIndex: 0 }); return b; })() }); aenc.encode(f); f.close(); }
          value.close(); } })();
      }
    } catch { sound = false; }
    if (!sound) on({ status: 'starting', msg: 'This browser can\'t make YouTube sound (AAC), so YouTube gets the picture only. Chrome or Edge on Windows/Mac has it.' });
    // frames: a worker clock keeps ticking even when the Studio tab is in the background
    const wk = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${Math.round(1000 / FPS)})`], { type: 'text/javascript' })));
    tick = wk; let last = -1;
    wk.onmessage = () => {
      if (stopped || !venc || venc.state !== 'configured') return;
      const us = Math.round((performance.now() - t0) * 1000), slot = Math.floor(us / (1e6 / FPS));
      if (slot === last) return; last = slot;
      if (venc.encodeQueueSize > 3) return; /* the encoder is behind: drop this frame */
      const fr = new VideoFrame(paint(), { timestamp: us });
      venc.encode(fr, { keyFrame: frameN % GOP === 0 }); fr.close(); frameN++;
    };
  })().catch(e => fail('Could not start: ' + e.message));

  function stop() {
    if (stopped) return; stopped = true;
    if (tick) tick.terminate();
    try { if (reader) reader.cancel(); } catch { /* gone */ }
    if (srcs.sync) clearInterval(srcs.sync);
    try { venc && venc.state !== 'closed' && venc.close(); } catch { /* gone */ }
    try { aenc && aenc.state !== 'closed' && aenc.close(); } catch { /* gone */ }
    if (ac) ac.close().catch(() => {});
    on({ status: 'off', msg: '' });
  }
  return { stop, get sending() { return !stopped; } };
}

// RECORD (J 9:07pm ET 17 Dec, like StreamYard's recordings): the same mix as Send to YouTube, saved as a video file on this computer.
export async function record({ box, tracks, done, paint: own }) { /* own = another painter (the vertical one) to record instead of the wide stream */
  const paint = own || painter(box), cv = paint(), vs = cv.captureStream(FPS);
  const ac = new AudioContext({ sampleRate: 48000 }), dest = ac.createMediaStreamDestination(), srcs = new Map();
  const sync = () => { const want = new Map((tracks() || []).filter(t => t && t.readyState === 'live').map(t => [t.id, t]));
    srcs.forEach((n, k) => { if (!want.has(k)) { n.disconnect(); srcs.delete(k); } });
    want.forEach((t, k) => { if (!srcs.has(k)) { const n = ac.createMediaStreamSource(new MediaStream([t])); n.connect(dest); srcs.set(k, n); } }); };
  sync(); const syncT = setInterval(sync, 1000);
  const types = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
  const mime = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!mime) throw new Error('this browser can\'t record video');
  const mr = new MediaRecorder(new MediaStream([...vs.getVideoTracks(), ...dest.stream.getAudioTracks()]), { mimeType: mime, videoBitsPerSecond: 8000000, audioBitsPerSecond: 160000 });
  const parts = []; mr.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const wk = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${Math.round(1000 / FPS)})`], { type: 'text/javascript' })));
  wk.onmessage = () => paint();
  mr.onstop = () => { wk.terminate(); clearInterval(syncT); ac.close().catch(() => {}); vs.getTracks().forEach(t => t.stop()); done(new Blob(parts, { type: mime.split(';')[0] }), mime.includes('mp4') ? 'mp4' : 'webm'); };
  mr.start(1000);
  return { stop: () => { if (mr.state !== 'inactive') mr.stop(); } };
}
