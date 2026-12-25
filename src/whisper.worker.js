import * as ort from 'onnxruntime-web/wasm';import {unpack} from './bin.js';import {Ear,WordModel,tokens,Accent} from './asr.js';
let ear;
self.onmessage=async({data:m})=>{try{
  if(m.t==='load'){const B=m.base+'ear/',seen=(f,l)=>self.postMessage({t:'prog',f,l,n:0}),get=f=>fetch(B+f).then(r=>{if(!r.ok)throw new Error('Missing '+f);return r.json();});
    const [wasm,enc,dec,lm,tk,ac]=await Promise.all([unpack(B+'runtime',1,seen),unpack(B+'enc',2,seen),unpack(B+'dec',4,seen),get('lm.json'),get('tokens.json'),unpack(B+'accent').catch(()=>null)]);
    const W=ort.env.wasm;W.wasmBinary=wasm;W.wasmPaths={mjs:B+'runtime.js'};W.numThreads=1;W.proxy=false;ort.env.logLevel='error';const o={executionProviders:['wasm'],graphOptimizationLevel:'all'};
    const S={enc:await ort.InferenceSession.create(new Uint8Array(enc),o)};S.dec=await ort.InferenceSession.create(new Uint8Array(dec),o);ear=new Ear(ort,S,tokens(tk),new WordModel(lm));if(ac)ear.ac=new Accent(ac);await ear.hear(new Float32Array(8000));self.postMessage({t:'ready'});}
  else if(m.t==='hear'){const t0=performance.now(),x=new Float32Array(m.a.length+4800);x.set(m.a,3200);const text=await ear.hear(x);const ms=performance.now()-t0;/* a slower machine listens a little less thoroughly rather than late */if(ms>2100&&ear.c.ctx>500){ear.c.ctx=500;ear.c.beam=5;}self.postMessage({t:'text',id:m.id,text,best:ear.best,ms});}
}catch(e){self.postMessage({t:'err',id:m.id,m:String(e&&e.stack||e).slice(0,400)});}};
