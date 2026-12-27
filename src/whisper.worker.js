import * as ort from 'onnxruntime-web/wasm';import {unpack,kept} from './bin.js';import {Ear,WordModel,tokens,Accent} from './asr.js';
let ear,newest=0,line=Promise.resolve();
// messages only get in between two tasks, so a glance at the door takes a real pause, not just an await
const ch=new MessageChannel(),wake=[];ch.port1.onmessage=()=>wake.shift()?.();const door=()=>new Promise(r=>{wake.push(r);ch.port2.postMessage(0);});
self.onmessage=e=>{if(e.data.t==='hear')newest=e.data.id;/* one after the other, never two at once */line=line.then(()=>work(e));};
const work=async({data:m})=>{try{
  if(m.t==='load'){const B=m.base+'ear/',seen=(f,l)=>self.postMessage({t:'prog',f,l,n:0}),get=f=>fetch(B+f).then(r=>{if(!r.ok)throw new Error('Missing '+f);return r.json();});
    const [lm,tk,ac]=await Promise.all([get('lm.json'),get('tokens.json'),unpack(B+'accent2').catch(()=>null)]),W=ort.env.wasm,o={executionProviders:['wasm'],graphOptimizationLevel:'all'},S={},one=!!m.lean,rest=()=>new Promise(r=>setTimeout(r,one?60:0));let enc,dec;
    const set=x=>{W.wasmBinary=x;W.wasmPaths={mjs:B+'runtime.js'};W.numThreads=1;W.proxy=false;ort.env.logLevel='error';};
    if(one){set(await kept(B+'runtime',1,seen,1));await rest();enc=await kept(B+'enc2',2,seen,1);S.enc=await ort.InferenceSession.create(new Uint8Array(enc),o);enc=null;await rest();dec=await kept(B+'dec',4,seen,1);S.dec=await ort.InferenceSession.create(new Uint8Array(dec),o);dec=null;await rest();}
    else{const [a,b,c]=await Promise.all([kept(B+'runtime',1,seen),kept(B+'enc2',2,seen),kept(B+'dec',4,seen)]);set(a);S.enc=await ort.InferenceSession.create(new Uint8Array(b),o);S.dec=await ort.InferenceSession.create(new Uint8Array(c),o);}
    ear=new Ear(ort,S,tokens(tk),new WordModel(lm));if(ac)ear.ac=new Accent(ac);await ear.hear(new Float32Array(8000));self.postMessage({t:'ready'});}
  else if(m.t==='hear'){const t0=performance.now(),x=new Float32Array(m.a.length+4800);x.set(m.a,3200);if(m.id!==newest&&m.once){self.postMessage({t:'text',id:m.id,text:'',ms:0,cut:1});return;}const got=await ear.hear(x,m.once&&(async()=>{await door();return newest!==m.id;})),text=got||'';if(got===null){self.postMessage({t:'text',id:m.id,text:'',ms:0,cut:1});return;}const ms=performance.now()-t0;/* a slower machine listens a little less thoroughly rather than late */if(ms>1500&&ear.c.beam>5){ear.c.near=2.6;ear.c.beam=5;}self.postMessage({t:'text',id:m.id,text,best:ear.best,ms});}
}catch(e){self.postMessage({t:'err',id:m.id,m:String(e&&e.stack||e).slice(0,400)});}};
