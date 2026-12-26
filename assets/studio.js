// STUDIO (J 7:29pm ET 17 Dec): go live straight from the browser. Camera + mic + screen share, scenes, voice room moderation.
// Head admin and employees only. Members watch on the Livestream page (assets/liveroom.js).
// MULTISTREAM (J 7:59pm ET 17 Dec): whoever presses Go live is the lead. Other employees who open the Studio while the stream is on
// get "Join the stream": their camera shows in a corner the lead picks, and when they share their screen it becomes the big picture.
// SOUND (J 8:01-8:19pm): sound modes (rtc.js SOUND_MODES), default = natural voice + noise gate; sent at high quality.
import { SCR_KEYS, scrKey, api, state, esc, uid8, Peer, meter, stage, Program, cleanMic, micOpts, SOUND_MODES, SCENE_NAMES, CORNER_NAMES } from './rtc.js?v=32';
import { join as vJoin, leave as vLeave, inVoice as vIn, toggleMute as vMute, mountLink, mountVoice } from './voice.js?v=19';
import { mount as mountChat } from './livechat.js?v=10';
import { start as ytStart, support as ytSupport, record as recStart } from './ytsend.js?v=18';
import { start as socStart, support as socSupport, verticalPainter, loadOpts, saveOpts, cropFrac, DEF as VDEF } from './ttsend.js?v=22';
// LAYOUT (J 8:22pm ET 17 Dec "have the sources and stuff on the left and a live chat on the right"): sources | stream | live chat.
// VOICE (J 8:24pm "when you are in the voice room and live you can choose if youre in both or not"): Go live and Talk in the voice room are separate switches.

const $ = s => document.querySelector(s);
const box = $('#studio');
const S = { cam: null, mic: null, screen: null, sys: null, screen2: null, screen3: null, screen4: null }; // local MediaStreamTracks
const names = {}, mids = {};
let studioAdmin=false;
let isStaff = true, peer = null, role = null /* null | 'lead' | 'guest' */, scene = 'soon', started = 0, beatT = 0, muted = false, autoMute = true, snd = 'discord', gateDb = 10, micSens = null, phones = false, hearA = null, me = null, lastLive = null, isHead = false;
const voice = new Map(); // uid -> { mid, audio, row }
const live = () => !!role;
// ONE SHARED STUDIO (J 4:02pm ET 20 Dec): every host in the Studio works on the same desk. watching() = a stream is on and I am not on it yet: I see the real stream.
let wpeer = null, wBack = false, roomNow = [], bSig = '', bNames = {}, bBeat = 0, bBusy = false, deskV = 0, studioNow = []; const CID = uid8(), vertSeen = {};
const watching = () => !role && isStaff && !!lastLive; const onAir = () => live() || watching();
const dropWatch = () => { if (wpeer) { try { prog.stop(); wpeer.end(); } catch { /* */ } wpeer = null; } wBack = false; bSig = ''; };
// BACKSTAGE: nobody is live, so every host's camera + screens go to the other hosts in the Studio (no mic). roomL() = that room shaped like a stream.
const roomOthers = () => roomNow.some(p => p.uid !== me);
const roomL = () => { const mineT = Object.fromEntries([...SCR_KEYS, 'cam'].map(k => [k, S[k] ? 'local' : null])), has = Object.values(mineT).some(Boolean);
  let ppl = roomNow.map(p => (p.uid === me ? { ...p, tracks: mineT } : p)); if (has && !ppl.some(p => p.uid === me)) ppl = ppl.concat({ uid: me, name: 'You', tracks: mineT }); if (!has) ppl = ppl.filter(p => p.uid !== me);
  const CN = ['br', 'bl', 'tr', 'tl'], used = new Set([camPref.corner]);
  const cams = ppl.filter(p => p.tracks && p.tracks.cam).map(p => { if (p.uid === me) return { uid: me, corner: camPref.corner, shape: camPref.shape, size: camPref.size, mirror: camPref.mirror, show: camPref.show, free: camPref.free || null }; const dc = deskCams[p.uid] || {}; let c = dc.corner; if (!c) { c = CN.find(x => !used.has(x)) || 'bl'; } used.add(c); return { uid: p.uid, corner: c, show: dc.show !== false, shape: dc.shape || 'round', size: dc.size || 'm', mirror: !!dc.mirror, free: dc.free || null }; });
  return { room: true, people: ppl, cams, lay: layPref, layout: { lay: layPref, spos: spPref, ord: ordPref, frac: fracPref, crop: cropPref }, pin: pinPref, main: null, hostUid: null, mutes: [] }; };
async function backSync(r) {
  const rs = JSON.stringify(roomNow), nx = r.room || []; roomNow = nx;
  if (lastLive || role) return; if (bBusy) return;
  const ks = [...SCR_KEYS, 'cam', 'sys', 'music'].filter(k => S[k] && S[k].readyState !== 'ended'), sig = ks.map(k => k + ':' + S[k].id).join('|'), others = roomOthers();
  if (sig !== bSig || (!wpeer && (sig || others))) { bBusy = true; const had = !!bSig;
    try { dropWatch(); bNames = {};
      if (sig || others) { wpeer = new Peer(); wBack = true; wpeer.onstate = st => { if (st === 'failed') dropWatch(); };
        if (sig) { const list = ks.map(k => ({ k, track: S[k], name: k + '-' + uid8() })); for (let i = 0; i < list.length; i += 4) await wpeer.push(list.slice(i, i + 4).map(x => ({ track: x.track, name: x.name }))); list.forEach(x => { bNames[x.k] = x.name; });
          await api('room', { session: wpeer.session, tracks: bNames }); bBeat = Date.now(); if (S.cam && !deskCams[me]) deskCam(me, myCam()); } }
      if (!sig && had) await api('room_leave').catch(() => {});
      bSig = sig;
    } catch { dropWatch(); } finally { bBusy = false; } preview(); }
  else { if (sig && wpeer && Date.now() - bBeat > 9000) { bBeat = Date.now(); api('room', { session: wpeer.session, tracks: bNames }).catch(() => {}); } if (rs !== JSON.stringify(nx)) preview(); }
}
addEventListener('pagehide', () => { if (bSig && !role) try { navigator.sendBeacon('/api/rtc', new Blob([JSON.stringify({ a: 'room_leave' })], { type: 'application/json' })); } catch { /* */ } });
const deskPost = body => isStaff ? api('desk', { ...body, cid: CID }).then(r => { if (r.desk) deskV = Math.max(deskV, r.desk.v || 0); if (r.live && lastLive) { lastLive = r.live; } return r; }).catch(() => null) : Promise.resolve(null);

// STUDIO v3 (J 8:53pm ET 17 Dec "put all the important source stuff on the left. now make it modern and advanced"):
// sources dock on the left (live thumbnails, mic meter, 2 screens, scenes, layout), the stream big in the middle, chat on the right,
// the rest (who's on stream, sound, voice room, YouTube) in cards under the stream.
const ui = () => {
  box.innerHTML = `<div class="st-top"><span class="st-dot off" id="stDot"><i></i><b id="stState">OFFLINE</b></span><input id="stTitle" maxlength="80" value="The Morning Breakdown" aria-label="Stream title">
      <div class="st-topsc"><div class="st-scenes st-strip" role="group" aria-label="Scenes">${Object.entries(SCENE_NAMES).filter(([k]) => !['screen', 'cam'].includes(k)).map(([k, n], i) => `<button type="button" data-sc="${k}" title="${n} (key ${i + 1})"><i>${{ live: '◉', screen: '🖥️', cam: '📷', brb: '☕', soon: '⏳' }[k] || '•'}</i><span>${{ brb: 'Be right back', soon: 'Starting soon' }[k] || n}</span></button>`).join('')}</div></div>
      <span class="st-kpiw"><button type="button" class="st-kpi" id="stKpi" hidden title="See who is watching"></button><div class="st-vwp" id="stVwP" hidden></div></span><button type="button" class="st-fsb" id="stFs" title="Full screen Studio (F). Esc to leave"><i>⛶</i><b>Full screen</b></button><button type="button" class="st-rec" id="stRec" title="Record what members see to a video file on this computer"><i></i><b>Record</b></button>
      <button class="btn ghost" id="stJoin" type="button" hidden>Join the stream</button><span class="st-pushw"><button type="button" class="st-pushb" id="stPushB" aria-haspopup="true" aria-expanded="false" title="Where the stream goes out when you go live"></button><div class="st-pushpop" id="stPushPop" hidden></div></span><button class="btn" id="stGo" type="button">Go live</button><div class="st-tgls st-toplive"><label class="st-tg st-tg-live"><span><i class="st-tgd"></i>Livestream</span><span class="st-sw"><input type="checkbox" id="stLiveSw"><i></i></span></label></div></div>
    <p class="st-banner" id="stBan" hidden></p>
    <p class="lvmsg" id="stMsg" hidden></p>
    <div class="st-grid st-v3 st-v4" id="stGrid">
      <aside class="st-dock st-dock5">
        <section class="st-grp"><div class="st-gh"><b>Camera &amp; mic</b><label class="st-chk st-autom" title="Mute my mic on Be right back and Starting soon"><input type="checkbox" id="stAuto" checked> auto-mute on breaks</label></div>
          <div class="st-sc st-r" id="stScCam"><div class="st-th"><video id="stThCam" muted playsinline autoplay></video><span class="st-thx">📷</span></div>
            <div class="st-rb"><small>Camera</small><select id="stCamSel" aria-label="Camera"><option value="">Off</option></select></div>
            <label class="st-sw" title="Camera on or off"><input type="checkbox" id="stCamOn"><i></i></label></div>
          <div class="st-sc st-r" id="stScMic"><div class="st-th st-thm"><div class="st-meter"><i id="stLvl"></i></div><span class="st-thx">🎙️</span></div>
            <div class="st-rb"><small>Microphone <span id="stMicInfo"></span></small><select id="stMicSel" aria-label="Microphone"><option value="">Off</option></select></div>
            <div class="st-rbtn"><button type="button" class="st-ic" id="stMute" title="Mute (M)">Mute</button><button type="button" class="st-ic" id="stHear" title="Hear yourself as members do">🎧</button></div></div>
          <div id="stCamsC" class="st-camsw" hidden><details class="st-camd" id="stCamD"><summary>📷 Camera size &amp; spot</summary><div id="stCams"></div></details></div></section>
        <section class="st-grp"><div class="st-gh"><b>Screens</b><button type="button" class="st-add" id="stAddScr" title="Share up to 4 screens">+ Add screen</button></div>
          <div class="st-sc st-r" id="stScS1"><div class="st-th"><video id="stThScr" muted playsinline autoplay></video><span class="st-thx">🖥️</span></div>
            <div class="st-rb"><small>Screen 1</small><button type="button" class="st-ib" id="stScr">Share screen</button></div><button type="button" class="st-snd" data-snd="screen" title="Sound from this screen on or off">🔊</button></div>
          ${[2, 3, 4].map(n => `<div class="st-sc st-r" id="stScS${n}" ${n > 2 ? 'hidden' : ''}><div class="st-th"><video id="stThScr${n}" muted playsinline autoplay></video><span class="st-thx">🖥️</span></div>
            <div class="st-rb"><small>Screen ${n}</small><button type="button" class="st-ib" data-scr="screen${n}">Share screen ${n}</button></div><button type="button" class="st-snd" data-snd="screen${n}" title="Sound from this screen on or off">🔊</button></div>`).join('')}
          <div id="stLayW" hidden><div class="st-sub">Layout</div><div id="stLay"></div></div></section>
        <section class="st-grp st-anc"><div class="st-gh"><b>Animation text &amp; auto-play</b></div><div id="stAn"></div></section>
        <section class="st-grp st-people" id="stPeople" hidden><div class="st-gh"><b>On stream</b></div><div id="stPl"></div></section>
      </aside>
      <div class="st-main"><div id="stStage"></div>
        <p class="note" id="stScNote">Members see the scene you pick right away. Be right back and Starting soon cover the screen with a card. Keys 1-3 switch scenes, M mutes.</p>
        <div class="st-tabs4" role="tablist"><button type="button" data-pan="ov">🏷️ Banners &amp; overlays</button><button type="button" data-pan="mic">🎚️ Mic sound</button><button type="button" data-pan="yt" id="stYtTab" hidden>📡 Push out live</button></div>
        <div class="st-below st-below4">
        <section class="st-card st-dsec st-ovc" data-pan="ov"><div class="st-dh">BANNER &amp; OVERLAYS <small>saved between streams</small></div><div id="stOv"></div></section>
        <section class="st-card st-dsec" data-pan="mic"><div class="st-dh">MIC SOUND</div>
          <div class="st-src"><label>Cleanup</label><select id="stSnd">${Object.entries(SOUND_MODES).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></div>
          <div class="st-src" id="stGateW"><label>Sensitivity</label><input type="range" id="stGate" min="4" max="20" step="1" aria-label="How much louder than the room a sound must be to pass"><small class="note" id="stGateV"></small></div>
          <label class="st-chk"><input type="checkbox" id="stPhones"> I'm wearing headphones (clearer voice: turns off echo cancelling)</label>
          <div id="stEq"></div></section>
          <div class="st-card st-push" id="stYtG" data-pan="yt" hidden><h4>Push out live</h4><div class="st-dests"><div class="st-dest" id="stYt"></div><div id="stSoc"></div></div><details class="st-pd" id="stSchD"><summary>⏰ Schedule · start &amp; end times</summary><div id="stSch"></div></details><details class="st-pd"><summary>YouTube title, description &amp; ending</summary><div id="stYtX"></div></details><details class="st-pd" id="stVertD"><summary>Vertical look · TikTok &amp; Instagram</summary><div id="stVert"></div></details></div>
        </div></div>
      <aside class="st-chatw"><div class="st-anbox" id="stAnTop" role="group" aria-label="Animations"></div><button type="button" class="st-chatt" id="stChatT" title="Hide or show the stream chat"><span>💬</span><b>Hide chat</b></button><div class="st-ctabs" role="tablist"><button type="button" data-ct="site" class="on">💬 Stream chat</button><button type="button" data-ct="yt">▶ YouTube chat</button></div><div class="st-chat" id="stChat"></div><div class="st-ytchat" id="stYtChat" hidden></div>
        <div class="st-card st-vcard open st-vcp" data-b="voice"><div class="st-vph"><b>Voice room</b><span class="hmsp"></span><small class="vcp-n"></small></div><div id="stVcp"></div>
          <label class="st-vsall" title="Everyone in the voice room goes into the stream sound (YouTube and the recording). Members on the site always hear the voice room."><span>📡 Everyone in voice on stream</span><span class="st-sw"><input type="checkbox" id="stVsAll"><i></i></span></label>
          <div id="stVoice" class="st-voice"></div>
          <span hidden><button type="button" id="stVFold"></button><b id="stVn">0</b><input type="checkbox" id="stVoiceSw"><button type="button" id="stVHJoin"></button><button type="button" id="stVMic"></button><button type="button" id="stVJoin"></button><button type="button" id="stVMute"></button><p id="stVNote"></p></span></div></aside>
    </div>`;
};
const say = (t, bad) => { const m = $('#stMsg'); m.hidden = !t; m.textContent = t || ''; m.classList.toggle('bad', !!bad); };

async function devices() {
  const ds=await navigator.mediaDevices.enumerateDevices();
  for(const [id,kind,label] of [['#stCamSel','videoinput','Camera'],['#stMicSel','audioinput','Mic']]){
    const sel=$(id),current=sel.value, options=ds.filter(d=>d.kind===kind&&d.deviceId);
    sel.replaceChildren(new Option('Off','')); if(!options.length)sel.add(new Option('Enable '+label,'ask'));
    options.forEach((d,i)=>sel.add(new Option(d.label||label+' '+(i+1),d.deviceId)));
    sel.value=current;if(sel.selectedIndex<0)sel.selectedIndex=0;
  }
}
async function enableDevice(key){
  const cam=key==='cam',sel=$(cam?'#stCamSel':'#stMicSel');if(sel.disabled)return;
  sel.disabled=true;
  try {
    if(sel.options.length<2 || sel.options[1]?.value==='ask'){
      const t=await navigator.mediaDevices.getUserMedia({video:cam,audio:!cam});t.getTracks().forEach(x=>x.stop());await devices();
    }
    if(!sel.options[1]||sel.options[1].value==='ask')throw Error('No device available');
    sel.value=cam&&lastCam&&[...sel.options].some(o=>o.value===lastCam)?lastCam:sel.options[1].value;
    if(cam)await setCam();else await setMic();
  }catch(e){say(devErr(e,cam),true);sel.value='';if(cam)$('#stCamOn').checked=false}finally{sel.disabled=false}
}
// say WHY a camera/mic didn't start (J 1:21pm ET 20 Dec: Mac Edge kept saying "allow access" with no reason)
function devErr(e,cam){const w=cam?'camera':'microphone',n=(e&&e.name)||'',mac=/Mac/.test(navigator.platform||navigator.userAgent),app=/Edg\//.test(navigator.userAgent)?'Edge':/Chrome\//.test(navigator.userAgent)?'Chrome':'your browser';
  if(n==='NotAllowedError'||n==='SecurityError')return mac?`${app} isn't allowed to use the ${w}. Allow it for this site (icon left of the address bar), and in Mac System Settings → Privacy & Security → ${cam?'Camera':'Microphone'} turn on ${app}, then quit ${app} with Cmd+Q and reopen it. (${n})`:`The ${w} is blocked. Allow it for this site (icon left of the address bar), then reload. (${n})`;
  if(n==='NotReadableError'||n==='AbortError')return `The ${w} is busy or failed to start. Close other apps using it (FaceTime, Zoom, Teams, OBS, TikTok LIVE Studio) and try again. (${n})`;
  if(n==='NotFoundError'||n==='OverconstrainedError'||/No device/.test(e&&e.message||''))return `No ${w} was found. Check it's plugged in, or pick another one in the list. (${n||'none found'})`;
  return `The ${w} couldn't start: ${(e&&e.message)||n||'unknown error'}`;
}

