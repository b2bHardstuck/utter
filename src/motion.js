// How a mage moves. Recorded steps give the rhythm; everything that depends on the place and the moment is worked out here:
// feet that stay where they were put, on whatever lies there, knees that take a landing, a jump, a lean into a turn, a stagger.
import * as THREE from 'three';
const V=THREE.Vector3,Q=THREE.Quaternion,v3=(x=0,y=0,z=0)=>new V(x,y,z),UP=v3(0,1,0),{min,max,sin,cos,PI,abs,hypot,exp,atan2}=Math,cl=(x,a,b)=>x<a?a:x>b?b:x,sm=(a,b,x)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);},wrap=a=>atan2(sin(a),cos(a)),mix=(a,b,k)=>a+(b-a)*k;
const A=v3(),B=v3(),C=v3(),D=v3(),E=v3(),F=v3(),qa=new Q(),qb=new Q(),qc=new Q();
export class Spr{constructor(k,c){this.k=k;this.c=c;this.x=this.v=0;}go(dt,t=0){let n=max(1,Math.ceil(dt*90)),h=dt/n;while(n--){this.v+=((t-this.x)*this.k-this.v*this.c)*h;this.x+=this.v*h;}return this.x;}set(x=0){this.x=x;this.v=0;}}
const REST=.0844;
// what the recorded steps do: when each foot carries weight and how far one round takes the body
function study(o,mx,a,b){const R={};for(const k of['walk','run']){const c=a[k],T=c.getClip().duration,L=[];for(const n in a)a[n].setEffectiveWeight(n===k?1:0);for(let i=0;i<48;i++){for(const n in a)a[n].time=n===k?T*i/48:0;mx.update(0);o.updateMatrixWorld(true);const f=b.LeftFoot.getWorldPosition(v3()),h=b.Hips.getWorldPosition(v3());L.push([f.y,f.z-h.z]);}
  const lo=min(...L.map(x=>x[0]));let far=0;for(let i=0;i<48;i++)if(L[i][1]>L[far][1])far=i;let d=0,n=0;for(let i=0;i<48;i++){const q=L[(i+1)%48];if(L[i][0]<lo+.03&&q[1]<L[i][1]){d+=L[i][1]-q[1];n++;}}R[k]={T,o:far/48,L:n?d/n*48:1.6,lo};}return R;}
