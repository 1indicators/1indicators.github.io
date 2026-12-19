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
