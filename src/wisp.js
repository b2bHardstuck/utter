// What a burnt, soaked or frozen mage gives off. Smoke is drawn as threads: every thread remembers where it left the cloth, rises on its own from there and drifts with the wind, however fast its owner runs.
import * as THREE from 'three';
const {min,max,sin,cos}=Math,R=Math.random,rr=(a,b)=>a+(b-a)*R(),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),A=v3(),B=v3();
const SPOTS=[['LeftForeArm',.0,-.03,0],['Spine2',.10,.02,-.13],['RightArm',-.04,-.04,-.02],['LeftUpLeg',.06,-.22,-.10],['RightUpLeg',-.05,-.30,.08],['Spine1',-.08,.0,.12]],N=26,EV=.075,LIFE=2.1;
class Thread{constructor(G,M,col,seed){this.G=G;this.L=[];this.e=0;this.d=0;this.k=0;const m=this.m=G.fx.ribbon(N,10,M,{a:col,i:.7});m.U.uQ.value.set(0,2.6,seed*7.3,.72);m.U.uAl.value=1;m.renderOrder=4;this.s=seed;}
  // k: how much is burning there right now
  step(dt,p,k,v){const G=this.G,U=G.R.U.uWind?.value,wx=U?U.x*U.z*1.5:0,wz=U?U.y*U.z*1.5:0,t=G.t;this.k+=(k-this.k)*min(1,dt*4);const L=this.L;this.e+=dt;if(this.e>EV&&this.k>.02){this.e=0;L.unshift({p:p.clone(),v:v3(v.x*.20+.07*sin(t*2.7+this.s),.42+.25*this.k,v.z*.20+.07*cos(t*2.3+this.s*2)),t:0,k:this.k,w:min(1,Math.hypot(v.x,v.z)/6)});if(L.length>N+4)L.pop();}
    for(const q of L){q.t+=dt;const h=min(1,dt*2.2),s=this.s*5,tu=.30+.45*q.w;q.v.x+=(wx*(.5+q.t*.5)+tu*sin(q.p.y*2.3+q.p.x*1.1+t*.9+s)-q.v.x)*h;q.v.z+=(wz*(.5+q.t*.5)+tu*cos(q.p.y*2.0+q.p.z*1.2-t*.7+s*1.7)-q.v.z)*h;q.v.y+=(.62-.10*q.t-q.v.y)*h;q.p.addScaledVector(q.v,dt);}while(L.length&&L.at(-1).t>LIFE)L.pop();
    this.m.visible=L.length>2;if(!this.m.visible)return L.length>0||k>.02;this.d+=dt*1.5;this.m.U.uQ.value.x=this.d;const P=this.P||(this.P=[]);P.length=0;if(this.k>.02)P.push((this.p0||(this.p0=v3())).copy(p));for(const q of L)P.push((q.s||(q.s=v3())).copy(q.p));/* no kinks: every point leans on its neighbours */for(let r=0;r<3;r++)for(let i=1;i<P.length-1;i++){const a=P[i-1],b=P[i+1],c=P[i];c.set(c.x*.5+(a.x+b.x)*.25,c.y*.5+(a.y+b.y)*.25,c.z*.5+(a.z+b.z)*.25);}const W=this.k>.02?[{t:0,k:this.k,w:0},...L]:L,n=W.length;this.m.set(P,u=>{const q=W[min(n-1,Math.round(u*(N-1)))],a=q.t/LIFE;return(.014+(.15+.16*q.w)*a**.75)*(.45+.55*q.k)*(a<.97?1:0);});this.m.U.uAl.value=.95;return true;}
  kill(){this.m.kill();}}
