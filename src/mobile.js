// The picture for a phone, made to run at sixty frames a second. It is the same world and the same light, reached by a shorter way: noise is read from a
// block instead of being worked out, surfaces are sampled from one side instead of three, the last steps of the picture touch every pixel once.
// Meshes shrink to what a hand-sized screen can show, and a small governor watches every second whether sixty is held.
import {VER} from './boot.js';
import {MeshoptSimplifier as MS} from 'meshoptimizer/simplifier';
export const MOBILE={scale:.60,rt:.34,tr:.72,steps:42,at:2,spec:1,sh:3,vol:.13,vE:1,dyn:90,den:.42,lod:2,nl:8};
// Sharpness is the last thing to go. o: how fine the finished picture is, s: how finely each single frame is drawn towards it. On the way down first the grass
// far away, the haze, the lamps and the bounces of light are followed less closely; only a phone that cannot hold sixty in any other way gets fewer lines than 864.
const LAD=[{s:.62,o:1180,at:2,sh:2,vE:1,nl:10,den:.55,far:34,rt:.36},{s:.60,o:1080,at:2,sh:3,vE:1,nl:9,den:.50,far:32,rt:.35},{s:.57,o:1080,at:2,sh:3,vE:1,nl:8,den:.46,far:29,rt:.33},{s:.54,o:980,at:2,sh:3,vE:1,nl:8,den:.42,far:26,rt:.31},{s:.53,o:980,at:2,sh:4,vE:2,nl:6,den:.35,far:21,rt:.28},{s:.52,o:940,at:1,sh:5,vE:2,nl:5,den:.28,far:17,rt:.25},{s:.52,o:900,at:1,sh:6,vE:2,nl:4,den:.22,far:13,rt:.23},{s:.51,o:864,at:1,sh:8,vE:3,nl:3,den:.18,far:10,rt:.21},{s:.50,o:864,at:1,sh:9,vE:3,nl:3,den:.15,far:8,rt:.20},{s:.48,o:800,at:1,sh:10,vE:3,nl:3,den:.14,far:7,rt:.19},{s:.46,o:740,at:1,sh:12,vE:4,nl:2,den:.13,far:6,rt:.18},{s:.45,o:680,at:1,sh:12,vE:4,nl:2,den:.12,far:5,rt:.17}];
export class Pace{
  constructor(G,store){this.G=G;this.st=store;this.i=Math.max(0,Math.min(LAD.length-1,store.get('pace2',4)));this.no={};this.zero();this.skip=1;this.idle=0;}
  zero(){this.t=this.n=this.slow=this.bad=this.good=0;}
  get L(){return LAD[this.i];}
  // everything but the sharpness changes from one frame to the next; a new sharpness needs new buffers, and the old picture is carried over into them
  put(){const G=this.G,R=G.R,L=this.L;Object.assign(R.q,{scale:L.s,rt:L.rt,at:L.at,sh:L.sh,vE:L.vE});this.nl=L.nl;G.den=G.fx.density=L.den;if(G.flora){G.flora.near=4.5;G.flora.far=L.far;}G.size();}
  go(j){j=Math.max(0,Math.min(LAD.length-1,j));if(j===this.i)return false;this.was={i:this.i,ms:this.avg};this.i=j;this.st.set('pace2',j);this.put();this.zero();this.skip=.7;return true;}
  step(ms){if(document.hidden||ms>400){this.zero();this.skip=.7;return;}if(this.skip>0){this.skip-=ms/1000;return;}const G=this.G,play=G.playing,now=performance.now();this.t+=ms;this.n++;if(ms>24)this.slow++;if(this.t<(play?1000:700))return;
    const a=this.avg=this.t/this.n,late=this.slow/this.n;this.t=this.n=this.slow=0;if(this.hold>now)return;
    if(a>18.4||late>.22){this.bad++;this.good=0;}else{this.bad=0;if(a<17.5&&late<.05)this.good++;}
    if(this.bad>=(play?a>25?1:2:1)){/* two steps down that change nothing: it is not the graphics that hold it back, or the phone itself allows no more */const w=this.was;if(w&&this.i>w.i){if(w.ms-a<w.ms*.045)this.nix=(this.nix||0)+1;else this.nix=0;if(this.nix>=2){this.nix=0;this.no={};this.go(this.i-3);this.was=null;this.hx=(this.hx||0)+1;this.hold=now+45000*4**this.hx;return;}}
      this.no[this.i]=now+(this.no[this.i+'n']=(this.no[this.i+'n']||0)+1)*60000;this.go(this.i+(a>42?3:a>28?2:1));}
    else if(this.good>=(play?14:4)&&this.i>(play?0:4)&&!(this.no[this.i-1]>now)){this.good=0;this.go(this.i-1);}}
}
// ---- what the phone is doing, in one line; a tap on it measures every step of the picture on this very device
export function gauge(G){const e=document.getElementById('perf');if(!e)return;const gl=G.R.gl,x=gl.getExtension('WEBGL_debug_renderer_info'),nm=String(gl.getParameter(x?x.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'').replace(/ANGLE \(|\)$|, OpenGL.*|Direct3D.*/g,'').slice(0,46);let n=0,t=performance.now(),js=0,wk=0;G.gauge={tick(ms){n++;js+=ms;if(ms>wk)wk=ms;const now=performance.now();if(now-t<1000)return;if(G.cfg.fps&&!this.busy){const R=G.R;e.firstElementChild.textContent=Math.round(n*1000/(now-t))+' fps, game '+(js/n).toFixed(1)+' ms (most '+wk.toFixed(0)+'), '+R.W+'x'+R.H+' to '+R.ow+'x'+R.oh+(R.mob?', step '+G.pace.i:'')+', '+nm+(G.voice?.lag?', words after '+(G.voice.lag/1000).toFixed(1)+' s, listening '+((G.voice.ms||0)/1000).toFixed(1)+' s':'')+', version '+VER;}n=js=wk=0;t=now;}};const show=()=>{e.hidden=!G.cfg.fps;};show();G.gauge.show=show;e.onclick=()=>probe(G,e.lastElementChild,G.gauge);}
// Some drivers (Apple's) only wait for the very surface that is read. So after every step one point of what that step has just drawn is read back, and what the asking itself costs is taken off
async function probe(G,out,g){if(g.busy)return;g.busy=1;out.textContent='Measuring, about three seconds';const R=G.R,r=R.r,gl=R.gl,T={},N=8,b8=new Uint8Array(4),f4=new Float32Array(4),raf=()=>new Promise(q=>requestAnimationFrame(q)),med=a=>a.sort((x,y)=>x-y)[a.length>>1];
  const read=t=>{const b=!t||t.textures[0].type===1009;gl.readPixels(0,0,1,1,gl.RGBA,b?gl.UNSIGNED_BYTE:gl.FLOAT,b?b8:f4);};
  try{/* how often would the screen take a picture if none had to be made? */G.hold=1;await raf();let l=await raf();const H=[];for(let i=0;i<50;i++){const n=await raf();H.push(n-l);l=n;}const hz=1000/med(H);
    const F=[];for(let i=0;i<8;i++){const a=performance.now();G.tick(1/60);r.setRenderTarget(null);read(null);F.push(performance.now()-a);await raf();}
    const d0=R.draw,r0=r.render,nm=m=>Object.entries(R.P).find(x=>x[1]===m)?.[0]||'?';let on=0,base=[];const add=(k,t)=>{T[k]=(T[k]||0)+t;};
    for(let i=0;i<9;i++){r.setRenderTarget(R.bl[3]);r.clear(true,false,false);const a=performance.now();read(R.bl[3]);base.push(performance.now()-a);}base=med(base);
    try{R.draw=function(m,t){if(!on)return d0.call(R,m,t);on=0;const a=performance.now();d0.call(R,m,t);r.setRenderTarget(t);read(t);add(nm(m),performance.now()-a-base);on=1;};
      r.render=function(s,c){if(!on||s===R.fsS)return r0.call(r,s,c);const t=r.getRenderTarget(),a=performance.now();r0.call(r,s,c);read(t);add(s===R.scene?'world':s===R.fx?'effects':s===R.sh||s===R.shS?'shadow':'other',performance.now()-a-base);};
      for(let i=0;i<N;i++){on=1;G.tick(1/60);on=0;await raf();}}finally{on=0;R.draw=d0;r.render=r0;}
    const L=Object.entries(T).map(([k,v])=>[k,Math.max(0,v/N)]).sort((a,b)=>b[1]-a[1]);out.textContent='Screen '+hz.toFixed(0)+' Hz, picture '+med(F).toFixed(1)+' ms, triangles '+Math.round(r.info.render.triangles/1000)+'k, calls '+r.info.render.calls+'. '+L.slice(0,14).map(x=>x[0]+' '+x[1].toFixed(1)).join(', ');
  }catch(e){out.textContent='Could not measure: '+e.message;}G.hold=0;G.last=performance.now();g.busy=0;}
// a screen that redraws a hundred and twenty times a second gets every second picture: sixty steady ones look better than ninety uneven, and the phone stays cool
export class Beat{constructor(){this.h=[];this.l=0;this.hz=60;}
  ok(now,last){const d=now-this.l;this.l=now;if(d>2&&d<60){this.h.push(d);if(this.h.length>40){this.h.sort((a,b)=>a-b);this.hz=1000/this.h[12];this.h=[];}}return this.hz<100||now-last>12.4;}}
// ---- meshes with fewer triangles over the same points. Nothing is loaded for it, and the full mesh stays at hand
const thin=(g,n,err,tag)=>{const u=g.userData;if(u.full===undefined){if(!g.index)return;u.full=g.index;const P=g.attributes.position,N=g.attributes.normal,C=g.attributes.aCol,c=P.count,p=new Float32Array(c*3),k=C?4:3,A=new Float32Array(c*k);for(let i=0;i<c;i++){p[i*3]=P.getX(i);p[i*3+1]=P.getY(i);p[i*3+2]=P.getZ(i);if(N){A[i*k]=N.getX(i);A[i*k+1]=N.getY(i);A[i*k+2]=N.getZ(i);}if(C)A[i*k+3]=C.getX(i)*16;}
    try{const [I]=MS.simplifyWithAttributes(new Uint32Array(g.index.array),p,3,A,k,C?[.4,.4,.4,3]:[.5,.5,.5],null,Math.min(n*3,g.index.count),err,[]);u.thin=I.length>300?new (g.index.constructor)(c<65536?new Uint16Array(I):I,1):u.full;}catch(e){console.warn('thin',tag,e?.message);u.thin=u.full;}}
  return u;};
const geo=o=>{const L=[];o?.scene?.traverse?.(n=>{if(n.isMesh)L.push(n.geometry);});return L;};
export const ready=()=>MS.ready;
export function lean(G,on){const k=G.k,set=(g,n,e,t)=>{if(!g?.index)return;const u=on?thin(g,n,e,t):g.userData;if(!u||u.full===undefined)return;const I=on?u.thin:u.full;if(g.index!==I)g.setIndex(I);};
  for(const g of geo(k.mage))set(g,17000,.02,'mage');for(const g of geo(k.hr))set(g,15000,.02,'hand');for(const g of geo(k.hl))set(g,9000,.02,'hand');world(G,on);}
export function world(G,on){G.R.scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.geometry?.index)return;const m=o.material?.defines?.MATID,g=o.geometry,c=(g.userData.full||g.index).count/3;if(m!==6&&m!==1&&!(o.isInstancedMesh&&m!==9&&m!==8)||c<2400)return;/* land and crags, and the barrels and crates that are rounder than a small screen can tell */const u=on?(m===1?thin(g,9500,.0008,'land'):m===6?thin(g,2300,.014,'crag'):thin(g,Math.max(900,c*.2),.02,'thing')):g.userData;if(u?.full===undefined)return;const I=on?u.thin:u.full;if(g.index!==I)g.setIndex(I);});}