let musicPlayer=null, musicGain=null, musicSource=null, musicDest=null, musicSent=false, musicOn=false;
function setupWorkspace(admin) {
  const grid=$('#stGrid'), left=grid.querySelector('.st-dock'), center=grid.querySelector('.st-main'), right=grid.querySelector('.st-chatw'), top=box.querySelector('.st-top');
  document.body.classList.add('workspace');
  grid.className='studio-columns'; left.className='studio-left'; center.className='studio-center'; right.className='studio-right'; top.className='studio-header';
  const make=(tag,cls,text)=>{const x=document.createElement(tag);x.className=cls;if(text)x.textContent=text;return x};
  const button=(label,fn,cls='ws-key')=>{const b=make('button',cls,label);b.type='button';b.onclick=fn;return b};
  const brand=make('a','ws-logo');brand.href='/members/live/';brand.title='Return to Livestream';brand.innerHTML='<img src="/assets/emblem-green.png" width="34" alt=""> Studio';top.prepend(brand);
  const stage=$('#stStage'), frame=make('div','ws-frame'), info=make('div','ws-info'), monitor=make('div','ws-monitor'), tools=make('div','ws-tools'), dock=make('div','ws-dock');
  const scenes=box.querySelector('.st-topsc');left.prepend(scenes);scenes.prepend(make('b','ws-label','Scenes'));
  scenes.hidden=!isStaff;const namesByScene={soon:'Starting soon',live:'Trading desk',brb:'Be right back'};
  ['soon','live','brb'].forEach((key,i)=>{const b=scenes.querySelector('[data-sc='+key+']');if(!b)return;b.title=namesByScene[key]+' ('+(i+1)+')';b.replaceChildren(make('i','',key==='soon'?'SOON':key==='brb'?'BRB':'▂▅▃▆▅▇'),make('span','',namesByScene[key]),make('kbd','',String(i+1)));b.parentElement.append(b)});
  // Hide chat sits in the TOP RIGHT of the chat box (J 2:04pm ET 20 Dec); a small "💬 Chat" in the top bar brings it back when hidden
  {const ct=$('#stChatT'),tabs=box.querySelector('.st-ctabs');ct.querySelector('span').textContent='';if(tabs)tabs.append(ct);
   const sh=make('button','ws-key ws-chatshow','💬 Chat');sh.type='button';sh.id='stChatShow';sh.title='Show the stream chat';sh.hidden=true;sh.onclick=()=>ct.click();top.insertBefore(sh,$('#stFs'))}
  info.append($('#stDot'));const signal=make('span','ws-health');info.append(signal,$('#stFs'));
  const stats=make('div','ws-details');const focus=button('Focus',()=>{grid.classList.toggle('ws-focus');focus.textContent=grid.classList.contains('ws-focus')?'Exit focus':'Focus'});info.append(focus);
  const pop=make('dialog','ws-pop'), heading=make('div','ws-info'), title=make('strong',''), body=make('div','ws-panels');heading.append(title,button('Close ✕',()=>pop.close()));pop.append(heading,body);box.append(pop);
  const panels={};function group(label,...nodes){const pane=make('div','ws-pane');pane.hidden=true;pane.append(...nodes);body.append(pane);panels[label]=pane;return pane}
  function show(label){for(const [k,p] of Object.entries(panels))p.hidden=k!==label;title.textContent=label;if(!pop.open)pop.showModal();body.scrollTop=0;}
  const link=label=>button(label,()=>show(label));
  const caps=$('#stCamsC');group('Layout',caps);/* J 4:55pm ET 20 Dec: the layout picker stays under Screens, this pop-up keeps camera size & spot */const micCard=$('#stEq').closest('section'),ovCard=$('#stOv').closest('section');
  [micCard,ovCard,$('#stYtG')].forEach(p=>p.classList.add('pan-open'));
  group('Audio',micCard);group('Overlays',ovCard);group('Push out live',$('#stYtG'));group('Animations',$('#stAnTop'),$('#stAn').closest('section'));
  const persons=make('p','note','On-stream participants and their controls appear here during a broadcast.');group('People',persons,$('#stPeople'));
  const more=group('More',link('Stream health'),link('Layout'),link('Audio'));if(isStaff)more.append(link('Animations'),link('Overlays'),link('Push out live'));
  const home=make('a','ws-key','Livestream page and settings ↗');home.href='/members/live/';home.target='_blank';home.rel='noopener';more.append(home,make('p','note','1 Starting soon · 2 Trading desk · 3 Be right back · M Mute · F Full screen'));
  group('Stream health',stats);signal.append(link('Stream health'));
  const sceneText=make('strong','');tools.append(sceneText,link('Layout'));if(isStaff)tools.append(link('Overlays'),link('Animations'));
  if(isStaff){
    const musicPane=group('Music'),sources=make('div','ws-sources'),mini=make('div','ws-mini');
    sources.append(...left.children);left.classList.add('with-music');left.append(sources,mini);
    const expand=()=>show('Music');more.append(button('Music',expand));
    async function mountMusic(){
      mini.replaceChildren(make('span','ws-label','Loading music…'));
      try{const {music}=await import('./studio-music.js?v=8');musicPane.replaceChildren();mini.replaceChildren();musicPlayer=music(musicPane,{mini,expand,
        async attach(audio,level){
          if(role==='guest'||(!role&&lastLive))throw Error('Only the lead can send music.');
          if(!musicGain){
            ensureMix();musicGain=mixC.createGain();musicGain.gain.value=level;
            musicSource=mixC.createMediaElementSource(audio);musicDest=mixC.createMediaStreamDestination();musicSource.connect(musicGain);musicGain.connect(musicDest);
            musicGain.connect(mixC.destination);
          }
          await mixC.resume();S.music=musicDest.stream.getAudioTracks()[0];
          if(live()&&(!mids.music||!musicSent)){await send('music',S.music);musicSent=true}
        },
        volume(value){musicGain.gain.setTargetAtTime(value,mixC.currentTime,.015)},
        status(on){musicOn=on}
      })}catch(e){musicPane.textContent='Could not load music. '+e.message;mini.replaceChildren(button('Retry music',mountMusic))}
    }
    mountMusic();
  }
  // STREAM CORNER BUTTONS (J 12:53-12:55pm ET 20 Dec): "📱 Vertical" opens the TikTok/Instagram 9:16 look beside the stream
  // (preview + its settings, so both are seen and tuned at once); "📡 Push out live" opens those settings. Outside #stStage, so never on stream.
  const mview=make('div','ws-mview'),vside=make('aside','ws-vside');vside.hidden=true;mview.append(stage);monitor.classList.add('ws-mon2');monitor.append(mview,vside);
  if(isStaff){
    const mb=make('div','ws-mbtns'),vb=button('📱 Vertical',()=>vertSide(!monitor.classList.contains('vert-on')),'ws-mbtn'),pb=button('📡 Push out live',()=>show('Push out live'),'ws-mbtn');
    vb.title='Show the TikTok / Instagram vertical look beside the stream';pb.style.display='none';/* J 4:04pm ET 20 Dec: no Push out live button on the video screen (still under More) */pb.title='Push out live settings (YouTube, TikTok, Instagram)';
    // ⬚ Box: shows the faint box of what the vertical shows, right on the stream, even with the Vertical panel closed (J 2:08pm ET 20 Dec)
    const bxOn=()=>{try{return localStorage.getItem('oneind_studio_vbox')!=='0'}catch{return true}},bx=button('⬚ Box',()=>{const on=!bxOn();try{localStorage.setItem('oneind_studio_vbox',on?'1':'0')}catch{}bx.classList.toggle('on',on);const c=$('#stVCrop');if(c&&!on)c.hidden=true},'ws-mbtn');
    bx.title='Show or hide the vertical (TikTok / Instagram) box on the stream';bx.classList.toggle('on',bxOn());
    // 🛠 Edit desk: during Be right back / Starting soon, show the trading desk HERE ONLY so it can be arranged; viewers, YouTube,
    // TikTok/Instagram and the recording keep the break screen (J 2:11pm ET 20 Dec)
    const ed=button('🛠 Edit desk',()=>{const on=stage.classList.toggle('peekdesk');ed.classList.toggle('on',on);pk.hidden=!on},'ws-mbtn');ed.title='See and arrange the trading desk while viewers still see the break screen';ed.hidden=true;
    const pk=make('div','ws-peek','Only you see the desk · viewers see the break screen');pk.hidden=true;mview.append(pk);
    setInterval(()=>{const br=/^(brb|soon)$/.test(stage.dataset.scene||'');ed.hidden=!br;if(!br&&stage.classList.contains('peekdesk')){stage.classList.remove('peekdesk');ed.classList.remove('on');pk.hidden=true}},400);
    const tb=button('📋 Templates',e=>{e&&e.stopPropagation&&e.stopPropagation();tplOpen()},'ws-mbtn');tb.title='Save this whole Studio setup as a template, or load one of yours';
    // ⛶ Full screen: just the stream fills the whole monitor (J 4:55pm ET 20 Dec). Esc or the button leaves.
    const fb=button('⛶ Full screen stream',async()=>{try{if(document.fullscreenElement===mview)await document.exitFullscreen();else{if(document.fullscreenElement)await document.exitFullscreen();await (mview.requestFullscreen||mview.webkitRequestFullscreen).call(mview)}}catch{}},'ws-mbtn');fb.title='Show only the stream on the whole screen (Esc to leave)';
    document.addEventListener('fullscreenchange',()=>{const on=document.fullscreenElement===mview;fb.classList.toggle('on',on);fb.textContent=on?'⛶ Exit full screen':'⛶ Full screen stream';window.dispatchEvent(new Event('resize'));setTimeout(()=>window.dispatchEvent(new Event('resize')),300)});
    const cpb=button('✂ Crop',e=>{e&&e.stopPropagation&&e.stopPropagation();cropOpen()},'ws-mbtn');cpb.title='Crop any shared screen: pick the part to show, separately for the livestream and the vertical';
    mb.append(ed,bx,vb,pb,cpb,tb,fb);mview.append(mb);
    const vhead=make('div','ws-vhead'),vset=button('⚙ Settings',()=>{const on=vside.classList.toggle('vset');vset.classList.toggle('on',on);try{localStorage.setItem('oneind_studio_vset',on?'1':'0')}catch{}},'ws-mbtn');
    // ⛶ on the vertical: only the 9:16 screen on the whole monitor, still draggable (J 4:56pm ET 20 Dec "especially for vertical")
    const vfs=button('⛶',async()=>{const w=vside.querySelector('.st-vpw');if(!w)return;try{if(document.fullscreenElement)await document.exitFullscreen();if(!w.querySelector('.st-vfx')){const x=button('✕ Exit full screen',()=>document.exitFullscreen().catch(()=>{}),'ws-mbtn st-vfx');w.append(x)}await (w.requestFullscreen||w.webkitRequestFullscreen).call(w)}catch{}},'ws-mbtn x');vfs.title='Vertical on the full screen (Esc to leave)';
    vhead.append(make('b','','📱 Vertical'),vset,vfs,button('✕',()=>vertSide(false),'ws-mbtn x'));vside.append(vhead);
    try{if(localStorage.getItem('oneind_studio_vset')==='1'){vside.classList.add('vset');vset.classList.add('on')}}catch{}
    function vertSide(on){const v=$('#stVert');monitor.classList.toggle('vert-on',on);vside.hidden=!on;vb.classList.toggle('on',on);
      if(v){if(on)vside.append(v);else{const d=$('#stVertD');if(d)d.append(v)}}try{localStorage.setItem('oneind_studio_vert',on?'1':'0')}catch{}dispatchEvent(new Event('resize'))}
    // DIVIDER (J 3:52pm ET 20 Dec "take the divider in the middle and make the vertical area bigger and the livestream smaller"):
    // drag the bar between the stream and the vertical side; double-click puts it back. Saved in this browser (oneind_studio_vsw).
    const vdiv=make('div','ws-vdiv');vdiv.title='Drag to make the vertical side bigger or smaller. Double-click to reset.';monitor.append(vdiv);
    const setVsw=w=>{const mw=monitor.getBoundingClientRect().width||1200;w=Math.max(180,Math.min(Math.round(w),Math.round(mw*0.72)));monitor.style.setProperty('--vsw',w+'px');return w};
    try{const w0=+localStorage.getItem('oneind_studio_vsw');if(w0>0)setVsw(w0)}catch{}
    vdiv.onpointerdown=e=>{e.preventDefault();vdiv.setPointerCapture(e.pointerId);vdiv.classList.add('drag');let w=0;
      vdiv.onpointermove=m=>{w=setVsw(monitor.getBoundingClientRect().right-m.clientX-4);dispatchEvent(new Event('resize'))};
      vdiv.onpointerup=vdiv.onpointercancel=()=>{vdiv.onpointermove=null;vdiv.classList.remove('drag');if(w)try{localStorage.setItem('oneind_studio_vsw',String(w))}catch{}dispatchEvent(new Event('resize'))}};
    vdiv.ondblclick=()=>{monitor.style.removeProperty('--vsw');try{localStorage.removeItem('oneind_studio_vsw')}catch{}dispatchEvent(new Event('resize'))};
    try{if(localStorage.getItem('oneind_studio_vert')==='1')vertSide(true)}catch{}
  }
  frame.append(info,monitor,tools);center.prepend(frame);center.append(dock);
  const foot=make('div','ws-info ws-foot');foot.append(make('span','','Members'),make('span','ws-route'),box.querySelector('.st-kpiw'));center.append(foot);

  const audience=make('div','ws-audience');
  if(admin){
    const spot=box.querySelector('.st-kpiw'),count=$('#stKpi');count.hidden=false;count.textContent='Site  —';
    const youtube=make('span','ws-youtube','YouTube  ·  Checking'); audience.append(spot,youtube);top.insertBefore(audience,$('#stChatShow'));
    let inFlight=false;
    const refreshYT=async()=>{if(inFlight||document.hidden)return;inFlight=true;let v;
      try{const response=await fetch('/api/rtc?ytv=1',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});if(response.ok)v=await response.json()}catch{}finally{inFlight=false}
      const available=v&&!v.off&&typeof v.live==='boolean';youtube.classList.toggle('broadcasting',!!(available&&v.live));
      youtube.textContent='YouTube  ·  '+(!available?'Unavailable  —':v.live?'LIVE  '+(v.viewers??'—'):'Offline  0');
    };refreshYT();setInterval(refreshYT,31000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshYT()});
  }
  if(isStaff){
    const looks={soon:['Circuit Charge','Neon Horizon','Gold Standard','Redline','Blue Pulse'],brb:['Teal Sentinel','Midnight Drive','Silver Reserve','Pit Stop','Night Vision']};
    const style=make('select','ws-look');style.setAttribute('aria-label','Scene style');
    const etZone='America/New_York';
    const hhmm=new Intl.DateTimeFormat('en-GB',{timeZone:etZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    const etDay=new Intl.DateTimeFormat('en-US',{timeZone:etZone,weekday:'short',month:'short',day:'numeric'});
    const etTime=new Intl.DateTimeFormat('en-US',{timeZone:etZone,hour:'numeric',minute:'2-digit',timeZoneName:'short'});
    const times=group('Countdown'),target=make('input','ws-clock'),clockLabel=make('label','ws-label','Count down to · Eastern time'),targetHint=make('p','note'),clockRow=make('div','ws-time-row'),presets=make('div','ws-presets');
    target.type='time';target.id='wsTargetET';target.step='60';clockLabel.htmlFor=target.id;targetHint.setAttribute('aria-live','polite');
    let chosenEnd=0;
    const setClock=until=>{const s=curScene();if(!looks[s])return;pop.close();ovSave({sceneClock:until?{scene:s,until}:null})};
    const useTime=button('Start countdown',()=>{if(chosenEnd<=Date.now()){targetHint.textContent='That time passed. Choose a new time.';useTime.disabled=true;return}setClock(chosenEnd/1000)},'ws-key ws-start');
    const showTarget=()=>{const now=Date.now();useTime.disabled=!chosenEnd||chosenEnd<=now;targetHint.textContent=useTime.disabled?'Choose a time.':(etDay.format(chosenEnd)===etDay.format(now)?'Today':'Tomorrow')+' · '+etDay.format(chosenEnd)+' at '+etTime.format(chosenEnd)};
    target.oninput=()=>{chosenEnd=0;if(target.value){const now=Date.now(),limit=now+26*3600000;for(let ms=(Math.floor(now/60000)+1)*60000;ms<=limit;ms+=60000){if(hhmm.format(ms)===target.value){chosenEnd=ms;break}}}showTarget()};
    const timer=button('+ Countdown',()=>{const tm=ovNow?.sceneClock,now=Date.now();chosenEnd=tm?.scene===curScene()&&tm.until*1000>now?tm.until*1000:(Math.floor(now/60000)+5)*60000;target.value=hhmm.format(chosenEnd);showTarget();show('Countdown')});
    clockRow.append(target,useTime);times.append(clockLabel,clockRow,targetHint,make('b','ws-label','Quick timers'),presets,make('p','note','Passed times roll forward to the next occurrence. At zero, the timer disappears and you stay on this scene.'));
    for(const min of [1,3,5,0])presets.append(button(min?min+' min':'Turn off',()=>setClock(min?Math.floor(Date.now()/1000)+60*min:0)));
    info.insertBefore(style,signal);info.insertBefore(timer,signal);
    const refreshStyle=()=>{const s=curScene();timer.hidden=style.hidden=!looks[s];if(!looks[s])return;
      if(style.dataset.scene!==s){style.dataset.scene=s;style.replaceChildren(...looks[s].map((n,i)=>new Option(n,i)))}
      if(!style.disabled&&document.activeElement!==style)style.value=ovNow?.[s+'Style']??(s==='soon'?1:3);
      const tm=ovNow?.sceneClock;timer.textContent=tm?.scene===s&&tm.until>Date.now()/1000?'Edit timer':'+ Countdown';
    };
    style.onchange=async()=>{const s=curScene();if(s!==style.dataset.scene)return;style.disabled=true;try{await ovSave({[s+'Style']:+style.value})}finally{style.disabled=false;style.blur();refreshStyle()}};
    refreshStyle();setInterval(refreshStyle,350);
    const strip=make('div','ws-quick'),caption=make('input','ws-caption'),quick=make('div','ws-slots'),keys='QWERTY';
    caption.placeholder='Optional animation text';caption.value='1indicators.com'; /* J 12:48pm ET 20 Dec: default text */caption.setAttribute('aria-label',caption.placeholder);caption.maxLength=60;
    const config=group('Quick Play'),help=make('p','note'),choices=make('div','ws-choices');
    let fav=['intro','long','short','target','be','stop'],draft=[];
    try{const saved=JSON.parse(localStorage.studioQuick||'null');if(Array.isArray(saved)&&saved.length===6&&new Set(saved).size===6&&saved.every(k=>ANIMS.some(a=>a[0]===k)))fav=saved}catch{}
    const save=button('Save favorites',()=>{if(draft.length!==6)return;fav=draft.slice();try{localStorage.studioQuick=JSON.stringify(fav)}catch{}render();pop.close()},'ws-key ws-start');config.append(help,choices,save);
    function pins(){help.textContent=draft.length+' of 6 selected. Unpin a button to replace it.';save.disabled=draft.length!==6;choices.replaceChildren();for(const [key,ic,label,desc] of ANIMS){const i=draft.indexOf(key),b=button((i<0?'':keys[i]+' · ')+label,()=>{if(i>=0)draft.splice(i,1);else if(draft.length<6)draft.push(key);pins()});b.title=desc;b.classList.toggle('active',i>=0);b.disabled=i<0&&draft.length>=6;choices.append(b)}}
    function render(){quick.replaceChildren();fav.forEach((key,i)=>{const [,,label,desc]=ANIMS.find(a=>a[0]===key);const b=button('',async()=>{b.disabled=true;try{await fireEffect(key,caption.value.trim())}finally{setTimeout(()=>b.disabled=false,400)}});b.title=desc;b.append(make('kbd','',keys[i]),make('span','',label));quick.append(b)})}
    const row=make('div','ws-quick-head');row.append(make('b','ws-label','Quick Play'),caption,button('Customize',()=>{draft=fav.slice();pins();show('Quick Play')}));strip.append(row,quick);center.insertBefore(strip,dock);render();
    const fxPanel=make('div','ws-effects'),fxHead=make('div','ws-quick-head'),fxList=make('div','ws-effects-list'),cat=make('select','ws-look');cat.setAttribute('aria-label','Animation category');
    const categories=[['Trade updates',['tap','breakout','reject','partial','trail','flat']],...ANGRP.map(([name,list])=>[name,list.filter(k=>!['tap','breakout','reject','partial','trail','flat'].includes(k))])];
    categories.forEach(([name],i)=>cat.add(new Option(name,i)));
    function updateEffects(){fxList.replaceChildren();for(const key of categories[+cat.value][1]){const [,ic,label,desc]=ANIMS.find(a=>a[0]===key);const b=button('',async()=>{b.disabled=true;try{await fireEffect(key,caption.value.trim())}finally{setTimeout(()=>b.disabled=false,400)}});b.append(make('span','',ic),make('b','',label));b.title=desc;fxList.append(b)}}
    const collapse=button('−',()=>{fxList.hidden=!fxList.hidden;collapse.textContent=fxList.hidden?'+':'−';collapse.setAttribute('aria-expanded',String(!fxList.hidden));try{localStorage.fxFold=fxList.hidden?'1':'0'}catch{}});collapse.setAttribute('aria-label','Toggle animation buttons');collapse.setAttribute('aria-expanded','true');
    try{if(categories[+localStorage.fxGroup])cat.value=localStorage.fxGroup;if(localStorage.fxFold==='1')collapse.click()}catch{}
    cat.onchange=()=>{try{localStorage.fxGroup=cat.value}catch{}if(fxList.hidden)collapse.click();updateEffects()};
    fxHead.append(make('b','ws-label','Effects'),cat,collapse);fxPanel.append(fxHead,fxList);right.append(fxPanel);updateEffects();
    addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||document.hidden||pop.open||e.target.closest('input,textarea,select,[contenteditable]')||(!role&&lastLive))return;const i=keys.indexOf(e.key.toUpperCase());if(i>=0&&e.key.length===1){e.preventDefault();quick.children[i]?.click()}});
  }
  const room=right.querySelector('.st-vcard');right.prepend(make('strong','ws-chat-title','Live chat'));{const yc=right.querySelector('#stYtChat');if(yc)yc.after(room);else right.append(room);} /* J 9:37am ET 20 Dec: voice box BELOW the chat */right.querySelector('[data-ct=site]').textContent='Members';right.querySelector('[data-ct=yt]').textContent='YouTube';
  const old=box.querySelector('.st-toplive');old.style.setProperty('display','none','important');
  const quickMic=button('Mic',()=>S.mic?$('#stMute').click():enableDevice('mic')),quickCamera=button('Camera',()=>S.cam?$('#stCamOn').click():enableDevice('cam')),quickScreen=button('Screen',()=>$('#stScr').click());
  dock.append(quickMic,quickCamera,quickScreen,link('Audio'),link('People'),link('More'));
  const icons=['M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3','M3 6h12v12H3zM15 10l6-4v12l-6-4','M3 4h18v13H3zM12 17v4m-5 0h10','M5 4v16m7-16v16m7-16v16M2 8h6m1 8h6m1-6h6','M4 21v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M6 7a4 4 0 1 1 8 0 4 4 0 1 1-8 0M17 4q6 3 0 7m1 4q4 1 3 6','M4 12h1m6 0h1m6 0h1'];
  [...dock.children].forEach((b,i)=>{const label=make('span','',b.textContent);b.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+icons[i]+'"/></svg>';b.append(label)});
  const change=(b,on,label)=>{b.classList.toggle('active',!!on);b.setAttribute('aria-pressed',String(!!on));if(b.lastChild.textContent!==label)b.lastChild.textContent=label};
  function syncWorkspace(){const state=curScene(),pause=autoMute&&['soon','brb'].includes(state);change(quickMic,S.mic&&S.mic.enabled,!S.mic?'Mic off':pause?'Paused':muted?'Unmute':'Mic on');change(quickCamera,S.cam,S.cam?'Cam on':'Camera');change(quickScreen,S.screen,S.screen?'Stop share':'Screen');sceneText.textContent=namesByScene[state]||state;persons.hidden=!$('#stPeople').hidden;foot.querySelector('.ws-route').textContent=ytS?(ytSt.status==='live'?'Sending to YouTube':'Connecting to YouTube'):role?(ytSt.status==='error'?'YouTube error · See settings':'On stream'):'Preview';if(!admin)$('#stKpi').hidden=true;}
  setInterval(syncWorkspace,500);syncWorkspace();
  const updateHealth=async()=>{const pc=peer?.pc,state=role&&pc?pc.connectionState:'Offline';let rows=['Connection  ·  '+state];for(const key of ['cam',...SCR_KEYS]){const track=S[key];if(!track)continue;const t=track.getSettings();rows.push((key==='cam'?'Camera':key)+'  ·  '+(t.width||'–')+' × '+(t.height||'–')+'  ·  '+Math.round(t.frameRate||0)+' fps')}
    if(role&&pc)try{const data=await pc.getStats();data.forEach(r=>{if(r.type==='candidate-pair'&&r.nominated&&Number.isFinite(r.currentRoundTripTime)) rows.push('Round trip  ·  '+Math.round(r.currentRoundTripTime*1000)+' ms');if(r.type==='outbound-rtp'&&r.kind==='video'&&r.framesPerSecond)rows.push('Sending  ·  '+r.framesPerSecond+' fps')})}catch{}
    stats.replaceChildren(...rows.map(t=>make('p','',t)));signal.firstChild.textContent=role?state:'Stream health';};updateHealth();setInterval(updateHealth,3500);
  const summary=make('div','ws-summary');
  const launch=both=>{if(role||lastLive||!isStaff||$('#stGo').disabled||ytS||(!S.cam&&!S.screen))return;ytWant=both&&PUSH.yt&&ytHas;pushOnly=!both;ytPaint();pop.close();goLive()};
  const start=button('Members only (push out nowhere)',()=>launch(false)),both=button('▶ Go live',()=>launch(true),'ws-key ws-start');
  const ytLink=button('Push out live',()=>show('Push out live'));group('Ready to go live?',summary,both,start,ytLink);
  const sendNow=button('Send to YouTube',()=>{if(role!=='lead'||!isStaff||ytS||ytWant||!ytHas)return;ytWant=true;ytPaint();ytGo()});sendNow.hidden=true;sendNow.title='Send the active members broadcast to the configured YouTube stream';foot.prepend(sendNow);
  setInterval(()=>{sendNow.hidden=role!=='lead'||!isStaff||!ytHas||!!ytS||ytWant},400);
  $('#stGo').onclick=()=>{if(role)return goLive();if(!isStaff||lastLive)return;const items=['Scene  ·  '+(namesByScene[scene]||scene),'Camera  ·  '+(S.cam?'On':'Off'),'Microphone  ·  '+(!S.mic?'Off':S.mic.enabled?'On':'Muted'),'Shared screens  ·  '+SCR_KEYS.filter(k=>S[k]).length];if(musicGain)items.push('Music  ·  '+(musicOn?'Playing':'Paused'));summary.replaceChildren(...items.map(x=>make('p','',x)));addYtCheck(summary);start.disabled=!S.cam&&!S.screen||!!ytS;both.disabled=start.disabled;ytLink.hidden=false;summary.append(make('p','','Push out to  ·  '+(pushNames()||'Nobody (members only)')));if(ytS)summary.append(make('p','note','Finish the current YouTube feed before starting another.'));else if(start.disabled)summary.append(make('p','note','Enable your camera or share Screen 1 first.'));show('Ready to go live?')};
  const fitWorkspace=()=>{const r=grid.getBoundingClientRect();grid.style.setProperty('--workH',Math.max(530,innerHeight-r.top-scrollY-12)+'px')};new ResizeObserver(fitWorkspace).observe(top);addEventListener('resize',fitWorkspace);for(const q of ['#stMsg','#stBan'])new ResizeObserver(fitWorkspace).observe($(q));fitWorkspace();
}


let stg, prog;
const msOf = t => (t ? (t._ms || (t._ms = new MediaStream([t]))) : null);
// camera size & spot picked BEFORE going live (J 10:35pm ET 17 Dec "it should be there before i go live"); sent to the stream on Go live
let camPref = (() => { try { return { corner: 'br', shape: 'round', size: 'm', mirror: false, show: true, ...JSON.parse(localStorage.getItem('oneind_studio_cam') || '{}') }; } catch { return { corner: 'br', shape: 'round', size: 'm', mirror: false, show: true }; } })();
const setCamPref = p => { camPref = { ...camPref, ...p }; try { localStorage.setItem('oneind_studio_cam', JSON.stringify(camPref)); } catch { /* private mode */ } preview(); if (me && !lastLive && !role) deskCam(me, myCam()); };
// camera spots before going live are shared: desk.cams[uid] (J 4:15pm ET 20 Dec "we are opposite corners when we should be the same")
let deskCams = {}; const myCam = () => ({ corner: camPref.corner, shape: camPref.shape, size: camPref.size, mirror: !!camPref.mirror, show: camPref.show !== false, free: camPref.free || null });
const deskCam = (u, p) => { deskCams = { ...deskCams, [u]: { ...(deskCams[u] || {}), ...p } }; if (!lastLive) deskPost({ cams: { [u]: deskCams[u] } }); };
let spPref = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_spos') || '{}'); } catch { return {}; } })();
let layPref = (() => { try { return localStorage.getItem('oneind_studio_lay') || 'auto'; } catch { return 'auto'; } })();
const localOnly = () => { const scr = ordSort([S.screen, S.screen2, S.screen3, S.screen4].map((t, i) => t && { id: 'me' + i, stream: msOf(t) }).filter(Boolean), ordPref, x => ordKey(x.id)); { const pi = pinPref ? scr.findIndex(x => ordKey(x.id) === ordKey(pinPref)) : -1; if (pi > 0) scr.unshift(scr.splice(pi, 1)[0]); }
  if (layPref === 'grid' && scr.length + (S.cam ? 1 : 0) >= 2) return stg.set({ tiles: true, frac: fracPref, crop: cropLoc(), screens: ordSort([...scr, ...(S.cam ? [{ id: 'mecam', cam: true, stream: msOf(S.cam) }] : [])], ordPref, x => ordKey(x.id)).slice(0, 4), cams: [] });
  return localOnly0(layPref === 'auto' ? scr.slice(0, 1) : scr); }; /* Full screen = one big screen, like on the live stream */
const localOnly0 = scr => stg.set({ lay: layPref === 'grid' ? 'auto' : layPref, spos: spPref, frac: fracPref, crop: cropLoc(), screens: scr, cams: S.cam ? [{ id: me || 'me', stream: msOf(S.cam), corner: camPref.corner, shape: camPref.shape, size: camPref.size, mirror: camPref.mirror, show: camPref.show, free: camPref.free || null }] : [] });
// our own latest tracks win over what the server last said (it lags a poll behind)
const LAYS = ['auto', 'split', 'focus', 'pip', 'stack', 'grid', 'free'];
let cropPref = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_crop') || '{}') || {}; } catch { return {}; } })(), cropLocal = {};
const cropLoc = () => { const o = {}; for (let i = 0; i < 4; i++) { const c = cropPref[(me || 'me') + ':screen' + (i ? i + 1 : '')]; if (c) o['me' + i] = c; } return o; };
let pinPref = (() => { try { return localStorage.getItem('oneind_studio_pin') || null; } catch { return null; } })();
let ordPref = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_ord') || 'null'); } catch { return null; } })(), fracPref = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_frac') || 'null'); } catch { return null; } })(), ordLocal = null, fracLocal = null;
const ordKey = id => { id = String(id || ''); if (/:(screen\d?|cam)$/.test(id)) return id; if (id === 'mecam') return (me || 'me') + ':cam'; const m = /^me(\d)$/.exec(id); if (m) return (me || 'me') + ':screen' + (+m[1] ? +m[1] + 1 : ''); const [u, n] = id.split('#'); return u + ':screen' + (n || ''); };
const ordSort = (list, ord, key) => { if (!Array.isArray(ord) || !ord.length) return list; const oi = k => { const i = ord.indexOf(k); return i < 0 ? 999 : i; }; return list.map((x, i) => [x, i]).sort((a, b) => oi(key(a[0])) - oi(key(b[0])) || a[1] - b[1]).map(x => x[0]); };
let spLocal = {}, ovNow = null; // screen spots dragged here but not echoed back yet; overlays as last saved
const withMe = L => { const r = withMe0(L), shares = [];
  (r.people || []).forEach(p => SCR_KEYS.forEach((k, i) => { if (p.tracks && p.tracks[k]) shares.push(i ? p.uid + '#' + (i + 1) : p.uid); }));
  let main = r.pin && shares.includes(r.pin) ? r.pin : r.main; if (main && !shares.includes(main)) main = null; if (!main) main = shares[0] || null;
  const raw = r.layout || {}; let lay = LAYS.includes(r.lay) ? r.lay : LAYS.includes(raw.lay) ? raw.lay : r.grid ? 'grid' : r.split ? 'split' : 'auto';
  if (lay !== 'grid' && lay !== 'free' && shares.length < 2) lay = 'auto';
  const tiles = []; if (lay === 'grid') (r.people || []).forEach(p => [...SCR_KEYS, 'cam'].forEach(k => { if (p.tracks && p.tracks[k]) tiles.push({ uid: p.uid, k }); }));
  let ordered = main ? [main, ...shares.filter(x => x !== main)] : shares;
  { const ord = ordLocal || raw.ord || (r.room ? ordPref : null); if (ord && ord.length) { const t2 = ordSort(tiles, ord, x => x.uid + ':' + x.k); tiles.length = 0; tiles.push(...t2); const s2 = ordSort(shares, ord, ordKey); shares.length = 0; shares.push(...s2); ordered = ordSort(ordered, ord, ordKey); } r.frac = fracLocal || raw.frac || r.frac || (r.room ? fracPref : null) || null; }
  r.crop = { ...(raw.crop || r.crop || (r.room ? cropPref : null) || {}), ...cropLocal };
  r.main = main; r.lay = lay; r.split = lay === 'split'; r.grid = lay === 'grid'; r.tiles = lay === 'grid' && tiles.length > 1 ? tiles.slice(0, 4) : null;
  r.screens = lay === 'auto' || lay === 'grid' ? (main ? [main] : []) : lay === 'free' ? shares.slice(0, 8) : lay === 'split' || lay === 'stack' ? shares.slice(0, 4) : ordered.slice(0, 4);
  r.spos = lay === 'free' || lay === 'pip' ? { ...((r.layout || {}).spos || r.spos || {}), ...spLocal } : null; r.nShares = shares.length; if (ovNow) r.ov = ovNow; return r; };
// LAYOUT in the dock: Auto (one big screen) / Side by side (every screen) / 2x2 grid (screens + cameras as 4 tiles)
function layoutBox() { // J 9:01pm ET 17 Dec "have it so how many screen we are sharing have layouts"
  const w = $('#stLayW'); if (!w) return; const L = onAir() && lastLive ? withMe(lastLive) : null, can = role === 'lead' || isHead;
  const pre = !L, nLoc = [S.screen, S.screen2, S.screen3, S.screen4].filter(Boolean).length; /* J 10:38pm ET 17 Dec: pick the screen layout before going live too */
  w.hidden = false; /* J 10:59pm ET 17 Dec: layouts always showing, even before a screen is shared */
  const LL = pre ? { lay: layPref, nShares: nLoc } : L;
  const n = LL.nShares || 0, srcs = pre ? nLoc + (S.cam ? 1 : 0) : (L.people || []).reduce((t, p) => t + ['screen', 'screen2', 'cam'].filter(k => p.tracks && p.tracks[k]).length, 0);
  const ic = k => k === 'free' ? '<span class="st-li st-li-free"><i></i><i></i></span>' : `<span class="st-li st-li-${k}" data-n="${Math.min(4, Math.max(2, n))}">${'<i></i>'.repeat(k === 'auto' ? 1 : k === 'grid' ? 4 : Math.min(4, Math.max(2, n)))}</span>`;
  const opts = [['auto', n > 1 ? 'One big' : 'Full screen', 1], ['split', n >= 4 ? 'Grid of 4' : n === 3 ? 'Row of 3' : 'Side by side', 2], ['focus', n >= 3 ? `Big + ${Math.min(3, n - 1)}` : 'Big + small', 2], ['pip', 'Picture in picture', 2], ['stack', 'Top + bottom', 2], ['grid', '2x2 with cameras', 2], ['free', 'Free: drag + resize', 1]];
  const dis = can || pre ? '' : 'disabled';
  const html0 = `<small class="note st-lan">${n ? `${n} screen${n > 1 ? 's' : ''} shared` : 'No screens shared'}</small><div class="st-lays">` + opts.map(([k, t, need]) => `<button type="button" data-lay="${k}" class="${(LL.lay || 'auto') === k ? 'on' : ''} ${(k === 'grid' ? srcs : n) < need ? 'st-lneed' : ''}" title="${t}${(k === 'grid' ? srcs : n) < need ? (k === 'grid' ? ' (needs 2 sources, like a screen + your camera)' : ' (share 2 screens to see it)') : ''}" ${dis}>${ic(k)}<b>${t}</b></button>`).join('') + '</div>' + ((LL.lay || 'auto') === 'free' ? '<small class="note st-lhint">Drag a screen or your camera on the stream to move it. Drag its bottom-right corner to resize.</small>' : (n ? '<small class="note st-lhint">Pick Free to drag and resize screens yourself. Drag your camera anytime.</small>' : '<small class="note st-lhint">Pick a layout now. It kicks in as soon as you share screens.</small>'));
  // FULL PICTURE (J 5:20pm ET 20 Dec "bounce back and forth between a screen i have up and someone else screen in full picture"): one button per shared screen
  const shs = vertShares(), bigNow = L ? L.main : (pinPref && shs.some(x => ordKey(x.id) === ordKey(pinPref)) ? shs.find(x => ordKey(x.id) === ordKey(pinPref)).id : (shs[0] || {}).id), isAuto = (LL.lay || 'auto') === 'auto';
  const big = '<div class="st-sub st-bigh">Full picture</div>' + (shs.length < 2 ? `<small class="note st-lhint">${shs.length ? 'When a second screen is shared (yours or someone else\'s), buttons show here to flip which one fills the stream.' : 'Share screens and buttons show here to flip which one fills the stream.'}</small>` : '') + (shs.length < 2 ? '' : '<div class="st-big">' + shs.map(x => `<button type="button" data-big="${esc(x.id)}" class="${isAuto && x.id === bigNow ? 'on' : ''}" ${dis}>${esc(x.name)}</button>`).join('') + '</div>');
  // ORDER (J 5:23pm ET 20 Dec "a toggle for which is on top of each other"): the pieces of the layout top to bottom / left to right; ▲ moves one up. The vertical stacks in the same order.
  const curLay = LL.lay || 'auto', nmS = Object.fromEntries(shs.map(x => [ordKey(x.id), x.name])), pplN = Object.fromEntries(((L || (wBack && roomOthers() ? roomL() : null) || {}).people || []).map(p => [p.uid, p.uid === me ? 'You' : p.name || 'Guest']));
  let okeys = [...document.querySelectorAll('#stStage .lr-scrs .lr-scr')].filter(v => v.srcObject && v.dataset.sid).map(v => ordKey(v.dataset.sid)); if (curLay === 'auto' || curLay === 'free' || okeys.length < 2) okeys = shs.length > 1 ? ordSort(shs.map(x => ordKey(x.id)), ordNow(), k => k) : [];
  const oname = k => nmS[k] || (/:cam$/.test(k) ? (pplN[k.split(':')[0]] || 'You') + ' · Camera' : k);
  const ordH = '<div class="st-sub st-bigh">Order (which is on top)</div>' + (okeys.length > 1 ? '' : '<small class="note st-lhint">With two or more screens or cameras in the layout, they list here with ▲▼ to change which is on top or first.</small>') + (okeys.length < 2 ? '' : '<div class="st-ordl">' + okeys.map((k, i) => `<div class="st-ordr"><span>${i + 1}. ${esc(oname(k))}</span><button type="button" data-up="${i}" ${i ? '' : 'disabled'} ${dis} title="Move up">▲</button><button type="button" data-up="${i + 1}" ${i < okeys.length - 1 ? '' : 'disabled'} ${dis} title="Move down">▼</button></div>`).join('') + '</div>');
  const html = big + ordH + '<div class="st-sub st-bigh">Layouts</div>' + html0;
  const el = $('#stLay'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  el.querySelectorAll('[data-up]').forEach(b => b.onclick = async () => { const i = +b.dataset.up, keys = okeys.slice(); if (!(i > 0 && i < keys.length)) return; [keys[i - 1], keys[i]] = [keys[i], keys[i - 1]]; await saveOrd(keys); el.dataset.h = ''; layoutBox(); });
  el.querySelectorAll('[data-big]').forEach(b => b.onclick = async () => { const id = b.dataset.big; layPref = 'auto'; try { localStorage.setItem('oneind_studio_lay', 'auto'); } catch { /* */ }
    if (!onAir() || !lastLive) { pinPref = id; try { localStorage.setItem('oneind_studio_pin', id); } catch { /* */ } preview(); if (!lastLive) deskPost({ lay: 'auto', pin: id }); el.dataset.h = ''; layoutBox(); return; }
    try { await api('layout', { lay: 'auto' }); const r = await api('layout', { pin: id }); lastLive = r.live; spLocal = {}; preview(); people(); el.dataset.h = ''; layoutBox(); } catch (e) { say(e.message, true); } });
  el.querySelectorAll('[data-lay]').forEach(b => b.onclick = async () => {
    layPref = b.dataset.lay; try { localStorage.setItem('oneind_studio_lay', layPref); } catch { /* */ }
    if (!onAir() || !lastLive) { el.dataset.h = ''; preview(); if (!lastLive) deskPost({ lay: layPref }); return; }
    try { const r = await api('layout', { lay: b.dataset.lay }); lastLive = r.live; spLocal = {}; el.dataset.h = ''; preview(); people(); } catch (e) { say(e.message, true); } });
}
const withMe0 = L => { const people = (L.people || []).map(p => (p.uid === me ? { ...p, tracks: L.room ? p.tracks : { ...trackNames() } } : p));
  let main = L.main; const mine = people.find(p => p.uid === me);
  if (mine && !mine.tracks.screen && main === me) main = (people.find(p => p.tracks.screen) || {}).uid || null;
  if (mine && mine.tracks.screen && !main) main = me;
  let cams = (L.cams || []).filter(c => c.uid !== me || (mine && mine.tracks.cam));
  if (mine && mine.tracks.cam && !cams.some(c => c.uid === me)) cams = cams.concat({ uid: me, corner: 'br', show: true });
  return { ...L, people, main, cams }; };
const curScene = () => ((role === 'guest' || watching()) && lastLive ? lastLive.scene : scene);
// the preview: what members see. Before going live, just your own sources; on stream, everyone, laid out the way members get it.
const preview = () => { if ((live() || (watching() && wpeer)) && lastLive) prog.update(withMe(lastLive)); else if (!lastLive && !role && isStaff && wpeer && wBack && roomOthers()) prog.update(withMe(roomL())); else { localOnly(); stg.overlay(ovNow || {}); } stg.scene(curScene(), $('#stTitle').value); thumbs(); layoutBox(); camsBox(); $('#stStage').classList.toggle('edit', live() ? (role === 'lead' || isHead) : true); };

// send a source: first time = push a new track; later = swap what the same track carries
async function send(kind, track) {
  if (!live()) return;
  if (mids[kind]) { await peer.swap(mids[kind], track); }
  else if (track) { const n = kind + '-' + uid8(); const [m] = await peer.push([{ track, name: n }]); mids[kind] = m; names[kind] = n; }
  const r = await api(role === 'guest' ? 'guest' : 'tracks', { session: peer.session, tracks: trackNames() });
  if (r.live) { lastLive = r.live; preview(); people(); }
}
const trackNames = () => Object.fromEntries(Object.keys(S).map(k => [k, S[k] && names[k] ? names[k] : null]));

async function setCam() {
  const id = $('#stCamSel').value; if (S.cam) S.cam.stop(); S.cam = null;
  if (id) try { S.cam = (await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } })).getVideoTracks()[0]; } catch (e) { if (e && e.name === 'OverconstrainedError') { try { S.cam = (await navigator.mediaDevices.getUserMedia({ video: { deviceId: id } })).getVideoTracks()[0]; } catch (e2) { say(devErr(e2, true), true); } } else say(devErr(e, true), true); }
  if (id) lastCam = id; const sw = $('#stCamOn'); if (sw) sw.checked = !!S.cam;
  preview(); await send('cam', S.cam).catch(e => say('Camera: ' + e.message, true));
}
let lastCam = '';
let lvl = null, micStop = null;
// MIC EQUALIZER (J 10:07pm ET 17 Dec sketch "sound equalizers for mic"): 4 bands + volume after the cleanup, with presets and a live graph
const EQB = [['low', 'lowshelf', 120, 'Bass'], ['mud', 'peaking', 350, 'Mud'], ['pres', 'peaking', 3000, 'Presence'], ['air', 'highshelf', 9000, 'Air'], ['vol', 'gain', 0, 'Volume']];
const EQP = { flat: ['Flat', [0, 0, 0, 0, 0]], radio: ['Radio voice', [4, -3, 3, 2, 0]], podcast: ['Podcast', [2, -4, 3, 1, 1]], warm: ['Warm', [3, 0, -1, -2, 0]], bright: ['Bright', [-2, -2, 4, 4, 0]], boom: ['Cut the boom', [-6, -2, 1, 0, 0]], quiet: ['Quiet mic boost', [1, -2, 2, 1, 6]] };
let eqV = (() => { try { const v = JSON.parse(localStorage.getItem('oneind_studio_eq') || 'null'); if (v && Array.isArray(v.g) && v.g.length === 5) return v; } catch { /* none */ } return { p: 'flat', g: [0, 0, 0, 0, 0] }; })();
let eqN = null, eqC = null;
function eqWrap(track) {
  try {
    if (!eqC) eqC = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 48000 }); eqC.resume().catch(() => {});
    const src = eqC.createMediaStreamSource(new MediaStream([track])), fs = EQB.slice(0, 4).map(([, type, f]) => { const n = eqC.createBiquadFilter(); n.type = type; n.frequency.value = f; if (type === 'peaking') n.Q.value = 1; return n; });
    const g = eqC.createGain(), an = eqC.createAnalyser(), out = eqC.createMediaStreamDestination(); an.fftSize = 2048; an.smoothingTimeConstant = 0.8;
    [src, ...fs, g, out].reduce((x, y) => x.connect(y)); g.connect(an);
    eqN = { fs, g, an }; eqSet();
    const t = out.stream.getAudioTracks()[0]; t.contentHint = 'speech';
    return { track: t, stream: out.stream, stop: () => { try { src.disconnect(); fs.forEach(f => f.disconnect()); g.disconnect(); } catch { /* gone */ } if (eqN && eqN.g === g) eqN = null; } };
  } catch (e) { console.warn('eq off', e); return { track, stream: new MediaStream([track]), stop: () => {} }; }
}
function eqSet() { if (!eqN) return; eqN.fs.forEach((f, i) => f.gain.setTargetAtTime(eqV.g[i], eqC.currentTime, 0.02)); eqN.g.gain.setTargetAtTime(Math.pow(10, eqV.g[4] / 20), eqC.currentTime, 0.02); }
const eqSave = () => { try { localStorage.setItem('oneind_studio_eq', JSON.stringify(eqV)); } catch { /* private */ } };
function eqBox() {
  const el = $('#stEq'); if (!el) return;
  el.innerHTML = `<div class="st-eqh"><b>Equalizer</b><select id="stEqP" aria-label="Equalizer preset">${Object.entries(EQP).map(([k, [n]]) => `<option value="${k}" ${eqV.p === k ? 'selected' : ''}>${n}</option>`).join('')}<option value="custom" ${eqV.p === 'custom' ? 'selected' : ''}>Custom</option></select></div>
    <canvas class="st-eqc" id="stEqC" width="560" height="120" aria-label="What your mic sounds like right now, low notes on the left"></canvas>
    <div class="st-eqs">${EQB.map(([k, , f, n], i) => `<label class="st-eqb"><span>${n}<small>${f ? (f >= 1000 ? f / 1000 + ' kHz' : f + ' Hz') : ''}</small></span><input type="range" min="${k === 'vol' ? -6 : -12}" max="12" step="1" value="${eqV.g[i]}" data-i="${i}"><output>${eqV.g[i] > 0 ? '+' : ''}${eqV.g[i]} dB</output></label>`).join('')}</div>`;
  el.querySelector('#stEqP').onchange = e => { const p = EQP[e.target.value]; if (!p) return; eqV = { p: e.target.value, g: [...p[1]] }; eqSave(); eqSet(); eqBox(); };
  el.querySelectorAll('input[type=range]').forEach(r => r.oninput = () => { eqV.g[+r.dataset.i] = +r.value; eqV.p = 'custom'; el.querySelector('#stEqP').value = 'custom'; r.nextElementSibling.textContent = `${+r.value > 0 ? '+' : ''}${r.value} dB`; eqSet(); eqSave(); });
  eqDraw();
}
let eqRaf = 0;
function eqDraw() {
  cancelAnimationFrame(eqRaf); const cv = $('#stEqC'); if (!cv) return; const x = cv.getContext('2d'), W = cv.width, H = cv.height; let buf = null;
  const fr = () => { eqRaf = requestAnimationFrame(fr); if (document.hidden || !cv.isConnected) return; x.clearRect(0, 0, W, H);
    x.strokeStyle = '#ffffff10'; x.lineWidth = 1; [100, 1000, 10000].forEach(f => { const px = Math.log10(f / 40) / Math.log10(16000 / 40) * W; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, H); x.stroke(); });
    if (eqN && eqC) { const an = eqN.an; if (!buf || buf.length !== an.frequencyBinCount) buf = new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(buf);
      const bars = 56, g = x.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#39ff1433'); g.addColorStop(1, '#39ff14'); x.fillStyle = g;
      for (let i = 0; i < bars; i++) { const f0 = 40 * Math.pow(16000 / 40, i / bars), f1 = 40 * Math.pow(16000 / 40, (i + 1) / bars), b0 = Math.floor(f0 / 24000 * buf.length), b1 = Math.max(b0 + 1, Math.floor(f1 / 24000 * buf.length));
        let m = 0; for (let j = b0; j < b1; j++) m = Math.max(m, buf[j]); const h = m / 255 * (H - 6); x.fillRect(i * W / bars + 1, H - h, W / bars - 2, h); } }
    // the curve the sliders make
    if (eqN) { const N = 120, fq = new Float32Array(N), mg = new Float32Array(N), ph = new Float32Array(N), tot = new Float32Array(N).fill(1); for (let i = 0; i < N; i++) fq[i] = 40 * Math.pow(16000 / 40, i / (N - 1));
      eqN.fs.forEach(f => { f.getFrequencyResponse(fq, mg, ph); for (let i = 0; i < N; i++) tot[i] *= mg[i]; });
      x.strokeStyle = '#ffd166'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i < N; i++) { const db = 20 * Math.log10(tot[i]) + eqV.g[4], py = H / 2 - db / 18 * (H / 2); i ? x.lineTo(i / (N - 1) * W, py) : x.moveTo(0, py); } x.stroke(); } };
  fr();
}

