// The glass between the eye and the duel. Rain beads on it and runs, blood and mud stay until something washes them off, frost grows over it in feathers and
// melts again, fire licks at its rim, poison crawls in from the sides. Nothing here is a picture laid on top: drops bend what lies behind them, ice scatters it,
// blood is lit by it. When the glass is clean, the whole thing costs nothing.
import * as THREE from 'three';
const {min,max,sin,cos,hypot,abs,exp,PI,sqrt,floor,random:R}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),rr=(a,b)=>a+R()*(b-a),lerp=(a,b,t)=>a+(b-a)*t,u=v=>({value:v}),V2=THREE.Vector2,V4=THREE.Vector4;
const DN=320,MN=72;
// ---- the drops: each one a little lens with its own outline
const DV=`precision highp float;layout(location=0) in vec3 position;in vec4 iA,iB;in vec4 iC;uniform float uAsp;out vec2 vU;out vec4 vC;flat out vec4 vB;
void main(){vU=position.xy;vC=iC;vB=iB;vec2 q=position.xy*iA.zw;float c=cos(iB.x),s=sin(iB.x);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);vec2 p=iA.xy+q;gl_Position=vec4(p.x/uAsp*2.-1.,p.y*2.-1.,0.,1.);}`;
const DF=`precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;in vec2 vU;in vec4 vC;flat in vec4 vB;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float k=vB.z,sd=vB.y;vec2 q=vU;float a=atan(q.y,q.x),r=length(q);
 /* k 0: a bead of water, 1: something thrown at the glass that keeps the shape of the blow */
 float w=mix(.10*(n(vec2(cos(a),sin(a))*1.1+sd)-.5),.78*(n(vec2(cos(a),sin(a))*1.9+sd)-.45)+.10*(n(vec2(cos(a),sin(a))*6.+sd)-.5),k);r/=max(.25,1.+w)*.82;
 float e=smoothstep(1.,.86,r);if(e<=0.)discard;float ht=sqrt(max(0.,1.-r*r));vec2 nm=q/max(length(q),1e-3)*r*r*mix(1.,.55+.6*n(q*4.+sd),k);
 float al=e*vB.w;o0=vec4(nm*al,ht*al,al);float body=mix(1.,(.50+.60*n(q*2.3+sd*2.))*(.80+.30*smoothstep(.35,.95,r)),k);o1=vec4(vC.rgb*vC.a*al*body,vC.a*al*body);}`;
