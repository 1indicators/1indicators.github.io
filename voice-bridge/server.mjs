// Run one hosted instance. No media is written to disk or passed to the livestream.
import http from 'node:http';
import {autoLinks,voiceCommand,ensureVoicePanel} from './auto.mjs';
import {createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import {PassThrough} from 'node:stream';
import {WebSocketServer,WebSocket} from 'ws';
import {Client,GatewayIntentBits,MessageFlags,ChannelType} from 'discord.js';
import {joinVoiceChannel,VoiceConnectionStatus,createAudioPlayer,createAudioResource,StreamType,entersState,EndBehaviorType} from '@discordjs/voice';
import OpusScript from 'opusscript';
import {mix,mono24,stereo48,pushFrame,valid} from './mixer.mjs';
const {VOICE_BRIDGE_KEY:key,DISCORD_BOT_TOKEN:token,GUILD_ID:guild,VOICE_CHANNEL:room,PORT=10000,SITE_ORIGIN:origin='https://1indicators.com'}=process.env;
if(process.env.BRIDGE_MODE==='standby'){
  // Validate the native audio path without joining a channel or accepting voice sockets.
  const codec=new OpusScript(48000,2,OpusScript.Application.VOIP);
  const packet=codec.encode(Buffer.alloc(3840),960);
  if(codec.decode(packet).length!==3840)throw Error('Audio self-test failed');
  codec.delete();
  http.createServer((req,res)=>{
    res.writeHead(req.url==='/health'?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({status:'standby',discord:false,audio:'self-test passed'}));
  }).listen(Number(PORT),'0.0.0.0',()=>console.log('Standby ready. Opus self-test passed. Discord is disconnected.'));
}else{
if(!token||!key||key.length<40||![guild,room].every(x=>/^\d{15,22}$/.test(x||''))||new URL(origin).protocol!=='https:')throw Error('Check voice service configuration');
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildVoiceStates]});
let conn,pipe,player,channel,active=false;
const users=new Map(),speakers=new Map(),now=()=>Math.floor(Date.now()/1000);
function remove(id){const s=speakers.get(id);if(!s)return;speakers.delete(id);s.stream.destroy();s.decoder.delete()}
function reset(){active=false;for(const id of [...speakers.keys()])remove(id);for(const s of users.values())s.terminate();users.clear();player?.stop(true);pipe?.destroy();}
function fail(){reset();console.error('Voice gateway disconnected. Restart required.');process.exit(1)}
function allowed(id){const v=channel?.guild.voiceStates.cache.get(id);return v?.channelId===room&&!v.mute&&!v.deaf}
function share(id){
 const decoder=new OpusScript(48000,2,OpusScript.Application.VOIP),stream=conn.receiver.subscribe(id,{end:{behavior:EndBehaviorType.Manual}});
 const s={decoder,stream,q:[],rest:new Int16Array(0)};speakers.set(id,s);
 stream.on('data',packet=>{if(!active||!allowed(id)||!users.size)return;try{
  const data=decoder.decode(packet),mono=mono24(new Int16Array(data.buffer,data.byteOffset,data.byteLength/2));
  const buf=new Int16Array(s.rest.length+mono.length);buf.set(s.rest);buf.set(mono,s.rest.length);let j=0;
  while(j+480<=buf.length){pushFrame(s.q,buf.slice(j,j+480));j+=480}s.rest=buf.slice(j);
 }catch{remove(id)}});
 const stop=()=>{if(speakers.get(id)===s)remove(id)};stream.on('error',stop);stream.on('close',stop);
}
const mac=value=>createHmac('sha256',key).update(value).digest('hex');
async function preference(id,action,rev){
 const user=mac('member-pref/v1/'+guild+'/'+room+'/'+id);
 const body=JSON.stringify({user,guild,room,action,rev,time:Date.now()});
 const response=await fetch(origin+'/api/voice-pref',{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),headers:{'Content-Type':'application/json','X-Voice-Signature':mac('voice-pref/v1/'+body)},body});
 if(!response.ok)throw Error('Preference request failed');
 const result=await response.json();if(typeof result.enabled!=='boolean')throw Error('Bad response');return result.enabled;
}
const present=id=>active&&channel?.members.has(id)&&!channel.members.get(id).user.bot;
function startSpeaker(id){if(present(id)&&!speakers.has(id)&&speakers.size<25)share(id);return speakers.has(id)}
const auto=autoLinks({present,preference,start:startSpeaker,stop:remove});
function restore(id,attempt=0){if(!present(id)||speakers.has(id))return;auto.restore(id).catch(()=>{if(attempt<3)setTimeout(()=>restore(id,attempt+1),3000*(1+attempt))})}
client.on('voiceStateUpdate',(prev,v)=>{
 if(v.guild.id!==guild)return;
 if(v.id===client.user.id&&active&&v.channelId!==room)return fail();
 if(v.channelId!==room){if(prev.channelId===room)auto.left(v.id);return}
 if(prev.channelId!==room)restore(v.id);
 if(!allowed(v.id)&&speakers.has(v.id)){const s=speakers.get(v.id);s.q.length=0;s.rest=new Int16Array(0)}
});
client.on('interactionCreate',async i=>{
 const command=voiceCommand(i,guild,room,client.user.id);if(!command)return;
 const id=i.user.id;let content='Join TRADING LIVESTREAMS first.';
 if(command==='stopvoice')remove(id);
 try{
  await i.deferReply({flags:MessageFlags.Ephemeral});
  if(command==='stopvoice'){
   await auto.choose(id,'disable',i.id);content='Mic sharing and automatic linking are off.';
  }else if(present(id)||i.isButton()){
   if(command==='autovoice'){
    const status=await auto.choose(id,'enable',i.id);
    content=status==='on'?'Auto-link is on. Website voice participants can hear your unmuted mic now and whenever you return to TRADING LIVESTREAMS. Choose Disable to turn it off.':status==='saved'?'Auto-link saved. Choose Disable to turn it off.':'Your voice session changed. Check your selection.';
   }else content=startSpeaker(id)?'Website voice participants can hear your mic. Use /stopvoice to stop. Use /autovoice once to link on future visits.':'The link is full.';
  }
 }catch{content='Could not confirm your saved choice. Please retry. If you want sharing off, use /stopvoice again before rejoining.'}
 await i.editReply({content}).catch(()=>{});
});
const server=http.createServer((req,res)=>{res.writeHead(req.url==='/health'&&active?200:503);res.end(active?'ready':'offline')});
const wss=new WebSocketServer({server,path:'/voice',maxPayload:2048,perMessageDeflate:false});
wss.on('connection',(ws,req)=>{
 if(!active||req.headers.origin!==origin||wss.clients.size>35)return ws.terminate();
 const q=[];let nonce='',deadline=now()+8,id='',exp=0,speak=false;
 const challenge=()=>{nonce=randomBytes(24).toString('hex');ws.send(JSON.stringify({nonce}))};challenge();
 const check=setInterval(()=>{if(now()>=(exp||deadline))return ws.terminate();if(!nonce&&exp-now()<=7)challenge()},500);
 ws.on('error',()=>ws.terminate());ws.on('close',()=>{clearInterval(check);if(users.get(id)===ws)users.delete(id);q.length=0});
 ws.on('message',(data,binary)=>{try{
  if(binary){if(speak&&exp>now()&&data.length===960&&users.get(id)===ws)pushFrame(q,new Int16Array(Uint8Array.from(data).buffer));return}
  const {grant,signature}=JSON.parse(data),mac=createHmac('sha256',key).update(grant).digest(),sig=Buffer.from(signature,'base64');
  if(sig.length!==mac.length||!timingSafeEqual(mac,sig))return ws.terminate();
  const g=JSON.parse(grant);if(!valid(g,nonce,guild,room,now())||(id&&id!==g.id))return ws.terminate();
  nonce='';id=g.id;exp=g.exp;speak=g.speak;if(!speak)q.length=0;
  if(users.get(id)!==ws){if(users.size>=25||users.has(id))return ws.terminate();ws.frames=()=>speak&&exp>now()?q:[];ws.valid=()=>exp>now();users.set(id,ws);if(users.size===1)for(const peer of channel.members.keys())restore(peer)}
  ws.send(JSON.stringify({ready:true,speak}));
 }catch{ws.terminate()}});
});
client.once('clientReady',async()=>{
 try{
  const g=await client.guilds.fetch(guild);channel=await g.channels.fetch(room);if(channel?.type!==ChannelType.GuildVoice)throw Error('Invalid voice channel');
  const commands=await g.commands.fetch();
  for(const [name,description] of [['autovoice','Automatically share my mic with website voice on every visit to TRADING LIVESTREAMS'],['sharevoice','Share my mic with website voice for this visit'],['stopvoice','Stop sharing my mic with the website and forget my automatic link']]){
   const existing=commands.find(c=>c.name===name);if(!existing)await g.commands.create({name,description});else if(existing.description!==description)await existing.edit({description});
  }
  conn=joinVoiceChannel({channelId:room,guildId:guild,adapterCreator:g.voiceAdapterCreator,selfDeaf:false,selfMute:false});
  conn.on('error',fail);conn.on(VoiceConnectionStatus.Disconnected,fail);await entersState(conn,VoiceConnectionStatus.Ready,30000);
  player=createAudioPlayer();player.on('error',fail);conn.subscribe(player);active=true;
  for(const id of channel.members.keys())restore(id);
  console.log('Voice room connected. Automatic linking is ready.');
  ensureVoicePanel(channel,client.user.id).then(status=>console.log('Voice controls '+status)).catch(e=>console.warn('Voice controls unavailable',Number(e.code)||'check chat permissions'));
  setInterval(()=>{
   if(!active||conn.state.status!==VoiceConnectionStatus.Ready)return;
   const web=[...users.values()].filter(s=>s.readyState===WebSocket.OPEN&&s.valid());
   const outbound=mix(web.map(s=>s.frames()),480);
   if(outbound){if(!pipe){pipe=new PassThrough({highWaterMark:15360});player.play(createAudioResource(pipe,{inputType:StreamType.Raw}))}if(pipe.writableLength<15360)pipe.write(Buffer.from(stereo48(outbound).buffer));silence=0}
   else if(pipe){if(++silence<12)pipe.write(Buffer.alloc(3840));else{pipe.end();pipe=null}}
   const incoming=mix([...speakers].filter(([id])=>allowed(id)).map(([,s])=>s.q),480);
   if(incoming)for(const s of web)if(s.bufferedAmount<4800)s.send(incoming);
  },20);
  server.listen(Number(PORT),'0.0.0.0');
 }catch{fail()}
});
let silence=0;client.on('error',fail);client.on('shardDisconnect',fail);client.login(token).catch(fail);

}