export class Wisps{
  constructor(G){this.G=G;this.T=[];this.q=0;this.o=v3();}
  at(view,s){const b=view.b[s[0]];if(!b)return null;return A.set(s[1]*100,s[2]*100,s[3]*100).applyMatrix4(b.matrixWorld).clone();}
  body(view){const n=['Hips','Spine1','Spine2','LeftArm','RightArm','LeftForeArm','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','Head'][R()*11|0],b=view.b[n],c=b?.children.find(x=>x.isBone);if(!b)return null;b.getWorldPosition(A);if(c)A.lerp(c.getWorldPosition(B),R());return A.add(B.set(rr(-.11,.11),rr(-.06,.10),rr(-.11,.11))).clone();}
  step(dt,p,view){const G=this.G,fx=G.fx,w=p.wr,S=p.st,burn=S.burn?1:0,ember=w?w.e:0,k=max(burn*.9,ember);
    if(dt<=0)return;const n=(c)=>{const q=c*dt;return(q|0)+(R()<q%1?1:0);};
    if(p.alive&&(k>.05||S.poison)){const want=S.poison&&k<.05?2:k>.5?4:k>.2?3:2;if(!this.T.length)this.of=R()*SPOTS.length|0;while(this.T.length<want){const g=S.poison&&k<.05;this.T.push(Object.assign(new Thread(G,G.blendOf(g?'poison':'fire'),g?[.10,.17,.05]:[.145,.132,.12],R()*9),{sp:SPOTS[(this.of+this.T.length)%SPOTS.length],g}));}}
    this.T=this.T.filter((t,i)=>{const q=this.at(view,t.sp)||p.pos,a=!p.alive?0:t.g?(S.poison?.55:0):i<(k>.5?4:k>.2?3:2)?k:0;if(t.step(dt,q,a,p.vel))return true;t.kill();return false;});
    if(!p.alive||p.hidden>0)return;const V=p.vel;
    if(burn){const h=G.blendOf('fire');for(let j=n(34);j--;){const q=this.body(view);if(q)fx.p(0,q,v3(V.x*.82+rr(-.12,.12),V.y*.5+rr(.35,.9),V.z*.82+rr(-.12,.12)),rr(.26,.52),rr(.11,.20),rr(.05,.13),{c:h.c,c2:h.list[0].e.edge,e:6.5,drag:1.5,turb:.25});}}
    if(k>.12)for(let j=n(6*k+burn*5);j--;){const q=this.body(view);if(q)fx.p(2,q,v3(V.x*.06,rr(.3,.6),V.z*.06),rr(1.5,2.6),.05,rr(.38,.70),{c:[.10,.092,.085],a:.085*k,drag:.5,grav:-.12,turb:.6});}
    if(k>.10)for(let j=n(5*k+burn*9);j--;){const q=this.body(view);if(q)fx.p(3,q,v3(V.x*.5+rr(-.3,.3),rr(.5,1.5),V.z*.5+rr(-.3,.3)),rr(.6,1.5),.0065,.002,{c:[1,.48,.13],c2:[1,.15,.02],e:15,drag:.8,grav:-.4,turb:1.3});}
    if(S.freeze||w&&w.f>.5){const f=S.freeze?1:.25;for(let j=n(7*f);j--;){const q=this.body(view);if(q)fx.p(2,q,v3(V.x*.12,-.28,V.z*.12),rr(1.1,1.8),.06,rr(.26,.44),{c:[.66,.76,.86],a:.08,drag:1.2,grav:.25,turb:.15});}for(let j=n(9*f);j--;){const q=this.body(view);if(q)fx.p(7,q,v3(V.x*.6,-.15,V.z*.6),rr(.3,.8),.020,.005,{c:[.7,.88,1],e:5,drag:1,turb:.2});}}
    if(w&&w.w>.25)for(let j=n(9*w.w);j--;){const q=this.body(view);if(q)fx.p(5,q,v3(V.x*.7,-.2,V.z*.7),.6,.009,.007,{c:[.42,.50,.56],a:.8,drag:.1,grav:9.8});}
    if(S.shock&&(this.q-=dt)<0){this.q=rr(.05,.11);const a=this.body(view),b=this.body(view);if(a&&b)fx.bolt(a,b,G.blendOf('lightning'),{w:.007,life:.08,forks:1,i:16,far:1});}}
  off(){for(const t of this.T)t.kill();this.T=[];}
}