export class Motion{
  constructor(view){this.v=view;const b=this.b=view.b;const o=view.o;o.updateMatrixWorld(true);if(!Motion.S){const w={};for(const k in view.a)w[k]=view.a[k].getEffectiveWeight();Motion.S=study(o,view.mx,view.a,b);for(const k in w)view.a[k].setEffectiveWeight(w[k]);}
    this.ph=0;this.by=null;this.s=0;this.at=0;this.aw=0;this.vy=0;this.dir=1;this.drop=0;this.stT=0;this.cr=new Spr(150,17);this.lp=new Spr(70,14);this.lr=new Spr(70,14);this.hp=new Spr(115,11);this.hr=new Spr(115,11);this.hy=new Spr(90,11);this.sx=new Spr(46,5.2);this.sy=new Spr(38,5.5);this.sz=new Spr(46,5.2);this.vo=v3();this.ac=v3();this.sw=new THREE.Vector4();this.br=0;this.ex=0;
    this.f=['Left','Right'].map((n,i)=>{const u=b[n+'UpLeg'],k=b[n+'Leg'],a=b[n+'Foot'];u.ax_=k.position.clone().normalize();k.ax_=a.position.clone().normalize();return{u,k,a,s:i?-1:1,lock:null,ly:0,t:1,from:v3(),fy:0,w:0,fo:0,l1:k.position.length()*.01,l2:a.position.length()*.01,P:v3()};});}
  // turn a bone in the room, about its own joint
  spin(b,axis,an){if(!b||abs(an)<1e-4)return;b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(qa);qb.setFromAxisAngle(axis,an);qc.copy(qa).invert().multiply(qb).multiply(qa);b.quaternion.premultiply(qc);}
  hit(h){const y=this.by??0,f=-sin(y)*h.x-cos(y)*h.z,r=cos(y)*h.x-sin(y)*h.z,k=min(1.6,h.k);this.hp.v+=f*k*5.2;this.hr.v+=-r*k*5.2;this.hy.v+=(Math.random()<.5?-1:1)*k*2.6;this.cr.v-=k*.55;}
  pose(dt,p,act,o){const v=this.v,b=this.b,S=Motion.S,G=v.G;
    const vx=p.vel.x,vz=p.vel.z,sp=hypot(vx,vz);this.s+=(sp-this.s)*min(1,dt*11);const s=this.s;if(this.by===null)this.by=p.yaw;
    // in the air, and back on the feet
    if(p.ground){if(this.at>.09){const h=min(1.25,max(0,-this.vy)/11);this.cr.v-=1.0+h*3.1;this.hp.v+=h*1.6;for(const f of this.f){f.lock=null;f.w=0;}}this.at=0;this.vy=0;}else{if(this.at===0&&p.vel.y>2.5){this.cr.x=min(this.cr.x,-.07);this.cr.v=1.5;this.lead=sin((this.ph)*2*PI)>0?0:1;}this.at+=dt;this.vy=min(this.vy,p.vel.y);}
    this.aw+=((this.at>.07?1:0)-this.aw)*min(1,dt*(this.at>.07?13:16));const aw=this.aw;
    // where the hips point: the way one walks; standing, the feet follow the eyes only when they must
    const y=p.yaw,fx=-sin(y),fz=-cos(y),vf=vx*fx+vz*fz,vr=vx*cos(y)-vz*sin(y);if(sp>.45){this.dir=vf<(this.dir<0?-.08:-.30)*sp?-1:1;const off=cl(-atan2(vr*this.dir,vf*this.dir),-1.02,1.02),d=wrap(y+off-this.by),q=d*min(1,dt*(p.ground?9:4));this.by+=q;this.yr=q/max(dt,1e-3);this.turn=0;}
    else{const d=wrap(y-this.by);if(abs(d)>.80)this.turn=1;if(abs(d)<.07)this.turn=0;this.yr=0;if(this.turn){const q=cl(d*7,-5.4,5.4)*dt;this.by+=abs(q)>abs(d)?d:q;}if(abs(d)>1.35)this.by=y-Math.sign(d)*1.35;}
    this.by=wrap(this.by);const tw=wrap(y-this.by);
    // one clock for walking and running, driven by the ground covered
    const run=sm(2.2,4.6,s),mv=sm(.12,1.1,s),L=mix(S.walk.L,S.run.L*mix(.92,1.32,sm(4,7.6,s)),run);this.ph=(this.ph+this.dir*dt*min(s/L,1.72)+1)%1;const set=(k,w,t)=>{const a=v.a[k];if(!a)return;a.setEffectiveWeight(w);if(t!==undefined){a.setEffectiveTimeScale(0);a.time=((t%1)+1)%1*a.getClip().duration;}};
    set('idle',1-mv);set('walk',mv*(1-run),this.ph+S.walk.o);set('run',mv*run,this.ph+S.run.o);if(v.a.grip)v.a.grip.setEffectiveWeight(1);v.mx.update(dt);
    const R=v.root;R.position.copy(p.pos);R.position.y+=p.sy||0;R.rotation.set(0,this.by+PI,0);R.updateMatrixWorld(true);
    // weight: leaning into speed, turns and blows
    const bf=A.set(-sin(this.by),0,-cos(this.by)).clone(),br=B.set(cos(this.by),0,-sin(this.by)).clone();C.set(vx,0,vz).sub(this.vo).divideScalar(max(dt,1/240)).clampLength(0,42);this.vo.set(vx,0,vz);this.ac.lerp(C,min(1,dt*10));const af=this.ac.dot(bf),ar=this.ac.dot(br);
    const lp=this.lp.go(dt,cl(af*.0125,-.24,.26)*(1-aw*.6)+(run*.02+sm(5,7.6,s)*.035)*this.dir*(1-aw)),lr=this.lr.go(dt,cl(ar*.012,-.2,.2)+cl(-(this.yr||0)*s*.012,-.16,.16)),hp=this.hp.go(dt),hr=this.hr.go(dt),hy=this.hy.go(dt),hurt=p.alive?sm(42,12,p.hp??100):0;
    this.ex+=((s>6?1:.0)-this.ex)*dt*(s>6?.16:.10);const bt=.95+this.ex*1.6+hurt*.8;this.br+=dt*bt*PI*.62;const breath=sin(this.br)*(.012+.020*this.ex+.014*hurt);
    // hips: how low, how far over
    const cr=this.crv=cl(this.cr.go(dt,0),-.42,.05);let dn=0;for(const f of this.f)dn=min(dn,f.fo);this.drop+=(cl(dn,-.40,0)*(1-aw)-this.drop)*min(1,dt*11);const u=cl(this.vySm=mix(this.vySm||0,p.vel.y,min(1,dt*12)),-9,6);
    b.Hips.position.y+=(this.drop+cr-.012*mv-.035*hurt-aw*.02)*100;const air=aw*(u>0?.10+.012*u:.07+.018*u);this.spin(b.Hips,br,-(lp+hp*.30+air*.8+cr*-.55));this.spin(b.Hips,bf,lr+hr*.30);b.Hips.updateMatrixWorld(true);
    // the back follows in parts, the chest last; the wand hand draws the shoulders with it
    const q=v.aw||0,cy=q*(o?o[0]*-.42:0),cp=q*(o?-o[1]*.22:0),pi=cl(p.pitch,-1,1.1),still=1-mv,nz=G.t+(p.id||0)*7;for(const [n,k,kp] of[['Spine',.20,.10],['Spine1',.27,.16],['Spine2',.29,.20]]){this.spin(b[n],UP,tw*k+(hy*.3+cy*.4+sin(nz*.31)*.012*still));this.spin(b[n],br,-(-pi*kp+cp*.4+hp*.26-lp*.22+hurt*.075+air*.25+cr*-.25)+(n==='Spine2'?breath:0));this.spin(b[n],bf,hr*.25-lr*.25+sin(nz*.47+1)*.008*still);b[n].updateMatrixWorld(true);}
    this.bf=bf;this.br_=br;this.tw=tw;this.hurt=hurt;this.run=run;this.mv=mv;this.u=u;this.breath=breath;
    // cloth: held back by the air, thrown on by its own weight
    C.copy(p.vel);const W=G.R.U.uWind?.value,wx=W?W.x*W.z*.05:0,wz=W?W.y*W.z*.05:0;this.sw.set(this.sx.go(dt,cl(-vx*.026-this.ac.x*.0022+wx,-.2,.2)),this.sy.go(dt,cl(-p.vel.y*.022,-.05,.17)),this.sz.go(dt,cl(-vz*.026-this.ac.z*.0022+wz,-.2,.2)),.25+s*.16+abs(p.vel.y)*.10);}
  head(p){const b=this.b;if(!b.Head)return;const hv=this.hurt;for(const [n,k,kp] of[['Neck',.40,.25],['Head',1,.44]]){if(!b[n])continue;b[n].updateWorldMatrix(true,false);/* what the back left over, the neck makes good: the eyes stay on the target */A.set(0,0,1).applyQuaternion(b[n].getWorldQuaternion(qa));const h=hypot(A.x,A.z),ya=h>.05?wrap(p.yaw+PI-atan2(A.x,A.z)):0;this.spin(b[n],UP,cl(ya*k,-.85,.85));b[n].updateMatrixWorld(true);b[n].getWorldQuaternion(qa);A.set(0,0,1).applyQuaternion(qa);const pt=Math.asin(cl(A.y,-1,1)),want=p.pitch*.86-.03-hv*.10+sin(this.br)*.004+/* whoever speaks moves */(p.say||0)*.075*sin(this.v.G.t*8.3)*sin(this.v.G.t*2.1);B.set(cos(p.yaw),0,-sin(p.yaw));this.spin(b[n],B,cl((want-pt)*(n==='Head'?.9:.35),-.7,.7));b[n].updateMatrixWorld(true);}}
  // shoulder to fingertip on the side without the wand, for balance or for pain
  arms(dt,p,aim){const v=this.v,b=this.b,bf=this.bf,br=this.br_,free=1-(v.alw||0);const a=this.aw*free,u=this.u;if(a>.02){const up=u>0?.12*u:.05-.06*max(u,-7),w=sin(v.G.t*11)*.10*sm(-5,-8,u);D.copy(br).multiplyScalar(-1).addScaledVector(bf,u>0?.55:.12).add(v3(0,-.62+up+w,0)).normalize();aim(b.LeftArm,D,a*.72);D.copy(br).multiplyScalar(-.62).addScaledVector(bf,.75).add(v3(0,-.10+up*.8,0)).normalize();aim(b.LeftForeArm,D,a*.62);}
    const h=max(0,this.hurt-.25)*1.3*free*(1-this.aw)*(1-this.run*.6);if(h>.03){D.copy(br).multiplyScalar(-.55).addScaledVector(bf,.18).add(v3(0,-1,0)).normalize();aim(b.LeftArm,D,h*.8);D.copy(br).multiplyScalar(.72).addScaledVector(bf,.62).add(v3(0,-.12,0)).normalize();aim(b.LeftForeArm,D,h*.85);}}
  legs(dt,p,aim){const W=this.v.G.W,by=this.by,R=this.v.root.position,bf=this.bf,br=this.br_,mv=this.s>.5,aw=this.aw;const H=this.b.Hips.getWorldPosition(E).clone();
    for(let i=0;i<2;i++){const f=this.f[i],o=this.f[1-i];f.a.updateWorldMatrix(true,false);const an=f.a.getWorldPosition(v3()),h=an.y-(R.y+(this.drop+0)*1)-REST;let tx=an.x,tz=an.z,ly=by,lift=max(0,an.y-R.y-this.b.Hips.position.y*0-REST);
      // the height above the ground as recorded: hips were lowered since, so measure against the untouched pose
      lift=max(0,h-this.crv+.02*aw+.012*this.mv+.035*this.hurt);
      if(mv){f.t=1;const on=lift<.045&&aw<.3;/* a long robe does not let the heels fly up */lift*=(1-.52*sm(.05,.30,lift))*(this.dir<0?.62:1);if(on&&!f.on){f.lock=f.lock||v3();f.lock.set(an.x,0,an.z);f.ly=by;}f.on=on;f.w+=((on?1:0)-f.w)*min(1,dt*(on?22:13));if(f.lock){const d=hypot(f.lock.x-an.x,f.lock.z-an.z);if(d>.30){f.lock.x=an.x+(f.lock.x-an.x)*.30/d;f.lock.z=an.z+(f.lock.z-an.z)*.30/d;}tx=mix(tx,f.lock.x,f.w);tz=mix(tz,f.lock.z,f.w);ly=by+wrap(f.ly-by)*f.w;}}
      else if(aw<.5){f.on=0;if(!f.lock||f.t>=1&&hypot(f.lock.x-an.x,f.lock.z-an.z)>.9){f.lock=v3(an.x,0,an.z);f.ly=by;f.t=1;}const er=hypot(f.lock.x-an.x,f.lock.z-an.z),ey=abs(wrap(by-f.ly));if(f.t>=1&&o.t>=1&&(er>.115||ey>.42)){f.t=0;f.from.copy(f.lock);f.fy=f.ly;}if(f.t<1){f.t=min(1,f.t+dt/.27);const e=f.t*f.t*(3-2*f.t);f.lock.set(mix(f.from.x,an.x,e),0,mix(f.from.z,an.z,e));f.ly=f.fy+wrap(by-f.fy)*e;lift+=sin(f.t*PI)*(.045+min(.05,er*.25));}f.w+=(1-f.w)*min(1,dt*12);tx=mix(tx,f.lock.x,f.w);tz=mix(tz,f.lock.z,f.w);ly=by+wrap(f.ly-by)*f.w;}
      // whatever lies under this foot
      const gy=W.floor(tx,tz,p.pos.y+.55)-p.pos.y,go=gy<-.55?0:cl(gy,-.42,.46);f.fo+=(go-f.fo)*min(1,dt*(p.ground?17:9));const T=F.set(tx,p.pos.y+f.fo+REST+lift,tz);
      if(aw>.01){/* off the ground: push away, draw the knees up, reach for the landing */const ld=(this.lead||0)===i?1:-1,u=this.u,rise=sm(.5,5,u),fall=sm(-1.5,-6,u),mid=1-max(rise,fall),fl=sin(this.v.G.t*8+(i?PI:0))*.10*sm(-7,-9,u),fw=rise*(ld>0?.20:-.24)+mid*(ld>0?.20:-.10)+fall*(ld>0?.17:-.03)+fl,dn=rise*(ld>0?.66:.88)+mid*(ld>0?.60:.67)+fall*(ld>0?.80:.76),g=W.floor(H.x,H.z,p.pos.y+.6);D.copy(H).addScaledVector(br,-f.s*.095).addScaledVector(bf,fw);D.y=max(H.y-dn,g+REST);T.lerp(D,aw);ly=by+wrap(ly-by)*(1-aw);}
      f.P.copy(T);
      // hip, knee, ankle
      f.u.updateWorldMatrix(true,false);const ro=f.a.getWorldQuaternion(new Q()),Sx=f.u.getWorldPosition(A).clone(),d0=C.copy(T).sub(Sx),L=cl(d0.length(),.12,(f.l1+f.l2)*.9985);d0.normalize();const x=(f.l1*f.l1-f.l2*f.l2+L*L)/(2*L),yy=Math.sqrt(max(0,f.l1*f.l1-x*x)),pole=B.copy(bf).multiplyScalar(1).addScaledVector(br,-f.s*(.10+.10*aw));if(this.dir<0&&mv)pole.addScaledVector(bf,.2);pole.addScaledVector(d0,-pole.dot(d0)).normalize();const kn=v3().copy(Sx).addScaledVector(d0,x).addScaledVector(pole,yy),en=v3().copy(Sx).addScaledVector(d0,L);aim(f.u,kn.clone().sub(Sx).normalize(),1);f.k.getWorldPosition(A);aim(f.k,en.sub(A).normalize(),1);
      // the sole keeps its own angle; in the air the toes hang
      f.k.getWorldQuaternion(qa).invert();f.a.quaternion.copy(qa.multiply(ro));f.a.updateMatrixWorld(true);if(abs(ly-by)>.004)this.spin(f.a,UP,ly-by);if(aw>.02)this.spin(f.a,br,-aw*(.42+.18*sm(0,5,this.u)-.5*sm(-3,-7,this.u)));f.a.updateMatrixWorld(true);}}
  reset(){this.by=null;this.at=0;this.aw=0;this.s=0;this.drop=0;for(const k of['cr','lp','lr','hp','hr','hy','sx','sy','sz'])this[k].set();for(const f of this.f){f.lock=null;f.t=1;f.w=0;f.fo=0;}}
}
