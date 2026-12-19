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
export const result=count+' checks passed';console.log(result);
