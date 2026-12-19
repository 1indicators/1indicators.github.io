export function music(root,studio){
 const host=document.createElement('div');host.style.minWidth='0';root.append(host);const ui=host.attachShadow({mode:'open'});
 ui.innerHTML=`<style>.mx{color:#f4f7f6;font:14px/1.5 system-ui;display:grid;gap:15px;min-width:0;--line:#263530;--lime:#95fa59}.mx *{box-sizing:border-box}.mx :is(input,button,select,a){font:inherit;color:inherit;border:1px solid var(--line);background:#121b19;border-radius:10px;min-width:0;padding:10px 13px;text-decoration:none}.mx button,.mx a{cursor:pointer;font-weight:650}.mx :is(button,a):hover{border-color:#66d768}.mx button:disabled{opacity:.45;cursor:default}.mx .accent{background:linear-gradient(115deg,#a2ff53,#24e6af);color:#08130d;border:0}.mx small,.mx p{margin:0;color:#a0afa9;font-size:13px}.mx .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mx .grow{flex:1}.mx .card{background:linear-gradient(130deg,#15201d,#0b1011 75%);border:1px solid var(--line);border-radius:17px;padding:20px;display:grid;gap:14px;min-width:0}.mx .tag{font:bold 11px/1.5 monospace;color:var(--lime);letter-spacing:1.6px;text-transform:uppercase}.mx input[type=range]{accent-color:var(--lime);padding:0;flex:1}.mx strong{overflow-wrap:anywhere;font-size:18px}.mx output{font-variant-numeric:tabular-nums;min-width:41px}.mx [hidden]{display:none!important}.mx :focus-visible{outline:2px solid var(--lime)}.mx select{width:100%} .mx iframe{width:100%;border:0;border-radius:14px;background:#141b19}.mx label{display:grid;gap:6px;font-weight:600}.mx .warn{color:#ffc482}.mx button{font-size:13px}.mx .transport button{flex:1;padding:11px 6px}.mx .transport{flex-wrap:nowrap}.mx .transport .accent{flex:1.6}.mx [data-track]{max-height:150px;overflow:auto;display:grid;gap:5px}.mx [data-track] button{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mx [aria-pressed=true]{color:#a4ff70;border-color:#67b65c}.mx input[type=file]{width:100%}</style>
 <div class="mx"><section class="card"><div class="row"><span class="tag grow">♫ Music player</span><small id="mode">Studio demo</small></div>
 <select aria-label="Playlist" id="lists"></select>
 <div id="local" class="mx"><strong id="song">Choose audio files</strong><small id="artist">HoliznaCC0 · Public Domain Lofi</small><div class="row"><small id="now">0:00</small><input type="range" aria-label="Position" id="seek" value="0" max="1000"><small id="end">0:00</small></div>
 <div class="row transport"><button id="prev" aria-label="Previous track">❙◀</button><button class="accent" id="play">Play</button><button id="next" aria-label="Next track">▶❙</button><button id="shuffle" aria-pressed="true">Shuffle</button></div>
 <div class="row"><button id="mute">Mute</button><input aria-label="Music volume" id="vol" type="range" value="20" max="100"><output id="pct">20%</output></div>
 <div data-track id="queue"></div><label>Choose tracks from this device<input type="file" accept="audio/*" multiple id="files"></label>
 <p id="info"></p><p class="warn" id="err" role="alert"></p></div>
</section></div>`;
 const $=id=>ui.getElementById(id),lists=$('lists'),a=new Audio();let tracks=[],i=0,url='',attached=false,files=[];
 // HoliznaCC0 — Public Domain Lofi (CC0 1.0)
 // https://freemusicarchive.org/music/holiznacc0/public-domain-lofi
 // Ogg source: https://github.com/euuuuuuan/todak-public/tree/main/assets/music/lofi
 const sets=[['Morning tape'],['After hours'],['Lo-Fi Beats']];
 const library=[
  {
    "name": "Bubbles",
    "file": "Bubbles_Lofi_Bright_Relaxed.ogg",
    "group": 0
  },
  {
    "name": "Shimmer",
    "file": "Shimmer_LoFi_Chill.ogg",
    "group": 0
  },
  {
    "name": "Reminders",
    "file": "Reminders_Lofi_Calm_Nostalgic.ogg",
    "group": 0
  },
  {
    "name": "Moon Unit",
    "file": "Moon_Unit_Lofi_Reflection_Dreamy.ogg",
    "group": 1
  },
  {
    "name": "One Night In France",
    "file": "One_Night_In_France_Lofi_Nostalgic_Chill.ogg",
    "group": 1
  },
  {
    "name": "Tokyo Sunset",
    "file": "Tokyo_Sunset_Lofi_Peaceful_Soft.ogg",
    "group": 1
  },
  {
    "name": "Calm Currents",
    "file": "Calm_Currents_Lofi_Relax_Calm.ogg",
    "group": 2
  },
  {
    "name": "Lucid",
    "file": "Lucid_Lofi_Dreamy_Chill.ogg",
    "group": 2
  },
  {
    "name": "Ode To Forgetting",
    "file": "Ode_To_Forgetting_Lofi_Chill_Relax.ogg",
    "group": 2
  },
  {
    "name": "Peaceful Drift",
    "file": "Peaceful_Drift_Lofi_Nostalgic_Calm.ogg",
    "group": 2
  },
  {
    "name": "Saturation",
    "file": "Saturation_Lofi_Calm_Relaxed.ogg",
    "group": 2
  },
  {
    "name": "Still Life",
    "file": "Still_Life_Lofi_Chill_Nostalgic.ogg",
    "group": 2
  }
];
 [2,0,1].forEach(i=>lists.add(new Option(sets[i][0],i)));lists.add(new Option('All beats · 12 tracks','all'));lists.add(new Option('My audio files','local'));
 let random=true,bag=[],history=[],future=[];
 function resetOrder(){bag=tracks.map((_,n)=>n).filter(n=>n!==i);history=[];future=[]}
 function change(){a.pause();$('err').textContent='';const local=lists.value==='local';tracks=local?files:library.filter(t=>lists.value==='all'||t.group===+lists.value);if(tracks.length){load(0,false);resetOrder()}else{a.removeAttribute('src');a.load();$('artist').hidden=true;$('song').textContent='Choose audio files';$('queue').replaceChildren();paint()}}
 lists.onchange=change;
 $('info').textContent=studio?'Music goes to members, YouTube when connected, and recordings. Use only audio cleared for streaming.':'Try the controls here. This demo is disconnected from your stream.';
 let syncMini=()=>{};
 if(studio?.mini){
  const wrap=document.createElement('div');studio.mini.append(wrap);const panel=wrap.attachShadow({mode:'open'});
  panel.innerHTML=`<style>
    :host{display:grid;gap:6px;color:#f4f7f6;font:12px system-ui}
    div{display:flex;align-items:center;gap:5px;min-width:0}
    button{color:inherit;font:600 12px system-ui;cursor:pointer;background:#181f23;border:1px solid #2b3438;border-radius:8px;min-width:0;height:29px;padding:0 7px}
    button:hover,button[aria-pressed=true]{color:#9bff74;border-color:#55934b}button:disabled{opacity:.4;cursor:default}
    .open{display:flex;align-items:center;gap:7px;width:100%;background:none;border:none;height:24px;padding:0;text-align:left}
    b{color:#92f869;font:700 10px monospace;letter-spacing:1px}span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;color:#d6dfe4}
    #play{background:#96f96a;color:#0c1d12;border:0;flex:1}#mute{font-size:11px;padding:0 3px;background:none;border:none;height:22px;color:#becbd2}
    input{width:0;flex:1;min-width:0;accent-color:#90ef62;margin:0;cursor:pointer}output{font:11px monospace;color:#c8d7da;min-width:30px;text-align:right}
    #shuffle{font-size:16px}button:focus-visible,input:focus-visible{outline:2px solid #94fa69}
   </style><button id="open" class="open" aria-label="Open music player"><b>♫ MUSIC</b><span id="track"></span>↗</button>
   <div><button id="prev" aria-label="Previous track">❙◀</button><button id="play">Play</button><button id="next" aria-label="Next track">▶❙</button><button id="shuffle" aria-label="Shuffle" title="Shuffle">⤨</button></div>
   <div><button id="mute">Mute</button><input type="range" min="0" max="100" id="vol" aria-label="Music volume"><output id="pct"></output></div>`;
  const small=id=>panel.getElementById(id);
  small('open').onclick=studio.expand;
  for(const k of ['prev','play','next','shuffle','mute'])small(k).onclick=()=>{$(k).click();syncMini()};
  small('vol').oninput=()=>{$('vol').value=small('vol').value;$('vol').oninput()};
  syncMini=()=>{
   const label=$('err').textContent||$('song').textContent;small('track').textContent=label;small('open').title=label+' · Open playlists';
   for(const k of ['prev','play','next','shuffle'])small(k).disabled=!tracks.length;
   small('play').textContent=a.paused?'Play':'Pause';small('mute').textContent=a.muted?'Unmute':'Mute';small('shuffle').setAttribute('aria-pressed',String(random));
   small('vol').value=$('vol').value;small('pct').textContent=$('pct').textContent;
  };
  new MutationObserver(syncMini).observe($('err'),{childList:true});
 }
 function paint(){const on=!a.paused;$('play').textContent=on?'Pause':'Play';$('mode').textContent=studio?(on?'Program mix':'Stopped'):'Studio demo';studio?.status(on);syncMini();for(const k of ['play','prev','next','seek','shuffle'])$(k).disabled=!tracks.length}
 function volume(){const n=+$('vol').value;$('pct').textContent=n+'%';$('mute').textContent=a.muted?'Unmute':'Mute';if(studio&&attached)studio.volume(a.muted?0:n/100);else a.volume=n/100;syncMini()}
 $('vol').oninput=()=>{a.muted=false;volume()};$('mute').onclick=()=>{a.muted=!a.muted;volume()};volume();
 async function play(){try{$('err').textContent='';if(studio){a.volume=1;await studio.attach(a,a.muted?0:+$('vol').value/100);attached=true;volume()}await a.play()}catch(e){if(e.name!=='AbortError')$('err').textContent='Playback failed. '+e.message}paint()}
 function load(n,go){a.pause();if(url)URL.revokeObjectURL(url);i=(n+tracks.length)%tracks.length;url=tracks[i].file?'':URL.createObjectURL(tracks[i]);a.src=url||'/studio/music/'+tracks[i].file;$('artist').hidden=!!url;$('end').textContent='–:––';$('now').textContent='0:00';$('seek').value=0;$('err').textContent='';$('song').textContent=tracks[i].name.replace(/\.[^.]+$/,'');$('queue').replaceChildren();tracks.forEach((t,j)=>{const b=document.createElement('button');b.textContent=(j+1)+'   '+t.name;b.setAttribute('aria-pressed',String(i===j));b.onclick=()=>{load(j,true);resetOrder()};$('queue').append(b)});paint();if(go)play()}
 $('files').onchange=e=>{if(e.target.files.length){files=Array.from(e.target.files);lists.value='local';change();e.target.value=''}};
 $('play').onclick=()=>a.paused?play():a.pause();$('prev').onclick=()=>{if(!random)return load(i-1,!a.paused);if(!history.length){a.currentTime=0;return}future.push(i);load(history.pop(),!a.paused)};
 $('shuffle').onclick=()=>{random=!random;$('shuffle').setAttribute('aria-pressed',String(random));resetOrder();syncMini()};
 function next(go){
  if(!random||tracks.length<2)return load(i+1,go);
  history.push(i);if(history.length>100)history.shift();
  if(future.length)return load(future.pop(),go);
  if(!bag.length){bag=tracks.map((_,n)=>n).filter(n=>n!==i);const first=bag.splice(Math.floor(Math.random()*bag.length),1)[0];bag.push(i);return load(first,go)}
  load(bag.splice(Math.floor(Math.random()*bag.length),1)[0],go)
 }
 $('next').onclick=()=>next(!a.paused);a.onended=()=>next(true);a.onpause=a.onplay=paint;a.onerror=()=>{if(!a.hasAttribute('src'))return;$('err').textContent='Track unavailable. Try Next or choose another audio file.'};
 const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');a.ontimeupdate=a.onloadedmetadata=()=>{$('now').textContent=time(a.currentTime);$('end').textContent=time(a.duration||0);$('seek').value=a.duration?1000*a.currentTime/a.duration:0};$('seek').oninput=()=>{if(a.duration)a.currentTime=a.duration*$('seek').value/1000};
 change();return {stop:()=>{a.pause();if(a.src)a.currentTime=0}};
}
