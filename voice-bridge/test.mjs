import {mix,mono24,stereo48,pushFrame,valid} from './mixer.mjs';
let count=0;
function check(pass,name){if(!pass)throw Error(name);count++}
const frame=new Int16Array(480).fill(18000),stereo=stereo48(frame);
check(stereo.length===1920,'20ms stereo');check(mono24(stereo).every(n=>n===18000),'PCM round trip');
check(mix([],480)===null,'idle silence');const q=[];for(let j=0;j<9;j++)pushFrame(q,[j]);
check(q.length===5&&q[0][0]===4,'drop stale frames');
check(mix([[[30000,-30000]],[[30000,-30000]]],2).join()==='32767,-32768','limit clipping');
const web=[[frame]],discord=[[new Int16Array(480).fill(-1234)]];
check(mix(web,480)[0]===18000&&mix(discord,480)[0]===-1234,'separate buses');
check(!mix(web,480)&&!mix(discord,480),'no repeated samples');
const g={nonce:'test',id:'a'.repeat(44),guild:'a',room:'b',exp:112,speak:false};
const ok=x=>valid(x,'test','a','b',100);
check(ok(g),'listener');check(ok({...g,speak:true}),'speaker');
for(const [field,value] of [['nonce','old'],['room','other'],['guild','other'],['exp',100],['exp',117],['speak','yes'],['id','']])check(!ok({...g,[field]:value}),'reject '+field);
import {autoLinks} from './auto.mjs';
let here=true,live=false,saved=false,late;
const settings={present:()=>here,preference:async(id,a)=>{if(a!=='read')saved=a==='enable';return saved},start:()=>live=true,stop:()=>{live=false}};
let manager=autoLinks(settings);
await manager.restore('person');check(!live,'no unsolicited sharing');
await manager.choose('person','enable','1');check(live&&saved,'one-time opt-in');
here=false;manager.left('person');check(!live&&saved,'leave silences audio');
here=true;await manager.restore('person');check(live,'rejoin restores choice');
live=false;manager=autoLinks(settings);await manager.restore('person');check(live,'service restart restores choice');
await manager.choose('person','disable','2');await manager.restore('person');check(!live&&!saved,'stop persists');
manager=autoLinks({...settings,preference:(_,a)=>a==='read'?new Promise(r=>late=r):Promise.resolve(false)});
const delayed=manager.restore('person');manager.left('person');late(true);await delayed;check(!live,'no stale shares after leave');
const racing=manager.restore('person');await manager.choose('person','disable','3');late(true);await racing;check(!live,'stop overrides pending auto join');
import {voiceCommand,ensureVoicePanel} from './auto.mjs';
const posts=new Map(),chat={permissionsFor:()=>({has:()=>true}),messages:{fetch:async()=>posts},send:async data=>{posts.set('one',{author:{id:'bot'},components:[{components:data.components[0].components.map(c=>({customId:c.custom_id}))}]})}};
check(await ensureVoicePanel(chat,'bot')==='posted','initial post');
check(await ensureVoicePanel(chat,'bot')==='found','restart reuses post');
const button={guildId:'g',channelId:'r',user:{bot:false},message:posts.get('one'),isChatInputCommand:()=>false,isButton:()=>true,customId:'oneind:voice:enable'};
const action=x=>voiceCommand({...button,...x},'g','r','bot');
check(action({})==='autovoice','enable');check(action({customId:'oneind:voice:disable'})==='stopvoice','disable');
check(!action({channelId:'elsewhere'})&&!action({guildId:'elsewhere'})&&!action({message:{author:{id:'other'}}}),'scoped buttons');
check(action({isChatInputCommand:()=>true,commandName:'sharevoice'})==='sharevoice','existing command');
here=false;manager=autoLinks(settings);check(await manager.choose('person','enable','4')==='saved'&&!live,'preselect outside call');
here=true;await manager.restore('person');check(live,'saved button starts on join');
if(typeof process!=='undefined'&&process.versions?.node){
 const {default:Opus}=await import('opusscript');
 const enc=new Opus(48000,2,Opus.Application.VOIP),dec=new Opus(48000,2,Opus.Application.VOIP);
 const tone=Int16Array.from({length:480},(_,i)=>Math.round(9000*Math.sin(2*Math.PI*i/60)));
 const packet=enc.encode(Buffer.from(stereo48(tone).buffer),960);
 const back=mono24(new Int16Array(Uint8Array.from(dec.decode(packet)).buffer));
 const audio=mix([[back]],480);check(audio.length===480&&audio.some(v=>Math.abs(v)>500),'return audio decoded');
 check(Buffer.from(audio.buffer).byteLength===960,'web audio packet size');enc.delete();dec.delete();
 const {readFileSync}=await import('node:fs');
 const {runInNewContext}=await import('node:vm');
 let Processor;
 runInNewContext(readFileSync(new URL('../assets/discord-voice-worklet.js',import.meta.url),'utf8'),{AudioWorkletProcessor:class{port={postMessage(){}}},registerProcessor:(name,t)=>Processor=t});
 const unit=new Processor(),out=new Float32Array(480);unit.port.onmessage({data:audio.buffer});unit.process([],[[out]]);
 check(out.some(v=>Math.abs(v)>0.01),'worklet plays return audio');
}

