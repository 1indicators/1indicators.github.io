// Only restore a saved choice while the same person is still in the designated room.
export function autoLinks({present,preference,start,stop}){
 const pending=new Map(),blocked=new Set();
 function left(id){pending.delete(id);stop(id)}
 async function restore(id){
  if(!present(id)||blocked.has(id)||pending.has(id))return;
  const turn=Symbol();pending.set(id,turn);
  try{const yes=await preference(id,'read');if(yes&&pending.get(id)===turn&&present(id)&&!blocked.has(id))start(id)}
  finally{if(pending.get(id)===turn)pending.delete(id)}
 }
 async function choose(id,action,rev){
  const turn=Symbol();pending.set(id,turn);
  if(action==='disable'){blocked.add(id);stop(id)}
  try{
   const enabled=await preference(id,action,rev);
   if(pending.get(id)!==turn)return 'changed';
   if(action==='disable'){if(enabled)throw Error('updated');return 'off'}
   if(!enabled)throw Error('updated');blocked.delete(id);
   return present(id)&&start(id)?'on':'saved';
  }finally{if(pending.get(id)===turn)pending.delete(id)}
 }
 return {restore,choose,left};
}

// Use stable component IDs so the pinned message survives bot restarts.
const enableId='oneind:voice:enable',disableId='oneind:voice:disable';
export function voiceCommand(i,guild,room,bot){
 if(i.guildId!==guild||i.user.bot)return;
 if(i.isChatInputCommand())return ['autovoice','sharevoice','stopvoice'].includes(i.commandName)?i.commandName:undefined;
 if(!i.isButton()||i.channelId!==room||i.message?.author?.id!==bot)return;
 if(i.customId===enableId)return 'autovoice';
 if(i.customId===disableId)return 'stopvoice';
}
export async function ensureVoicePanel(channel,bot){
 if(!channel.permissionsFor(bot)?.has(['ViewChannel','ReadMessageHistory','SendMessages']))throw Error('Missing voice chat permissions');
 if(channel.id==='1515939701658357921'){
  try{const original=await channel.messages.fetch('1583881331190931468');if(original.author.id===bot)return 'found'}catch(e){if(e.code!==10008)throw e}
 }
 let before;
 for(;;){
  const page=await channel.messages.fetch({limit:100,before,cache:false});
  for(const m of page.values())if(m.author.id===bot&&m.components.some(row=>row.components?.some(c=>c.customId===enableId)))return 'found';
  if(page.size<100)break;
  before=page.last().id;
 }
 await channel.send({content:'🎙️ **Website Voice Connection**\nEnable Auto-Link to let people in the #1Indicators website voice room see your display name and hear your unmuted mic whenever you’re in **TRADING LIVESTREAMS**, including now. Your choice is saved. Disable stops sharing and turns off future linking.',allowedMentions:{parse:[]},flags:4096,components:[{type:1,components:[{type:2,style:3,custom_id:enableId,label:'Enable Auto-Link'},{type:2,style:4,custom_id:disableId,label:'Disable'}]}]});
 return 'posted';
}
