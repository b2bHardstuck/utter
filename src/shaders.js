// GLSL for the hybrid renderer: raster G-buffer + ray-traced light through a live voxel copy of the arena.
export const NL = 24, GRID = [336, 64, 336], VS = .25, ORG = [-42, -3, -42];
// how much of the world is held in voxels: 84 metres for an ordinary ruin, 128 for the huge ones and for two islands
export const setGrid=n=>{if(GRID[0]===n)return false;GRID[0]=GRID[2]=n;ORG[0]=ORG[2]=-n*VS/2;return true;};

export const COMMON = /* glsl */`
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray;
#define PI 3.14159265
// tested on the bits: drivers are free to optimise isnan() away
bool bad(float x){return (floatBitsToUint(x)&0x7f800000u)==0x7f800000u;} bool bad(vec3 v){return bad(v.x)||bad(v.y)||bad(v.z);} bool bad(vec4 v){return bad(v.xyz)||bad(v.w);}
#define NL ${NL}
uniform float uTime, uFlash; uniform int uFrame; uniform vec4 uWind,uDrift; uniform vec3 uFogC; uniform float uVeil,uBank;
uniform mat4 uInvVP, uVP, uPrevVP; uniform vec3 uCam, uCamF; uniform vec2 uRes;
uniform vec4 uLP[NL], uLC[NL]; uniform int uN;
uniform vec3 uSunD, uSunC; uniform sampler2D uSky, uBlue; uniform mat4 uShM; uniform highp sampler2DShadow uShadow;
uniform vec3 uGR,uOG; uniform sampler3D uVox, uCoarse, uState; uniform vec4 uCap[4]; uniform vec4 uHole[2]; uniform vec4 uSkyT; uniform vec3 uAmb; uniform float uSpan; uniform vec3 uStone; uniform vec4 uSoil; uniform float uMoss; uniform float uSkyR,uStar,uDisc,uCloud,uFall,uSnow;
float sat(float x){return clamp(x,0.,1.);} vec3 sat3(vec3 x){return clamp(x,0.,1.);} float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
vec3 octD(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.x+=n.x>=0.?-t:t;n.y+=n.y>=0.?-t:t;return normalize(n);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
#ifdef MOB
/* a phone reads its noise from a block of 32 x 32 x 32 numbers; the same smooth steps between them */
uniform sampler3D uN3;
float vn(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uN3,(i+f+.5)/32.,0.).r;}
float fbm3(vec3 p){return vn(p)*.62+vn(p*2.03+3.1)*.38;}
#define SH_N 4
#define NK_N 5
#define VU_N 3
#define CT_N 4
#define VL_N 8
#define MB_N 5
#define LS_N 3
#define SHP 1.35
#else
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){return vn(p)*.55+vn(p*2.03+3.1)*.28+vn(p*4.1+7.7)*.17;}
#define SH_N 10
#define NK_N 9
#define VU_N 7
#define CT_N 7
#define VL_N 16
#define MB_N 9
#define LS_N NL
#define SHP 1.
#endif
vec4 bn(vec2 px,int k){return fract(texelFetch(uBlue,ivec2(mod(px+vec2(k*37,k*59),128.)),0)+float(uFrame%64+k*17)*.61803399);}
vec3 sky(vec3 d){float u=atan(d.x,-d.z)/(2.*PI)+.62+uSkyR;float v=acos(clamp(d.y,-1.,1.))/PI;v=min(v,.5)*2.*(256./300.);vec4 s=textureLod(uSky,vec2(fract(u),v),0.);vec3 c=s.rgb*s.a;c=c*c*24.;
 c=mix(vec3(lum(c)),c,uSkyT.w); float zu=sqrt(sat(d.y)); c=mix(mix(vec3(1.25,1.22,1.18),vec3(.22,.38,.78),zu)*(.75+.5*sat(dot(d,uSunD))),c,mix(.34,1.,sat(uCloud))); c*=uSkyT.rgb; c=min(c,vec3(7.));
 float hz=smoothstep(.0,-.22,d.y); c=mix(c,uAmb*.75,hz); return c+uFlash*vec3(.55,.65,.95)*(.35+.65*sat(d.y));}
float holeOcc(vec3 p){float o=1.;vec3 r=p-uCam;float l=length(r);r/=l;for(int i=0;i<2;i++)if(uHole[i].w>0.){vec3 c=uHole[i].xyz-uCam;float t=dot(c,r);float b=length(c-r*t);if(l>t)o*=smoothstep(uHole[i].w*.97,uHole[i].w*1.05,b);}return o;}
vec3 skyL(vec3 d){return min(sky(d),vec3(2.2));}
/* the haze between the eye and something that glows or drifts at depth z: it is dimmed by it, and the lit haze lies over it. zs: how deep the solid picture is there */
uniform sampler2D uVl; vec4 mist(vec4 o,float z,float zs,vec2 uv){ vec4 v=textureLod(uVl,uv,0.); if(v.a>=.995||bad(v))return o; zs=zs<=0.||zs>70.?70.:zs; float ts=max(v.a,.004),t=pow(ts,clamp(z/zs,0.,1.)); return vec4(o.rgb*t+v.rgb*(1.-t)/max(1.-ts,.02)*o.a,o.a); }
`;
export const TRACE = /* glsl */`
#define GR uGR
#define OG uOG
const float VS=${VS};
int vox(ivec3 c){return int(texelFetch(uVox,c,0).r*255.+.5);}
#ifdef LITE
// a handful of samples along the ray: rougher, but quick to build and quick to run on anything
bool trace(vec3 o,vec3 d,float tm,int mx,out float t,out vec3 n,out int id){ n=-d; id=0; t=.30; float k=tm<8.?1.22:1.42; for(int i=0;i<mx/6;i++){ if(t>=tm)return false; ivec3 c=ivec3(floor((o+d*t-OG)/VS)); if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(GR))))return false; id=vox(c); if(id>0)return true; t=t*k+.08; } return false; }
#endif
float capHit(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float r){vec3 ba=pb-pa,oa=ro-pa;float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);float a=baba-bard*bard,b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-r*r*baba,h=b*b-a*c;if(h>=0.){float t=(-b-sqrt(h))/a;float y=baoa+t*bard;if(y>0.&&y<baba)return t;vec3 oc=y<=0.?oa:ro-pb;b=dot(rd,oc);c=dot(oc,oc)-r*r;h=b*b-c;if(h>0.)return -b-sqrt(h);}return -1.;}
bool caps(vec3 o,vec3 d,float tm){for(int i=0;i<2;i++){if(uCap[i*2].w>0.){float t=capHit(o,d,uCap[i*2].xyz,uCap[i*2+1].xyz,uCap[i*2].w);if(t>.05&&t<tm)return true;}}return false;}
vec3 pal(int i){return i==1?vec3(.33,.32,.295):i==2?vec3(.15,.125,.095):i==3?vec3(.13,.15,.07):i==4?vec3(.15,.10,.06):i==5?vec3(.5,.62,.68):vec3(.2);}
float sunVis(vec3 p){vec4 s=uShM*vec4(p,1.);if(any(greaterThan(abs(s.xyz-.5),vec3(.5))))return 1.;return textureLod(uShadow,vec3(s.xy,s.z-.0012),0.);}
`;
// ---------- fullscreen vertex
export const FSV = `out vec2 vUv; void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;

// ---------- the sea (ocean.js works it out, here it only gets its shape and its light)
export const SEAW = `uniform float uSeaY; uniform vec4 uWind; uniform sampler2D uOa0,uOa1,uRip,uShore; uniform vec3 uGR;
`;
// ---------- G-buffer surfaces
export const GV = /* glsl */`
${'#include <common>\n#include <skinning_pars_vertex>'}
#define sat01(x) clamp(x,0.,1.)
uniform float uTime2;
#ifdef SEA
${SEAW}
#else
uniform vec4 uWind;
#endif
uniform float uE; uniform int uMat; uniform vec4 uWave,uWaveB; uniform float uWob;
#ifdef USE_SKINNING
uniform vec4 uSw,uSz;
#endif
#ifdef GRASS
uniform vec4 uCap[4];
#endif
#ifdef INST
in vec4 aInst;
#endif
#ifdef ARM
uniform vec4 uArm; vec3 qr(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
#endif
#ifdef EXTRA
in vec2 aEx;
#endif
#ifdef VCOL
in vec4 aCol;
#endif
#ifdef SHARD /* aSc: the middle of the piece, aSb: its bone, two numbers of its own, on a break or not. uSh0: the heart, how much light is inside. uSh1: apart, drawn in, seconds since it burst */
in vec3 aSc; in vec4 aSb; uniform vec4 uSh0,uSh1,uSh2; out vec2 vSh; out float vEg; vec3 rod(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
#endif
#ifdef GRASS
float hg(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hg(i),hg(i+vec3(1,0,0)),f.x),mix(hg(i+vec3(0,1,0)),hg(i+vec3(1,1,0)),f.x),f.y),mix(mix(hg(i+vec3(0,0,1)),hg(i+vec3(1,0,1)),f.x),mix(hg(i+vec3(0,1,1)),hg(i+vec3(1,1,1)),f.x),f.y),f.z);}
in vec3 aSd; uniform sampler2D uMarks; uniform float uMk; uniform vec4 uGust[2];
#endif
out vec3 vL,vNo,vW,vN; out vec4 vI; out vec2 vEx; flat out mat3 vR; flat out float vSc;
void main(){ vec3 tp=position*uE,nn=normal; vec3 sc=vec3(1.); mat4 M=modelMatrix;
#ifdef USE_INSTANCING
 M=modelMatrix*instanceMatrix;
#endif
 vI=vec4(0); vEx=vec2(0);
#ifdef INST
 vI=aInst;
#endif
#ifdef EXTRA
 vEx=aEx;
#endif
#ifdef VCOL
 vEx=aCol.rg; vI.xy=aCol.ba;
#endif
#ifdef ARM /* wrist: the hand follows the wand, the forearm keeps pointing at the elbow */
 { float k=smoothstep(.05,.135,position.z); vec4 q=normalize(mix(vec4(0,0,0,1),uArm,k)); vec3 a=position-vec3(0,0,.085); a.z+=max(0.,position.z-.30)*1.1; a.xy*=1.+.35*smoothstep(.2,.5,position.z); tp=qr(q,a)+vec3(0,0,.085); nn=qr(q,nn); }
#endif
#ifdef USE_SKINNING
 { vec3 objectNormal=normal; 
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 vec3 transformed=tp;
 #include <skinning_vertex>
 nn=objectNormal; vL=position; tp=transformed; }
#endif
 sc=vec3(length(M[0].xyz),length(M[1].xyz),length(M[2].xyz)); mat3 R=mat3(M[0].xyz/sc.x,M[1].xyz/sc.y,M[2].xyz/sc.z); vSc=sc.x;
#ifndef USE_SKINNING
 vL=tp*sc;
#endif
#ifdef ARM
 vL=position*sc;
#endif
#ifdef BANNER
 float k=sat01(-tp.y/3.8); float wk=.55+1.5*uWind.z,wt=uWind.w*.95; tp.z+=k*(sin(wt*1.7+tp.y*1.9+M[3].x)*.16+sin(wt*3.1+tp.y*3.7+tp.x*2.)*.06)*wk+k*k*uWind.z*.55*dot(normalize(M[2].xz),uWind.xy); tp.x+=k*sin(uTime2*1.1+M[3].z)*.08;
#endif
#ifdef CREATURE
 { float f=uWob*sin(uTime2*uWave.x+position.x*uWave.y*sign(position.x)-position.z*uWave.z); tp.y+=f*abs(position.x)*uWave.w*uE; tp.x+=uWob*uWaveB.x*sin(uTime2*uWaveB.y+position.z*uWaveB.z)*uE*smoothstep(-.5,.5,-position.z+.1); float lg=smoothstep(-.02,-.42,position.y); tp.z+=uWaveB.w*lg*sin(uTime2*uWaveB.y+(position.z>0.?2.6:0.)+(position.x>0.?3.14:0.))*uE; tp.y+=uWaveB.w*lg*.35*max(0.,cos(uTime2*uWaveB.y+(position.z>0.?2.6:0.)+(position.x>0.?3.14:0.)))*uE; }
#endif
 vec4 w=M*vec4(tp,1.); vNo=nn;
#ifdef SEA /* a disc that goes where the eye goes; the waves stay where they are */
 { vec2 p=position.xz+cameraPosition.xz; float l=length(position.xz),E=uGR.x*.25,ld=clamp(log2(max(l,.5)*.056/.32),0.,6.); vec2 u=p/E+.5; float in_=step(max(abs(u.x-.5),abs(u.y-.5)),.498),q=in_>.5?textureLod(uShore,u,0.).r*16.:16.;
  vec3 a=textureLod(uOa0,p/83.,ld).xyz*mix(.22,1.,smoothstep(0.,9.,q))+textureLod(uOa1,p/11.3,ld+1.).xyz*mix(.35,1.,smoothstep(0.,4.,q))*(1.-smoothstep(12.,40.,l)); a*=1.-smoothstep(70.,190.,l); float rk=min(.022*l,1.2)/E,r=in_*(textureLod(uRip,u,0.).r*2.+textureLod(uRip,u+vec2(rk,0.),0.).r+textureLod(uRip,u-vec2(rk,0.),0.).r+textureLod(uRip,u+vec2(0.,rk),0.).r+textureLod(uRip,u-vec2(0.,rk),0.).r)/6.*(1.-smoothstep(30.,75.,l)); w.xyz=vec3(p.x+a.x,uSeaY+a.y+r,p.y+a.z); vL=vec3(p.x,a.y+r,p.y); }
#endif
#if defined(USE_SKINNING)&&defined(VCOL) /* skirts, cape and sleeves hang behind the body that carries them */
 { float id=floor(aCol.r*16.+.5); if(id<1.5||abs(id-9.)<.5){ float y=position.y,ax=abs(position.x),h=smoothstep(1.02,.08,y)*step(ax,.5); h=max(h,smoothstep(1.42,.35,y)*smoothstep(-.10,-.19,position.z)*.8); h=max(h,smoothstep(1.42,1.20,y)*smoothstep(.26,.34,ax)*.45); h*=h; float a=position.x*8.+position.z*10.,f=sin(a*1.3-uTime2*7.3+y*5.)*.6+sin(a*2.9+uTime2*11.1+y*9.)*.4; w.xyz+=vec3(uSw.x,uSw.y*1.1,uSw.z)*h+normalize(nn)*h*(uSw.y*.55+f*.030*min(uSw.w,2.2)); } }
 if(uSz.w>.01&&uSz.w!=1.)w.xyz=uSz.xyz+(w.xyz-uSz.xyz)*uSz.w; /* a mage made small or great, from the feet up */
#ifdef SHARD
 { mat4 bn=getBoneMatrix(aSb.x); vec3 c=(M*(bindMatrixInverse*(bn*(bindMatrix*vec4(aSc*uE,1.))))).xyz; if(uSz.w>.01&&uSz.w!=1.)c=uSz.xyz+(c-uSz.xyz)*uSz.w; vec3 d=w.xyz-c,ax=normalize(vec3(aSb.y,aSb.z,fract(aSb.y*7.31+aSb.z*3.7))-.5+1e-3),ou=normalize(c-uSh0.xyz+ax*.12);
   float sp=uSh1.x,k=clamp(uSh1.y*1.45-aSb.z*.45,0.,1.),fl=uSh1.z; k=k*k*k; float an=sp*(aSb.y-.5)*1.5+k*(3.+7.*aSb.y)+fl*(4.+9.*aSb.y);
   d=rod(d,ax,an); nn=rod(nn,ax,an); c+=ou*sp*(.07+.24*aSb.y); vec3 q=rod(c-uSh0.xyz,vec3(0,1,0),k*2.6)*(1.-k*.97); d*=1.-.72*k; c=uSh0.xyz+q;
   if(fl>0.){ vec3 v=normalize(ax*1.1+ou*.5+vec3(0,.42,0))*(5.+17.*aSb.z*aSb.z)*uSh2.y; /* uSh2: how they fall, how hard they fly, round and round, how they rise. uSh1.w: the ground */ vec3 o=v*(1.-exp(-1.7*fl))/1.7; o=rod(o,vec3(0,1,0),uSh2.z*(1.-exp(-fl*1.2))*(.6+.8*aSb.y)); float kp=1.-clamp(uSh1.y*3.,0.,1.); c=mix(uSh0.xyz,c,kp)+o*mix(1.,.75,kp)+vec3(0,(uSh2.w*(.5+aSb.y)-uSh2.x)*fl*fl,0); float ly=uSh1.w+.03+.05*aSb.y; c.y=max(c.y,ly); d=d*mix(1./.28*(.34+.45*aSb.y),1.,kp)*(1.-smoothstep(.55,1.5+.6*aSb.y,fl*mix(1.,.72,step(4.,uSh2.x)))); }
   w.xyz=c+d; vEg=aSb.w; vSh=vec2(uSh0.w,uSh0.w*(.26*sp+2.0*k+(fl>0.?mix(.55,2.3,clamp(uSh1.y*3.,0.,1.))*exp(-fl*1.5):0.))); }
#endif
#endif
#ifdef GRASS /* bends in gusts that travel over the field, away from feet and blasts, and stays down where it was trodden or burnt */
 { float cls=floor(vEx.y*8.),t=vEx.x*vEx.x,hv=length(aSd); vec3 rt=M[3].xyz; float far=length(cameraPosition-w.xyz); w.xyz+=R*(aSd*sc.x)*(hv>0.&&cls!=3.?max(1.,far*.00105/(hv*sc.x)):1.);
  vec4 mk=textureLod(uMarks,w.xz/(2.*uMk)+.5,0.); if(cls!=2.){ float gone=mk.b,fl=mk.g*(1.-gone); float h=w.y-rt.y; vec2 lay=vec2(sin(aInst.x*40.+rt.x*3.),cos(aInst.x*40.+rt.z*3.)); w.xz+=lay*fl*h*.85; w.y=rt.y+h*(1.-.84*fl)*(1.-.93*gone); w.xz=mix(w.xz,rt.xz+(w.xz-rt.xz)*.6,gone); vI.z=max(gone*1.1,0.); vI.w=fl; }
  float gu=sin(dot(rt.xz,uWind.xy)*.42-uWind.w*1.15+vn(vec3(rt.xz*.16,uWind.w*.10))*5.)*.5+.5; gu=gu*gu*(3.-2.*gu)*(.45+.75*vn(vec3(rt.xz*.09+uWind.xy*-uWind.w*.12,5.)));float ht=cls==2.?.35:sc.y*(1.-.8*max(vI.w,vI.z)); w.xz+=uWind.xy*t*ht*(uWind.z*(.10+.40*gu)+(.010+.022*uWind.z)*sin(uWind.w*1.9+aInst.x*6.3+vEx.y*37.+rt.x*.7)); w.y-=t*ht*uWind.z*gu*.10;
  if(cls!=2.){ for(int i=0;i<3;i+=2){ vec2 d=w.xz-uCap[i].xz; float l=length(d)+.001,k=smoothstep(.75,.15,l)*step(.01,uCap[i].w)*smoothstep(1.6,.4,abs(uCap[i].y-.35-w.y)); w.xz+=d/l*k*t*.30; w.y-=k*t*.22*sc.y; } }
  for(int i=0;i<2;i++){ vec2 d=w.xz-uGust[i].xy; float l=length(d)+.01,a=uTime2-uGust[i].z,q=l-a*16.; if(a<2.2&&uGust[i].w>0.){ float k=uGust[i].w*exp(-a*1.9)*smoothstep(3.,-1.,q)*exp(-l*.10)*(cls==2.?.10:.42); w.xz+=d/l*k*t*ht*1.5*(1.+.35*sin(a*8.-l*1.1)); w.y-=k*t*ht*.6; } } }
#endif
#ifdef ARM
 vNo=normal;
#endif
#ifdef USE_SKINNING
 vNo=normal;
#endif
 vR=R; vN=normalize(R*(nn/sc)); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }
`;
export const GF = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
#ifndef MATID
uniform int uMat;
#define MATID 0
#else
#define uMat MATID
#endif
#ifdef SEA
uniform float uSeaY; uniform sampler2D uShore,tN,uOa0,uOa1,uOg0,uOg1,uRip; float sfb(vec2 p,float t){return (texture(tN,p/32.+vec2(t*.021,t*.014)).r+texture(tN,p/32.+vec2(.37-t*.017,.61+t*.019)).r-1.)*.68+.5;}
#else
uniform float uSeaY;
#endif
uniform sampler2DArray uA,uNr; uniform sampler2D uMarks; uniform float uMk; uniform vec4 uDam,uDam2; uniform float uVM,uRain,uE1,uFoot,uChg,uDis;
uniform vec3 cA,cB,cE; uniform vec4 pM,pS,pD; // pM: texLayer, scale, rough, metal | pS: crack, fresnelGlow, flow, noiseMix | pD: dissolve, glowMul, alphaish, pattern
in vec3 vL,vNo,vW,vN; in vec4 vI; in vec2 vEx; flat in mat3 vR; flat in float vSc; uniform int uWd;
#ifdef SHARD
in vec2 vSh; in float vEg;
#endif
#if MATID==8
uniform float uSd;
#endif
struct S{vec3 c;float h;vec3 n;float r;};
#if MATID==0||MATID==1
uniform vec4 uFr[6],uFq[6]; uniform vec3 uFc[6]; uniform int uFn; uniform highp sampler2D uFt;
/* the way stone breaks under a blow: plates, small in the middle and wide outside. x: how far from the next crack, yz: the way to it, w: which plate */
vec4 plates(vec2 q,float sd){ float r=length(q); vec2 g=vec2(atan(q.y,q.x)/6.28318*11.,log(r+.07)*2.5+sd),ip=floor(g),fp=g-ip,c1=vec2(0),c2=vec2(0),id=vec2(0); float f1=9.,f2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 b=vec2(x,y),ci=vec2(mod(ip.x+b.x,11.),ip.y+b.y),h=fract(sin(vec2(dot(ci,vec2(127.1,311.7)),dot(ci,vec2(269.5,183.3)))+sd)*4375.85),k=b+.12+.76*h-fp; float e=length(k); if(e<f1){f2=f1;c2=c1;f1=e;c1=k;id=ci;}else if(e<f2){f2=e;c2=k;} } vec2 u=normalize(c2-c1+1e-4),o=q/max(r,1e-3); return vec4((f2-f1)*.5*max(r,.05)*.571,vec2(-o.y,o.x)*u.x+o*u.y,h31(vec3(id,sd))); }
/* a boot from below, in metres: ball, waist and heel. The outer side is +x */
float sole(vec2 p){ float a=(length((p-vec2(.003,.060))/vec2(.047+.010*smoothstep(.10,.0,p.y),.086))-1.)*.047,b=(length((p-vec2(-.003,-.100))/vec2(.035,.043))-1.)*.035,c=length(vec2(p.x-.004,p.y-clamp(p.y,-.085,.03)))-.026; return min(min(a,b),c); }
vec2 tread(vec2 p){ float d=sole(p),in_=smoothstep(.004,-.009,d),wa=smoothstep(-.012,-.030,p.y)*smoothstep(-.066,-.050,p.y),lug=smoothstep(.16,.30,abs(fract((p.y-p.x*p.x*7.)*52.)-.5))*smoothstep(-.004,-.013,d); float dp=in_*(1.-.50*wa)*(1.-.34*lug*(1.-wa)),rim=exp(-pow((d-.013)/.011,2.))*.34; return vec2(rim-dp,in_*(1.-.8*wa)*(1.-.75*lug)); }
#endif
#ifdef MOB
/* one side, or two where they meet; how blurred a texture has to be is worked out once */
S tri(float l,vec3 p,vec3 n,float sharp){ vec3 w=pow(abs(n),vec3(sharp)); w/=w.x+w.y+w.z; w=max(w-.17,0.); w/=w.x+w.y+w.z; S s; vec4 a=vec4(0),b=vec4(0); vec3 N=vec3(0); float sz=float(textureSize(uA,0).x); vec3 dx=dFdx(p)*sz,dy=dFdy(p)*sz; float e=.25*log2(max(dot(dx,dx)*dot(dy,dy),1e-8))-.95; /* as sharp as the fine picture needs it, not as this frame alone would */
 if(w.x>.0){a+=w.x*textureLod(uA,vec3(p.zy,l),e);vec4 q=textureLod(uNr,vec3(p.zy,l),e);b+=w.x*q;vec2 t=q.xy*2.-1.;N+=w.x*vec3(n.x,n.y+t.y,n.z+t.x);}
 if(w.y>.0){a+=w.y*textureLod(uA,vec3(p.xz,l),e);vec4 q=textureLod(uNr,vec3(p.xz,l),e);b+=w.y*q;vec2 t=q.xy*2.-1.;N+=w.y*vec3(n.x+t.x,n.y,n.z+t.y);}
 if(w.z>.0){a+=w.z*textureLod(uA,vec3(p.xy,l),e);vec4 q=textureLod(uNr,vec3(p.xy,l),e);b+=w.z*q;vec2 t=q.xy*2.-1.;N+=w.z*vec3(n.x+t.x,n.y+t.y,n.z);}
 s.c=a.rgb;s.h=a.a;s.n=normalize(N);s.r=b.z;return s;}
#define NEAR(a) (dist<a*.45)
#else
S tri(float l,vec3 p,vec3 n,float sharp){ vec3 w=pow(abs(n),vec3(sharp)); w/=w.x+w.y+w.z; S s; vec4 a=vec4(0),b=vec4(0); vec3 N=vec3(0);
 vec3 dx=dFdx(p),dy=dFdy(p);
 if(w.x>.04){a+=w.x*textureGrad(uA,vec3(p.zy,l),dx.zy,dy.zy);vec4 q=textureGrad(uNr,vec3(p.zy,l),dx.zy,dy.zy);b+=w.x*q;vec2 t=q.xy*2.-1.;N+=w.x*vec3(n.x,n.y+t.y,n.z+t.x);}
 if(w.y>.04){a+=w.y*textureGrad(uA,vec3(p.xz,l),dx.xz,dy.xz);vec4 q=textureGrad(uNr,vec3(p.xz,l),dx.xz,dy.xz);b+=w.y*q;vec2 t=q.xy*2.-1.;N+=w.y*vec3(n.x+t.x,n.y,n.z+t.y);}
 if(w.z>.04){a+=w.z*textureGrad(uA,vec3(p.xy,l),dx.xy,dy.xy);vec4 q=textureGrad(uNr,vec3(p.xy,l),dx.xy,dy.xy);b+=w.z*q;vec2 t=q.xy*2.-1.;N+=w.z*vec3(n.x+t.x,n.y+t.y,n.z);}
 s.c=a.rgb;s.h=a.a;s.n=normalize(N);s.r=b.z;return s;}
#define NEAR(a) (dist<a)
#endif
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.0125;}
vec2 ripple(vec2 p){vec2 g=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.9:3.1)+float(k)*7.3;vec2 c=floor(q);for(int y=-1;y<=0;y++)for(int x=-1;x<=0;x++){vec2 i=c+vec2(x,y);float r=h31(vec3(i,float(k)));float tt=uTime*(1.1+.5*r)+r*9.;float f=fract(tt);vec2 o=i+.5+.5*vec2(h31(vec3(i,floor(tt))),h31(vec3(i.yx,floor(tt)+3.)));vec2 d=q-o;float l=length(d);g+=d/max(l,.01)*sin((l-f*1.1)*34.)*exp(-abs(l-f*1.1)*13.)*(1.-f)*(1.-f);}}return g;}
void main(){
 vec3 n=normalize(vN),no=normalize(vNo); if(!gl_FrontFacing){n=-n;no=-no;} vec3 V=normalize(uCam-vW); float dist=length(uCam-vW);
 vec3 al=vec3(.5),em=vec3(0); float ro=.8,me=0.,wetK=0.; 
#if MATID==7 /* whoever walks over burnt ground does not become burnt ground: a mage carries his own marks (uDam) */
 vec4 st=vec4(0);
#else
 vec4 st=textureLod(uState,(vW-uOG)/(uGR*.25),0.);
#endif

 if(uMat==0){ // ---- weathered masonry
  float sd=vI.x; vec3 p=vL*.62+sd*17.3; S s=tri(0.,p,no,5.); if(dist<8.&&NEAR(3.)){ /* close up the hollows really lie deeper than the edges */ vec3 vl=V*vR; float f=max(dot(vl,no),.32); vec3 sl=(vl-no*dot(vl,no))/f; p-=sl*(.62-s.h)*.030*sat(1.6-dist*.2); s=tri(0.,p,no,5.); } vec3 nd=s.n; if(NEAR(9.)){S d=tri(0.,vL*2.7+sd*5.,no,5.);nd=normalize(nd+(d.n-no)*.55*sat(1.6-dist*.18));s.h=mix(s.h,d.h,.3);}
  al=lin(s.c)*(.72+.5*h11(sd*3.7))*mix(vec3(1.06,1.,.92),vec3(.93,.99,1.04),h11(sd*9.1)); float cav=vEx.x,fr=vEx.y;
  al*=1.+clamp(cav,-1.,1.)*.45; al=mix(al,al*vec3(1.55,1.48,1.36)+.02,fr*.8); n=normalize(vR*nd); ro=mix(s.r,.95,.3);
  float mo=smoothstep(.45,.75,n.y*.55+.35*fbm3(vW*1.1)+.22*fbm3(vW*5.)-cav*.18-.12)*(1.-fr)*(1.-sat(st.r*2.)); mo*=step(vW.y,40.)*min(uMoss,1.); mo=sat(mo*max(1.,uMoss));
  if(mo>.02){S m=tri(3.,vW*.9,n,4.);vec3 mv=lin(m.c);al=mix(al,mix(vec3(lum(mv)),mv,.68)*1.05,mo*.85);n=normalize(mix(n,m.n,mo*.7));ro=mix(ro,.95,mo);}
  float streak=smoothstep(.5,.85,vn(vec3(vW.x*2.4,vW.y*.22,vW.z*2.4)))*(1.-abs(n.y)); al*=1.-.42*streak*(1.-fr); al*=mix(uStone,vec3(1.),mo*.8);
  wetK=uRain*sat(.35+n.y*.75);
 if(vI.w>.03){ /* damage before failure: a crack network that opens as the stone weakens */ vec3 q=vL*1.55+sd*31.; q+=(vec3(vn(q*2.7),vn(q*2.7+5.),vn(q*2.7+9.))-.5)*.34+(vec3(vn(q*11.),vn(q*11.+5.),vn(q*11.+9.))-.5)*.07; vec3 ci=floor(q-.5); float f1=9.,f2=9.; for(int k=0;k<8;k++){ vec3 g=ci+vec3(k&1,(k>>1)&1,k>>2); vec3 o=g+.5+(vec3(h31(g),h31(g+17.),h31(g+41.))-.5)*.8-q; float d=length(o); if(d<f1){f2=f1;f1=d;}else if(d<f2)f2=d; } float a=f2-f1,op=smoothstep(.0,.55,vI.w+.35*(vn(q*.9+3.)-.5)),w=(.010+.040*vI.w)*op; float k=smoothstep(w,w*.35,a)*step(.002,w),e=smoothstep(w*3.4+.01,w,a)*op; al=mix(al,al*vec3(1.5,1.44,1.34)+.015,e*.55); al*=1.-.9*k; n=normalize(n+(h31(floor(vL*60.))-.5)*.25*e); ro=mix(ro,.97,max(k,e)); }
  if(uFall>.05){ float rv=smoothstep(.56,.74,vn(vec3(vW.x*7.,vW.y*1.1+uTime*(1.3+vn(floor(vW.xzx*7.))),vW.z*7.)))*(1.-smoothstep(.15,.6,abs(n.y)))*min(uFall,1.4); ro=mix(ro,.10,rv*.75); al*=1.-.22*rv; }
 }
#ifdef SEA
 else if(uMat==10){ // ---- the sea
  vec2 p=vL.xz; float h=vL.y,near=1./(1.+dist*.035),E=uGR.x*.25; vec2 su=p/E+.5; float in_=step(max(abs(su.x-.5),abs(su.y-.5)),.498),q=in_>.5?textureLod(uShore,su,0.).r*16.:16.,s0=mix(.22,1.,smoothstep(0.,9.,q)),s1=mix(.35,1.,smoothstep(0.,4.,q));
  vec2 g=texture(uOg0,p/83.).xy*s0+texture(uOg1,p/11.3).xy*s1; float J=mix(1.,texture(uOa0,p/83.).a,s0)*mix(1.,texture(uOa1,p/11.3).a,s1); vec2 r=vec2(0.); float rf=0.;
  if(in_>.5){ float e=1./512.; vec4 m=texture(uRip,su); rf=m.b; g+=vec2(texture(uRip,su+vec2(e,0.)).r-texture(uRip,su-vec2(e,0.)).r,texture(uRip,su+vec2(0.,e)).r-texture(uRip,su-vec2(0.,e)).r)/(2.*e*E); }
  { /* the skin of the water, finer than any wave that is worth solving */ const mat2 RA=mat2(.788,.616,-.616,.788),RB=mat2(.326,-.945,.945,.326); for(int k=0;k<2;k++){ float f=k==0?4.1:9.7,a=(k==0?.050:.040)*near; vec2 e=(p-uWind.xy*uTime*(.35+.2*float(k)))*f/32.; float t1=uTime*.02; r+=((texture(tN,RA*e+vec2(t1,t1*.7)).ba-.5)*RA+(texture(tN,RB*e*1.13+vec2(.31-t1,.53+t1*.6)).ba-.5)*RB)*2.6*a; } r*=.5+.9*uWind.z; }
  if(uFall>.02&&NEAR(18.))r+=ripple(p)*min(uFall,1.5)*.16*sat(1.4-dist*.07);
  n=normalize(vec3(-g.x-r.x,1.,-g.y-r.y));
  vec2 pr=mat2(.788,.616,-.616,.788)*p; float n1=sfb(pr*.55-uWind.xy*uTime*.25,uTime*.12),n2=sfb(pr*2.7+n1*2.-uWind.xy*uTime*.3,uTime*.3+5.),n3=texture(tN,p*.28+uTime*.02).g; float lace=smoothstep(.16,.02,abs(n2-.5))*(.45+.8*n3);
  float shal=exp(-q*.42),surf=sat(1.15-q/(1.1+1.5*n1+.7*sin(uTime*.7+n1*9.)))*(.35+.9*n3),run=pow(sat(sin(q*2.1+uTime*.85+n1*7.)),9.)*exp(-q*.40)*(.25+n2); float cap=smoothstep(.66,.22,J+.22*(n2-.5))*(.35+.65*near);
  float foam=sat(surf*1.2+run*.9+(shal*.45*smoothstep(.45,.7,n1)+cap*.55)*lace+cap*smoothstep(.45,.75,n3)*.8+smoothstep(.10,1.05,rf)*(.30*lace+.95*smoothstep(.95-.75*min(rf,1.),1.15-.6*min(rf,1.),n2*.6+n3*.5))); 
  al=mix(vec3(.0022,.0075,.0100),vec3(.020,.070,.062),shal*.75); al=mix(al,vec3(.66,.70,.71),foam*.85); ro=mix(.055+.10*(1.-near),.75,sat(foam*1.3)); me=0.;
  float bk=pow(sat(dot(-V,uSunD)*.5+.5),4.); em=vec3(.010,.050,.044)*(uSunC*(.10+.55*bk)*sat(h*1.5+.15)*(.35+.65*near)+uAmb*2.2*shal)*(1.-foam);
  float far=1.-exp(-max(dist-46.,0.)*.0085); em=mix(em,sky(normalize(vec3(-V.x,.012,-V.z)))*uFogC,far); al*=1.-far; ro=mix(ro,1.,far);
 }
#endif
 else if(uMat==9){ // ---- plants. Their colour starts from the moss and earth they stand on, so nothing looks pasted in
  n=normalize(vN); float t=vEx.x,s=vI.x,cls=floor(vEx.y*8.),sh=fract(vEx.y*8.); vec3 gr=lin(textureLod(uA,vec3(vW.xz*.5,3.),4.).rgb)*mix(vec3(1),uSoil.rgb,.55); float gl=lum(gr); gr=mix(vec3(gl),gr,.62);
  float dr=sat(.62*vn(vec3(vW.xz*.13,3.))+.45*vn(vec3(vW.xz*.7,9.))+.50*(sh-.5)+.28*(s-.5)+(1.-min(uSoil.w,1.))*.45-.18); vec3 straw=vec3(.205,.165,.090)*mix(vec3(1),uSoil.rgb,.4);
  if(cls==0.){ al=mix(gr*vec3(1.10,1.16,.86),straw,dr*(.30+.70*t))*(.62+1.05*t)*(.72+.56*sh)*1.25; al=mix(al,straw*1.15,smoothstep(.72,1.,t)*.5); }
  else if(cls==1.){ al=mix(gr*vec3(.95,1.12,.72),straw*.8,dr*.45)*(.8+.7*t)*(.7+.6*sh)*1.15; }
  else if(cls==2.){ vec3 iv=mix(vec3(.022,.036,.014),vec3(.058,.074,.026),sh); al=mix(iv,vec3(.13,.040,.018),smoothstep(.68,.95,vn(vec3(vW.xy*.8,vW.z*.8))+.35*(sh-.5)))*mix(vec3(1),uSoil.rgb,.25); ro=.5; }
  else if(cls==3.){ al=mix(vec3(.115,.058,.024),vec3(.060,.036,.022),sh)*(.7+.6*s); }
  else if(cls==4.){ al=mix(vec3(.46,.44,.40),vec3(.30,.25,.42),step(.6,s)); }
  else if(cls==5.){ al=straw*(1.0+.5*sh); }
  else al=mix(gr*.7,straw*.55,.5);
  al=mix(al,vec3(.010,.009,.008),sat(vI.z)); if(cls!=2.&&cls!=3.){ n=normalize(mix(n,vec3(0,1,0),.45)); al*=1.-.30*vI.w; }
  float bk=pow(sat(dot(-V,uSunD)*.5+.5),6.); em=al*uSunC*bk*(cls==2.?.02:.075)*t*(1.-sat(vI.z)); ro=cls==2.?.66:.78; wetK=uRain*(cls==2.?.6:.35);
 } else if(uMat==1){ // ---- churned earth between and beyond the flags
  float m=min(1.,uSoil.w)*smoothstep(.35-.25*max(0.,uSoil.w-1.),.65-.25*max(0.,uSoil.w-1.),fbm3(vW*.33)+.25*fbm3(vW*2.2)-.12+smoothstep(22.,25.,vEx.x)*.25); S a=tri(2.,vW*.42,n,4.),b=tri(3.,vW*.5,n,4.); if(NEAR(8.)&&n.y>.6){float dk=sat(1.5-dist*.19);S d=tri(2.,vW*1.9+3.,n,4.),g2_=tri(3.,vW*1.7+1.,n,4.);a.n=normalize(a.n+(d.n-n)*.75*dk);b.n=normalize(b.n+(g2_.n-n)*.8*dk);a.c*=mix(1.,.55+.9*lum(d.c)/.42,dk*.6);b.c*=mix(1.,.55+.9*lum(g2_.c)/.40,dk*.6);} vec3 mc=lin(b.c); mc=mix(vec3(lum(mc)),mc,.66)*.95; vec3 c=mix(lin(a.c),mc,m); if(n.y<.8){S r=tri(1.,vW*.3,n,4.);float k=smoothstep(.85,.6,n.y);c=mix(c,lin(r.c),k);a.n=normalize(mix(a.n,r.n,k));}
  al=c*(.75+.6*fbm3(vW*1.7))*uSoil.rgb; n=normalize(mix(a.n,b.n,m)); ro=.92; wetK=uRain*.8;
 } else if(uMat==2){ // ---- wrought iron
  S s=tri(7.,vL*2.6,no,4.); float rust=smoothstep(.42,.7,fbm3(vL*6.+vI.x)+vEx.x*-.2); al=mix(vec3(.17,.16,.155),vec3(.16,.07,.03),rust); me=1.-rust*.85; ro=mix(.42,.9,rust); n=normalize(vR*normalize(no+(s.n-no)*.5)); al*=1.+vEx.x*.4; wetK=.3*uRain;
 } else if(uMat==3){ // ---- coals
  float f=fbm3(vL*13.),t=.5+.5*sin(uTime*1.3+f*9.+vI.x*7.); float g=smoothstep(.42,.72,f+.18*t-.3*max(n.y,0.)*f); al=vec3(.03); em=vec3(1.,.23,.035)*g*g*26.*vI.y; ro=.95;
 } else if(uMat==4){ // ---- timber. Every board is cut from its own place in the trunk: the grain runs along it, its ends show the year rings, iron holds it together
#if MATID==4
  vec3 p=vL,q=vL/max(vSc,.01),an=abs(no); float cv=vEx.x,sd=h11(vI.x*7.31+.13),near=sat(1.5-dist*.13); vec3 G=vec3(1,0,0); float bi=0.,ed=1.,fe=0.,rst=0.,nl=0.;
  if(uWd==4){ /* bark: long plates, split along the trunk */ S s=tri(7.,p*vec3(1.7,.42,1.7)+sd*5.,no,4.),b=tri(1.,p*vec3(1.1,.30,1.1)+sd,no,4.); float r=lum(lin(s.c))/.075; al=mix(vec3(.052,.043,.034),vec3(.135,.118,.098),sat(r*.62))*(.75+.5*fbm3(p*1.3+sd*9.)); al=mix(al,vec3(.070,.088,.040),smoothstep(.52,.70,fbm3(vW*.9)+.10*no.y)*.55*(1.-sat(vI.z))); n=normalize(vR*normalize(no+(s.n-no)*1.15+(b.n-no)*.4)); ro=.94; al*=1.+cv*.35; al=mix(al,vec3(.012),sat(vI.z)); wetK=uRain*.5; }
  else {
   if(uWd==1){ vec3 aq=abs(q); float t=0.; bool post=aq.x>.388&&aq.z>.388,band=aq.y>.338&&aq.y<.462&&max(aq.x,aq.z)>.458&&!post;
     if(post){ G=vec3(0,1,0); bi=20.+step(0.,q.x)*2.+step(0.,q.z); t=1e3; }
     else if(band){ bool fz=aq.z>aq.x; G=fz?vec3(1,0,0):vec3(0,0,1); bi=30.+step(0.,q.y)*2.+(fz?step(0.,q.z):4.+step(0.,q.x)); t=1e3; /* two nails into every board behind it */ float x=fz?q.x:q.z,k=(fract(x/.225)-.5)*.225; nl=smoothstep(.0135,.0105,length(vec2(k-.045*sign(k)*0.,abs(aq.y-.40)-.026)))*step(aq.x+aq.z-max(aq.x,aq.z),.40)*step(.7,max(an.x,an.z)); }
     else if(an.y>max(an.x,an.z)||aq.y>.43){ bool up=q.y>0.; G=up?vec3(0,0,1):vec3(1,0,0); t=up?q.x:q.z; bi=floor(t/.225+2.)+(up?0.:5.); }
     else { bool fz=aq.z>aq.x; G=vec3(0,1,0); t=fz?q.x:q.z; bi=floor(t/.225+2.)+10.+(fz?step(0.,q.z)*5.:10.+step(0.,q.x)*5.); }
     if(t<9.)ed=smoothstep(.1125,.094,abs((fract(t/.225)-.5)*.225)); }
   else if(uWd==2){ float a=atan(q.z,q.x),r=length(q.xz),k=a*18./6.28318+.5; G=vec3(0,1,0); bi=floor(k); ed=smoothstep(.5,.40,abs(fract(k)-.5)); float hy=min(abs(abs(q.y)-.42),abs(abs(q.y)-.20)); if(abs(q.y)>.435&&r<.272){G=vec3(1,0,0);float t=q.z/.135;bi=40.+floor(t);ed=smoothstep(.5,.42,abs(fract(t)-.5));} else fe=smoothstep(.0385,.0345,hy)*step(.25,r)*(1.-smoothstep(.75,.95,an.y)*step(.44,abs(q.y))); }
   else if(uWd==3){ bool fz=an.z>an.x||an.y>.5; G=fz?vec3(1,0,0):vec3(0,0,1); float t=(an.y>.75?q.z:q.y)/.15; bi=floor(t)+(fz?0.:9.); ed=smoothstep(.5,.42,abs(fract(t)-.5)); fe=smoothstep(.036,.031,abs(abs(q.x)-.30)); }
   float h1=h11(bi*3.17+sd*41.),h2=h11(bi*7.71+sd*17.+2.); vec3 A=G.y>.5?(an.z>an.x?vec3(1,0,0):vec3(0,0,1)):G.x>.5?(an.y>an.z?vec3(0,0,1):vec3(0,1,0)):(an.y>an.x?vec3(1,0,0):vec3(0,1,0)); float e=smoothstep(.72,.90,abs(dot(no,G)));
   vec3 dx=dFdx(p),dy=dFdy(p); vec2 uv=vec2(dot(p,G)*.52+h1*5.,dot(p,A)*1.12+h2*7.),ux=vec2(dot(dx,G)*.52,dot(dx,A)*1.12),uy=vec2(dot(dy,G)*.52,dot(dy,A)*1.12); if(uWd==2&&G.y>.5){float a=atan(q.z,q.x)*.36*vSc;uv.y=a*1.12+h2*7.;}
   vec3 c=lin(textureGrad(uA,vec3(uv,4.),ux,uy).rgb); vec4 N4=textureGrad(uNr,vec3(uv,4.),ux,uy); vec2 tn=(N4.xy*2.-1.)*(1.+.6*near);
   vec3 gn=no+G*tn.x+A*tn.y;
   if(e>.01){ /* the sawn end: rings around a heart that lies outside the board, and dry splits running out from it */ vec3 u=p-G*dot(p,G); vec3 B=abs(G.y)>.5?vec3(1,0,0):vec3(0,1,0),C=cross(G,B); vec2 w=vec2(dot(u,B),dot(u,C))+vec2(h1-.5,h2-.7)*.24; float r=length(w)*(1.+.10*fbm3(vec3(w*9.,h1*9.))),f=fract(r*62.),an2=atan(w.y,w.x); float rg=smoothstep(0.,.8,f)*smoothstep(1.,.86,f),sp=smoothstep(.93,.985,fbm3(vec3(an2*5.,h1*20.,r*1.5))+.36); vec3 ec=mix(vec3(.150,.105,.066),vec3(.066,.042,.026),rg*.75)*(.8+.5*fbm3(p*60.)); ec*=1.-.8*sp; c=mix(c,ec,e); gn=mix(gn,no,e*.8); }
   float g=lum(c); c*=mix(.62,1.18,smoothstep(.055,.185,g)); g=lum(c); c=mix(vec3(g),c,1.04)*mix(.74,1.24,h1)*mix(vec3(1.07,1.,.90),vec3(.92,.98,1.05),h2); /* hands, weather and years: edges rubbed pale, seams full of dirt */
   float wear=smoothstep(.45,.75,fbm3(p*9.+h1*7.)+max(cv,0.)*.7)*.30,dirt=sat((1.-ed)*.85+max(-cv,0.)*.9+.40*smoothstep(.50,.78,fbm3(p*2.6+sd*4.))); c=mix(c,vec3(.205,.180,.145)*(.6+g*3.),wear*(1.-e)); c*=1.-.74*dirt; al=c*.98; ro=mix(N4.b+.02,.94,dirt*.5);
   if(fe>.01||nl>.01){ float k=max(fe,nl); S s=tri(7.,p*3.1,no,4.); rst=smoothstep(.40,.68,fbm3(p*13.+sd*3.)+.12*(1.-near)); vec3 ir=mix(vec3(.115,.108,.104),vec3(.150,.062,.026),rst)*(.65+.7*lum(s.c)); al=mix(al,ir,k); me=k*(1.-rst*.85); ro=mix(ro,mix(.44,.88,rst),k); gn=mix(gn,no+(s.n-no)*.55,k); if(uWd==2){ float a=atan(q.z,q.x),hy=abs(q.y)>.31?.42:.20,rv=length(vec2((fract(a*6./6.28318+(hy>.3?0.:.5))-.5)*2.2,abs(abs(q.y)-hy))); me=mix(me,.8,smoothstep(.015,.012,rv)*k); gn+=G*0.; al*=1.+.6*smoothstep(.015,.010,rv)*k; } }
   else if(uWd==1||uWd==2){ /* rust that has run from the iron into the wood */ float hy=uWd==2?min(abs(abs(q.y)-.46),abs(abs(q.y)-.245)):9.; al=mix(al,al*vec3(.78,.50,.34),smoothstep(.055,.0,hy)*.55*smoothstep(.35,.65,fbm3(vec3(p.x*24.,p.y*3.,p.z*24.)))); }
   n=normalize(vR*normalize(gn)); al*=1.+cv*.22; al=mix(al,vec3(.012,.011,.010)*(1.+2.*g),sat(vI.z)); me*=1.-sat(vI.z); wetK=uRain*mix(.55,.3,fe); }
#endif
 } else if(uMat==5){ // ---- banner
#if MATID==5
  vec2 u=vL.xy; float hole=fbm3(vec3(u*3.1,vI.x*9.)); float ed=smoothstep(2.4,3.8,-u.y); if(hole<.24+ed*.42*fbm3(vec3(u.x*7.,vI.x,1.)*1.7)||(-u.y>3.35+.4*sin(u.x*11.)))discard;
  float wv=sin(u.x*420.)*sin(u.y*420.); al=vec3(.062,.0085,.0095)*(.7+.5*smoothstep(-.6,.9,sin(u.x*9.+sin(u.y*1.3)*.8))); float r=length((u-vec2(0,-1.35))*vec2(1.,1.)); float an=atan(u.x,u.y+1.35); float eye=smoothstep(.012,.0,abs(r-.36)-.018)+smoothstep(.012,0.,abs(r-.12)-.02)+smoothstep(.02,0.,abs(sin(an*4.)*r)-.012)*step(.16,r)*step(r,.33); float bd=smoothstep(.02,0.,abs(abs(u.x)-.64)-.022); al=mix(al,vec3(.30,.19,.06),sat(eye+bd)*.75*smoothstep(.2,.5,fbm3(vec3(u*9.,2.)))); al*=.5+.75*fbm3(vec3(u*2.,4.))+.07*wv; al*=mix(1.,.45,ed); ro=.95; n=normalize(n+vR*vec3(cos(u.x*420.),cos(u.y*420.),0.)*.05*sat(3.-dist*.4));
#endif
 } else if(uMat==6){ // ---- cliffs and far crags
  vec3 p=vW*.085; S s=tri(1.,p,n,4.); S s2=tri(0.,vW*.31,n,4.); al=mix(lin(s.c),lin(s2.c),.45)*.8; al*=1.+.35*vEx.x; al*=uStone; n=normalize(s.n+(s2.n-n)*.6); ro=.9; wetK=uRain*.4;
 } else if(uMat==7){ // ---- mage / hands, material id in vEx.x*16
  int id=int(vEx.x*16.+.5); float cv=vEx.y*2.-1.,ao=id==1?1.:mix(.16,1.,vI.y),nr=sat(1.7-dist*.22); vec3 q=vL*uE1,rn=normalize(vNo);
  if(id==0||id==9){ /* wool, thread by thread, faded where it rubs and dusty where it hangs */ S w=tri(8.,q*(uVM>.5?27.:8.5),rn,5.); float l=lum(lin(w.c))/.145,d=fbm3(q*6.),e=fbm3(q*23.+4.); vec3 cw=mix(vec3(lum(cA)),cA,.80)*.92,base=id==0?cw:mix(cA*.25,vec3(.200,.176,.138),.78); al=base*mix(1.,l,.12+.60*nr)*(.55+.80*d); al=mix(al,vec3(lum(al))*vec3(1.15,1.08,.98)*1.5,.34*smoothstep(.46,.78,e+.28*cv)); n=normalize(n+vR*(w.n-rn)*(.25+.85*nr)); ro=.90;
   float hem=(1.-smoothstep(0.,.55,vW.y-uFoot))*(.75+.6*uDam2.y); al=mix(al,vec3(.05,.04,.03),hem*smoothstep(.35,.7,fbm3(q*19.)+hem*.3)); float sh=pow(1.-sat(dot(n,V)),3.5); al+=base*sh*.55*ao; if(uVM>.5)al*=vec3(.52,.50,.55); wetK=max(.25*uRain,uDam2.x*.9);
#if MATID==7
   if(uDam.x+uDam.y+uDam.z+uDam.w+uDam2.y>.01){ float N1=fbm3(q*11.+3.),N2=fbm3(q*31.+7.),low=uVM>.5?smoothstep(.10,.42,vL.z)*.0+.25:1.-smoothstep(.1,1.2,vW.y-uFoot);
    float ch=smoothstep(1.02-uDam.x*.56,1.14-uDam.x*.56,N1*1.15+N2*.35+low*.12)*smoothstep(.0,.12,uDam.x); al=mix(al,vec3(.010,.009,.009),ch*.95); ro=mix(ro,.97,ch); float eg=smoothstep(.050,.0,abs(N1*1.15+N2*.35+low*.12-(1.05-uDam.x*.56)))*smoothstep(.30,.62,N2); em+=vec3(1.,.23,.04)*eg*uDam2.z*7.*(.6+.4*sin(uTime*7.+N2*40.));
    float tv=N1*.62+fbm3(q*vec3(37.,9.,37.)+11.)*.62+low*.26,tl=1.12-uDam.y*(.34+.14*uDam.y); if(tv>tl)discard; float fr2=smoothstep(tl-.050,tl-.004,tv)*step(.01,uDam.y); al=mix(al,cA*1.35+.02,fr2*(1.-ch)*.7); n=normalize(n+vec3(N2-.5,N1-.5,.0)*fr2*.8);
    float bl=smoothstep(1.06-uDam.w*.62,1.16-uDam.w*.62,fbm3(q*8.+21.)*1.2+N2*.3)*smoothstep(0.,.12,uDam.w); al=mix(al,vec3(.075,.004,.003),bl*.9*(1.-ch)); ro=mix(ro,.42,bl*(1.-ch));
    float ic=smoothstep(1.05-uDam.z*.55,1.2-uDam.z*.55,fbm3(q*14.+31.)*1.1+N2*.45+sat(n.y)*.15)*smoothstep(0.,.12,uDam.z); al=mix(al,vec3(.60,.70,.80),ic*.8); ro=mix(ro,.30,ic); n=normalize(n+(vec3(vn(q*90.),vn(q*90.+4.),vn(q*90.+8.))-.5)*.5*ic); }
#endif
  }
  else if(id==1){ /* gold thread laid on dark cloth: a running interlace between two lines */ float u=vI.x*44.,v=abs(vI.y-.5)*2.,a1=abs(v-abs(sin(u*PI))*.62),a2=abs(v-abs(cos(u*PI))*.62),k=max(1.-smoothstep(.07,.15,a1),1.-smoothstep(.07,.15,a2)); k=max(k,smoothstep(.76,.80,v)*(1.-smoothstep(.93,.97,v))); k=max(k,1.-smoothstep(.10,.17,length(vec2((fract(u)-.5)*.9,v)))); float th=sin((q.x+q.y*1.3+q.z)*2600.+v*6.),wr=smoothstep(.30,.62,fbm3(q*31.)); k*=.35+.65*wr; S w=tri(8.,q*(uVM>.5?27.:8.5),rn,5.);
   al=mix(cA*.30*lum(lin(w.c))/.145,vec3(.44,.29,.10)*(.70+.30*th*nr),k); me=k*.62; ro=mix(.9,.40+.10*th,k); n=normalize(n+vR*(w.n-rn)*.5*nr*(1.-k)+vec3(th,-th,th)*.10*k*nr); if(uVM>.5)al*=.62; wetK=.2*uRain;
#if MATID==7
   if(uDam.y>.2){ /* a border cannot outlast its cloth */ float low=uVM>.5?.25:1.-smoothstep(.1,1.2,vW.y-uFoot),tv=fbm3(q*11.+3.)*.62+fbm3(q*vec3(37.,9.,37.)+11.)*.62+low*.26; if(tv>1.15-uDam.y*(.34+.14*uDam.y))discard; }
   { float bt=sat(uDam.x*1.3*smoothstep(.3,.7,fbm3(q*17.))+uDam2.y*.25); al=mix(al,vec3(.018,.014,.011),bt*.85); me*=1.-bt; al=mix(al,vec3(.6,.7,.8),uDam.z*.4*step(.5,fbm3(q*40.))); }
#endif
  }
  else if(id==2){ S s=tri(9.,q*13.,rn,4.); float l=lum(lin(s.c))/.085; al=vec3(.066,.041,.026)*mix(1.,l,.85)*(.75+.5*fbm3(q*9.)); al=mix(al,vec3(.165,.115,.074),smoothstep(.25,.95,cv*1.5+.35*(fbm3(q*60.)-.5))*.75); n=normalize(n+vR*(s.n-rn)*(.35+.75*nr)); ro=clamp(s.r*.85+.24,.52,.95); wetK=.35*uRain; if(uDam.x>.01)al*=1.-.6*uDam.x*fbm3(q*17.); al=mix(al,vec3(.55,.65,.74),uDam.z*.35*step(.52,fbm3(q*40.))); }
  else if(id==3){ /* old bronze: bright where hands touch it, brown and green in the corners */ float p=fbm3(q*70.),g=smoothstep(.15,-.55,cv+.5*(p-.5)); al=mix(vec3(.46,.31,.155),vec3(.085,.062,.040),sat(g+.45*(1.-ao))); al=mix(al,vec3(.10,.17,.135),smoothstep(.55,.85,p+.25*g)*.55*(1.-sat(cv*2.))); me=1.-.65*g; ro=.30+.30*g+.18*fbm3(q*140.); n=normalize(n+vR*(vec3(vn(q*520.),vn(q*520.+7.),vn(q*520.+3.))-.5)*.10); }
  else if(id==4){ float f=fbm3(q*55.),g=fbm3(q*330.); al=mix(vec3(.47,.27,.19),vec3(.56,.34,.25),f)*(.88+.22*g)*(1.+cv*.45); al.r*=1.+.14*smoothstep(.5,.8,fbm3(q*25.)); al=mix(al,vec3(.17,.10,.07),.55*smoothstep(-.1,-.7,cv)); n=normalize(n+vR*(vec3(vn(q*420.),vn(q*420.+9.),vn(q*420.+5.))-.5)*.20); ro=.44+.22*g; em=vec3(.05,.008,.004)*pow(1.-sat(dot(n,V)),2.); }
  else if(id==5){ /* limewood, once painted white, darkened by smoke and hands */ S s=tri(4.,q*vec3(7.,2.6,7.),rn,4.); float g=lum(lin(s.c))/.12,p=smoothstep(.40,.60,fbm3(q*26.)+.22*cv),d=sat(-cv*1.7+.9*(1.-ao)); al=mix(vec3(.155,.098,.055)*g,vec3(.40,.355,.275)*(.72+.28*g),p*.80); al=mix(al,vec3(.018,.012,.009),d*.92); n=normalize(n+vR*(s.n-rn)*.55); ro=mix(.80,.92,p); wetK=.3*uRain; }
  else if(id==6){ S s=tri(4.,q*vec3(16.,16.,5.),rn,4.); float g=lum(lin(s.c))/.12; al=vec3(.088,.050,.028)*mix(1.,g,.7)*(1.+.9*fbm3(q*30.)-.35); al=mix(al,vec3(.27,.185,.115),smoothstep(.12,.75,cv)*.70); al=mix(al,vec3(.012,.008,.006),smoothstep(-.10,-.65,cv)*.85); n=normalize(n+vR*(s.n-rn)*.65); ro=.55+.2*(1.-g*.5); em=cE*uChg*(.24*smoothstep(-.12,-.65,cv)); }
  else if(id==7){ al=cE*.35+.06; ro=.08; float f=pow(1.-sat(dot(n,V)),2.); em=cE*((.80+uChg*14.)*(.55+.45*sin(uTime*5.+q.z*90.))+f*(.8+uChg*6.)); }
  else if(id==10){ float lv=smoothstep(.0,.004,fract(q.y*1.)); al=vec3(.03,.05,.045); ro=.07; em=cE*(.10+.25*pow(1.-sat(dot(n,V)),2.)); }
  else if(id==11){ al=vec3(.40,.325,.215)*(.72+.28*step(.35,fract((q.x+q.y+q.z)*420.)))*(.7+.5*fbm3(q*40.)); ro=.95; }
  else if(id==12){ /* old bone: ivory, brown where dirt settled, and everything that ever hit it */ float f=fbm3(q*19.),g=fbm3(q*vec3(110.,60.,110.)); al=mix(vec3(.43,.345,.215),vec3(.60,.525,.385),f)*(.74+.45*g); al=mix(al,vec3(.15,.092,.046),sat(smoothstep(.10,-.50,cv)*.8+(1.-ao)*.65)); al=mix(al,vec3(.70,.64,.51),smoothstep(.25,.9,cv)*.5); ro=.50+.30*g; n=normalize(n+vR*(vec3(vn(q*260.),vn(q*260.+7.),vn(q*260.+3.))-.5)*.16); float pk=smoothstep(.80,.92,vn(q*190.+3.)); al*=1.-.4*pk; wetK=.35*uRain;
#if MATID==7
   float N1=f,N2=fbm3(q*47.); float ch=smoothstep(.98-uDam.x*.60,1.20-uDam.x*.60,N1*1.15+N2*.35)*smoothstep(0.,.12,uDam.x); al=mix(al,vec3(.020,.017,.015)*(1.+N2),ch*.94); ro=mix(ro,.93,ch); em+=vec3(1.,.23,.04)*smoothstep(.07,.0,abs(N1*1.15+N2*.35-(1.06-uDam.x*.60)))*uDam2.z*3.*N2;
   float sl=abs(fract(dot(q,vec3(27.,41.,19.))+N1*.9)-.5),sc=smoothstep(.055,.0,sl)*smoothstep(.80-uDam.y*.50,.92-uDam.y*.50,vn(q*9.+40.)*.8+.2*N2)*smoothstep(0.,.15,uDam.y); al=mix(al,vec3(.085,.055,.032),sc*.85); n=normalize(n+vec3(N2-.5,.3,N1-.5)*sc*.7);
   float bl=smoothstep(1.02-uDam.w*.55,1.14-uDam.w*.55,(1.-f)*1.2+N2*.3)*smoothstep(0.,.12,uDam.w); al=mix(al,vec3(.085,.007,.004),bl*.88); ro=mix(ro,.38,bl);
   float ic=smoothstep(1.02-uDam.z*.55,1.2-uDam.z*.55,vn(q*17.+31.)*1.0+N2*.45)*smoothstep(0.,.12,uDam.z); al=mix(al,vec3(.60,.70,.80),ic*.8); ro=mix(ro,.28,ic); wetK=max(wetK,uDam2.x*.7);
   /* no flesh, no blood: a mage is held together by what burns in the chest. It runs through veins cut into the bone and gathers where bone meets bone */
   if(uChg>.001){ float far=length(q-vec3(0.,1.34,.0)); if(uVM>.5)far=q.z+.4; float bt=fract(uTime*.95),hb=exp(-bt*7.)+.55*exp(-pow((bt-.24)/.05,2.)); float pu=.45+.55*pow(.5+.5*sin(far*15.-uTime*5.2),3.)+.9*hb*exp(-far*1.6); vec3 k=uVM>.5?q*.8:q; float v1=abs(fbm3(k*17.+5.)-.5),v2=abs(fbm3(k*vec3(41.,29.,41.)+11.)-.5); float vein=smoothstep(.020,.006,v1)+.5*smoothstep(.016,.004,v2)*smoothstep(.12,.03,v1); float eye=smoothstep(.026,.008,length(vec3(abs(q.x)-.0255,q.y-1.6525,q.z-.050)))*(1.-uVM); vec3 mg=pow(max(cE,vec3(.02)),vec3(1.55)); { /* signs are cut into the bones in rows, and are read one after the other */ vec3 g=k*88.; float row=fract(g.y*.16),on=step(.22,row)*step(row,.78),lt=step(.56,vn(floor(g)*1.7+.5))*on,rd=pow(.5+.5*sin(floor(g.y*.16)*1.9-uTime*3.1),6.); lt*=smoothstep(.75,.25,fwidth(g.y)+fwidth(g.x)); em+=mg*min(uChg,1.5)*lt*(.10+2.2*rd+.5*max(uChg-1.,0.)); /* and between them it is deep, with something like stars in it */ float neb=fbm3(k*9.+vec3(0,uTime*.10,0)); em+=mix(mg,mg.zxy,.35)*uChg*pow(neb,3.)*1.1; float st=vn(floor(k*230.)); em+=vec3(1.,.96,.88)*step(.965,st)*uChg*(.5+.5*sin(uTime*4.+st*900.))*1.6*smoothstep(5.,1.5,length(vW-uCam)); } em+=mg*uChg*(vein*pu*5.4+vI.x*vI.x*(.35+.5*pu)*(.5+.8*vn(k*90.+uTime*.7))*.9+eye*7.); al=mix(al,al*(.6+.8*mg),.35*sat(vI.x+vein)*min(uChg,1.)); }
#endif
  }
  else { al=vec3(.003); ro=1.; }
  if(uChg>.25&&uVM<.5&&gl_FrontFacing&&(id==0||id==9)){ /* so much light in the chest that it shines through the cloth, and the ribs stand dark in it */ vec3 dq=q-vec3(0.,1.33,.04); float hg_=exp(-dot(dq,dq)*34.),rb=smoothstep(.25,.75,.5+.5*sin(q.y*128.+abs(q.x)*38.)),hb2=.75+.25*sin(uTime*7.3); vec3 mg=pow(max(cE,vec3(.015)),vec3(1.4)); em+=mg*hg_*sat((uChg-.25)*1.1)*(.35+1.9*rb*smoothstep(.02,.05,abs(q.x)))*hb2*1.5; }
  if(!gl_FrontFacing&&uVM<.5&&id!=7&&id!=10){ /* under the cloth there is no body but a piece of night */ vec3 mg=pow(max(cE,vec3(.02)),vec3(1.4)); float nb=fbm3(q*6.+vec3(0,-uTime*.22,uTime*.05)),st=vn(floor(q*150.)); float nr=smoothstep(6.,1.8,length(vW-uCam)); /* faint at rest; however strong the magic, it stays a depth and never becomes a painted surface */ vec3 ni=mg*pow(nb,3.2)*(.13+.85*min(uChg,1.3))*(.4+.6*nr); ni/=1.+1.6*max(max(ni.r,ni.g),ni.b); em+=ni+mix(vec3(1.),mg,.5)*step(.975,st)*(.5+.5*sin(uTime*3.+st*700.))*nr*(.25+.7*min(uChg,1.3)); al*=.45; }
  /* power on its way to the wand: it shows through skin, leather and cloth as light in fine branching lines, and runs along them */
  if(uChg>.17&&id!=7&&id!=12&&id!=10){ float g=sat((uChg-.15)*1.05); vec3 k=q*(uVM>.5?vec3(1.,1.,.55):vec3(.62,.40,.62)); float v1=abs(fbm3(k*19.+3.)-.5),v2=abs(fbm3(k*47.+9.)-.5),al1=uVM>.5?vL.z:abs(q.y-1.25)*.9; float reach=smoothstep(0.,.10,g*(uVM>.5?.72:1.5)-al1+.06); float f1=fwidth(v1)*1.6,f2=fwidth(v2)*1.5,w1=clamp(f1,.0016,.09),w2=clamp(f2,.0016,.09),ve=(1.-smoothstep(w1*.25,w1,v1))*min(1.,.016/w1)+.6*(1.-smoothstep(w2*.25,w2,v2))*smoothstep(.14,.03,v1)*min(1.,.010/w2)+(uVM>.5?.10:.26)*exp(-v1*(uVM>.5?70.:26.)),ru=.30+1.1*pow(.5+.5*sin(al1*34.+uTime*15.),4.); vec3 mg=pow(max(cE,vec3(.015)),vec3(1.5)); em+=mg*g*g*reach*ve*ru*(uVM>.5?3.4:4.6); em+=mg*g*g*reach*.035*exp(-al1*5.); }
  al*=ao; em*=mix(.5,1.,ao);
#ifdef SHARD /* light in the breaks, and the inside of every piece is nothing but light */
  float n7=fbm3(vL*26.),cw=.004+.012*smoothstep(.35,.7,fbm3(vL*9.))*min(vSh.x+.25,1.3),ed=abs(vEg)+(n7-.5)*.022,ck=smoothstep(cw,cw*.25,ed),gw=exp(-max(ed,0.)*38.); vec3 hc=cE/max(max(max(cE.r,cE.g),cE.b),.01); em+=hc*(ck*4.2*vSh.x+gw*.42*vSh.x*vSh.x+vSh.y*(gl_FrontFacing?.20+.5*n7*n7:mix(3.4*pow(fbm3(vL*7.+vec3(0,-uTime*.8,uTime*.2)),2.6)*(.45+1.1*n7*n7),1.9,smoothstep(1.1,2.2,vSh.y)))); al*=1.-.6*sat(vSh.y*.5);
#endif
#if MATID==7
  if(uDis>0.){float d=fbm3(vW*5.)*.9+.05;if(d<uDis)discard;em+=cE*26.*smoothstep(.09,0.,d-uDis);}
#endif
 } else { // ---- 8: conjured matter
#if MATID==8
  vec3 q=vL; float N1=fbm3(q*pM.y*2.+vI.x*7.-vec3(0,uTime*pS.z,0)),N2=fbm3(q*pM.y*5.3+vI.x*3.+vec3(uTime*pS.z*.7,0,0)); vec3 qs=q*pM.y*.5+vI.x*3.+vec3(uSd*17.,uSd*9.3,uSd*23.); qs+=(vec3(vn(q*1.3+uSd*31.),vn(q*1.3+uSd*31.+7.),vn(q*1.3+uSd*31.+13.))-.5)*.22; S s=tri(pM.x,qs,no,4.);
  float mk=vEx.y,bg=fbm3(q*.9+uSd*41.); al=mix(cA,cB,sat((N1-.3)*2.2))*mix(1.,lum(lin(s.c))*3.2,pS.w); al*=mix(1.,(.70+.55*fract(uSd*7.7))*(.62+.80*bg),pS.w*step(.3,pM.z)); al*=1.+vEx.x*.5; n=normalize(vR*normalize(no+(s.n-no)*pS.w)); ro=clamp(pM.z+(N2-.5)*.25,.04,1.); me=pM.w;
  float F=pow(1.-sat(dot(n,V)),2.5); float cr=1.-smoothstep(0.,.085,abs(N1-.5)*(1.+N2)); cr=max(cr*cr,smoothstep(.62,.9,N2)*.5);
  em=cE*(cr*pS.x+F*pS.y+pD.z*(.55+.6*N2)); if(pD.w>.5)em+=cE*pD.y*.6*step(.5,fract(q.y*9.+floor(fract(atan(q.x,q.z)*2.)*4.)*.25))*step(.72,vn(floor(q*14.)));
  em*=pD.y; if(vI.y>0.)em*=vI.y;
#ifdef FLOOD /* water that lies and runs: how white it is and how deep come from the flow itself (flood.js) */
  { float fo=vEx.x,dp=vEx.y; if(dp<.014)discard; vec2 w=vW.xz; float T=uTime; float a=fbm3(vec3(w*.55,T*.45+vW.y*.5)),b2=fbm3(vec3(w*1.6+(a-.5)*2.2,T*.9+vW.y*.8)),b3=fbm3(vec3(w*4.9+(a-.5)*3.,T*1.7+vW.y*1.6)),fin=vn(vec3(w*19.,T*4.+vW.y*9.));
   vec3 wn=vec3(vn(vW*2.3+vec3(T*.7,-T*1.1,0))-.5,0.,vn(vW*2.3+3.-vec3(0,T*1.1,T*.6))-.5)*.55+vec3(vn(vW*7.+vec3(T*1.9,0,0))-.5,vn(vW*7.+5.)-.5,vn(vW*7.+9.-vec3(0,0,T*2.1))-.5)*.42+vec3(vn(vW*22.+T)-.5,vn(vW*22.+5.)-.5,vn(vW*22.+9.-T)-.5)*.22; n=normalize(n+wn*(.35+.75*fo));
   float lace=(1.-smoothstep(.0,.10,abs(b2-.5)))*smoothstep(.30,.62,b3+.12)+.7*(1.-smoothstep(.0,.07,abs(b3-.5)))*smoothstep(.45,.62,b2);
   float foam=sat(lace*(.04+1.1*fo)+smoothstep(.62,.80,b2*.45+b3*.33+fin*.10+fo*.42)+smoothstep(.11,.03,dp)*smoothstep(.44,.62,b3)*.45); foam*=.72+.5*fin; float dk=smoothstep(.0,1.3,dp);
   al=mix(cA,cB,a)*(.30+.55*b2)*mix(1.,.55,dk); vec3 fc=mix(vec3(.74,.78,.80),cA*2.5+.22,.25); al=mix(al,fc,foam*.84); ro=mix(.06,.8,foam); me=0.;
   float hot=smoothstep(.46,.74,a*.6+b2*.5),bk=pow(sat(dot(-V,uSunD)*.5+.5),2.5),up=1.-sat(abs(n.y)); vec3 wt=(cB*.8+vec3(.002,.013,.016))*uSunC*(.10+1.2*bk); em=wt*(.02+.55*up*dk+.30*smoothstep(1.4,.3,dp)*up)*(1.-.8*foam)*(.35+.9*b2)+foam*fc*uSunC*.05*bk; em+=cE*pD.y*(pS.x*hot*(.16+.9*b3*b3*2.)*(1.-.35*foam)+pS.y*.08*F); }
#endif
#ifdef WAVE
  { float v=vEx.y,U=vEx.x; float T1=uTime*1.5; float a=fbm3(vec3(U*.42,v*5.-T1,3.)),w1=a-.5; float b2=fbm3(vec3(U*1.5+w1*2.4,v*12.-T1*1.9+w1*2.,7.)),b3=fbm3(vec3(U*5.2+w1*3.,v*34.-T1*3.4,11.)),fin=vn(vec3(U*21.,v*120.-T1*9.,1.));
   float e=.02; vec3 wn=vec3(vn(vW*2.3-vec3(0,uTime*3.4,0))-.5,0.,vn(vW*2.3+3.-vec3(0,uTime*3.4,0))-.5)*.8+vec3(vn(vW*7.-vec3(0,uTime*7.,0))-.5,vn(vW*7.+5.-vec3(0,uTime*7.,0))-.5,vn(vW*7.+9.-vec3(0,uTime*7.,0))-.5)*.75+vec3(vn(vW*22.)-.5,vn(vW*22.+5.)-.5,vn(vW*22.+9.)-.5)*.35; n=normalize(n+wn*.62);
   float lace=(1.-smoothstep(.0,.10,abs(b2-.5)))*smoothstep(.30,.62,b3+.12)+.75*(1.-smoothstep(.0,.07,abs(b3-.5)))*smoothstep(.45,.62,b2);
   float crest=smoothstep(.40,.62,v),lip=smoothstep(.62,.95,v),foot=smoothstep(.16,.0,v);
   float foam=sat(lace*(.30+.55*crest)+smoothstep(.56,.70,b2*.55+b3*.35+fin*.10+crest*.13+lip*.16+foot*.2)); foam*=.72+.5*fin; float thin=smoothstep(.36,.66,v)*(1.-smoothstep(.93,1.,v));
   al=mix(cA,cB,a)*(.45+.9*b2); vec3 fc=mix(vec3(.78,.82,.84),cA*2.5+.25,.25); al=mix(al,fc,sat(foam)*.86); ro=mix(.07,.8,sat(foam)); me=0.;
   float hot=smoothstep(.50,.78,a*.6+b2*.5); float bk=pow(sat(dot(-V,uSunD)*.5+.5),2.5); vec3 wt=(cB+vec3(.004,.02,.022))*uSunC*(.18+1.5*bk); em=wt*smoothstep(.16,.66,v)*(1.-.8*sat(foam))*(.35+.9*b2)+sat(foam)*fc*uSunC*.05*bk; em+=cE*pD.y*(pS.x*hot*(.12+.85*b3*b3*2.)*(1.-.55*sat(foam))+pS.y*.10*F)+cB*thin*.5+cE*pS.x*thin*(.35+.8*b2); }
#endif
  if(pD.x>0.){float d=N1*.7+N2*.3;d=(d-.18)*1.45;if(d<pD.x)discard;em+=(cE+.05)*18.*smoothstep(.1,0.,d-pD.x);}
#endif
 }
 if(uSeaY>-50.&&uVM<.5&&uMat!=10&&uMat!=8){ float wl=vW.y-uSeaY,wv=.5+.5*sin(uTime*.7+vW.x*.35+vW.z*.28); wetK=max(wetK,smoothstep(1.05+.25*wv,.25,wl)); if(uMat==0||uMat==6||uMat==1){ float al_=smoothstep(.75,.30,wl+.35*fbm3(vW*2.1)); al=mix(al,al*vec3(.42,.52,.36),al_*.75); } }
 #if MATID==0||MATID==1
 if(uMat<2&&uFn>0&&vN.y>.30&&dist<46.)for(int i=0;i<6;i++){ if(i>=uFn)break; vec4 F=uFr[i],K=uFq[i]; vec2 q=(vW.xz-F.xy)/F.z; float r0=length(q); if(r0>1.12||abs(vW.y-K.x)>1.)continue; float sd=F.w; vec2 wq=(vec2(vn(vec3(q*7.,sd)),vn(vec3(q*7.+9.,sd+3.)))-.5)*.075+(vec2(vn(vec3(q*F.z*9.,sd)),vn(vec3(q*F.z*9.+9.,sd+3.)))-.5)*.030/F.z; q+=wq; float r=length(q),run=smoothstep(K.z*1.25+.02,K.z*1.25-.10,r)*smoothstep(1.08,.72,r+.25*(vn(vec3(q*3.,sd+5.))-.5)); if(run<.01)continue; vec4 pl=plates(q,sd); float hv=vn(vec3(q*4.1,sd+7.)); float w=(.023*(1.05-r)+.0028)*(.20+1.5*smoothstep(.22,.78,hv))*run*K.w; float d=pl.x,near=1.-smoothstep(.55,1.,r);
  /* every plate has settled a little differently: they catch the light each in its own way */ float k=run*K.w; vec2 o=q/max(r,.01),tl=(vec2(fract(pl.w*17.),fract(pl.w*41.))-.5)*.62*(.25+.75*near)-o*.26*near; float cr=smoothstep(.30,.10,r+.16*(hv-.5)); vec3 nn=normalize(n+vec3(tl.x,0.,tl.y)*k*(1.-cr)); al*=1.+(pl.w-.5)*.30*k*near;
  /* broken edges, rounded and pale where the stone is fresh */ float bv=smoothstep(w*2.6+.010,w*.9,d)*(1.-cr)*k; nn=normalize(nn+vec3(pl.y,0.,pl.z)*bv*1.05); al=mix(al,al*(uMat==0?vec3(1.55,1.48,1.36):vec3(.62,.56,.50))+(uMat==0?.012:0.),bv*.65*smoothstep(.2,.6,vn(vW*19.)));
  /* into the gap one sees as far as the eye's angle allows: first the wall on the other side, then nothing */ float in0=smoothstep(w,w*.72,d)*(1.-cr*.6); if(in0>.01){ vec2 pv=V.xz/max(V.y,.22); float dp=(.045+.10*(1.-r))*(.6+.6*hv)/F.z*min(1.,F.z*.5); vec4 p2=plates(q-pv*dp,sd); float wall=smoothstep(w*.55,w*1.05,p2.x),gr=vn(vW*31.); vec3 wc=al*(uMat==0?vec3(.62,.56,.50):vec3(.42,.36,.31))*(.35+.65*gr); vec3 c=mix(vec3(.0035,.003,.0028),wc*.42,wall); al=mix(al,c,in0*K.w); nn=normalize(mix(nn,normalize(vec3(-pv.x,.55,-pv.y)+1e-3),in0*wall*.7)); ro=mix(ro,.97,in0); wetK*=1.-in0; float ht=vn(vec3(q*5.,uTime*.5+sd))*.6+vn(vec3(q*17.,uTime*.9+sd))*.55,hh=mix(1.,.10+.25*gr,wall)*ht*ht*1.5; em+=uFc[i]*mix(uFc[i],vec3(1.),sat(hh*K.y*.10-.15))*K.y*in0*hh; }
  em+=uFc[i]*K.y*exp(-max(d-w,0.)*F.z*17.)*.06*(1.-in0)*k*near*(.5+hv);
  /* where the blow itself fell there are no plates left, only grit */ if(cr>.01){ float g1=vn(vW*23.),g2=vn(vW*57.); vec3 dn=vec3(vn(vW*26.+3.)-.5,0.,vn(vW*26.+11.)-.5)*1.5+vec3(vn(vW*61.+3.)-.5,0.,vn(vW*61.+11.)-.5)*.9; nn=normalize(mix(nn,normalize(n+dn),cr*k*.85)); al=mix(al,al*(uMat==0?vec3(1.25,1.19,1.10):vec3(.70,.63,.56))*(.45+.55*g1+.45*g2),cr*k*.85); ro=mix(ro,.97,cr*k); }
  n=nn; }
 #endif
 if(uVM<.5&&uMat!=8&&uMat!=3&&uMat!=10){ // ---- what spells left behind: soot, heat, frost, water
  float f=.5,ch=0.; if(st.r+st.g+st.b+st.a>.002){ f=fbm3(vW*4.3); ch=smoothstep(.12,.6,st.r*(.6+.8*f)); al=mix(al,vec3(.012,.011,.011),ch*.92); ro=mix(ro,.97,ch); 
  float ht=st.g*st.g; float ck=smoothstep(.12,.0,abs(fbm3(vW*2.6)-.5)-.02*ht); em+=vec3(1.,.21,.03)*(ck*ht*22.+ht*ht*3.)*(.7+.3*sin(uTime*2.+f*20.));
  float fz=smoothstep(.18,.62,st.b*(.55+.9*f)); if(fz>.01){vec3 ic=lin(textureLod(uA,vec3(vW.xz*.4+vW.y*.3,5.),1.).rgb);al=mix(al,ic*.95+.12,fz*.85);ro=mix(ro,.28,fz);n=normalize(mix(n,vN,fz*.35));wetK*=1.-fz;}
  wetK=max(wetK,sat(st.a*1.6)); } else if(uSnow>.01)f=fbm3(vW*4.3);
  float prt=0.; vec4 mk=vec4(0); if(uMat<2&&vN.y>.55&&dist<34.){ vec2 mu=vW.xz/(2.*uMk)+.5; mk=textureLod(uMarks,mu,0.); if(mk.a>.01&&uMat==1)al*=mix(vec3(1.),vec3(.50,.55,.44),mk.a*(1.-mk.b)*(1.-mk.g*.4));
   if(mk.r>.004||textureLod(uMarks,mu+vec2(.002),0.).r>.004){ float e=1.1/2048.; float rx=textureLod(uMarks,mu+vec2(e,0.),0.).r-textureLod(uMarks,mu-vec2(e,0.),0.).r,rz=textureLod(uMarks,mu+vec2(0.,e),0.).r-textureLod(uMarks,mu-vec2(0.,e),0.).r; prt=smoothstep(.03,.55,mk.r); if(uMat==1||uSnow>.3){ n=normalize(n+vec3(rx,0.,rz)*(uSnow>.3?1.5:1.15)*sat(1.7-dist*.06)); al*=1.-.42*prt; }else al=mix(al,al*vec3(.42,.36,.29),prt*.85); } }
  float up=smoothstep(.72,.96,n.y); float pud=0.; if(uMat==9)up=0.; if(uMat<2&&up>0.&&vW.y<=2.2)pud=smoothstep(.50,.60,fbm3(vec3(vW.xz*.21,1.7))+st.a*.4)*up*(1.-ch*.6)*sat(max(uRain*1.3,uSoil.w)+.08)*(1.-.5*mk.a);pud=max(pud,prt*uRain*.55*float(uMat==1));
  if(uSnow>.01){float sn=smoothstep(.55,.95,n.y+.42*(fbm3(vW*1.7)-.5)+.20*(fbm3(vW*9.)-.5)-(1.-uSnow)*1.1)*(1.-sat(st.g*2.5))*(1.-sat(st.a*2.))*(1.-ch*.8);if(uMat==7)sn*=.35;if(uMat==9)sn=uSnow*smoothstep(.25,.8,vEx.x)*.8*(1.-vI.w);sn*=1.-.52*prt;if(uMat==4)sn*=.8;al=mix(al,vec3(.74,.79,.86)*(.9+.2*f),sn);ro=mix(ro,.82,sn);me*=1.-sn;n=normalize(mix(n,vN,sn*.55));wetK*=1.-sn;pud*=1.-uSnow;}
  float w=max(wetK*.75,pud); al*=mix(1.,.50,w*(1.-me)); ro=mix(ro,mix(.42,.035,pud),w); if(pud>.02){vec2 rp=NEAR(16.)&&uFall>.02?ripple(vW.xz)*min(uFall,1.5)*.14:vec2(0);n=normalize(mix(n,normalize(vec3(rp.x,1.,rp.y)),pud*.96));}
 }
 #if MATID==0||MATID==1
 if(uMat<2&&vN.y>.55&&dist<26.){ /* where feet have stood. Each print is a shape, not a picture, and stays sharp however close one looks */ vec2 gp=(vW.xz/(2.*uMk)+.5)*256.; ivec2 gc=ivec2(floor(gp)); if(gc.x>=0&&gc.y>=0&&gc.x<256&&gc.y<256)for(int k=0;k<4;k++){ vec4 F=texelFetch(uFt,gc*2+ivec2(k&1,k>>1),0); if(F.w<=0.)continue; vec2 r=vW.xz-F.xy; if(dot(r,r)>.040)continue; float a=mod(F.z,1024.)/1024.*6.28318,c=floor(F.z/1024.),kd=floor(c*.5),sd=mod(c,2.)*2.-1.,age=mod(uTime-floor(F.w/128.)*.25,4096.),dp=mod(F.w,128.)/127.; float fd=1.-smoothstep(kd==3.?3.:kd==4.?18.:45.,kd==3.?13.:kd==4.?45.:(uFall>.3?70.:120.),age); if(fd<=0.)continue; fd*=dp; vec2 f=vec2(-sin(a),-cos(a)),rt=vec2(cos(a),-sin(a)); vec2 p=vec2(dot(r,rt)*sd,dot(r,f)); p+=(vec2(vn(vec3(vW.xz*48.,1.)),vn(vec3(vW.xz*48.,7.)))-.5)*(kd==1.?.010:.006); float e=max(.0022,dist*.0011); vec2 h=tread(p); float lod=smoothstep(26.,16.,dist);
  if(kd<3.){ vec2 g=vec2(tread(p+vec2(e,0.)).x-h.x,tread(p+vec2(0.,e)).x-h.x)/e*(kd==1.?.046:kd==2.?.024:.021)*fd; vec2 wg=rt*g.x*sd+f*g.y; n=normalize(n-vec3(wg.x,0.,wg.y)*1.15*lod); float dk=max(-h.x,0.)*fd*lod; al*=1.-(kd==1.?.34:.50)*dk; if(kd==0.){ al=mix(al,al*vec3(.80,.72,.62),dk); ro=mix(ro,mix(.95,.20,sat(uRain*1.4)),smoothstep(.4,.95,dk)); } }
  else if(kd==3.){ float k3=h.y*fd*lod*.85; al*=1.-.48*k3; ro=mix(ro,.24,k3); }
  else { float k4=h.y*fd*lod*smoothstep(.22,.55,vn(vec3(vW.xz*90.,3.))+.35*fd); al=mix(al,uSoil.rgb*vec3(.085,.062,.040),k4*.85); ro=mix(ro,.93,k4); } } }
 #endif
 if(dot(n,V)<0.)n=normalize(n-V*dot(n,V)*1.02);
 o0=vec4(sqrt(sat3(al)),uVM>.5?1.:(uMat==8||uMat==7||uMat==10?.5:0.)); o1=vec4(octE(n),ro,me); o2=vec4(em,dot(vW-uCam,uCamF)); }
`;
export const SHF = `void main(){}`;

