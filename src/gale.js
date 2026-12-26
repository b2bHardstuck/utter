// Moving air. A storm is not drawn, it is worked out: a block of air, forty-eight cells along each side, has a speed in every cell. A spell only pushes that air;
// it keeps its swing, is held up by stone, tears dust from the ground where it runs fast enough, and carries dust, mist and embers with it. What is seen is a look
// straight through that block, with the sun shining into it.
import * as THREE from 'three';
const V=THREE.Vector3,V4=THREE.Vector4,v3=(x=0,y=0,z=0)=>new V(x,y,z),u=v=>({value:v}),{min,max,sin,cos,exp,hypot}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x));
const FORM={wall:.45,nova:.45,cloud:.2,breath:.3,bolt:.45,barrage:.45};
const N=48,CX=8,CY=6,AW=N*CX,AH=N*CY;
const SMP=/* glsl */`
vec4 cel(sampler2D t,vec3 q){ if(any(lessThan(q,vec3(0)))||any(greaterThan(q,vec3(1))))return vec4(0); float y=clamp(q.y*48.-.5,0.,47.),y0=floor(y),y1=min(y0+1.,47.); vec2 xz=clamp(q.xz*48.,.5,47.5); const vec2 S=vec2(${AW}.,${AH}.);
 return mix(textureLod(t,(xz+vec2(mod(y0,8.),floor(y0/8.))*48.)/S,0.),textureLod(t,(xz+vec2(mod(y1,8.),floor(y1/8.))*48.)/S,0.),y-y0); }
`;
const SIM=SMP+/* glsl */`
layout(location=0) out vec4 oV; layout(location=1) out vec4 oD; in vec2 vUv; uniform sampler2D tV,tD; uniform vec3 uO,uO0,uSz; uniform vec4 uMv[6]; uniform vec2 uCl[6]; uniform vec4 uK; uniform vec4 uDc; uniform float uDt;
bool stone(vec3 p){ ivec3 c=ivec3(floor((p-OG)/VS)); if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(GR))))return false; return vox(c)>0; }
void main(){ vec2 px=floor(gl_FragCoord.xy),s=floor(px/48.); vec3 c=vec3(mod(px.x,48.),s.y*8.+s.x,mod(px.y,48.))+.5,q=c/48.,p=uO+q*uSz,cs=uSz/48.; if(stone(p)){/* what touches stone is carried a little way into it, unseen; without that every cloud would end in steps */ vec3 a=(p-uO0)/uSz,e=vec3(1.05/48.,0,0); vec4 m=cel(tD,a+e.yxy); m=max(m,.55*max(max(cel(tD,a+e.xyy),cel(tD,a-e.xyy)),max(cel(tD,a+e.yyx),cel(tD,a-e.yyx)))); oV=vec4(0); oD=bad(m)?vec4(0):m*.97; return;}
 vec3 v0=cel(tV,(p-uO0)/uSz).xyz,b=p-v0*uDt; vec3 v=cel(tV,(b-uO0)/uSz).xyz; vec4 d=cel(tD,(b-uO0)/uSz); if(bad(v))v=vec3(0); if(bad(d))d=vec4(0);
 v*=exp(-uDt*.55); float mist=0.,fire=0.,wt=0.;
 for(int i=0;i<2;i++){ vec4 A=uMv[i*3],B=uMv[i*3+1],C=uMv[i*3+2]; if(C.x<=0.)continue; vec3 r3=p-A.xyz,t=vec3(0); float w=0.;
  if(C.y<.5){ /* a whirl round a line that bends: calm in the eye, fastest at its rim, drawn in along the ground and thrown up along the wall */
   float h=r3.y/B.x; if(h<-.08||h>1.03)continue; float f=clamp(h,0.,1.)*5.; int k=int(min(f,4.)); vec2 e=r3.xz-mix(uCl[k],uCl[k+1],f-float(k)); float r=max(length(e),.02),Rc=A.w*(.42+.88*pow(max(h,0.),.8)),x=r/Rc; vec2 n=e/r;
   float vt=B.y*2.*x/(1.+x*x),vr=-B.y*.62*exp(-max(h,0.)*8.)*smoothstep(.25,1.1,x)*2./(1.+x*.8)+B.y*.13*h-B.y*.30*smoothstep(1.2,2.4,x)*(1.-h); t=vec3(-n.y,0,n.x)*vt+vec3(n.x,0,n.y)*vr; t.y=B.z*(exp(-(x-.85)*(x-.85)*2.4)-.40*exp(-x*x*7.))*(1.-.3*h);
   w=smoothstep(4.4,1.5,x)*smoothstep(1.03,.86,h); float an=atan(n.y,n.x),bd=.5+.5*sin(an*2.-h*11.+uTime*2.3+C.z),nn=vn(vec3(p.x*.8,p.y*.55-uTime*3.,p.z*.8)); mist+=exp(-pow((x-.74)*2.3,2.))*(.25+.9*bd*nn+.5*nn)*w*(1.+2.6*exp(-max(h,0.)*5.)); fire+=exp(-pow((x-.70)*2.,2.))*nn*(.4+bd)*w*(1.2+2.4*exp(-max(h,0.)*4.)-h); }
  else if(C.y<1.5){ /* a push of air that flies: it rolls over itself like a smoke ring */ float l=dot(r3,B.xyz); vec3 e=r3-B.xyz*l; float r=max(length(e),.02),x=r/A.w,y=l/(A.w*1.5); float g=exp(-x*x*1.3-y*y); t=B.xyz*B.w*exp(-x*x*1.6)*exp(-y*y*.7)-B.xyz*B.w*.28*exp(-(x-1.5)*(x-1.5)*3.)*exp(-y*y)+e/r*B.w*.55*sin(clamp(y,-1.5,1.5)*1.6)*exp(-(x-.8)*(x-.8)*3.); w=exp(-x*x*.35-y*y*.5); mist+=exp(-pow((x-.75)*2.2,2.)-y*y*1.4)*1.1*vn(p*1.9+uTime); }
  else if(C.y<2.5){ /* a burst: a shell running outwards, low over the ground */ float r=max(length(r3),.02),e=(r-A.w)/B.y; t=r3/r*B.x*exp(-e*e); t.y=t.y*.5+B.x*.22*exp(-e*e); w=exp(-e*e*.8)*5.; mist+=exp(-e*e*2.)*.8*vn(p*1.7); }
  else if(C.y>3.5&&C.y<4.5){ /* what goes up after a great blast: a ring of hot air that turns over itself as it climbs, and the stem it sucks up behind it. A.w ring, B.x its height, B.y its climb, B.z how thick it is, B.w how hard it turns */
   float r=max(length(r3.xz),.02),x=(r-A.w)/B.z,y=(r3.y-B.x)/B.z,e=x*x+y*y; vec2 n=r3.xz/r; float g=exp(-e*.45); t=vec3(n.x,0,n.y)*(B.w*y*g*1.35)+vec3(0,-B.w*x*g*1.35+B.y*exp(-e*.25),0); w=exp(-e*.22);
   float st=exp(-r*r/(B.z*B.z*.30))*smoothstep(B.x+B.z*.4,B.x-B.z*.4,r3.y)*smoothstep(-.6,.1,r3.y),gr=exp(-max(r3.y,0.)/(B.z*.55))*smoothstep(A.w*3.4,A.w*1.2,r); t.y+=st*(B.y*1.2+B.w*.45); t-=vec3(n.x,0,n.y)*gr*B.w*.75*smoothstep(0.,B.z*.6,r); w=max(w,max(st,gr)); float nn=vn(p*.9+uTime*.4);
   mist+=(exp(-e*1.5)*2.2*C.z+st*(3.2+2.*C.z))*(.3+1.3*nn); fire+=(exp(-e*1.7)*3.+st*.5)*(.3+1.3*nn)*C.w; }
  else if(C.y>4.5&&C.y<5.5){ /* gas that has been let out: it swells, turns slowly and creeps along the ground */ float r=max(length(r3.xz),.02),x=r/A.w,h=r3.y/B.x; if(h>1.6||x>2.)continue; vec2 n=r3.xz/r; t=vec3(n.x,0,n.y)*B.y*smoothstep(.1,.9,x)*(1.-.5*x)+vec3(-n.y,0,n.x)*B.z*x+vec3(0,B.w*(1.-h),0); w=.10*smoothstep(2.,.8,x); float nn=vn(p*.8+vec3(0,-uTime*.5,uTime*.2)); mist+=smoothstep(1.,.35,x)*smoothstep(1.,.2,h)*(.15+1.7*nn*nn)*step(-.2,h); fire+=mist*nn*.6; }
  else if(C.y>5.5){ /* breath: a jet from one place that widens, tears and rolls up where it ends */ float l=dot(r3,B.xyz); if(l<-.3||l>C.z*1.15)continue; vec3 e=r3-B.xyz*l; float r=max(length(e),.02),Rr=A.w+.24*max(l,0.),x=r/Rr,en=smoothstep(C.z*1.15,C.z*.7,l); t=B.xyz*B.w*exp(-x*x*1.2)*(1.-.45*l/C.z)+e/r*B.w*.16*x*exp(-x*x)+vec3(0,l*.10,0); w=exp(-x*x*.8)*en*1.6; float nn=vn(p*1.7-B.xyz*uTime*9.),ss=smoothstep(C.z*.75,0.,l)*exp(-x*x*1.7)*(.25+1.6*nn)*step(0.,l); mist+=ss*2.2; fire+=ss*2.4; }
  else { /* a curtain that rushes upwards along a line */ float l=dot(r3.xz,B.xy),x=dot(r3.xz,vec2(-B.y,B.x))/.85,h=r3.y/B.z; if(h>1.25)continue; float e=smoothstep(A.w,A.w-1.4,abs(l)); t=vec3(0,B.w*exp(-x*x)*(1.-.55*h),0)+vec3(-B.y,0,B.x)*x*B.w*(.55*smoothstep(.55,1.2,h)-.75*exp(-h*5.))*exp(-x*x*.4)+vec3(B.x,0,B.y)*B.w*.3*sin(p.y*1.3+uTime*2.); w=e*exp(-x*x*.4)*smoothstep(1.25,.8,h); mist+=e*exp(-x*x*1.7)*smoothstep(1.2,.6,h)*vn(vec3(p.x,p.y*.6-uTime*3.,p.z)*1.3)*1.2; }
  w*=C.x; wt+=w; v=mix(v,t,1.-exp(-w*uDt*7.)); }
 /* where nothing moves and nothing hangs there is nothing to work out */ if(wt<.002&&dot(v,v)<.02&&d.x+d.y+d.z<.004){oV=vec4(0);oD=vec4(0);return;}
 float sp=length(v)+uDc.w; /* turbulence as strong as the wind that makes it */ vec3 k=p*.75+vec3(0,uTime*.8,0); v+=(vec3(vn(k),vn(k+11.3),vn(k+23.1))-.5)*sp*uDt*5.; v.y+=d.z*uDt*uMv[5].w;
 /* stone: the air has to go round it */ vec3 g=vec3(0); if(sp>.35)g=vec3(stone(p+vec3(cs.x*1.2,0,0))?1.:0.,stone(p+vec3(0,cs.y*1.2,0))?1.:0.,stone(p+vec3(0,0,cs.z*1.2))?1.:0.)-vec3(stone(p-vec3(cs.x*1.2,0,0))?1.:0.,stone(p-vec3(0,cs.y*1.2,0))?1.:0.,stone(p-vec3(0,0,cs.z*1.2))?1.:0.); if(dot(g,g)>0.){ vec3 n=normalize(g); v-=n*max(dot(v,n),0.); }
 float lo=g.y<-.5?1.:0.; d*=vec4(exp(-uDt*(uDc.x+uK.w)),exp(-uDt*(uDc.y+uK.w)),exp(-uDt*(uDc.z+uK.w*1.5)),1.);
 d.x+=uDt*uK.x*lo*smoothstep(3.,10.,sp)*(.3+1.4*vn(p*1.7+uTime*.7)); d.y+=uDt*uK.y*mist; d.z+=uDt*uK.z*(fire*3.2+lo*.3*mist);
 vec3 ed=smoothstep(vec3(0),vec3(.05),q)*smoothstep(vec3(1),vec3(.95),q); d*=mix(1.,ed.x*ed.z*smoothstep(1.,.93,q.y),.5); oV=vec4(clamp(v,-40.,40.),0.); oD=min(d,vec4(3.)); }
`;
const BV=/* glsl */`
layout(location=0) in vec3 position; uniform vec3 uO,uSz; out vec3 vW; void main(){ vW=uO+position*uSz; gl_Position=uVP*vec4(vW,1.); }
`;
const BF=SMP+/* glsl */`
out vec4 o; in vec3 vW; uniform sampler2D tV,tD,g2; uniform vec3 uO,uSz,cA,cE,cG; uniform vec2 uTr; uniform float uGlow,uHot,uFq,uLag,uFd; uniform vec4 uM0,uM1; uniform vec2 uCl[6];
#ifdef MOB
#define GN 13
#else
#define GN 24
#endif
void main(){ vec3 d=normalize(vW-uCam),iv=1./(d+vec3(equal(d,vec3(0)))*1e-5),a=(uO-uCam)*iv,b=(uO+uSz-uCam)*iv,lo=min(a,b),hi=max(a,b); float t0=max(max(lo.x,lo.y),max(lo.z,.15)),t1=min(hi.x,min(hi.y,hi.z)); float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a; if(z>0.)t1=min(t1,z/max(dot(d,uCamF),.2)); if(t1<=t0)discard;
 float dt=(t1-t0)/float(GN),t=t0+dt*bn(gl_FragCoord.xy,5).x,T=1.,mz=0.; vec3 S=vec3(0),is=1./uSz; float mu=dot(d,uSunD),ph=.55+.9*pow(sat(mu*.5+.5),5.);
 vec3 mid=uCam+d*(t0+t1)*.5,ll=vec3(0); for(int i=0;i<min(uN,LS_N);i++){ vec3 l=uLP[i].xyz-mid; l-=d*clamp(dot(l,d),-(t1-t0)*.5,(t1-t0)*.5); ll+=uLC[i].rgb*.075/(dot(l,l)+1.6); } ll/=1.+.5*max(ll.r,max(ll.g,ll.b));
 bool tw=uM0.w>0.; float f1=fract(uTime*(tw?1.7:2.6)),f2=fract(f1+.5),w1=1.-abs(2.*f1-1.); vec3 hue=cE/max(max(cE.r,cE.g),max(cE.b,.001));
 for(int i=0;i<GN;i++,t+=dt){ vec3 p=uCam+d*t,q=(p-uO)*is; vec3 v=cel(tV,q).xyz; vec4 r=cel(tD,q-v*uLag*is); vec2 eg=min(q.xz,1.-q.xz); r*=smoothstep(0.,.10,min(eg.x,eg.y))*smoothstep(1.,.90,q.y); r*=uFd; float rho=r.x+r.y+r.z; if(rho<.03)continue; v*=.30/(1.+length(v)*.13); /* fine structure, drawn out along the way the air runs */
  vec3 k1=p-v*f1,k2=p-v*f2; float gv=1.;
  if(tw){ /* in a whirl the air close to the eye runs round far sooner than the air outside, which draws every wisp out into a spiral */ float h=clamp((p.y-uM0.y)/uM1.x,0.,1.),f=h*5.; int ki=int(min(f,4.)); vec2 cc=uM0.xz+mix(uCl[ki],uCl[ki+1],f-float(ki)),e=p.xz-cc; float rr=max(length(e),.05),Rc=uM0.w*(.42+.88*pow(h,.8)),x=rr/Rc,om=uM1.y*2./(1.+x*x)/Rc*.42; vec2 a1=vec2(cos(om*f1),sin(om*f1)),a2=vec2(cos(om*f2),sin(om*f2)); k1=vec3(e.x*a1.x+e.y*a1.y,(p.y-uM1.z*.42*f1)*.55,e.y*a1.x-e.x*a1.y); k2=vec3(e.x*a2.x+e.y*a2.y,(p.y-uM1.z*.42*f2)*.55,e.y*a2.x-e.x*a2.y); float an=atan(e.y,e.x); gv=.34+1.25*pow(.5+.5*sin(an*2.+log(x+.15)*3.4+h*9.-uTime*5.),1.5); gv=mix(gv,1.,smoothstep(.9,.2,rho)*.4); rho*=gv; }
  k1*=uFq; k2=k2*uFq+17.3; float n1=vn(k1*1.35)*.5+vn(k1*3.1)*.32,n2=vn(k2*1.35)*.5+vn(k2*3.1)*.32,n=mix(n2,n1,w1);
#ifdef MOB
  n+=.09;
#else
  n+=.18*mix(vn(k2*7.3),vn(k1*7.3),w1);
#endif
  n=sat((n-.5)*2.7+.5);
  float de=rho*1.2-(1.-n)*(uHot>.5?1.05:.88); if(de<=0.)continue; float sg=de*(1.05+.5*r.x),e=exp(-sg*dt); vec4 sh=cel(tD,q+uSunD*.55*is*1.2); float s2=cel(tD,q+uSunD*1.7*is).x,li=exp(-(sh.x+sh.y)*1.0-s2*1.1);
  vec3 al=mix(cA,cG,sat(r.x*1.15/(rho+.01))),L=uAmb*(.62+.5*q.y)+uSunC*.17*li*ph+ll*(.4+.6*n)+uFlash*.35; vec3 c=al*L*1.55;
  if(uGlow>0.){ float te=min(r.z,1.3)*(uHot>.5?.12+1.15*n*n:.35+.6*n)*(1.05-.25*q.y); vec3 em=mix(hue*hue*hue*.10,hue*hue*.8,smoothstep(.12,.42,te)); em=mix(em,mix(hue,vec3(1.,.84,.5),.38)*2.6,smoothstep(.5,1.05,te)); c=c*mix(1.,.35,sat(te)*uHot)+em*uGlow*smoothstep(.02,.2,te)*(.35+1.5*te*te); }
  S+=T*c*(1.-e); mz+=T*(1.-e)*t; T*=e; if(T<.02)break; }
 float A=1.-T; if(A<.003)discard; float ho=holeOcc(uCam+d*(mz/A)); o=mist(vec4(S*ho,A*ho),mz/A*dot(d,uCamF),z,gl_FragCoord.xy/uTr); }
`;
const QF=/* glsl */`out vec4 o; uniform sampler2D tW,g2; uniform vec2 uTr;
/* the air is worked out on a coarser net than the picture. Each point takes what belongs to its own depth from the net around it, so that nothing shines through or eats into what stands in front */
void main(){ vec2 S=vec2(textureSize(tW,0)),G=vec2(textureSize(g2,0)),p=gl_FragCoord.xy/uTr*S-.5,b=floor(p),f=p-b; float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*G),0).a; if(z<=0.)z=90.; z=min(z,90.); vec4 a=vec4(0); float s=0.;
 for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 c=b+vec2(x,y); if(any(lessThan(c,vec2(0)))||any(greaterThanEqual(c,S)))continue; vec2 e=(vec2(x,y)-f)*.62; float zc=texelFetch(g2,ivec2((c+.5)/S*G),0).a; if(zc<=0.)zc=90.; zc=min(zc,90.); float w=exp(-dot(e,e)*1.6)/(1.+pow(abs(zc-z)/(.10*z+.30),2.)*7.)+1e-5; a+=texelFetch(tW,ivec2(c),0)*w; s+=w; }
 o=a/s; if(o.a<.002||bad(o))discard; }`,QV=`layout(location=0) in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }`;
