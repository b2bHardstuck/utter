// Up to five mages in one ruin, everyone against everyone. Whoever is left standing takes the round, three rounds take the match.
// Each one is connected to each other one by a line of their own (inside Claude: one shared room), and decides alone about their own wounds, as in a duel.
// The one with the lowest seat keeps the clock; if they leave, the next one does.
import * as THREE from 'three';import {Net,newCode,cleanName} from './net.js';import {newSpec,okSpec} from './arena.js';import {Body,MageView} from './actors.js';import {Bot,RIVALS} from './bot.js';
export const MAX=5,WINS=3;const FIRST=new Set(['go','mask']),NOT=new Set(['sc','lk']);
const $=i=>document.getElementById(i),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),now=()=>performance.now(),V=v3(),okU=x=>typeof x==='string'&&/^[a-z0-9]{9}$/.test(x);
// a robe, its light, and how it is written on the screen
export const ROBES=[[[.045,.050,.085],[.55,.78,1],'#8fc4ff'],[[.105,.028,.030],[1,.42,.20],'#ff8d5c'],[[.030,.070,.035],[.45,1,.40],'#8df08a'],[[.075,.035,.105],[.78,.50,1],'#c79bff'],[[.115,.080,.022],[1,.80,.30],'#ffd35e'],[[.022,.075,.080],[.35,1,.92],'#6fe8dc'],[[.110,.040,.075],[1,.50,.80],'#ff9ad0'],[[.095,.095,.090],[1,.97,.90],'#f3eee2'],[[.020,.020,.024],[1,.22,.22],'#ff6464'],[[.085,.055,.035],[.85,1,.55],'#d6ef8c']];
// inside Claude: what one says, everybody in the room hears
class Hub{
  constructor(P,name){this.P=P;this.sq=0;this.ev=[];this.L=new Map();this.st=null;P.G.lobby.R.join(name).then(R=>{if(this.end){R.leave();return;}this.R=R;R.onPeers(c=>this.peers(c),()=>{this.R=null;for(const l of this.L.values())l.lost();});this.flush();}).catch(e=>P.fail(e));}
  peers(c){const seen=new Set();for(const p of c.peers){const q=p.presence;if(p.sameTab||p.kind!=='viewer'||q?.v!==2||!okU(q.u))continue;seen.add(p.peer);let l=this.L.get(p.peer);if(!l){l=new RoomLink(this,q.u);this.L.set(p.peer,l);this.P.met(l,q.u,cleanName(q.n));}l.last=now();if(q.s&&q.s!==l.s_){l.s_=q.s;l.fire('st',q.s);}if(Array.isArray(q.e))for(const e of q.e)if(Array.isArray(e)&&e[0]>l.seen){l.seen=e[0];if(!e[3]||e[3]===this.P.uid)l.fire(e[1],e[2]);}}for(const [k,l]of this.L)if(!seen.has(k)){this.L.delete(k);l.lost();}}
  say(t,d,to){if(t==='st')this.st=d;else{const n=now();this.ev.push([++this.sq,t,d,to||0,n]);const keep=t=>t==='b'?700:3500;this.ev=this.ev.filter(e=>n-e[4]<keep(e[1]));}this.flush();}
  flush(){if(!this.R)return;let e=this.ev.map(x=>x.slice(0,4));while(e.length>1&&JSON.stringify(e).length>3000){const i=e.findIndex(x=>x[1]==='b'),k=i>=0?i:0;e.splice(k,1);this.ev.splice(k,1);}this.R.presence({v:2,u:this.P.uid,n:this.P.name,s:this.st,e}).catch(()=>{});}
  close(){this.end=1;try{this.R?.leave();}catch{}}
}
class RoomLink{constructor(H,u){this.H=H;this.u=u;this.h={};this.up=true;this.last=now();this.rtt=0;this.seen=0;}on(t,f){this.h[t]=f;return this;}fire(t,d){try{this.h[t]?.(d);}catch(e){console.error(e);}}send(t,d){this.H.say(t,d,this.u);}lost(){if(this.up){this.up=false;this.fire('lost');}}close(){}}
export class Party{
  // keeper: the one who was asked and said yes. Everybody else finds the way through them
  constructor(G,keeper,rivals=0){this.G=G;this.uid=newCode();this.name=G.lobby.n;this.keep=keeper?this.uid:null;this.M=new Map([[this.uid,{u:this.uid,n:this.name,slot:0,me:1}]]);this.solo=rivals;this.live=false;this.match=0;this.round=0;this.phase=0;this.sc=Array(MAX).fill(0);this.win=-1;this.hb=0;this.h={};this.wt=[];this.want=0;this.in=new Set();
    if(rivals){const L=[...RIVALS].sort(()=>Math.random()-.5);for(let i=1;i<=Math.min(MAX-1,rivals);i++){const r=L[(i-1)%L.length],u='bot'+String(i).padStart(6,'0');this.M.set(u,{u,n:r.n,slot:i,riv:r});}}
    else/* how many one has reached is said again and again, and as soon as everyone has everyone it begins */this.iv=setInterval(()=>{if(this.end)return clearInterval(this.iv);this.send('pu',this.ends().length);if(this.first){this.tell();if(!this.live&&this.whole()&&(this.M.size>this.want||now()-this.wT>20000))this.begin(this.spec(),1);}},700);}
  get L(){return[...this.M.values()].sort((a,b)=>a.slot-b.slot);}
  get me(){return this.M.get(this.uid);}
  // who keeps the door and the clock: at first the one who was asked, later whoever sits lowest and is still there
  get lead(){return this.live?this.L.find(m=>this.in.has(m.u)&&(m.me||m.link?.up)):this.M.get(this.keep);}
  get first(){return!!this.lead?.me;}
  // ---- what the game asks a connection for
  get host(){return this.solo?true:this.first;}
  get R(){return this.hub?.R||null;}
  get rtt(){const L=this.ends();return L.length?L.reduce((s,l)=>s+(l.rtt||0),0)/L.length:0;}
  get last(){return Math.max(now()-1e5,...this.ends().map(l=>l.last||0));}
  set calm(x){for(const l of this.ends())l.calm=x;}
  ends(){return[...this.M.values()].filter(m=>m.link?.up).map(m=>m.link);}
  send(t,d,fast){if(this.hub){this.hub.say(t,d);return;}for(const l of this.ends())l.send(t,d,fast);}
  talk(s,m){this.mic=s;this.quiet=m;for(const l of this.ends())l.talk?.(s,m);}
  mute(m){this.quiet=m;for(const l of this.ends())l.mute?.(m);}
  close(){if(this.end)return;this.end=1;clearInterval(this.iv);clearTimeout(this.jt);this.hub?.close();for(const m of this.M.values()){m.fv?.off();if(m.link){m.link.h={};m.link.close();}}for(const w of this.wt)w.close();}
  // ---- coming together
  room_(u){return this.hub||(this.hub=new Hub(this,'ring-'+u));}
  // somebody knocks, and was let in
  admit(code){if(this.M.size+this.wt.length>=MAX)return;this.want++;this.wT=now();const G=this.G,n=new Net(code,G.lobby),room=G.lobby.kind==='room';n.slow=1;this.wt.push(n);const off=k=>{if(!this.wt.includes(n))return;this.wt=this.wt.filter(x=>x!==n);if(k){this.want--;n.close();}};if(room)this.room_(this.lead.u);n.on('join',()=>{}).on('pj',m=>{if(!Array.isArray(m)||!okU(m[0]))return;if(room){n.send('ph',[this.lead.u]);setTimeout(()=>{off();n.close();},2500);return;}off();if(!this.M.has(m[0]))this.met(n,m[0],cleanName(m[1]));}).on('dead',()=>off(1)).on('lost',()=>off(1));n.open().catch(()=>off(1));setTimeout(()=>off(1),45000);}
  // and the one who knocks
  join(code){const G=this.G,n=new Net(code,G.lobby);n.slow=1;this.wt.push(n);const say=()=>{if(this.end||this.keep)return clearInterval(k);if(n.up)n.send('pj',[this.uid,this.name]);},k=setInterval(say,900);n.on('join',say).on('pt',m=>{if(!this.keep&&okU(m?.[0])){this.wt=this.wt.filter(x=>x!==n);this.keep=m[0];this.met(n,m[0],'');}this.roster(m);}).on('ph',m=>{if(this.keep||!okU(m?.[0]))return;this.keep=m[0];this.room_(m[0]);this.wt=this.wt.filter(x=>x!==n);setTimeout(()=>n.close(),1500);}).on('dead',e=>this.fail(e)).on('lost',()=>{if(!this.keep)this.fail(new Error('lost'));});n.open().catch(e=>this.fail(e));this.jt=setTimeout(()=>{if(!this.live&&!this.L.some(m=>m.link))this.fail(new Error('slow'));},75000);}
  fail(e){if(this.end||this.live)return;const G=this.G;this.close();if(G.ring===this)G.ring=null;/* whoever is already fighting simply fights on */if(!G.net)G.fail(e);}
  // a line to somebody stands
  met(l,u,n){if(this.end)return;let m=this.M.get(u);if(m?.link&&m.link!==l&&m.link.up){l.close();return;}if(!m){if(this.M.size>=MAX)return;m={u,n:n||'A mage',slot:-1};this.M.set(u,m);}if(n)m.n=n;m.link=l;l.slow=1;
    for(const [k,f]of Object.entries(this.ear||(this.ear=this.G.ears_(this))))l.on(k,d=>this.hear(m,k,f,d));
    l.on('pt',d=>{if(this.hub&&!this.keep)this.keep=d?.[0];if(m===this.lead)this.roster(d);}).on('pu',d=>{m.ups=d|0;}).on('pg',d=>this.clock(m,d)).on('kn',d=>{if(this.first&&typeof d?.[0]==='string')this.admit(d[0]);}).on('rl',d=>this.G.taboo.hear(d,l)).on('rdy',d=>{if(Array.isArray(d)&&d.length===3&&d.every(Number.isFinite))m.fr=d;}).on('bye',()=>this.gone(m)).on('lost',()=>this.gone(m)).on('join',()=>{}).on('voice',s=>{m.fv?.off();m.fv=this.G.audio.speaker(s);});
    if(this.mic)l.talk?.(this.mic,!!this.quiet);if(l.vs)l.h.voice(l.vs);if(this.first){this.seat();this.tell();}}
  seat(){for(const m of this.M.values())if(m.slot<0){const S=new Set([...this.M.values()].map(x=>x.slot));let s=0;while(S.has(s))s++;m.slot=s;}}
  tell(){this.send('pt',[this.uid,this.L.filter(m=>m.slot>=0).map(m=>[m.slot,m.u,m.n])]);if(this.live)this.G.lobby.set({s:this.M.size>=MAX?4:1});}
  roster(m){if(this.end||this.first||!Array.isArray(m)||!Array.isArray(m[1]))return;const S=new Set();for(const q of m[1].slice(0,MAX)){if(!Array.isArray(q)||!okU(q[1])||!(q[0]>=0&&q[0]<MAX))continue;const u=q[1];S.add(u);let x=this.M.get(u);if(!x){x={u,n:'',slot:-1};this.M.set(u,x);}x.slot=q[0]|0;if(u!==this.uid)x.n=cleanName(q[2]);if(!x.me&&!x.link&&!x.w&&!this.hub){/* everyone to everyone: both know the same two names, and meet under them */const n=x.w=new Net([this.uid,u].sort().map(s=>s.slice(0,7)).join(''),this.G.lobby);n.slow=1;this.wt.push(n);const off=()=>{this.wt=this.wt.filter(k=>k!==n);x.w=null;};n.on('join',()=>{off();this.met(n,u,x.n);}).on('dead',()=>{off();n.close();}).on('lost',()=>{off();n.close();});n.open().catch(()=>{off();n.close();});}}
    for(const [u,x]of this.M)if(!S.has(u)&&!x.me&&!this.in.has(u)){if(this.hub&&x.slot<0)continue;x.w?.close();x.link?.close?.();this.M.delete(u);}if(this.live)this.G.lobby.set({s:this.M.size>=MAX?4:1});}
  // everyone connected with everyone?
  whole(){const n=this.M.size;return n>1&&this.L.every(m=>m.me?this.ends().length>=n-1:m.link?.up&&(m.ups||0)>=n-1);}
  // what one of them says is heard as if they were the only other one
  hear(m,k,f,d){const G=this.G,b=m.body;if(G.net!==this||!b||!G.playing||NOT.has(k)||FIRST.has(k)&&m!==this.lead)return;const o=G.foe;G.foe=b;try{f(d);}finally{if(G.foe===b)G.foe=o;}}
  gone(m){if(this.end||m.out)return;const G=this.G;m.fv?.off();m.fv=null;if(m.link){m.link.up=false;m.link.h={};const l=m.link;setTimeout(()=>l.close(),200);}
    if(!this.live||!this.in.has(m.u)){const k=m.u===this.keep;this.M.delete(m.u);if(!this.live&&k)this.fail(new Error('gone'));return;}
    m.out=1;const b=m.body;if(b){if(b.alive){b.alive=false;b.hp=0;G.great.off(b);G.arc.drop(b);b.act=b.seq=b.queue=b.now=null;}b.hidden=1e9;b.view?.off?.();b.pos.y=-60;}this.M.delete(m.u);this.in.delete(m.u);if(this.in.size<2){G.banner('Your friend left','',2600);setTimeout(()=>{if(G.party===this)G.menu();},2600);}else{G.toast(m.n,'has left',2200);if(this.host)this.count_();}}
  // ---- the match
  spec(){const G=this.G,s=G.spec_(),n=this.M.size;if(s.i){s.n=Math.max(2,n);/* many islands, each of them not too large */if(n>3&&(s.size==='large'||s.size==='huge'))s.size='medium';}return s;}
  async begin(sp,no){if(this.busy)return;this.busy=1;const G=this.G,old=G.net;clearTimeout(this.jt);const fresh=!this.live;this.in=new Set(this.L.filter(m=>m.slot>=0&&(m.me||m.riv||m.link?.up)).map(m=>m.u));this.live=true;this.match=no;this.round=1;this.phase=0;this.win=-1;this.nx=this.ck=0;this.sc.fill(0);this.sp=sp;for(const m of this.M.values()){m.fr=null;m.body=null;}if(this.host)this.beat();G.gen=(G.gen||0)+1;if(G.chan)G.release(true);if(G.playing){G.playing=false;G.paused=false;G.clear();G.me=G.foe=null;}if(old&&old!==this){old.h={};setTimeout(()=>old.close(),1500);}
    clearTimeout(G.akT);if(G.ring===this)G.ring=null;if(G.pend===this)G.pend=null;G.party=this;G.net=this.solo?null:this;G.ask_=null;G.lobby.out=null;if(fresh){G.fv?.off();G.fv=null;}G.lobby.set({s:this.solo?2:this.M.size>=MAX?4:1});G.riv=null;G.show(null);if(fresh&&!this.solo)G.chat();await G.newArena(sp);this.busy=0;if(this.end||G.party!==this)return;G.dirty=true;if(!this.solo)document.querySelector('#gF figcaption').firstChild.textContent=this.in.size>2?'Your rivals':this.L.find(m=>!m.me)?.n||'Your rival';G.begin(this.me.slot);if(this.host&&!this.solo)G.net.send('env',G.envMsg());G.taboo.begin();}
  // where each of them begins: around the ruin, all looking inward
  ring(W){const A=W.A;A.sp2||=A.spawns;const L=this.L.filter(m=>this.in.has(m.u)),n=L.length;if(A.isle||n<3){/* an island for each of them, or the two places of a duel */const S=[];L.forEach((m,i)=>{S[m.slot]=A.sp2[i%A.sp2.length];});for(let i=0;i<MAX;i++)S[i]||=A.sp2[0];A.spawns=S;return;}const a0=Math.atan2(A.sp2[0][1],A.sp2[0][0]),S=[];L.forEach((m,i)=>{const a=a0+i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);let r=6;while(r<60&&W.q_(c*(r+.5),s*(r+.5))<15.5)r+=.5;S[m.slot]=[c*r,s*r];});for(let i=0;i<MAX;i++)S[i]||=S[L[0].slot];A.spawns=S;}
  people(){const G=this.G;this.ring(G.W);const P=[];for(const m of this.L){if(!this.in.has(m.u))continue;const [q,y]=G.spawn(m.slot),R=ROBES[m.slot],b=new Body(G,q,{isLocal:!!m.me,id:m.slot});b.yaw=y;b.look();b.name=m.n;b.col=R[2];b.view=new MageView(G,G.k.mage,m.riv?m.riv.c:R[0],m.riv?m.riv.g:R[1]);m.body=b;b.mem=m;if(m.me){b.view.off();G.me=b;P.unshift(b);}else{if(m.riv){b.bot=true;b.riv=m.riv;b.mind=new Bot(G,b);}else{b.remote=true;b.buf=[];}P.push(b);}}
    G.players=P;G.bot=P.find(b=>b.mind)?.mind||null;G.camD=.4;G.camS=.1;for(const b of P){b.tgt=-1;this.aim(b,1);}G.foe=G.vs(G.me)||P[1];}
  // whom somebody means: for oneself the one one looks at, for a rival whoever is near and not already beset
  aim(b,first){const G=this.G;if(b.remote||!b.alive)return;const cur=G.players.find(x=>x.id===b.tgt);let best=null,bs=1e9;for(const x of G.players){if(x===b||!x.alive||x.hidden>0&&!b.isLocal)continue;const d=x.pos.distanceTo(b.pos);let s;if(b.isLocal){V.set(x.pos.x,x.pos.y+1,x.pos.z).sub(b.eye()).normalize();s=(1-V.dot(b.aim))*60+d*.12-(x===cur?1.2:0);}else{let n=0;for(const o of G.players)if(o!==b&&o.alive&&o.tgt===x.id)n++;s=d+n*7+Math.random()*8-(x===cur?5:0)-(x.hp<35?4:0);}if(s<bs){bs=s;best=x;}}if(best)b.tgt=best.id;if(first)b.at_=G.t+Math.random()*3;}
  tick(dt,dt0){const G=this.G;if(!G.playing)return;for(const b of G.players){if(b.isLocal)this.aim(b);else if(b.bot&&b.alive&&((b.at_||0)<G.t||!G.vs(b)?.alive)){b.at_=G.t+2.5+Math.random()*3.5;this.aim(b);}}
    /* who has fallen watches the others */const f=G.me.alive?G.vs(G.me):this.watch();if(f)G.foe=f;
    if(!this.solo){/* the slowest sets the pace at the gate */const L=[...this.M.values()].filter(m=>!m.me&&this.in.has(m.u));if(G.wait===1){const F=L.map(m=>m.fr&&m.fr[0]===this.sp.seed?m.fr:null);G.fr=[this.sp.seed,Math.min(100,...F.map(q=>q?Math.max(0,Math.min(100,q[1])):0)),F.every(q=>q?.[2])||G.gt>40&&F.some(q=>q?.[2])?1:0];}
      for(const m of L)if(m.fv&&m.body){m.fv.move(m.body.eye(),m.body);m.body.say=m.fv.level;}if((this.hb-=dt0)<0&&this.host)this.beat();}
    if(this.host){if(this.phase===0&&G.wait!==1&&G.wait!==1.5){this.phase=1;this.beat();}if(this.ck>0&&(this.ck-=dt0)<=0)this.judge();if(this.nx>0&&(this.nx-=dt0)<=0){if(this.sc[this.win]>=WINS||this.whole()&&this.M.size>this.in.size)/* whoever came in the meantime is with them from now on; between two pictures, not in the middle of one */setTimeout(()=>{if(!this.end)this.begin(this.spec(),this.match+1);},0);else{this.round++;this.phase=1;this.win=-1;this.beat();G.round_(0);}}}if(!G.me)return;const a=this.sc[G.me.id]|0,b=G.foe?this.sc[G.foe.id]|0:0;if(G.score[0]!==a||G.score[1]!==b)G.score=[a,b];}
  watch(){const G=this.G,c=G.foe;if(c?.alive&&c!==G.me)return c;return G.players.find(x=>x.alive&&x!==G.me)||null;}
  // ---- the clock, said again and again, so that nobody can miss it
  beat(){this.hb=.7;if(this.solo)return;this.send('pg',[this.match,this.round,this.phase,this.win,this.sc,this.sp,[...this.in]]);}
