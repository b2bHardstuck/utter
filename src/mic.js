// Microphones: opening, staying open, and telling which one is being spoken into.
import {BASE} from './assets.js';import {VER} from './boot.js';import {Core} from '../public/assets/listen.js';
const RAW={echoCancellation:false,noiseSuppression:false,autoGainControl:false}; // the browser's filters gate quiet voices and mute them while the game is loud
export const LOOP=/stereo ?mix|loopback|what u hear|monitor of|wave out/i;
const BT=/hands-?free|bluetooth|airpods|\bbuds\b|\bbt\b/i; // opening one of these uninvited switches the whole headset into call quality
const now=()=>performance.now();
export class Mic{
  constructor(ctx){this.ctx=ctx;this.wait=new Map();this.n=0;this.s={e:0,fl:.002,sil:99,spoke:0,sum:0,top:0,zero:0};this.ref=.012;this.lvT=0;this.lv=0;this.seen=now();}
  async open(id,exact){const t=await navigator.mediaDevices.getUserMedia({audio:{...(id&&id!=='default'?{deviceId:exact?{exact:id}:{ideal:id}}:{}),...RAW}});if(this.dead){t.getTracks().forEach(x=>x.stop());return this;}await this.plug(t);return this;}
  async plug(stream){const c=this.ctx,t=stream.getAudioTracks()[0];if(!this.node){this.an=c.createAnalyser();this.an.fftSize=1024;this.wave=new Float32Array(1024);this.hp=c.createBiquadFilter();this.hp.type='highpass';this.hp.frequency.value=320;this.hp.Q.value=.8;this.hp.connect(this.an);const got=m=>this.got(m);
      try{await ready(c);this.node=new AudioWorkletNode(c,'listen',{numberOfInputs:1,numberOfOutputs:1,channelCount:2,channelCountMode:'max'});this.node.port.onmessage=e=>got(e.data);this.send=m=>this.node.port.postMessage(m);}
      catch(e){console.warn('worklet',e?.message);const k=new Core(c.sampleRate,got),n=this.node=c.createScriptProcessor(1024,1,1);n.onaudioprocess=e=>k.push([e.inputBuffer.getChannelData(0)]);this.send=m=>k.ask(m);}
      this.sink=c.createGain();this.sink.gain.value=0;this.node.connect(this.sink).connect(c.destination);}
    const old=this.src,os=this.stream;this.stream=stream;this.src=c.createMediaStreamSource(stream);this.src.connect(this.node);this.src.connect(this.hp);try{old?.disconnect();}catch{}os?.getTracks().forEach(x=>x.stop());
    this.track=t;this.label=t?.label||'';this.id=t?.getSettings?.().deviceId||'';this.muted=!!t?.muted;this.lost=0;this.seen=now();t?.addEventListener?.('ended',()=>{if(this.track===t){this.lost=1;this.onlost?.(this);}});t?.addEventListener?.('mute',()=>{if(this.track===t){this.muted=true;this.onmute?.(this);}});t?.addEventListener?.('unmute',()=>{if(this.track===t){this.muted=false;this.onmute?.(this);}});}
  got(m){this.seen=now();if(m.t==='s'){if(this.stale)return;this.s=m;this.ref=Math.max(.0006,m.fl*2.4,m.spoke&&m.sil<.1?Math.max(m.e,this.ref*.998):this.ref*.997);if(m.sil<.1)this.lastT=now();}else{const f=this.wait.get(m.id);this.wait.delete(m.id);f?.(m);}}
  ask(t,o={},ms=1500){return new Promise(r=>{const id=++this.n;this.wait.set(id,r);this.send({t,id,...o});setTimeout(()=>{if(this.wait.delete(id))r(null);},ms);});}
  mark(back=.3){/* numbers still on their way belong to the phrase before */const k=this.stale=(this.mk=(this.mk||0)+1);this.s={...this.s,spoke:0,sum:0,top:0,sil:99,last:0};return this.ask('mark',{back}).then(r=>{if(this.stale===k)this.stale=0;return r;});}
  take(){return this.ask('take');}
  // what the bars show: read straight from the sound card's newest samples, never from a queue, and scaled to how loud this person usually is
  get level(){const t=now();if(t-this.lvT>12&&this.an){const dt=t-this.lvT;this.lvT=t;const w=this.wave;this.an.getFloatTimeDomainData(w);let e=0;for(let i=0;i<w.length;i++)e+=w[i]*w[i];e=Math.sqrt(e/w.length);const g=Math.max(0,e-this.s.fl*1.15)/this.ref,v=Math.min(1,Math.pow(g,.62)*.95);this.lv+=(v-this.lv)*(1-Math.exp(-dt/(v>this.lv?18:110)));}return this.lv;}
  close(){this.dead=1;for(const n of[this.src,this.node,this.hp,this.an,this.sink])try{n?.disconnect();}catch{}if(this.node?.port)this.node.port.onmessage=null;this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;}
}
const RD=new WeakMap();const ready=c=>{if(!RD.has(c))RD.set(c,c.audioWorklet.addModule(BASE+'listen.js?v='+VER));return RD.get(c);};
// The microphone gets its own clock, tied to no loudspeaker: plugging in headphones or a busy sound scene cannot stall it.
export async function clock(game){const C=window.AudioContext||window.webkitAudioContext;let c=null;try{c=new C({latencyHint:'interactive',sinkId:{type:'none'}});}catch{try{c=new C();}catch{}}if(!c)return game;if(c.state!=='running')await Promise.race([c.resume().catch(()=>{}),new Promise(r=>setTimeout(r,500))]);if(c.state==='running')return c;c.close?.().catch(()=>{});return game;}
export async function inputs(){try{return(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.label&&d.deviceId!=='communications');}catch{return[];}}
export const plain=t=>(t||'').replace(/^(Default|Communications) - /,'').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i,'').trim();
const FAKE=/virtual|cable|voicemeeter|vb-?audio|steam streaming|\bobs\b|droidcam|line ?in|s\/?pdif/i,GOOD=/head ?set|headphone|microphone|\bmic\b|mikro|usb|yeti|rode|røde|shure|hyperx|arctis|quadcast|wave:/i;
// what the operating system says it would use
export const dflt=L=>plain(L.find(d=>d.deviceId==='default')?.label);
// everything else worth listening to. A bluetooth headset is only opened when it is the system's own choice, or when nothing else hears the player
export const others=(L,mics,bt)=>{const df=dflt(L),ids=new Set(mics.map(m=>m.id)),nm=new Set(mics.map(m=>plain(m.label)));return L.filter(d=>d.deviceId!=='default'&&!ids.has(d.deviceId)&&!LOOP.test(d.label)&&(bt||!BT.test(d.label)||plain(d.label)===df)&&!nm.has(plain(d.label))).sort((a,b)=>rank(b,df)-rank(a,df)).slice(0,Math.max(0,8-mics.length));};
const rank=(d,df)=>(plain(d.label)===df?4:0)+(GOOD.test(d.label)?1:0)-(FAKE.test(d.label)?2:0);
// how well an input hears this voice, in decibels: how far the words stand out of its own noise, how loud they are, and whether it caught all of them.
// A headset at the mouth wins against a webcam across the desk even if the webcam is set louder
export const worth=(a,most)=>{if(!a||a.spoke<3)return 0;const e=(a.sum||a.top*a.spoke*.5)/a.spoke,snr=Math.min(46,20*Math.log10(e/Math.max(a.fl,6e-5))),loud=Math.max(-20,Math.min(10,20*Math.log10(e/.01)));return Math.max(0,(snr+loud*.30)*(.35+.65*Math.min(1,a.spoke/Math.max(1,most))));};
export const fake=t=>FAKE.test(t||'');
