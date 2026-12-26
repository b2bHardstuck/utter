import fs from 'fs';import puppeteer from '/home/claude/game/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
let s=fs.readFileSync('/tmp/mv.mjs','utf8');s=s.slice(s.indexOf('const b=await'),s.indexOf('let n=0'));const tp=0,N=+process.argv[2]||5,SEC=+process.argv[3]||40;
await eval(`(async()=>{${s}
p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,500)));p.on('console',e=>{if(e.type()==='error'||/circle/.test(e.text()))console.log('LOG',e.text().slice(0,300));});
await p.evaluate(i=>{window.ISL=i;},+process.argv[4]||0);console.log(await p.evaluate(async N=>{const ISL=+(new URLSearchParams(location.search).get('isl')||window.ISL||0);const G=__utter;G.menu();G.mic=async()=>{};window.dr=G.R.draw;G.R.draw=()=>{};G.cfg.isle=ISL;G.cfg.size='medium';G.soloRing(N);const t=performance.now();while(!(G.party&&G.playing&&G.wait===0)&&performance.now()-t<90000){await new Promise(r=>setTimeout(r,100));if(G.wait===1){G.skip=1;}}return JSON.stringify({w:G.wait,n:G.players.length,size:G.spec.size,pos:G.players.map(p=>[p.name,p.pos.x|0,+p.pos.y.toFixed(1),p.pos.z|0,p.tgt])});},N));
const step=async(n)=>p.evaluate(async n=>{const G=__utter;const t0=performance.now();G.raf_=1;stub(()=>{for(let i=0;i<n;i++){if(!G.keepme)0;G.tick(1/60);}});return ((performance.now()-t0)/n).toFixed(2)+' ms/tick alive '+G.players.filter(p=>p.alive).map(p=>p.name.split(' ').pop()+':'+(p.hp|0)+'>'+p.tgt).join(' ')+' spells '+G.spells.length+' round '+G.party.round+' ph '+G.party.phase+' sc '+G.party.sc.slice(0,N_).join();},n);
await p.evaluate(N=>{window.N_=N+1;},N);
await step(200);await p.evaluate(()=>{__utter.R.draw=window.dr;for(let i=0;i<6;i++)__utter.tick(1/60);});await p.screenshot({path:'/tmp/rg1.png'});
for(let k=0;k<SEC/5;k++)console.log(k*5+5,await step(300));
await p.evaluate(()=>{const G=__utter;G.R.draw=window.dr;for(let i=0;i<8;i++)G.tick(1/60);});await p.screenshot({path:'/tmp/rg2.png'});await b.close();})()`);