async function setMic() {
  const id = $('#stMicSel').value; if (micStop) micStop(); micStop = null; S.mic = null; lvl = null;
  if (id) try { const raw = await navigator.mediaDevices.getUserMedia({ audio: micOpts(id, snd, phones) }); const st = raw.getAudioTracks()[0].getSettings();
    const info = $('#stMicInfo'); if (info) info.textContent = st.sampleRate ? `${Math.round(st.sampleRate / 1000)} kHz${st.sampleRate < 32000 ? ' · this mic is low quality (phone-call sound). A USB or 3.5mm headset/mic will sound much better.' : ''}` : '';
    const cm = await cleanMic(raw, snd, gateDb), q = eqWrap(cm.track); S.mic = q.track; micStop = () => { q.stop(); cm.stop(); }; micSens = cm.setSens; lvl = meter(q.stream); if (hearA) hearA.srcObject = new MediaStream([S.mic]); } catch { say('That microphone could not start.', true); }
  applyMute(); await send('mic', S.mic).catch(e => say('Mic: ' + e.message, true));
}
const applyMute = () => { const s = curScene(), off = muted || (autoMute && (s === 'brb' || s === 'soon')); if (S.mic) S.mic.enabled = !off; const b = $('#stMute'); b.textContent = muted ? 'Unmute' : 'Mute'; b.classList.toggle('on', muted); };
// SCREEN SOUND (J 10:07pm ET 17 Dec sketch "toggle on/off sound for each"): every shared screen's sound goes through one mixer,
// each with its own on/off, and members get the mix as one "screen sound" track.
const SA = {}, sndOn = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_scrsnd') || '{}'); } catch { return {}; } })(); let mixC = null, mixD = null; const mixN = {};
function ensureMix(){if(!mixC){mixC=new (window.AudioContext||window.webkitAudioContext)({sampleRate:48000});mixD=mixC.createMediaStreamDestination()}}
function sysMix() {
  const keys = Object.keys(SA).filter(k => SA[k]);
  if (!keys.length) { const was = S.sys; S.sys = null; return was !== null; }
  ensureMix();
  mixC.resume().catch(() => {});
  SCR_KEYS.forEach(k => { const n = mixN[k];
    if (n && n.t !== SA[k]) { try { n.src.disconnect(); n.g.disconnect(); } catch { /* gone */ } delete mixN[k]; }
    if (SA[k] && !mixN[k]) { const src = mixC.createMediaStreamSource(new MediaStream([SA[k]])), g = mixC.createGain(); src.connect(g).connect(mixD); mixN[k] = { src, g, t: SA[k] }; }
    if (mixN[k]) mixN[k].g.gain.setTargetAtTime(sndOn[k] === false ? 0 : 1, mixC.currentTime, 0.03); });
  const t = mixD.stream.getAudioTracks()[0], was = S.sys; S.sys = t; return was !== t;
}
const sndPaint = () => box.querySelectorAll('[data-snd]').forEach(b => { const k = b.dataset.snd, off = sndOn[k] === false; b.textContent = off ? '🔇' : '🔊'; b.classList.toggle('off', off); b.title = SA[k] ? (off ? 'This screen\'s sound is off for members. Press to turn it on.' : 'Members hear this screen. Press to turn its sound off.') : 'This screen shares no sound (tick "Share audio" when you pick it). Press to switch it off ahead of time.'; b.classList.toggle('none', !SA[k]); });
async function sysSync() { const ch = sysMix(); sndPaint(); if (ch && live()) await send('sys', S.sys).catch(() => {}); }
async function toggleScreen() { return toggleScreenN('screen'); }

async function toggleScreenN(k) { // J 8:52pm "share 2 screens", 9:08pm "make it possible to share 4 screen"; every screen can bring its sound
  if (S[k]) { S[k].stop(); S[k] = null; if (SA[k]) { SA[k].stop(); SA[k] = null; } }
  else if (role === 'guest' && mustAsk() && myAsks.screen !== 'ok') { if (myAsks.screen === 'wait') say(`Still waiting for ${lastLive ? lastLive.host : 'the host'} to say yes to your screen.`); else askFor('screen'); return; }
  else try { const st = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 }, width: { ideal: 1920 } }, audio: true });
    S[k] = st.getVideoTracks()[0]; S[k].contentHint = 'detail'; SA[k] = st.getAudioTracks()[0] || null; S[k].onended = () => { if (S[k]) toggleScreenN(k); }; } catch { return; }
  thumbs(); preview(); await send(k, S[k]).catch(e => say('Screen: ' + e.message, true)); await sysSync();
}
// the little live pictures on each source
function thumbs() {
  [['#stThCam', S.cam], ['#stThScr', S.screen], ['#stThScr2', S.screen2], ['#stThScr3', S.screen3], ['#stThScr4', S.screen4]].forEach(([q, t]) => { const v = $(q); if (!v) return; const ms = msOf(t); if (v.srcObject !== ms) { v.srcObject = ms; if (ms) v.play().catch(() => {}); } v.closest('.st-sc').classList.toggle('on', !!t); });
  const b1 = $('#stScr'); b1.textContent = S.screen ? 'Stop sharing' : 'Share'; b1.classList.toggle('on', !!S.screen);
  box.querySelectorAll('[data-scr]').forEach(b => { const k = b.dataset.scr, n = k.slice(6); b.textContent = S[k] ? 'Stop sharing' : 'Share'; b.classList.toggle('on', !!S[k]); if (S[k]) $('#stScS' + n).hidden = false; });
  $('#stAddScr').disabled = !$('#stScS3').hidden && !$('#stScS4').hidden;
  $('#stScMic').classList.toggle('on', !!S.mic && !muted);
}
async function pickScene(s) {
  if (role === 'guest' && !isStaff) return;
  if(s!==scene && ovNow?.sceneClock?.scene===scene && (!lastLive||role==='lead'))ovSave({sceneClock:null});
  scene = s; box.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === s)); applyMute(); preview();
  if (lastLive) lastLive.scene = s; await deskPost({ scene: s }); preview(); /* one shared Studio: every host's scene pick goes to everyone, and to the stream while live */
}

async function startPeer() {
  peer = new Peer(); peer.onstate = st => { if (st === 'failed' && live()) say('The connection dropped. Leave and join again.', true); };
  const list = Object.entries(S).filter(([, t]) => t).map(([k, t]) => { names[k] = k + '-' + uid8(); return { k, track: t, name: names[k] }; });
  if (!list.length) await peer.open();
  // The RTC endpoint accepts at most four tracks per negotiation.
  for (let offset=0; offset<list.length; offset+=4) {
    const batch=list.slice(offset,offset+4);
    const m=await peer.push(batch.map(x=>({track:x.track,name:x.name})));
    batch.forEach((x,i)=>{mids[x.k]=m[i]});
  }
}
// a source switched on while "Going live…" was still connecting: send it now
async function catchUp() { for (const k of Object.keys(S)) if (live() && (S[k] ? !mids[k] : mids[k])) await send(k, S[k]).catch(() => {}); }
async function goLive() {
  if (role === 'guest') { await api('guest_leave').catch(() => {}); stopAll('You left the stream.'); return; }
  if (role === 'lead') { const card = ytS && autoStop.card;
    if (!confirm(card ? `End the stream for everyone? YouTube stays on the end card for ${cardMins()} min, then stops.` : 'End the stream for everyone?')) return;
    await api('end').catch(() => {}); stopAll(card ? 'Stream ended. YouTube is showing the end card, then it stops.' : undefined, card); if (card) cardStart(); return; }
  if (!S.cam && !S.screen) { say('Turn on a camera or share your screen first.', true); return; }
  if (lastLive && !confirm(`${lastLive.host || 'Someone'} is live right now. Take over as the lead? (To be on their stream instead, press Join the stream.)`)) return;
  say('Going live…'); $('#stGo').disabled = true;
  try {
    dropWatch(); await startPeer();
    const r = await api('go_live', { session: peer.session, tracks: trackNames(), scene, title: $('#stTitle').value, hidden: !siteOn });
    role = 'lead'; started = Date.now(); lastLive = r.live; say('');
    (async () => { try { if (layPref !== 'auto') lastLive = (await api('layout', { lay: layPref })).live; /* one at a time so neither overwrites the other */
      if (S.cam && me) { const { corner, shape, size, mirror, show, free } = camPref; lastLive = (await api('layout', { cam: { uid: me, corner, shape, size, mirror, show } })).live;
        if (free) lastLive = (await api('layout', { cam: { uid: me, free: true, x: free.x, y: free.y, w: free.w, ...(free.h ? { h: free.h } : {}) } })).live; }
      if (Object.keys(cropPref).length) lastLive = (await api('layout', { crop: cropPref })).live;
      if (ordPref || fracPref) lastLive = (await api('layout', { ...(ordPref ? { ord: ordPref } : {}), ...(fracPref ? { frac: fracPref } : {}) })).live;
      if (layPref === 'free' || layPref === 'pip') for (const [k, v] of Object.entries(spPref)) { const n = +String(k).replace('me', ''); if (!(n >= 0 && n < 4) || !me) continue; lastLive = (await api('layout', { spos: { id: n ? `${me}#${n + 1}` : me, ...v } })).live; }
      preview(); } catch { /* keep defaults */ } })();
    beatT = setInterval(() => api('scene', {}).catch(e => { if (e.code === 'notlead') stopAll('Someone else took over the stream.'); }), 15000);
    await catchUp();
    if (ytWant) ytGo();
    if (!pushOnly) SOCP.forEach(p => { if (PUSH[p] && SOC[p].has) socGo(p); }); pushOnly = false;
  } catch (e) { say(e.code === 'setup' ? 'The live room is not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare.' : 'Could not go live: ' + e.message, true); stopAll(); }
  $('#stGo').disabled = false; paint(); preview(); people(); ytPaint();
}
// ASK TO JOIN (J 2:36pm ET 20 Dec): employees press Ask to join -> the lead gets an alert -> once they say yes, the employee sets up
// their camera and presses Go live. Sharing a screen on someone's stream needs a yes too. The head admin never asks: set up, then Go live.
let myAsks = {}, asksNow = [], asksSeen = new Set();
const mustAsk = () => !studioAdmin && !!(lastLive && lastLive.headOn); /* J 3:22pm ET 20 Dec: no asking when the head admin is not on the stream */
async function askFor(kind) { try { const r = await api('ask', { kind }); myAsks[kind] = r.status; say(r.status === 'ok' ? '' : kind === 'join' ? `Asked ${lastLive ? lastLive.host : 'the host'} to join. You'll see their answer here.` : `Asked ${lastLive ? lastLive.host : 'the host'} to share your screen. Press Share again once they say yes.`); } catch (e) { say('Could not ask: ' + e.message, true); } paint(); }
async function joinStream() {
  if (mustAsk() && isStaff && myAsks.join !== 'ok') { if (myAsks.join === 'wait') { await api('ask_cancel', { kind: 'join' }).catch(() => {}); myAsks.join = null; say('Request cancelled.'); paint(); return; } return askFor('join'); }
  musicPlayer?.stop();
  if (!S.cam && !S.screen && !S.mic) { say('Turn on a camera, mic or screen first.', true); return; }
  say('Joining…'); $('#stJoin').disabled = true;
  try {
    dropWatch(); await startPeer();
    const r = await api('guest', { session: peer.session, tracks: trackNames() });
    if (r.scr === 'ask') { say('You\'re on. Your screen isn\'t shown yet: asking to share it.'); askFor('screen'); }
    role = 'guest'; started = r.live && r.live.started ? r.live.started * 1000 : Date.now(); lastLive = r.live; say('');
    await catchUp();
    beatT = setInterval(() => api('guest_beat').catch(e => { if (e.code === 'removed') stopAll('The lead took you off the stream.'); else if (e.code === 'off') stopAll('The stream ended.'); }), 10000);
  } catch (e) { if (e.code === 'ask') { myAsks.join = null; stopAll(); say('You need a yes from the host first. Press Ask to join.', true); paint(); $('#stJoin').disabled = false; return; } say(e.code === 'full' ? 'The stream already has 4 guests.' : 'Could not join: ' + e.message, true); stopAll(); }
  $('#stJoin').disabled = false; paint(); preview(); people();
}
function stopAll(msg, keepYt) {
  musicPlayer?.stop();musicSent=false;
  if (ytS && !keepYt) { ytS.stop(); ytS = null; }
  role = null; clearInterval(beatT); if (peer) peer.end(); peer = null; prog.stop(); Object.keys(mids).forEach(k => delete mids[k]);
  voice.forEach(v => v.audio && v.audio.remove()); voice.clear(); if (msg) say(msg); paint(); preview(); people();
}
// VOICE = HEAR + OWN MIC (J 9:29am ET 20 Dec "if we turn voice chat on we can hear them, but we can mute ourselves"): the switch joins
// (Studio mic if one is picked, otherwise the browser's default mic) and you always hear the room; 🎙️/🔇 only controls your own mic,
// works before joining too (join muted) and never touches the stream mic.
const vMuted = () => !!(window.__vc && window.__vc.myMuted);
function vPaint() { const on = vIn(), b = $('#stVJoin'), m = vMuted(), hm = !!(window.__vc && window.__vc.hostMuted); if ($('#stVoiceSw')) $('#stVoiceSw').checked = on; b.textContent = on ? 'Leave the voice room' : 'Join site + Discord'; b.classList.toggle('on', on); { const h = $('#stVHJoin'); if (h) { h.textContent = on ? 'Leave voice' : 'Join voice'; h.classList.toggle('on', on); } }
  $('#stVMute').hidden = true; /* J 9:40am 20 Dec: one mute button only (🎙️ by the switch) */ $('#stVMute').disabled = hm; $('#stVMute').textContent = hm ? 'Muted by host' : m ? (on ? '🔇 Muted (listening) · Unmute' : '🔇 Join muted') : (on ? '🎙️ Mic on · Mute' : '🎙️ Join with mic on'); $('#stVMute').classList.toggle('bad', m);
  const k = $('#stVMic'); if (k) { k.textContent = m || hm ? '🔇' : '🎙️'; k.classList.toggle('off', m || hm); k.disabled = hm; k.setAttribute('aria-pressed', String(m)); k.title = m ? 'Your mic is muted: you still hear everyone. Click to talk.' : 'Your mic is on in voice. Click to mute (you still hear everyone).'; } }
async function vMicToggle() { const vc = window.__vc; if (vIn()) await vMute(); else if (vc) { vc.myMuted = !vc.myMuted; vc.ptt = vc.pttDown = false; } vPaint(); }
function paint() {
  const other = !role && lastLive; // someone else is live
  $('#stGo').textContent = role === 'lead' ? 'End stream' : role === 'guest' ? 'Leave the stream' : other ? 'Take over' : 'Go live';
  $('#stGo').classList.toggle('end', !!role); $('#stGo').classList.toggle('ghost', !!other);
  const elsewhere = other && (lastLive.hostUid === me || (lastLive.people || []).some(p => p.uid === me)); // this account is on the stream from another tab or computer
  $('#stJoin').hidden = !other || elsewhere;
  { const j = $('#stJoin'), a = mustAsk() && isStaff ? myAsks.join : 'ok'; j.textContent = !mustAsk() || !isStaff ? 'Go live on this stream' : a === 'ok' ? '▶ Go live' : a === 'wait' ? 'Waiting for a yes… (cancel)' : a === 'no' ? '✋ Ask again' : '✋ Ask to join'; j.classList.toggle('ws-wait', a === 'wait'); j.classList.toggle('ws-okgo', a === 'ok' && mustAsk()); } $('#stGo').hidden = (!isStaff && !role) || elsewhere || !!other;
  { const tl = document.querySelector('.st-toplive'); if (tl) tl.hidden = !!other || role === 'guest'; } /* J 12:57am ET 18 Dec "if someone is already hosting it should just have a join button" */ /* J 10:55pm ET 17 Dec: the Livestream switch top right is the Go live / End button */
  $('#stDot').classList.toggle('off', !role);
  const t = role ? Math.max(0, Math.floor((Date.now() - started) / 1000)) : 0, p = v => String(v).padStart(2, '0');
  $('#stState').textContent = role ? `${role === 'guest' ? 'ON STREAM' : 'LIVE'} ${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : 'OFFLINE';
  const ban = $('#stBan');
  ban.hidden = !(other || role === 'guest');
  ban.textContent = role === 'guest' ? `You're on ${lastLive ? lastLive.host + "'s" : 'the'} stream. They pick the scenes and where your camera goes. Share your screen and it becomes the big picture.`
    : elsewhere ? 'You\'re already on the stream in another Studio tab or on another computer. Use that one, or close it, wait a minute and reload this page to go live from here.'
    : other ? (!mustAsk() || !isStaff ? `${lastLive.host || 'Someone'} is live. Set up your camera, mic or screen, then press Go live on this stream.`
      : myAsks.join === 'ok' ? `${lastLive.host || 'The host'} said yes. Set up your camera and mic, then press Go live. To share a screen once you're on, ask again.`
      : myAsks.join === 'wait' ? `Waiting for ${lastLive.host || 'the host'} to say yes…` : myAsks.join === 'no' ? `${lastLive.host || 'The host'} said not right now. You can ask again.`
      : `${lastLive.host || 'Someone'} is live right now. Press Ask to join and they'll get an alert.`) : '';
  box.querySelectorAll('[data-sc]').forEach(b => { b.disabled = role === 'guest'; b.classList.toggle('on', b.dataset.sc === curScene()); });
  $('#stTitle').disabled = role === 'guest' && !isStaff;
  const ls = $('#stLiveSw'); if (ls) { ls.checked = !!role; ls.disabled = !isStaff && !role && !other; }
}

// "On stream": everyone's camera corner, hide, and whose screen is the big picture (the lead and the head admin can change it)
function people() {
  const wrap = $('#stPeople'), L = onAir() && lastLive ? withMe(lastLive) : null;
  wrap.hidden = !L;
  if (!L) return;
  const can = role === 'lead' || isHead, cams = Object.fromEntries((L.cams || []).map(c => [c.uid, c]));
  const dis = can ? '' : 'disabled', nm = Object.fromEntries((L.people || []).map(p => [p.uid, p.uid === me ? 'My' : p.name + "'s"]));
  const shares = []; (L.people || []).forEach(p => SCR_KEYS.forEach((k, i) => { if (p.tracks && p.tracks[k]) shares.push(i ? p.uid + '#' + (i + 1) : p.uid); }));
  const lbl = k => { const [u, n] = k.split('#'); return `${nm[u] || ''} screen ${n || 1}`; };
  $('#stPl').innerHTML = (shares.length > 1 && !['split', 'stack', 'grid', 'free'].includes(L.lay) ? `<div class="st-pin">Big picture: <button type="button" data-pin="" class="${!L.pin ? 'on' : ''}" ${dis}>Last to share</button>${shares.map(k => `<button type="button" data-pin="${esc(k)}" class="${L.pin === k ? 'on' : ''}" ${dis}>${esc(lbl(k))}</button>`).join('')}</div>` : '')
    + (L.people || []).map(p => { const c = cams[p.uid], t = p.tracks || {};
      return `<div class="st-prow" data-u="${esc(p.uid)}"><b>${esc(p.uid === me ? p.name + ' (you)' : p.name)}</b>${p.lead ? '<small class="lr-hostt">LEAD</small>' : ''}
        <span class="st-icons">${t.cam ? '📷' : ''}${t.mic ? '🎙️' : ''}${SCR_KEYS.filter(k => t[k]).length ? '🖥️×' + SCR_KEYS.filter(k => t[k]).length : ''}</span>
        <span class="st-icons"></span>
        ${(L.mutes || []).includes(p.uid) ? '<small class="st-mutedt">MUTED</small>' : ''}
        ${can && p.uid !== me && t.mic ? `<button type="button" class="st-ib st-mbtn ${(L.mutes || []).includes(p.uid) ? 'on' : ''}" data-mute title="Mute or unmute their mic for everyone watching">${(L.mutes || []).includes(p.uid) ? '🔇 Unmute' : '🔈 Mute'}</button>` : ''}
        ${can && !p.lead && p.uid !== me ? '<button type="button" class="st-ib" data-kick>Remove</button>' : ''}</div>`; }).join('');
  if (!can) return;
  const act = async body => { try { const r = await api('layout', body); lastLive = r.live; preview(); people(); } catch (e) { say(e.message, true); } };
  $('#stPl').querySelectorAll('[data-pin]').forEach(b => b.onclick = () => act({ pin: b.dataset.pin || null }));
    $('#stPl').querySelectorAll('[data-cn]').forEach(b => b.onclick = () => act({ cam: { uid: b.closest('[data-u]').dataset.u, corner: b.dataset.cn, show: true } }));
  $('#stPl').querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const u = b.closest('[data-u]').dataset.u, c = cams[u]; act({ cam: { uid: u, show: !(c && c.show) } }); });
  $('#stPl').querySelectorAll('[data-mute]').forEach(b => b.onclick = () => { const u = b.closest('[data-u]').dataset.u; act({ mute: { uid: u, on: !(L.mutes || []).includes(u) } }); });
  $('#stPl').querySelectorAll('[data-kick]').forEach(b => b.onclick = async () => { if (!confirm('Take them off the stream?')) return; try { const r = await api('guest_kick', { uid: b.closest('[data-u]').dataset.u }); lastLive = r.live; preview(); people(); } catch (e) { say(e.message, true); } });
}

// asks: my own answers + an alert box for the lead / head admin
function askSync(r) {
  const was = { ...myAsks }; myAsks = r.myAsks || {};
  if (was.join === 'wait' && myAsks.join === 'ok') { say(`${lastLive ? lastLive.host : 'The host'} said yes! Set up your camera, then press Go live.`); ding(); }
  if (was.join === 'wait' && myAsks.join === 'no') say(`${lastLive ? lastLive.host : 'The host'} said not right now.`, true);
  if (was.screen === 'wait' && myAsks.screen === 'ok') { say('Yes to your screen: press Share to show it.'); ding(); }
  if (was.screen === 'wait' && myAsks.screen === 'no') say('The host said no to your screen for now.', true);
  asksNow = r.asks || []; askPaint(); }
function ding() { try { const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5); o.start(); o.frequency.setValueAtTime(1320, c.currentTime + 0.18); o.stop(c.currentTime + 0.55); setTimeout(() => c.close(), 800); } catch { /* no sound */ } }
function askPaint() { let el = $('#stAsks'); if (!el) { el = document.createElement('div'); el.id = 'stAsks'; el.className = 'st-asks'; document.body.append(el); }
  const list = asksNow.filter(a => a.uid !== me); el.hidden = !list.length;
  let fresh = false; for (const a of list) { const k = a.uid + a.kind + a.at; if (!asksSeen.has(k)) { asksSeen.add(k); fresh = true; } } if (fresh) ding();
  el.innerHTML = list.map(a => `<div class="st-ask" data-u="${esc(a.uid)}" data-k="${a.kind}"><span>${a.kind === 'join' ? '✋' : '🖥'}</span><p><b>${esc(a.name || 'Someone')}</b> ${a.kind === 'join' ? 'asks to join the stream' : 'asks to share their screen'}</p><button type="button" class="btn sm" data-ok="1">Yes</button><button type="button" class="btn ghost sm" data-ok="0">Not now</button></div>`).join('');
  el.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => { const d = b.closest('.st-ask'); b.disabled = true;
    try { await api('ask_answer', { uid: d.dataset.u, kind: d.dataset.k, ok: b.dataset.ok === '1' }); asksNow = asksNow.filter(a => !(a.uid === d.dataset.u && a.kind === d.dataset.k)); askPaint(); } catch (e) { say(e.message, true); b.disabled = false; } }); }
