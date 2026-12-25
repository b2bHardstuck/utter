// The connection alone, in the situations real homes produce. usage: node tools/nets.mjs
import puppeteer from 'puppeteer-core';import {PeerServer} from 'peer';import http from 'http';import fs from 'fs';import {spawn} from 'child_process';
PeerServer({port:9123,path:'/',host:'127.0.0.1'});http.createServer((q,r)=>{const f=q.url.startsWith('/netpage.js')?'netpage.js':'index.html';r.setHeader('content-type',f.endsWith('js')?'text/javascript':'text/html');r.end(fs.readFileSync('/tmp/netp/'+f));}).listen(8077,'127.0.0.1');
const B=()=>spawn('node',['/tmp/brk/b.mjs'],{stdio:'ignore'});let br=B();const S=ms=>new Promise(r=>setTimeout(r,ms));await S(1500);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--disable-features=WebRtcHideLocalIpsWithMdns','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']});
const R='relay=ws://127.0.0.1:9201,ws://127.0.0.1:9202',P='peer=127.0.0.1&pport=9123',NP='peer=127.0.0.1&pport=9';
const run=async(name,q,o={})=>{const X=[];for(let i=0;i<2;i++){const p=await(await b.createBrowserContext()).newPage();p.on('pageerror',e=>console.log('  [err]',String(e.stack).slice(0,300)));if(o.noRtc)await p.evaluateOnNewDocument(()=>{const F=RTCPeerConnection.prototype;F.addIceCandidate=async()=>{};const s=F.setRemoteDescription;F.setRemoteDescription=function(d){return s.call(this,{type:d.type,sdp:d.sdp.replace(/a=candidate.*\r\n/g,'')});};});await p.goto('http://127.0.0.1:8077/?'+(Array.isArray(q)?q[i]:q));X.push(p);}
 const [A,C]=X,t0=Date.now();const ok=await Promise.all(X.map(p=>p.waitForFunction('lobby.list.length===1',{timeout:o.t||20000,polling:50}).then(()=>1,()=>0)));const t1=Date.now();await A.evaluate(()=>window.duel?.()).catch(e=>console.log(e.message));const up=await Promise.all(X.map(p=>p.waitForFunction('window.N&&N.up',{timeout:30000,polling:20}).then(()=>1,()=>0)));const t2=Date.now();await S(o.w||4000);if(o.mid)await o.mid(A,C);const s=await Promise.all(X.map(p=>p.evaluate('stat()')));
 console.log(`\n== ${name}: seen ${ok} after ${t1-t0} ms, joined ${up} after ${t2-t1} ms`);for(const x of s)console.log('  ',JSON.stringify({host:x.host,ways:x.ways,rtt:x.rtt,num:x.num,order:x.order,fps:x.fps,rtc:x.rtc,sP:x.sP,sR:x.sR}),x.log.filter(l=>!/ask/.test(l)).join(' ; '));for(const p of X)await p.browserContext().close();};
await run('everything works',R+'&'+P);
await run('routers block direct',R+'&'+P,{noRtc:1});
await run('matchmaking service dead',R+'&'+NP);
await run('relays blocked','relay=&'+P,{t:25000});
await run('relays blocked for one only',[R+'&'+P,'relay=&'+P],{t:25000,w:3000});
await run('relays die mid-duel, direct stays',R+'&'+P,{mid:async()=>{br.kill();await S(7000);br=B();await S(9000);}});
await run('direct dies mid-duel, comes back',R+'&'+P,{mid:async(A,C)=>{await C.evaluate(()=>N.rtc.pc.close());await S(3000);console.log('  after 3 s',JSON.stringify(await A.evaluate('stat().ways')));await S(9000);}});
await run('relay only, relays restart',R+'&'+P,{noRtc:1,mid:async()=>{br.kill();await S(3500);br=B();await S(9000);}});
br.kill();await b.close();process.exit(0);
