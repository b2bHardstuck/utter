import puppeteer from '/home/claude/game/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
const S=ms=>new Promise(r=>setTimeout(r,ms));const q=process.argv[2]||'auto',port=process.argv[3]||5173,kind=process.argv[4]||'henge',sky=process.argv[5]||'rain';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-gpu-watchdog'],protocolTimeout:900000});
const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,400)));p.on('console',m=>{const t=m.text();if(/ERROR|error C|Shader|INVALID/.test(t))console.log(t.slice(0,900));});
await p.setViewport({width:852,height:393,deviceScaleFactor:2.5,isMobile:true,hasTouch:true});
await p.evaluateOnNewDocument(q=>{localStorage.setItem('utter.q0',q);},q);
await p.goto(`http://127.0.0.1:${port}/?test&phone&arena=11&kind=${kind}&size=medium&relay=&q=${q}`);await p.waitForFunction('window.__utter&&document.getElementById("home").classList.contains("on")',{timeout:300000});
await p.evaluate(()=>{const G=__utter;G.hold=1;G.mic=async()=>{};G.voice.state='none';G.solo();});
await p.evaluate(async()=>{const G=__utter;for(let i=0;i<200&&!G.playing;i++)await new Promise(r=>setTimeout(r,100));});
const out=await p.evaluate(async(q,sky,I)=>{const G=__utter,R=G.R,gl=R.gl;G.env.set('dusk',sky);G.setQ(q);G.size();if(G.pace&&I>=0){G.pace.i=I;G.pace.put();}G.wait=0;G.show(null);G.noLock=1;G.bot.update=()=>{};
 const px=new Uint8Array(4),fin=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);};
 const r=R.r,T={},add=(k,t)=>{T[k]=(T[k]||0)+t;};let on=0;const nm=m=>Object.entries(R.P).find(([k,v])=>v===m)?.[0]||'?';
 const d0=R.draw.bind(R);R.draw=(m,t)=>{if(!on)return d0(m,t);r.setRenderTarget(null);fin();const a=performance.now();d0(m,t);r.setRenderTarget(null);fin();add(nm(m),performance.now()-a);};
 const r0=r.render.bind(r);r.render=(s,c)=>{if(!on||s===R.fsS)return r0(s,c);const k=s===R.scene?'gbuffer':s===R.fx?'fx':s===R.sh?'shadow':s===R.shS?'shadowStatic':s===R.dist?'dist':'x';const t0=r.getRenderTarget();r.setRenderTarget(null);fin();r.setRenderTarget(t0);const a=performance.now(),tr=r.info.render.triangles,dc=r.info.render.calls;r0(s,c);add(k+'_js',performance.now()-a);r.setRenderTarget(null);fin();r.setRenderTarget(t0);add(k,performance.now()-a);add(k+'_tri',r.info.render.triangles-tr);add(k+'_calls',r.info.render.calls-dc);};
 for(let i=0;i<24;i++)G.tick(1/60);on=1;const N=8;for(let i=0;i<N;i++)G.tick(1/60);on=0;for(const k in T)T[k]=+(T[k]/N).toFixed(1);
 // a full frame without interruption
 const a=performance.now();for(let i=0;i<4;i++){G.tick(1/60);fin();}const full=(performance.now()-a)/4;
 window.shots=[];const snap=()=>{const v=document.querySelector('#view'),c=document.createElement('canvas');c.width=v.width;c.height=v.height;c.getContext('2d').drawImage(v,0,0);shots.push(c.toDataURL('image/jpeg',.92));};for(let i=0;i<14;i++)G.tick(1/60);snap();for(let i=0;i<10;i++){G.me.yaw+=.022;G.me.look();G.tick(1/60);}snap();
 // the script alone
 const rr=R.render;R.render=()=>{R.frame++;};const L=[];for(let i=0;i<240;i++){const t=performance.now();G.tick(1/60);L.push(performance.now()-t);}R.render=rr;L.sort((a,b)=>a-b);
 return{q,W:R.W,H:R.H,ow:R.ow,oh:R.oh,full:+full.toFixed(0),js:[L[120],L[228]].map(x=>+x.toFixed(2)),T:Object.fromEntries(Object.entries(T).sort((a,b)=>b[1]-a[1]))};},q,sky,+(process.argv[6]??-1));
console.log(JSON.stringify(out));const sh=await p.evaluate(()=>window.shots);const fs=await import('fs');sh.forEach((d,i)=>fs.writeFileSync(`/tmp/pf_${q}_${i}.jpg`,Buffer.from(d.split(',')[1],'base64')));await b.close();