// ONE SHARED STUDIO: take in what another host changed on the desk (scene, title, layout, vertical looks), send up my own vertical look changes, show who is here
let ptrDown = false; addEventListener('pointerdown', () => { ptrDown = true; }, true); addEventListener('pointerup', () => { ptrDown = false; }, true); addEventListener('pointercancel', () => { ptrDown = false; }, true);
function deskSync(r) {
  const who = (r.studio || []), sg = JSON.stringify(who); if (sg !== JSON.stringify(studioNow)) { studioNow = who; let el = $('#stWho'); if (!el) { el = document.createElement('span'); el.id = 'stWho'; el.className = 'st-who'; const k = box.querySelector('.st-kpiw'); if (k) k.before(el); }
    if (el) { const others = who.filter(p => p.uid !== me); el.hidden = !others.length; el.title = 'Also in the Studio right now. You all work on the same Studio.'; el.innerHTML = '<i></i>' + others.map(p => `<b>${esc(p.name || 'Someone')}</b>`).join(''); } }
  const dk = r.desk; let vch = false;
  if (dk && dk.v && dk.v > deskV) { const mine = dk.cid === CID, first = !deskV; deskV = dk.v;
    if (!mine) {
      if (dk.scene && dk.scene !== scene && role !== 'guest') { scene = dk.scene; box.querySelectorAll('[data-sc]').forEach(b => b.classList.toggle('on', b.dataset.sc === scene)); applyMute(); if (!first && dk.name) say(`${dk.name} changed the scene.`); }
      const t = $('#stTitle'); if (typeof dk.title === 'string' && dk.title && t && document.activeElement !== t && t.value !== dk.title) t.value = dk.title;
      if (!lastLive) { if (dk.lay && dk.lay !== layPref) { layPref = dk.lay; try { localStorage.setItem('oneind_studio_lay', layPref); } catch { /* */ } }
        if (!ptrDown && dk.crop && JSON.stringify(dk.crop) !== JSON.stringify(cropPref) && !$('#stCropD')) { cropPref = dk.crop; try { localStorage.setItem('oneind_studio_crop', JSON.stringify(cropPref)); } catch { /* */ } }
        if ('pin' in dk && (dk.pin || null) !== pinPref) { pinPref = dk.pin || null; try { localStorage.setItem('oneind_studio_pin', pinPref || ''); } catch { /* */ } }
        if (!ptrDown && dk.ord && JSON.stringify(dk.ord) !== JSON.stringify(ordPref || [])) { ordPref = dk.ord.length ? dk.ord : null; try { localStorage.setItem('oneind_studio_ord', JSON.stringify(ordPref)); } catch { /* */ } }
        if (!ptrDown && dk.frac && JSON.stringify(dk.frac) !== JSON.stringify(fracPref || {})) { fracPref = Object.keys(dk.frac).length ? dk.frac : null; try { localStorage.setItem('oneind_studio_frac', JSON.stringify(fracPref)); } catch { /* */ } }
        if (dk.spos && JSON.stringify(dk.spos) !== JSON.stringify(spPref) && !ptrDown) { spPref = dk.spos; try { localStorage.setItem('oneind_studio_spos', JSON.stringify(spPref)); } catch { /* */ } } }
      if (dk.cams && !ptrDown) { deskCams = { ...dk.cams }; const mc = dk.cams[me]; if (mc && JSON.stringify({ ...myCam(), ...mc }) !== JSON.stringify(myCam())) { camPref = { ...camPref, ...mc }; try { localStorage.setItem('oneind_studio_cam', JSON.stringify(camPref)); } catch { /* */ } } }
      if (dk.vert && !ptrDown) for (const p of SOCP) { const t2 = dk.vert[p]; let cur = ''; try { cur = localStorage.getItem('oneind_vert_' + p) || ''; } catch { /* */ } if (t2 && t2 !== cur && cur === (vertSeen[p] ?? cur)) { try { saveOpts(p, JSON.parse(t2)); vertSeen[p] = localStorage.getItem('oneind_vert_' + p) || t2; vch = true; } catch { /* */ } } }
      preview(); if (vch && $('#stVert') && !$('#stVert').querySelector(':focus')) { try { $('#stVert').dataset.p = ''; vertPaint(); } catch { /* */ } }
    } }
  const up = {}; for (const p of SOCP) { let cur = ''; try { cur = localStorage.getItem('oneind_vert_' + p) || ''; } catch { /* */ } if (!(p in vertSeen)) vertSeen[p] = cur; else if (cur !== vertSeen[p] && !ptrDown) { vertSeen[p] = cur; if (cur) up[p] = cur; } }
  if (Object.keys(up).length) deskPost({ vert: up });
}
// every 3s: the stream's state (who's on, layout), plus the voice room: hear the members, mute or kick them
// NEW VIEWER NOTE (J 10:48am ET 21 Dec "a little notification for the stream host when someone starts viewing the stream"): while you are on the
// stream, a small card pops up bottom-left for each person who starts watching. The people already watching when you open it are not announced.
let vwSeen = null, vwSid = 0, vwT = 0;
const vwNote = v => { let w = $('#stVwN'); if (!w) { w = document.createElement('div'); w.id = 'stVwN'; w.className = 'st-vwn'; document.body.append(w); }
  const c = document.createElement('div'); c.className = 'st-vwc'; c.innerHTML = `${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : '<i>👤</i>'}<span><b>${esc(v.name || 'Member')}</b> started watching</span>`; w.append(c);
  while (w.children.length > 4) w.firstChild.remove(); setTimeout(() => { c.classList.add('out'); setTimeout(() => c.remove(), 400); }, 6000); };
async function vwPoll() { if (!live() || !lastLive) { vwSeen = null; return; } const now = Date.now(); if (now - vwT < 8000) return; vwT = now;
  try { const r = await (await fetch('/api/rtc?viewers=1', { credentials: 'same-origin' })).json(), v = (r.viewers || []).filter(x => x.uid !== me), sid = lastLive.started || 0;
    if (!vwSeen || sid !== vwSid) { vwSeen = new Set(v.map(x => x.uid)); vwSid = sid; return; }
    v.forEach(x => { if (!vwSeen.has(x.uid)) { vwSeen.add(x.uid); vwNote(x); } }); } catch { /* next time */ } }
async function poll() { vwPoll();
  const r = await state('?studio=1').catch(()=>null); if (!r || r.error) {if(studioAdmin)$('#stKpi').textContent='Site  —';return;}
  const sig = L => JSON.stringify(L && [L.people, L.cams, L.main, L.pin, L.scene, L.split, L.screens]), was = sig(lastLive);
  lastLive = r.live || null; askSync(r);
  if (isStaff) { deskSync(r); if (watching() && wpeer && wBack) dropWatch(); backSync(r); if (watching() && !wpeer) { wpeer = new Peer(); wpeer.onstate = st => { if (st === 'failed') dropWatch(); }; preview(); } else if (!lastLive && wpeer && !wBack) { dropWatch(); preview(); } else if (watching() && was !== sig(lastLive)) { preview(); people(); } }
  if (r.ov && JSON.stringify(r.ov) !== JSON.stringify(ovNow)) { const au = JSON.stringify((ovNow || {}).auto || []) !== JSON.stringify(r.ov.auto || []); ovNow = r.ov; if (isStaff) { ovBox(); if (au) autoBox(); } preview(); }
  if(studioAdmin){const k=$('#stKpi');k.hidden=false;k.textContent='Site  '+(r.live?(r.watching??'—'):0);k.disabled=!r.live;}
  if (role === 'lead' && lastLive && lastLive.hostUid !== me) { stopAll('Someone else took over the stream.'); return; }
  if (role === 'guest' && !lastLive) { stopAll('The stream ended.'); return; }
  if (role === 'guest' && !(lastLive.people || []).some(p => p.uid === me)) { stopAll('The lead took you off the stream.'); return; }
  if (role && was !== sig(lastLive)) { preview(); people(); applyMute(); }
  paint();
  if (r.ytm && !ytMeta.loaded) { ytMeta = { ...r.ytm, loaded: 1 }; const t = $('#stYmT'), dd = $('#stYmD'); if (t && !t.dataset.edited) t.value = r.ytm.title || todaysYTTitle(); if (dd && !dd.value) dd.value = r.ytm.description || ''; }
  const list = (r.voice || []).filter(v => !v.me); vsNow = r.vs || vsNow; voiceNow = list;
  if ($('#stVsAll')) $('#stVsAll').checked = !!vsNow.all;
  $('#stVn').textContent = String(list.length); $('#stVn').classList.toggle('on', list.length > 0);
  const el = $('#stVoice');
  if (!list.length) { el.innerHTML = ''; }
  else { const inv = new Set(r.invites || []), onS = new Set(((lastLive && lastLive.people) || []).map(p => p.uid)), can = isStaff && (role === 'lead' || isHead) && lastLive;
    el.innerHTML = list.map(v => `<div class="st-vrow" data-u="${esc(v.uid)}"><span class="lr-av">${v.avatar ? `<img src="${esc(v.avatar)}" alt="">` : esc(v.name[0] || '?')}</span><b>${esc(v.name)}</b>${v.host ? '<small class="lr-hostt">HOST</small>' : ''}${v.muted ? '<small>muted</small>' : ''}${v.hostMuted ? '<small class="bad">muted by host</small>' : ''}
      ${can && !v.host && !onS.has(v.uid) ? `<button type="button" class="btn ghost sm" data-m="${inv.has(v.uid) ? 'uninvite' : 'invite'}" title="${inv.has(v.uid) ? 'Cancel the invite' : 'Let them join the stream with camera, mic or screen'}">${inv.has(v.uid) ? 'Invited ✕' : '🎥 Put on stream'}</button>` : ''}
<i class="st-vtalk" title="Talking">🔊</i>
      <button type="button" class="btn ghost sm st-vhear${hearOff.has(v.uid) ? '' : ' on'}" data-hear title="Hear them in the Studio (only you, on this computer)">🎧 ${hearOff.has(v.uid) ? 'Not hearing' : 'We hear'}</button>
      ${isStaff ? `<button type="button" class="btn ghost sm st-vson${vsNow.all || vsNow.on.includes(v.uid) ? ' on' : ''}" data-vs="${vsNow.on.includes(v.uid) ? '0' : '1'}"${vsNow.all ? ' disabled title="Everyone is on stream. Turn off All on stream to pick people."' : ' title="Put this person in the stream sound (YouTube and the recording)"'}>📡 ${vsNow.all || vsNow.on.includes(v.uid) ? 'On stream' : 'Off stream'}</button>` : ''}
      ${isStaff ? `<button type="button" class="btn ghost sm" data-m="${v.hostMuted ? 'unmute' : 'mute'}">${v.hostMuted ? 'Unmute' : 'Mute'}</button><button type="button" class="btn ghost sm" data-m="kick">Kick</button>` : ''}</div>`).join(''); }
  el.querySelectorAll('[data-hear]').forEach(b => b.onclick = () => { const u = b.closest('[data-u]').dataset.u; if (hearOff.has(u)) hearOff.delete(u); else hearOff.add(u); hearSave(); hearApply(); poll(); });
  el.querySelectorAll('[data-vs]').forEach(b => b.onclick = async () => { const u = b.closest('[data-u]').dataset.u; try { vsNow = (await api('voice_stream', { uid: u, on: b.dataset.vs === '1' })).vs; } catch (e) { say(e.message, true); } poll(); });
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = async () => { const u = b.closest('[data-u]').dataset.u, m = b.dataset.m; if (m === 'kick' && !confirm('Kick them from the voice room for an hour?')) return;
    if (m === 'invite' || m === 'uninvite') await api(m, { uid: u }).then(() => say(m === 'invite' ? 'Invited. They get a link to the Studio in their voice room panel.' : '')).catch(e => say(e.message, true));
    else await api('mod', { uid: u, act: m }).catch(e => say(e.message, true)); poll(); });
  vPaint();
  hearApply();
  if (!live() || !peer || vIn()) { if (vIn() && voice.size) { voice.forEach(v => { v.audio && v.audio.remove(); if (v.mid && peer) peer.close([v.mid]); }); voice.clear(); } return; } /* in the voice room, it plays them already */
  // play new voices, drop the ones that left
  const want = new Map(list.map(v => [v.uid, v]));
  for (const [u, v] of voice) if (!want.has(u) || want.get(u).track !== v.track) { v.audio && v.audio.remove(); if (v.mid) peer.close([v.mid]); voice.delete(u); }
  const add = list.filter(v => !voice.has(v.uid) && v.sess && v.track);
  if (add.length) { add.forEach(v => voice.set(v.uid, { track: v.track }));
    const got = await peer.pull(add.map(v => ({ session: v.sess, name: v.track }))).catch(() => []);
    got.forEach(g => { const v = add.find(x => x.track === g.name); if (!v || !g.track) return; const a = new Audio(); a.autoplay = true; a.srcObject = new MediaStream([g.track]); document.body.append(a); a.play().catch(() => {}); voice.set(v.uid, { track: v.track, mid: g.mid, audio: a, lvl: meter(a.srcObject) }); }); }
  hearApply();
}

// ---- SEND TO YOUTUBE (J 8:38pm ET 17 Dec "i want a send to youtube"): assets/ytsend.js, functions/api/ytpush.js ----
let ytHas = false, ytWant = false, ytS = null, ytSt = { status: 'off', msg: '' }, ytEdit = false;
// VOICE ON STREAM (J 12:53am ET 18 Dec): the voices put on the stream go into the YouTube / recording mix too
let vsNow = { all: false, on: [] }, voiceNow = [];
// YOUTUBE VIEWERS (J 1:43am ET 18 Dec): next to "watching", from YouTube every 30 seconds while we're live

// WE HEAR THEM (J 12:55am ET 18 Dec "toggle for us to hear them but another toggle for the stream to hear"): only this computer, saved in the browser
const hearOff = new Set((() => { try { return JSON.parse(localStorage.getItem('oneind_studio_hear') || '[]'); } catch { return []; } })());
const hearSave = () => { try { localStorage.setItem('oneind_studio_hear', JSON.stringify([...hearOff])); } catch { /* private */ } };
const vAudio = u => { const x = voice.get(u) || (window.__vc && window.__vc.voice.get(u)); return x || null; };
const hearApply = () => voiceNow.forEach(v => { const x = vAudio(v.uid); if (x && x.audio) x.audio.muted = !!v.hostMuted || hearOff.has(v.uid); });
const vsTracks = () => voiceNow.filter(v => (vsNow.all || vsNow.on.includes(v.uid)) && !v.hostMuted && !v.muted).map(v => { const x = voice.get(v.uid) || (window.__vc && window.__vc.voice.get(v.uid)); return x && x.audio && x.audio.srcObject && x.audio.srcObject.getAudioTracks()[0]; });
const ytTracks = () => [S.mic, S.sys, S.music, ...[...prog.audio.entries()].filter(([k]) => !prog.hushed(k)).map(([, a]) => a && a.srcObject && a.srcObject.getAudioTracks()[0]), ...vsTracks()].filter(Boolean);
async function ytGo() {
  if (ytS || role !== 'lead') return;
  const sp = await ytSupport(); if (!sp.ok) { ytWant = false; ytSt = { status: 'error', msg: sp.why }; ytPaint(); return; }
  if(ytS||!ytWant||role!=='lead')return;
  let scheduled=false;const flight=++ytFlight;
  ytS = ytStart({ box: $('#stStage'), tracks: ytTracks, on: st => { if(flight!==ytFlight)return;ytSt = st;
      if(!scheduled&&st.status==='live'&&!st.msg){scheduled=true;setTimeout(()=>{if(flight===ytFlight&&role==='lead'&&ytS&&ytWant&&ytMetaPush&&$('#stYmT')?.value.trim())ytMetaSave(true)},20000)}
      if (st.status === 'off' || st.status === 'error') { ytS = null; if (st.status === 'error') ytWant = false; } ytPaint(); } });
  ytPaint();
}
let ytFlight=0;
// PUSH OUT SELECTION (J 12:47pm ET 20 Dec "a toggle on/off to go live ... in the top right a select for which ones you want to go live with"):
// one switch per place, saved in this browser. Go live sends to every place that's on; flipping one while live starts or stops just that one.
// J 3:29pm ET 20 Dec "default that you manually have to turn all the other ones on so default them off": every place starts OFF each time the Studio opens.
const PUSH = { yt: false, yv: false, tt: false, ig: false };
let pushOnly = false, siteOn = true; /* Members (site) switch: on every time the Studio opens (J 3:39pm ET 20 Dec) */
const PNAME = { yt: 'YouTube', yv: 'YouTube vertical', tt: 'TikTok', ig: 'Instagram' };
// YOUTUBE VERTICAL (J 3:08pm ET 20 Dec "Yes please do it"): a second YouTube stream with its own key that gets the 9:16 look, so YouTube shows it in the Shorts feed.
const ALLP = ['yt', 'yv', 'tt', 'ig'], SOCP = ['yv', 'tt', 'ig'], PIC = { yt: '▶', yv: '▶', tt: '♪', ig: '◎' };
const pushHas = p => p === 'yt' ? ytHas : SOC[p].has;
const pushNames = () => ALLP.filter(p => PUSH[p] && pushHas(p)).map(p => PNAME[p]).join(', ');
function pushSet(p, on) { PUSH[p] = !!on; try { localStorage.setItem('oneind_studio_push', JSON.stringify(PUSH)); } catch { /* */ }
  if (p === 'yt') { if (on) { ytWant = true; ytSt = { status: 'off', msg: '' }; if (role === 'lead') ytGo(); } else ytStop(); ytPaint(); }
  else { if (on) { if (role === 'lead') { SOC[p].st = { status: 'off', msg: '' }; socGo(p); } } else socStop(p); socPaint(); }
  pushTop(); }
const pushOn = p => p === 'yt' ? !!(ytS || ytWant || (PUSH.yt && !role)) : !!(SOC[p].s || PUSH[p]);
function pushTop() { const b = $('#stPushB'), pop = $('#stPushPop'); if (!b) return;
  const live = ALLP.filter(p => p === 'yt' ? ytS : SOC[p].s).length, n = pushNames();
  b.innerHTML = `<span>📡</span><b>${esc([siteOn ? 'Members' : '', n].filter(Boolean).join(', ') || 'Nowhere yet')}</b><i>▾</i>`; b.classList.toggle('on', live > 0);
  // J 2:33pm ET 20 Dec "i want the time settings here": the schedule's start / end times live in this drop-down too (same settings as Push out live)
  // J 3:43pm ET 20 Dec "move the go live to the bottom of that bump out box": before going live the Go live button lives at the bottom of this box; once live, End stream is back in the top bar
  const go = $('#stGo'); if (role) go.style.removeProperty('display'); else go.style.setProperty('display', 'none', 'important');
  if (pop.hidden) { pop.dataset.sig = ''; return; }
  // J 3:28pm ET 20 Dec "every time i input times here the screen glitches and then everything erases": this used to redraw every 2s, which
  // closed the time picker and wiped a half-typed time. Now it only redraws when a switch or a key actually changed, never for a time.
  const sig = JSON.stringify([go.textContent, go.hidden, go.disabled, siteOn, sched.on, ALLP.map(p => [pushHas(p), !!PUSH[p]]), !!autoStop.card]);
  if (pop.dataset.sig === sig) { schMsg(); return; } pop.dataset.sig = sig;
  const on = sched.on, tm = p => { const r = sched.rows[p] || {}; return on ? `<div class="st-pptm"><input type="time" data-sp="${p}" data-sk="s" value="${r.s || ''}" aria-label="${SCH_N[p]} start"><span>to</span><input type="time" data-sp="${p}" data-sk="e" value="${r.e || ''}" aria-label="${SCH_N[p]} end"></div>` : ''; };
  pop.innerHTML = `<p class="st-pph">Go live on</p><div class="st-ppi"><label class="st-ppr"><span class="st-dic site">●</span><b>Members (site)</b><span class="st-sw"><input type="checkbox" id="stPpSite"${siteOn ? ' checked' : ''}><i></i></span></label>${tm('site')}</div>`
    + ALLP.map(p => `<div class="st-ppi"><label class="st-ppr${pushHas(p) ? '' : ' off'}"><span class="st-dic ${p}">${PIC[p]}</span><b>${PNAME[p]}</b>${pushHas(p) ? `<span class="st-sw"><input type="checkbox" data-pp=""${p}"${PUSH[p] ? ' checked' : ''}><i></i></span>` : '<button type="button" class="st-ppset">Set up</button>'}</label>${p === 'yt' && pushHas(p) ? `<div class="st-pptt"><button type="button" class="st-pptl" title="Set the YouTube title to today's title">↻ Reset title</button><b id="stPpTt" class="st-ppok" title="The title is set for today"${((($('#stYmT') && $('#stYmT').value) || ytMeta.title || '') === todaysYTTitle()) ? '' : ' hidden'}>✓</b></div>` : ''}${pushHas(p) ? tm(p) : ''}</div>`).join('')
    + `<label class="st-ppr st-ppsch"><span>🎬</span><b>Play the ending when it stops</b><span class="st-sw"><input type="checkbox" id="stPpEnd"${autoStop.card ? ' checked' : ''}><i></i></span></label>`
    + `<label class="st-ppr"><span>⏰</span><b>Start and stop on a schedule</b><span class="st-sw"><input type="checkbox" id="stPpSch"${on ? ' checked' : ''}><i></i></span></label>`
    + (on ? `<p class="note st-ppnx" id="stPpMsg"></p><p class="note">New York time. Empty box = by hand. Ending Members ends the whole stream. Keep the Studio open.</p>` : '<p class="note">Turn on each place you want before you go live.</p>');
  if (!go.hidden) { const g = document.createElement('button'); g.type = 'button'; g.id = 'stPpGo'; g.className = 'btn st-ppgo' + (role ? ' end' : ''); g.textContent = role ? go.textContent : '▶ ' + go.textContent; g.disabled = go.disabled; g.onclick = () => { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); go.click(); }; pop.append(g); }
  pop.querySelectorAll('[data-pp]').forEach(i => i.onchange = () => pushSet(i.dataset.pp, i.checked));
  $('#stPpSite').onchange = e => { siteOn = e.target.checked; if (role === 'lead') api('scene', { hidden: !siteOn }).catch(x => say(x.message, true)); say(siteOn ? '' : role === 'lead' ? 'Members on the site no longer see the stream. It still goes out to the other places that are on.' : 'Members on the site will not see this stream. Turn it back on any time.'); pushTop(); };
  { const tl = pop.querySelector('.st-pptl'); if (tl) tl.onclick = e => { e.preventDefault(); e.stopPropagation(); if (!$('#stYmT')) return say('Open Push out live once, then try again.', true); const t = newYTTitle(); ytMetaSave(!!ytS); const sp = $('#stPpTt'); if (sp) sp.hidden = false; }; } /* no banner message, the check mark is enough (J 3:36pm ET 20 Dec) */
  pop.querySelectorAll('[data-sp]').forEach(i => i.oninput = i.onchange = () => { const r = sched.rows[i.dataset.sp] = sched.rows[i.dataset.sp] || {}; r[i.dataset.sk] = i.value; delete schDone[i.dataset.sp + i.dataset.sk]; schSave(); schPaint(); schMsg(); });
  // J 2:50pm ET 20 Dec "have a check where you want to play your ending or not": same setting as Auto stop's end card checkbox
  $('#stPpEnd').onchange = e => { autoStop = { ...autoStop, card: e.target.checked }; try { localStorage.setItem(AS_K, JSON.stringify(autoStop)); } catch { /* */ } const c = $('#stAsC'); if (c) { c.checked = e.target.checked; const cm = $('#stAsCm'); if (cm) cm.disabled = !e.target.checked; } asPaint(); ytPaint(); };
  $('#stPpSch').onchange = e => { sched.on = e.target.checked; schPrev = {}; schSave(); schPaint(); schTick(); pushTop(); };
  schMsg();
  pop.querySelectorAll('.st-ppset').forEach(x => x.onclick = () => { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); const l = [...document.querySelectorAll('button')].find(y => y.textContent.trim() === 'Push out live'); if (l) l.click(); }); }
let pushReady = false; function pushInit() { const b = $('#stPushB'), pop = $('#stPushPop'); if (!b || pushReady) return; pushReady = true; pushTop();
  b.onclick = e => { e.stopPropagation(); pop.hidden = !pop.hidden; b.setAttribute('aria-expanded', String(!pop.hidden)); pushTop(); };
  document.addEventListener('click', e => { if (!pop.hidden && !e.target.closest('.st-pushw')) { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); } }); setInterval(pushTop, 2000); }
// ---- SEND TO TIKTOK + INSTAGRAM (J 11:42 / 11:46am ET 20 Dec): assets/ttsend.js (vertical 1080x1920, RTMP over a WebSocket), functions/api/ttrelay.js ----
const SOC = { yv: { name: 'YouTube vertical', where: 'YouTube Studio, Go live, Stream: make a NEW stream key just for the vertical (Stream key menu, Create new stream key)', has: false, s: null, st: { status: 'off', msg: '' }, edit: false },
  tt: { name: 'TikTok', where: 'TikTok LIVE Producer (livecenter.tiktok.com/producer)', has: false, s: null, st: { status: 'off', msg: '' }, edit: false },
  ig: { name: 'Instagram', where: 'Instagram on a computer: Create, then Live video, then Streaming software', has: false, s: null, st: { status: 'off', msg: '' }, edit: false } };
async function socGo(p) { const x = SOC[p]; if (x.s || role !== 'lead') return;
  const sp = await socSupport(); if (!sp.ok) { x.st = { status: 'error', msg: sp.why }; socPaint(); return; }
  x.s = socStart({ box: $('#stStage'), tracks: ytTracks, p, cam: vertCam, scr: vertScrOf(() => p), on: st => { x.st = st; if (st.status === 'off' || st.status === 'error') x.s = null; socPaint(); } }); socPaint(); }
function socStop(p) { const x = SOC[p]; if (x.s) x.s.stop(); x.s = null; socPaint(); }
let socRole = null; setInterval(() => { SOCP.forEach(p => { if (SOC[p].s && role !== 'lead') socStop(p); }); if (socRole !== role) { socRole = role; socPaint(); } }, 2000); /* the stream ended: stop sending */
// VERTICAL LOOK EDITOR (J 12:45pm ET 20 Dec "show the tik and insta format so we can customize it separately"): live 9:16 preview,
// its own settings for TikTok and Instagram (saved in this browser, used by Send to TikTok / Instagram even while sending).
let vertP = 'tt', vertLoop = 0;
// The vertical's camera box shows EVERY camera on the stream / in the Studio, in the same order for everybody (J 4:16-4:19pm ET 20 Dec). Alone = my own camera.
const vertCam = () => { try { const L = lastLive && (role || wpeer) ? lastLive : (!lastLive && wBack && roomOthers() ? roomL() : null); if (!L) return S.cam;
  const us = (L.people || []).filter(p => p.uid === me ? !!S.cam : !!(p.tracks && p.tracks.cam)).map(p => p.uid).sort();
  const out = us.map(u => { if (u === me) return S.cam; const sh = prog && prog.shown.get(u + ':cam'); return sh && sh.track ? sh.track : null; }).filter(Boolean); return out.length ? out : S.cam; } catch { return S.cam; } };
// SCREENS ON THE VERTICAL (J 4:50pm ET 20 Dec): each app's look can name the shared screens it shows (o.scrs = share ids "uid" / "uid#2"), whoever shares them.
const vertShares = () => { const L = lastLive && (role || wpeer) ? withMe(lastLive) : (!lastLive && wBack && roomOthers() ? roomL() : { people: [{ uid: me, name: 'You', tracks: {} }] }), out = [];
  (L.people || []).forEach(p => SCR_KEYS.forEach((k, i) => { if (p.uid === me ? S[k] : (p.tracks && p.tracks[k])) out.push({ id: i ? p.uid + '#' + (i + 1) : p.uid, name: (p.uid === me ? 'You' : p.name || 'Guest') + ' · Screen ' + (i + 1) }); })); return out; };
// none ticked + the vertical has its own camera box + the main stream is the 2x2 with cameras: every shared screen becomes its own piece, so the
// camera is not there twice (J 5:03pm ET 20 Dec "i dont want the redundant camera")
const ordNow = () => ordLocal || (lastLive && onAir() ? (lastLive.layout || {}).ord : ordPref) || null;
const saveOrd = async keys => { if (!onAir() || !lastLive) { ordPref = keys; try { localStorage.setItem('oneind_studio_ord', JSON.stringify(ordPref)); } catch { /* */ } preview(); if (!lastLive) deskPost({ ord: ordPref }); return; }
  ordLocal = keys; preview(); try { lastLive = (await api('layout', { ord: keys })).live; } catch (e) { say(e.message, true); } ordLocal = null; preview(); };
const vertScrOf = gp => () => { try { const q = loadOpts(gp()); let ids = q.scrs; if (!Array.isArray(ids) || !ids.length) { ids = ordSort(vertShares().map(x => x.id), ordNow(), ordKey); const own = q.layout === 'cam' || (q.layout === 'custom' && q.showCam !== false && !!(q.boxes && q.boxes.cam)); /* two or more screens shared (yours and his) = one box each, by itself (J 5:18pm ET 20 Dec) */ if (ids.length < 2 && !(ids.length && own && document.querySelector('#stStage .lr-scrs.tiles'))) return null; }
  const t = ids.map(id => { const u = String(id).split('#')[0], k = scrKey(id); let tr; if (u === me) tr = S[k]; else { const sh = prog && prog.shown.get(u + ':' + k); tr = sh && sh.track; } if (tr) { try { tr._sid = id; } catch { /* */ } } return tr; }).filter(x => x && x.readyState === 'live'); return t.length ? t : null; } catch { return null; } };