// ---------- half-resolution ray tracing: one bounce of global light, sampled spell lights with traced shadows, traced reflections
export const RT = /* glsl */`
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS; in vec2 vUv;
uniform sampler2D g0,g1,g2,gD,uPrev,uPrevZ; uniform vec2 uFull; uniform int uSteps; uniform float uSpecOn;
vec3 wpos(vec2 uv,float z){vec4 p=uInvVP*vec4(uv*2.-1.,z*2.-1.,1.);return p.xyz/p.w;}
vec3 cosH(vec3 n,vec2 u){float a=u.x*2.*PI,z=u.y*2.-1.;float r=sqrt(max(0.,1.-z*z));return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999);}
bool prevHit(vec3 p,out vec3 c){vec4 q=uPrevVP*vec4(p,1.);if(q.w<.1)return false;vec2 u=q.xy/q.w*.5+.5;if(any(lessThan(u,vec2(.01)))||any(greaterThan(u,vec2(.99))))return false;float z=textureLod(uPrevZ,u,0.).z;if(abs(z-q.w)>.32+.02*q.w)return false;c=min(textureLod(uPrev,u,0.).rgb,vec3(14.));return true;}
vec3 shade(vec3 p,vec3 n,int id,float r){ vec3 c; if(prevHit(p-n*.05,c))return c; vec3 a=pal(id); vec4 st=textureLod(uState,(p-OG)/(GR*VS),0.); a=mix(a,vec3(.015),sat(st.r*1.4)); a=mix(a,vec3(.6,.7,.75),sat(st.b));
 vec3 L=uSunC*max(dot(n,uSunD),0.)*sunVis(p+n*.12)/PI+skyL(n)*.22*(n.y*.5+.6); 
 for(int i=0;i<min(uN,LS_N);i++){vec3 l=uLP[i].xyz-p;float d2=dot(l,l);float d=sqrt(d2);if(d<uLC[i].w)L+=uLC[i].rgb*max(dot(n,l/d),0.)/(d2+.3)/PI*sat(1.-d/uLC[i].w)*.8;}
 return a*L+vec3(1.,.21,.03)*st.g*st.g*4.; }
float ggxD(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d);}
void main(){ ivec2 px=ivec2(vUv*uFull); float z=texelFetch(gD,px,0).r; if(z>=1.){oD=vec4(0);oS=vec4(0);return;}
 vec3 P=wpos((vec2(px)+.5)/uFull,z); vec4 b=texelFetch(g1,px,0); vec3 N=octD(b.xy); float ro=b.z,me=b.w; vec3 V=normalize(uCam-P); float dist=length(uCam-P); vec2 fc=gl_FragCoord.xy;
 vec4 r0=bn(fc,0),r1=bn(fc,1),r2=bn(fc,2); vec3 O=P+N*(.055+.004*dist); vec3 D=vec3(0),Sx=vec3(0); float t; vec3 hn; int id; float vm=texelFetch(g0,px,0).a;
 // --- indirect
 vec3 d=cosH(N,r0.xy); vec3 g; if(trace(O,d,38.,uSteps,t,hn,id)){g=shade(O+d*t,hn,id,r0.z);} else g=skyL(d); if(vm<.4&&caps(O,d,min(t,6.)))g*=.12; D+=min(g,vec3(9.));
 // --- one light picked by resampling, shadowed by a traced ray
 float W=0.,pick=0.; int k=-1; float rr=r1.x; for(int i=0;i<uN;i++){vec3 l=uLP[i].xyz-P;float d2=dot(l,l),dl=sqrt(d2);if(dl>uLC[i].w)continue;l/=dl;float nl=vm>.8?sat((dot(N,l)+.6)/1.6):max(dot(N,l),0.);float fo=sat(1.-dl/uLC[i].w);vec3 H=normalize(l+V);float sp=ro<.6?.12*ggxD(max(dot(N,H),0.),max(ro*ro,.03)):0.;float w=lum(uLC[i].rgb)*(nl+min(sp,3.)*step(.001,nl))/((vm>.8?max(d2,.32)*2.6:d2)+.08)*fo+1e-7;W+=w;if(rr*W<w){k=i;pick=w;rr=rr*W/w;}else rr=(rr*W-w)/max(W-w,1e-9);}
 if(k>=0&&W>1e-6){ vec3 j=normalize(r2.xyz*2.-1.+1e-3)*uLP[k].w*.7; vec3 l=uLP[k].xyz+j-P; float d2=dot(l,l),dl=sqrt(d2); l/=dl; float nl=max(dot(N,l),0.); if(vm>.8){nl=sat((dot(N,l)+.6)/1.6);d2=max(d2,.32)*2.6;}
  if(nl>0.){ bool h=trace(O,l,max(dl-uLP[k].w-.35,.02),uSteps,t,hn,id)||(vm<.8&&caps(O,l,dl-.3)); 
   if(!h&&vm<.8){ // short screen-space contact ray keeps small stones grounded
    float len=min(.55,dl*.7); for(int i=1;i<=7;i++){vec3 q=P+N*.01+l*len*(float(i)-r2.w*.8)/7.;vec4 c=uVP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;float zz=texelFetch(g2,ivec2(u*uFull),0).a;float e=c.w-zz;if(e>.018+.002*dist&&e<.22&&zz>.02){h=true;break;}} }
   if(!h){ float at=sat(1.-dl/uLC[k].w)/(d2+.08); vec3 L=uLC[k].rgb*at*nl*(W/pick); D+=min(L/PI,vec3(vm>.8?3.5:60.)); vec3 H=normalize(l+V); float a=max(ro*ro,.035+uLP[k].w*.06),nv=max(dot(N,V),.05); float vis=.25/mix(nv*nl,1.,a*.5+.02); Sx+=min(L*ggxD(max(dot(N,H),0.),a)*vis,vec3(40.)); } } }
 // --- reflection
 if(ro<.5&&uSpecOn>.5){ float a=ro*ro; vec2 u=r1.yz; float ph=2.*PI*u.x,ct=sqrt((1.-u.y*.85)/(1.+(a*a-1.)*u.y*.85)),stt=sqrt(max(0.,1.-ct*ct)); vec3 T=normalize(abs(N.y)<.9?cross(N,vec3(0,1,0)):cross(N,vec3(1,0,0))),B=cross(N,T); vec3 H=normalize(T*cos(ph)*stt+B*sin(ph)*stt+N*ct); vec3 R=reflect(-V,H); if(dot(R,N)<.01)R=reflect(-V,N);
  vec3 c=vec3(0); bool got=false; float pt=0.; float th=0.;
  if(!got){ if(trace(O,R,60.,uSteps,t,hn,id)){c=shade(O+R*t,hn,id,r0.w);th=t;} else {c=min(sky(R),vec3(5.));th=60.;} }
  for(int i=0;i<uN;i++){vec3 oc=O-uLP[i].xyz;float rad=uLP[i].w;float bb=dot(oc,R),cc=dot(oc,oc)-rad*rad,h=bb*bb-cc;if(h>0.){float tt=-bb-sqrt(h);if(tt>0.&&tt<th)c+=uLC[i].rgb*.25/(rad*rad+.05)*smoothstep(0.,.6,h/(rad*rad));}}
  Sx+=min(c,vec3(20.)); } else if(me>.3||ro<.75) Sx+=g*.9;
 if(bad(D))D=vec3(0); if(bad(Sx))Sx=vec3(0);
 oD=vec4(D,1.); oS=vec4(Sx,1.); }
`;
export const TEMPORAL = /* glsl */`
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS; layout(location=2) out vec4 oG; in vec2 vUv;
uniform sampler2D tD,tS,hD,hS,hG,g0,g1,g2,gD; uniform vec2 uFull,uHalf; uniform float uReset;
void main(){ ivec2 px=ivec2(gl_FragCoord.xy),fp=ivec2(vUv*uFull); float z=texelFetch(gD,fp,0).r; vec4 cd=texelFetch(tD,px,0),cs=texelFetch(tS,px,0); vec4 b=texelFetch(g1,fp,0); float lz=texelFetch(g2,fp,0).a; oG=vec4(b.xy,lz,b.z);
 if(z>=1.){oD=vec4(0);oS=vec4(0);oG.z=1e4;return;}
 vec4 w=uInvVP*vec4((vec2(fp)+.5)/uFull*2.-1.,z*2.-1.,1.); vec3 P=w.xyz/w.w; vec4 q=uPrevVP*vec4(P,1.); vec2 u=q.xy/q.w*.5+.5; float fl=texelFetch(g0,fp,0).a; if(fl>.8)u=vUv; vec3 N=octD(b.xy);
 vec3 m1=vec3(0),m2=vec3(0),s1=vec3(0),s2=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=min(texelFetch(tD,px+ivec2(x,y),0).rgb,vec3(30.));m1+=c;m2+=c*c;c=min(texelFetch(tS,px+ivec2(x,y),0).rgb,vec3(30.));s1+=c;s2+=c*c;} m1/=9.;s1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.)),ss=sqrt(max(s2/9.-s1*s1,0.));
 vec4 ad=vec4(0),as=vec4(0); float ws=0.; if(uReset<.5&&all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){ vec2 f=u*uHalf-.5; ivec2 i=ivec2(floor(f)); vec2 r=fract(f); for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);ivec2 c=clamp(i+o,ivec2(0),ivec2(uHalf)-1);vec4 g=texelFetch(hG,c,0);float bw=(o.x==1?r.x:1.-r.x)*(o.y==1?r.y:1.-r.y);float ok=step(abs(g.z-q.w),.06*q.w+.08)*step(.72,dot(octD(g.xy),N));if(fl>.8)ok=step(.5,dot(octD(g.xy),N));bw*=ok;ad+=texelFetch(hD,c,0)*bw;as+=texelFetch(hS,c,0)*bw;ws+=bw;} }
 float n=0.; if(ws>.01){ad/=ws;as/=ws;n=ad.a;ad.rgb=clamp(ad.rgb,m1-sd*2.2-.02,m1+sd*2.2+.02);as.rgb=clamp(as.rgb,s1-ss*1.6-.02,s1+ss*1.6+.02);}
 n=min(n+1.,fl>.4?7.:22.); float a=1./n, as2=max(1./n,b.z<.1?.16:.09); oD=vec4(mix(ad.rgb,min(cd.rgb,vec3(40.)),a),n); oS=vec4(mix(as.rgb,min(cs.rgb,vec3(40.)),as2),n); if(bad(oD))oD=vec4(0,0,0,1); if(bad(oS))oS=vec4(0,0,0,1); if(bad(oG))oG=vec4(0,0,1e4,1); }
`;
export const ATROUS = /* glsl */`
layout(location=0) out vec4 oD; layout(location=1) out vec4 oS; in vec2 vUv; uniform sampler2D tD,tS,tG; uniform int uStep; uniform vec2 uHalf;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(tG,p,0),d0=texelFetch(tD,p,0),s0=texelFetch(tS,p,0); if(g.z>9e3){oD=d0;oS=s0;return;} vec3 N=octD(g.xy); float l0=lum(d0.rgb),q0=lum(s0.rgb); float young=1.+6./d0.a; float dz=max(abs(texelFetch(tG,p+ivec2(1,0),0).z-g.z),abs(texelFetch(tG,p+ivec2(0,1),0).z-g.z)); dz=min(dz,.25)+.012*g.z*.4;
 vec3 D=d0.rgb*.25,S=s0.rgb*.25; float wd=.25,ws=.25; float rs=sat(g.w*2.6-.02);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ if(x==0&&y==0)continue; ivec2 q=p+ivec2(x,y)*uStep; if(any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(uHalf))))continue; vec4 e=texelFetch(tG,q,0); float k=(x==0||y==0)?.125:.0625; float w=k*pow(max(dot(octD(e.xy),N),0.),42.)*exp(-abs(e.z-g.z)/(dz*float(uStep)*1.6)); vec4 c=texelFetch(tD,q,0),s=texelFetch(tS,q,0);
  float a=w*exp(-abs(lum(c.rgb)-l0)/((.10+.55*l0)*young)); D+=c.rgb*a; wd+=a; a=w*exp(-abs(lum(s.rgb)-q0)/((.05+.5*q0)*young))*rs*exp(-abs(e.w-g.w)*14.); S+=s.rgb*a; ws+=a; }
 oD=vec4(D/wd,d0.a); oS=vec4(S/ws,s0.a); }
`;
// ---------- volumetric light: marched fog with sun shafts and every spell light
export const VOL = /* glsl */`
out vec4 o; in vec2 vUv; uniform sampler2D g2,hV; uniform vec2 uFull; uniform float uFog,uReset;
#ifdef MOB
#define LV_N 4
#else
#define LV_N 6
#endif
/* does this light reach this point of the air, or is there stone in between */
float lv(vec3 p,vec3 l,float dl,float w,float j){ float e=max(dl-w-.45,0.); if(e<.3)return 1.; vec3 d=l/dl; for(int i=0;i<LV_N;i++){ float t=e*(float(i)+j)/float(LV_N); ivec3 c=ivec3(floor((p+d*t-uOG)/${VS})); if(any(lessThan(c,ivec3(0)))||any(greaterThanEqual(c,ivec3(uGR))))continue; if(texelFetch(uVox,c,0).r>.002)return 0.; } return 1.; }
void main(){ float z=texelFetch(g2,ivec2(vUv*uFull),0).a; if(z<=0.||z>70.)z=70.; vec4 a=uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); float cz=dot(d,uCamF); float T=min(z/max(cz,.2),62.); vec4 r=bn(gl_FragCoord.xy,3); const int S=VL_N; vec3 L=vec3(0); float tr=1.; float pt=0.; float mu=dot(d,uSunD); float ph=mix(.09,.55*pow(sat(mu*.5+.5),7.)+.06,.8);
 for(int i=0;i<S;i++){ float f=(float(i)+r.x)/float(S); float t=T*f*f*.65+T*f*.35; float dt=t-pt; pt=t; vec3 p=uCam+d*t; float rad=length(p.xz)-uSpan+22.7; float fn=fbm3((p-vec3(uDrift.x,uTime*.02,uDrift.y))*.17+vec3(uTime*.03,0.,uTime*.02)); float veil=uVeil>.01?1.+uVeil*2.6*smoothstep(.46,.80,vn(vec3((p.x-uDrift.x*3.2)*.11,p.y*.035-uTime*.12,(p.z-uDrift.y*3.2)*.11))):1.; float de=uFog*veil*(uBank*exp(-max(p.y+.35,0.)*1.25)*smoothstep(.40,.66,fn)+exp(-max(p.y+1.,0.)*.21)*(.25+1.5*smoothstep(.3,.75,fn))+.07+.62*smoothstep(27.,46.,rad)*exp(-max(p.y+6.,0.)*.06));
  vec4 sc=uShM*vec4(p,1.); float v=any(greaterThan(abs(sc.xyz-.5),vec3(.5)))?1.:textureLod(uShadow,vec3(sc.xy,sc.z-.001),0.); vec3 s=uSunC*vec3(.80,.92,1.12)*v*ph*.50+uAmb*1.2+uFlash*vec3(.3,.36,.5)*.5; s*=uFogC;
  for(int k=0;k<min(uN,LS_N+LS_N);k++){vec3 l=uLP[k].xyz-p;float d2=dot(l,l);float dl=sqrt(d2);if(dl<uLC[k].w){vec3 g=uLC[k].rgb*.052*sat(1.-dl/uLC[k].w)/(d2+uLP[k].w*uLP[k].w+.25); if(max(g.r,max(g.g,g.b))>.004)g*=lv(p,l,dl,uLP[k].w,fract(r.y+float(i)*.618+float(k)*.37)); s+=g;}}
  float e=exp(-de*dt); L+=tr*(1.-e)*s; tr*=e; }
 vec4 c=vec4(L,tr); vec4 q=uPrevVP*vec4(uCam+d*min(T,24.),1.); vec2 u=q.xy/q.w*.5+.5; if(uReset<.5&&all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec4 h=textureLod(hV,u,0.);c=mix(c,h,.86*step(length(h.rgb-c.rgb),1.5+length(c.rgb)*3.));} if(bad(c))c=vec4(0,0,0,1); o=c; }
`;
export const COMPOSITE = /* glsl */`
layout(location=0) out vec4 o; in vec2 vUv; uniform sampler2D g0,g1,g2,gD,tD,tS,tG,tV,uSkyD; uniform vec2 uFull,uHalf;
vec3 env(vec3 f,float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;vec2 ab=vec2(-1.04,1.04)*a+c.zw;return f*ab.x+ab.y;}
float sh(vec3 p,vec3 n,vec2 px){vec4 s=uShM*vec4(p+n*.05,1.);if(any(greaterThan(abs(s.xyz-.5),vec3(.5))))return 1.;float a=bn(px,2).x*6.2832;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));float v=0.;for(int i=0;i<SH_N;i++){float r=sqrt((float(i)+.5)/float(SH_N)),t=float(i)*2.39996;v+=textureLod(uShadow,vec3(s.xy+R*vec2(cos(t),sin(t))*r*.00105,s.z-.0011),0.);}return v/float(SH_N);}
// what the half-size rays are too coarse for: joints, folds, the foot of a pebble
float nook(vec3 P,vec3 N,float z,vec2 fc){ vec4 q=uInvVP*vec4(1.,vUv.y*2.-1.,1.,1.),q0=uInvVP*vec4(-1.,vUv.y*2.-1.,1.,1.),r=uInvVP*vec4(vUv.x*2.-1.,1.,1.,1.),r0=uInvVP*vec4(vUv.x*2.-1.,-1.,1.,1.); vec3 e=q.xyz/q.w-uCam,e0=q0.xyz/q0.w-uCam,f=r.xyz/r.w-uCam,f0=r0.xyz/r0.w-uCam; e/=dot(e,uCamF);e0/=dot(e0,uCamF);f/=dot(f,uCamF);f0/=dot(f0,uCamF); vec3 dx=e-e0,dy=f-f0,d=(P-uCam)/z; float R=.20+.012*z,pr=clamp(R/(z*length(dy))*uFull.y,3.,uFull.y*.09),j=bn(fc,5).x*6.2832,o=0.; float jr=bn(fc,6).y; for(int i=0;i<NK_N;i++){ float u=(float(i)+.3+.7*jr)/float(NK_N),t=float(i)*2.39996+j; vec2 k=vec2(cos(t),sin(t))*pr*sqrt(u); ivec2 s=ivec2(fc+k); if(any(lessThan(s,ivec2(0)))||any(greaterThanEqual(s,ivec2(uFull))))continue; float zz=texelFetch(g2,s,0).a; if(zz<=0.)continue; vec2 du=(vec2(s)+.5-fc)/uFull; vec3 w=uCam+(d+dx*du.x+dy*du.y)*zz-P; float l=dot(w,w); o+=max(dot(w,N)-.004*z-.004,0.)/(l+.0012)*sqrt(l)*sat(1.-l/(R*R*1.7)); } return sat(1.-o*.235*9./float(NK_N)); }
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); float z=texelFetch(gD,px,0).r; vec4 a=uInvVP*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 P=a.xyz/a.w; vec3 c; vec4 v=vec4(0); { float ez=texelFetch(g2,px,0).a; if(ez<=0.||ez>70.)ez=70.; vec2 vs=vec2(textureSize(tV,0)); float vw=0.; for(int i=0;i<VU_N;i++){ vec2 e=i==0?vec2(0):(bn(gl_FragCoord.xy,4+i).xy-.5)*3.; ivec2 q=clamp(ivec2(floor(vUv*vs+e)),ivec2(0),ivec2(vs)-1); float zz=texelFetch(g2,ivec2((vec2(q)+.5)/vs*uFull),0).a; if(zz<=0.||zz>70.)zz=70.; float k=1./(1e-3+pow(abs(zz-ez)/(ez*.07+.12),2.)*4.+.25); v+=texelFetch(tV,q,0)*k; vw+=k; } v/=vw; }
 if(z>=1.){ vec4 f=uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w-uCam); c=sky(d); if(d.y>0.){ float raw=lum(c)/max(lum(uSkyT.rgb),1e-5); vec2 su=vec2(atan(d.x,-d.z)/(2.*PI)+.62+uSkyR,acos(clamp(d.y,-1.,1.))/PI*2.); float lodf=.6; c*=exp((textureLod(uSkyD,su,lodf).r-.5)*1.45); c*=mix(.80,1.,smoothstep(.7,.05,d.y)); vec2 q=d.xz/(d.y+.22);float n1=fbm3(vec3(q*1.4+uTime*.006,2.)),n2=fbm3(vec3(q*4.3-uTime*.01,5.));float cl=smoothstep(.35,.8,n1*.7+n2*.3);c=mix(c,c*(.45+.9*n2),cl*.55*uCloud*smoothstep(.0,.35,d.y)); float gap=smoothstep(.95,.18,raw*(1.+.5*n1)); float sd=dot(d,uSunD); if(uStar>.001){ vec3 q=d*170.,ce=floor(q); float h=h31(ce); vec3 off=vec3(h31(ce+7.),h31(ce+13.),h31(ce+29.))*.6+.2; float r=length(fract(q)-off); c+=uStar*gap*smoothstep(.0,.12,d.y)*step(.984,h)*smoothstep(.36,.05,r)*(.22+3.2*pow(fract(h*731.),7.))*mix(vec3(1.,.86,.72),vec3(.74,.86,1.),fract(h*97.));
   { /* the faint crowd of the galaxy, its dust lanes, now and then a curtain of light in the north, now and then something that falls */ float hz=smoothstep(.02,.30,d.y),bd=dot(d,normalize(vec3(.62,.34,-.71))),bn=exp(-bd*bd*26.),dst=fbm3(d*7.+3.),fn=vn(d*41.)*.6+vn(d*97.)*.4; float mw=bn*(.35+.65*smoothstep(.30,.70,dst*.6+fn*.45))*(1.-.75*exp(-pow((bd+.03-.10*(fn-.5))/.055,2.))); c+=uStar*gap*hz*mw*mix(vec3(.030,.042,.085),vec3(.105,.100,.125),bn*fn*1.5)*.9; vec3 q2=d*430.,c2=floor(q2); float h2=h31(c2+3.); c+=uStar*gap*hz*step(.965-.13*bn,h2)*smoothstep(.55,.1,length(fract(q2)-.5))*(.06+.34*bn*fract(h2*517.))*vec3(.85,.92,1.);
    float north=smoothstep(-.15,.75,dot(normalize(d.xz+1e-4),vec2(.5,.866)))*smoothstep(.02,.16,d.y)*smoothstep(.95,.35,d.y),on=smoothstep(.35,.8,sin(uTime*.021)*.5+.55); if(north*on>.01){ vec2 a=d.xz/(d.y+.42)*1.5; float w=fbm3(vec3(a*.9,uTime*.030)),k=fbm3(vec3(a*vec2(.8,.8)+w*1.6,uTime*.045+4.)),r=1.-abs(k*2.-1.); r=smoothstep(.78,1.,r); float an=atan(d.x,-d.z),ray=.25+1.15*smoothstep(.20,.80,vn(vec3(an*21.+w*9.,uTime*.09,d.y*1.1)))*(.7+.6*vn(vec3(an*62.+w*22.,uTime*.25,1.))); c+=uStar*(.35+.65*gap)*north*on*r*ray*mix(vec3(.018,.27,.135),vec3(.105,.045,.20),smoothstep(.20,.75,d.y+.25*(k-.5)))*.55; }
    float ts=floor(uTime/9.),ft=fract(uTime/9.)*9.; if(ft<.7){ float a=fract(sin(ts*91.7)*437.5)*6.2832,e=.45+.4*fract(sin(ts*37.3)*913.1); vec3 p0=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e)),tv=normalize(cross(p0,vec3(sin(a*3.),.35,cos(a*3.)))),p1=normalize(p0+tv*ft*.62); vec3 pd=d-p1; float al=dot(pd,-tv),ac=length(pd+tv*al); c+=uStar*gap*vec3(.9,.95,1.)*smoothstep(.0022,.0,ac)*step(0.,al)*exp(-al*16.)*smoothstep(.7,.35,ft)*2.2; } }
   float m=acos(clamp(sd,-1.,1.))/.030; if(m<1.){ vec3 T=normalize(cross(uSunD,vec3(0,1,0))),B=cross(T,uSunD); vec2 mp=vec2(dot(d,T),dot(d,B))/.030; float mz=sqrt(1.-m*m); float ma=fbm3(vec3(mp*2.1,mz*2.+4.)); c=mix(c,vec3(.95,.97,1.)*(.50+.75*smoothstep(.30,.62,ma))*(.65+.35*mz)*1.5,uStar*smoothstep(1.,.90,m)*(.35+.65*gap)); } c+=uStar*vec3(.10,.14,.21)*(exp(-max(m-1.,0.)*.55)*.30+.05*pow(sat(sd),24.)); } c+=uDisc*uSunC*(.55*pow(sat(sd),900.)+.05*pow(sat(sd),30.))*(.3+.7*gap); } o=vec4(c*mix(1.,v.a,.75)+v.rgb*.8,1.); return; }
 vec4 A=texelFetch(g0,px,0),B=texelFetch(g1,px,0),E=texelFetch(g2,px,0); vec3 al=A.rgb*A.rgb,N=octD(B.xy); float ro=B.z,me=B.w; vec3 V=normalize(uCam-P);
 vec2 f=vUv*uHalf-.5; ivec2 i=ivec2(floor(f)); vec2 r=fract(f); vec3 D=vec3(0),S=vec3(0); float w=0.; for(int k=0;k<4;k++){ivec2 q=ivec2(k&1,k>>1);ivec2 cc=clamp(i+q,ivec2(0),ivec2(uHalf)-1);vec4 g=texelFetch(tG,cc,0);float bw=((q.x==1?r.x:1.-r.x)*(q.y==1?r.y:1.-r.y)+.02)*exp(-abs(g.z-E.a)*18./(.6+E.a*.35))*(pow(max(dot(octD(g.xy),N),0.),8.)+.004)+1e-6;D+=texelFetch(tD,cc,0).rgb*bw;S+=texelFetch(tS,cc,0).rgb*bw;w+=bw;} D/=w;S/=w; { float o=nook(P,N,E.a,gl_FragCoord.xy); vec3 mb=max(vec3(o),((al*2.04-.33)*o+(-4.8*al+.64))*o*o+(2.75*al+.69)*o); D*=mix(vec3(1.),mb,.90); S*=mix(1.,o,ro<.12?.35:.8); }
 float nv=max(dot(N,V),.03); vec3 F0=mix(vec3(.04),al,me); vec3 dc=al*(1.-me); float nl=max(dot(N,uSunD),0.); vec3 sun=vec3(0); if(nl>0.){float s=sh(P,N,gl_FragCoord.xy);if(s>0.&&A.a<.8&&E.a<26.){ float len=.10+.020*E.a,jt=bn(gl_FragCoord.xy,7).z; for(int i=0;i<CT_N;i++){ vec3 q=P+N*.006+uSunD*len*(float(i)+jt)/float(CT_N); vec4 e=uVP*vec4(q,1.); float zz=texelFetch(g2,ivec2((e.xy/e.w*.5+.5)*uFull),0).a,dl=e.w-zz; if(zz>.02&&dl>.004+.0012*E.a&&dl<.10+.01*E.a){s*=.12+.88*float(i)/float(CT_N);break;} } } if(s>0.){vec3 H=normalize(uSunD+V);float aa=max(ro*ro,.02),nh=max(dot(N,H),0.);float d=nh*nh*(aa*aa-1.)+1.;float sp=aa*aa/(PI*d*d)*.25/mix(nv*nl,1.,aa*.5+.02);vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);sun=uSunC*nl*s*(dc/PI+F*min(sp,30.));}}
 c=dc*D+S*env(F0,ro,nv)+sun+E.rgb; if(uFlash>0.)c+=al*uFlash*.10*(N.y*.5+.5); o=vec4(c*v.a+v.rgb,1.); if(bad(o))o=vec4(uAmb,1.); }
`;
// ---------- merge particles, bend light round singularities, heat haze
export const MERGE = /* glsl */`
out vec4 o; in vec2 vUv; uniform sampler2D tC,tT,tX,g2; uniform vec2 uFull; uniform vec4 uHC[2];
void main(){ vec2 u=vUv; vec2 h=textureLod(tX,vUv,0.).rg; u+=clamp(h,-.06,.06); float dark=1.; vec3 add=vec3(0);
 vec4 a=uInvVP*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam);
 for(int i=0;i<2;i++){ if(uHole[i].w<=0.)continue; vec3 c=uHole[i].xyz-uCam; float t=dot(c,d); if(t<.2)continue; if(texelFetch(g2,ivec2(vUv*uFull),0).a<dot(c,uCamF)-uHole[i].w*1.5&&texelFetch(g2,ivec2(vUv*uFull),0).a>0.)continue; vec3 q=d*t-c; float b=length(q),R=uHole[i].w; float df=2.1*R*R/max(b,.001)*smoothstep(R*6.,R*1.5,b); vec3 nd=normalize(d*t-q/max(b,1e-3)*df*1.0); vec4 p=uVP*vec4(uCam+nd*max(t,1.)*2.,1.); if(p.w>0.)u=mix(u,p.xy/p.w*.5+.5,smoothstep(R*6.,R*3.,b)); float e=b/R; dark*=smoothstep(.98,1.06,e); add+=uHC[i].rgb*(exp(-abs(e-1.09)*26.)*9.+exp(-max(e-1.1,0.)*4.)*.35)*step(1.,e); }
 u=clamp(u,vec2(.001),vec2(.999)); vec3 c=textureLod(tC,u,0.).rgb; vec4 t=textureLod(tT,vUv+clamp(h,-.06,.06),0.); c=c*dark+add; if(bad(c))c=uAmb; if(bad(t))t=vec4(0); o=vec4(clamp(c*(1.-sat(t.a))+t.rgb,0.,2e4),1.); }
`;
export const TAA = /* glsl */`
out vec4 o; in vec2 vUv; uniform sampler2D tC,tH,g0,g2,gD; uniform vec2 uFull; uniform float uReset;
vec3 Y(vec3 c){c=c/(1.+lum(c));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));} vec3 iY(vec3 c){c=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);return c/max(1.-lum(c),.004);}
vec4 cat(sampler2D t,vec2 uv,vec2 s){vec2 p=uv*s,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w=w1+w2,o=w2/w;vec2 a=(c-1.)/s,b=(c+o)/s,d=(c+2.)/s;vec4 r=texture(t,vec2(b.x,a.y))*w.x*w0.y+texture(t,vec2(a.x,b.y))*w0.x*w.y+texture(t,b)*w.x*w.y+texture(t,vec2(d.x,b.y))*w3.x*w.y+texture(t,vec2(b.x,d.y))*w.x*w3.y;return max(r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.);}
#ifdef MOB
/* the picture is kept at the full sharpness of the screen. Every frame is drawn a little coarser and a fraction of a pixel further along, and what it saw is put where it belongs:
   after a few frames every point of the fine picture has been looked at itself. uJ: where inside its pixel this frame looked, uOR: the fine picture */
uniform vec2 uJ,uOR; uniform sampler2D tT;
void main(){ vec2 lp=vUv*uFull-uJ; ivec2 px=clamp(ivec2(floor(lp)),ivec2(0),ivec2(uFull)-1); vec2 dl=lp-vec2(px)-.5; vec3 c0=Y(texelFetch(tC,px,0).rgb),m1=c0,m2=c0*c0; float w0=exp(-dot(dl,dl)*3.2); vec3 cs=c0*w0; float cw=w0; float bz=texelFetch(gD,px,0).r; ivec2 bp=px;
 for(int k=0;k<4;k++){ivec2 e=k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1);ivec2 q=clamp(px+e,ivec2(0),ivec2(uFull)-1);vec3 c=Y(texelFetch(tC,q,0).rgb);m1+=c;m2+=c*c;vec2 d=dl-vec2(e);float w=exp(-dot(d,d)*3.2);cs+=c*w;cw+=w;if((k&1)==(int(dl.x>0.)^int(dl.y>0.))){float z=texelFetch(gD,q,0).r;if(z<bz){bz=z;bp=q;}}} m1/=5.;vec3 s=sqrt(max(m2/5.-m1*m1,0.)); cs/=cw;
 vec2 bu=(vec2(bp)+.5+uJ)/uFull; vec4 w=uInvVP*vec4(bu*2.-1.,bz*2.-1.,1.),q=uPrevVP*vec4(w.xyz/w.w,1.); vec2 mv=q.xy/q.w*.5+.5-bu; float fl=texelFetch(g0,bp,0).a; if(fl>.8&&bz<1.)mv=vec2(0); vec2 u=vUv+mv; float sp=length(mv*uOR);
 /* how squarely this frame's look falls on this very point */ vec2 dh=dl*uOR/uFull; float hit=exp(-dot(dh,dh)*1.6); float a=mix(.030,.17,hit); if(fl>.4&&fl<.8)a=max(a,.20); if(fl>.8)a=max(a,.40); a=mix(a,.20,sat(sp*.012)); /* light and smoke move on their own: where they are, this moment counts more than the last ones */ { vec4 fx=textureLod(tT,vUv,0.); float k=bad(fx)?0.:sat(max(fx.a*.9,lum(fx.rgb)*1.4)); a=max(a,k*.52); } bool nw=uReset>.5||any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)));
 vec3 hr=nw?vec3(0):cat(tH,u,uOR).rgb; if(bad(hr)){hr=vec3(0);nw=true;} float g=fl>.4?1.:mix(1.7,1.1,sat(sp*.35)); vec3 h=Y(hr),lo=min(m1-s*g,cs),hi=max(m1+s*g,cs); h=clamp(h,lo,hi); o=vec4(iY(nw?cs:mix(h,cs,a)),1.); if(bad(o)||o.r>3e4)o=vec4(0,0,0,1); }
#else
void main(){ ivec2 px=ivec2(gl_FragCoord.xy); vec3 m1=vec3(0),m2=vec3(0),c0=vec3(0); float bz=1.; ivec2 bp=px; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(px+ivec2(x,y),ivec2(0),ivec2(uFull)-1);vec3 c=Y(texelFetch(tC,q,0).rgb);if(x==0&&y==0)c0=c;m1+=c;m2+=c*c;float z=texelFetch(gD,q,0).r;if(z<bz){bz=z;bp=q;}} m1/=9.;vec3 s=sqrt(max(m2/9.-m1*m1,0.));
 vec4 w=uInvVP*vec4((vec2(bp)+.5)/uFull*2.-1.,bz*2.-1.,1.); vec4 q=uPrevVP*vec4(w.xyz/w.w,1.); vec2 u=vUv+(q.xy/q.w*.5+.5-(vec2(bp)+.5)/uFull); float fl=texelFetch(g0,bp,0).a; if(fl>.8&&bz<1.)u=vUv; float a=fl>.4&&fl<.8?.18:.085; if(uReset>.5||any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1))))a=1.;
 vec3 hr=cat(tH,u,uFull).rgb; if(bad(hr)){hr=vec3(0);a=1.;} vec3 h=Y(hr); h=clamp(h,m1-s*1.25,m1+s*1.25); a=mix(a,.35,sat(length((u-vUv)*uFull)*.02)); o=vec4(iY(mix(h,c0,a)),1.); if(bad(o)||o.r>3e4)o=vec4(min(texelFetch(tC,px,0).rgb,vec3(3e4)),1.); if(bad(o))o=vec4(0,0,0,1); }
#endif
`;
export const DOWN = `out vec4 o;in vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float uK;void main(){vec3 c=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 s=textureLod(t,vUv+vec2(x,y)*px,0.).rgb;if(bad(s))s=vec3(0);float k=(x==0?2.:1.)*(y==0?2.:1.);if(uK>0.)k/=1.+lum(s);c+=s*k;w+=k;}o=vec4(c/w,1.);}`;
export const UP = `out vec4 o;in vec2 vUv;uniform sampler2D t,t2;uniform vec2 px;uniform float uK;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=textureLod(t,vUv+vec2(x,y)*px*1.1,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.);o=vec4(mix(textureLod(t2,vUv,0.).rgb,c/16.,uK),1.);}`;
export const EXPO = `out vec4 o;uniform sampler2D t,h;uniform float dt,uKey;void main(){float l=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<8;x++){vec2 u=(vec2(x,y)+.5)/vec2(8,6);float k=1.-.6*length(u-.5);float q=lum(textureLod(t,u,0.).rgb);if(bad(q))q=.1;l+=log(clamp(q,.002,1e3))*k;w+=k;}float a=exp(l/w);float e=clamp(.135*uKey/a,.42,2.2);float p=texelFetch(h,ivec2(0),0).r;if(bad(p)||!(p>0.)||p>9.)p=e;o=vec4(mix(p,e,1.-exp(-dt*(e<p?3.2:1.1))));}`;
export const FINAL = /* glsl */`
out vec4 o; in vec2 vUv; uniform sampler2D tC,tB,tE,tS; uniform vec4 uMV,uCn; uniform vec2 uFull,uOut; uniform float uHurt,uFade,uSharp,uDk; uniform vec3 uHC2;
vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=m*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
 float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.26,1.24,1.22)); v=l+(v-l)*1.0; float l2=dot(v,vec3(.2126,.7152,.0722)); v=max(l2+1.24*(v-l2),0.); const mat3 n=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return n*v;}
void main(){ float asp=uFull.x/uFull.y; vec2 u=vUv; vec2 c=u-.5;
#ifdef MOB
 vec2 px=1./vec2(textureSize(tC,0));
#else
 vec2 px=1./uFull;
#endif
 float ca=dot(c,c)*.0035*(1.+uHurt*3.)+uCn.x*.10*length(c); 
#ifdef MOB
 vec3 s=textureLod(tC,u,0.).rgb;
#else
 vec3 s=vec3(textureLod(tC,u+c*ca,0.).r,textureLod(tC,u,0.).g,textureLod(tC,u-c*ca,0.).b);
#endif

 vec3 a=textureLod(tC,u+vec2(px.x,0),0.).rgb,b=textureLod(tC,u-vec2(px.x,0),0.).rgb,d=textureLod(tC,u+vec2(0,px.y),0.).rgb,e=textureLod(tC,u-vec2(0,px.y),0.).rgb; vec3 mn=min(min(a,b),min(d,e)),mx=max(max(a,b),max(d,e)); vec3 am=(a+b+d+e)*.25; s=max(s+(s-am)*uSharp*SHP*sat(1.-lum(mx-mn)*.6),0.); s=clamp(s,mn*.7,mx*1.25+.01);
 /* shutter: a turning head and a blast both smear the frame, the edges more than what one looks at */
 #ifndef MOB
 { vec2 mv=uMV.xy*(.55+.9*length(c))+vec2(-c.y/asp,c.x*asp)*uMV.z+c*(uMV.w-uCn.x*smoothstep(.06,.62,length(c))); if(length(mv*uFull)>1.4){ float j=texelFetch(uBlue,ivec2(mod(gl_FragCoord.xy+float(uFrame)*vec2(3.7,9.1),128.)),0).r; vec3 a2=vec3(0.); for(int i=0;i<MB_N;i++){ vec3 q=textureLod(tC,u+mv*((float(i)+j)/float(MB_N)-.5),0.).rgb; a2+=bad(q)?vec3(0.):min(q,vec3(60.)); } s=a2/float(MB_N); } }
 #endif
 vec3 tb=textureLod(tB,u,0.).rgb; s=mix(s,tb,.075); float ex=texelFetch(tE,ivec2(0),0).r; if(bad(ex)||ex<=0.)ex=1.; if(bad(s))s=vec3(0); /* the glass in front of it all: a long thin streak through whatever is brighter than the lens can bear, and its faint ghosts */
 #ifndef MOB
 { vec3 st=vec3(0.); for(int i=-7;i<=7;i++){ float x=float(i); vec3 q=textureLod(tS,u+vec2(x*.030+sign(x)*x*x*.0016,0.),0.).rgb; if(!bad(q))st+=max(min(q,vec3(40.))-1.5/ex,0.)*exp(-abs(x)*.36); } st=mix(st,lum(st)*vec3(.55,.72,1.),.45); vec3 gh=vec3(0.); for(int i=0;i<3;i++){ vec2 g=.5-c*(.45+.55*float(i)); vec3 q=textureLod(tS,g,0.).rgb; float f=smoothstep(.62,.15,length(g-.5)); if(!bad(q))gh+=max(min(q,vec3(30.))-2.6/ex,0.)*f*(i==0?vec3(1.,.55,.30):i==1?vec3(.35,.8,.6):vec3(.5,.45,1.)); } s+=(st*.030+gh*.0028)*uCn.y; }
 #endif
 { /* the eye adapts to every part of a picture on its own: caves open up, fires keep their shape */ float lb=lum(tb)*.5+lum(textureLod(tS,u,0.).rgb)*.5; if(!bad(lb))ex*=clamp(pow(max(lb*ex,.004)/.20,-.20),.74,1.62); }
 s*=ex*1.12; float vg=1.-dot(c,c)*.78; /* while power is being gathered the rest of the world steps back */ ex*=1.; s*=1.-.62*sat(uDk-1.); vg*=1.-min(uDk,1.)*(.16+.62*smoothstep(.10,.75,length(c))); s*=vg; s=agx(s); s=mix(s,s*s*(3.-2.*s),.22);
 float l=lum(s); s=mix(s,s*vec3(.93,1.,1.09),(1.-l)*.35); s=mix(s,s*vec3(1.05,1.,.94),l*.4); s=mix(s,vec3(l*.7,l*.1,l*.08)+vec3(.16,0.,0.)*dot(c,c),uHurt*smoothstep(.12,.62,length(c))); 
 /* the instant of a great blow: the colour goes out of the film and the shadows close, for two or three pictures */ if(uCn.w>.01){ float l3=lum(s),k=smoothstep(.05,.66,l3); vec3 im=mix(vec3(.012,.013,.018),vec3(.93,.92,.88),k*k*(1.6-.6*k)); im=mix(im,s*1.05,.22); s=mix(s,im,uCn.w*.78*(.55+.45*smoothstep(.02,.40,length(c)))); }
 float g=(texelFetch(uBlue,ivec2(mod(gl_FragCoord.xy+float(uFrame)*vec2(5.3,7.1),128.)),0).r-.5); s+=g*(.018+.010*(1.-l)); s*=smoothstep(.5-uCn.z,.5-uCn.z-.0015,abs(vUv.y-.5)); o=vec4(sat3(s)*uFade,1.); }
`;
// ---------- particles: stateless flight integrated on the GPU, simulated flipbooks relit per element
export const PV = /* glsl */`
layout(location=0) in vec3 position; in vec4 iP,iV,iS,iA,iC,iD,iE; // iP pos,birth | iV vel,life | iS size0,size1,rot,spin | iA type,drag,grav,turb | iC rgb,emit | iD rgb2,alpha | iE flow id, a,b,c
uniform mat4 uVi,uPr; uniform float uClass; out vec2 vU; out vec4 vC; out vec3 vE,vLt; out float vF,vZ,vT,vA; flat out int vTy; out vec3 vWp; out float vRot; out float vSz; flat out float vS1; out vec3 vVl; out vec3 vCr,vCu;
vec3 curl(vec3 p,float t){vec3 q=p*.7;return vec3(vn(q+vec3(t,0,3.))-vn(q.zyx+vec3(5.,t,0.)),vn(q.yzx+vec3(0,9.,t))-vn(q+vec3(t,2.,7.)),vn(q.zxy+vec3(4.,t,1.))-vn(q.yxz+vec3(t,8.,0)));}
void main(){ float age=uTime-iP.w,L=abs(iV.w); int ty=int(iA.x); bool add=ty==0||ty==3||ty==4||ty==6||ty==7||ty==9; vT=age/L; vTy=ty; gl_Position=vec4(2,2,2,1); 
#ifdef FUSS
 if(age<0.||age>L||ty!=2)return;
#elif defined(FUSE)
 if(age<0.||age>L||ty>1)return;
#else
 if(age<0.||age>L||(uClass<.5)==add||ty<3)return;
#endif

 float k=max(iA.y,.001),e=(1.-exp(-k*age))/k; vec3 p=iP.xyz+iV.xyz*e+vec3(0,-iA.z*.5*age*age,0); vec3 vel=iV.xyz*exp(-k*age)+vec3(0,-iA.z*age,0); int fl=int(iE.x);
 if(fl==1){ // vortex: iP.xz is the axis, a=radius b=angular speed c=rise
  float a0=h31(iP.xyz+iV.xyz)*6.283+uTime*iE.z*(1.+.5*h11(iV.x)),h=iE.w*age*(.6+.8*h11(iP.w*91.)),r=iE.y*(.25+.10*h)*(1.+.25*sin(age*5.+a0)); p=iP.xyz+vec3(cos(a0)*r,h,sin(a0)*r); vel=vec3(-sin(a0),.4,cos(a0))*r*iE.z; }
 else if(fl==2){ // converge into a point
  float f=pow(vT,1.7); vec3 c=iE.yzw; vec3 d=iP.xyz-c; float a=f*5.; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a)); d.xz=R*d.xz; vec3 q=c+d*(1.-f); vel=(q-p)*4.; p=q; }
 else if(fl==3){ // mushroom cap roll
  float an=h31(iP.xyz+iV.xyz)*6.283,s=iE.y; float up=s*2.3*(1.-exp(-age*1.15))+age*.35; float r=s*(.35+.95*(1.-exp(-age*.95))); float ph=age*2.2/(1.+age*.35)+iV.x; float tr=s*.52*(.5+.5*h11(iV.z)); p=iP.xyz+vec3(cos(an)*(r+cos(ph)*tr),up+sin(ph)*tr*.8,sin(an)*(r+cos(ph)*tr)); vel=vec3(0,1,0); }
 p+=curl(p*1.1+iP.w,uTime*.35)*iA.w*min(age,1.6); if(fl==0){ float wk=ty==2?1.:ty==0||ty==1?.34:ty==3||ty==4?.7:0.; p.xz+=uWind.xy*uWind.z*wk*age*age*.95/(1.+age*.55); } 
 float gr=1.-exp(-vT*3.2); float sz=mix(iS.x,iS.y,gr/.959);
#ifdef FUSE
 if(ty==0)sz*=1.12;
#endif
 vec2 q=position.xy; vU=q*.5+.5; float ro=iS.z+iS.w*age; vRot=ro; vec4 v=uVi*vec4(p,1.); vZ=-v.z; vWp=p;
 if(ty==3||ty==5||ty==8){ vec2 sv=(uVi*vec4(vel,0.)).xy; float sl=length(vel); vec2 d=normalize(sv+1e-4); float ln=(ty==8?1.+sl*.07:1.+min(sl*(ty==5?.10:.16),14.)); v.xy+=(d*q.y*ln+vec2(d.y,-d.x)*q.x)*sz; }
 else { mat2 R=mat2(cos(ro),sin(ro),-sin(ro),cos(ro)); v.xy+=R*q*sz; if(ty==0)v.y+=sz*.35; }
 gl_Position=uPr*v; vSz=sz; vS1=max(iS.y,.01); vVl=vel; vCr=vec3(uVi[0][0],uVi[1][0],uVi[2][0]); vCu=vec3(uVi[0][1],uVi[1][1],uVi[2][1]); vC=iC; vE=iD.rgb; vA=abs(iD.a)*smoothstep(0.,.06,vT)*(ty==1||ty==2?1.:smoothstep(1.,.72,vT)); vF=(iV.w<0.?fract(age*.55+h11(iP.w)):min(vT,.999))*63.; if(ty==1)vF=mix(13.,63.,vT); if(ty==2)vF=mix(27.,63.,vT);
 vec3 l=uSunC*.10+uAmb*1.05; l+=uFlash*.3; vec3 ld=vec3(0,.12,0); if(!add){ for(int i=0;i<uN;i++){vec3 d=uLP[i].xyz-p;float d2=dot(d,d),dl=sqrt(d2);if(dl<uLC[i].w){vec3 c=uLC[i].rgb*.22*sat(1.-dl/uLC[i].w)/(d2+.6);l+=c;ld+=d/dl*lum(c);}}} vLt=l; vec3 s=(uVi*vec4(normalize(ld+uSunD*.06),0.)).xyz; float cc=cos(-ro),ss=sin(-ro); vec2 q2=mat2(cc,ss,-ss,cc)*s.xy; vE=mix(vE,vE,1.); vRot=atan(q2.y,q2.x); }
`;
export const PF = /* glsl */`
out vec4 o; in vec2 vU; in vec4 vC; in vec3 vE,vLt,vWp; in float vF,vZ,vT,vA,vRot,vSz; flat in float vS1; in vec3 vVl,vCr,vCu; flat in int vTy; uniform sampler2D g2; uniform vec2 uTr;
void main(){ if(vT<0.||vT>1.)discard; vec2 q=vU*2.-1.; float r=length(q); float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a; if(z<=0.)z=1e4; float soft=sat((z-vZ)*(vTy==3||vTy==6?8.:1.6))*sat((vZ-.12)*2.2); if(soft<=0.)discard; vec3 c=vec3(0); float a=0.;
 float li=cos(vRot),lj=sin(vRot);
 if(vTy<3)discard;
 else if(vTy==3){ float w=exp(-q.x*q.x*7.)*sat(1.-q.y*q.y); c=mix(vE,vC.rgb,w)*w*w*vC.w*vA; }
 else if(vTy==4){ float g=exp(-r*r*5.)-.0067; c=vC.rgb*max(g,0.)*vC.w*vA; }
 else if(vTy==5){ float w=exp(-q.x*q.x*6.)*sat(1.-abs(q.y)); float n=sat(1.-r); a=w*.55*vA; vec3 rf=skyL(normalize(vec3(q.x,1.,q.y)))*.5; c=(vLt*vC.rgb*1.6+rf*.25*n)*a+vE*vC.w*a; }
 else if(vTy==6){ float w=smoothstep(.16,.0,abs(r-.82+.02*sin(atan(q.y,q.x)*9.)))*smoothstep(1.,.8,r); c=vC.rgb*w*vC.w*vA; }
 else if(vTy==7){ float an=atan(q.y,q.x); float s=pow(abs(cos(an*2.)),26.)*exp(-r*3.2)+exp(-r*r*46.)*2.; c=vC.rgb*s*vC.w*vA*(.6+.4*sin(uTime*30.+vF)); }
 else if(vTy==8){ float n=fbm3(vec3(vU*vec2(3.,2.),vF*.13+vWp.x)); float w=smoothstep(1.,.35,r)*smoothstep(.34,.62,n); a=w*.85*vA; c=vC.rgb*vLt*(1.+1.5*n)*a+vE*vC.w*a; }
 else { float w=smoothstep(1.,.2,r)*(.6+.4*fbm3(vec3(vU*3.,uTime))); c=vC.rgb*w*vC.w*vA; }
 soft*=holeOcc(vWp); o=mist(vec4(c*soft,a*soft),vZ,z,gl_FragCoord.xy/uTr); }
`;
// ---------- fire. Every flame is first only a soft amount of burning gas in the air: how much, how hot, how far away, how it moves. All of it is added up, and then
// the whole is looked into once, step by step from front to back, through turbulence that rises with it (FIREF). Nothing in it is a picture, and nothing has an edge of its own
export const PFF = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec2 vU; in vec4 vC; in vec3 vE,vLt,vWp; in float vF,vZ,vT,vA,vRot,vSz; flat in float vS1; in vec3 vVl,vCr,vCu; flat in int vTy; uniform sampler2D g2; uniform vec2 uTr;
void main(){ if(vT<0.||vT>1.)discard; vec2 q=vU*2.-1.; float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a; if(z<=0.)z=1e4; float soft=sat((z-vZ)*1.8+.12)*sat((vZ-.12)*2.0); if(soft<=0.)discard; float w,heat,soot;
 if(vTy==0){ float x=q.x*(1.12+.62*q.y),y=q.y*.92+.14; w=exp(-(x*x*3.3+y*y*2.5))*smoothstep(1.,.45,abs(q.x))*smoothstep(1.,.5,abs(q.y)); heat=mix(1.08,.42,vT*vT)-.16*sat(q.y); soot=.10; }
 else { float r2=dot(q,q); w=exp(-r2*2.9)-.058; heat=sat(1.22-vT*1.55); soot=1.; w*=smoothstep(1.,.5,vT)*1.1; }
 /* each breath of gas carries its own lumps along with it */ w*=.35+1.3*vn(vec3(q*1.9,vF*9.7+vT*1.5)); w*=soft*vA; if(w<=.0015)discard; o0=vec4(vC.rgb*vC.w*w,w); o1=vec4(heat,vZ,vSz,0)*w; o2=vec4(vVl,soot)*w; }
