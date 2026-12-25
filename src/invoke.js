// Casting. From the first movement of the hand until the spell has left: power runs up the arm, threads of it wind around the wand, the element itself is born at the
// tip, circles write themselves into the air, the world grows dim around it, and then all of it goes out in one direction.
// Nothing here takes any time of its own. It only shows how far the gesture has come: a quick spell is a quick blaze, a heavy one is a ceremony.
import * as THREE from 'three';import {Arm as Orb} from './conjure.js';import {SELF} from './wand.js';
const V=THREE.Vector3,v3=(x=0,y=0,z=0)=>new V(x,y,z),R=Math.random,rr=(a,b)=>a+R()*(b-a),{min,max,sin,cos,PI,exp,sqrt}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t);};
const UP=v3(0,1,0),FZ=v3(0,0,1),A=v3(),B=v3(),C=v3(),X=v3(),Y=v3(),D=v3();
export const pure=c=>{const m=max(...c,.01);return c.map(v=>m*(v/m)**2.4);};
// what flies, for each kind of matter: [particle, size, brightness, opacity]
const kind=M=>M.arc?[3,.011,24,1]:M.liquid>.4&&M.I<60?[8,.016,.25,.9]:M.I>=15?(R()<.55?[3,.011,20,1]:[4,.034,3.2,.8]):M.solid>.6?(R()<.5?[5,.016,.1,1]:[2,.05,.02,.3]):[2,.06,.02,.35];
export class Invoke{
  constructor(G){this.G=G;this.L=new Map();this.go=[];}
  clear(){for(const s of this.L.values())this.end(s);this.L.clear();for(const f of this.go)f(1e3);this.go=[];this.G.R.U.uDk.value=0;}
  end(s){for(const r of s.rib)r.m.kill();s.orb?.kill();s.orb=null;for(const c of s.cir)c.m.kill();s.rib=[];s.cir=[];s.seal?.m.kill();s.seal=null;s.haze?.kill();s.haze=null;if(s.l){this.G.fx.unlight(s.l,.12);s.l=null;}}
  own(p){return p.isLocal&&!(this.G.tpK>.03)&&!this.G.cine.out;}
  // the gesture begins
  begin(p,a){const G=this.G,fx=G.fx,M=a.M,h=cl(p.hv||.3,.2,1.2),own=this.own(p),mob=G.R.mob,dim=M.I<15,co=pure(M.c),far=G.R.cam.position.distanceTo(p.pos)>34,wind=a.c.wind;
    const s={p,a,M,h,own,dim,co,t:0,q:0,rib:[],cir:[],n:0,bz:0,self:SELF.has(p.now?.parts?.[0]?.g.form)};if(far)s.far=1;
    const N=(mob?2:3)+(h>.6?1:0);for(let i=0;i<N;i++){const thin=!dim&&i%2,m=fx.ribbon(12,thin?16:1,M,{q:thin?[rr(3,6),rr(3,6),R()*40,.4]:[5,4,.8,dim?.55:.10],i:dim?.5:thin?1.5:.9,a:dim?M.body.a.map(v=>v*1.6+.01):co.map(v=>v*.4),ro:13});m.U.uAl.value=0;s.rib.push({m,thin,ph:i/N*6.283,k:rr(5.5,8.5)*(i&1?-1:1),w:rr(9,14)*(i&1?-1:1),r:rr(.8,1.25)});}
    if(!far)try{s.orb=new Orb(fx,M,'orb',.02,{bare:h<.45||mob,n:mob?16:24});s.orb.U.uAl.value=0;}catch(e){s.orb=null;}
    const n=h>.72?3:h>.42?2:1;for(let i=0;i<n;i++){const m=fx.shape(fx.plane,7,M,{q:[1,(i&1?-1:1)*(4+3*i),1,1],i:own?2.3:3.0,c:i&1?M.c:co,ro:12});m.U.uAl.value=0;m.visible=false;s.cir.push({m,i,S:(.17+.34*h)*(own?1:1.7)*(1-.27*i)});}
    if(h>.74&&p.ground){const m=fx.shape(fx.plane,7,M,{q:[1,-2.5,1,1],i:2.2,c:co,ro:6});m.rotation.x=-PI/2;m.U.uAl.value=0;s.seal={m,S:.75+1.35*h};}
    s.haze=dim?null:fx.haze(.1);s.l=fx.light({p:v3(p.pos.x,p.pos.y+1.3,p.pos.z),c:M.c,i:0,r:.07,range:9+5*h});
    const at=p.isLocal?null:p.pos,rt=cl(.55/wind,.75,1.7);G.audio.play('k_'+M.main,at,{v:.45+.3*h,r:.72*rt});if(wind>.4)G.audio.play('s_charge',at,{v:.16+.34*h,r:1.25*rt});this.L.set(p,s);return s;}
  // where the wand is held, where it ends, and two directions across it
  axis(p,own){const t=A.copy(p.tip||p.wand()),g=B.copy(p.grip||t);if(!p.grip||g.distanceTo(t)>1.2||g.distanceTo(t)<.05)g.copy(t).addScaledVector(p.aim,-.32);D.copy(t).sub(g);const l=D.length();D.multiplyScalar(1/l);X.set(-D.z,0,D.x);if(X.lengthSq()<.02)X.set(1,0,0);X.normalize();Y.crossVectors(X,D);return l;}
  step(dt){const G=this.G,U=G.R.U;let dk=0;for(const p of G.players){let s=this.L.get(p);const a=p.alive&&p.act&&p.act.M&&p.now?p.act:null;if(a&&(!s||s.a!==a)&&a.phase<1){if(s)this.end(s);s=this.begin(p,a);}if(!s)continue;
      if(s.out||!p.alive||p.act!==s.a||s.a.phase>=1&&!p.now&&!s.out){s.fade=(s.fade||0)+dt;if(s.out||s.fade>.10){this.end(s);this.L.delete(p);}continue;}
      if(dt>0)this.wind(s,dt);if(p.isLocal)dk=max(dk,cl(s.h*1.05)*s.q*s.q);}
    /* great spells and held charges dim the world as well */const m=G.me;if(m?.alive&&m.channel>0)dk=max(dk,cl(m.channel)*.75);if(m?.gw)dk=max(dk,.7);const v=U.uDk.value;U.uDk.value=dk>v?v+(dk-v)*min(1,dt*9):max(0,v-dt*5.5);
    for(let i=this.go.length-1;i>=0;i--)if(this.go[i](dt)===false)this.go.splice(i,1);}
  wind(s,dt){const G=this.G,fx=G.fx,{p,M,h,own,co}=s,q=s.q=cl(s.a.phase),e=q*q*(3-2*q);s.t+=dt;if(own!==this.own(p)){s.own=this.own(p);}const l=this.axis(p,own),tip=v3().copy(A),grip=v3().copy(B),ax=v3().copy(D),x=v3().copy(X),y=v3().copy(Y),aim=p.aim,big=own?1:1.6;
    // threads of it climb the wand, faster and closer the nearer the moment
    for(const r of s.rib){const P=[],r0=(own?.050:.13)*r.r*(1.25-.55*q),L=l+(own?.03:.08);for(let i=0;i<12;i++){const u=i/11,z=-.10*l+u*L*1.08,an=u*r.k+s.t*r.w*(1+1.4*q)+r.ph,w=r0*(1.15-u)*(.5+.7*sin(u*PI))+.004;P.push(v3().copy(grip).addScaledVector(ax,z).addScaledVector(x,cos(an)*w).addScaledVector(y,sin(an)*w));}const on=sm(.02,.35,q);r.m.set(P,u=>(r.thin?.030:.066)*big*(.35+.65*h)*min(1,u*5)*(1-.35*u)*(u<on*1.3?1:0));r.m.U.uAl.value=on*(.55+.45*q)*(s.dim?.8:1);}
    // the element is born at the tip
    const pt=v3().copy(tip).addScaledVector(ax,(own?.030:.05)+.02*h);if(s.orb){const L=(own?.082:.14)*(.35+.85*h)*(.15+.85*sm(.08,1,q))*(1+.06*sin(s.t*31));s.orb.U.uL.value=s.orb.L=L;D.copy(UP);s.orb.put(pt,v3(sin(s.t*1.7)*.5,1,cos(s.t*1.3)*.5).normalize(),v3(cos(s.t*2.6),0,sin(s.t*2.6)),sm(.05,.3,q),null,dt,s.t*1.6);s.orb.en=max(s.orb.en,.35+.65*q);}
    if(s.haze){s.haze.position.copy(pt);s.haze.quaternion.copy(G.R.cam.quaternion);s.haze.scale.setScalar((own?.10:.3)+(own?.26:.8)*h*e);}
    s.l.p.copy(pt);s.l.i=(s.dim?2.2:6+min(16,M.I*.07))*(.35+.8*h)*e*(.86+.14*sin(s.t*47));
    // everything near gives a little of itself to it
    let n=dt*(own?230:110)*(.35+1.1*h)*(.35+1.3*q)*(s.far?.3:1);while(n>0){if(R()>n)break;n--;const [ty,sz,br,al]=kind(M),T=rr(.16,.34)*(1.15-.35*q),y0=rr(-.6,.9),k=sqrt(1-min(1,y0*y0)),an=R()*6.283,d=(own?rr(.25,.95):rr(.5,1.5))*(.6+.7*h);C.copy(pt).addScaledVector(x,cos(an)*k*d).addScaledVector(y,sin(an)*k*d).addScaledVector(aim,own?.10+.45*R():y0*d);fx.p(ty,C,v3(),T,sz*(own?.95:1.4),sz*.35,{c:R()<.6?co:M.c,c2:M.list[0].e.edge,e:br,a:al,drag:.1,turb:.05,fl:[2,pt.x,pt.y,pt.z]});}
    // heavy spells take it from the ground: dust, pebbles, blades of grass
    if(h>.40&&p.ground){let g=dt*60*h*q;while(g>0){if(R()>g)break;g--;const an=R()*6.283,d=rr(.5,1.6+h),gx=p.pos.x+cos(an)*d+aim.x*(own?1.3:0),gz=p.pos.z+sin(an)*d+aim.z*(own?1.3:0),gy=G.W.groundH(gx,gz)+.03;if(R()<.6)fx.p(5,C.set(gx,gy,gz),v3(rr(-.2,.2),rr(.5,1.5)*(1+q),rr(-.2,.2)),rr(.5,1.0),rr(.008,.018),.008,{c:[.16,.14,.11],a:1,drag:.4,grav:-.6-1.5*q,turb:.3});else fx.p(3,C.set(gx,gy,gz),v3(-sin(an)*.8,rr(.8,2),cos(an)*.8),rr(.5,.9),.010,.003,{c:co,c2:M.list[0].e.edge,e:s.dim?.3:15,drag:.6,grav:-1,turb:.8});}}
    // charge looks for a way out
    if(!s.dim&&(M.arc||h>.7)&&(s.bz-=dt)<0){s.bz=rr(.035,.11)*(M.arc?1:2.2);const an=R()*6.283;if(own||R()<.6)fx.bolt(pt.clone(),v3().copy(grip).addScaledVector(ax,-rr(0,.2)).addScaledVector(x,cos(an)*.06).addScaledVector(y,sin(an)*.06),M,{w:.006*big,life:.07,forks:1,i:15,far:1});else fx.bolt(pt.clone(),v3(p.pos.x+cos(an)*1.1,G.W.groundH(p.pos.x,p.pos.z)+.03,p.pos.z+sin(an)*1.1),M,{w:.010,life:.09,forks:1,i:16,far:1});if(R()<.45)G.audio.play('zap_s',p.isLocal?null:p.pos,{v:.14+.22*q,r:rr(1.1,1.7)});}
    // circles write themselves, one in front of the other, exactly where the spell will go through
    for(const c of s.cir){const w=cl((q-.12-.16*c.i)/(.62));c.m.visible=w>0;if(!w)continue;this.place(s,c,own?.72+.26*c.i:.42+.30*c.i);c.m.scale.setScalar(c.S*(.72+.28*w));c.m.U.uAl.value=w*(own?.80:1);}
    if(s.seal){const m=s.seal.m;m.position.set(p.pos.x,G.W.floor(p.pos.x,p.pos.z,p.pos.y+.6)+.05,p.pos.z);m.scale.setScalar(s.seal.S*(.6+.4*e));m.U.uAl.value=sm(.05,.95,q)*.9;}}
  place(s,c,d){const G=this.G,p=s.p,own=this.own(p),w=own?C.copy(G.R.cam.position).add(v3(.10,-.11,0).applyQuaternion(G.R.cam.quaternion)):C.copy(p.tip||p.wand()),a=own?v3(0,0,-1).applyQuaternion(G.R.cam.quaternion):s.self?v3(p.aim.x*.3,.9,p.aim.z*.3).normalize():p.aim;c.m.position.copy(w).addScaledVector(a,d);c.m.quaternion.setFromUnitVectors(FZ,a);}
  // ---- and out. dir: where it goes; ch: held longer for more
  leave(p,g,M,dir,ch=0,strong=1){const G=this.G,fx=G.fx,s=this.L.get(p),own=this.own(p),mob=G.R.mob,h=cl((p.hv||.3)*strong+.35*ch,.15,1.5),dim=M.I<15,co=pure(M.c),c2=M.list[0].e.edge,self=SELF.has(g.form);if(!own&&G.R.cam.position.distanceTo(p.pos)>46)return !!s;
    this.axis(p,own);const o=v3().copy(A),d=v3().copy(self?UP:dir).normalize(),x=v3().set(-d.z,0,d.x);if(x.lengthSq()<.01)x.set(1,0,0);x.normalize();const y=v3().crossVectors(x,d),f=own?.42:.12;
    if(s){s.out=1;/* the circles let it through: they open, race after it and burn out */for(const c of s.cir){if(!c.m.visible){c.m.kill();continue;}let t=0;const S=c.S,i=c.i,d0=own?.72+.26*i:.42+.30*i;this.go.push(dt=>{t+=dt;const u=t/(.34+.07*i);if(u>=1||c.m.kd){c.m.kill();return false;}this.place(s,c,d0+(own?2.2:3.2)*u*(1+.5*i));c.m.scale.setScalar(S*(1+(1.6+1.1*h)*(1-(1-u)**2)));c.m.U.uI.value=(own?2.0:3.0)*(1+2.2*exp(-u*7));c.m.U.uAl.value=(1-u)**1.2*(own?.7:1);return true;});}s.cir=[];
      if(s.seal){const m=s.seal.m,S=s.seal.S;s.seal=null;let t=0;this.go.push(dt=>{t+=dt;const u=t/.55;if(u>=1||m.kd){m.kill();return false;}m.scale.setScalar(S*(1+.9*sqrt(u)));m.U.uI.value=2.2*(1+2*exp(-u*6));m.U.uAl.value=(1-u)**1.4;return true;});}}
    // tongues of the element along the way it goes, a wreath across it
    const put=(ty,r0,an,z,vr,vz,life,s0,s1,q)=>fx.p(ty,C.copy(o).addScaledVector(d,z).addScaledVector(x,cos(an)*r0).addScaledVector(y,sin(an)*r0),v3().addScaledVector(d,vz).addScaledVector(x,cos(an)*vr).addScaledVector(y,sin(an)*vr),life,s0,s1,q),k=(own?.62:1)*(mob?.75:1),fire=M.I>=15,ty=M.arc||self?4:M.liquid>.4&&!fire?8:fire?(M.list[0].e.L[0]+M.list[0].e.L[1]>.35?1:4):2;
    const Nt=Math.round((3+5*h)*(mob?.8:1));for(let j=0;j<Nt;j++){const an=R()*6.283,sp=(j<2?rr(.02,.08):rr(.10,.42))*(self?2.2:1),v=rr(9,17)*(.7+.5*h);for(let i=0;i<7;i++){const w=(.55+.075*i);put(ty,.015,an+rr(-.15,.15),f+i*.05,v*w*sp,v*w,rr(.18,.34)+.03*i+.1*h,(ty===8?.03:.06)*k*(.6+h),(ty===8?.012:rr(.26,.46))*k*(.5+.8*h)*(1-.06*i),{c:co,c2,e:fire?(ty===1?3.4:2.2):.05,a:ty===2?.34:.75,drag:rr(2,3.5),grav:ty===8?6:-.2,turb:.4});}}
    for(let i=0;i<(18+44*h)*(mob?.7:1);i++){const an=R()*6.283,v=rr(6,22)*(.6+.5*h);put(dim&&M.solid>.6?5:3,.02,an,f,v*rr(.03,.40),v,rr(.25,.85),rr(.008,.018)*(own?.8:1.2),.003,{c:R()<.5?co:M.c,c2,e:dim?.3:30,a:1,drag:1.2,grav:3.5,turb:.7});}
    const W=Math.round(16+16*h);for(let i=0;i<W;i++){const an=i/W*6.283;put(fire?4:2,.05,an,f+.10,(3.4+4.2*h),1.5,rr(.18,.28),.05*k,(fire?.03:.22)*k,{c:co,c2,e:fire?5:.03,a:fire?.9:.3,drag:4.5,turb:.08});}
    // threads that were wound around the wand whip out after it
    const NR=(mob?3:4)+(h>.6?2:0),T=.30+.16*h;for(let j=0;j<NR;j++){const thin=!dim&&j%2,m=fx.ribbon(14,thin?16:1,M,{q:thin?[4,5,R()*40,.6]:[5,4,.9,dim?.5:.12],i:dim?.5:thin?1.9:1.0,a:dim?M.body.a.map(v=>v*1.6+.01):co.map(v=>v*.4),ro:13}),ph=j/NR*6.283+R(),tw=rr(3,6)*(j&1?-1:1),ro=rr(.10,.30)*(.5+h)*(own?.75:1.2),L=rr(2.2,4.4)*(.6+.6*h)*(self?.45:1);let t=0;this.go.push(dt=>{t+=dt;const u=t/T;if(u>=1||m.kd){m.kill();return false;}const hd=1-(1-u)**2.2,tl=max(0,hd*1.35-.55),P=[];for(let i=0;i<14;i++){const w=tl+(hd-tl)*(1-i/13),z=f+w*L,an=ph+w*tw+u*2,r=ro*sin(min(1,w*1.5)*PI*.62)*(1+u*.8);P.push(v3().copy(o).addScaledVector(d,z).addScaledVector(x,cos(an)*r).addScaledVector(y,sin(an)*r));}m.set(P,q=>(thin?.05:.13)*(own?.75:1.2)*(.45+.6*h)*sin(PI*min(1,q*1.1+.06))**.7);m.U.uAl.value=(1-u)**.9;return true;});}
    // pressure: a bubble that is gone before one has seen it, a wave over the ground, and light on everything around
    fx.light({p:v3().copy(o).addScaledVector(d,.7),c:M.c,i:(dim?14:46+min(90,M.I*.45))*(.35+.9*h),r:.2,life:.16+.10*h,range:14+12*h,pow:1.5});
    if(h>.34){fx.ring(v3().copy(o).addScaledVector(d,.8),1.2+2.6*h,.24+.10*h);if(!own){const b=fx.shape(fx.sph,2,M,{q:[.02,1,.05,.8],i:.30,c:co,a:co.map(v=>v*.2),ro:13});let t=0;this.go.push(dt=>{t+=dt;const u=t/.24;if(u>=1||b.kd){b.kill();return false;}b.position.copy(o).addScaledVector(d,.8+1.6*u);b.scale.setScalar(.10+(.8+1.5*h)*(1-(1-u)**2.4));b.U.uAl.value=(1-u)**1.8;return true;});}}
    if(h>.74&&p.ground){const w=fx.shape(fx.disc,3,M,{q:[.10,1,1,1],i:dim?.3:.75,c:co,a:co.map(v=>v*.2),ro:6}),gy=G.W.floor(p.pos.x,p.pos.z,p.pos.y+.6)+.07;w.position.set(p.pos.x,gy,p.pos.z);let t=0;this.go.push(dt=>{t+=dt;const u=t/.42;if(u>=1||w.kd){w.kill();return false;}w.scale.setScalar(.4+(3+5*h)*(1-(1-u)**2));w.U.uAl.value=(1-u)**1.3*(own?.6:1);return true;});}
    // the wand keeps glowing for a breath, and lets the last of it fall
    let t=0,ac=0;const D1=.45+.5*h;this.go.push(dt=>{t+=dt;if(t>D1||!p.alive)return false;ac+=dt*46*(1-t/D1)*(.5+h);while(ac>1){ac--;const w=p.tip||p.wand();fx.p(dim?2:3,C.set(w.x+rr(-.02,.02),w.y+rr(-.02,.02),w.z+rr(-.02,.02)),v3(rr(-.35,.35),rr(-.2,.5),rr(-.35,.35)),rr(.4,.9),dim?.03:.007,dim?.12:.002,{c:co,c2,e:dim?.02:14,a:dim?.2:1,drag:.8,grav:dim?-.2:1.6,turb:.9});}return true;});
    if(p.isLocal)G.R.U.uDk.value=0;return !!s;}
}
