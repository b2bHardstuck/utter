// The director. It decides when the camera leaves the mage's eyes, when time holds its breath, and how hard the lens feels a blast.
// Everything here only looks: the duel itself never waits for it when two people play.
import * as THREE from 'three';import {Spr} from './motion.js';
const V=THREE.Vector3,v3=(x=0,y=0,z=0)=>new V(x,y,z),{min,max,sin,cos,hypot,abs,atan2,PI,exp}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
const UP=v3(0,1,0),Q=new THREE.Quaternion(),E=new THREE.Euler(),M4=new THREE.Matrix4(),A=v3(),B=v3();
export class Cine{
  constructor(G){this.G=G;this.px=new Spr(95,11);this.py=new Spr(95,11);this.rz=new Spr(70,9);this.ox=new Spr(120,12);this.oy=new Spr(120,12);this.oz=new Spr(120,12);this.blast=0;this.flare=1;this.bars=0;this.hs=0;this.w=0;this.shot=null;this.out=false;this.q0=null;this.mv=[0,0,0,0];this.pose={p:v3(),q:new THREE.Quaternion(),f:60};}
  get on(){return this.G.cfg.cine!==0;}
  // ---- time
  // a blow that lands stops the world for a few hundredths of a second
  freeze(ms){if(!this.on)return;this.hs=max(this.hs,ms/1000*(this.G.net?.4:1));}
  // a breath in which everything but one's own eyes slows down
  slow_(t){if(this.on&&!this.G.net)this.bt=max(this.bt||0,t);}
  // for two or three pictures only light and dark are left. Never twice within a second
  stark(k){if(!this.on||(this.sT||-9)>this.G.t-1.15)return;this.sT=this.G.t;this.sk=.085;this.sv=k;}
  scale(dt0){if(this.hs>0){this.hs-=dt0;return .07;}if(this.bt>0){this.bt-=dt0;return this.bt>.12?.30:mix(1,.30,this.bt/.12);}const s=this.shot;if(s?.k==='kill'&&!this.G.net)return s.t<.12?.05:mix(.16,.50,sm(.9,2.2,s.t));return 1;}
  // ---- what the lens feels
  punch(from,k){if(!this.on)k*=.35;const c=this.G.R.cam;A.copy(c.position).sub(from);const d=A.length()||1;A.multiplyScalar(1/d);B.copy(A).applyQuaternion(Q.copy(c.quaternion).invert());this.px.v+=(-B.y*.6+.35)*k*2.4;this.py.v+=-B.x*k*2.0;this.rz.v+=(B.x+.35*(Math.random()-.5))*k*2.2;this.ox.v+=A.x*k*1.5;this.oy.v+=max(-.2,A.y)*k*1.2;this.oz.v+=A.z*k*1.5;}
  boom(p,s,M){const d=this.G.R.cam.position.distanceTo(p),k=cl(1-d/(9+7*s))*min(1.6,s*.62);if(k<.03)return;this.punch(p,k);this.blast=min(.16,this.blast+k*.085*(this.on?1:.2));this.flare=min(2.6,this.flare+k*1.3);this.G.near_?.(p,s,M,d,k);if(k>.75)this.freeze(45);}
  // ---- staged moments
  intro(){if(!this.on||!this.G.foe?.pos||!this.G.me)return;const G=this.G,f=G.foe,m=G.me,a=atan2(m.pos.x-f.pos.x,m.pos.z-f.pos.z),s=Math.random()<.5?1:-1;this.shot={k:'intro',t:0,T:3.05,a,s};this.w=1;G.R.reset=1;}
  kill(x){if(!this.on||!x)return;const c=this.G.R.cam.position;this.shot={k:'kill',t:0,T:this.G.net?2.0:2.7,x,a:atan2(c.x-x.pos.x,c.z-x.pos.z),s:Math.random()<.5?1:-1,y:x.pos.y,p:x.pos.clone()};this.side(this.shot);}
  // the side from which the fallen can be seen without a pillar in between
  side(s){const c=v3(s.p.x,s.p.y+1,s.p.z),W=this.G.W;let b=-1,ba=s.a,bs=s.s;for(let i=0;i<14;i++){const a=s.a+(i&1?-1:1)*Math.ceil(i/2)*.45;for(const g of[s.s,-s.s]){let m=9;for(const u of[.35,.95,1.75]){const q=a+g*u;A.set(sin(q),.06,cos(q)).normalize();const h=W.ray(c,A,4.9,s.x.body);m=min(m,h?h.t:4.9);}const k=m-i*.10;if(k>b){b=k;ba=a;bs=g;}}}s.a=ba;s.s=bs;}
  end(){this.shot=null;}
  // never through a wall: from what is looked at towards the camera
  clear(from,to,r=.35,not){A.copy(to).sub(from);const l=A.length();if(l<.2)return to;A.multiplyScalar(1/l);const h=this.G.W.ray(from,A,l+r,not);if(h)to.copy(from).addScaledVector(A,max(.9,h.t-r));return to;}
  frame(s,dt){const G=this.G,P=this.pose;if(s.k==='intro'){const f=G.foe,m=G.me;if(!f||!m)return false;const u=s.t/s.T,F=v3(f.pos.x,f.pos.y+1.45,f.pos.z),e=m.eye(),dx=m.pos.x-f.pos.x,dz=m.pos.z-f.pos.z,D=hypot(dx,dz)||1,ux=dx/D,uz=dz/D,rx=uz*s.s,rz=-ux*s.s;
      // from the sky down to the rival, a breath in front of the hood, then back across the field into one's own eyes
      const K=[[0,v3(F.x+rx*9-ux*3,F.y+8.5,F.z+rz*9-uz*3)],[.30,v3(F.x+ux*2.1+rx*1.5,F.y-.42,F.z+uz*2.1+rz*1.5)],[.56,v3(F.x+ux*1.75+rx*.55,F.y-.18,F.z+uz*1.75+rz*.55)],[.82,v3(e.x+ux*2.4+rx*.5,e.y+.95,e.z+uz*2.4+rz*.5)],[1,e.clone()]];let i=0;while(i<K.length-2&&u>K[i+1][0])i++;const a=K[i],b=K[i+1],t=sm(0,1,(u-a[0])/(b[0]-a[0]));P.p.copy(a[1]).lerp(b[1],t);if(u<.80)this.clear(F,P.p,.35,f.body);const look=F.clone();look.y-=.12;const fin=sm(.74,.99,u);A.copy(e).addScaledVector(m.aim,12);look.lerp(A,fin);M4.lookAt(P.p,look,UP);P.q.setFromRotationMatrix(M4);P.f=mix(mix(40,50,sm(.2,.6,u)),76,sm(.6,1,u));if(!s.said&&u>.27){s.said=1;G.quip('hello');if(f.view)f.view.cast=.9;}return true;}
    if(s.k==='kill'){const x=s.x,t=s.t,e=x.view?.b?.Spine2?.matrixWorld.elements,c=s.c||(s.c=v3(x.pos.x,x.pos.y+1.1,x.pos.z));/* the eye follows the body wherever it is thrown, a little late */if(e&&isFinite(e[12]+e[13]+e[14])&&hypot(e[12]-x.pos.x,e[14]-x.pos.z)<12&&e[13]>-6)c.lerp(A.set(e[12],max(e[13]+.1,s.y-1.2),e[14]),1-exp(-dt*5));const r=mix(4.7,3.3,sm(0,s.T,t)),a=s.a+s.s*(.35+.55*t);P.p.set(c.x+sin(a)*r,c.y-.25+.30*t,c.z+cos(a)*r);const g=G.W.groundH(P.p.x,P.p.z)+.35;if(P.p.y<g)P.p.y=g;this.clear(c,P.p,.35,x.body);M4.lookAt(P.p,c,UP);P.q.setFromRotationMatrix(M4);P.f=mix(56,44,sm(0,s.T,t));return true;}return false;}
  // last word on the camera, after the game has placed it
  step(cam,p,dt0){const G=this.G,k=this.on?1:.4,s=this.shot;for(const x of[this.px,this.py,this.rz,this.ox,this.oy,this.oz])x.go(dt0);
    if(s){s.t+=dt0;if(s.t>=s.T||s.k==='intro'&&!G.wait||!G.playing)this.shot=null;}const act=this.shot&&this.frame(this.shot,dt0);if(act){this.w=this.shot.k==='kill'?min(1,this.w+dt0*7):1;}else this.w=s?.k==='intro'?0:max(0,this.w-dt0*2.6);const w=sm(0,1,this.w),P=this.pose;this.out=w>.02&&!(this.shot?.k==='intro'&&this.shot.t/this.shot.T>.965);
    if(w>.001){cam.position.lerp(P.p,w);cam.quaternion.slerp(P.q,w);cam.fov=mix(cam.fov,P.f,act?w:w*.5);}
    const j=(1-w*.6)*k;if(p?.alive||w>.5){cam.position.x+=cl(this.ox.x,-.3,.3)*j;cam.position.y+=cl(this.oy.x,-.2,.25)*j;cam.position.z+=cl(this.oz.x,-.3,.3)*j;E.set(cl(this.px.x,-.22,.22)*j,cl(this.py.x,-.2,.2)*j,cl(this.rz.x,-.2,.2)*j,'YXZ');cam.quaternion.multiply(Q.setFromEuler(E));}
    // letterbox, lens and shutter
    const bar=this.shot?(this.shot.k==='intro'?sm(0,.10,this.shot.t/this.shot.T)*(1-sm(.80,.97,this.shot.t/this.shot.T)):1-sm(.86,1,this.shot.t/this.shot.T)):0;this.bars+=(bar-this.bars)*min(1,dt0*8);this.blast*=exp(-dt0*6.5);this.flare+=(1-this.flare)*min(1,dt0*3.2);
    const q=cam.quaternion;if(this.q0&&dt0>1e-4&&!G.R.reset){Q.copy(this.q0).invert().multiply(q);if(Q.w<0)Q.set(-Q.x,-Q.y,-Q.z,-Q.w);const g=this.on&&G.cfg.blur!==0?.011/dt0:0,ty=2*Math.tan(cam.fov*PI/360),a=[2*Q.y/(ty*cam.aspect)*g,-2*Q.x/ty*g,2*Q.z*g],l=hypot(a[0],a[1]);if(abs(Q.y)+abs(Q.x)>.20||l<.0015)a[0]=a[1]=0;else if(l>.030){a[0]*=.030/l;a[1]*=.030/l;}const f=cam.fov;a[3]=cl(((this.f0??f)-f)*.004*g*2,-.03,.03);for(let i=0;i<4;i++)this.mv[i]+=((a[i]||0)-this.mv[i])*.6;}else this.mv.fill(0);(this.q0||(this.q0=new THREE.Quaternion())).copy(q);this.f0=cam.fov;
    const U=G.R.P.fin.uniforms;U.uMV.value.set(...this.mv);this.sk=max(-1,(this.sk||0)-dt0);const stk=(this.sv||0)*(this.sk>0?1:exp(this.sk*26));U.uCn.value.set(this.blast,(this.on?.9:.45)*this.flare,this.bars*.105,stk>.02?stk:0);const V=G.visor;if(V){/* while it is a film camera, only one distance is sharp */const f=act&&this.on&&G.cfg.blur!==0?1:0;V.df+=((f?1:0)-V.df)*min(1,dt0*(f?5:3));if(s&&act){const z=s.k==='kill'?cam.position.distanceTo(s.c||cam.position):(()=>{const u=s.t/s.T,F=G.foe.pos;return mix(cam.position.distanceTo(A.set(F.x,F.y+1.45,F.z)),16,sm(.66,.84,u));})();this.fz=mix(this.fz||z,max(.6,z),.35);}const D=G.R.P.lens.uniforms.uDf.value;D.set(max(.5,this.fz||6),2.1*V.df,.013*V.df,0);}}
}