const vertExtra = () => { const out = new Set(); SOCP.forEach(p => { const ids = loadOpts(p).scrs; if (Array.isArray(ids) && ids.length) ids.forEach(i => out.add(i)); else if (document.querySelector('.ws-monitor.vert-on') || SOCP.some(x => SOC[x] && SOC[x].s)) vertShares().forEach(x => out.add(x.id)); }); return [...out]; };
function vertPaint() {
  const el = $('#stVert'); if (!el || el.dataset.p === vertP) return; el.dataset.p = vertP;
  const o = loadOpts(vertP), nm = q => q === 'yv' ? 'YouTube' : q === 'tt' ? 'TikTok' : 'Instagram';
  el.innerHTML = `<div class="st-vert"><h4>Vertical look</h4><div class="hmseg sm st-vtab" role="tablist"><button type="button" data-v="yv" class="${vertP === 'yv' ? 'on' : ''}">YouTube</button><button type="button" data-v="tt" class="${vertP === 'tt' ? 'on' : ''}">TikTok</button><button type="button" data-v="ig" class="${vertP === 'ig' ? 'on' : ''}">Instagram</button></div>
    <div class="st-vgrid"><div class="st-vpw"><div class="st-vclip"><div class="st-vzoom"><canvas class="st-vprev" width="720" height="1280" aria-label="${nm(vertP)} preview" title="Drag a piece to move it. Scroll to zoom your screen in and out."></canvas><button type="button" class="st-vedit" hidden>✎ Edit</button></div><button type="button" class="st-vz1" hidden title="Back to the full view">100%</button></div><div class="st-vted" hidden></div><small class="st-vhint">Drag to move · scroll to zoom your screen · ✎ Edit for words and size</small></div><div class="st-vopts">
      <label>Layout <select data-o="layout"><option value="middle">Stream in the middle</option><option value="tall">Stream taller (cropped sides)</option><option value="cam">Stream + camera under it</option><option value="fill">Stream fills the screen</option><option value="custom">Custom (drag on the preview)</option></select></label>
      <label class="st-vck" data-cus><input type="checkbox" data-o="showCam"> Show camera</label>
      <label data-ht>Picture height <input type="range" data-o="y" min="0" max="1300" step="10"></label>
      <label>Zoom <input type="range" data-o="zoom" min="1" max="3" step="0.05"></label>
      <label>Left ↔ right <input type="range" data-o="cx" min="0" max="1" step="0.01"></label>
      <label>Up ↕ down <input type="range" data-o="cy" min="0" max="1" step="0.01"></label>
      <label data-cam>Camera up ↔ down <input type="range" data-o="camY" min="0" max="1" step="0.01"></label>
      <label>Top text <input type="text" data-o="head" maxlength="40"></label>
      <label class="st-vck"><input type="checkbox" data-o="live"> LIVE badge</label>
      <label>Bottom text <input type="text" data-o="foot" maxlength="40"></label>
      <label>Small text <input type="text" data-o="sub" maxlength="60"></label>
      <label>Background <select data-o="bg"><option value="blur">Blurred stream</option><option value="black">Black</option><option value="brand">Dark green</option></select></label>
      <label class="st-vck"><input type="checkbox" data-o="cards"> Own Be right back / Starting soon screens</label>
      <label class="st-vck"><input type="checkbox" data-o="banOn"> Show the banner and ticker on vertical</label>
      <label class="st-vck"><input type="checkbox" data-o="animOn"> Animations at full vertical size</label>
      <div class="st-vscr" id="stVScr"></div>
      <div class="st-vbtns"><button type="button" class="btn ghost sm" data-a="copy">Copy to the other apps</button><button type="button" class="btn ghost sm" data-a="reset">Reset</button></div></div></div></div>`;
  const set = () => el.querySelectorAll('[data-o]').forEach(i => { const v = o[i.dataset.o]; if (i.type === 'checkbox') i.checked = !!v; else i.value = v; });
  const camRow = () => { const L = o.layout; el.querySelector('[data-cam]').hidden = !(L === 'cam' || (L === 'custom' && o.showCam !== false)); el.querySelector('[data-cus]').hidden = L !== 'custom'; el.querySelector('[data-ht]').hidden = L === 'custom' || L === 'fill'; };
  set(); camRow();
  { const sb = el.querySelector('#stVScr'), mine = vertLoop + 1; const paintScr = () => { const sh = vertShares(), cur = Array.isArray(o.scrs) ? o.scrs : [];
      const html = sh.length ? '<b>Screens on vertical</b><small>None ticked = every shared screen gets its own box. Tick some to show only those.</small>' + sh.map(x => `<label class="st-vck"><input type="checkbox" data-scr="${esc(x.id)}" ${cur.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('') : '';
      if (sb.dataset.h === html) return; sb.dataset.h = html; sb.innerHTML = html;
      sb.querySelectorAll('[data-scr]').forEach(c => c.onchange = () => { const ids = [...sb.querySelectorAll('[data-scr]:checked')].map(x => x.dataset.scr); o.scrs = ids.length ? ids : null; saveOpts(vertP, o); Object.assign(o, loadOpts(vertP)); sb.dataset.h = ''; preview(); }); };
    paintScr(); const it = setInterval(() => { if (mine !== vertLoop || !sb.isConnected) { clearInterval(it); return; } paintScr(); }, 1500); }
  el.querySelectorAll('[data-o]').forEach(i => { i.oninput = i.onchange = () => { const k = i.dataset.o; o[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; saveOpts(vertP, o); Object.assign(o, loadOpts(vertP)); if (k === 'layout' && o.layout === 'custom') toCustom(); camRow(); }; });
  el.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { vertP = b.dataset.v; vertPaint(); });
  el.querySelector('[data-a="copy"]').onclick = () => { SOCP.filter(q => q !== vertP).forEach(q => saveOpts(q, JSON.parse(JSON.stringify(o)))); say('The other apps now use this look.'); };
  el.querySelector('[data-a="reset"]').onclick = () => { saveOpts(vertP, { ...VDEF }); Object.assign(o, loadOpts(vertP)); set(); camRow(); };
  // preview (about 8 frames a second, 25 while dragging) + DRAG EDITOR (J 1:05pm ET 20 Dec "customize the layout of the vertical"):
  // grab any piece (stream, camera, top text, LIVE badge, bottom text, small text) to move it; grab its bottom-right corner to resize.
  // The first drag switches the look to Custom, starting from where everything is now. Outlines show only here, never on stream.
  const pv = el.querySelector('.st-vprev'), pc = pv.getContext('2d'), paint = verticalPainter($('#stStage'), () => loadOpts(vertP), vertCam, vertScrOf(() => vertP)), my = ++vertLoop;
  const VW = 1080, VH = 1920, k = pv.width / VW, ORDER = ['ban', 'live', 'head', 'foot', 'sub', 'cam', 'stream'], TXT = new Set(['ban', 'live', 'head', 'foot', 'sub']);
  let sel = null, drag = null, lastT = 0;
  // CROP BOX ON THE MAIN STREAM (J 1:07pm ET 20 Dec): a faint 9:16-ish box over the Studio stream showing what the vertical's
  // stream window shows. Drag it to move (left/right, up/down), drag its corner to zoom. Only while the Vertical panel is open; never on stream.
  let crop = null, cdrag = null;
  // made when first needed: the Studio workspace may be built after this editor (the box never showed before, J 1:46pm ET 20 Dec)
  const getCrop = () => { if (crop && crop.isConnected) return crop; crop = $('#stVCrop'); const mv = document.querySelector('.ws-mview');
    if (!crop && mv) { crop = document.createElement('div'); crop.id = 'stVCrop'; crop.className = 'ws-vcrop'; crop.hidden = true; crop.innerHTML = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(h => `<i data-h="${h}"></i>`).join('') + '<b class="ws-vgrip" title="Drag to move the vertical box">✥</b>'; /* J 2:45pm ET 20 Dec: the box no longer blocks the banner / cameras underneath: only its handles and the middle grip take the mouse */ mv.append(crop); }
    if (crop) bindCrop(); return crop; };
  // the vertical's stream window, worked out from the settings (no painting needed, so the box works with the panel closed)
  const streamRectOf = q => { if (q.layout === 'custom' && q.boxes && q.boxes.stream) return q.boxes.stream; if (q.layout === 'fill') return { x: 0, y: 0, w: 1080, h: 1920 };
    return { x: 0, y: 0, w: 1080, h: Math.round(1080 * 9 / 16 * (q.layout === 'tall' ? 1.6 : 1)) }; };
  const placeCrop = () => { if (!getCrop()) return; const on = localStorage.getItem('oneind_studio_vbox') !== '0' && !!$('#stStage') && !!$('#stStage').offsetParent, st = $('#stStage'), r = streamRectOf(o), f = on && r && cropFrac(o, r);
    crop.hidden = !f; if (!f || !st) return; const sb = st.getBoundingClientRect(), mb = crop.parentElement.getBoundingClientRect();
    Object.assign(crop.style, { left: (sb.left - mb.left + f.x * sb.width) + 'px', top: (sb.top - mb.top + f.y * sb.height) + 'px', width: f.w * sb.width + 'px', height: f.h * sb.height + 'px' });
    crop._f = f; crop._sb = sb; };
  function bindCrop() {
    crop.onpointerdown = e => { if (!crop._f) return; e.preventDefault(); crop.setPointerCapture(e.pointerId); cdrag = { x: e.clientX, y: e.clientY, f: { ...crop._f }, sb: crop._sb, size: (e.target.dataset && e.target.dataset.h) || '', z: Math.max(1, +o.zoom || 1) }; crop.classList.add('drag'); };
    crop.onpointermove = e => { if (!cdrag) return; const d = cdrag, dx = (e.clientX - d.x) / d.sb.width, dy = (e.clientY - d.y) / d.sb.height;
      if (d.size) { const ed = d.size, f = d.f; // any side or corner: zoom, with the opposite side staying put
        let nw = ed.includes('e') ? f.w + dx : ed.includes('w') ? f.w - dx : f.w;
        const byY = (f.h + (ed.includes('s') ? dy : ed.includes('n') ? -dy : 0)) * f.w / f.h; if (/[ns]/.test(ed) && (!/[ew]/.test(ed) || Math.abs(byY - f.w) > Math.abs(nw - f.w))) nw = byY;
        const z = Math.max(1, Math.min(4, f.base.fw / Math.max(0.02, nw))), w = f.base.fw / z, h = f.base.fh / z;
        const x = ed.includes('w') ? f.x + f.w - w : ed.includes('e') ? f.x : f.x + (f.w - w) / 2, y = ed.includes('n') ? f.y + f.h - h : ed.includes('s') ? f.y : f.y + (f.h - h) / 2;
        o.zoom = Math.round(z * 100) / 100; o.cx = Math.round(Math.max(w / 2, Math.min(1 - w / 2, x + w / 2)) * 1000) / 1000; o.cy = Math.round(Math.max(h / 2, Math.min(1 - h / 2, y + h / 2)) * 1000) / 1000; }
      else { const w = d.f.w, h = d.f.h; o.cx = Math.round(Math.max(w / 2, Math.min(1 - w / 2, d.f.x + w / 2 + dx)) * 1000) / 1000; o.cy = Math.round(Math.max(h / 2, Math.min(1 - h / 2, d.f.y + h / 2 + dy)) * 1000) / 1000; }
      saveOpts(vertP, o); placeCrop(); };
    crop.onpointerup = crop.onpointercancel = () => { if (!cdrag) return; cdrag = null; crop.classList.remove('drag'); saveOpts(vertP, o); Object.assign(o, loadOpts(vertP)); set(); };
  }
  const draw = () => { try { pc.drawImage(paint(true), 0, 0, pv.width, pv.height); } catch { return; } placeCrop();
    const r = sel && paint.rects[sel]; if (!r) return;
    pc.save(); pc.strokeStyle = '#39ff14'; pc.lineWidth = 1.5; pc.setLineDash([5, 4]); pc.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k); pc.setLineDash([]);
    if (!TXT.has(sel)) { pc.fillStyle = '#39ff14'; for (const [hx, hy] of [[0, 0], [.5, 0], [1, 0], [0, .5], [1, .5], [0, 1], [.5, 1], [1, 1]]) pc.fillRect((r.x + r.w * hx) * k - 3.5, (r.y + r.h * hy) * k - 3.5, 7, 7); }
    if (drag && Math.abs((r.x + r.w / 2) - VW / 2) < 2) { pc.strokeStyle = '#39ff1488'; pc.beginPath(); pc.moveTo(pv.width / 2, 0); pc.lineTo(pv.width / 2, pv.height); pc.stroke(); }
    pc.restore(); edBtn(r); };
  // TEXT PIECES ONLY MOVE (J 2:37pm ET 20 Dec "to edit text, you need to hit the edit button. other than that you are just able to move it")
  const eb = el.querySelector('.st-vedit'), ed = el.querySelector('.st-vted'), NAMES = { ban: 'Banner', live: 'LIVE badge', head: 'Top text', foot: 'Bottom text', sub: 'Small text' };
  const edBtn = r => { const show = !!(sel && TXT.has(sel) && r && !drag); eb.hidden = !show; if (!show) { if (!ed.hidden && ed.dataset.k !== sel) ed.hidden = true; return; }
    const sc = pv.clientWidth / VW, top = Math.max(0, (r.y + r.h) * sc + 4); eb.style.left = Math.max(0, Math.min(pv.clientWidth - 64, (r.x + r.w / 2) * sc - 30)) + 'px'; eb.style.top = Math.min(pv.clientHeight - 26, top) + 'px'; };
  const sizeOf = key => key === 'ban' ? (o.ban && o.ban.s) || 1 : (o.boxes && o.boxes[key] && o.boxes[key].s) || 1;
  const setSize = (key, v) => { if (key === 'ban') o.ban = { x: VW / 2, y: 1560, ...(o.ban || {}), s: v }; else { toCustom(); if (o.boxes[key]) o.boxes[key].s = v; } saveOpts(vertP, o); };
  eb.onclick = e => { e.stopPropagation(); const key = sel; if (!key) return; ed.dataset.k = key;
    ed.innerHTML = `<b>${NAMES[key]}</b>${key === 'ban' ? '<p class="note">The words come from Banner &amp; overlays.</p>' : key === 'live' ? `<label class="st-chk"><input type="checkbox" data-e="on"${o.live ? ' checked' : ''}> Show it</label>` : `<input type="text" data-e="t" maxlength="60" value="${esc(o[key] || '')}" aria-label="${NAMES[key]}">`}
      <label>Size <input type="range" data-e="s" min="0.4" max="3" step="0.05" value="${sizeOf(key)}"></label><button type="button" class="btn ghost sm" data-e="x">Done</button>`;
    ed.hidden = false; const t = ed.querySelector('[data-e="t"]'), on = ed.querySelector('[data-e="on"]');
    if (t) { t.oninput = () => { o[key] = t.value; saveOpts(vertP, o); set(); }; t.focus(); }
    if (on) on.onchange = () => { o.live = on.checked; saveOpts(vertP, o); set(); };
    ed.querySelector('[data-e="s"]').oninput = e2 => setSize(key, +e2.target.value);
    ed.querySelector('[data-e="x"]').onclick = () => { ed.hidden = true; }; };
  const loop = t => { if (my !== vertLoop || !pv.isConnected) return; requestAnimationFrame(loop); if (!pv.offsetParent) { if (t - lastT >= 150) { lastT = t; placeCrop(); } return; } if (t - lastT < (drag || cdrag ? 40 : 120)) return; lastT = t; draw(); };
  requestAnimationFrame(loop);
  const at = e => { const b = pv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * VW, y: (e.clientY - b.top) / b.height * VH }; };
  // every edge and corner resizes (about 7 screen pixels wide), like a browser window
  const hit = q => { const R = paint.rects || {}, tol = 7 * VW / Math.max(60, pv.clientWidth), box = r => ({ left: r.x, right: r.x + r.w, top: r.y, bottom: r.y + r.h });
    if (sel && R[sel] && !TXT.has(sel)) { const ed = edgeOf(box(R[sel]), q.x, q.y, tol); if (ed) return { key: sel, size: ed }; }
    for (const key of [...ORDER.slice(0, -1), ...Object.keys(R).filter(x => x.startsWith('s:')).reverse(), 'stream']) { const r = R[key]; if (!r) continue; const ed = edgeOf(box(r), q.x, q.y, tol); if (ed !== null) return { key, size: TXT.has(key) ? '' : ed }; }
    return null; };
  const toCustom = () => { if (o.layout === 'custom' && o.boxes && o.boxes.stream) { set(); camRow(); return; } const R = paint.rects || {}, b = {};
    b.stream = { ...(R.stream || { x: 0, y: 330, w: VW, h: 608 }) };
    b.cam = R.cam ? { ...R.cam } : { x: VW - 400, y: (b.stream.y + b.stream.h) + 40, w: 360, h: 480 };
    for (const key of Object.keys(R)) if (key.startsWith('s:')) b[key] = { x: R[key].x, y: R[key].y, w: R[key].w, h: R[key].h };
    for (const t of ['head', 'live', 'foot', 'sub']) b[t] = R[t] ? { x: R[t].cx, y: R[t].cy, s: R[t].s || 1 } : undefined;
    if (!b.head) b.head = { x: VW / 2, y: 190, s: 1 }; if (!b.live) b.live = { x: VW / 2, y: 269, s: 1 }; if (!b.foot) b.foot = { x: VW / 2, y: VH - 300, s: 1 }; if (!b.sub) b.sub = { x: VW / 2, y: VH - 240, s: 1 };
    o.boxes = b; o.showCam = !!R.cam; o.layout = 'custom'; set(); camRow(); };
  pv.style.touchAction = 'none';
  pv.onpointermove = e => { if (pan) { vtx = pan.tx + (e.clientX - pan.x); vty = pan.ty + (e.clientY - pan.y); zApply(); return; } if (drag) return; const h = hit(at(e)); pv.style.cursor = h ? (h.size ? CUR[h.size] : 'move') : 'default'; };
  // SCROLL TO ZOOM (J 3:57pm ET 20 Dec "scroll in and out to zoom in and out of the space"): the wheel zooms the preview at the pointer
  // (1x to 6x), dragging empty space pans, the 100% chip resets. Only the Studio view changes, never what is sent.
  const clip = el.querySelector('.st-vclip'), zw = el.querySelector('.st-vzoom'), z1 = el.querySelector('.st-vz1'); let vz = 1, vtx = 0, vty = 0, pan = null;
  const zApply = () => { const W = clip.clientWidth, H = clip.clientHeight; vtx = Math.min(0, Math.max(W - W * vz, vtx)); vty = Math.min(0, Math.max(H - H * vz, vty)); zw.style.transform = vz > 1.001 ? `translate(${vtx}px,${vty}px) scale(${vz})` : ''; z1.hidden = vz <= 1.001; z1.textContent = Math.round(vz * 100) + '% ✕'; };
  /* J 4:10pm ET 20 Dec "the scroll should only be for the screen share not the whole vertical": the wheel zooms the STREAM picture inside the vertical (the Zoom setting, 1x to 3x), not the preview */
  clip.addEventListener('wheel', e => { e.preventDefault(); const z = Math.max(1, Math.min(3, (+o.zoom || 1) * Math.exp(-e.deltaY * 0.0012))); o.zoom = Math.round(z * 100) / 100; saveOpts(vertP, o); Object.assign(o, loadOpts(vertP)); set(); draw(); }, { passive: false });
  z1.onclick = () => { vz = 1; vtx = vty = 0; zApply(); };
  pv.onpointerdown = e => { const q = at(e), h = hit(q); sel = h && h.key; if (!h) { draw(); if (vz > 1) { pan = { x: e.clientX, y: e.clientY, tx: vtx, ty: vty }; pv.setPointerCapture(e.pointerId); } return; }
    if (h.key === 'ban') o.ban = { x: VW / 2, y: 1560, s: 1, ...(o.ban || {}) }; else toCustom(); if (h.key.startsWith('s:') && o.boxes && !o.boxes[h.key] && paint.rects[h.key]) { const r0 = paint.rects[h.key]; o.boxes[h.key] = { x: r0.x, y: r0.y, w: r0.w, h: r0.h }; } const b = h.key === 'ban' ? o.ban : o.boxes[h.key]; if (!b) return; pv.setPointerCapture(e.pointerId); if (ed.dataset.k !== h.key) ed.hidden = true;
    const r = paint.rects[h.key] || { h: 60 }; drag = { ...h, q, b: { ...b }, rh: r.h || 60 }; draw(); e.preventDefault(); };
  pv.onpointerup = pv.onpointercancel = () => { pan = null; if (!drag) return; drag = null; saveOpts(vertP, o); Object.assign(o, loadOpts(vertP)); draw(); };
  pv.addEventListener('pointermove', e => { if (!drag) return; const q = at(e), dx = q.x - drag.q.x, dy = q.y - drag.q.y, s0 = drag.b, box = drag.key === 'ban' ? o.ban : o.boxes[drag.key], txt = !('w' in s0);
    if (drag.size) { const ed = drag.size;
      if (txt) { const d0 = Math.hypot(drag.q.x - s0.x, drag.q.y - s0.y) || 1; box.s = Math.max(0.4, Math.min(4, s0.s * Math.hypot(q.x - s0.x, q.y - s0.y) / d0)); }
      else { let x = s0.x, y = s0.y, w = s0.w, h = s0.h;
        if (ed.includes('e')) w = s0.w + dx; if (ed.includes('w')) { w = s0.w - dx; } if (ed.includes('s')) h = s0.h + dy; if (ed.includes('n')) { h = s0.h - dy; }
        w = Math.max(120, Math.round(w)); h = Math.max(90, Math.round(h));
        if (e.shiftKey && ed.length === 2) h = Math.round(w * s0.h / s0.w);
        if (ed.includes('w')) x = s0.x + s0.w - w; if (ed.includes('n')) y = s0.y + s0.h - h;
        Object.assign(box, { x: Math.round(x), y: Math.round(y), w, h }); }
    } else if (txt) { let x = s0.x + dx; if (Math.abs(x - VW / 2) < 25) x = VW / 2; box.x = Math.round(x); box.y = Math.round(Math.max(0, Math.min(VH, s0.y + dy))); }
    else { let x = s0.x + dx; if (Math.abs(x + s0.w / 2 - VW / 2) < 25) x = VW / 2 - s0.w / 2; if (Math.abs(x) < 20) x = 0; if (Math.abs(x + s0.w - VW) < 20) x = VW - s0.w;
      let y = s0.y + dy; if (Math.abs(y) < 20) y = 0; if (Math.abs(y + s0.h - VH) < 20) y = VH - s0.h;
      box.x = Math.round(x); box.y = Math.round(y); }
    saveOpts(vertP, o); });
}
function socPaint() {
  const el = $('#stSoc'); if (!el) return;
  el.innerHTML = SOCP.map(p => { const x = SOC[p], on = !!x.s, st = x.st.status, ic = PIC[p];
    if (!x.has || x.edit) return `<div class="st-dest" data-p="${p}"><div class="st-drow"><span class="st-dic ${p}">${ic}</span><b>${x.name}</b><span class="st-dst">${x.has ? 'Change key' : 'Not set up'}</span></div>${isHead ? keyForm('', `${esc(x.where)}: copy the <b>Server URL</b> and <b>Stream Key</b>.${p === 'ig' ? ' Use Manage Persistent Key so it stays the same.' : p === 'yv' ? ' The Server URL is the <b>Stream URL</b> (rtmp://a.rtmp.youtube.com/live2). Do not reuse the key of the wide YouTube stream.' : ''}`, `<div class="st-src"><input type="text" data-k="url" autocomplete="off" placeholder="Server URL (rtmp:// or rtmps://)" aria-label="${x.name} server URL"></div><div class="st-src"><input type="password" data-k="key" autocomplete="off" placeholder="Stream Key" aria-label="${x.name} stream key"><button type="button" class="btn sm" data-act="save">Save</button>${x.has ? '<button type="button" class="btn ghost sm" data-act="cancel">Cancel</button>' : ''}</div>`) : `<p class="note">The head admin needs to save a ${x.name} key first.</p>`}</div>`;
    const sw = on || PUSH[p], line = on ? (st === 'live' ? `Live · vertical${x.st.kbps ? ` · ${(x.st.kbps / 1000).toFixed(1)} Mbps` : ''}` : 'Starting…') : sw ? (role === 'lead' ? 'On' : 'On · goes out when you go live') : 'Off';
    return `<div class="st-dest" data-p="${p}"><div class="st-drow"><span class="st-dic ${p}">${ic}</span><b>${x.name}</b><span class="st-dst ${on && st === 'live' ? 'ok' : ''}">${esc(line)}</span><span class="st-dsp"></span><label class="st-sw" title="${x.name} on or off"><input type="checkbox" data-act="go"${sw ? ' checked' : ''}><i></i></label>${isHead ? `<button type="button" class="st-dkb" data-act="key" title="Change the ${x.name} key">🔑</button>` : ''}</div>${x.st.msg ? `<p class="note st-dmsg ${st === 'error' ? 'bad' : ''}">${esc(x.st.msg)}</p>` : ''}</div>`; }).join('');
  el.querySelectorAll('.st-dest').forEach(box => { const p = box.dataset.p, x = SOC[p], b = a => box.querySelector(`[data-act="${a}"]`);
    if (b('save')) b('save').onclick = async () => { const url = box.querySelector('[data-k="url"]').value.trim(), key = box.querySelector('[data-k="key"]').value.trim(); if (!url || !key) return say('Paste both the Server URL and the Stream Key.', true);
      try { await api(p + '_key', { url, key }); x.has = true; x.edit = false; say(`${x.name} stream key saved.`); } catch (e) { say(e.code === 'tturl' ? 'That Server URL should start with rtmp:// or rtmps://' : e.code === 'ttkey' ? 'That stream key doesn\'t look right.' : e.message, true); } socPaint(); };
    if (b('cancel')) b('cancel').onclick = () => { x.edit = false; socPaint(); };
    if (b('key')) b('key').onclick = () => { x.edit = true; socPaint(); };
    if (b('go')) b('go').onchange = e => pushSet(p, e.target.checked); });
}
function ytStop() { ytFlight++;ytWant = false; if (ytS) ytS.stop(); ytS = null; if (cardUntil) { cardUntil = 0; endCard(false); } ytPaint(); }
// PUSH OUT LIVE (J 12:46pm ET 20 Dec "redesign the youtube section to just be push out live section"): one tidy row per place
// (YouTube, TikTok, Instagram): name, status, Send / Stop, key. Details (YouTube title, auto stop, vertical look) fold below.
const keyForm = (id, help, fields) => `<div class="st-dkey" id="${id}"><p class="note">${help}</p>${fields}</div>`;
function ytPaint() {
  const el = $('#stYt'); if (!el) return;
  const on = !!ytS, st = ytSt.status;
  if (!ytHas || ytEdit) {
    el.innerHTML = `<div class="st-drow"><span class="st-dic yt">▶</span><b>YouTube</b><span class="st-dst">${ytHas ? 'Change key' : 'Not set up'}</span></div>` + (isHead ? keyForm('stYtK', 'YouTube Studio: Go live, Stream, Select stream key, Create new stream key, pick <b>HLS</b>, then copy the <b>Stream URL</b>.', `<div class="st-src"><input type="password" id="stYtUrl" autocomplete="off" placeholder="HLS Stream URL (https://…)" aria-label="YouTube HLS stream URL"><button type="button" class="btn sm" id="stYtSave">Save</button>${ytHas ? '<button type="button" class="btn ghost sm" id="stYtCancel">Cancel</button>' : ''}</div>`) : '<p class="note">The head admin needs to save a YouTube key first.</p>');
    const sv = $('#stYtSave'); if (sv) sv.onclick = async () => { const url = $('#stYtUrl').value.trim(); if (!url) return;
      try { await api('yt_key', { url }); ytHas = true; ytEdit = false; say('YouTube stream URL saved.'); } catch (e) { say(e.code === 'ytkey' ? 'That doesn\'t look like a YouTube HLS Stream URL.' : e.message, true); } ytPaint(); };
    const cc = $('#stYtCancel'); if (cc) cc.onclick = () => { ytEdit = false; ytPaint(); };
    return;
  }
  const line = on ? (st === 'live' ? `Live${ytSt.kbps ? ` · ${(ytSt.kbps / 1000).toFixed(1)} Mbps` : ''}${ytSt.behind > 1 ? ` · ${ytSt.behind} waiting` : ''}` : 'Starting…') : pushOn('yt') ? (role === 'lead' ? 'Starting…' : 'On · goes out when you go live') : 'Off';
  el.innerHTML = `<div class="st-drow"><span class="st-dic yt">▶</span><b>YouTube</b><span class="st-dst ${on && st === 'live' ? 'ok' : ''}">${esc(line)}</span><span class="st-dsp"></span>
    ${cardUntil && on ? '<button type="button" class="btn ghost sm" id="stYtNow">■ Stop now</button>' : ''}<label class="st-sw" title="YouTube on or off"><input type="checkbox" id="stYtGo"${pushOn('yt') ? ' checked' : ''}><i></i></label>${isHead ? '<button type="button" class="st-dkb" id="stYtKey" title="Change the YouTube key">🔑</button>' : ''}</div>
    ${on && !cardUntil && autoStop.card ? `<button type="button" class="btn ghost sm st-dsub" id="stYtCard">🎬 End YouTube with the card (${cardMins()} min)</button>` : ''}${ytSt.msg ? `<p class="note st-dmsg ${st === 'error' ? 'bad' : ''}">${esc(ytSt.msg)}</p>` : ''}`;
  $('#stYtGo').onchange = e => pushSet('yt', e.target.checked); const yn = $('#stYtNow'); if (yn) yn.onclick = () => pushSet('yt', false);
  const yc = $('#stYtCard'); if (yc) yc.onclick = () => { cardStart(); say(`YouTube shows the end card for ${cardMins()} min, then stops. The site stream keeps going.`); };
  const k = $('#stYtKey'); if (k) k.onclick = () => { ytEdit = true; ytPaint(); };
}

// ---- LIVE CHAT / YOUTUBE CHAT switch (J 1:39am ET 18 Dec "a toggle between live chat and youtube chat on the right") ----
function ytChatTabs() {
  const tabs = document.querySelectorAll('.st-ctabs [data-ct]'), box = $('#stYtChat'), site = $('#stChat'); if (!tabs.length || !box) return;
  let vid = null, t = 0;
  const load = async () => { let L = null; try { L = await (await fetch('/api/live', { credentials: 'same-origin' })).json(); } catch { /* keep */ }
    const v = L && L.live && L.video && (L.source === 'youtube' || L.ownLive) ? L.video : null;
    if (v === vid && box.dataset.done) return; vid = v; box.dataset.done = '1';
    box.innerHTML = v ? `<iframe src="https://www.youtube.com/live_chat?v=${encodeURIComponent(v)}&dark_theme=1&embed_domain=${encodeURIComponent(location.hostname)}" title="YouTube chat" allow="clipboard-write"></iframe>`
      : '<p class="note">YouTube chat shows here once your YouTube stream is live (it checks every 30 seconds). To type in it, be signed in to YouTube in this browser.</p>'; };
  const set = k => { tabs.forEach(b => b.classList.toggle('on', b.dataset.ct === k)); site.hidden = k !== 'site'; box.hidden = k !== 'yt'; clearInterval(t);
    if (k === 'yt') { load(); t = setInterval(load, 30000); } try { localStorage.setItem('oneind_studio_ctab', k); } catch { /* */ } };
  tabs.forEach(b => b.onclick = () => set(b.dataset.ct));
  let k0 = 'site'; try { k0 = localStorage.getItem('oneind_studio_ctab') === 'yt' ? 'yt' : 'site'; } catch { /* */ } set(k0);
}

// ---- YOUTUBE TITLE + DESCRIPTION and AUTO STOP (J 1:39am ET 18 Dec "set a time that it automatically turns off" + "add a title and description of the youtube from our site") ----
const AS_K = 'oneind_studio_autostop';
const AS_DEF = { mode: 'off', at: '09:00', mins: 60, what: 'yt', card: true, cardMins: 5, style: 'cine', dests: { yt: true, yv: true, tt: true, ig: true } };
let cardUntil = 0; const cardMins = () => Math.max(1, Math.min(10, +autoStop.cardMins || 5));
let autoStop = (() => { try { return { ...AS_DEF, ...JSON.parse(localStorage.getItem(AS_K) || '{}') }; } catch { return { ...AS_DEF }; } })(); autoStop.mode = 'off'; /* J 3:21pm ET 20 Dec: one set of times only, the Schedule (same as the Go live on drop-down) */
// END CARD (J 1:41am ET 18 Dec "if we have it end can we have something on the end like we are streaming on our website join at 1indicators.com"):
// drawn only in this Studio's preview, so it goes to YouTube (and the recording) while members on the site keep watching the stream.
// END CARD STYLES (J 1:47am ET 18 Dec "can you show me different animation ones"): pulse (first one), news, gold, terminal, split.
// J 2:01am ET 18 Dec: "have a dropdown where we can pick one but just use that for now" -> Cinematic is the default, the rest are in the menu
const YTE_STYLES = [['cine', 'Cinematic'], ['pulse', 'Green pulse'], ['news', 'Breaking news'], ['gold', 'Gold VIP'], ['terminal', 'Trading terminal'], ['split', 'Big countdown']];
const yteWords = (t, k, g = 0.12) => t.split(' ').map((w, i) => `<span style="--d:${(k + i * g).toFixed(2)}s">${w}</span>`).join(' ');
const yteChars = (t, k, g = 0.045) => [...t].map((ch, i) => `<span style="--d:${(k + i * g).toFixed(2)}s">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
const yteBars = (n, cls = '') => Array.from({ length: n }, (_, i) => { const h = 18 + Math.round(Math.abs(Math.sin(i * 1.7) * 46) + (i / n) * 30), u = (i * 7) % 5 !== 0;
  return `<span class="${u ? 'u' : 'd'}${cls}" style="--h:${h}%;--d:${(i * 0.09).toFixed(2)}s"></span>`; }).join('');
const yteDots = (n, cls = '') => Array.from({ length: n }, (_, i) => `<span class="${cls}" style="--x:${(i * 71) % 100}%;--d:${(i * 0.37).toFixed(2)}s;--t:${(4 + (i % 4)).toFixed(1)}s"></span>`).join('');
const YTE = {
  // Cinematic (J 1:58am ET 18 Dec picked "Cinematic broadcast"): letterbox, light streaks, circuit bull push-in, letter-by-letter title
  cine: () => `<div class="yc-bg"></div><img class="yc-grid" src="/assets/anim/grid.webp" alt=""><div class="yc-burst"></div>
      <img class="yc-bull" src="/assets/anim/head.webp" alt=""><div class="yc-vig"></div><div class="yte-dots">${yteDots(18)}</div>
      ${[18, 31, 47, 63, 76].map((y, i) => `<span class="yc-streak" style="--y:${y}%;--d:${(0.15 + i * 0.22).toFixed(2)}s;--w:${[38, 22, 55, 28, 44][i]}%"></span>`).join('')}
      <div class="yc-flash"></div>
      <div class="yc-txt"><div class="yc-k">THE STREAM CONTINUES</div>
        <div class="yc-t">${yteChars('1INDICATORS.COM', 1.7, .05)}</div><div class="yc-line"></div>
        <div class="yc-sub">LIVE NOW ON OUR WEBSITE · JOIN US THERE</div></div>
      <div class="yc-bar t"><span>#1INDICATORS</span><span>LIVE BROADCAST</span></div>
      <div class="yc-bar b"><span>1INDICATORS.COM</span><span>YOUTUBE ENDS IN <span class="yte-n">1:00</span></span></div>`,
  pulse: () => `<div class="yte-bars">${yteBars(34)}</div><div class="yte-dots">${yteDots(14)}</div><div class="yte-sweep"></div>
      <div class="yte-top"><span class="yte-pill"><span class="yte-led"></span><b>#1INDICATORS</b></span><span class="yte-cd">YouTube ends in <span class="yte-n">1:00</span></span></div>
      <div class="yte-mid"><div class="yte-ring"><img src="/assets/emblem-green.png" alt=""></div>
        <div class="yte-kick">${yteWords('THE STREAM KEEPS GOING', .25)}</div>
        <div class="yte-t">${yteWords('LIVE ON OUR WEBSITE', .55)}</div>
        <div class="yte-go"><span class="yte-arw">➜</span><span class="yte-url"><b>JOIN AT 1INDICATORS.COM</b><span class="yte-shine"></span></span><span class="yte-arw r">➜</span></div>
        <div class="yte-sub">Live levels · trade calls · voice room · members chat</div></div>
      <div class="yte-foot"><span>1INDICATORS.COM</span><span>See you there 👋</span></div>`,
  news: () => { const tk = 'LIVE LEVELS ▲ TRADE CALLS ▲ VOICE ROOM ▲ MEMBERS CHAT ▲ STILL LIVE ON 1INDICATORS.COM ▲ ';
    return `<div class="yn-grid"></div><div class="yn-bars">${yteBars(40)}</div>
      <div class="yn-top"><span class="yn-live"><span class="yte-led"></span><b>LIVE</b></span><span class="yn-brk"><b>BREAKING</b></span><span class="yn-cd">YOUTUBE ENDS <span class="yte-n">1:00</span></span></div>
      <div class="yn-main"><div class="yn-k">${yteWords('THE STREAM IS MOVING TO', .3, .1)}</div><div class="yn-t">${yteChars('1INDICATORS.COM', .7, .05)}</div><div class="yn-ul"></div></div>
      <div class="yn-emb"><img src="/assets/emblem-green.png" alt=""></div>
      <div class="yn-l3"><span class="yn-l3a"><b>JOIN US NOW</b></span><span class="yn-l3b"><b>LIVE ON OUR WEBSITE · 1INDICATORS.COM</b></span></div>
      <div class="yn-tick"><span class="yn-tag"><b>#1INDICATORS</b></span><div class="yn-tw"><div class="yn-tr"><span>${tk}${tk}</span><span>${tk}${tk}</span></div></div></div>`; },
  gold: () => `<div class="yg-rays">${Array.from({ length: 9 }, (_, i) => `<span style="--x:${6 + i * 11}%;--d:${(i * 0.35).toFixed(2)}s"></span>`).join('')}</div>
      <div class="yte-dots">${yteDots(22, 'g')}</div>
      <div class="yg-fr"><span class="t"></span><span class="b"></span><span class="l"></span><span class="r"></span></div>
      <div class="yg-mid"><div class="yg-emb"><img src="/assets/emblem-gold.png" alt=""></div>
        <div class="yg-k">${yteWords('YOUTUBE IS WRAPPING UP', .3)}</div>
        <div class="yg-t">${yteWords('THE PARTY MOVES TO', .6)}</div>
        <div class="yg-url"><b>1INDICATORS.COM</b><span class="yte-shine"></span></div>
        <div class="yg-sub">Members room · live levels · voice room</div></div>
      <div class="yg-foot"><span>#1INDICATORS</span><span>ENDS IN <span class="yte-n">1:00</span></span></div>`,
  terminal: () => { const rows = ['> youtube.stream.status', '  ENDING …', '> stream.move("1INDICATORS.COM")', '  OK · still live on our website', '> join --now'];
    let d = .3; const lines = rows.map(r => { const h = `<div class="yt-ln">${yteChars(r, d, .028)}</div>`; d += r.length * .028 + .25; return h; }).join('');
    const cs = Array.from({ length: 26 }, (_, i) => { const y = 70 - i * 2.1 + Math.sin(i * 1.3) * 7, h = 6 + Math.abs(Math.sin(i * 2.1)) * 9, up = Math.sin(i * 1.3 + 1) > -0.3;
      return `<span class="${up ? 'u' : 'd'}" style="--x:${(i * 3.7).toFixed(1)}%;--y:${y.toFixed(1)}%;--h:${h.toFixed(1)}%;--d:${(i * 0.12).toFixed(2)}s"></span>`; }).join('');
    return `<div class="yt-grid"></div><div class="yt-chart">${cs}<div class="yt-tgt"><b>TARGET: 1INDICATORS.COM</b></div></div>
      <div class="yt-head"><span class="yt-dot r"></span><span class="yt-dot y"></span><span class="yt-dot g"></span><span class="yt-ttl">#1INDICATORS TERMINAL</span><span class="yt-cd">T-MINUS <span class="yte-n">1:00</span></span></div>
      <div class="yt-term">${lines}<div class="yt-ln"><span class="yt-cur"></span></div></div>
      <div class="yt-big"><span class="yt-hit"><b>✔ HIT</b></span><span class="yt-url"><b>1INDICATORS.COM</b></span></div>`; },
  split: () => `<div class="ys-l"><div class="ys-h">${yteWords('YOUTUBE', .2)}</div><div class="ys-s">ending now</div></div>
      <div class="ys-r"><div class="ys-h">${yteWords('WEBSITE', .4)}</div><div class="ys-s">still live</div></div>
      <div class="ys-mid"><div class="ys-ring"><span class="ys-num yte-n">1:00</span></div><div class="ys-arws"><span>›</span><span>›</span><span>›</span><span>›</span><span>›</span></div></div>
      <div class="ys-bot"><div class="ys-url"><b>JOIN AT 1INDICATORS.COM</b><span class="yte-shine"></span></div><div class="ys-sub">Live levels · trade calls · voice room · members chat</div></div>
      <div class="ys-top"><span class="yte-pill"><span class="yte-led"></span><b>#1INDICATORS</b></span></div>`,
};
function endCard(on, style) { const st = $('#stStage'); if (!st) return; let c = st.querySelector('.lr-yte');
  const k = YTE[style] ? style : YTE[autoStop.style] ? autoStop.style : 'cine';
  if (c && on && c.dataset.v !== k) { clearInterval(c._t); c.remove(); c = null; }
  if (on && !c) { c = document.createElement('div'); c.className = `lr-yte v-${k}`; c.dataset.v = k; c.innerHTML = YTE[k](); st.append(c); }
  if (c) { c.hidden = !on; if (on && !c._t) { const t0 = Date.now(), end = cardUntil > t0 ? cardUntil : t0 + 60000, b = c.querySelector('.yte-n');
      const f = () => { const s2 = Math.max(0, Math.ceil((end - Date.now()) / 1000)); b.textContent = `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, '0')}`; }; f(); c._t = setInterval(f, 250); }
    if (!on && c._t) { clearInterval(c._t); c._t = 0; c.remove(); } }
  st.classList.toggle('ytend', !!on); }
const etAt = (hm, from) => { const [h, m] = hm.split(':').map(Number), f = new Date(from);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(f).map(x => [x.type, +x.value || x.value]));
  const off = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(f.getTime() / 1000) * 1000;
  let t = Date.UTC(p.year, p.month - 1, p.day, h, m) - off; if (t <= f.getTime()) t += 86400000; return t; };
const stopWhen = () => { if (role !== 'lead' || autoStop.mode === 'off' || !started) return 0; return autoStop.mode === 'after' ? started + Math.max(1, autoStop.mins) * 60000 : etAt(autoStop.at, started); };
let ytMeta = { title: '', description: '' }, ytMetaPush = (() => { try { return localStorage.getItem('oneind_studio_ytpush') !== '0'; } catch { return true; } })();
const metaErr = e => ({ scope: 'YouTube needs one more permission to change titles. In the Admin Portal > Livestream tab, press Reconnect next to YouTube, then try again.', none: 'No live or upcoming YouTube stream found yet. Press it again once YouTube shows your stream (after you press Send).', conn: 'YouTube isn\'t connected. Connect it in the Admin Portal > Livestream tab.', title: 'Type a title first.' }[e] || 'YouTube didn\'t take it. Try again in a minute.');
async function ytMetaSave(push) { const t = $('#stYmT'), dsc = $('#stYmD'); if (!t) return; ytMeta = { title: t.value.trim(), description: dsc.value };
  const m = $('#stYmMsg'); m.textContent = push ? 'Sending to YouTube…' : 'Saving…'; m.className = 'note';
  try { await api('yt_meta', { ...ytMeta, push }); m.textContent = push ? '✓ Title and description are on YouTube.' : '✓ Saved.'; m.className = 'note ok'; }
  catch (e) { m.textContent = push ? metaErr(e.code) : e.message; m.className = 'note bad'; } }
function todaysYTTitle(){
  const day=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(new Date());
  const showName=$('#stTitle').value.replace(/[<>]/g,'').trim()||'The Morning Breakdown';
  const tail=' | Live ES Futures & Key Levels | '+day;
  return showName.slice(0,100-tail.length).trimEnd()+tail;
}
function newYTTitle(){const title=$('#stYmT');title.value=todaysYTTitle();title.dispatchEvent(new Event('input'));const m=$('#stYmMsg');m.className='note ok';m.textContent='Updated for today in Eastern time. Your description is unchanged.';return title.value}
function addYtCheck(summary){
  if(!isStaff)return;
  const row=document.createElement('div');row.className='ws-ytcheck';
  row.innerHTML='<label for="wsYtDraft" class="ws-label">YouTube title</label><input id="wsYtDraft" maxlength="100"><div class="ws-time-row"><button type="button" class="ws-key">↻ Refresh for today</button></div><p class="note"></p>';
  summary.append(row);const draft=row.querySelector('#wsYtDraft'),note=row.querySelector('p'),source=$('#stYmT');
  draft.value=source.value;draft.oninput=()=>{source.value=draft.value;source.dispatchEvent(new Event('input'))};row.querySelector('button').onclick=()=>{draft.value=newYTTitle();update()};
  function update(){note.textContent=!ytHas?'Connect a YouTube stream in settings first.':(ytMetaPush?'The YouTube option sends this title and the saved description. ':'Automatic title updates are off. ')+'Enable Auto-start on your linked YouTube stream for automatic broadcasting.';}
  update();
}
function ytExtras() {
  const el = $('#stYtX'); if (!el) return;
  el.innerHTML = `<div class="st-ytx"><h5>Stream title &amp; description</h5>
      <button type="button" class="ws-key" id="stYmToday">↻ Refresh for today · ET</button><input id="stYmT" maxlength="100" placeholder="YouTube title, like: The Morning Breakdown | ES live levels" aria-label="YouTube title">
      <textarea id="stYmD" rows="4" maxlength="5000" placeholder="YouTube description" aria-label="YouTube description"></textarea>
      <div class="st-vbtns"><button type="button" class="btn sm" id="stYmP">Push to YouTube now</button><button type="button" class="btn ghost sm" id="stYmS">Save</button></div>
      <label class="st-chk"><input type="checkbox" id="stYmA"${ytMetaPush ? ' checked' : ''}> Update YouTube automatically when the feed starts</label>
      <p class="note" id="stYmMsg"></p></div>
    <div class="st-ytx"><h5>🎬 Ending</h5><p class="note">Start and end times are set in ⏰ Schedule below. They are the same times as the 📡 Go live on drop-down.</p>
      <div class="st-asr" style="display:none"><select id="stAsM" aria-label="Auto stop"><option value="off">Off</option><option value="at">At a time (New York)</option><option value="after">After a length</option></select>
      <input type="time" id="stAsAt" aria-label="Stop at"><span class="st-asmin"><input type="number" id="stAsMin" min="5" max="600" step="5" aria-label="Minutes"> min</span></div>
      <div class="st-asr" style="display:none"><select id="stAsW" aria-label="What stops"><option value="yt">Stop the places picked below (the site stream keeps going)</option><option value="all">End the whole stream</option></select></div>
      <div class="st-asr st-asd" id="stAsD" style="display:none">${ALLP.map(p => `<label class="st-chk"><input type="checkbox" data-asd="${p}"> ${PNAME[p]}</label>`).join('')}</div>
      <label class="st-chk"><input type="checkbox" id="stAsC"> When the stream ends, keep YouTube on the "join at 1INDICATORS.COM" end card for</label>
      <div class="st-asr"><select id="stAsCm" aria-label="End card minutes">${[1, 2, 3, 5, 10].map(n => `<option value="${n}">${n} min, then YouTube stops</option>`).join('')}</select></div>
      <div class="st-asr"><select id="stAsS" aria-label="End card look">${YTE_STYLES.map(([v, t]) => `<option value="${v}">End card: ${t}</option>`).join('')}</select><button type="button" class="btn ghost sm" id="stAsP">Preview</button></div>
      <p class="note" id="stAsMsg" hidden></p><p class="note">Kept in this browser.</p></div>`;
  $('#stYmToday').onclick=newYTTitle;
  $('#stYmT').oninput=()=>{$('#stYmT').dataset.edited='1'};
  $('#stYmT').value = (!ytMeta.title||ytMeta.title.includes(' | Live ES Futures & Key Levels | '))?todaysYTTitle():ytMeta.title; $('#stYmD').value = ytMeta.description;
  $('#stYmP').onclick = () => ytMetaSave(true); $('#stYmS').onclick = () => ytMetaSave(false);
  $('#stYmA').onchange = e => { ytMetaPush = e.target.checked; try { localStorage.setItem('oneind_studio_ytpush', ytMetaPush ? '1' : '0'); } catch { /* */ } };
  const M = $('#stAsM'), A = $('#stAsAt'), N = $('#stAsMin'), W = $('#stAsW'), C = $('#stAsC'), S = $('#stAsS'), CM = $('#stAsCm');
  const D = $('#stAsD'); const sync = () => { const dd = { yt: true, yv: true, tt: true, ig: true, ...(autoStop.dests || {}) }; D.querySelectorAll('[data-asd]').forEach(i => { i.checked = !!dd[i.dataset.asd]; }); D.hidden = autoStop.what === 'all'; M.value = autoStop.mode; A.value = autoStop.at; N.value = autoStop.mins; W.value = autoStop.what; C.checked = !!autoStop.card; CM.value = String(cardMins()); CM.disabled = !autoStop.card; S.value = YTE[autoStop.style] ? autoStop.style : 'cine'; A.hidden = autoStop.mode !== 'at'; N.parentElement.hidden = autoStop.mode !== 'after'; asPaint(); };
  const save = () => { const dests = {}; D.querySelectorAll('[data-asd]').forEach(i => { dests[i.dataset.asd] = i.checked; }); autoStop = { dests, mode: M.value, at: A.value || '09:00', mins: Math.max(5, Math.min(600, +N.value || 60)), what: W.value, card: C.checked, cardMins: +CM.value || 5, style: S.value }; try { localStorage.setItem(AS_K, JSON.stringify(autoStop)); } catch { /* */ } sync(); };
  M.onchange = A.onchange = N.onchange = W.onchange = C.onchange = CM.onchange = save; D.querySelectorAll('[data-asd]').forEach(i => { i.onchange = save; }); S.onchange = () => { save(); $('#stAsP').click(); }; sync();
  let pv = 0; $('#stAsP').onclick = () => { clearTimeout(pv); endCard(false); endCard(true, S.value); yteDemo = Date.now() + 10000; pv = setTimeout(() => { yteDemo = 0; endCard(false); }, 10000); };
}
function asPaint() { const m = $('#stAsMsg'); if (!m) return; const w = stopWhen();
  const fmt = t => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET';
  const dd = { yt: true, yv: true, tt: true, ig: true, ...(autoStop.dests || {}) }, picked = ALLP.filter(p => dd[p]).map(p => PNAME[p]).join(', ') || 'nothing'; const what = autoStop.what === 'all' ? 'The stream ends' : `Pushing out to ${picked} stops`;
  m.textContent = autoStop.mode === 'off' ? 'Off.' : !w ? (autoStop.mode === 'at' ? `${what} at ${fmt(etAt(autoStop.at, Date.now()))} once you're live.` : `${what} ${autoStop.mins} min after you go live.`) : `${what} at ${fmt(w)} (in ${Math.max(0, Math.round((w - Date.now()) / 60000))} min).`; if (autoStop.mode !== 'off' && autoStop.card) m.textContent += ` If YouTube is on, it then shows the end card for ${cardMins()} min before it stops.`; }
let yteDemo = 0; // a Preview keeps the card up for 10s
// J 2:02am ET 18 Dec "have it run for 5 minutes after we end": when the show ends, YouTube stays on the end card for cardMins, then stops
function cardStart() { if (!ytS) return; cardUntil = Date.now() + cardMins() * 60000; endCard(false); endCard(true); ytPaint(); }
setInterval(async () => { asPaint();
  if (cardUntil) { if (!ytS) { cardUntil = 0; endCard(false); ytPaint(); } else if (Date.now() >= cardUntil) { ytStop(); say('The end card finished. YouTube stopped.'); } else if (yteDemo <= Date.now()) endCard(true); return; }
  if (yteDemo > Date.now()) return; const w = stopWhen(); if (!w) { endCard(false); return; }
  if (Date.now() < w) return;
  autoStop = { ...autoStop, mode: 'off' }; try { localStorage.setItem(AS_K, JSON.stringify(autoStop)); } catch { /* */ } const M = $('#stAsM'); if (M) M.value = 'off';
  const dd = { yt: true, yv: true, tt: true, ig: true, ...(autoStop.dests || {}) };
  if (autoStop.what !== 'all') SOCP.forEach(p => { if (dd[p] && SOC[p].s) { PUSH[p] = false; socStop(p); } });
  if (autoStop.what !== 'all' && !dd.yt) { say('Auto stop: the vertical streams stopped. The site stream is still live.'); asPaint(); return; }
  const card = ytS && autoStop.card;
  if (autoStop.what === 'all') { await api('end').catch(() => {}); stopAll(card ? 'Auto stop: the stream ended. YouTube shows the end card, then stops.' : 'Auto stop: the stream ended at its set time.', card); }
  if (card) { cardStart(); if (autoStop.what !== 'all') say(`Auto stop: YouTube shows the end card for ${cardMins()} min, then stops. The site stream is still live.`); }
  else { ytStop(); if (autoStop.what !== 'all') say('Auto stop: YouTube stopped. The site stream is still live.'); }
  asPaint(); }, 5000);

// ---- TEMPLATES (J 3:25pm ET 20 Dec "add templates so when i get on stream everything is that way and then employees can save their templates"):
// a template = every Studio setting kept in this browser (layout, camera, sound, vertical looks, push switches, schedule...) plus the
// stream's overlays (banners, ticker, break screen themes). Saved per account on the server (rtc.js tpl_*), so it follows you to any computer.
const TPL_RX = /^oneind_(studio_|vert_)/, TPL_SKIP = ['anim', 'msg', 'sceneClock'];
const tplSnap = () => { const ls = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (TPL_RX.test(k)) ls[k] = localStorage.getItem(k); } } catch { /* private */ }
  const ov = { ...(ovNow || {}) }; TPL_SKIP.forEach(k => delete ov[k]); return { ls, ov }; };
async function tplLoad(name) { if (role) return say('Load a template before you go live. Loading one reloads the Studio.', true);
  try { const r = await api('tpl_get', { name }), t = r.tpl; if (!t) return say('That template is gone.', true);
    try { const old = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (TPL_RX.test(k)) old.push(k); } old.forEach(k => localStorage.removeItem(k)); Object.entries(t.ls || {}).forEach(([k, v]) => { if (TPL_RX.test(k)) localStorage.setItem(k, String(v)); }); localStorage.setItem('oneind_studio_tpl', name); } catch { /* private */ }
    if (t.ov && !lastLive) await api('overlay', { ov: { ...t.ov, anim: null } }).catch(() => {});
    location.reload(); } catch (e) { say('Could not load it: ' + e.message, true); } }
