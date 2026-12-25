// The ward: a pane of leaded light held in front with the wand. It takes most of a blow from the side it faces, and every blow is paid for in mana.
// Raised in the last instant it takes nothing and gives the blow back.
import * as THREE from 'three';
import {weave} from './weave.js';import {place,pack} from './cast.js';
const V=THREE.Vector3,v3=(x=0,y=0,z=0)=>new V(x,y,z),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),T=v3(),Q=new THREE.Quaternion();
const COS=.40;       // it covers a little more than sixty degrees to either side of where one looks
const PASS=.22;      // what still comes through
const PRICE=.60;     // mana for each point of damage kept away
const HOLD=6.5;      // mana per second just to keep it up
export const JUST=.21; // seconds after raising in which a blow is thrown back
export const POSE={R:[-.10,.10,-.05,.55,.85,1.05],L:[.10,.06,.03,.35,.55,-.25]}; // wand across the body, the other palm behind the pane
function dish(){const N=10,M=48,P=[],U=[],I=[],K=[];for(let i=0;i<=N;i++)for(let j=0;j<=M;j++){const r=i/N,a=j/M*Math.PI*2,x=Math.cos(a)*r,y=Math.sin(a)*r;P.push(x,y,-.20*(1-r*r));K.push(x*.4,y*.4,-1);U.push(r,j/M);if(i<N&&j<M){const q=i*(M+1)+j;I.push(q,q+1,q+M+1,q+1,q+M+2,q+M+1);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(K,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);return g;}
export class Guard{
  constructor(G){this.G=G;this.geo=dish();this.S=new Map();}
  of(p){let s=this.S.get(p);if(!s){const G=this.G,M=G.blendOf('arcane'),m=G.fx.shape(this.geo,12,M,{q:[0,0,0,0],a:[0,0,9],ro:14});m.visible=false;s={m,k:0,t:9,off:9,cd:0,hit:0,fl:0,l:{p:v3(0,-50,0),c:[...M.c],i:0,r:.12,range:7},snd:null};G.R.lights.push(s.l);this.S.set(p,s);}return s;}
  drop(p){const s=this.S.get(p);if(!s)return;s.m.kill();s.snd?.stop(.1);const L=this.G.R.lights,i=L.indexOf(s.l);if(i>=0)L.splice(i,1);this.S.delete(p);p.gk=0;}
  clear(){for(const p of[...this.S.keys()])this.drop(p);}
  // may it go up, and does it stay up
  can(p){const G=this.G,s=this.of(p);return p.alive&&!G.over&&!G.wait&&!p.gw&&!p.lock&&!p.act&&!p.seq?.length&&s.cd<=0&&p.mana>(p.gon?.5:7)&&!(p.st.freeze>0)&&!(p.hidden>0);}
  step(dt){const G=this.G;for(const p of[...this.S.keys()])if(!G.players.includes(p))this.drop(p);for(const p of G.players){const s=this.of(p),own=p.isLocal||p.bot;s.cd-=dt;s.t+=dt;s.off+=dt;if(own){const on=!!p.want&&this.can(p);if(on&&!p.gon){/* whoever flutters it up and down gets no gift for luck */s.t=s.off>.55?0:JUST;this.up(p,s);}else if(!on&&p.gon){s.off=0;this.down(p,s);}p.gon=on;if(on&&!(G.paused&&!G.net)){p.mana=Math.max(0,p.mana-HOLD*dt);if(p.isLocal)G.pad.texture(.02,.05+.05*Math.sin(G.t*30),0,.22);}}
      else if(!!p.gon!==!!s.was){s.was=p.gon;if(p.gon){s.t=0;this.up(p,s);}else this.down(p,s);}
      s.k+=((p.gon&&p.alive?1:0)-s.k)*Math.min(1,dt*(p.gon?17:12));if(s.k<.004)s.k=0;p.gk=s.k;this.draw(p,s,dt);}}
  up(p,s){const G=this.G,at=p.isLocal?null:p.pos;G.audio.play('s_shield',at,{v:.34,r:1.45});G.audio.play('swing',at,{v:.3,r:1.3});s.snd?.stop(.1);s.snd=G.audio.loop('l_bowl',p.isLocal?null:p.pos,.10);s.snd.rate?.(1.5);if(p.isLocal)G.pad.tap(.12,.4,80,{tl:.8});}
  down(p,s){s.snd?.stop(.25);s.snd=null;}
  draw(p,s,dt){const G=this.G,m=s.m,U=m.U;s.hit=Math.max(0,s.hit-dt*2.6);s.fl=Math.max(0,s.fl-dt*2.4);U.cA.value.z+=dt;m.visible=s.k>.01;s.l.i=0;if(!m.visible)return;const own=p.isLocal&&!(G.tpK>.03),cam=G.R.cam,c=p.glow||s.l.c,E=U.cE.value;E.lerp(T.set(...c),Math.min(1,dt*6));
    if(own){m.position.copy(cam.position);T.set(0,-.045,-(.74+.05*s.k-.05*s.hit)).applyQuaternion(cam.quaternion);m.position.add(T);m.quaternion.copy(cam.quaternion);m.scale.setScalar(.47*(.80+.20*s.k));}
    else{Q.setFromEuler(new THREE.Euler(p.pitch*.75,p.yaw,0,'YXZ'));T.set(0,0,-(.78-.08*s.hit)).applyQuaternion(Q);m.position.set(p.pos.x+T.x,p.pos.y+1.22+T.y,p.pos.z+T.z);m.quaternion.copy(Q);m.scale.setScalar(.70*(.75+.25*s.k));s.snd?.move?.(p.pos);}
    U.uQ.value.set(s.k,p.isLocal||p.bot?cl(1-p.mana/38):0,s.fl,own?1:0);U.uI.value=(own?.50:.80)*(1+1.3*s.hit+2.2*s.fl);U.uAl.value=s.k;s.l.p.copy(m.position);s.l.c=E.toArray();s.l.i=(own?1.6:3.4)*s.k*(1+5*s.hit+9*s.fl);}
  // is this point on the guarded side?
  faces(p,x,z,y){const e=p.aim,dx=x-p.pos.x,dz=z-p.pos.z,dy=y===undefined?0:(y-p.pos.y-1.1)*.6,l=Math.hypot(dx,dy,dz)||1,h=Math.hypot(e.x,e.z)||1;return(dx*e.x/h+dz*e.z/h)/l>COS;}
  covers(p,o){return p.gk>.35&&!p.shield&&this.faces(p,o.x,o.z,o.y);}
  // something that flies meets the pane before it meets the mage
  stops(p,q,s,v){if(!(p.gk>.35)||p.shield)return false;const dx=q.x-p.pos.x,dy=q.y-p.pos.y-1.1,dz=q.z-p.pos.z;return Math.hypot(dx,dy,dz)<1.05+s*.6&&v.x*dx+v.z*dz<0&&this.faces(p,q.x,q.z,q.y);}
  // how much of a blow comes through: 1 all of it, 0 nothing
  take(p,d,o){const G=this.G,b=o.by;let x,z;const kh=o.kb?Math.hypot(o.kb.x,o.kb.z):0,ky=o.kb?Math.abs(o.kb.y):0;if(kh>.3&&kh>ky*.25){x=-o.kb.x;z=-o.kb.z;/* what pulls comes from the other side */if(b&&b!==p&&x*(b.pos.x-p.pos.x)+z*(b.pos.z-p.pos.z)<0&&Math.hypot(b.pos.x-p.pos.x,b.pos.z-p.pos.z)<7){x=-x;z=-z;}}else if(ky<1.2&&b&&b!==p){x=b.pos.x-p.pos.x;z=b.pos.z-p.pos.z;}else return 1;
    if(!this.faces(p,p.pos.x+x,p.pos.z+z))return 1;const s=this.of(p),own=p.isLocal||p.bot;/* one spell strikes, bursts and splashes: all of it went back */if((s.jt||0)>G.t){o.kb?.set(0,0,0);return 0;}this.strike(p,s,x,z,o.q?.35:cl(.45+d/45));if(!own){o.kb?.multiplyScalar(.35);return PASS;}
    if(!o.q&&s.t<JUST+(p.bot?0:.03)){this.back(p,s,o);o.kb?.set(0,0,0);return 0;}
    const c=d*PRICE;if(p.mana>c){p.mana-=c;o.kb?.multiplyScalar(.35);return PASS;}
    /* more than there was mana for: it breaks, and the rest goes through */const f=c>0?p.mana/c:0;p.mana=0;this.burst(p,s);return 1-(1-PASS)*f;}
  // where a spell was thrown back nothing stays behind to burn
  calm(q){for(const [p,s] of this.S)if((s.jt||0)>this.G.t&&Math.hypot(q.x-p.pos.x,q.z-p.pos.z)<3.2)return true;return false;}
  strike(p,s,x,z,k){const G=this.G,n=G.t;const l=Math.hypot(x,z)||1,c=Math.cos(p.yaw),q=Math.sin(p.yaw);/* where on the pane it struck, seen by its bearer */const side=cl((x*c-z*q)/l*1.1,-.7,.7);s.hit=Math.min(1,s.hit+k);if((s.nx||0)>n)return;s.nx=n+(k<.4?.12:.05);s.m.U.cA.value.set(side,(Math.random()-.4)*.5,0);const at=s.m.position.clone();G.fx.emit(G.blendOf('light'),at,Math.round(4+16*k),{s:.22,sp:2+3*k,life:.45});if(k>.4||(s.sx||0)<n){s.sx=n+.38;G.audio.play('s_shield',p.isLocal?null:at,{v:k>.4?.25+.45*k:.2,r:1.55-.5*k});}if(k>.5){G.audio.play('gl_break',p.isLocal?null:at,{v:.16*k,r:1.5});G.fx.ring(at,.9+k,.28);}if(p.isLocal){G.pad.tap(.35+.6*k,.4+.5*k,90+110*k,{tl:.9});G.fx.shake=Math.min(1.2,G.fx.shake+.28*k);}}
  // thrown back, in the element it came in, half as strong
  back(p,s,o){const G=this.G;G.cine.freeze(90);G.cine.flare=2.4;if(p.isLocal)G.cine.blast=Math.max(G.cine.blast,.07);s.fl=1;s.t=9;s.jt=G.t+.32;const at=s.m.position.clone();G.audio.play('mt_hit',p.isLocal?null:at,{v:.6,r:1.55});G.audio.play('k_crystal',p.isLocal?null:at,{v:.7,r:1.25});G.fx.ring(at,2.6,.35);G.fx.emit(G.blendOf('light'),at,34,{s:.3,sp:5.5,life:.5});p.mana=Math.min(100,p.mana+9);if(p.isLocal){G.pad.tap(.9,1,150,{tl:1,tr:1});G.fovK=Math.min(1,(G.fovK||0)+.22);G.toast('','Thrown back',900);}else if(p.bot)G.pad.tap(.2,.5,90);G.net?.send('ward',1);if(p.bot)G.quip('back');
    if((s.rt||0)>G.t)return;s.rt=G.t+.8;const f=G.players.find(x=>x!==p&&x.alive);if(!f)return;const P=this.P||(this.P=weave('arcane bolt',G.brain).parts[0]),el=o.el&&G.brain.m.enums.elem.includes(o.el)?o.el:'arcane',g={...P.g,text:'thrown back',elem:{[el]:1},fx:{},form:'bolt',obj:'none',color:'none',count:0,n:0,size:.30,power:.36,speed:.82,homing:0},L=place(G,{...P,g},p,.40,0).slice(0,1);
    for(const a of L){const w=a.o||p.wand(),t=v3(f.pos.x,f.pos.y+1.05,f.pos.z),d=t.clone().sub(w).normalize();/* towards the rival if one looks anywhere near them, otherwise straight ahead */if(d.dot(p.aim)>.80){a.d.copy(d);a.at.copy(t);}G.leave(a,p,true,0,1);}if(p.isLocal)G.net?.send('cast',pack(L,'thrown back'));}
  burst(p,s,quiet){const G=this.G,at=s.m.position.clone();s.cd=1.7;s.off=0;p.gon=false;s.was=false;this.down(p,s);G.fx.emit(G.blendOf('crystal'),at,46,{s:.4,sp:4.6,spread:.8,life:.8});G.fx.ring(at,1.8,.4);G.audio.play('s_shatter',p.isLocal?null:at,{v:.85,r:.95});if(p.isLocal||p.bot)p.st.slow=Math.max(p.st.slow||0,.7);if(p.isLocal){G.pad.tap(1,.8,320);G.fx.shake=Math.min(1.4,G.fx.shake+.6);G.toast('','Your ward broke',1100);}if(!quiet)G.net?.send('ward',2);}
  // the same, seen from the other side
  net(m){const f=this.G.foe;if(!f?.remote||!f.alive)return;const s=this.of(f);if(m===2)this.burst(f,s,1);else if(m===1){s.fl=1;const at=s.m.position.clone(),G=this.G;G.audio.play('mt_hit',at,{v:.7,r:1.55});G.audio.play('k_crystal',at,{v:.8,r:1.25});G.fx.ring(at,2.6,.35);G.fx.emit(G.blendOf('light'),at,34,{s:.3,sp:5.5,life:.5});}}
}