`;
// smoke, gas, dust and mist in the same way: first how much of it hangs in the air, in which colour and light, then one look through all of it (SMOKEF)
export const PSF = /* glsl */`
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; in vec2 vU; in vec4 vC; in vec3 vE,vLt,vWp; in float vF,vZ,vT,vA,vRot,vSz; flat in float vS1; in vec3 vVl,vCr,vCu; flat in int vTy; uniform sampler2D g2; uniform vec2 uTr;
void main(){ if(vT<0.||vT>1.)discard; vec2 q=vU*2.-1.; float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a; if(z<=0.)z=1e4; float soft=sat((z-vZ)*1.4+.10)*sat((vZ-.12)*2.2)*smoothstep(.1,1.05,vZ/max(vSz,.2)); if(soft<=0.)discard;
 float r2=dot(q,q),w=(exp(-r2*2.2)-.11)*smoothstep(1.,.25,vT); if(w<=0.)discard; w*=(.45+1.1*vn(vec3(q*1.6,vF*7.3+vT*1.2)))*vA*soft*1.5; if(w<.0012)discard;
 vec3 L=vLt/(1.+.45*max(vLt.r,max(vLt.g,vLt.b))); L=mix(vec3(lum(L)),L,.72); o0=vec4(vC.rgb*L*w,w); o1=vec4(vE*vC.w*w,vZ*w); o2=vec4(vSz,0,0,0)*w; }
