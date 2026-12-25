// Weather you can touch. Wind blows over the arena in gusts and everything loose answers it; rain breaks on whatever stone it meets; lightning looks for the tallest thing standing.
import * as THREE from 'three';
const V=THREE.Vector3,v3=(x=0,y=0,z=0)=>new V(x,y,z),R=Math.random,rr=(a,b)=>a+(b-a)*R(),{sin,cos,min,max,sqrt,hypot}=Math;
// fall speed, how much the wind carries it, how many fly near the eye
const KIND=[[16.5,5.2,1700],[1.25,2.7,3800],[20,3.6,1500],[.7,17,2800],[.62,2.1,1300]];
export class Weather{
  constructor(G){this.G=G;this.a=R()*6.28;this.off=v3();this.w=0;this.k=0;this.ac=0;this.dr=0;this.mist=0;this.br=[0,0];}
  update(dt,paused){const G=this.G,R_=G.R,U=R_.U,E=G.env.c,fx=G.fx,W=G.W,cam=R_.cam;if(!W)return;const t=G.t;
    // wind: a slow swing in direction, gusts in strength
    this.a+=dt*.02*sin(t*.07);const gust=.5+.5*sin(t*.37+sin(t*.23)*2.2)*sin(t*.61+1.3),a=this.a+.25*sin(t*.11),w=this.w=E.wind*(.55+.75*gust);this.wp=(this.wp||0)+dt*(1.0+2.1*w);U.uWind.value.set(cos(a),sin(a),w,this.wp);const wx=cos(a)*w,wz=sin(a)*w;this.wx=wx;this.wz=wz;
    const pk=E.pk|0,K=KIND[pk];this.off.x+=wx*K[1]*dt;this.off.z+=wz*K[1]*dt;this.off.y-=K[0]*dt;U.uOff.value.copy(this.off);U.uVel.value.set(wx*K[1],-K[0],wz*K[1]);U.uDrift.value.x+=wx*1.1*dt;U.uDrift.value.y+=wz*1.1*dt;fx.rain.geometry.instanceCount=Math.round(min(3800,K[2]*(pk===0?.45+.5*E.rain:1))*min(1,.35+fx.density*.65));fx.rain.visible=E.pa>.015;
    if(paused||!dt)return;const D=this.D||(this.D=v3()),c=cam.position;D.set(0,0,-1).applyQuaternion(cam.quaternion).setY(0).normalize();const den=fx.density;
    const spot=(far,o)=>{const u=sqrt(R())*far,s=(R()-.5)*(3+u*1.3);return o.set(c.x+D.x*u-D.z*s,0,c.z+D.z*u+D.x*s);},P=this.P||(this.P=v3()),dir=this.dn||(this.dn=v3());
    const land=(far)=>{spot(far,P);if(W.q_(P.x,P.z)>27.5)return null;dir.copy(U.uVel.value).normalize();const h=11;const o={x:P.x-dir.x/-dir.y*h,y:c.y+h,z:P.z-dir.z/-dir.y*h};const x=W.ray(o,dir,40);return x?x.p:null;};
    // rain and hail meet stone, armour, water: whatever is really there
    if(pk===0&&E.pa>.05||pk===2&&E.pa>.05){this.ac+=dt*(pk===2?260:420*min(1.7,E.rain))*den*E.pa;let n=min(14,this.ac|0);this.ac-=this.ac|0;while(n-->0){const p=land(12);if(!p)continue;const d=p.distanceTo(c);if(d<1.6)continue;if(pk===2){fx.p(5,p,{x:rr(-1.3,1.3)+wx,y:rr(1.4,3.4),z:rr(-1.3,1.3)+wz},rr(.35,.6),.011+d*.0007,.010,{c:[.80,.86,.92],a:1,drag:.4,grav:13,turb:0});if(R()<.3)fx.p(8,p,{x:0,y:.3,z:0},.14,.012,.07,{c:[.7,.76,.8],a:.5,drag:1,turb:0});}else{p.y+=.015;fx.p(8,p,{x:0,y:.55,z:0},rr(.10,.17),.008,.034+d*.0035,{c:[.55,.61,.67],a:.42,drag:1,turb:0});if(d<8)for(let i=0;i<2;i++)fx.p(5,p,{x:rr(-.9,.9),y:rr(.9,1.9),z:rr(-.9,.9)},rr(.16,.26),.0055,.004,{c:[.5,.56,.62],a:.8,drag:.3,grav:9.8,turb:0});}}}
    // water gathers under ledges and lets go
    if(E.wet>.45&&E.snow<.4){this.dr+=dt*(3+9*min(1.5,E.rain))*den;while(this.dr>1){this.dr--;const i=(R()*W.baseN)|0;if(W.st[i]!==0||!/block|tracery|drum|statue|metal/.test(W.kind[i]))continue;const o=i*3,y=W.p[o+1];if(y<1.7||y>7)continue;const dx=W.p[o]-c.x,dz=W.p[o+2]-c.z;if(dx*dx+dz*dz>196)continue;const e=W.bb?.[i];if(!e)continue;const q=v3(rr(e[0].x,e[1].x),e[0].y-.03,rr(e[0].z,e[1].z)),h=W.ray(q,{x:0,y:-1,z:0},9);if(!h||h.t<.9)continue;const T=sqrt(2*h.t/9.8);for(let j=0;j<3;j++){const dl=j*rr(.12,.3);fx.p(5,q,{x:0,y:0,z:0},T,.009,.009,{c:[.55,.62,.7],a:1,drag:.001,grav:9.8,turb:0,delay:dl});fx.p(8,h.p,{x:0,y:.6,z:0},.2,.012,.09,{c:[.62,.68,.74],a:.6,drag:1,turb:0,delay:dl+T});}}}
    // loose snow, sand and ash travel along the ground
    const dr=pk===3?20*E.pa:pk===1?E.snow*6*(.4+w*1.6):pk===4?3*E.pa:0;if(dr>.05){this.mist+=dt*dr*den;while(this.mist>1){this.mist--;spot(15,P);if(W.q_(P.x,P.z)>27)continue;const g=W.floor(P.x,P.z,c.y+2.5),s=pk===3;P.x-=wx*4;P.z-=wz*4;P.y=g+rr(.1,s?1.6:.35);const v={x:wx*(s?6.5:4),y:.12,z:wz*(s?6.5:4)};fx.p(2,P,v,rr(1.6,2.8),rr(.3,.6),rr(1.2,s?3.2:2.2),{c:s?[.62,.44,.25]:pk===4?[.20,.18,.17]:[.8,.86,.94],a:s?.20:pk===4?.14:.15,drag:.12,turb:.35});}}
    if(pk===4&&E.pa>.1){this.em=(this.em||0)+dt*16*den*E.pa;while(this.em>1){this.em--;spot(13,P);P.y=c.y+rr(-1,4.5);fx.p(R()<.5?3:4,P,{x:wx*1.6+rr(-.3,.3),y:rr(-.5,.35),z:wz*1.6+rr(-.3,.3)},rr(1.6,3.6),rr(.005,.013),.003,{c:[1,.42,.10],c2:[.8,.10,.01],e:rr(6,20),drag:.05,grav:.05,turb:1.6});}}
    // breath in the cold
    if(E.snow>.35||pk===2)G.players?.forEach((p,i)=>{if(!p.alive||p.hidden>0)return;this.br[i]=(this.br[i]||0)-dt*(1+(p.hs||0)*.16);if(this.br[i]<0){this.br[i]=2.9;const e=p.eye(),fp=p.isLocal&&!(G.tpK>.03);for(let j=0;j<5;j++)fx.p(2,e.clone().addScaledVector(p.aim,.22).add(v3(0,-.13,0)),p.aim.clone().multiplyScalar(rr(.5,.9)).add(v3(p.vel.x,.12,p.vel.z)),rr(.7,1.2),.04,rr(.22,.4),{c:[.8,.86,.92],a:fp?.05:.13,drag:1.6,grav:-.12,turb:.15,delay:j*.07});}});
    this.sky(dt,E);}
  // ---- lightning
  sky(dt,E){const G=this.G;if(E.bolt>.1)G.storm-=dt;if(G.storm>=0)return;G.storm=E.bolt>.6?2.2+R()*6.5:14+R()*26;if(E.bolt>.6&&G.playing&&!G.over&&!G.wait&&(!G.net||G.net.host)&&R()<.42&&this.strike())return;
    // far off, behind the crags
    const a=R()*6.28,d=rr(78,135),c=G.R.cam.position,p=v3(c.x+cos(a)*d,rr(-8,4),c.z+sin(a)*d),q=v3(p.x+rr(-26,26),rr(62,86),p.z+rr(-26,26));this.bolt(q,p,.34,5);this.flash(.55+R()*.4,d);}
  flash(k,d){const G=this.G;G.fl=max(G.fl,k);G.fl2=.10+R()*.1;setTimeout(()=>G.audio.play('s_thunder',G.R.cam.position.clone().add(v3(0,20,0)),{v:min(1,.55+22/d),r:rr(.62,.85),far:1}),min(2600,d*18));}
  bolt(q,p,w,forks){const M=this.G.blendOf('lightning');this.G.fx.bolt(q,p,M,{w,i:58,life:.5,forks,far:1});}
  // the tallest stone out in the open takes it
  strike(){const G=this.G,W=G.W;let b=null,by=1.2;for(let i=0;i<22;i++){const a=R()*6.28,r=sqrt(R())*21,x=cos(a)*r*W.rimAt(cos(a),sin(a))/22.7,z=sin(a)*r*W.rimAt(cos(a),sin(a))/22.7;if(G.players.some(p=>hypot(p.pos.x-x,p.pos.z-z)<5.5))continue;const h=W.ray({x,y:34,z},{x:0,y:-1,z:0},40);if(h&&h.p.y>by){by=h.p.y;b=h.p;}}if(!b)return false;G.net?.send('lt',[b.x*20|0,b.y*20|0,b.z*20|0]);this.hit(b);G.blast({own:1,by:null},v3(b.x,b.y-.25,b.z),1.55,125,{crater:.5,char:1,maxBreak:4,lift:.9});return true;}
  hit(p){const G=this.G,fx=G.fx,M=G.blendOf('lightning'),q=v3(p.x+rr(-9,9),58,p.z+rr(-9,9));this.bolt(q,p,.15,7);fx.bolt(q.clone().add(v3(1,0,1)),p,M,{w:.05,i:30,life:.32,forks:2,far:1});fx.light({p:p.clone().add(v3(0,1.3,0)),c:M.c,i:420,r:.5,life:.55,range:46,pow:2});fx.burst(M,p,.95,{n:40,quiet:1});for(let i=0;i<26;i++){const a=R()*6.28,s=rr(3,9);fx.p(3,p,{x:cos(a)*s,y:rr(1,8),z:sin(a)*s},rr(.6,1.5),.020,.005,{c:[1,.75,.45],c2:[1,.3,.05],e:30,drag:.8,grav:10,turb:.5});}fx.ring(p,5,.4);fx.shakeAt(p,.8);W_stain(G.W,p);this.flash(1.05,9);G.audio.play('s_thunder',p,{v:1,r:1.15});G.pad?.tap(.8,.6,260);}
  net(m){if(!Array.isArray(m)||m.length!==3||m.some(x=>typeof x!=='number'||!isFinite(x)))return;const p=v3(m[0]/20,m[1]/20,m[2]/20);if(p.length()<60)this.hit(p);}
  // what a footstep throws up
  step(b,run){const G=this.G,E=G.env.c,fx=G.fx,p=b.pos,k=run?1:.55,s=v3(p.x+rr(-.12,.12),p.y+.03,p.z+rr(-.12,.12));if(b.isLocal&&!(G.tpK>.03)&&!run)k*.5;
    if(E.snow>.35){for(let i=0;i<4;i++)fx.p(2,s,{x:b.vel.x*.15+rr(-.5,.5),y:rr(.3,.9)*k,z:b.vel.z*.15+rr(-.5,.5)},rr(.5,.9),.07,.30*k+.1,{c:[.84,.89,.95],a:.34*k,drag:2,grav:2,turb:.1});}
    else if(E.wet>.5){for(let i=0;i<9*k;i++){const a=R()*6.28,v=rr(.8,2)*k;fx.p(5,s,{x:cos(a)*v+b.vel.x*.2,y:rr(.8,2.1)*k,z:sin(a)*v+b.vel.z*.2},rr(.22,.4),.010,.006,{c:[.45,.5,.55],a:.8,drag:.4,grav:9.8,turb:0});}fx.p(8,s,{x:0,y:.35,z:0},.24,.05,.26*k+.05,{c:[.5,.55,.6],a:.4,drag:1,turb:0});}
    else if(run){const c=G.W.A.soil;for(let i=0;i<3;i++)fx.p(2,s,{x:rr(-.4,.4),y:rr(.1,.4),z:rr(-.4,.4)},rr(.7,1.2),.08,.42,{c:[.27*c[0],.235*c[1],.19*c[2]],a:.16,drag:2,turb:.2});}}
}
const W_stain=(W,p)=>W.splat?.(p,1.5,0,.9);