// ✂ CROP (J 5:25pm ET 20 Dec "a crop button for all screens where you can crop how much you want to show, independent from vertical and livestream, and a reset button"):
// pick a shared screen, pick Livestream or Vertical, drag the box over the part to show. Each side keeps its own crop.
function cropOpen() { let el = $('#stCropD'); if (el) { el.remove(); return; } const shs = vertShares(); if (!shs.length) { say('Share a screen first, then crop it.', true); return; }
  el = document.createElement('div'); el.id = 'stCropD'; el.className = 'st-tpl st-cropd';
  el.innerHTML = `<h4>✂ Crop a screen</h4><div class="st-cropr"><select data-c="scr" aria-label="Screen">${shs.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select><span class="st-big st-cropt"><button type="button" data-t="main" class="on">Livestream</button><button type="button" data-t="vert">Vertical</button></span></div>
    <div class="st-cropv"><video muted playsinline autoplay></video><div class="st-cropb">${['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(h => `<i data-h="${h}"></i>`).join('')}</div></div>
    <p class="note">Drag the green box over the part you want to show. Pull its sides or corners to size it. Livestream and Vertical each keep their own crop.</p>
    <div class="st-cropr"><button type="button" class="btn ghost sm" data-c="reset">↺ Reset this crop</button><span style="flex:1"></span><button type="button" class="btn sm" data-c="done">Done</button></div>`;
  document.body.append(el);
  const q = x => el.querySelector(x), vid = q('video'), bx = q('.st-cropb'), sel = q('[data-c=scr]'); let target = 'main', c = { x: 0, y: 0, w: 1, h: 1 }, d = null;
  const nk = () => ordKey(sel.value), trackOf = id => { const u = String(id).split('#')[0], k = scrKey(id); if (u === me) return S[k]; const sh = prog && prog.shown.get(u + ':' + k); return sh && sh.track; };
  const mainNow = () => ({ ...((lastLive && onAir() ? (lastLive.crop || (lastLive.layout || {}).crop) : cropPref) || {}), ...cropLocal });
  const read = () => { const m = target === 'main' ? mainNow()[nk()] : (loadOpts(vertP).crops || {})[nk()]; c = m ? { x: m.x, y: m.y, w: m.w, h: m.h } : { x: 0, y: 0, w: 1, h: 1 }; place(); };
  const place = () => Object.assign(bx.style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
  const load = () => { const t = trackOf(sel.value); vid.srcObject = t ? new MediaStream([t]) : null; if (t) vid.play().catch(() => {}); read(); };
  const save = async () => { const full = c.w > 0.995 && c.h > 0.995, k = nk(), r3 = n => Math.round(n * 1000) / 1000, v = full ? null : { x: r3(c.x), y: r3(c.y), w: r3(c.w), h: r3(c.h) };
    if (target === 'vert') { SOCP.forEach(p => { const o = loadOpts(p); o.crops = { ...(o.crops || {}) }; if (v) o.crops[k] = v; else delete o.crops[k]; saveOpts(p, o); }); return; }
    if (!onAir() || !lastLive) { cropPref = { ...cropPref }; if (v) cropPref[k] = v; else delete cropPref[k]; try { localStorage.setItem('oneind_studio_crop', JSON.stringify(cropPref)); } catch { /* */ } preview(); if (!lastLive) deskPost({ crop: { [k]: v } }); return; }
    cropLocal[k] = v || { x: 0, y: 0, w: 1, h: 1 }; preview(); try { lastLive = (await api('layout', { crop: { [k]: v } })).live; } catch (e) { say(e.message, true); } delete cropLocal[k]; preview(); };
  bx.onpointerdown = e => { e.preventDefault(); bx.setPointerCapture(e.pointerId); const R = bx.parentElement.getBoundingClientRect(); d = { x: e.clientX, y: e.clientY, c: { ...c }, R, h: (e.target.dataset && e.target.dataset.h) || '' }; };
  bx.onpointermove = e => { if (!d) return; const dx = (e.clientX - d.x) / d.R.width, dy = (e.clientY - d.y) / d.R.height, o = d.c, h = d.h; let x = o.x, y = o.y, w = o.w, hh = o.h;
    if (!h) { x = Math.max(0, Math.min(1 - w, o.x + dx)); y = Math.max(0, Math.min(1 - hh, o.y + dy)); }
    else { if (h.includes('e')) w = Math.max(0.05, Math.min(1 - o.x, o.w + dx)); if (h.includes('s')) hh = Math.max(0.05, Math.min(1 - o.y, o.h + dy));
      if (h.includes('w')) { const nx = Math.max(0, Math.min(o.x + o.w - 0.05, o.x + dx)); w = o.x + o.w - nx; x = nx; } if (h.includes('n')) { const ny = Math.max(0, Math.min(o.y + o.h - 0.05, o.y + dy)); hh = o.y + o.h - ny; y = ny; } }
    c = { x, y, w, h: hh }; place(); };
  bx.onpointerup = bx.onpointercancel = () => { if (!d) return; d = null; save(); };
  sel.onchange = load; el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { target = b.dataset.t; el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); read(); });
  q('[data-c=reset]').onclick = () => { c = { x: 0, y: 0, w: 1, h: 1 }; place(); save(); }; q('[data-c=done]').onclick = () => el.remove(); load(); }
async function tplOpen() { let el = $('#stTpl'); if (el) { el.remove(); return; }
  el = document.createElement('div'); el.id = 'stTpl'; el.className = 'st-tpl'; document.body.append(el);
  const close = e => { if (!el.isConnected) return document.removeEventListener('click', close); if (!e.target.closest('#stTpl')) { el.remove(); document.removeEventListener('click', close); } }; setTimeout(() => document.addEventListener('click', close), 0);
  const cur = (() => { try { return localStorage.getItem('oneind_studio_tpl') || ''; } catch { return ''; } })();
  const draw = async () => { let names = []; try { names = (await api('tpl_list')).names || []; } catch { /* */ }
    el.innerHTML = `<h4>📋 My templates</h4><p class="note">A template keeps your whole Studio setup: layout, camera, sound, vertical looks, where you push out, schedule, banners and break screens. Each person has their own.</p>`
      + (names.length ? names.map(n => `<div class="st-tplr" data-n="${esc(n)}"><b>${esc(n)}${n === cur ? ' <small>loaded</small>' : ''}</b><button type="button" class="btn sm" data-t="load">Load</button><button type="button" class="btn ghost sm" data-t="over" title="Save the setup you have now over this template">Update</button><button type="button" class="btn ghost sm" data-t="del" title="Delete">✕</button></div>`).join('') : '<p class="note">No templates yet.</p>')
      + `<div class="st-src"><input type="text" id="stTplN" maxlength="30" placeholder="Name, like Morning show" aria-label="Template name"><button type="button" class="btn sm" id="stTplS">Save current</button></div><p class="note" id="stTplM">${role ? 'You are live: you can save now, but load only before going live.' : 'Loading a template reloads the Studio.'}</p>`;
    const save = async name => { name = String(name || '').trim(); if (!name) return void ($('#stTplM').textContent = 'Type a name first.'); try { await api('tpl_save', { name, tpl: tplSnap() }); try { localStorage.setItem('oneind_studio_tpl', name); } catch { /* */ } say(`Template "${name}" saved.`); el.remove(); } catch (e) { $('#stTplM').textContent = e.code === 'full' ? 'You have 12 templates. Delete one first.' : e.code === 'big' ? 'This setup is too big to save.' : 'Could not save: ' + e.message; } };
    $('#stTplS').onclick = () => save($('#stTplN').value); $('#stTplN').onkeydown = e => { if (e.key === 'Enter') save($('#stTplN').value); };
    el.querySelectorAll('.st-tplr').forEach(r => { const n = r.dataset.n; r.querySelector('[data-t="load"]').onclick = () => tplLoad(n); r.querySelector('[data-t="over"]').onclick = () => save(n);
      r.querySelector('[data-t="del"]').onclick = async () => { if (!confirm(`Delete the template "${n}"?`)) return; await api('tpl_del', { name: n }).catch(() => {}); draw(); }; }); };
  draw(); }