`;
export const SMOKEF = /* glsl */`
out vec4 o; uniform sampler2D tF0,tF1,tF2,g2; uniform vec2 uTr;
#ifdef MOB
#define SN 3
#else
#define SN 5
#endif
/* the gas is gathered on a coarser net than the picture; at the edge of something solid the point of the net that lies at the same depth is the right one */
vec2 side(vec2 uv,float zs){ vec2 S=vec2(textureSize(tF0,0)),G=vec2(textureSize(g2,0)); if(zs<=0.)zs=90.; vec2 c=floor(uv*S); float z0=texelFetch(g2,ivec2((c+.5)/S*G),0).a; if(z0<=0.)z0=90.; if(abs(z0-zs)<.10*zs+.15)return uv; float b=abs(z0-zs); vec2 r=uv; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=c+vec2(x,y); if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,S)))continue; float z=texelFetch(g2,ivec2((q+.5)/S*G),0).a; if(z<=0.)z=90.; float d=abs(z-zs)+.02*float(x*x+y*y); if(d<b){b=d;r=(q+.5)/S;} } return r; }
vec3 bend(vec3 p){ return vec3(vn(p*1.1),vn(p*1.1+7.3),vn(p*1.1+3.1))-.5; } float puff(vec3 p,vec3 w,vec4 wg,float ig){ vec3 k=p+w*.55; vec4 g=vec4(wg.x>.05?vn(k*.8):.5,wg.y>.05?vn(k*1.9+4.1):.5,wg.z>.05?vn(k*4.3+w+1.7):.5,wg.w>.05?vn(k*9.7+w*2.):.5)-.5; return sat(dot(g,wg)*ig+.5); }
void main(){ vec2 uv=gl_FragCoord.xy/uTr; float zs=texelFetch(g2,ivec2(uv*vec2(textureSize(g2,0))),0).a; vec2 un=side(uv,zs); vec4 A=textureLod(tF0,un,0.); if(A.a<.008)discard; vec4 B=textureLod(tF1,un,0.),C=textureLod(tF2,un,0.); float iw=1./A.a,z=B.a*iw,sz=clamp(C.r*iw,.05,3.2),D=A.a; vec3 al=A.rgb*iw,gl=B.rgb*iw; if(z<.001||bad(al))discard; float fr0=zs<=0.?1.:sat((zs-z)*1.8+.6); if(fr0<=0.)discard;
 vec4 q=uInvVP*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam),P=uCam+d*z/max(dot(d,uCamF),.2); float ls=log2(sz); vec4 wg=exp(-pow(vec4(ls-.9,ls+.25,ls+1.4,ls+2.6),vec4(2.))*.36)*vec4(1.,.85,.62,.45)+vec4(0,.05,.06,.04); wg/=wg.x+wg.y+wg.z+wg.w; float ig=1.15/sqrt(dot(wg,wg));
 float jt=.2+.6*bn(gl_FragCoord.xy,6).x,T=1.,L=sz*1.5,De=1.7*(1.-exp(-D*.95)); vec3 S=vec3(0),up=vec3(0,uTime*.34,0),ld=normalize(uSunD+vec3(0,.5,0))*sz*.33; float n,m;
 for(int i=0;i<SN;i++){ float s=(float(i)+jt)/float(SN),e=2.*s-1.,ba=De*(1.-e*e*.7); vec3 p=P+d*(s-.5)*L-up; vec3 w=bend(p); n=puff(p,w,wg,ig); float de=ba*1.2-(1.-n)*.72+.04; if(de<=0.)continue; float dn=smoothstep(0.,1.1,de)*1.9/float(SN)*min(1.,.35+D*1.5);
  m=puff(p+ld,w,wg,ig); float lt=sat(.50+(n-m)*1.5+.22*(1.-ba)); float a=1.-exp(-dn*1.6); S+=T*a*(al*(.20+1.7*lt)+gl*(.3+lt)); T*=1.-a; if(T<.03)break; }
 float ho=holeOcc(P)*fr0; o=mist(vec4(S*ho,(1.-T)*ho),z,zs,uv); }
