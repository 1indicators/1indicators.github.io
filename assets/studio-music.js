export function music(root,studio){
 const host=document.createElement('div');host.style.minWidth='0';root.append(host);const ui=host.attachShadow({mode:'open'});
 ui.innerHTML=`<style>.mx{color:#f4f7f6;font:14px/1.5 system-ui;display:grid;gap:15px;min-width:0;--line:#263530;--lime:#95fa59}.mx *{box-sizing:border-box}.mx :is(input,button,select,a){font:inherit;color:inherit;border:1px solid var(--line);background:#121b19;border-radius:10px;min-width:0;padding:10px 13px;text-decoration:none}.mx button,.mx a{cursor:pointer;font-weight:650}.mx :is(button,a):hover{border-color:#66d768}.mx button:disabled{opacity:.45;cursor:default}.mx .accent{background:linear-gradient(115deg,#a2ff53,#24e6af);color:#08130d;border:0}.mx small,.mx p{margin:0;color:#a0afa9;font-size:13px}.mx .row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mx .grow{flex:1}.mx .card{background:linear-gradient(130deg,#15201d,#0b1011 75%);border:1px solid var(--line);border-radius:17px;padding:20px;display:grid;gap:14px;min-width:0}.mx .tag{font:bold 11px/1.5 monospace;color:var(--lime);letter-spacing:1.6px;text-transform:uppercase}.mx input[type=range]{accent-color:var(--lime);padding:0;flex:1}.mx strong{overflow-wrap:anywhere;font-size:18px}.mx output{font-variant-numeric:tabular-nums;min-width:41px}.mx [hidden]{display:none!important}.mx :focus-visible{outline:2px solid var(--lime)}.mx select{width:100%} .mx iframe{width:100%;border:0;border-radius:14px;background:#141b19}.mx label{display:grid;gap:6px;font-weight:600}.mx .warn{color:#ffc482}.mx button{font-size:13px}.mx .transport button{flex:1;padding:11px 6px}.mx .transport{flex-wrap:nowrap}.mx .transport .accent{flex:1.6}.mx [data-track]{max-height:150px;overflow:auto;display:grid;gap:5px}.mx [data-track] button{text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mx [aria-pressed=true]{color:#a4ff70;border-color:#67b65c}.mx input[type=file]{width:100%}</style>
 <div class="mx"><section class="card"><div class="row"><span class="tag grow">♫ Music player</span><small id="mode">Studio demo</small></div>
 <select aria-label="Playlist" id="lists"></select>
 <div id="local" class="mx"><strong id="song">Choose audio files</strong><div class="row"><small id="now">0:00</small><input type="range" aria-label="Position" id="seek" value="0" max="1000"><small id="end">0:00</small></div>
 <div class="row transport"><button id="prev" aria-label="Previous track">❙◀</button><button class="accent" id="play">Play</button><button id="next" aria-label="Next track">▶❙</button><button id="shuffle" aria-pressed="true">Shuffle</button></div>
 <div class="row"><button id="mute">Mute</button><input aria-label="Music volume" id="vol" type="range" value="20" max="100"><output id="pct">20%</output></div>
 <div data-track id="queue"></div><label>Choose tracks from this device<input type="file" accept="audio/*" multiple id="files"></label>
 <p id="info"></p><p class="warn" id="err" role="alert"></p></div>
</section></div>`;
 const $=id=>ui.getElementById(id),lists=$('lists'),a=new Audio();let tracks=[],i=0,url='',attached=false,files=[];
 const sets=[['Morning tape',['Early light','Slow drift','First bell']],['After hours',['Blue hour','City rain','Midnight close']],['Lo-Fi Beats',['Window seat','Amber tape','Quiet market','Last train','Soft focus','Rain on glass']]];
 const library=sets.flatMap(([name,titles],group)=>titles.map((name,n)=>({name,beat:group*3+n,group})));
 [2,0,1].forEach(i=>lists.add(new Option(sets[i][0],i)));lists.add(new Option('All beats · 12 tracks','all'));lists.add(new Option('My audio files','local'));
 let random=true,bag=[],history=[],future=[];
 function resetOrder(){bag=tracks.map((_,n)=>n).filter(n=>n!==i);history=[];future=[]}
 function change(){a.pause();$('err').textContent='';const local=lists.value==='local';tracks=local?files:library.filter(t=>lists.value==='all'||t.group===+lists.value);if(tracks.length){load(0,false);resetOrder()}else{a.removeAttribute('src');a.load();$('song').textContent='Choose audio files';$('queue').replaceChildren();paint()}}
 lists.onchange=change;
 $('info').textContent=studio?'Music goes to members, YouTube when connected, and recordings. Use only audio cleared for streaming.':'Try the controls here. This demo is disconnected from your stream.';
 function paint(){const on=!a.paused;$('play').textContent=on?'Pause':'Play';$('mode').textContent=studio?(on?'Program mix':'Stopped'):'Studio demo';studio?.status(on);for(const k of ['play','prev','next','seek','shuffle'])$(k).disabled=!tracks.length}
 function volume(){const n=+$('vol').value;$('pct').textContent=n+'%';$('mute').textContent=a.muted?'Unmute':'Mute';if(studio&&attached)studio.volume(a.muted?0:n/100);else a.volume=n/100}
 $('vol').oninput=()=>{a.muted=false;volume()};$('mute').onclick=()=>{a.muted=!a.muted;volume()};volume();
 async function play(){try{$('err').textContent='';if(studio){a.volume=1;await studio.attach(a,a.muted?0:+$('vol').value/100);attached=true;volume()}await a.play()}catch(e){if(e.name!=='AbortError')$('err').textContent='Playback failed. '+e.message}paint()}
 function load(n,go){a.pause();if(url)URL.revokeObjectURL(url);i=(n+tracks.length)%tracks.length;a.src=url=URL.createObjectURL(tracks[i].beat==null?tracks[i]:beatFile(tracks[i].beat));$('song').textContent=tracks[i].name.replace(/\.[^.]+$/,'');$('queue').replaceChildren();tracks.forEach((t,j)=>{const b=document.createElement('button');b.textContent=(j+1)+'   '+t.name;b.setAttribute('aria-pressed',String(i===j));b.onclick=()=>{load(j,true);resetOrder()};$('queue').append(b)});paint();if(go)play()}
 $('files').onchange=e=>{if(e.target.files.length){files=Array.from(e.target.files);lists.value='local';change();e.target.value=''}};
 $('play').onclick=()=>a.paused?play():a.pause();$('prev').onclick=()=>{if(!random)return load(i-1,!a.paused);if(!history.length){a.currentTime=0;return}future.push(i);load(history.pop(),!a.paused)};
 $('shuffle').onclick=()=>{random=!random;$('shuffle').setAttribute('aria-pressed',String(random));resetOrder()};
 function next(go){
  if(!random||tracks.length<2)return load(i+1,go);
  history.push(i);if(history.length>100)history.shift();
  if(future.length)return load(future.pop(),go);
  if(!bag.length){bag=tracks.map((_,n)=>n).filter(n=>n!==i);const first=bag.splice(Math.floor(Math.random()*bag.length),1)[0];bag.push(i);return load(first,go)}
  load(bag.splice(Math.floor(Math.random()*bag.length),1)[0],go)
 }
 $('next').onclick=()=>next(!a.paused);a.onended=()=>next(true);a.onpause=a.onplay=paint;a.onerror=()=>{if(!a.hasAttribute('src'))return;$('err').textContent='Unable to play this file. Try an MP3 or WAV.'};
 const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');a.ontimeupdate=a.onloadedmetadata=()=>{$('now').textContent=time(a.currentTime);$('end').textContent=time(a.duration||0);$('seek').value=a.duration?1000*a.currentTime/a.duration:0};$('seek').oninput=()=>{if(a.duration)a.currentTime=a.duration*$('seek').value/1000};
 change();return {stop:()=>{a.pause();if(a.src)a.currentTime=0}};
}
// Render the instrumental sets as PCM loops with keys, bass, drums and a soft lead.
function beatFile(k){
 const rate=24000,beat=60/[80,75,86,72,77,68,76,82,71,85,74,69][k],bars=k>=6?16:8,size=Math.round(bars*4*beat*rate),pcm=new Float32Array(size),tau=2*Math.PI;
 let seed=378+k;function noise(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1}
 function note(b,m,len,amp,kind){const hz=440*2**((m-69)/12),at=Math.round(b*beat*rate),d=len*beat;
  for(let j=0;j<d*rate;j++){const t=j/rate,x=t*tau*hz,u=t/d;
   let y=kind===0?Math.sin(x+.32*Math.sin(2*x)*Math.exp(-7*t))+.14*Math.sin(3*x):kind===1?Math.sin(x)+.19*Math.sin(2*x):kind===2?Math.sin(tau*(48*t+2.3*(1-Math.exp(-34*t)))):kind===3?noise():Math.sin(x+.035*Math.sin(tau*5*t));
   pcm[(at+j)%size]+=amp*y*Math.min(1,t/(kind===0?.026:.004))*Math.exp(-(kind>=2&&kind<=3?5:2.5)*u)*Math.min(1,(1-u)*12)
  }
 }
 const chords=[[53,57,60,64,67],[52,55,59,62,67],[50,53,57,60,64],[48,52,55,59,62]],shift=[0,2,-3,-5,4,-2,-2,3,-4,0,2,-1][k];
 if(k>=6){
  const patterns=[[0,1,2,3],[2,1,0,1],[3,0,2,1],[0,2,3,1],[1,2,0,3],[2,3,0,3]],swing=[.056,.04,.074,.052,.068,.044][k-6];
  for(let bar=0;bar<bars;bar++){
   const b=4*bar,c=chords[patterns[k-6][bar%4]].map(n=>n+shift),breakdown=bar===7||bar===15;
   c.forEach((n,j)=>{note(b+.018*j,n,3.8,.105,0);if(bar%2===0)note(b+2.5+swing+.01*j,n,1.4,.047,0)});
   note(b,c[0]-12,1.95,.24,1);note(b+2+swing,c[0]-12,1.54,.19,1);if(bar%2)note(b+3.5+swing,c[0]-5,.45,.11,1);
   if(!breakdown){for(const pos of [0,2+(k%2?.5+swing:0),...(bar%2?[3.5+swing]:[])])note(b+pos,0,.47,.42,2);
    for(const pos of [1.03,3.03]){note(b+pos,0,.23,.13,3);note(b+pos,50,.15,.08,1)}
    for(let j=0;j<8;j++)note(b+j*.5+(j%2?swing:0),0,j===7?.17:.065,.023+noise()*.01,3);
   }
   for(let j=0;j<4;j++){const p=[.5+swing,1.5+swing,2.25,3+swing][j],m=c[(j+k+bar%4)%5]+12;if(noise()>.02){note(b+p,m,1.2,.062,4);note(b+p+.75,m,.8,.017,4)}}
  }
  let dust=0;for(let j=0;j<size;j++){dust=.86*dust+.14*noise();pcm[j]+=dust*.009}
 }else for(let bar=0;bar<8;bar++){const b=bar*4,c=chords[([0,1,2,3,2,1,0,3][bar]+k)%4].map(n=>n+shift);
  c.forEach((n,j)=>note(b+j*.025,n,4.3,.105,0));note(b,c[0]-12,2.4,.23,1);note(b+2.6,c[0]-12,1.35,.14,1);
  for(const pos of [0,2.55,...(bar%2?[3.56]:[])])note(b+pos,0,.42,.36,2);
  for(const pos of [1.02,3.02])note(b+pos,0,.21,.105,3);
  for(let j=0;j<8;j++)note(b+j*.5+(j%2?.055:0),0,.072,.027+noise()*.01,3);
  for(let j=0;j<3;j++)if(noise()>-.42)note(b+[.55,1.55,3][j],c[(j+bar+k)%4]+12,1.7,.057,4);
 }
 const buf=new ArrayBuffer(44+size*2),v=new DataView(buf),s=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0))),w=(o,n)=>v.setUint32(o,n,true);
 s(0,'RIFF');w(4,36+size*2);s(8,'WAVEfmt ');w(16,16);w(20,65537);w(24,rate);w(28,rate*2);w(32,1048578);s(36,'data');w(40,size*2);
 for(let j=0;j<size;j++)v.setInt16(44+j*2,Math.tanh(pcm[j]*1.25)*30000,true);
 return new Blob([buf],{type:'audio/wav'})
}
