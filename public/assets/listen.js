// One microphone, kept entirely on the audio thread: it remembers the last seconds, knows the room's noise and what is speech, and hands over a phrase when asked.
// Nothing here waits for the picture, so a slow frame can neither lose nor delay a word.
const run=(F,v)=>{for(const f of F){const y=f.b0*v+f.b1*f.x1+f.b0*f.x2-f.a1*f.y1-f.a2*f.y2;f.x2=f.x1;f.x1=v;f.y2=f.y1;f.y1=y;v=y;}return v;};
export class Core{
  constructor(rate,send){this.r=rate;this.send=send;this.N=Math.ceil(rate*22);this.b=new Float32Array(this.N);this.w=0;this.h=Math.round(rate*.02);this.acc=0;this.pk=0;this.k=0;this.lv=0;this.fl=.002;this.mins=[];this.mn=1;this.mk=0;this.sp=0;this.hold=0;this.last=-1e9;this.first=-1;this.spoke=0;this.zero=0;this.top=0;this.sum=0;this.tick=0;
    // hum, fans and desk rumble sit below the voice and are often louder than it. They are taken out before anything is judged or kept (fourth order, 130 Hz)
    const hp=F=>{const w=2*Math.PI*F/rate,c=Math.cos(w);return[.541,1.307].map(Q=>{const a=Math.sin(w)/(2*Q),n=1+a;return{b0:(1+c)/2/n,b1:-(1+c)/n,a1:-2*c/n,a2:(1-a)/n,x1:0,x2:0,y1:0,y2:0};});};this.q=hp(110);this.q2=hp(300);/* what counts as speech is judged higher up, where words are and machines are not */}
  push(L){const n=L[0]?.length||0;if(!n)return;const C=L.length;for(let i=0;i<n;i++){let v=L[0][i];if(C>1){v=0;for(let c=0;c<C;c++)v+=L[c][i];v/=Math.sqrt(C);}v=run(this.q,v);this.b[this.w%this.N]=v;v=run(this.q2,v);this.w++;const a=v<0?-v:v;this.acc+=v*v;if(a>this.pk)this.pk=a;if(++this.k>=this.h)this.frame();}}
  frame(){const e=Math.sqrt(this.acc/this.k);this.zero=this.pk<2e-5?this.zero+1:0;this.acc=this.k=this.pk=0;
    // the room: the quietest moments of the last four seconds. Talking has gaps, so a voice can never become its own background
    this.lv+=(e-this.lv)*.45;this.mn=Math.min(this.mn,this.lv);if(++this.mk>=25){this.mins.push(this.mn);if(this.mins.length>8)this.mins.shift();this.mn=1;this.mk=0;}
    const f=Math.max(1e-5,Math.min(this.mn,...this.mins));this.fl+=(f-this.fl)*(f<this.fl?.5:.06);
    const up=Math.max(this.fl*2.3,.00045),dn=Math.max(this.fl*1.5,.0003);this.sp=e>up?Math.min(4,this.sp+1):e<dn?0:this.sp;if(this.sp>=2){this.last=this.w;if(this.spoke===0)this.first=this.w;this.spoke++;this.sum+=e;}if(e>this.top)this.top=e;
    if(++this.tick%2===0)this.send({t:'s',at:this.w,e:this.lv,fl:this.fl,sil:(this.w-this.last)/this.r,spoke:this.spoke,sum:this.sum,top:this.top,zero:this.zero*.02,last:this.last});}
  ask(m){if(m.t==='mark'){this.m0=Math.max(0,this.w-Math.round(this.r*m.back));this.spoke=0;this.top=this.sum=0;/* a word already begun when the button went down still counts */if(this.w-this.last>this.r*.12)this.last=-1e9;this.send({t:'marked',id:m.id});}
    else if(m.t==='take'){const a=Math.max(this.m0||0,this.w-this.N+256),n=Math.max(0,this.w-a),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=this.b[(a+i)%this.N];this.send({t:'audio',id:m.id,x,last:this.last,spoke:this.spoke,sum:this.sum,top:this.top,fl:this.fl},[x.buffer]);}}
}
if(typeof registerProcessor!=='undefined'){registerProcessor('listen',class extends AudioWorkletProcessor{constructor(){super();this.c=new Core(sampleRate,(m,t)=>this.port.postMessage(m,t||[]));this.port.onmessage=e=>this.c.ask(e.data);}process(i){if(i[0].length)this.c.push(i[0]);return true;}});}