// how much of each kind of magic is something that hangs in the air
const GAS={wind:1,sand:1,smoke:1,poison:1,nuclear:1,shadow:1,fire:1,lava:.7,ice:.8,spirit:1,acid:.8,sound:.8,cosmic:.9,gravity:.7,plasma:.8,arcane:.7,water:.6,blood:.6,light:.6,time:.6,lightning:.6,rainbow:.7,nature:.5,earth:.7,flesh:.4,crystal:.3,metal:.25,gold:.3},LOOSE={wind:1,sand:1,smoke:1,poison:1,shadow:1,spirit:1,nuclear:.6,sound:1,ice:.5};
export class Gales{
  constructor(G,S,EL){this.G=G;this.EL=EL;const R=this.R=G.R;this.L=[];this.pool=[];this.box=new THREE.BoxGeometry(1,1,1);this.box.translate(.5,.5,.5);
    this.sc=new THREE.Scene();this.simM=()=>{const m=R.pass(SIM,{tV:u(null),tD:u(null),uO:u(v3()),uO0:u(v3()),uSz:u(v3(1,1,1)),uMv:u(Array.from({length:6},()=>new V4())),uCl:u(Array.from({length:6},()=>new THREE.Vector2())),uK:u(new V4()),uDc:u(new V4()),uDt:u(0)},true);return m;};
    this.sim=this.simM();const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));this.q=new THREE.Mesh(q,R.forward(QV,QF,{tW:u(null)}));this.q.frustumCulled=false;this.q.renderOrder=2;this.q.visible=false;R.fx.add(this.q);R.airs=this;}
  share(M,W=GAS){let s=0;const E=this.EL;for(const l of M.list)for(const k in W)if(l.e===E[k])s+=l.v*W[k];return s;}
  slot(){let s=this.pool.pop();if(!s){const T=()=>this.R.T(AW,AH,undefined,undefined,2,true),m=new THREE.Mesh(this.box,this.R.forward(BV,BF,{tV:u(null),tD:u(null),uO:u(v3()),uSz:u(v3(1,1,1)),cA:u(v3()),cE:u(v3()),cG:u(v3()),uGlow:u(0),uHot:u(0),uFq:u(1),uLag:u(0),uFd:u(1),uM0:u(new V4()),uM1:u(new V4()),uCl:u(Array.from({length:6},()=>new THREE.Vector2()))},{side:THREE.BackSide}));m.frustumCulled=false;s={t:[T(),T()],m,i:0};}return s;}
  // o: k 0 whirl, 1 flying push, 2 burst, 3 curtain
  open(o){const G=this.G,most=this.R.mob?2:3,pr=o.pr??2;if(this.L.length>=most){/* a cloud that can still be seen is never taken away for a new one; it is only told to clear sooner */const F=pr>7?[...this.L].filter(a=>a.pr<pr-1).sort((a,b)=>a.pr-b.pr)[0]/* the flash of a great blast hides it */:[...this.L].filter(a=>(a.fd??1)<.04)[0];if(!F){const w=[...this.L].filter(a=>a.off||a.pr<pr).sort((a,b)=>(a.off?-9:a.pr)-(b.off?-9:b.pr))[0];if(w){w.off=w.off||1e-4;w.hurry=1;}return null;}const old=F;this.drop(old);}const s=this.slot(),r=this.R.r,M=o.M;for(const t of s.t){r.setRenderTarget(t);r.setClearColor(0,0);r.clear(true,false,false);}
    const a={...o,pr,s,p:o.p.clone(),sz:o.sz.clone(),org:v3(),o0:null,on:0,off:0,age:0,ph:Math.random()*6,cl:Array.from({length:6},()=>({x:0,z:0,vx:0,vz:0}))};a.last=a.p.clone();const e=s.m.material.uniforms,soil=G.epic?.soil?.(a.p)||[.115,.10,.08],bu=this.burn(M),ar=this.share(M,LOOSE);
    e.cA.value.set(...M.body.sm.map(x=>x*(ar>.4?.95:.85)));e.cG.value.set(...soil.map((x,i)=>min(.62,x*2.6+M.body.sm[i]*.18)));e.cE.value.set(...M.c);const hot=bu>.2||o.hot;e.uHot.value=hot?1:0;e.uFq.value=a.k===0?1:cl(11/a.sz.x,.34,1.15);if(o.tint)e.cE.value.lerp(v3(...o.tint),.6);e.uGlow.value=hot?1.15:M.I>=15?.05+.30*min(1,M.I/150):0;a.k4=new V4((o.dust??1)*2.6,(o.mist??1)*1.6,hot?1:M.I>=15?.55:0,0);const D=o.dc||[.42,1.25,hot?1.3:.7,0];a.dc=new V4(...D);a.lift=o.lift??5;this.sc.add(s.m);this.L.push(a);this.place(a);return a;}
  burn(M){let s=0;for(const l of M.list)if(l.e===this.EL.fire||l.e===this.EL.lava)s+=l.v;return s;}
  place(a){const c=a.sz,q=a.k===6?a.mid:a.p;a.org.set(q.x-c.x/2,q.y-(a.k===1||a.k===6?c.y*.45:a.k===2?(a.lo??c.y*.42):.7),q.z-c.z/2);/* the block moves in whole cells, so that what is in it is not blurred by moving */for(const k of['x','y','z']){const s=c[k]/N;a.org[k]=Math.round(a.org[k]/s)*s;}}
  drop(a){const i=this.L.indexOf(a);if(i>=0)this.L.splice(i,1);this.sc.remove(a.s.m);this.pool.push(a.s);if(a.sp)a.sp.air=null;}
  // can somebody at e see somebody at p, or is there a cloud between them? 0 clear, 1 nothing to be seen
  veil(e,p){let v=0;for(const a of this.L){if(a.k!==0&&a.k!==5&&a.k!==4||(a.fd??1)<.4||a.age<.5)continue;const r=(a.k===4?a.a||2:a.r)*1.05,x=p.x-e.x,z=p.z-e.z,L=x*x+z*z||1,t=cl(((a.p.x-e.x)*x+(a.p.z-e.z)*z)/L),d=hypot(e.x+x*t-a.p.x,e.z+z*t-a.p.z);v=max(v,cl((r-d)/(r*.5))*(this.share(a.M,LOOSE)>.4?1:.6));}return v;}
  clear(){while(this.L.length)this.drop(this.L[0]);}
  end(a){if(a&&!a.off)a.off=1e-4;}
  // spells that fly, burst, breathe, hang or stand as a wall find their air here
  find(){const G=this.G;for(const s of G.spells){if(s.air!==undefined||s.dead||!s.M||s.t>2.5)continue;const f=s.g.form,M=s.M,S=s.S;if(!FORM[f]||this.share(M)<FORM[f]||s.obj&&f!=='breath'){s.air=null;continue;}
      if(f==='wall'){if(M.solid>.85&&M.liquid<=.5&&this.share(M,LOOSE)<.45){s.air=null;continue;}if(!s.core)continue;const w=4.2+S*2.9,h=(1.7+S*.95)*1.1,p=s.core.clone();p.y=G.W.groundH(p.x,p.z);const lo=this.share(M,LOOSE)>.45;s.air=this.open({k:3,pr:3,sp:s,M,p,sz:v3(w+4.5,h*2+1.2,w+4.5),w:w/2+.5,h:h*1.25,v:lo?8:4.5,dx:s.Rt.x,dz:s.Rt.z,mist:lo?2.1:1.1,dust:lo?.8:.3});}
      else if(f==='nova'){if(s.t<.46)continue;const p=s.at.clone();p.y+=.4;s.air=this.open({k:2,pr:3,sp:s,M,p,sz:v3(12+S*9,5+S*3,12+S*9),r:1,vr:20,T:.55,mist:1.6,dust:1.5});}
      else if(f==='cloud'){if(!s.core||s.t<.3||!s.lit?.length)continue;const p=s.core.clone();p.y-=2.7;const R=2.7+S*1.75,hv=M.has('poison')||M.has('acid')||M.has('ice')||M.has('shadow');s.air=this.open({k:5,pr:4,sp:s,M,p,sz:v3(R*3.6,3.4+S*1.7,R*3.6),r:R,h:hv?2.1+S*.7:2.7+S,v:1.5,sw:1.3,up:hv?-.35:.5,mist:1.5,dust:.4,dc:[.3,.42,.6,1.6],lift:.6});}
      else if(f==='breath'){const L=(8+4*S)*(.8+.3*s.V);s.air=this.open({k:6,pr:4,sp:s,M,p:s.o,mid:s.o.clone(),dir:s.d.clone(),sz:v3(L*1.25,6+2.4*S,L*1.25),r:.18+.12*S,len:L,v:20,mist:.8,dust:.4,dc:[1.1,2.1,2.8,0]});}
      else{const q=s.shots?.find(x=>x.p&&!x.dead);if(!q)continue;if(this.share(M,LOOSE)<.45){s.air=null;continue;}const R=.75+.75*S;s.air=this.open({k:1,sp:s,M,p:q.p,q,sz:v3(7+7*S,5+4*S,7+7*S),r:R,v:24,mist:3.,dust:.7});if(s.air)s.air.dir=s.d.clone().normalize();}
      if(!s.air)s.air=null;}}
  // any great blow: a front of air that runs out over the ground and takes the dust with it
  blow(M,p,r){if(r<1.5)return;const G=this.G,g=G.W.groundH(p.x,p.z);if(p.y-g>r*1.6)return;return this.open({k:2,pr:1,sp:null,M,p:v3(p.x,max(p.y,g+.3),p.z),lo:p.y-g+1.,sz:v3(5+r*5.5,2.5+r*2.1,5+r*5.5),r:.5,vr:9+r*3,T:.5,mist:.9,dust:1.});}
  // the cloud of a nuclear blast, and the wall of dust that runs away from it
  mushroom(M,p,s){const g=this.G.W.groundH(p.x,p.z);const y=max(g,p.y-1.5);const a=this.open({k:4,pr:9,sp:null,M,p:v3(p.x,y,p.z),s,sz:v3(s*7.4,s*6.4,s*7.4),hot:1,tint:[1,.60,.20],mist:1.15,dust:2.2,dc:[.12,.13,.85,.8],lift:.8});const b=this.open({k:2,pr:8,sp:null,M,p:v3(p.x,y+.5,p.z),lo:1.4,sz:v3(min(46,s*17),5.5,min(46,s*17)),r:1,vr:17,keep:1,T:min(1.5,8.*s/17),mist:.8,dust:2.2,dc:[.55,1.2,1.4,.5]});return a;}
  step(dt){if(dt<=0)return;this.find();for(const a of[...this.L]){a.age+=dt;const s=a.sp,over=s&&(s.dead||!this.G.spells.includes(s));/* a spell that has run its course is simply taken off the list */a.s_=a.s_||a.sz.x/7.4;
      if(a.k===0){if(!a.off&&(over||!s.core))a.off=1e-4;if(!a.off)a.p.copy(s.core);/* the foot runs ahead, everything above it follows later, each piece pulled by the one below */const vx=(a.p.x-a.last.x)/dt,vz=(a.p.z-a.last.z)/dt;let bx=0,bz=0;for(let i=0;i<6;i++){const c=a.cl[i];if(i){const w=a.age*(1.1+.13*i)+a.ph+i*.9,tx=bx+sin(w)*a.r*.16*Math.sqrt(i),tz=bz+cos(w*.83)*a.r*.16*Math.sqrt(i),K=30-i*3;c.x-=vx*dt;c.z-=vz*dt;c.vx+=((tx-c.x)*K-c.vx*7)*dt;c.vz+=((tz-c.z)*K-c.vz*7)*dt;c.x+=c.vx*dt;c.z+=c.vz*dt;const m=a.r*1.1*i/2,l=hypot(c.x,c.z);if(l>m){c.x*=m/l;c.z*=m/l;}}bx=c.x;bz=c.z;}a.on=a.off?0:min(1,a.age*2.6);}
      else if(a.k===1){const q=a.q;if(!a.off&&(q.dead||over||!s.shots?.includes(q))){a.k=2;a.r=.6;a.vr=13;a.T=a.age+.35;a.age2=0;}else if(!a.off){const v=v3().subVectors(q.p,a.p);if(v.lengthSq()>1e-5){a.v=min(34,v.length()/dt);a.dir.copy(v).normalize();}a.p.copy(q.p);}a.on=1;}
      if(a.k===2){a.r+=a.vr*dt;if(!a.keep)a.vr*=exp(-dt*2.2);a.age2=(a.age2??0)+dt;const T=a.keep?a.T:.55;a.on=max(0,1-a.age2/T);if(a.age2>T)this.end(a);}
      if(a.k===4){const t=a.age,q=a.s_;a.Y=q*(.5+3.5*(1-exp(-t*.95)));a.vY=q*3.5*.95*exp(-t*.95);a.Rr=q*(.32+1.0*(1-exp(-t*.6)));a.a=q*(.40+.24*(1-exp(-t*.5)));a.G=q*(4.2*exp(-t*.25)+.6);a.src=t<.4?3.4:1.3*exp(-(t-.4)*.55);a.fi=t<.4?3.6:.8*exp(-(t-.4)*1.5);a.on=t<7?1:0;if(t>7)this.end(a);}
      if(a.k===5){if(!a.off&&(over||s.t>s.airT))a.off=1e-4;a.on=a.off?0:min(1,a.age*1.6);}
      if(a.k===6){if(!a.off&&over)a.off=1e-4;const b=s.by;if(!a.off){a.p.copy(b&&!s.src?b.wand():s.o);a.dir.copy(b&&!s.src?b.aim:s.d).normalize();a.mid.copy(a.p).addScaledVector(a.dir,a.len*.52);}a.on=a.off?0:min(1,a.age*5);}
      if(!a.off&&a.age>30)a.off=1e-4;if(a.k===3){if(!a.off&&over)a.off=1e-4;a.on=a.off?0:min(1,a.age*3);}
      if(a.off){a.off+=dt*(a.hurry?3:1);if(a.off>(a.k===4?4:a.k===0||a.k===5?3.2:2.2)){this.drop(a);continue;}}{const E=a.k===4?4:a.k===0||a.k===5?3.2:2.2,x=cl((E-a.off)/1.3);a.fd=a.off?x*x*(3-2*x):1;a.s.m.material.uniforms.uFd.value=a.fd;}a.last.copy(a.p);a.due=(a.due||0)+dt;}/* never more than one block in a picture, twenty to thirty times a second each; between two steps the picture moves on with the speed that is known */const w=[...this.L].filter(a=>a.o0==null||a.due>(a.off||a.p.distanceToSquared(this.R.U.uCam.value)>900?.044:.0225)).sort((a,b)=>b.due-a.due);const n=min(w.length,dt>.045?2:1);for(let i=0;i<n;i++){const a=w[i];this.solve(a,min(a.due,.1));a.due=0;}for(const a of this.L)a.s.m.material.uniforms.uLag.value=a.due||0;}
  solve(a,dt){const R=this.R,m=this.sim.uniforms,s=a.s;const o0=a.o0||a.org.clone();if(a.k!==2)this.place(a);m.uO0.value.copy(o0);m.uO.value.copy(a.org);a.o0=(a.o0||v3()).copy(a.org);m.uSz.value.copy(a.sz);m.uDt.value=dt;const A=m.uMv.value;for(let i=0;i<6;i++)A[i].set(0,0,0,0);const y=a.p.y;
    if(a.k===0){A[0].set(a.p.x,y,a.p.z,a.r);A[1].set(a.h,a.v,a.up,0);a.cl.forEach((c,i)=>m.uCl.value[i].set(c.x,c.z));}else if(a.k===1){A[0].set(a.p.x,y,a.p.z,a.r);A[1].set(a.dir.x,a.dir.y,a.dir.z,a.v);}else if(a.k===2){A[0].set(a.p.x,y,a.p.z,a.r);A[1].set(a.vr,.7+a.r*.16,0,0);}else if(a.k===4){A[0].set(a.p.x,y,a.p.z,a.Rr);A[1].set(a.Y,a.vY,a.a,a.G);}else if(a.k===5){A[0].set(a.p.x,y,a.p.z,a.r);A[1].set(a.h,a.v,a.sw,a.up);}else if(a.k===6){A[0].set(a.p.x,y,a.p.z,a.r);A[1].set(a.dir.x,a.dir.y,a.dir.z,a.v);}else{A[0].set(a.p.x,y,a.p.z,a.w);A[1].set(a.dx,a.dz,a.h,a.v);}
    A[2].set(a.on,a.k,a.k===4?a.src:a.k===6?a.len:a.ph,a.k===4?a.fi:0);A[5].w=a.lift;m.uDc.value.copy(a.dc);const fade=a.off?min(1,a.off)*(a.k===4?.8:1.3):0;m.uK.value.set(a.k4.x*(a.off?.3:1),a.k4.y,a.k4.z,fade);const src=s.t[s.i],dst=s.t[s.i=1-s.i];m.tV.value=src.textures[0];m.tD.value=src.textures[1];R.U.uTime.value=this.G.t;R.draw(this.sim,dst);const e=s.m.material.uniforms;e.tV.value=dst.textures[0];e.tD.value=dst.textures[1];if(a.k===0){e.uM0.value.copy(A[0]);e.uM1.value.copy(A[1]);for(let i=0;i<6;i++)e.uCl.value[i].copy(m.uCl.value[i]);}else e.uM0.value.w=0;e.uO.value.copy(a.org);e.uSz.value.copy(a.sz);}
  render(r,cam){const on=this.L.length>0||this.warm;this.q.visible=!!on;if(!on)return;const R=this.R,U=R.U;U.uTr.value.set(R.wb.width,R.wb.height);if(this.L.length>1)for(const a of this.L)a.s.m.renderOrder=-a.p.distanceTo(U.uCam.value);r.setRenderTarget(R.wb);r.setClearColor(0,0);r.clear(true,false,false);r.render(this.sc,cam);this.q.material.uniforms.tW.value=R.wb.texture;}
}