clock(m,d){if(this.end||this.busy||this.solo||this.first||m!==this.lead||!Array.isArray(d)||d.length!==7||!Array.isArray(d[4])||!Array.isArray(d[6]))return;const G=this.G;const sp=okSpec(d[5]);if(!sp)return;if(d[0]!==this.match){if(d[0]>this.match&&d[6].includes(this.uid)&&d[6].every(u=>u===this.uid||this.M.get(u)?.link?.up))this.begin(sp,d[0]);return;}if(!G.playing)return;for(let i=0;i<MAX;i++)this.sc[i]=d[4][i]|0;if(d[2]>=1&&G.wait===1)G.count();if(d[1]>this.round){this.round=d[1];this.phase=1;this.win=-1;G.round_(0);return;}if(d[2]===2&&d[1]===this.round&&this.phase!==2){this.phase=2;this.win=d[3]|0;this.ended();}}
  renew(){if(this.host)this.begin(this.spec(),this.match+1);}
  // somebody is down
  count_(){if(this.host&&this.phase===1&&!(this.ck>0)&&this.G.players.filter(p=>p.alive).length<2)this.ck=.5;}
  judge(){if(this.phase!==1)return;const A=this.G.players.filter(p=>p.alive);if(A.length>1)return;this.phase=2;this.win=A[0]?A[0].id:-1;if(A[0])this.sc[A[0].id]++;this.beat();this.ended();this.nx=this.sc[this.win]>=WINS?7:5;}
  ended(){const G=this.G,b=G.players.find(p=>p.id===this.win),w=b&&this.sc[b.id]>=WINS,I=b===G.me;G.over=1;if(G.chan)G.release(true);G.great.off(G.me);G.banner(w?(I?'Victory':'Defeat'):I?'They fall':b?b.name+' stands':'Nobody stands',w&&!I?b.name:'',w?4200:1900);G.audio.play(I?'u_win':w?'u_lose':'mu_start',null,{v:.85});}
  die(x){const G=this.G,I=x===G.me,near=x.pos.distanceTo(G.R.cam.position)<16;x.gon=x.want=false;G.great.off(x);G.arc.drop(x);if(I)G.wh.close(false);x.alive=false;x.hp=0;x.shield=null;x.channel=0;x.act=x.seq=x.queue=x.now=null;const by=x.fin?.by,left=G.players.filter(p=>p.alive).length;
    /* the great farewell for oneself and for what happens close by; it is too much to have it five times at once */const rel=(I||near)&&G.rel.L.length<(G.R.mob?1:2)&&G.rel.begin(x,()=>{})&&x.rel;if(I||left<2){G.cine.stark(.9);G.cine.kill(x,rel);}if(I&&G.chan)G.release(true);
    if(!rel){G.later(.42,()=>G.fx.emit(G.blendOf('spirit'),v3(x.pos.x,x.pos.y+.8,x.pos.z),30,{s:.42,sp:2.2,spread:.8,life:1.5}));G.audio.play('s_spirit',x.pos,{v:.9,r:.7,lag:.15});G.audio.play('body',x.pos,{v:.9,lag:.42});}G.audio.play('bd_die',x.pos,{v:.9});
    if(!G.over){if(I){G.pad.tap(1,.7,rel?200:700);if(left>1)G.banner('You fall','',1900);}else if(left>1)G.toast(x.name,'falls',1700);}this.count_();}
}