// ---- motes close to the lens, far out of focus
const MV=`precision highp float;layout(location=0) in vec3 position;in vec4 iA,iC;uniform float uAsp;uniform highp sampler2D tE;out vec2 vU;out vec4 vC;flat out float vS;void main(){vU=position.xy;vC=iC;vC.rgb*=.18/clamp(texelFetch(tE,ivec2(0),0).r,.06,4.);vS=iA.w;vec2 p=iA.xy+position.xy*iA.z;gl_Position=vec4(p.x/uAsp*2.-1.,p.y*2.-1.,0.,1.);}`;
const MF=`precision highp float;out vec4 o;in vec2 vU;in vec4 vC;flat in float vS;void main(){float a=atan(vU.y,vU.x),r=length(vU)/(1.-.045*cos(a*6.+vS));float d=smoothstep(1.,.90,r);if(d<=0.)discard;float ring=.62+.55*smoothstep(.55,.93,r);o=vec4(vC.rgb*d*ring*abs(vC.a),vC.a<0.?0.:0.);if(vC.a<0.){float al=-vC.a*d;o=vec4(vC.rgb*al,al);}}`;
// ---- everything together
const VF=`out vec4 o;in vec2 vUv;uniform sampler2D tC,tL,tK,tF,tB,tBB,tE;uniform vec2 uFull;uniform vec4 uS0,uS1,uS2,uS3;uniform vec3 uGl;uniform sampler2D tN;
/* noise is looked up, not worked out: two layers drifting through each other */
float fb(vec3 p){vec2 q=p.xy/32.;float a=textureLod(tN,q+vec2(p.z*.0213,p.z*.0137),0.).r+textureLod(tN,q+vec2(.37-p.z*.0171,.61+p.z*.0191),0.).r;return sat((a-1.)*.68+.5);}
float v1n(vec3 p){vec2 q=p.xy/32.;float a=textureLod(tN,q+vec2(p.z*.0313,p.z*.0217),0.).g+textureLod(tN,q+vec2(.29-p.z*.0271,.47+p.z*.0191),0.).g;return sat((a-1.)*.68+.5);}
vec3 sc(vec2 q){vec3 c=textureLod(tC,clamp(q,vec2(.001),vec2(.999)),0.).rgb;return bad(c)?vec3(0.):c;}
float arc(vec2 p,float k,float sd){float t=floor(uTime*17.+sd*7.);float x=p.x*3.2+sd*13.;float y=(v1n(vec3(x,t,sd))-.5)*.115+(v1n(vec3(x*3.1,t,sd+3.))-.5)*.055+(v1n(vec3(x*9.,t,sd+6.))-.5)*.022;float on=smoothstep(.52,.70,v1n(vec3(p.x*.9+sd,t*.31,9.)));float d=abs(p.y-.035-abs(y)*1.25);return on*(exp(-d*520.)*1.6+exp(-d*62.)*.16)*k;}
void main(){float asp=uFull.x/uFull.y;vec2 u=vUv,c=u-.5,of=vec2(0.);float T=uTime;vec2 e4=vec2(min(u.x,1.-u.x)*asp,min(u.y,1.-u.y));float e=min(e4.x,e4.y),cr=length(c*vec2(1.12,1.)); /* e: how far from the rim, cr: how far from the middle */
 float burn=uS0.y,pois=uS0.z,shk=uS0.w,dark=uS1.x,sheet=uS1.y,lid=uS1.z,soot=uS1.w,aura=uS2.x,rush=uS2.y,cold=uS0.x,dz=uS2.z,beat=uS2.w;
 float gl=0.;
 /* a whole sheet of water, tearing open from the top as it runs off */
 float shm=0.;if(sheet>.003){float nx=fb(vec3(u.x*asp*2.6,u.y*.8+T*.9,T*.25)),a=nx+.45*(u.y-1.)+sheet*1.25;shm=smoothstep(.42,.60,a);vec3 q=vec3(u.x*asp*5.,u.y*1.5+T*2.1,T*.4);float h0=fb(q),hx=fb(q+vec3(.18,0,0)),hy=fb(q+vec3(0,.12,0));vec2 g=vec2(hx-h0,hy-h0);of+=g*.25*shm;gl+=shm*pow(sat(.5+g.y*3.6),5.)*.55;float rim=smoothstep(.42,.47,a)*smoothstep(.60,.50,a);gl+=rim*.25;of+=vec2(0.,.012)*rim;}
 if(pois>.003){float w=pois*(.4+.6*smoothstep(.0,.6,cr));of+=vec2(sin(u.y*8.+T*1.7)+.5*sin(u.y*17.-T*2.3),cos(u.x*7.+T*1.3)+.5*cos(u.x*15.+T*1.9))*.0052*w;}
 if(burn>.003){float hz=burn*smoothstep(.42,.0,e);of+=vec2(v1n(vec3(u.x*asp*15.,u.y*9.-T*3.2,T))-.5,v1n(vec3(u.x*asp*15.+7.,u.y*9.-T*3.2,T))-.5)*.013*hz;}
 vec4 L=textureLod(tL,u,0.),K=textureLod(tK,u,0.);if(L.a>.002){vec2 nm=L.xy/max(L.a,.02);of-=nm*vec2(1./asp,1.)*(.055+.05*L.z)*smoothstep(.0,.4,L.a);gl+=L.a*(pow(sat(dot(normalize(vec3(nm,1.05)),normalize(vec3(-.35,-.78,.62)))),22.)*.55+.05*smoothstep(.55,1.,length(nm))*0.);}
 /* ice */
 float ice=0.,ih=0.,it=1.;vec2 ig=vec2(0.);if(cold>.003){vec2 fu=(u-.5)*vec2(min(1.,asp/1.7778),min(1.,1.7778/asp))+.5;vec2 px=vec2(1./1024.,1./576.);vec3 F=textureLod(tF,fu,0.).rgb;ice=smoothstep(.0,.085,cold-F.r-.010*(F.b-.5));float mel=smoothstep(.0,.03,cold-F.r)*smoothstep(.10,.03,cold-F.r);ih=F.g;it=F.r;ig=vec2(textureLod(tF,fu+vec2(px.x,0.),0.).g-textureLod(tF,fu-vec2(px.x,0.),0.).g,textureLod(tF,fu+vec2(0.,px.y),0.).g-textureLod(tF,fu-vec2(0.,px.y),0.).g);of+=ig*.022*ice+(F.b-.5)*.004*ice;of+=vec2(.0,.006)*mel*(F.b-.3);}
 vec2 q=u+of;float ca=shk*.012*(.4+cr)+rush*.010*cr+dz*.006*cr;vec3 s;if(ca>.0004)s=vec3(sc(q+c*ca).r,sc(q).g,sc(q-c*ca).b);else s=sc(q);
 if(dz>.01){vec2 d=vec2(sin(T*1.1),cos(T*.9)*.6)*.022*dz;s=mix(s,(sc(q+d)+sc(q-d))*.5,.55*min(1.,dz));}
 float ex=texelFetch(tE,ivec2(0),0).r;if(bad(ex)||ex<=0.)ex=1.;float g=.18/max(ex,.05); /* g: what mid grey is worth in this light */
 vec3 bl=textureLod(tB,q,0.).rgb,bb=textureLod(tBB,q,0.).rgb;if(bad(bl))bl=vec3(g);if(bad(bb))bb=vec3(g);
 if(shm>0.)s=mix(s,bl,.28*shm);
 if(K.a>.003){vec3 tn=K.rgb/max(K.a,.01);vec3 li=bb*.75+uAmb*1.1+g*.12;float th=sat(K.a*(1.05+.25*L.z));vec3 thr=s*mix(vec3(1.),tn*2.4,th);s=mix(thr,tn*li*1.35,smoothstep(.30,.95,th));gl+=.10*th*pow(sat(L.z),6.);}
 if(ice>0.){float sp=pow(v1n(vec3(u*uFull*.42,floor(T*3.))),18.)*ih;vec3 fr=(bl*.55+bb*.45)*vec3(.90,.98,1.08)*(.72+.55*ih)+uAmb*.75*(.35+.9*ih)+g*vec3(.05,.065,.08)*ih;fr+=max(bl-g*1.5,0.)*sp*6.;fr+=vec3(.7,.85,1.)*g*max(0.,dot(ig,vec2(-.6,.8)))*3.2;s=mix(s,fr,ice*mix(.34,.97,smoothstep(.05,.75,ih+.35*smoothstep(.10,.0,it))));}
 if(pois>.003){float a=smoothstep(.52,.0,e+.22*(fb(vec3(u*vec2(asp,1.)*2.6,T*.10))-.5)-.10*pois);a*=a;vec3 w=vec3(u*vec2(asp,1.)*8.5,T*.05);float wr=fb(w*.6)*1.5;float v1=1.-abs(fb(w+vec3(wr))*2.-1.),v2=1.-abs(v1n(w*2.3+vec3(wr*2.4,0.,wr))*2.-1.);float ve=smoothstep(.93,.995,v1)+.5*smoothstep(.90,.99,v2)*smoothstep(.70,.95,v1);float p=.75+.25*sin(T*2.6+e*9.);s*=mix(vec3(1.),vec3(.50,.80,.34),pois*(.35+.65*a)*.8);s=mix(s,vec3(.05,.085,.02)*(lum(bb)+g*.3),a*pois*.55);s+=vec3(.26,.62,.08)*g*ve*a*pois*.95*p;}
 if(dark>.003){vec2 p=u*vec2(asp,1.)*2.1;float w=fb(vec3(p+T*.05,T*.09)),t=fb(vec3(p*1.7+w*2.6-c*T*.0,T*.13+4.));float a=smoothstep(.62,.0,e*1.25+.62*(1.-t)-.42*dark-.06);s*=1.-.97*a*min(1.,dark*1.3);s+=uGl*g*.10*smoothstep(.35,.62,t)*a*(1.-a)*4.*dark;}
 if(soot>.003){float t=fb(vec3(u*vec2(asp,1.)*4.1,3.)),t2=fb(vec3(u*vec2(asp,1.)*13.,8.));float d=e+.10*(1.-cr)-.46*soot*(t*1.5-.28)+.05*(t2-.5);float a=smoothstep(.11,-.03,d);s*=1.-.90*a;float rim=smoothstep(.016,.0,abs(d-.03))*smoothstep(.42,.70,v1n(vec3(u*vec2(asp,1.)*9.,T*.8)));s+=vec3(1.,.17,.02)*g*rim*1.5*burn;}
 if(burn>.003){float hgt=mix(.10,.25,smoothstep(.50,.0,u.y))*burn*(.7+.6*v1n(vec3(u.x*asp*1.7,T*.5,2.)));vec2 p=vec2(u.x*asp*3.4,u.y*2.3-T*1.35);float f=fb(vec3(p,T*.55)),f2=fb(vec3(p*vec2(2.3,1.9)+f*1.3,T*.9+5.));float d=min(u.y*1.0,e4.x*1.55+.10*u.y);float fl=sat((f*.65+f2*.45)*1.30-d/max(hgt,.01)*.62-.12);fl*=smoothstep(.0,.35,burn);vec3 col=mix(vec3(.9,.10,.012),vec3(1.,.36,.05),smoothstep(.08,.36,fl));col=mix(col,vec3(1.,.66,.22),smoothstep(.34,.62,fl));s=mix(s,s*.55,smoothstep(.0,.25,fl)*.6);s+=col*g*smoothstep(.02,.70,fl)*3.0;s+=vec3(1.,.32,.07)*g*.55*burn*smoothstep(.55,.0,d);}
 if(aura>.003){float r=smoothstep(.40,.0,e);vec2 p=vec2(u.x*asp*7.,u.y*1.3-T*.55);float st=pow(v1n(vec3(p,T*.2)),3.)*1.6+.35;s+=uGl*g*aura*r*r*st*2.3;}
 if(shk>.003){float a=arc(vec2(u.x*asp,u.y),shk,1.)+arc(vec2(u.x*asp+3.,1.-u.y),shk,2.)+arc(vec2(u.y+7.,u.x*asp),shk,3.)+arc(vec2(u.y+11.,(1.-u.x)*asp),shk,4.);s+=vec3(.42,.62,1.)*g*a*26.;s+=vec3(.30,.42,.9)*g*.5*shk*smoothstep(.45,.0,e)*step(.5,v1n(vec3(floor(T*21.),1.,2.)));}
 if(beat>.003){float a=smoothstep(.24,.72,cr);s=mix(s,vec3(lum(s))*vec3(1.,.30,.26),a*beat*.75);s*=1.-.45*a*beat;}
 s+=gl*(bb*.9+g*.16);
 if(lid>.002){float op=1.-lid,cv=op*.62*(1.-.95*c.x*c.x),d=abs(c.y+.02),a=smoothstep(cv-.075*op-.01,cv+.03,d);s=mix(s,bl,smoothstep(.25,.9,lid)*.8);s*=1.-a*vec3(.985,.995,1.);}
 if(bad(s))s=vec3(0.);o=vec4(max(s,0.),1.);}`;