`;
export const FIREV = /* glsl */`
layout(location=0) in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }
`;
export const FIREF = /* glsl */`
out vec4 o; uniform sampler2D tF0,tF1,tF2,g2; uniform vec2 uTr;
#ifdef MOB
#define FN 5
#else
#define FN 7
#endif
/* the gas is gathered on a coarser net than the picture; at the edge of something solid the point of the net that lies at the same depth is the right one */
vec2 side(vec2 uv,float zs){ vec2 S=vec2(textureSize(tF0,0)),G=vec2(textureSize(g2,0)); if(zs<=0.)zs=90.; vec2 c=floor(uv*S); float z0=texelFetch(g2,ivec2((c+.5)/S*G),0).a; if(z0<=0.)z0=90.; if(abs(z0-zs)<.10*zs+.15)return uv; float b=abs(z0-zs); vec2 r=uv; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 q=c+vec2(x,y); if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,S)))continue; float z=texelFetch(g2,ivec2((q+.5)/S*G),0).a; if(z<=0.)z=90.; float d=abs(z-zs)+.02*float(x*x+y*y); if(d<b){b=d;r=(q+.5)/S;} } return r; }
void main(){ vec2 uv=gl_FragCoord.xy/uTr; float zs=texelFetch(g2,ivec2(uv*vec2(textureSize(g2,0))),0).a; vec2 un=side(uv,zs); vec4 A=textureLod(tF0,un,0.); if(A.a<.02)discard; vec4 B=textureLod(tF1,un,0.),C=textureLod(tF2,un,0.); float iw=1./A.a; vec3 E=A.rgb*iw,ve=C.xyz*iw; float heat=B.r*iw,z=B.g*iw,sz=clamp(B.b*iw,.05,2.6),soot=sat(C.a*iw),D=A.a;
 vec4 q=uInvVP*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(q.xyz/q.w-uCam),P=uCam+d*z/max(dot(d,uCamF),.2); if(z<.001||bad(E))discard; float fr0=zs<=0.?1.:sat((zs-z)*2.2+.55); if(fr0<=0.)discard;
 float De=mix(1.12,1.42,soot)*(1.-exp(-D*.95)),L=sz*1.7,mx=max(max(E.r,E.g),max(E.b,.001)); vec3 hue=E/mx; mx=2.6*mx/(mx+3.); /* the colour of heat: deep and dark where it cools, the element's own colour, and nearly white only at the very heart */
 vec3 deep=hue*hue*hue*.42*mx,mid=mix(hue*hue,hue,.35)*mx,core=mix(hue,vec3(1.,.84,.50),.42)*mx*1.7; vec3 am=uAmb*.9+uSunC*.09+uFlash*.3;
 /* the eddies sit in the world itself, in four sizes; how big the fire is only decides which of them are seen */ float ls=log2(sz); vec4 wg=exp(-pow(vec4(ls-.75,ls+.45,ls+1.65,ls+2.8),vec4(2.))*.42)*vec4(1.,.8,.62,.5)+vec4(0,.03,.05,.05)*smoothstep(-2.,1.,ls); wg/=wg.x+wg.y+wg.z+wg.w; float wm=sqrt(dot(wg,wg));
 float jt=.2+.6*bn(gl_FragCoord.xy,3).x,T=1.,tm=uTime*.85;/* one speed for all of it: where a flame meets a fireball two speeds would tear the pattern apart, more with every minute */ vec3 S=vec3(0);
 for(int i=0;i<FN;i++){ float s=(float(i)+jt)/float(FN),e=2.*s-1.,ba=De*(1.-e*e*.8); vec3 p=P+d*(s-.5)*L; p.y=p.y*mix(.42,.85,soot)-tm; vec3 w=vec3(vn(p*1.3),vn(p*1.3+vec3(7.3,2,2.)),vn(p*1.3+vec3(3.1,5,9.)))-.5; vec3 k=p+w*clamp(sz*.9,.12,.8);
  vec4 g=vec4(vn(k*.95),vn(k*2.2+4.1),wg.z>.03?vn(k*5.+1.7+w*1.5):.5,wg.w>.03?vn(k*11.3+w*2.):.5)-.5; float c=g.z+g.w; /* noise stretched to the whole range */ float n=sat(dot(g,wg)*1.25/wm+.5),sh=1.-abs(2.*n-1.); /* thin bright sheets in a flame, billows in a fireball */ float m=mix(mix(n,sh*sh,.6),n,soot);
  float de=ba*1.25-(1.-m)*mix(1.22+1.5*sat(1.02-heat),1.15,soot); if(de<=0.)continue; float den=smoothstep(0.,.75,de); float te=heat*mix(.16+.98*m,1.32*m*m+.10,soot)*(.45+.6*den)+.16*c;
  float dt=3./float(FN); vec3 em=mix(deep*.10,deep,smoothstep(.06,.24,te)); em=mix(em,mid,smoothstep(.20,.55,te)); em=mix(em,core,smoothstep(.55,1.,te)); em*=den*mix(.18+1.25*te,.05+1.75*te,soot);
  float tau=den*(.22+soot*(1.1+2.8*sat(1.-te*1.5)))*dt; /* what has burnt out is dark, and takes the light of what still burns behind it */ vec3 dk=am*vec3(.085,.076,.070)*(.3+1.5*n)*soot*2.+deep*.05*soot*sat(te+.2);
  S+=T*(em*dt+dk*(1.-exp(-tau))); T*=exp(-tau); if(T<.03)break; }
 float ho=holeOcc(P)*fr0; o=mist(vec4(S*ho,(1.-T)*ho),z,zs,uv); }
