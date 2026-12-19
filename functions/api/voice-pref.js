// Only the hosted bot can read or change a scoped Discord voice preference.
// The bot sends a pseudonym scoped to this server and channel, never a raw Discord user ID.
import {db,json} from '../_lib.js';
export async function onRequestPost({request,env}){
 const deny=()=>json({error:'denied'},403);
 if(!env.VOICE_BRIDGE_KEY||env.VOICE_BRIDGE_KEY.length<40||!env.VOICE_CHANNEL||!env.GUILD_ID)return deny();
 const sig=request.headers.get('X-Voice-Signature')||'';
 if(!/^[0-9a-f]{64}$/.test(sig)||Number(request.headers.get('Content-Length'))>32768)return deny();
 const text=await request.text();if(text.length>32768)return deny();
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(env.VOICE_BRIDGE_KEY),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),x=>parseInt(x,16)),enc.encode('voice-pref/v1/'+text)))return deny();
 const b=JSON.parse(text);
 if(!b||b.guild!==env.GUILD_ID||b.room!==env.VOICE_CHANNEL||!Number.isSafeInteger(b.time)||Math.abs(Date.now()-b.time)>30000)return deny();
 const d=await db(env);
 if(b.action==='roster'){
  if(!Array.isArray(b.people)||b.people.length>250)return deny();
  const people=b.people.map(p=>({name:p.state==='Not linked'?'Discord member':String(p.name).slice(0,64),state:['Speaking','Linked','Muted'].includes(p.state)?p.state:'Not linked'}));
  await d.prepare('CREATE TABLE IF NOT EXISTS voice_presence (id INTEGER PRIMARY KEY, stamp INTEGER NOT NULL, people TEXT NOT NULL)').run();
  await d.prepare('INSERT INTO voice_presence(id,stamp,people) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET stamp=excluded.stamp,people=excluded.people WHERE excluded.stamp>voice_presence.stamp').bind(b.time,JSON.stringify(people)).run();
  return json({ok:true});
 }
 if(!/^[a-f0-9]{64}$/.test(b.user))return deny();
 await d.prepare('CREATE TABLE IF NOT EXISTS discord_voice_pref (member TEXT PRIMARY KEY, enabled INTEGER NOT NULL, revision TEXT NOT NULL)').run();
 if(b.action==='enable'||b.action==='disable'){
  if(!/^\d{19,20}$/.test(b.rev))return deny();
  await d.prepare('INSERT INTO discord_voice_pref(member,enabled,revision) VALUES (?,?,?) ON CONFLICT(member) DO UPDATE SET enabled=excluded.enabled, revision=excluded.revision WHERE excluded.revision>discord_voice_pref.revision').bind(b.user,b.action==='enable'?1:0,b.rev.padStart(20,'0')).run();
 }else if(b.action!=='read')return deny();
 const row=await d.prepare('SELECT enabled FROM discord_voice_pref WHERE member=?').bind(b.user).first();
 return json({enabled:row?.enabled===1});
}