// ---- a real lens is sharp at one distance only: used when the camera is a film camera
const BF=`out vec4 o;in vec2 vUv;uniform sampler2D tC,g2;uniform vec2 uFull;uniform vec4 uDf;
float coc(float z){if(z<=0.)z=300.;return clamp((1./uDf.x-1./z)*uDf.y,-1.,1.);}
void main(){float z0=texelFetch(g2,ivec2(gl_FragCoord.xy),0).a,c0=coc(z0);vec3 a=textureLod(tC,vUv,0.).rgb;float w=1.;vec2 px=uDf.z/uFull*uFull.y;float j=bn(gl_FragCoord.xy,5).x*6.2832;for(int i=1;i<44;i++){float r=sqrt(float(i)/43.),t=float(i)*2.39996+j;vec2 q=vUv+vec2(cos(t),sin(t))*r*px;float z=texelFetch(g2,ivec2(clamp(q,vec2(0.),vec2(.999))*uFull),0).a,c=coc(z);float b=abs(c);if(c>c0)b=min(b,abs(c0)*2.);float k=smoothstep(r-.06,r+.06,b);vec3 s=textureLod(tC,q,0.).rgb;if(bad(s))s=vec3(0.);s=min(s,vec3(60.));k*=1.+min(lum(s)*.35,3.);a+=s*k;w+=k;}o=vec4(a/w,1.);}`;
const KIND={water:[0,0,0,0,0],blood:[.150,.004,.005,.93,1],mud:[.085,.062,.040,.96,1],dust:[.20,.17,.13,.55,1],soot:[.012,.011,.010,.95,1],slime:[.075,.150,.018,.80,1],ink:[.012,.006,.022,.95,1]};
export class Visor{
  constructor(R){this.R=R;this.D=[];this.M=[];this.s={cold:0,burn:0,pois:0,shk:0,dark:0,sheet:0,lid:0,soot:0,aura:0,rush:0,dz:0,beat:0};this.gl=[1,.8,.4];this.t=0;this.df=0;this.on=false;this.mt=0;this.rt=0;
    const inst=(n,at,vs,fs,loc,mrt)=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);for(const a of at)g.setAttribute(a,new THREE.InstancedBufferAttribute(new Float32Array(n*4),4).setUsage(THREE.DynamicDrawUsage));g.instanceCount=0;const m=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:fs,uniforms:{uAsp:u(1.7),...loc},transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});const o=new THREE.Mesh(g,m);o.frustumCulled=false;const S=new THREE.Scene();S.add(o);return{g,m,S,o};};
    this.dr=inst(DN,['iA','iB','iC'],DV,DF,{});this.mo=inst(MN,['iA','iC'],MV,MF,{tE:u(null)});
    R.P.glass=R.pass(VF,{tC:u(null),tL:u(null),tK:u(null),tB:u(null),tBB:u(null),tE:u(null),uS0:u(new V4()),uS1:u(new V4()),uS2:u(new V4()),uS3:u(new V4()),uGl:u(new THREE.Vector3(1,.8,.4))});R.P.lens=R.pass(BF,{tC:u(null),uDf:u(new V4(3,1,.012,0))});R.visor=this;}
  clean(){this.D.length=0;this.M.length=0;for(const k in this.s)this.s[k]=0;}
  // ---- things that reach the glass. at: where on it (0..1), n: how many, s: how large
  hit(kind,n,s=1,at=null,spread=.5){if(!KIND[kind])return;const A=this.asp||1.7;for(let i=0;i<n;i++){if(this.D.length>=DN)this.D.splice(0,8);const a=R()*6.283,q=spread*sqrt(R()),x=(at?at[0]:.5)*A+cos(a)*q*A*.62,y=(at?at[1]:.5)+sin(a)*q*.62,k=KIND[kind],w=kind==='water',r=(w?.004+.017*R()**3:.0028+.026*R()**3.4)*s;if(x<-.05||x>A+.05||y<-.05||y>1.05)continue;const dx=x/A-.5,dy=y-.5;this.D.push({x,y,r,k,w,sd:R()*99,t:0,v:0,a:w?0:Math.atan2(dy,dx*A)-PI/2,st:w?1:1+R()*2.6*min(1,hypot(dx,dy)*2),T:w?rr(5,13):rr(7,16),d:0,wob:R()*9,on:0});}}
  mote(kind,x,y){if(this.M.length>=MN)return;const A=this.asp||1.7,E=kind==='ember';this.M.push({kind,x:x*A,y,z:rr(.012,.050)*(kind==='snow'?.8:1),vx:rr(-.05,.05),vy:E?rr(.10,.34):kind==='snow'?-rr(.10,.26):-rr(.02,.08),t:0,T:rr(1.6,3.6),sd:R()*9});}
  // ---- time passes on it
  step(dt,o){/* o: rain, wind[x,y], roll, blast, warm */const D=this.D,A=this.asp=this.R.W/this.R.H,gx=-sin(o.roll||0),gy=-cos(o.roll||0);this.t+=dt;
    if(o.rain>0){this.rt+=dt*o.rain*26;while(this.rt>1){this.rt--;this.hit('water',1,R()<.14?1.3:.85,null,1.15);}}
    for(let i=D.length-1;i>=0;i--){const d=D[i];d.t+=dt;d.on=min(1,d.on+dt*22);
      if(d.w){/* small beads hold on by themselves, large ones let go, and take with them whatever is in their way */const heavy=max(0,d.r-.0088);d.wob+=dt*rr(.4,2.4);const go=heavy>0?(sin(d.wob)*.5+.62)*heavy*46*(1+(o.shake||0)*3):0;d.v+=(go-d.v)*min(1,dt*(go>d.v?2.2:6));const s=d.v*dt;d.x+=(gx*s+sin(d.y*41+d.sd)*s*.22)+(o.wind?.[0]||0)*dt*d.r*9;d.y+=gy*s;if(o.blast>.01){const ax=d.x-A/2,ay=d.y-.5,l=hypot(ax,ay)||1;d.x+=ax/l*o.blast*dt*7*(.3+d.r*40);d.y+=ay/l*o.blast*dt*7*(.3+d.r*40);}
        d.d+=s;if(d.d>.020&&d.v>.05){d.d=0;d.r*=.965;if(D.length<DN)D.push({x:d.x+rr(-.0015,.0015),y:d.y+d.r*1.5,r:d.r*rr(.16,.34),k:d.k,w:true,sd:R()*99,t:0,v:0,a:0,st:1,T:rr(1.6,4),d:0,wob:R()*9,on:1});}
        if(d.v>.03)for(let j=D.length-1;j>=0;j--){const e=D[j];if(e===d||e.gone)continue;const q=hypot(e.x-d.x,e.y-d.y);if(q<d.r+e.r*.7){if(e.w){if(e.r<d.r){d.r=min(.030,(d.r**3+e.r**3*.8)**(1/3));e.gone=1;}}else{e.T-=dt*7;}}}
        if(d.t>d.T*(d.v>.03?3:1))d.r-=dt*(.0035+(o.warm||0)*.02);if(d.r<.0011||d.y<-.05)d.gone=1;
      }else{/* what is thick runs a little while it is fresh, then dries where it is */const run=max(0,d.r-.012)*exp(-d.t*.9)*2.4;d.y+=gy*run*dt;d.x+=gx*run*dt;d.st+=run*dt*28;if(o.rain>.05)d.T-=dt*o.rain*1.6;if(d.t>d.T){d.fade=(d.fade??1)-dt*.45;if(d.fade<=0)d.gone=1;}}}
    for(let i=D.length-1;i>=0;i--)if(D[i].gone)D.splice(i,1);
    for(let i=this.M.length-1;i>=0;i--){const m=this.M[i];m.t+=dt;m.vx+=rr(-1,1)*dt*.5+(o.wind?.[0]||0)*dt*.25;m.x+=m.vx*dt;m.y+=m.vy*dt;if(m.t>m.T||m.y<-.1||m.y>1.1)this.M.splice(i,1);}}
  // ---- the pictures
  size(){const w=min(1400,Math.round(this.R.W*.75)),h=Math.round(w*this.R.H/this.R.W);if(this.tg&&this.tg.width===w&&this.tg.height===h)return;this.tg?.dispose();this.tg=this.R.T(w,h,undefined,undefined,2,true);}
  busy(){const s=this.s;if(this.D.length)return true;for(const k in s)if(s[k]>.004)return true;return false;}
  draw(src,bl){const R=this.R,r=R.r,U=R.P.glass.uniforms,s=this.s;let out=src;
    if(this.df>.02){const l=R.P.lens.uniforms;l.tC.value=out;R.draw(R.P.lens,R.gA);out=R.gA.texture;}
    if(this.busy()&&R.U.tF.value){this.size();const D=this.D,{g,m,S}=this.dr,A=g.attributes.iA.array,B=g.attributes.iB.array,C=g.attributes.iC.array;const n=min(DN,D.length);/* thick things first, water over them */let i=0;for(const w of[0,1])for(const d of D){if(!!w!==d.w||i>=DN)continue;const f=d.fade??1,k=d.k,sq=d.w?1+min(1.1,d.v*3.2):d.st,rs=d.r*(d.w?1:.6+.4*d.on);A.set([d.x,d.y,rs/(d.w?1:1),rs*sq],i*4);B.set([d.a,d.sd,k[4],d.on*f],i*4);C.set([k[0],k[1],k[2],k[3]],i*4);i++;}g.instanceCount=i;for(const a of['iA','iB','iC']){g.attributes[a].clearUpdateRanges();g.attributes[a].addUpdateRange(0,i*4);g.attributes[a].needsUpdate=true;}m.uniforms.uAsp.value=this.asp||1.7;r.setRenderTarget(this.tg);r.setClearColor(0,0);r.clear(true,false,false);if(i)r.render(S,R.fsC);
      U.tC.value=out;U.tL.value=this.tg.textures[0];U.tK.value=this.tg.textures[1];U.tB.value=bl[1].texture;U.tBB.value=bl[4].texture;U.tE.value=R.expT[(R.frame-1)&1].texture;U.uS0.value.set(s.cold,s.burn,s.pois,s.shk);U.uS1.value.set(s.dark,s.sheet,s.lid,s.soot);U.uS2.value.set(s.aura,s.rush,s.dz,s.beat);U.uGl.value.set(...this.gl);const t=out===R.gA.texture?R.gB:R.gA;R.draw(R.P.glass,t);out=t.texture;this.last=t;}
    if(this.M.length){if(out===src){/* the motes need a picture they may be drawn on */const l=R.P.lens.uniforms,z=l.uDf.value.z;l.uDf.value.z=0;l.tC.value=out;R.draw(R.P.lens,R.gA);l.uDf.value.z=z;out=R.gA.texture;}const t=out===R.gA.texture?R.gA:R.gB,{g,m,S}=this.mo,A=g.attributes.iA.array,C=g.attributes.iC.array;let i=0;m.uniforms.tE.value=R.expT[(R.frame-1)&1].texture;const gr=1;for(const e of this.M){const f=min(1,e.t*4)*min(1,(e.T-e.t)*1.6);A.set([e.x,e.y,e.z,e.sd],i*4);if(e.kind==='ember'){const k=f*(6+4*sin(e.t*9+e.sd));C.set([1*k,.34*k,.06*k,.9],i*4);}else if(e.kind==='snow')C.set([gr*1.5,gr*1.6,gr*1.75,-.34*f],i*4);else if(e.kind==='ash')C.set([gr*.12,gr*.115,gr*.11,-.42*f],i*4);else C.set([gr*1.1,gr*.95,gr*.75,-.20*f],i*4);i++;}g.instanceCount=i;for(const a of['iA','iC'])g.attributes[a].needsUpdate=true;m.uniforms.uAsp.value=this.asp||1.7;r.setRenderTarget(t);const ac=r.autoClear;r.render(S,R.fsC);r.autoClear=ac;}
    return out;}
  // for the loading screen: everything built once, one after another
  parts(){return[[this.dr.o,this.dr.S],[this.mo.o,this.mo.S]];}
}