`;
// ---------- ribbons, beams, shells and shock rings share one emissive forward shader
export const RV = /* glsl */`
layout(location=0) in vec3 position; in vec3 normal; in vec2 uv; uniform mat4 modelMatrix,viewMatrix,projectionMatrix; uniform vec4 uQ; uniform int uKind; out vec2 vU; out vec3 vW,vN; out float vZ;
void main(){ vec3 p=position; if(uKind==2||uKind==5){float n=fbm3(p*3.+uTime*uQ.w);p+=normal*(n-.5)*uQ.z;} if(uKind==18){ /* the figures a power can take around a body (score.js), and how the first of them are drawn together into one point at their top. uQ.z holds which one it is */ float y=p.y,k=uQ.w,z0=mod(uQ.z,10000.),pr=floor(z0/1000.),sd=mod(z0,100.),wb=1.+.14*sin(y*7.-uQ.y*.7+sd),r=1.; if(pr<.5)r=mix(1.,.62,y)*wb; else if(pr<1.5)r=mix(.28,1.25,pow(y,1.3))*wb; else if(pr<2.5)r=sqrt(max(0.,1.-(2.*y-1.)*(2.*y-1.)))*(.98+.06*wb)+.03; else if(pr<3.5)r=.28+.82*pow(abs(2.*y-1.),1.25); else if(pr<4.5)r=.92+.10*wb; else if(pr<5.5)r=mix(1.25,.32,pow(y,.7))*wb; else if(pr<6.5)r=1.; else r=mix(1.05,.12,y)*(.94+.08*wb); r*=mix(1.,.05+.95*pow(1.-y,1.35),k); float sw=pr<4.?.10*(1.-k):0.; p=vec3(p.x*r+sw*sin(y*5.+uQ.y*.9),y*(pr>5.5?1.:mix(max(uQ.x,.02),1.,k)),p.z*r+sw*cos(y*4.3+uQ.y*.8)); } vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vU=uv; vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v; }
`;
export const RF = /* glsl */`
out vec4 o; in vec2 vU; in vec3 vW,vN; in float vZ; uniform int uKind; uniform vec4 uQ; uniform vec3 cA,cE; uniform float uI,uAl; uniform sampler2D g2,g0; uniform vec2 uTr;
float f3v(vec3 p){return vn(p*1.4)*.62+vn(p*3.1+3.3)*.38;}
float sgd(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
void main(){ float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a; if(z<=0.)z=1e4; if(uKind!=14&&vZ>z+.02)discard; float soft=sat((z-vZ)*3.); vec3 V=normalize(uCam-vW); vec3 c=vec3(0); float a=0.; float f=abs(dot(normalize(vN),V));
 if(uKind==0){ float x=abs(vU.x*2.-1.); float core=exp(-x*x*38.),gl=exp(-x*x*5.)-.0067; c=(vec3(1.)*max(max(cE.r,cE.g),cE.b)*core*1.4+cE*max(gl,0.)*.55)*uI*uAl; }
 else if(uKind==1){ float x=abs(vU.x*2.-1.); float n=fbm3(vec3(vU.x*4.,vU.y*uQ.x-uTime*uQ.y,uTime*.7)); float w=smoothstep(1.,.0,x+(n-.5)*uQ.z); float core=smoothstep(.45,.0,x+(n-.5)*.35); a=w*uQ.w*uAl; c=(mix(cA,cE,n)*w*1.1+mix(cE,vec3(1.),.65)*core*2.2)*uI*uAl; soft=sat((z-vZ)*2.); }
 else if(uKind==18){ /* the storm round the mage: three arms of the element that wind upwards, and what they tear along between them. uQ: how high it stands, how far it has turned, seed, how far it is drawn together */ float z0=mod(uQ.z,10000.),lt=step(9999.,uQ.z),pr=floor(z0/1000.),ar=floor(mod(z0,1000.)/100.),sd=floor(mod(z0,100.)),sh=fract(z0),bn=step(5.5,pr)*step(pr,6.5),y=vU.y,an=vU.x*6.28318,tw=bn>.5?.9:mix(2.2,7.6,fract(sd*.377)),th=an+y*tw-uQ.y; float fr=mix(1.3,2.5,fract(sd*.713)); vec3 q=vec3(cos(th)*1.9,sin(th)*1.9,y*(bn>.5?.7:3.1)*fr*.5-uTime*mix(.7,2.1,fract(sd*.191))+sd); if(f<.03||vZ<mix(.35,.12,lt))discard; vec3 w0=vec3(vn(q*1.5+sd),vn(q*1.5+4.7),.5)-.5; float n=fbm3(q*(.8+.35*fr)+w0*1.7),n2=f3v(vec3(cos(th)*4.3,sin(th)*4.3,y*(bn>.5?1.5:7.5)-uTime*3.6)*mix(1.,1.7,sh)+w0*2.4); float arm=.5+.5*cos(th*ar+w0.x*3.4*(1.-.6*sh)); arm=mix(arm,pow(arm,4.),sh); float d=arm*mix(.60,.95,sh)+(n-.5)*mix(1.9,1.0,sh)+(n2-.5)*mix(1.25,.8,sh)-.04+.05*sh; if(bn>.5){ d=arm*.35+(n-.5)*1.4+(n2-.5)*.9+.34; d-=(1.-smoothstep(0.,.34,y)*smoothstep(1.,.66,y))*.95; }else{ d-=smoothstep(.55,1.,y)*.35*(1.-uQ.w)+(1.-smoothstep(0.,.10,y))*.8; if(pr>2.5)d-=smoothstep(.80,1.,y)*.7; } float w=smoothstep(.24,mix(.66,.42,sh),d),ht=smoothstep(.66,1.15,d); float sil=smoothstep(.03,mix(.34,.12,bn),f),nr=mix(smoothstep(.35,1.7,vZ),1.,lt); vec3 hot=uI>.8?cA:mix(cE,vec3(max(max(cE.r,cE.g),cE.b)),.30); c=(mix(cE*cE*.35+(uI>.8?vec3(0.):cA*.25),mix(cE,hot,.35),smoothstep(.35,.85,d))*w*(.18+1.15*n2)+hot*ht*(.6+1.4*n2)*1.5)*uI*uAl*sil*nr; a=w*uAl*(.30+.45*n)*sil*nr; soft=sat((z-vZ)*1.6); }
 else if(uKind==19){ /* a body of the element that climbs in a coil: torn along its edges, hottest in its heart, thinning out at the top. uQ: grain along it, how fast it climbs, seed, how much it hides what is behind */ float x=vU.x*2.-1.,y=vU.y; vec2 w0=vec2(fbm3(vec3(x*1.1+uQ.z,y*uQ.x*.6-uTime*uQ.y*.6,uTime*.4)),fbm3(vec3(x*1.3-uQ.z,y*uQ.x*.6-uTime*uQ.y*.8,7.+uTime*.3)))-.5; float n=fbm3(vec3(x*2.3+w0.x*2.4+uQ.z,y*uQ.x-uTime*uQ.y+w0.y*2.4,uTime*.7+uQ.z)); float d=(1.-abs(x+w0.x*.7))*1.05+(n-.5)*2.3-.10; d*=smoothstep(0.,.10,y); d-=smoothstep(.45,1.,y)*.55; float w=smoothstep(.22,.62,d),ht=smoothstep(.55,1.35,d+(n-.5)*.6); vec3 hot=mix(cE,vec3(max(max(cE.r,cE.g),cE.b)),.35); c=(mix(cE*cE*.55+cA*.2,cE*1.1,smoothstep(.3,.9,d))*w*w*(.35+1.3*n)+hot*ht*ht*1.9)*uI*uAl; a=w*uQ.w*uAl*(.45+.55*n); soft=sat((z-vZ)*1.6); c*=smoothstep(.25,1.1,vZ); a*=smoothstep(.25,1.1,vZ); }
 else if(uKind==2){ float fr=pow(1.-f,2.2); float n=fbm3(vW*2.1+vec3(0,uTime*.5,0)); float nr=smoothstep(1.9,4.2,vZ),n2=fbm3(vW*5.3-vec3(0,uTime*.35,0)); float hx=smoothstep(.035,.0,abs(n-.5)-.003)*(.35+n2)*nr+.10*smoothstep(.52,.72,n2)*(1.-nr); float rim=smoothstep(.5,0.,z-vZ); float ed=smoothstep(.62,1.35,length(gl_FragCoord.xy/uTr*2.-1.))*(1.-nr); c=cE*(fr*1.5*mix(1.,nr,.8)+hx*.55+rim*1.6+ed*(.22+1.1*smoothstep(.35,.75,n2*.6+n*.4)))*uI*uAl; a=(fr*.25+.03)*uQ.x*uAl; c+=cA*a*.4; soft=1.; }
 else if(uKind==3){ float r=vU.x; float n=fbm3(vec3(vU.y*22.,r*3.,uTime*2.)); float w=smoothstep(0.,.75,r)*smoothstep(1.,.86,r)*(.4+n); c=cE*w*uI*uAl; a=w*uQ.x*uAl*.5; c+=cA*a; }
 else if(uKind==4){ float an=vU.y*6.2832,r=vU.x; float n=fbm3(vec3(cos(an-uTime*uQ.y/(r+.3))*r*7.,sin(an-uTime*uQ.y/(r+.3))*r*7.,uTime*.4)); float w=smoothstep(0.,.12,r)*smoothstep(1.,.35,r); c=mix(cE,vec3(1.,.9,.75)*max(max(cE.r,cE.g),cE.b),smoothstep(.45,.05,r))*w*pow(n,1.7)*6.*uI*uAl; a=w*n*.4*uAl; }
 else if(uKind==5&&uQ.x>1.5){ /* a funnel that burns: tongues torn round and upwards, hollow and dark between them */ float t=uTime,sw=vU.x*6.2832+vU.y*5.-t*uQ.y*.62; vec3 k=vec3(cos(sw)*1.5,vU.y*4.2-t*2.3,sin(sw)*1.5); vec3 wp=vec3(vn(k),vn(k+5.1),vn(k+9.7))-.5; k+=wp*1.5; float n1=vn(k*1.7)*.5+vn(k*3.9+3.)*.3+vn(k*8.3+7.)*.2,m=sat((n1-.5)*2.4+.5); m=mix(m,pow(1.-abs(2.*m-1.),2.),.35); float e=smoothstep(0.,.10,vU.y)*smoothstep(1.,.55,vU.y),d=smoothstep(.34,.80,m*e+.16*e-.06*f),te=m*(1.15-.55*vU.y); float mx=max(max(cE.r,cE.g),cE.b); vec3 hu=cE/max(mx,.001); vec3 em=mix(hu*hu*hu*.12,hu*hu*.75,smoothstep(.22,.5,te)); em=mix(em,mix(hu,vec3(1.,.84,.5),.35)*2.1,smoothstep(.55,.95,te)); a=d*(uQ.x-2.)*uAl*.85; c=em*a*(.6+1.6*te)*1.25+uAmb*.05*a; }
 else if(uKind==5){ float n=fbm3(vec3(vU.x*9.+uTime*uQ.y,vU.y*4.-uTime*2.,uTime*.3)); float w=smoothstep(.38,.7,n)*smoothstep(0.,.12,vU.y)*smoothstep(1.,.7,vU.y); a=w*uQ.x*uAl*(.3+.7*f); vec3 l=uSunC*.1+uAmb; for(int i=0;i<uN;i++){vec3 d=uLP[i].xyz-vW;float d2=dot(d,d);l+=uLC[i].rgb*.12/(d2+1.);} c=cA*l*a*1.6+cE*w*uI*uAl*f; }
 else if(uKind==10){ /* smoke that rises from one spot: threads that wind around each other and thin out */ float x=vU.x*2.-1.,t=vU.y,y=t*uQ.y-uQ.x; float n=fbm3(vec3(x*.9+uQ.z,y,uTime*.10+uQ.z)),m=fbm3(vec3(x*2.6+n*2.4,y*2.3,uTime*.16+uQ.z*3.)); float w1=smoothstep(.26+.3*t,0.,abs(x*.80+(n-.5)*1.9)),w2=smoothstep(.17+.2*t,0.,abs(x*.80-(m-.5)*1.7-.12)); a=(w1*(.30+.9*m)+w2*.55+.16*smoothstep(1.,.1,abs(x)+(n-.5)*.8))*smoothstep(1.,.72,abs(x))*smoothstep(0.,.04,t)*smoothstep(1.,.45,t)*uQ.w*uAl; vec3 l=uSunC*.12+uAmb*1.05; for(int i=0;i<uN;i++){vec3 d=uLP[i].xyz-vW;float d2=dot(d,d);l+=uLC[i].rgb*.20*sat(1.-sqrt(d2)/uLC[i].w)/(d2+.6);} c=cA*l*(.55+.9*m)*a+cE*a*smoothstep(.035,0.,t)*uI; soft=sat((z-vZ)*3.)*sat((vZ-.10)*3.); }
 else if(uKind==11){ /* the soul: a small cold fire that needs no wood */ vec2 q=vU*2.-1.; float t=uTime,y=q.y*.5+.5; float n=fbm3(vec3(q.x*2.2,q.y*1.8-t*1.9,uQ.z+t*.3)),m=fbm3(vec3(q*5.2+vec2(n*2.,-t*3.1),uQ.z+t*.5)); float wd=mix(.74,.10,pow(y,.7))*(.55+.9*n),fl=smoothstep(wd,wd*.2,abs(q.x+(n-.5)*1.5*y))*smoothstep(0.,.18,y)*smoothstep(1.,.42,y+(m-.5)*.6); vec2 e=(q-vec2(0.,-.36))*vec2(1.9,2.4); float rr1=length(e),an1=atan(e.y,e.x),sw=pow(.5+.5*cos(an1*2.-log(rr1+.05)*4.6+t*1.7),2.5)*exp(-rr1*1.5)*smoothstep(.10,.45,rr1)*(.4+1.2*m),ry=pow(abs(cos(an1*3.+t*.35)),26.)*exp(-rr1*1.9),sp=step(.90,vn(vec3(floor((mat2(cos(t*.5),-sin(t*.5),sin(t*.5),cos(t*.5))*e)*9.),uQ.z)))*exp(-rr1*1.3)*smoothstep(.2,.6,rr1); float core=exp(-dot(e,e)*2.4),halo=max(exp(-dot(q+vec2(0.,.3),q+vec2(0.,.3))*3.2)-.045,0.)*smoothstep(1.,.7,max(abs(q.x),abs(q.y))); c=(pow(max(cE,vec3(.02)),vec3(1.4))*fl*(.4+1.5*m)*2.4+mix(cE,vec3(1.),.5)*core*1.9*(.75+.4*m)+cE*halo*.5+(pow(max(cE,vec3(.02)),vec3(1.3))*sw*1.7+mix(cE,vec3(1.),.4)*(ry*.7+sp*.9))*smoothstep(.98,.55,length(q)))*uI*uAl; a=0.; soft=sat((z-vZ)*12.+.6); }
 else if(uKind==14){ /* cracks laid onto whatever the ground is made of: the point behind this pixel is looked up, not the plane itself. uQ: seed, radius, heat, how far they have run; cA: the middle */
  { float w0=texelFetch(g0,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g0,0))),0).a; if(w0>.4&&w0<.8)discard; /* a boot is not ground */ }
  vec3 wp=uCam+(vW-uCam)*(z/max(vZ,.001)); vec2 q=(wp.xz-cA.xz)/uQ.y; float r=length(q); if(r>1.25||abs(wp.y-cA.y)>.75)discard; /* only what lies flat splits: no robe, no wall */ vec3 fl0=normalize(cross(dFdx(wp),dFdy(wp))); if(abs(fl0.y)<.62)discard; float sd=uQ.x; q+=(vec2(vn(vec3(q*7.,sd)),vn(vec3(q*7.+9.,sd+3.)))-.5)*.07; r=length(q);
  /* the way stone breaks under a blow: plates that are small in the middle and wide outside, found in the space of angle and distance */
  vec2 g=vec2(atan(q.y,q.x)/6.28318*11.,log(r+.07)*2.5+sd),ip=floor(g),fp=g-ip; float f1=9.,f2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 b=vec2(x,y),ci=vec2(mod(ip.x+b.x,11.),ip.y+b.y); vec2 h=fract(sin(vec2(dot(ci,vec2(127.1,311.7)),dot(ci,vec2(269.5,183.3)))+sd)*4375.85); float e=length(b+.12+.76*h-fp); if(e<f1){f2=f1;f1=e;}else if(e<f2)f2=e; }
  float d=(f2-f1)*.5*r*.571,w=(.011*(1.05-r)+.0012)*(.25+1.7*smoothstep(.28,.72,vn(vec3(q*4.1,sd+7.)))); vec2 wv=vec2(0.);
  float run=smoothstep(uQ.w*1.2+.02,uQ.w*1.2-.12,r),ln=smoothstep(w,w*.25,d)*run*smoothstep(1.1,.55,r),gl=exp(-d*46.)*run*smoothstep(.9,.15,r); float fl=.65+.7*vn(vec3(q*6.,uTime*.9+sd)); c=mix(cE,vec3(1.,.9,.7)*max(max(cE.r,cE.g),cE.b),ln*uI*.35)*(ln*1.15*fl+gl*.055*fl)*uI*uAl; a=(ln*.90+gl*.34)*uAl*(1.-.4*uI*ln); soft=1.; }
 else if(uKind==16){ /* one thread of a discharge: a core too bright for its colour, a narrow halo, and charge that runs along it in knots. uQ: knots along it, how fast they run, seed, how torn */ float x=abs(vU.x*2.-1.),y=vU.y,mx=max(max(cE.r,cE.g),cE.b); float n=fbm3(vec3(y*uQ.x-uTime*uQ.y,uQ.z,uTime*.9)),m=fbm3(vec3(y*uQ.x*4.3-uTime*uQ.y*1.7,uQ.z+5.,uTime*2.1)); float pl=.22+2.6*pow(n,2.2)+1.6*pow(m,3.); pl*=mix(1.,smoothstep(.30,.52,n+.35*m),uQ.w); float core=exp(-x*x*95.),in_=exp(-x*x*17.),gl=max(exp(-x*x*4.2)-.015,0.); vec3 dE=cE*cE/max(mx,1e-3); c=(mix(cE,vec3(mx),.62)*core*2.6+cE*in_*.62+dE*gl*.20)*pl*uI*uAl; soft=sat((z-vZ)*9.); }
 else if(uKind==17){ /* what the eye keeps of a fast edge: brightest at the edge itself, streaked along the way it went, gone in a blink */ float x=vU.x,y=vU.y/max(uQ.y,.05),mx=max(max(cE.r,cE.g),cE.b); if(y>1.)discard; float n=fbm3(vec3(x*13.+uQ.x,y*1.3-uTime*2.,uTime*.7)),st=smoothstep(.25,.85,n+.35*x); float fw=fwidth(vU.x),ed=exp(-(1.-x)*(1.-x)*260.)/(1.+fw*fw*160.),f=pow(1.-y,2.2)*smoothstep(0.,.35,x)/(1.+fw*fw*20.); if(uQ.z>.5){ed=0.;f=pow(1.-y,2.)*pow(sin(x*3.14159),1.6);} c=(mix(cE,vec3(mx),.45)*ed*1.9+cE*st*x*x*.55+cE*cE/max(mx,1e-3)*x*.10)*f*uI*uAl; soft=sat((z-vZ)*5.); }
 else if(uKind==13){ /* a doorway: the sky of the other side behind a lens, a torn edge of light, a thin ring. uQ: how far open, turn (sin, cos), seed */ vec2 q=(vU*2.-1.)*1.10; float t=uTime,r0=length(q); float n=fbm3(vec3(q*2.6,t*.35+uQ.w)),n2=fbm3(vec3(q*7.,t*.7+uQ.w)); float r=r0+(n-.5)*.13; if(r>1.05)discard; float in1=smoothstep(.90,.80,r); vec3 d=-V; d.y+=q.y*r*r*.35; d.xz=vec2(uQ.z*d.x+uQ.y*d.z,uQ.z*d.z-uQ.y*d.x); d.y=abs(d.y)*.85+.03; d=normalize(d); vec3 far=sky(d)*(.75+.35*n2); float a0=r*4.-t*.5,sw=fbm3(vec3(vec2(cos(a0)*q.x-sin(a0)*q.y,sin(a0)*q.x+cos(a0)*q.y)*3.2,t*.2)); far=mix(far,cE*.05,smoothstep(.35,.95,r+(sw-.5)*.7)*.75); float e=exp(-pow((r-.86)/.045,2.))*(.5+1.5*n2)+exp(-abs(r-.80)*26.)*.35; float rg=smoothstep(.010,.0,abs(r0-.95)-.003)*.5; c=(far*in1+(cE*(e*1.7+rg)+mix(cE,vec3(1.),.7)*e*e*e*.55)*uI)*uAl; a=in1*uAl; soft=sat((z-vZ)*6.); }
 else if(uKind==12){ /* the ward: a rose window drawn in light. uQ: raised, strain, thrown back, seen from behind it; cA: where and how long ago it was struck */ float r=vU.x,an=vU.y*6.28318; vec2 q=r*vec2(cos(an),sin(an)); float aa=max(fwidth(r),.0022),ln=.0042+aa*.5; float s8=.785398,a8=mod(an+uTime*.05,s8)-s8*.5; vec2 p=r*vec2(cos(a8),abs(sin(a8)));
  float d=min(abs(r-.955)-.004,abs(r-.905)-.0015); d=min(d,abs(length(p-vec2(.70,0.))-.195)-.0025); d=min(d,abs(length(p-vec2(.70,0.))-.110)-.0012); d=min(d,max(abs(dot(p,vec2(-sin(s8*.5),cos(s8*.5))))-.0025,max(.40-r,r-.905))); d=min(d,abs(r-.40)-.0028); d=min(d,max(abs(length(p-vec2(.40,0.))-.150)-.0018,r-.40));
  float n=fbm3(vec3(q*4.2,uTime*.22)),n2=fbm3(vec3(q*11.,uTime*.5+3.)); float up=smoothstep(0.,.16,uQ.x*1.18-r*.98+(n-.5)*.14); float mid=mix(1.,smoothstep(.10,.62,r),uQ.w); float lines=smoothstep(ln,0.,d)*(.30+1.35*n*(.6+.8*n2))+exp(-max(d,0.)*46.)*.13; float edge=exp(-pow((r-.955)/.045,2.))*(.35+.8*n2);
  float hd=length(q-cA.xy),ht=cA.z,rip=exp(-pow((hd-ht*2.6)/.060,2.))*exp(-ht*4.2)+exp(-hd*hd*14.)*exp(-ht*7.); float ck=smoothstep(.030,.0,abs(n2-.5))*smoothstep(.15,.95,uQ.y)*(.5+.5*sin(uTime*23.+n*9.)); float pane=.030+.055*smoothstep(.45,.75,n)*smoothstep(.3,.9,r);
  c=cE*((lines*mid+edge*.8+pane*mid)+rip*(1.6+2.*n)+ck*.55*mid)*uI*up+mix(cE,vec3(1.),.6)*(uQ.z*uQ.z*(.35+lines*1.4)+rip*.5)*up; c*=mix(1.,.62,uQ.w); a=(pane*1.4+edge*.12+lines*.10*mid)*up; soft=sat((z-vZ)*9.); }
 else { /* a seal burnt into the ground: thin rings, a star, and a band of carved staves */ vec2 q=vU*2.-1.; float r=length(q),an=atan(q.y,q.x)+uTime*uQ.y*.6,aa=max(fwidth(r),.0015); float d=min(min(abs(r-.955)-.0026,abs(r-.775)-.0017),min(abs(r-.975)-.0009,cA.x>=2.?9.:abs(r-.43)-.0015));
  float ce=an/6.2832*26.,id=floor(ce); vec2 u=vec2((fract(ce)-.5)*r*.2417,r-.865); if(cA.x>=2.)id+=floor(cA.z*977.); float h1=fract(sin(id*91.7)*4375.5),h2=fract(sin(id*47.3)*9631.7),h3=fract(sin(id*12.9)*7313.1); float sx=h1<.5?1.:-1.; u.x*=sx; float x0=-.022*step(.25,h3); float m=sgd(u,vec2(x0,-.058),vec2(x0,.058)); m=min(m,sgd(u,vec2(x0,mix(-.05,.05,h2)),vec2(x0+.046,mix(-.05,.055,fract(h1*7.3))))); if(h3>.35)m=min(m,sgd(u,vec2(x0,mix(-.055,.02,h1)),vec2(x0+.042,mix(-.02,.055,h2)))); if(h2>.55)m=min(m,sgd(u,vec2(x0+.042,mix(-.02,.055,h2)),vec2(x0+.01,.056))); if(uQ.x>.5)d=min(d,m-.0021); /* or the caster's own words stand there (grand.js) */
  if(cA.x>=2.){ /* the star this one spell is written with: so many points, joined over so many */ float np=min(floor(cA.x)-2.+.01,9.),ks=min(cA.y,floor((np-.5)*.5)),of=.775*cos(3.14159*ks/np),b=-uTime*uQ.y*.9; for(int j=0;j<9;j++){ if(float(j)>=floor(np))break; float t=b+float(j)*6.28318/floor(np); vec2 v=vec2(cos(t),sin(t)); d=min(d,max(abs(dot(q,v)-of)-.0013,r-.775)); if(cA.z>.5)d=min(d,abs(length(q-v*.775)-.055-.05*fract(cA.z*7.))-.0014); } d=min(d,abs(r-max(.12,of*mix(.55,.95,fract(cA.z*13.))))-.0015); }
  else for(int i=0;i<2;i++){float b=float(i)*1.0472-uTime*uQ.y*.9;float e=1e3;for(int j=0;j<3;j++){float t=b+float(j)*2.0944;e=min(e,.3875-dot(q,vec2(cos(t),sin(t))));}d=min(d,max(abs(e)-.0013,r-.775));}
  /* it is burnt into the air by points of fire that run along it: white where one has just passed, then orange, then only embers that flare and die */ float a0=atan(q.y,q.x)/6.28318+.5,mx=max(max(cE.r,cE.g),cE.b); float n=fbm3(vec3(q*9.,uTime*.6)),mf=fbm3(vec3(q*34.,uTime*1.9+3.)); float ln=smoothstep(aa,-aa,d)*min(1.,.0032/aa+.30); float sd=r>.80?1.:-1.,hd=0.; for(int i=0;i<3;i++){float f=fract(a0*sd-uTime*(.21+.05*float(i))-float(i)*.37);hd+=exp(-f*(13.+4.*float(i)));} float em=.16+1.5*pow(n,1.6)+2.8*pow(mf,3.2); float g=ln*(em+hd*1.7),ha=exp(-max(d,0.)*70.)*.11*smoothstep(1.02,.94,r)*(.35+n+hd*.9); vec3 dE=cE*cE/max(mx,1e-3); c=(mix(dE,mix(cE,vec3(mx),.45),sat(hd*.8+pow(mf,3.)*1.4))*g+dE*ha)*uI*.62; if(uQ.w>1.5){ /* written by hand: only what the point has already passed is there, white-hot right behind it */ float dn=uQ.z*1.03-a0; c*=smoothstep(0.,.012,dn)*(1.+4.5*exp(-max(dn,0.)*22.)*step(uQ.z,.999)); }else c*=smoothstep(0.,.10,uAl*1.10-fract(a0+.13*floor(r*4.))); c*=step(r,1.)*min(1.,uAl*1.6); soft=1.; }
 if(uKind==4)soft*=holeOcc(vW); o=mist(vec4(c*soft,sat(a)*soft),vZ,z,gl_FragCoord.xy/uTr); }