// ---- SCHEDULE (J 2:22pm ET 20 Dec "a custom time you can push out for all four, so if we go out to stream at 8 for members, 8:30 for all the others,
// and have a time when they end for each"): a start and an end time (New York) per place. Checked every 5s while this Studio is open.
// Members start = Go live on the site only (the others wait for their own time). Members end = end the whole stream.
const SCH_K = 'oneind_studio_sched', SCH_P = ['site', 'yt', 'yv', 'tt', 'ig'], SCH_N = { site: 'Members (site)', yt: 'YouTube', yv: 'YouTube vertical', tt: 'TikTok', ig: 'Instagram' };
let sched = (() => { try { return { on: false, rows: {}, ...JSON.parse(localStorage.getItem(SCH_K) || '{}') }; } catch { return { on: false, rows: {} }; } })();
// saved in this browser AND on the account (rtc.js sched_save), so the times come back after any refresh, on any computer
let schT = 0, schSaved = false, schPulled = false;
const schSave = () => { try { localStorage.setItem(SCH_K, JSON.stringify(sched)); } catch { /* */ } schSaved = false; clearTimeout(schT);
  schT = setTimeout(async () => { try { await api('sched_save', { sched }); schSaved = true; } catch (e) { say('The schedule could not be saved to your account: ' + e.message, true); } schMsg(); }, 250); };
const schNowET = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: (+p.hour) * 60 + (+p.minute) }; };
const hmMin = hm => { if (!/^\d\d:\d\d$/.test(hm || '')) return null; const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const hm12 = hm => { const v = hmMin(hm); if (v == null) return ''; const h = Math.floor(v / 60), m = v % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const schIn = (r, now) => { const s = hmMin(r.s), e = hmMin(r.e); if (s == null && e == null) return null; if (s == null) return now < e; if (e == null) return now >= s; return s <= e ? now >= s && now < e : now >= s || now < e; };
const schLive = p => p === 'site' ? role === 'lead' : p === 'yt' ? !!ytS : !!SOC[p].s;
const schHas = p => p === 'site' ? true : pushHas(p);
let schPrev = {}, schDone = {};
function schStart(p) {
  if (p === 'site') { if (role || !isStaff || $('#stGo').disabled) return; if (lastLive) return say('Schedule: someone else is already live, so the Studio did not take over.', true);
    if (!S.cam && !S.screen) return say('Schedule: it is time to go live for members. Turn on a camera or share a screen, then press Go live.', true);
    ytWant = false; pushOnly = true; say('Schedule: going live for members.'); goLive(); return; } /* auto go live on Starting soon was built 3:22pm and removed 3:26pm ET 20 Dec (J: "if the studio has to be up then forget about it") */
  if (role !== 'lead' || !schHas(p) || schLive(p)) return; pushSet(p, true); say(`Schedule: ${PNAME[p]} started.`); }
async function schEnd(p) {
  if (p === 'site') { if (role !== 'lead') return; const card = ytS && autoStop.card; await api('end').catch(() => {}); stopAll(card ? 'Schedule: the stream ended. YouTube shows the end card, then stops.' : 'Schedule: the stream ended at its set time.', card); if (card) cardStart(); return; }
  if (!schLive(p)) return;
  if (p === 'yt' && autoStop.card && !cardUntil) { cardStart(); say(`Schedule: YouTube shows the end card for ${cardMins()} min, then stops.`); return; }
  pushSet(p, false); say(`Schedule: ${PNAME[p]} stopped.`); }
function schTick() { if (!sched.on || !isStaff) { schPrev = {}; return; } const { day, min } = schNowET();
  for (const p of SCH_P) { const r = sched.rows[p] || {}, inw = schIn(r, min); if (inw == null) { delete schPrev[p]; continue; }
    const s = hmMin(r.s), e = hmMin(r.e);
    // start: once per day, inside the window (Members: only in the first 15 min, so opening the Studio late never surprises you; the others only while you're live)
    if (inw && s != null && schDone[p + 's'] !== day && (p === 'site' ? (min - s + 1440) % 1440 <= 15 : role === 'lead')) { schDone[p + 's'] = day; schStart(p); }
    // end: when the window closes (also when the Studio was open before an end-only time)
    if (e != null && schPrev[p] === true && !inw && schDone[p + 'e'] !== day) { schDone[p + 'e'] = day; schEnd(p); }
    schPrev[p] = inw; }
  schMsg(); }
function schMsg() { const ms = [$('#stSchMsg'), $('#stPpMsg')].filter(Boolean); if (!ms.length) return; const m = { set textContent(v) { ms.forEach(x => { x.textContent = v; }); } }; if (!sched.on) { m.textContent = 'Off. Turn it on to start and stop each place by itself.'; return; }
  const { min } = schNowET(), ev = [];
  for (const p of SCH_P) { const r = sched.rows[p] || {}; for (const [k, w] of [['s', p === 'site' ? 'goes live' : 'starts'], ['e', p === 'site' ? 'stream ends' : 'stops']]) { const v = hmMin(r[k]); if (v == null) continue; ev.push({ d: (v - min + 1440) % 1440 || 1440, t: `${SCH_N[p]} ${w} at ${hm12(r[k])}` }); } }
  const sv = schSaved ? ' ✓ Saved.' : ''; ev.sort((a, b) => a.d - b.d); m.textContent = ev.length ? `Next: ${ev[0].t} ET (in ${ev[0].d >= 60 ? Math.floor(ev[0].d / 60) + ' h ' : ''}${ev[0].d % 60} min).` + (role === 'lead' ? '' : ' Keep this Studio open with your camera or screen on.') : 'Pick a time for at least one place.'; if (sv) m.textContent += sv; }
function schPaint() { const el = $('#stSch'); if (!el) return;
  el.innerHTML = `<div class="st-sch"><label class="st-schon"><span class="st-sw"><input type="checkbox" id="stSchOn"${sched.on ? ' checked' : ''}><i></i></span><b>Run on a schedule</b></label>
    <div class="st-schg"><span></span><small>Start</small><small>End</small>${SCH_P.map(p => { const r = sched.rows[p] || {};
      return `<b>${p === 'site' ? '<span class="st-dic site">●</span>' : `<span class="st-dic ${p}">${PIC[p]}</span>`}${SCH_N[p]}</b><input type="time" data-sp="${p}" data-sk="s" value="${r.s || ''}" aria-label="${SCH_N[p]} start"><input type="time" data-sp="${p}" data-sk="e" value="${r.e || ''}" aria-label="${SCH_N[p]} end">`; }).join('')}</div>
    <p class="note" id="stSchMsg"></p><p class="note">New York time. Leave a box empty to do it by hand. Ending Members ends the whole stream. YouTube, TikTok and Instagram only start while you're live. Kept in this browser.</p>
    <button type="button" class="btn ghost sm" id="stSchClr">Clear times</button></div>`;
  $('#stSchOn').onchange = e => { sched.on = e.target.checked; schPrev = {}; schSave(); schTick(); pushTop(); };
  el.querySelectorAll('[data-sp]').forEach(i => i.oninput = i.onchange = () => { const r = sched.rows[i.dataset.sp] = sched.rows[i.dataset.sp] || {}; r[i.dataset.sk] = i.value; delete schDone[i.dataset.sp + i.dataset.sk]; schSave(); schMsg(); pushTop(); });
  $('#stSchClr').onclick = () => { sched.rows = {}; schDone = {}; schPrev = {}; schSave(); schPaint(); };
  schMsg(); }
setInterval(schTick, 5000);

// ---- CAMERAS card (J 9:07pm ET 17 Dec "add a section where we can move our cameras"): corner / free, shape, size, mirror, hide ----
const camAct = async cam => { try { const r = await api('layout', { cam }); lastLive = r.live; preview(); } catch (e) { say(e.message, true); } };
function camsBox() {
  const wrap = $('#stCamsC'); if (!wrap) return; const L = onAir() && lastLive ? withMe(lastLive) : null, can = role === 'lead' || isHead;
  wrap.hidden = false;
  const pre = !L; if (L && !(L.cams || []).length) { const el0 = $('#stCams'); el0.dataset.h = ''; el0.innerHTML = '<p class="note">Turn on a camera to set its size and spot.</p>'; return; }
  const LL = pre ? { cams: [{ uid: me || 'me', ...camPref }], people: [{ uid: me || 'me', name: 'Your camera' }] } : L;
  const nm = Object.fromEntries((LL.people || []).map(p => [p.uid, p.uid === me && !pre ? p.name + ' (you)' : p.name])), dis = can || pre ? '' : 'disabled';
  const html = (LL.cams || []).map(c => `<div class="st-camr" data-u="${esc(c.uid)}"><b>${esc(nm[c.uid] || 'Camera')}</b>
    <span class="st-seg2">${Object.entries(CORNER_NAMES).map(([k, n]) => `<button type="button" data-cn="${k}" class="${!c.free && c.corner === k ? 'on' : ''}" title="Corner" ${dis}>${n}</button>`).join('')}<button type="button" class="${c.free ? 'on' : ''}" disabled title="Drag it on the preview">Free</button></span>
    <span class="st-seg2">${[['box', '▭'], ['round', '▢'], ['circle', '◯']].map(([k, n]) => `<button type="button" data-shape="${k}" class="${(c.shape || 'round') === k ? 'on' : ''}" title="${k}" ${dis}>${n}</button>`).join('')}</span>
    <span class="st-seg2">${['s', 'm', 'l'].map(k => `<button type="button" data-size="${k}" class="${(c.size || 'm') === k ? 'on' : ''}" ${dis}>${k.toUpperCase()}</button>`).join('')}</span>
    <span class="st-seg2"><button type="button" data-mir class="${c.mirror ? 'on' : ''}" title="Mirror" ${dis}>⇋</button><button type="button" data-hide class="${c.show ? '' : 'on'}" ${dis}>${c.show ? 'Hide' : 'Hidden'}</button></span></div>`).join('');
  const act = c => { if (pre) { const { uid, ...p } = c; if (p.corner) p.free = null; setCamPref(p); return; } if (c.uid === me) { const { uid, ...p } = c; camPref = { ...camPref, ...p }; try { localStorage.setItem('oneind_studio_cam', JSON.stringify(camPref)); } catch { /* */ } } camAct(c); };
  const el = $('#stCams'); if (el.dataset.h === html) return; el.dataset.h = html; el.innerHTML = html;
  const cOf = b => { const u = b.closest('[data-u]').dataset.u; return [u, (LL.cams || []).find(x => x.uid === u) || {}]; };
  el.querySelectorAll('[data-cn]').forEach(b => b.onclick = () => { const [u] = cOf(b); act({ uid: u, corner: b.dataset.cn, show: true }); });
  el.querySelectorAll('[data-shape]').forEach(b => b.onclick = () => { const [u] = cOf(b); act({ uid: u, shape: b.dataset.shape }); });
  el.querySelectorAll('[data-size]').forEach(b => b.onclick = () => { const [u] = cOf(b); act({ uid: u, size: b.dataset.size }); });
  el.querySelectorAll('[data-mir]').forEach(b => b.onclick = () => { const [u, c] = cOf(b); act({ uid: u, mirror: !c.mirror }); });
  el.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const [u, c] = cOf(b); act({ uid: u, show: !c.show }); });
}
// RESIZE FROM ANY SIDE (J 1:51pm ET 20 Dec "size it like you can size a browser on all sides"): which edge/corner a point is on
// (n s e w, or two of them), within tol of the box's border; '' = inside. CUR maps it to the browser's resize cursor.
const edgeOf = (r, x, y, tol) => { if (x < r.left - tol || x > r.right + tol || y < r.top - tol || y > r.bottom + tol) return null;
  return (y < r.top + tol ? 'n' : y > r.bottom - tol ? 's' : '') + (x < r.left + tol ? 'w' : x > r.right - tol ? 'e' : ''); };
