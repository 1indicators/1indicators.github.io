// Mono 24 kHz, signed 16-bit PCM. Drop stale audio instead of building up latency.
class VoiceLink extends AudioWorkletProcessor {
 constructor(){super();this.buf=new Int16Array(480);this.n=0;this.in=[];this.i=0;this.port.onmessage=e=>{if(e.data.byteLength!==960)return;if(this.in.length>=5){this.in.shift();this.i=0}this.in.push(new Int16Array(e.data))}}
 process(inputs,outputs){const input=inputs[0]?.[0],out=outputs[0][0];
  for(let i=0;i<out.length;i++){
   if(this.in.length){out[i]=this.in[0][this.i++]/32768;if(this.i===480){this.in.shift();this.i=0}}
   this.buf[this.n++]=Math.max(-32768,Math.min(32767,(input?.[i]||0)*32767));
   if(this.n===480){this.port.postMessage(this.buf.buffer,[this.buf.buffer]);this.buf=new Int16Array(480);this.n=0}
  }return true;
 }
}
registerProcessor('voice-link',VoiceLink);