`;
export const XF = `out vec4 o;in vec2 vU;in vec3 vW,vN;in float vZ;uniform vec4 uQ;uniform float uAl;uniform sampler2D g2;uniform vec2 uTr;uniform int uKind;void main(){float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a;if(z>0.&&vZ>z)discard;vec2 q=vU*2.-1.;float r=length(q);if(uKind==9){float w=smoothstep(.0,.8,r)*smoothstep(1.,.85,r);o=vec4(q/max(r,.01)*w*uAl*.05,0,0);}else{float n=fbm3(vec3(vU*4.+vec2(0,-uTime*1.8),uTime)),m=fbm3(vec3(vU*4.+vec2(5,-uTime*1.8),uTime));o=vec4((vec2(n,m)-.5)*.03*uAl*smoothstep(1.,.2,r),0,0);}}`;
export const RAINV = `layout(location=0) in vec3 position;in vec4 iR;uniform mat4 uVi,uPr;uniform vec3 uOff,uVel;uniform vec2 uTr;uniform int uPk;out vec2 vU;out float vZ,vK,vTh;out vec3 vLt;flat out float vR;
void main(){vec3 b=uPk==3?vec3(30.,11.,30.):vec3(26.,16.,26.);float vf=.82+.36*iR.w;vec3 p=iR.xyz*b+uOff*vec3(vf,vf,vf);vR=iR.w;if(uPk==1||uPk==4)p+=vec3(sin(uTime*.9+iR.w*40.),.35*sin(uTime*.6+iR.y*30.),cos(uTime*.7+iR.x*50.))*(uPk==4?.6:.38);if(uPk==3)p.y+=sin(uTime*1.7+iR.x*30.)*.4;p=mod(p-uCam+b*.5,b)-b*.5+uCam;float D=length(p-uCam);vec4 v;vec3 d=normalize(uVel);vTh=1.;
 if(uPk==1||uPk==4){v=uVi*vec4(p,1.);float an=uTime*(iR.w-.5)*5.+iR.x*6.;mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an));vec2 q=position.xy;if(uPk==4)q.x*=.35+.65*abs(sin(uTime*(2.+3.*iR.y)+iR.z*9.));v.xy+=R*q*(uPk==4?.010+.016*iR.w*iR.w:.011+.016*iR.w*iR.w+D*.0013);}
 else{vec3 s=normalize(cross(d,p-uCam));float w=uPk==0?.0023+D*.0009:uPk==2?.0065+D*.0013:.0018+D*.0014,l=uPk==0?.30:uPk==2?.06:.10+.12*iR.w;float mw=1.5*D/(uPr[1][1]*uTr.y);vTh=clamp(w/mw,.22,1.);w=max(w,mw);p+=s*position.x*w+d*position.y*l;v=uVi*vec4(p,1.);}
 vK=float(uPk);vU=position.xy;vZ=-v.z;gl_Position=uPr*v;vec3 l=uAmb*1.35+uFlash*.8;for(int i=0;i<uN;i++){vec3 e=uLP[i].xyz-p;float d2=dot(e,e);if(d2<uLC[i].w*uLC[i].w)l+=uLC[i].rgb*.05/(d2+.7);}vLt=l+uSunC*.05;}`;
export const RAINF = `out vec4 o;in vec2 vU;in float vZ,vK,vTh;in vec3 vLt;flat in float vR;uniform sampler2D g2;uniform vec2 uTr;uniform float uPA;
void main(){float z=texelFetch(g2,ivec2(gl_FragCoord.xy/uTr*vec2(textureSize(g2,0))),0).a;if(z>0.&&vZ>z)discard;float nr=clamp((vZ-.4)*.8,0.,1.)*vTh;
 if(vK<.5){float a=(1.-abs(vU.x))*(1.-vU.y*vU.y)*.80*min(uFall*uPA,1.7)*nr;o=vec4(vLt*1.25*a,a*.16);return;}
 if(vK<1.5){float r=length(vU);float a=smoothstep(1.,.2,r)*(.75+.25*cos(atan(vU.y,vU.x)*6.))*uPA*clamp((vZ-.35)*1.2,0.,1.)*.85;o=vec4(vLt*3.2*a,a);return;}
 if(vK<2.5){float a=(1.-vU.x*vU.x)*(1.-vU.y*vU.y)*uPA*nr*.9;o=vec4(vLt*2.9*vec3(.92,.97,1.05)*a,a);return;}
 if(vK<3.5){float a=(1.-abs(vU.x))*(1.-vU.y*vU.y)*uPA*nr*.5;o=vec4(vLt*vec3(2.1,1.5,.9)*a,a*.8);return;}
 float r=max(abs(vU.x),abs(vU.y));float a=smoothstep(1.,.6,r)*uPA*nr;float e=step(.90,vR);vec3 c=mix(vLt*vec3(.62,.58,.56),vec3(9.,2.6,.45)*(.6+.4*sin(uTime*7.+vR*900.)),e);o=vec4(c*a,a*mix(.9,.2,e));}`;

// carries accumulated light over to a new resolution, so a quality step never shows
export const CARRY=n=>'in vec2 vUv;uniform sampler2D '+Array.from({length:n},(_,i)=>'c'+i).join(',')+';'+Array.from({length:n},(_,i)=>`layout(location=${i}) out vec4 o${i};`).join('')+'void main(){'+Array.from({length:n},(_,i)=>`o${i}=texture(c${i},vUv);`).join('')+'}';
