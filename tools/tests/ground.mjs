// pictures of the ground: cracks, prints. node gnd.mjs out quality
import fs from 'fs';import puppeteer from '/home/claude/game/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js';
let s=fs.readFileSync('/tmp/mv'+(process.argv[3]==='h'?'h':'')+'.mjs','utf8');s=s.slice(s.indexOf('const b=await'),s.indexOf('let n=0')).replace('kind=henge','kind='+(process.argv[4]||'cloister')).replace('size=medium','size='+(process.argv[5]||'medium'));const tp=0;const OUT=process.argv[2];
await eval(`(async()=>{${s}
p.on('pageerror',e=>console.log('ERR',String(e.stack).slice(0,400)));let i=0;
for(const job of (process.argv[6]||'crack,cracknear,heat,walk,snow').split(',')){const u=await p.evaluate(job=>{const G=__utter,m=G.me,f=G.foe,R=G.R;if(!window.M0){window.M0=m.pos.clone();G.env.set('dusk','clear');}G.epic.clear();G.marks.clean();m.pos.copy(M0);m.yaw=window.Y0??(window.Y0=m.yaw);m.place();f.pos.set(M0.x+14,M0.y+2,M0.z+3);f.place();
const yaw=m.yaw,fx=-Math.sin(yaw),fz=-Math.cos(yaw);if(job==='snow')G.env.set('day','snow');else if(job==='rain')G.env.set('day','rain');else G.env.set('dusk','clear');stub(()=>{for(let i=0;i<40;i++)G.tick(1/60);});
if(/crack|heat/.test(job)){const d=job==='cracknear'?2.2:4.6,x=m.pos.x+fx*d,z=m.pos.z+fz*d;stub(()=>{G.epic.crack({x,y:G.W.floor(x,z,m.pos.y+1),z},job==='cracknear'?.8:1.7,G.blendOf(job==='heat'?'fire':'earth'),job==='heat'?1:0);for(let i=0;i<(job==='heat'?50:80);i++)G.tick(1/60);});m.pitch=job==='cracknear'?-.62:-.33;m.look();}
else{stub(()=>{m.yaw=yaw;for(let i=0;i<105;i++){m.move(1/60,0,1,job==='run',false);m.look();G.tick(1/60);}for(let i=0;i<40;i++){m.move(1/60,0,0,false,false);G.tick(1/60);}m.yaw=yaw+Math.PI;m.look();for(let i=0;i<30;i++)G.tick(1/60);});m.pitch=-.78;m.look();}
for(let i=0;i<14;i++)G.tick(1/600);const n=G.marks.fd.filter((v,i)=>i%4===3&&v>0).length;return{u:document.querySelector('#view').toDataURL('image/jpeg',.92),n,w:G.env.c.wet,sn:G.env.c.snow};},job);console.log(job,u.n,u.w,u.sn);fs.writeFileSync(OUT+'_'+(i++)+'.jpg',Buffer.from(u.u.split(',')[1],'base64'));}
await b.close();})()`);
