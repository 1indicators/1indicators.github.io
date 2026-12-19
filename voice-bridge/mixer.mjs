// 20 ms frames. Two separate buses prevent either side hearing its own audio.
export function pushFrame(q,frame){if(q.length>=5)q.shift();q.push(frame)}
export function mix(queues,n){
 const frames=queues.filter(q=>q.length).map(q=>q.shift());if(!frames.length)return null;
 const out=new Int16Array(n),level=1/Math.sqrt(frames.length);
 for(let i=0;i<n;i++){let v=0;for(const f of frames)v+=f[i];out[i]=Math.max(-32768,Math.min(32767,Math.round(v*level)))}return out;
}
export function stereo48(mono){const stereo=new Int16Array(1920);for(let i=0;i<480;i++){const x=mono[i],y=mono[i+1]??x;stereo.fill(x,i*4,i*4+2);stereo.fill((x+y)/2,i*4+2,i*4+4)}return stereo}
export function mono24(stereo){const out=new Int16Array(stereo.length/4);for(let i=0;i<out.length;i++){const j=i*4;out[i]=(stereo[j]+stereo[j+1]+stereo[j+2]+stereo[j+3])/4}return out}
export function valid(g,nonce,guild,room,now){return !!(nonce&&g&&g.nonce===nonce&&g.guild===guild&&g.room===room&&typeof g.id==='string'&&g.id.length===44&&typeof g.speak==='boolean'&&Number.isInteger(g.exp)&&g.exp>now&&g.exp<=now+15)}