const CUR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
// ---- drag + resize on the preview: cameras (any layout) and screens (Free layout). Drag any edge or corner to resize. ----
function dragSetup() {
  const st = $('#stStage'); let g = null, gb = null, seedQ = null, gd = null, gs = null;
  // BANNER DRAG (J 2:42pm ET 20 Dec "i tried to move the banner and it didnt move"): grab the banner on the stream and drop it anywhere
  st.addEventListener('pointerdown', e => { if (!st.classList.contains('edit')) return; const tk = e.target.closest('.lr-tick.on');
    if (tk) { const R = st.getBoundingClientRect(), r = tk.getBoundingClientRect(); gb = { el: tk, tick: true, R, x0: e.clientX, y0: e.clientY, l: 0, t: (r.top - R.top) / R.height * 100, w: 100, h: r.height / R.height * 100 };
      Object.assign(tk.style, { top: gb.t + '%', bottom: 'auto' }); tk.classList.add('drag'); tk.setPointerCapture(e.pointerId); e.preventDefault(); e.stopImmediatePropagation(); return; }
    const el = e.target.closest('.lr-ban.on'); if (!el) return;
    const R = st.getBoundingClientRect(), r = el.getBoundingClientRect(); gb = { el, R, x0: e.clientX, y0: e.clientY, l: (r.left - R.left) / R.width * 100, t: (r.top - R.top) / R.height * 100, w: r.width / R.width * 100, h: r.height / R.height * 100 };
    Object.assign(el.style, { left: gb.l + '%', top: gb.t + '%', right: 'auto', bottom: 'auto', translate: 'none' }); el.classList.add('drag'); el.setPointerCapture(e.pointerId); e.preventDefault(); e.stopImmediatePropagation(); }, true);
  st.addEventListener('pointermove', e => { if (!gb) { const b = e.target.closest && e.target.closest('.lr-ban.on'); if (b) b.style.cursor = st.classList.contains('edit') ? 'move' : ''; const t = e.target.closest && e.target.closest('.lr-tick.on'); if (t) t.style.cursor = st.classList.contains('edit') ? 'ns-resize' : ''; return; }
    let x = gb.l + (e.clientX - gb.x0) / gb.R.width * 100, y = gb.t + (e.clientY - gb.y0) / gb.R.height * 100;
    if (Math.abs(x + gb.w / 2 - 50) < 1.5) x = 50 - gb.w / 2; x = Math.max(0, Math.min(100 - gb.w, x)); y = Math.max(0, Math.min(100 - gb.h, y)); gb.x = x; gb.y = y;
    if (!gb.tick) gb.el.style.left = x + '%'; gb.el.style.top = y + '%'; });
  const banUp = () => { if (!gb) return; const d = gb; gb = null; d.el.classList.remove('drag'); if (d.y != null) ovSave(d.tick ? { tickY: Math.round(d.y * 10) / 10 } : { banXY: { x: Math.round(d.x * 10) / 10, y: Math.round(d.y * 10) / 10 } }); };
  st.addEventListener('pointerup', banUp); st.addEventListener('pointercancel', banUp);
  st.addEventListener('pointerdown', e => {
    if (!st.classList.contains('edit')) return;
    const cb = e.target.closest('.lr-cams.pip .lr-cb'); let sv = !cb && e.target.closest('.lr-scrs[data-lay=free] .lr-scr, .lr-scrs[data-lay=pip] .lr-scr:not(:first-child)');
    // SET LAYOUTS KEEP THEIR STRUCTURE (J 5:15pm ET 20 Dec "exchange screen and camera places and make ones bigger and smaller but it keeps the structure"):
    // in Side by side, Top + bottom, Big + small and 2x2, dragging a tile onto another swaps them, dragging the line between two moves the divider
    if (!cb && !sv) { const t = e.target.closest('.lr-scrs .lr-scr'), wrap = t && t.closest('.lr-scrs'), lay = wrap && wrap.dataset.lay; if (!t || !t.srcObject || !/^(grid|split|stack|focus)$/.test(lay)) return;
      const tl = [...wrap.querySelectorAll('.lr-scr')].filter(v => v.srcObject); if (tl.length < 2) return; const W = wrap.getBoundingClientRect(), r = t.getBoundingClientRect(), ed = edgeOf(r, e.clientX, e.clientY, 10) || '';
      const inner = ed.length === 1 && ((ed === 'e' && r.right < W.right - 8) || (ed === 'w' && r.left > W.left + 8) || (ed === 's' && r.bottom < W.bottom - 8) || (ed === 'n' && r.top > W.top + 8));
      const canC = (lay === 'grid') || (lay === 'split' && tl.length === 2) || lay === 'focus', canR = (lay === 'grid' && tl.length > 2) || (lay === 'stack' && tl.length === 2);
      if (inner && ((/[ew]/.test(ed) && canC) || (/[ns]/.test(ed) && canR))) { const liveNow = onAir() && !!lastLive, base = { ...((liveNow ? (lastLive.frac || (lastLive.layout || {}).frac) : fracPref) || {}) }; if (lay === 'grid' && tl.length === 4 && base.c2 == null) base.c2 = base.c || 0.5;
        gd = { wrap, W, liveNow, base, ax: /[ew]/.test(ed) ? (lay === 'grid' && tl.length === 4 && tl.indexOf(t) >= 2 ? 'c2' : 'c') : 'r' }; }
      else { gs = { el: t, wrap, x0: e.clientX, y0: e.clientY, to: null }; t.classList.add('swapping'); }
      t.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    const el = cb || sv; if (!el) return;
    const R = st.getBoundingClientRect(), r = el.getBoundingClientRect();
    const resize = edgeOf(r, e.clientX, e.clientY, 12) || '';
    g = { el, cam: !!cb, hasH: /%$/.test(el.style.height || ''), id: cb ? cb.dataset.u : sv.dataset.sid, R, x0: e.clientX, y0: e.clientY, l: (r.left - R.left) / R.width * 100, t: (r.top - R.top) / R.height * 100, w: r.width / R.width * 100, h: r.height / R.height * 100, ar: r.height / r.width, resize };
    el.classList.add('drag'); if (!cb) el.style.zIndex = '99'; el.setPointerCapture(e.pointerId); e.preventDefault();
  });
  st.addEventListener('pointermove', e => {
    if (gd) { const v = gd.ax === 'r' ? (e.clientY - gd.W.top) / gd.W.height : (e.clientX - gd.W.left) / gd.W.width; gd.v = Math.round(Math.max(0.15, Math.min(0.85, v)) * 1000) / 1000; const f = { ...gd.base, [gd.ax]: gd.v }; gd.f = f; if (gd.liveNow) fracLocal = f; else fracPref = f; preview(); return; }
    if (gs) { const dx = e.clientX - gs.x0, dy = e.clientY - gs.y0; gs.moved = gs.moved || Math.hypot(dx, dy) > 6; gs.el.style.transform = `translate(${dx}px,${dy}px) scale(.92)`; const to = document.elementsFromPoint(e.clientX, e.clientY).find(x => x !== gs.el && x.classList && x.classList.contains('lr-scr') && gs.wrap.contains(x) && x.srcObject) || null;
      if (to !== gs.to) { if (gs.to) gs.to.classList.remove('swap-to'); gs.to = to; if (to) to.classList.add('swap-to'); } return; }
    if (!g) { const sv = e.target.closest('.lr-cb, .lr-scr'); if (sv && st.classList.contains('edit')) { const r = sv.getBoundingClientRect(), ed = edgeOf(r, e.clientX, e.clientY, 12); sv.style.cursor = ed ? CUR[ed] : ''; } return; }
    const dx = (e.clientX - g.x0) / g.R.width * 100, dy = (e.clientY - g.y0) / g.R.height * 100;
    if (g.resize && g.resize.length === 1) { const ed = g.resize; // a SIDE of a screen: only the width or only the height changes, the picture is cropped to the box (J 5:03pm ET 20 Dec "customize the width and length")
      let nw = g.w, nh = g.h, nx = g.l, ny = g.t; if (ed === 'e') nw = g.w + dx; if (ed === 'w') { nw = g.w - dx; } if (ed === 's') nh = g.h + dy; if (ed === 'n') { nh = g.h - dy; }
      nw = Math.max(8, Math.min(100, nw)); nh = Math.max(6, Math.min(110, nh)); if (ed === 'w') nx = g.l + g.w - nw; if (ed === 'n') ny = g.t + g.h - nh; g.nw = nw; g.nh = nh; g.nx = nx; g.ny = ny; }
    else if (g.resize) { const ed = g.resize, k = g.R.width / g.R.height; // picture keeps its shape: width follows whichever side is pulled
      let nw = ed.includes('e') ? g.w + dx : ed.includes('w') ? g.w - dx : g.w;
      if (!/[ew]/.test(ed)) nw = g.w + (ed.includes('s') ? dy : -dy) / (g.ar * k);
      else if (/[ns]/.test(ed)) { const byY = g.w + (ed.includes('s') ? dy : -dy) / (g.ar * k); if (Math.abs(byY - g.w) > Math.abs(nw - g.w)) nw = byY; }
      nw = Math.max(8, Math.min(100, nw)); const nh = nw * g.ar * k; g.nw = nw;
      g.nx = ed.includes('w') ? g.l + (g.w - nw) : /[ew]/.test(ed) ? g.l : g.l + (g.w - nw) / 2;
      g.ny = ed.includes('n') ? g.t + (g.h - nh) : ed.includes('s') ? g.t : g.t + (g.h - nh) / 2; if (g.hasH) g.nh = nh; } else { g.nx = Math.max(-10, Math.min(95, g.l + dx)); g.ny = Math.max(-10, Math.min(95, g.t + dy)); }
    if (g.cam) g.el.classList.add('free');
    g.el.style.left = (g.nx ?? g.l) + '%'; g.el.style.top = (g.ny ?? g.t) + '%'; g.el.style.width = (g.nw ?? g.w) + '%';
    if (g.nh != null) { g.el.style.height = g.nh + '%'; g.el.style.aspectRatio = 'auto'; g.el.style.objectFit = 'cover'; }
  });
  const end = async () => {
    if (gd) { const d = gd; gd = null; if (d.v == null) return;
      if (!d.liveNow) { fracPref = d.f; try { localStorage.setItem('oneind_studio_frac', JSON.stringify(fracPref)); } catch { /* */ } preview(); if (!lastLive) deskPost({ frac: fracPref }); return; }
      fracLocal = d.f; preview(); try { lastLive = (await api('layout', { frac: d.f })).live; } catch (e) { say(e.message, true); } fracLocal = null; preview(); return; }
    if (gs) { const d = gs; gs = null; d.el.classList.remove('swapping'); d.el.style.transform = ''; if (d.to) d.to.classList.remove('swap-to'); if (!d.to || !d.moved) return;
      const keys = [...d.wrap.querySelectorAll('.lr-scr')].filter(v => v.srcObject).map(v => ordKey(v.dataset.sid)), a = keys.indexOf(ordKey(d.el.dataset.sid)), b = keys.indexOf(ordKey(d.to.dataset.sid)); if (a < 0 || b < 0) return; [keys[a], keys[b]] = [keys[b], keys[a]];
      if (!onAir() || !lastLive) { ordPref = keys; try { localStorage.setItem('oneind_studio_ord', JSON.stringify(ordPref)); } catch { /* */ } preview(); if (!lastLive) deskPost({ ord: ordPref }); return; }
      ordLocal = keys; preview(); try { lastLive = (await api('layout', { ord: keys })).live; } catch (e) { say(e.message, true); } ordLocal = null; preview(); return; }
    if (!g) return; const d = g; g = null; d.el.classList.remove('drag');
    if (d.nx === undefined && d.nw === undefined) return;
    const r1 = n => Math.round(n * 10) / 10, x = r1(d.nx ?? d.l), y = r1(d.ny ?? d.t), w = r1(d.nw ?? d.w), hx = d.nh != null || d.hasH ? { h: r1(d.nh ?? d.h) } : {}; if (seedQ) { try { await seedQ; } catch { /* */ } seedQ = null; }
    if (!onAir() || !lastLive) { /* before going live: remember it here, sent when you go live (J 10:54pm ET 17 Dec) */
      if (d.cam && d.id && d.id !== me && d.id !== 'me' && d.id !== 'mecam') { deskCam(d.id, { free: { x, y, w, ...hx } }); preview(); } /* someone else's camera: move theirs, never mine */
      else if (d.cam) setCamPref({ free: { x, y, w, ...hx } }); else { spPref = { ...spPref, [d.id]: { x, y, w, ...hx } }; try { localStorage.setItem('oneind_studio_spos', JSON.stringify(spPref)); } catch { /* */ } preview(); if (!lastLive) deskPost({ spos: spPref }); }
      return; }
    try { const r = d.cam ? await api('layout', { cam: { uid: d.id, free: true, x, y, w, ...hx } }) : await api('layout', { spos: { id: d.id, x, y, w, ...hx } });
      if (!d.cam) spLocal[d.id] = { x, y, w, ...hx }; lastLive = r.live; preview(); } catch (e) { say(e.message, true); } };
  st.addEventListener('pointerup', end); st.addEventListener('pointercancel', end);
}
// ---- BANNERS & OVERLAYS (StreamYard-style) ----
async function fireEffect(k,text){const anim={k,text,at:Date.now()/1000};if(!role&&!lastLive){stg.overlay({...ovNow,anim});return}if(!role&&lastLive){say('Join the stream to play an effect.',true);return}await ovSave({anim})}
const ovSave = async patch => { try { const r = await api('overlay', { ov: patch }); ovNow = r.ov; if (lastLive) lastLive.ov = r.ov; preview(); ovBox(); if (patch.auto) autoBox(); } catch (e) { say(e.code === 'notlead' ? 'Only the lead can change the overlays while live.' : e.message, true); } };
let bEdit = null;
const bDesign = o => { const r = (k, lab, min, max, d, unit) => { const val = o[k] ?? d; return `<span>${lab}</span><div class="st-bdr"><input type="range" data-bd="${k}" min="${min}" max="${max}" step="1" value="${val}"><output>${k === 'banW' && !+val ? 'Auto' : val + unit}</output></div>`; },
    c = (k, lab, d) => `<span>${lab}</span><div class="st-bdr"><input type="color" data-bd="${k}" value="${esc(o[k] || d)}">${o[k] ? `<button type="button" class="st-ib" data-bclr="${k}">Theme</button>` : '<small>theme color</small>'}</div>`;
  return `<details class="st-bdd" ${bDOpen ? 'open' : ''}><summary>🎨 Banner design</summary><div class="st-bdes">${r('banW', 'Width', 0, 96, 0, '%')}${r('banSz', 'Text size', 50, 250, 100, '%')}${r('banPad', 'Thickness', 40, 300, 100, '%')}${r('banRad', 'Corners', 0, 40, 10, 'px')}
    <span>Font</span><div class="st-bdr"><select data-bd="banFont">${[['inter', 'Clean'], ['anton', 'Bold headline'], ['round', 'Rounded'], ['mono', 'Terminal'], ['serif', 'Classic']].map(([k, n]) => `<option value="${k}" ${(o.banFont || 'inter') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="st-chk"><input type="checkbox" data-bd="banUp" ${o.banUp ? 'checked' : ''}> ALL CAPS</label><label class="st-chk"><input type="checkbox" data-bd="banIt" ${o.banIt ? 'checked' : ''}> <i>Italic</i></label></div>
    <span>Align</span><div class="st-bdr"><select data-bd="banAlign">${[['left', 'Left'], ['center', 'Center'], ['right', 'Right']].map(([k, n]) => `<option value="${k}" ${(o.banAlign || 'left') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    ${r('banSubSz', '2nd line size', 50, 200, 100, '%')}${r('banLs', 'Letter spacing', 0, 30, 0, '')}
    ${c('banTxt', 'Text color', '#ffffff')}${c('banSub', '2nd line color', '#cfd8d2')}${c('banBg', 'Background', '#0b0f0d')}${r('banOp', 'See-through', 20, 100, 100, '%')}${c('banBd', 'Border', '#39ff14')}${r('banBdw', 'Border size', 0, 8, 0, 'px')}
    <span>Effects</span><div class="st-bdr"><label class="st-chk"><input type="checkbox" data-bd="banGlow" ${o.banGlow ? 'checked' : ''}> Glow</label><label class="st-chk"><input type="checkbox" data-bd="banShd" ${o.banShd !== false ? 'checked' : ''}> Shadow</label><label class="st-chk"><input type="checkbox" data-bd="banAnim" ${o.banAnim ? 'checked' : ''}> Pulse</label></div>
    <span></span><div class="st-bdr"><button type="button" class="st-ib" id="ovBReset">Reset design</button></div></div></details>`; };
let bDOpen = false;
function ovBox() {
  const el = $('#stOv'); if (!el) return; const o = ovNow || { banners: [] };
  const tl = o.timer ? Math.max(0, Math.round(o.timer.until - Date.now() / 1000)) : 0;
  el.innerHTML = `<div class="st-ovh"><div class="st-ovcol"><div class="st-ovt">Look</div><div class="st-ovrow"><label>Brand color <input type="color" id="ovCol" value="${esc(o.color || '#39ff14')}"></label>
      <label>Theme <select id="ovSty">${[['brand', 'Brand color'], ['dark', 'Dark'], ['glass', 'Glass'], ['light', 'Light'], ['neon', 'Neon glow'], ['news', 'News desk'], ['blue', 'Blue'], ['purple', 'Purple'], ['red', 'Red alert'], ['gold', 'Gold']].map(([k, n]) => `<option value="${k}" ${o.style === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="st-chk"><input type="checkbox" id="ovNames" ${o.names !== false ? 'checked' : ''}> Name tags</label></div>
    <div class="st-ovrow"><label class="st-chk"><input type="checkbox" id="ovLogo" ${o.logo ? 'checked' : ''}> Logo</label>
      <select id="ovLogoAt" aria-label="Logo spot">${[['tr', 'Top right'], ['tl', 'Top left'], ['br', 'Bottom right'], ['bl', 'Bottom left']].map(([k, n]) => `<option value="${k}" ${o.logoAt === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <label class="st-chk"><input type="checkbox" id="ovBLg" ${o.banLogo ? 'checked' : ''}> Logo on banner</label></div>
    <div class="st-ovrow"><label>Banner spot <select id="ovBanAt">${[['bl', 'Bottom left'], ['bc', 'Bottom middle'], ['br', 'Bottom right'], ['tl', 'Top left'], ['tc', 'Top middle'], ['tr', 'Top right']].map(([k, n]) => `<option value="${k}" ${(o.banAt || 'bl') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="st-ovrow"><label class="st-chk"><input type="checkbox" id="ovScroll" ${o.scroll ? 'checked' : ''}> Scroll banners as a ticker</label>
      <label>at <select id="ovTickAt"><option value="bottom">Bottom</option><option value="top" ${o.tickAt === 'top' ? 'selected' : ''}>Top</option></select></label>
      <label class="st-spd">Speed <small>slow</small><input type="range" id="ovSpd" min="1" max="10" step="1" value="${o.speed || 5}"><small>fast</small></label></div>
    ${bDesign(o)}</div><div class="st-ovcol"><div class="st-ovt">Banners</div><div class="st-bans">${(o.banners || []).map(b => `<div class="st-ban ${o.show === b.id ? 'on' : ''}" data-id="${esc(b.id)}"><div><b>${esc(b.text)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</div>
      <button type="button" class="st-ib" data-bedit title="Edit text">✎</button><button type="button" class="st-ib" data-bshow>${o.show === b.id ? 'Hide' : 'Show'}</button><button type="button" class="st-ib" data-bdel title="Delete">✕</button></div>`).join('') || '<p class="note">No banners yet. Add one below, then press Show while live.</p>'}</div>
    <form class="st-banf" id="ovBanF"><input name="t" maxlength="140" placeholder="Banner text, like: ES long from 6,850 · Target 6,880" required value="${esc(bEdit ? bEdit.text : '')}"><input name="s" maxlength="80" placeholder="Second line (optional)" value="${esc(bEdit ? bEdit.sub || '' : '')}"><button class="btn sm">${bEdit ? 'Save banner' : 'Add banner'}</button>${bEdit ? '<button type="button" class="st-ib" id="ovBanX">Cancel</button>' : ''}</form>
    </div><div class="st-ovcol"><div class="st-ovt">Countdown &amp; chat</div><div class="st-ovrow"><b class="st-ovl">Countdown</b>${tl ? `<span class="st-tmrv">${o.timer.label || 'Back in'} ${Math.floor(tl / 60)}:${String(tl % 60).padStart(2, '0')}</span><button type="button" class="st-ib" id="ovTStop">Stop</button>`
      : `<input id="ovTMin" type="number" min="1" max="240" value="5" aria-label="Minutes"><small>min</small><input id="ovTLab" maxlength="40" value="Back in" aria-label="Label"><button type="button" class="st-ib" id="ovTGo">Start</button>`}</div>
    ${o.msg ? `<div class="st-ovrow st-msgon"><span>💬 On stream: <b>${esc(o.msg.name)}</b> ${esc(o.msg.text.slice(0, 60))}</span><button type="button" class="st-ib" id="ovMsgOff">Hide message</button></div>` : '<p class="note">Tip: press 📺 next to a chat message to show it on the stream.</p>'}</div></div>`;
  const v = q => el.querySelector(q);
  if (v('.st-bdd')) v('.st-bdd').ontoggle = e => { bDOpen = e.target.open; };
  v('#ovCol').onchange = e => ovSave({ color: e.target.value }); v('#ovSty').onchange = e => ovSave({ style: e.target.value });
  v('#ovNames').onchange = e => ovSave({ names: e.target.checked }); v('#ovLogo').onchange = e => ovSave({ logo: e.target.checked });
  v('#ovLogoAt').onchange = e => ovSave({ logoAt: e.target.value, logo: true }); v('#ovBLg').onchange = e => ovSave({ banLogo: e.target.checked }); v('#ovBanAt').onchange = e => ovSave({ banAt: e.target.value, banXY: null });
  v('#ovTickAt').onchange = e => ovSave({ tickAt: e.target.value, tickY: null }); v('#ovSpd').onchange = e => ovSave({ speed: +e.target.value }); v('#ovScroll').onchange = e => ovSave({ scroll: e.target.checked });
  el.querySelectorAll('[data-bshow]').forEach(b => b.onclick = () => { const id = b.closest('[data-id]').dataset.id; ovSave({ show: o.show === id ? null : id }); });
  el.querySelectorAll('[data-bdel]').forEach(b => b.onclick = () => { const id = b.closest('[data-id]').dataset.id; ovSave({ banners: o.banners.filter(x => x.id !== id), show: o.show === id ? null : o.show }); });
  v('#ovBanF').onsubmit = e => { e.preventDefault(); const f = e.target, nb = { text: f.t.value, sub: f.s.value };
    const list = bEdit ? (o.banners || []).map(x => x.id === bEdit.id ? { ...x, ...nb } : x) : [...(o.banners || []), { id: uid8(), ...nb }]; bEdit = null; ovSave({ banners: list }); };
  if (v('#ovBanX')) v('#ovBanX').onclick = () => { bEdit = null; ovBox(); };
  el.querySelectorAll('[data-bedit]').forEach(b => b.onclick = () => { const id = b.closest('[data-id]').dataset.id; bEdit = (o.banners || []).find(x => x.id === id) || null; ovBox(); const t = el.querySelector('#ovBanF [name=t]'); if (t) { t.focus(); t.select(); } });
  /* banner design: sliders show the number while dragging, save on release */
  el.querySelectorAll('[data-bd]').forEach(i => { const k = i.dataset.bd, out = i.parentElement.querySelector('output');
    if (i.type === 'range') i.oninput = () => { if (out) out.textContent = i.value === '0' && k === 'banW' ? 'Auto' : i.value + ({ banRad: 'px', banBdw: 'px', banLs: '' }[k] ?? '%'); };
    i.onchange = () => ovSave({ [k]: i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value }); });
  el.querySelectorAll('[data-bclr]').forEach(b => b.onclick = () => ovSave({ [b.dataset.bclr]: '' }));
  if (v('#ovBReset')) v('#ovBReset').onclick = () => ovSave({ banW: 0, banSz: 100, banPad: 100, banRad: 10, banOp: 100, banFont: 'inter', banAlign: 'left', banTxt: '', banSub: '', banBg: '', banUp: false, banIt: false, banSubSz: 100, banLs: 0, banBd: '', banBdw: 0, banGlow: false, banShd: true, banAnim: false });
  if (v('#ovTGo')) v('#ovTGo').onclick = () => { const m = Math.max(1, Math.min(240, +v('#ovTMin').value || 5)); ovSave({ timer: { until: Math.floor(Date.now() / 1000) + m * 60, label: v('#ovTLab').value } }); };
  if (v('#ovTStop')) v('#ovTStop').onclick = () => ovSave({ timer: null });
  if (v('#ovMsgOff')) v('#ovMsgOff').onclick = () => ovSave({ msg: null });
}
// ---- ANIMATIONS (J 10:07pm ET 17 Dec): one press plays it on every viewer's screen, on YouTube and in recordings
const ANIMS = [['intro', '🐂', 'Intro', 'Full-screen title: the bull, #1 INDICATORS, LIVE, then a wipe to the stream'], ['open', '🔔', 'Market open', 'Lower third: 9:30 ET · MARKET IS OPEN'], ['charge', '⚡', 'Stinger', 'A quick green wipe with the bull, to cover a scene change'],
  ['target', '🎯', 'Target hit', 'Lower third: TRADE UPDATE · TARGET HIT + your text'], ['aplus', '🏆', 'A+ setup', 'Cyan lower third: SETUP ALERT · A+ SETUP + your text'], ['stop', '🛑', 'Stopped out', 'Red lower third: STOPPED OUT · Risk managed. Next one.'],
  ['rain', '🎉', 'Celebrate', 'The bull pops with a burst of green sparks'], ['cta', '🌐', 'Website', 'Lower third on the right: 1INDICATORS.COM · Join the Member Zone'],
  // pack 2 (J 10:33pm ET 17 Dec): looks from the live thumbnails
  ['welive', '🔴', "We're live", "Full screen: glitch WE'RE LIVE. with the charging circuit bull + 1INDICATORS.COM"], ['grid', '🟩', 'Live grid', 'Full screen: neon grid floor, bull head, big LIVE'], ['onair', '🚨', 'On air', 'Red neon ON AIR sign flickers on + WE\'RE TRADING LIVE'],
  ['bulllive', '🐃', 'Bull is live', 'Bottom: THE BULL IS LIVE. with the standing circuit bull'], ['soaw', '🗽', 'So are we', "MARKET'S OPEN. SO ARE WE. with the bull on the left"], ['locked', '🎯', 'Locked in', 'Target reticle on the bull: LOCKED IN. (REC · LIVE TRADING)'],
  ['long', '🟢', 'Long', 'Trade call card: LONG with candles climbing + your text'], ['short', '🔴', 'Short', 'Trade call card: SHORT with candles falling + your text'], ['be', '🛡️', 'Breakeven', 'Cyan lower third: STOP TO BREAKEVEN · Risk off. Free trade.'],
  ['levels', '📏', 'Levels', 'Neon level lines sweep across + #1STRAT LEVELS LOADED'], ['news', '⚠️', 'News alert', 'Hazard-striped NEWS ALERT bar on top + your text'], ['run', '🐂', 'Bull run', 'Stinger: the circuit bull charges across the screen'],
  ['green', '💚', 'Green day', 'Full screen close: SESSION CLOSED · GREEN DAY'],
  ["tap","◎","Level tap","Level touched"], ["breakout","↗","Breakout","Breakout"], ["reject","↘","Rejection","Level rejected"], ["partial","◔","Partial exit","Partial exit"], ["trail","⇡","Stop moved","Stop adjusted"], ["flat","―","Flat","Position closed"]];
/* J 11:17pm ET 17 Dec "categorize each animation for different things": one labeled, colored group per job */
const ANGRP = [['Going live', ['intro', 'welive', 'grid', 'onair', 'bulllive', 'soaw'], 'live'], ['Market', ['open', 'levels', 'news', 'green', 'tap','breakout','reject'], 'mkt'], ['Trade call', ['long', 'short', 'aplus'], 'call'],
  ['Trade result', ['target', 'be', 'stop','partial','trail','flat'], 'res'], ['Hype', ['charge', 'run', 'locked', 'rain'], 'hype'], ['Promo', ['cta'], 'promo']];
function anBox() {
  const el = $('#stAn'); if (!el) return; if (!isStaff) { el.closest('section').hidden = true; if ($('#stAnTop')) $('#stAnTop').hidden = true; return; }
  const AN = Object.fromEntries(ANIMS.map(a => [a[0], a]));
  const top = $('#stAnTop'); /* J 11:24pm ET 17 Dec: animation buttons top right, above the chat */
  if (top) top.innerHTML = `<div class="st-antabs" role="tablist">${ANGRP.map(([g, , c]) => `<button type="button" role="tab" class="st-antab st-ang-${c}" data-ag="${c}">${g}</button>`).join('')}</div>` + ANGRP.map(([g, ks, c]) => `<div class="st-ang st-ang-${c}" data-ag="${c}"><small>${g}</small>` + ks.filter(k => AN[k]).map(k => AN[k]).map(([k, ic, n, d]) => `<button type="button" class="st-anb" data-an="${k}" title="${esc(n + ': ' + d)}"><i>${ic}</i><span>${n}</span></button>`).join('') + '</div>').join('');
  if (top) { /* J 11:42pm ET 17 Dec: tabs on top of the animations, one group at a time */
    let cur = 'live'; try { cur = localStorage.getItem('oneind_studio_antab') || 'live'; } catch { /* */ } if (!ANGRP.some(g => g[2] === cur)) cur = 'live';
    const pick = k => { top.querySelectorAll('[data-ag]').forEach(x => x.classList.toggle('on', x.dataset.ag === k)); try { localStorage.setItem('oneind_studio_antab', k); } catch { /* */ } };
    top.querySelectorAll('.st-antab').forEach(b => b.onclick = () => pick(b.dataset.ag)); pick(cur); }
  el.innerHTML = `<p class="note st-anhint">Text here goes on the next animation you play.</p>` + `
    <input id="stAnT" maxlength="60" placeholder="Custom text (optional), like: +30 points on ES" aria-label="Text for the animation"><div id="stAuto2" class="st-auto"></div>`;
  document.querySelectorAll('#stAnTop [data-an], #stAn [data-an]').forEach(b => b.onclick = async () => { b.classList.add('go'); setTimeout(() => b.classList.remove('go'), 900); await fireEffect(b.dataset.an,$('#stAnT').value.trim()); });
}
// ---- AUTO-PLAY: animations on a timer (J 10:37pm ET 17 Dec). Rules are saved with the overlays; the lead's Studio plays them while live. ----
const etNow = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour12: false, hour: '2-digit', minute: '2-digit', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { hm: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, day: `${p.year}-${p.month}-${p.day}`, wk: !['Sat', 'Sun'].includes(p.weekday) }; };
const autoLast = (() => { try { return JSON.parse(localStorage.getItem('oneind_studio_auto') || '{}'); } catch { return {}; } })();
const autoMark = (id, v) => { autoLast[id] = v; try { localStorage.setItem('oneind_studio_auto', JSON.stringify(autoLast)); } catch { /* */ } };
function autoBox() {
  const el = $('#stAuto2'); if (!el) return; const rules = (ovNow && ovNow.auto) || [], AN = Object.fromEntries(ANIMS.map(a => [a[0], a]));
  const opt = k => ANIMS.map(([a, ic, n]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${ic} ${n}</option>`).join('');
  el.innerHTML = `<div class="st-ant st-autoh">⏱ Auto-play <small>plays on its own while you're live</small></div>
    ${rules.map(r => `<div class="st-aur ${r.on ? '' : 'off'}" data-id="${esc(r.id)}"><div class="st-aul"><b>${AN[r.k] ? AN[r.k][1] + ' ' + esc(AN[r.k][2]) : r.k}</b><small>${r.mode === 'at' ? `at ${esc(r.at)} ET · ${r.days === 'all' ? 'every day' : 'Mon-Fri'}` : `every ${r.min} min`}${r.text ? ' · ' + esc(r.text) : ''}</small></div>
      <label class="st-sw" title="On or off"><input type="checkbox" data-aon ${r.on ? 'checked' : ''}><i></i></label><button type="button" class="st-ib" data-adel title="Delete">✕</button></div>`).join('') || '<p class="note">Nothing set yet. Example: Website every 15 min, Market open at 09:30.</p>'}
    <form class="st-auf" id="stAuF"><select name="k" aria-label="Animation">${opt('cta')}</select>
      <select name="mode" aria-label="When"><option value="every">Every</option><option value="at">At a time</option></select>
      <span class="st-aue"><input name="min" type="number" min="1" max="240" value="15" aria-label="Minutes"><small>min</small></span>
      <span class="st-aua" hidden><input name="at" type="time" value="09:30" aria-label="Time ET"><select name="days" aria-label="Days"><option value="wk">Mon-Fri</option><option value="all">Every day</option></select></span>
      <input name="text" maxlength="60" placeholder="Text (optional)" aria-label="Text">
      <button class="btn sm">+ Add</button></form>`;
  const f = el.querySelector('#stAuF'); f.mode.onchange = () => { const at = f.mode.value === 'at'; f.querySelector('.st-aue').hidden = at; f.querySelector('.st-aua').hidden = !at; };
  f.onsubmit = e => { e.preventDefault(); ovSave({ auto: [...rules, { id: uid8(), k: f.k.value, mode: f.mode.value, min: +f.min.value || 15, at: f.at.value || '09:30', days: f.days.value, text: f.text.value.trim(), on: true }] }); };
  el.querySelectorAll('[data-aon]').forEach(c => c.onchange = () => { const id = c.closest('[data-id]').dataset.id; ovSave({ auto: rules.map(r => r.id === id ? { ...r, on: c.checked } : r) }); });
  el.querySelectorAll('[data-adel]').forEach(b => b.onclick = () => { const id = b.closest('[data-id]').dataset.id; ovSave({ auto: rules.filter(r => r.id !== id) }); });
}
setInterval(() => {
  if (!live() || role !== 'lead' || !ovNow || !(ovNow.auto || []).length) return;
  const t = Math.floor(Date.now() / 1000), et = etNow(), st = Math.floor((started || Date.now()) / 1000);
  for (const r of ovNow.auto) { if (!r.on) continue;
    let go = false;
    if (r.mode === 'every') { const last = Math.max(+autoLast[r.id] || 0, st); go = t - last >= r.min * 60; }
    else { const [h, m] = r.at.split(':').map(Number), [h2, m2] = et.hm.split(':').map(Number), d = (h2 * 60 + m2) - (h * 60 + m); go = d >= 0 && d < 3 && autoLast[r.id] !== et.day && (r.days === 'all' || et.wk); }
    if (go) { autoMark(r.id, r.mode === 'every' ? t : et.day); ovSave({ anim: { k: r.k, text: r.text || '', at: t } }); break; } /* one at a time */
  }
}, 10000);
// ---- RECORD what members see to a file (like StreamYard's recordings), using the same mix as Send to YouTube ----
// Two recordings (J 4:29pm ET 20 Dec "can it be 2 now, one of the livestream and one of the vertical"): #stRec = the wide stream, #stRecV = the vertical
// (the look of the app tab picked in the Vertical panel). They run on their own, so both can record at once.
const recs = { w: null, v: null };
async function toggleRecOf(kind) {
  const b = $(kind === 'v' ? '#stRecV' : '#stRec'), name = kind === 'v' ? 'Vertical' : 'Record';
  if (recs[kind]) { recs[kind].stop(); return; }
  try {
    const vp = kind === 'v' ? (() => { const p = vertP, f = verticalPainter($('#stStage'), () => loadOpts(p), vertCam, vertScrOf(() => p)); return () => f(false); })() : undefined;
    recs[kind] = await recStart({ box: $('#stStage'), tracks: ytTracks, paint: vp, done: (blob, ext) => { recs[kind] = null; b.classList.remove('on'); b.querySelector('b').textContent = name;
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `1indicators-${kind === 'v' ? 'vertical' : 'stream'}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.${ext}`; document.body.append(a); a.click(); a.remove();
      say((kind === 'v' ? 'Vertical recording' : 'Recording') + ' saved to your Downloads folder.'); } });
    b.classList.add('on'); const t0 = Date.now(); const tick = () => { if (!recs[kind]) return; const s2 = Math.floor((Date.now() - t0) / 1000); b.querySelector('b').textContent = `${Math.floor(s2 / 60)}:${String(s2 % 60).padStart(2, '0')}`; setTimeout(tick, 500); }; tick();
  } catch (e) { recs[kind] = null; say('Recording could not start: ' + e.message, true); }
}
const toggleRec = () => toggleRecOf('w');

export async function start() {
  const r = await state();
  if (r.error === 'signin') { box.innerHTML = '<p class="note">Log in first.</p>'; return; }
  if (!r.me || !(r.me.host || r.me.invited)) { box.innerHTML = '<p class="note">The studio is for the head admin and employees, and for members the host invites on stream.</p>'; return; }
  studioAdmin=!!r.me.head; me = r.me.uid; isHead = !!r.me.head || !!r.me.host; /* J 11:39pm ET 17 Dec: employees get every Studio control */ isStaff = !!r.me.host; lastLive = r.live || null;
  ui(); stg = stage($('#stStage')); ovNow = r.ov || null;
  if(r.ytm)ytMeta={...r.ytm,loaded:1};
  myAsks = r.myAsks || {};
  ytChatTabs(); ytExtras(); schPaint();
  mountChat($('#stChat'), { title: 'Stream chat', onShow: isStaff ? m => ovSave({ msg: { name: m.name, text: m.text } }) : null });
  dragSetup(); $('#stRec').onclick = toggleRec; { const rv = document.createElement('button'); rv.type = 'button'; rv.className = 'st-rec st-recv'; rv.id = 'stRecV'; rv.title = 'Record the vertical (9:16) version to a video file on this computer. Uses the app tab picked in the Vertical panel.'; rv.innerHTML = '<i></i><b>Vertical</b>'; $('#stRec').after(rv); rv.onclick = () => toggleRecOf('v'); $('#stRec').title = 'Record the wide stream (what members see) to a video file on this computer'; } if (isStaff) ovBox(); else box.querySelector('.st-ovc').hidden = true;
  // keyboard: 1-5 scenes, M mute (not while typing)
  addEventListener('keydown', e => { if (box.querySelector('dialog[open]') || e.repeat || e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return; const sc = ['soon', 'live', 'brb'][+e.key - 1]; if (sc && isStaff) { pickScene(sc); e.preventDefault(); } else if (e.key === 'm' || e.key === 'M') { muted = !muted; applyMute(); thumbs(); } });
  // J 8:46pm ET 17 Dec "stream as big as it can be ... settings below ... a collapsable live chat on the right"
  const chatSet = c => { $('#stGrid').classList.toggle('nochat', c); $('#stChatT b').textContent = c ? 'Chat' : 'Hide chat'; const sh = $('#stChatShow'); if (sh) sh.hidden = !c; try { localStorage.setItem('oneind_studio_chat', c ? '0' : '1'); } catch { /* private */ } };
  chatSet(localStorage.getItem('oneind_studio_chat') === '0'); $('#stChatT').onclick = () => chatSet(!$('#stGrid').classList.contains('nochat'));
  if (!isStaff) { box.querySelector('.st-scenes').hidden = true; $('#stScNote').hidden = true; }
  else { ytHas = !!r.me.yt; $('#stYtG').hidden = false; $('#stYtTab').hidden = false; ytPaint(); if (!schPulled) { schPulled = true; if (r.me.sched && typeof r.me.sched === 'object') { sched = { on: false, rows: {}, ...r.me.sched }; try { localStorage.setItem(SCH_K, JSON.stringify(sched)); } catch { /* */ } schPaint(); const pp = $('#stPushPop'); if (pp) pp.dataset.sig = ''; } else if (sched.on || Object.keys(sched.rows || {}).length) schSave(); }
    SOC.yv.has = !!r.me.yv; SOC.tt.has = !!r.me.tt; SOC.ig.has = !!r.me.ig; socPaint(); vertPaint(); pushInit(); }
  /* J 10:03am ET 20 Dec: voice box = the Dashboard's voice box (Join, volume, Mute, faces) + the stream controls under it; Join uses the Studio mic when one is picked */
  mountVoice($('#stVcp'), { panel: true }); { const j = $('#stVcp .vc-join'); if (j) j.onclick = () => $('#stVJoin').click(); }
$('#stVJoin').onclick = async () => { if (vIn()) await vLeave(false); else { await vJoin(S.mic || undefined); if (window.__vc) window.__vc.voice.forEach(v => v.audio && v.audio.play().catch(() => {})); } vPaint(); poll(); };
  $('#stVMute').onclick = vMicToggle; if ($('#stVMic')) $('#stVMic').onclick = vMicToggle; if ($('#stVHJoin')) $('#stVHJoin').onclick = () => $('#stVJoin').click();
  prog = new Program(stg, () => peer || wpeer, { me, local: () => S, sys: false }); prog.extra = vertExtra; prog.unmute(); /* the studio hears the others on stream, never its own mic or screen sound */
  if (!r.setup) say('Not switched on yet: RTC_APP_ID and RTC_APP_SECRET need adding in Cloudflare (Settings > Variables and Secrets). You can still test your camera, mic and scenes here.', true);
  $('#stCamOn').onchange = e => { if(e.target.checked)return enableDevice('cam');$('#stCamSel').value='';setCam(); };
  $('#stLiveSw').onchange = e => { e.target.checked = !!role; $('#stGo').click(); };
  if ($('#stVsAll')) $('#stVsAll').onchange = async e => { try { vsNow = (await api('voice_stream', { all: e.target.checked })).vs; } catch (x) { e.target.checked = !!vsNow.all; say(x.message, true); } poll(); };
  $('#stVoiceSw').onchange = e => { e.target.checked = vIn(); $('#stVJoin').click(); };
  box.querySelectorAll('[data-snd]').forEach(b => b.onclick = () => { const k = b.dataset.snd; sndOn[k] = sndOn[k] === false; try { localStorage.setItem('oneind_studio_scrsnd', JSON.stringify(sndOn)); } catch { /* private */ } sysSync(); });
  sndPaint(); eqBox(); anBox(); autoBox();
  const fit=()=>window.dispatchEvent(new Event('resize'));
  setInterval(() => { document.querySelectorAll('#stVoice .st-vrow[data-u]').forEach(r => { const x = vAudio(r.dataset.u); r.classList.toggle('talk', !!(x && x.lvl && x.lvl() > .08)); }); }, 150); /* talking icon (J 12:55am ET 18 Dec) */

  { const k = $('#stKpi'), p = $('#stVwP'); let t = 0; /* J 11:44pm ET 17 Dec: click "watching" to see who */
    const load = async () => { try { const r = await (await fetch('/api/rtc?viewers=1', { credentials: 'same-origin' })).json(); const v = r.viewers || [];
      p.innerHTML = `<div class="st-vwh"><b>Watching now</b><small>${v.length}</small></div>` + (v.length ? v.map(x => `<div class="st-vwr">${x.avatar ? `<img src="${esc(x.avatar)}" alt="">` : '<i>👤</i>'}<span>${esc(x.name)}</span><small>${Math.max(1, Math.round((Date.now() / 1000 - x.since) / 60))}m</small></div>`).join('') : '<p class="note">Nobody is watching on the site yet.</p>') + '<p class="note st-vwn">Signed-in members on the Livestream page and Dashboard. YouTube viewers are not listed.</p>'; } catch { p.innerHTML = '<p class="note">Could not load the list.</p>'; } };
    if (k && p) { k.onclick = e => { e.stopPropagation(); p.hidden = !p.hidden; clearInterval(t); if (!p.hidden) { p.innerHTML = '<p class="note">Loading…</p>'; load(); t = setInterval(load, 10000); } };
      document.addEventListener('click', e => { if (!p.hidden && !p.contains(e.target)) { p.hidden = true; clearInterval(t); } }); } }
  { const c = null, f = null; if (c && f) { const set = o => { c.classList.toggle('open', o); f.setAttribute('aria-expanded', o ? 'true' : 'false'); }; let o = false; try { o = localStorage.getItem('oneind_studio_vopen') === '1'; } catch { /* */ } set(o);
    f.onclick = () => { o = !c.classList.contains('open'); set(o); try { localStorage.setItem('oneind_studio_vopen', o ? '1' : '0'); } catch { /* */ } }; } } /* J 11:41pm ET 17 Dec: voice room folds, count beside it, chat fills the column */
  { const d = $('#stCamD'); if (d) { try { d.open = localStorage.getItem('oneind_studio_camd') === '1'; } catch { /* */ } d.ontoggle = () => { try { localStorage.setItem('oneind_studio_camd', d.open ? '1' : '0'); } catch { /* */ } }; } } /* J 11:29pm ET 17 Dec: camera size as a dropdown */ fit(); setTimeout(fit, 300);
  // FULL SCREEN MODE (J 11:06pm ET 17 Dec): no site menu or footer, the Studio takes the whole screen
  const fsOn = on => { document.body.classList.toggle('st-fs', on);  /* fill the room under the stream */ $('#stFs b').textContent = on ? 'Exit full screen' : 'Full screen'; scrollTo(0, 0); setTimeout(fit, 60); setTimeout(fit, 400); };
  $('#stFs').onclick = async () => { const on = !document.body.classList.contains('st-fs');
    try { if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen(); else if (!on && document.fullscreenElement) await document.exitFullscreen(); } catch { /* browser said no: still use the page mode */ }
    fsOn(on); try { localStorage.setItem('oneind_studio_fs', on ? '1' : ''); } catch { /* */ } };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('st-fs')) fsOn(false); });
  addEventListener('keydown', e => { if (!box.querySelector('dialog[open]') && (e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) $('#stFs').click(); });
  try { if (localStorage.getItem('oneind_studio_fs') === '1') fsOn(true); } catch { /* */ }
  $('#stCamSel').onchange = e=>e.target.value==='ask'?enableDevice('cam'):setCam(); $('#stMicSel').onchange = e=>e.target.value==='ask'?enableDevice('mic'):setMic(); $('#stScr').onclick = toggleScreen; box.querySelectorAll('[data-scr]').forEach(b => b.onclick = () => toggleScreenN(b.dataset.scr));
  $('#stAddScr').onclick = () => { const h = ['#stScS3', '#stScS4'].map(q => $(q)).find(e => e.hidden); if (h) h.hidden = false; thumbs(); };
  $('#stMute').onclick = () => { muted = !muted; applyMute(); };
  $('#stAuto').onchange = e => { autoMute = e.target.checked; applyMute(); };
  // sound settings remembered per browser (J 8:12pm ET 17 Dec)
  try { const sv = JSON.parse(localStorage.getItem('oneind_studio_snd3') || 'null'); if (sv) { snd = SOUND_MODES[sv.mode] ? sv.mode : 'discord'; phones = !!sv.phones; gateDb = Math.max(4, Math.min(20, +sv.sens || 10)); } } catch { /* none */ }
  const gateUi = () => { $('#stGateW').hidden = !(snd === 'gate' || snd === 'discord'); $('#stGate').value = gateDb; $('#stGateV').textContent = `${gateDb} · right cuts more background, left if words get cut`; };
  $('#stSnd').value = snd; $('#stPhones').checked = phones; gateUi();
  const saveSnd = () => { try { localStorage.setItem('oneind_studio_snd3', JSON.stringify({ mode: snd, phones, sens: gateDb })); } catch { /* private */ } gateUi(); setMic(); };
  $('#stSnd').onchange = e => { snd = e.target.value; saveSnd(); };
  $('#stGate').oninput = e => { gateDb = +e.target.value; if (micSens) micSens(gateDb); $('#stGateV').textContent = `${gateDb} · right cuts more background, left if words get cut`; };
  $('#stGate').onchange = () => { try { localStorage.setItem('oneind_studio_snd3', JSON.stringify({ mode: snd, phones, sens: gateDb })); } catch { /* private */ } };
  $('#stPhones').onchange = e => { phones = e.target.checked; saveSnd(); };
  // hear yourself exactly as members will (wear headphones for this)
  $('#stHear').onclick = () => { if (hearA) { hearA.remove(); hearA = null; $('#stHear').classList.remove('on'); $('#stHear').textContent = '🎧'; $('#stHear').title = 'Hear yourself as members do'; return; }
    if (!S.mic) return; hearA = new Audio(); hearA.srcObject = new MediaStream([S.mic]); hearA.play().catch(() => {}); document.body.append(hearA); $('#stHear').classList.add('on'); $('#stHear').textContent = '🎧 Stop'; $('#stHear').title = 'Stop hearing yourself'; };
  box.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => pickScene(b.dataset.sc));
  $('#stJoin').onclick = joinStream;
  $('#stTitle').onchange = () => { deskPost({ title: $('#stTitle').value }); preview(); };
  pickScene('soon'); paint();
  setInterval(() => { paint(); const l = $('#stLvl'); if (l) l.style.width = Math.min(100, (lvl ? lvl() : 0) * 260) + '%'; }, 250);
  setInterval(poll, 3000); poll();
  addEventListener('beforeunload', e => { if (live()) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('pagehide', () => { if (role === 'guest') fetch('/api/rtc', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{"a":"guest_leave"}' }); });
  setupWorkspace(studioAdmin);
  await devices().catch(() => say('Allow camera and microphone in the browser to use them.', true));
}
start();