// Simulate a continuously transmitting web client and a failing Discord player.
import {discordOutput} from './output.mjs';
{
 const emitter=()=>{const listeners={};return {
   on(k,fn){(listeners[k]??=[]).push(fn)},
   emit(k,...args){for(const fn of listeners[k]||[])fn(...args)}
 }};
 let t=0, created=0, latest, status=[];
 const player={...emitter(),state:{status:'idle'},play(resource){
   const old=this.state;this.state={status:'playing',resource};this.emit('stateChange',old,this.state);
 },stop(){const old=this.state;this.state={status:'idle'};this.emit('stateChange',old,this.state)}};
 const create=()=>{
   created++;
   const pipe={...emitter(),writableLength:0,writes:[],write(x){this.writes.push(x)},end(){this.writableEnded=true},destroy(){this.destroyed=true;this.emit('close')}};
   return latest={pipe,resource:{playbackDuration:0,ended:false}};
 };
 const quiet=new Uint8Array(3840),input=new Int16Array(480).fill(111),after=new Int16Array(480).fill(222);
 const output=discordOutput({player,create,encode:stereo48,quiet,clock:()=>t,report:s=>status.push(s)});
 output.tick(null);check(!created,'no idle player when room is empty');
 output.tick(input);const original=latest;
 check(created===1&&latest.pipe.writes[0][0]===111,'first microphone frame starts output');
 for(let i=0;i<100;i++){t+=20;latest.resource.playbackDuration+=20;output.tick(input)}
 check(created===1&&status.length===1,'healthy player keeps advancing');
 player.stop();t+=20;output.tick(after);
 check(created===2&&original.pipe.destroyed&&latest.pipe.writes[0][0]===222,'idle with continuing input starts fresh audio');
 original.pipe.emit('close');original.pipe.emit('error',new Error('late'));player.emit('error',{resource:original.resource});
 player.emit('stateChange',{resource:original.resource},{status:'idle'});t+=20;output.tick(after);
 check(created===2&&!latest.pipe.destroyed,'stale callbacks cannot stop the replacement');
 const stalled=latest;stalled.pipe.writableLength=15360;
 for(let i=0;i<28;i++){t+=20;output.tick(input)}
 check(created===2&&stalled.pipe.writes.length===2,'brief backpressure bounds the queue');
 t+=20;output.tick(after);
 check(created===3&&stalled.pipe.destroyed&&latest.pipe.writes.length===1&&latest.pipe.writes[0][0]===222,'stalled player drops backlog and resumes with current frame');
 latest.pipe.destroyed=true;t+=20;output.tick(after);check(created===4,'destroyed pipe recovers');
 latest.resource.ended=true;t+=20;output.tick(after);check(created===5,'ended encoder recovers');
 const errorResource=latest.resource;player.emit('error',{resource:errorResource});t+=20;output.tick(input);
 check(created===5&&latest.pipe.destroyed,'player error has a bounded retry delay');
 t+=180;output.tick(after);check(created===6,'output recovers after player error');
 for(let i=0;i<12;i++){t+=20;output.tick(null)}
 check(latest.pipe.writableEnded&&latest.pipe.writes.slice(1).every(x=>x===quiet),'quiet shutdown never repeats speech');
 player.stop();output.tick(null);check(created===6,'silence cannot restart playback');
 t+=20;output.tick(after);check(created===7,'new talk burst starts normally');
 latest.pipe.emit('error',new Error('broken'));t+=220;output.tick(input);check(created===8,'stream error recovers');
 output.stop();check(latest.pipe.destroyed&&player.state.status==='idle','shutdown releases player');
}
export const result=count+' checks passed';console.log(result);
