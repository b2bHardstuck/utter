// The sea. Two things make it, and both are worked out while one looks at it.
// The swell: eighty-eight waves taken from the spectrum that oceanographers measured in the North Sea (JONSWAP), as high as the wind of this moment can raise them over nine
// kilometres of open water, each running at the speed that water of its length runs at (omega squared = g k). Where their crests press together, they break.
// The answer: a sheet of water around the ruin, half a thousand cells wide, in which the wave equation is solved sixty times a second. Whatever falls in, blows up over it or
// rushes across sends real rings through it. They slow down over the shallows, bend towards the beach, come back from the rocks and run through each other.
import * as THREE from 'three';
const {sin,cos,sqrt,PI,max,min,exp,hypot,atan2,abs,tanh,pow}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),u=v=>({value:v}),G=9.81,NW=44,NS=16;
export const LEN=[83,11.3];
const SYN=`layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;in vec2 vUv;uniform vec4 uW[${NW}];uniform float uL;
void main(){vec2 p=vUv*uL;float h=0.,xx=0.,zz=0.,xz=0.;vec2 d=vec2(0.),g=vec2(0.);for(int i=0;i<${NW};i++){vec4 w=uW[i];float k=length(w.xy),f=dot(w.xy,p)-w.w,s=sin(f)*w.z,c=cos(f)*w.z;vec2 n=w.xy/k;h+=c;d-=n*s;g-=w.xy*s;xx-=n.x*w.x*c;zz-=n.y*w.y*c;xz-=n.x*w.y*c;}const float C=.92;o0=vec4(d.x*C,h,d.y*C,(1.+C*xx)*(1.+C*zz)-C*C*xz*xz);o1=vec4(g,h,1.);}`;
const SIM=`out vec4 o;in vec2 vUv;uniform sampler2D tP,uShore,uOa0,uOa1;uniform vec4 uSrc[${NS}];uniform vec4 uSp;
float sh(vec2 u){return textureLod(uShore,u,0.).r*16.;}
void main(){float E=uSp.x,px=1./uSp.y;float q=sh(vUv);if(q<.12){o=vec4(0.);return;}vec4 c=textureLod(tP,vUv,0.);float L=0.,V=0.;for(int i=0;i<4;i++){vec2 e=vUv+(i==0?vec2(px,0.):i==1?vec2(-px,0.):i==2?vec2(0.,px):vec2(0.,-px));/* a wall of rock sends the wave back */if(sh(e)>=.12){vec2 n=textureLod(tP,e,0.).rg;L+=n.x-c.r;V+=n.y-c.g;}}
 float sp=mix(1.9,5.4,smoothstep(.0,6.5,q)),k=sp*uSp.z*uSp.y/E;k=min(k*k,.42);/* water is a little stiff: what is too steep to stand spreads out */float v=(c.g+k*L+.045*V-.0012*c.r)*mix(.9945,.9975,smoothstep(0.,4.,q)),h=c.r;vec2 b=min(vUv,1.-vUv);float rim=smoothstep(.0,.05,min(b.x,b.y));v*=mix(.90,1.,rim);h*=mix(.95,.9993,rim);
 vec2 w=(vUv-.5)*E;vec2 dr=normalize(uWind.xy+vec2(1e-3))*uWind.z*uSp.z*.55/E;float f=textureLod(tP,vUv-dr,0.).b;f*=exp(-uSp.z*(.30+.55*smoothstep(.7,.1,f)));float J=textureLod(uOa0,w/${LEN[0].toFixed(1)},0.).a*textureLod(uOa1,w/${LEN[1].toFixed(1)},0.).a;f+=uSp.z*2.6*smoothstep(.50,.15,J)*smoothstep(1.,6.,q);
 for(int i=0;i<${NS};i++){vec4 s=uSrc[i];if(s.w==0.)continue;vec2 d=w-s.xy;float a=dot(d,d)/(s.z*s.z);if(a>9.)continue;float e=exp(-a);v+=s.w*(1.-a)*e;f+=abs(s.w)*e*3.4;}
 f+=smoothstep(.05,.16,abs(v))*uSp.z*4.;h+=v;float lim=mix(.5,1.15,smoothstep(0.,5.,q));if(abs(h)>lim*.6){float s=sign(h),x=abs(h)/lim-.6;h=s*lim*(.6+.4*tanh(x/.4));v*=.90;}v=clamp(v,-.22,.22);o=vec4(h,v,min(f,1.6),1.);if(bad(o))o=vec4(0.);}`;
export class Ocean{
  constructor(R){this.R=R;const U=R.U,T=(n,c,mip)=>{const t=new THREE.WebGLRenderTarget(n,n,{count:c,type:THREE.HalfFloatType,format:THREE.RGBAFormat,depthBuffer:false,generateMipmaps:mip,minFilter:mip?THREE.LinearMipmapLinearFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:mip?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping,wrapT:mip?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping});for(const x of t.textures)x.anisotropy=mip?4:1;return t;};this.T_=T;this.make();
    this.w=[0,1].map(()=>Array.from({length:NW},()=>new THREE.Vector4()));this.src=Array.from({length:NS},()=>new THREE.Vector4());this.qu=[];this.k=0;this.t=0;this.acc=0;this.U=null;this.modes();
    R.P.swell=R.pass(SYN,{uW:u(this.w[0]),uL:u(LEN[0])});R.P.ripple=R.pass(SIM,{tP:u(null),uRip:u(null),uSrc:u(this.src),uSp:u(new THREE.Vector4(84,this.n,1/60,0))});this.first=1;}
  // a phone gets a sheet with a quarter of the cells, and its two swells take turns
  make(){const m=this.R.mob,T=this.T_,U=this.R.U,s=m?128:256;for(const t of[...this.oc||[],...this.rp||[]])t.dispose();this.oc=[T(s,2,true),T(s,2,true)];this.n=m?256:512;this.rp=[T(this.n,1,false),T(this.n,1,false)];this.k=0;this.first=1;this.both=1;U.uOa0.value=this.oc[0].textures[0];U.uOg0.value=this.oc[0].textures[1];U.uOa1.value=this.oc[1].textures[0];U.uOg1.value=this.oc[1].textures[1];U.uRip.value=this.rp[0].texture;}
  fit(){this.make();this.R.P.ripple.uniforms.uSp.value.y=this.n;}
  // which waves there are never changes; how high each one stands is the wind's business
  modes(){let s=77231;const r=()=>{s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0;return((s^s>>>14)>>>0)/4294967296;};this.m=LEN.map((L,c)=>{const M=[],k0=2*PI/L,B=11,hi=c?21:14.5,lo=c?2.1:1;for(let b=0;b<B;b++){const n0=lo*(hi/lo)**(b/B),n1=lo*(hi/lo)**((b+1)/B),w0=sqrt(G*k0*n0),w1=sqrt(G*k0*n1),off=r()*PI*2;for(let i=0;i<NW/B;i++){const n=n0*(n1/n0)**r(),a=off+(i+r()*.6)/(NW/B)*2*PI;let x=Math.round(cos(a)*n),z=Math.round(sin(a)*n);if(!x&&!z)x=1;const kx=x*k0,kz=z*k0,k=hypot(kx,kz);M.push({kx,kz,k,w:sqrt(G*k),an:atan2(kz,kx),dw:w1-w0,b,ph:r()*2*PI,a:0});}}return M;});}
  raise(wind,wx,wz,k){const U=2.6+11.5*wind,F=9000,wp=22*pow(G*G/(U*F),1/3),al=.076*pow(U*U/(F*G),.22),wa=atan2(wz,wx);let H=0;for(const M of this.m){const sum={};for(const m of M){const c=cos(m.an-wa);m.d=max(.035,c>0?c*c*(.4+.6*c):.05);sum[m.b]=(sum[m.b]||0)+m.d;}for(const m of M){const r=exp(-((m.w-wp)**2)/(2*(m.w<wp?.07:.09)**2*wp*wp)),S=al*G*G/pow(m.w,5)*exp(-1.25*pow(wp/m.w,4))*pow(3.3,r),a=min(sqrt(2*S*m.dw*m.d/sum[m.b]),.11/m.k*2.2);m.a+=(a-m.a)*k;H+=m.a*m.a/2;}}this.hs=4*sqrt(H);}
  // how high the swell stands at a place: for whatever floats
  height(x,z){let h=0;for(const m of this.m[0])h+=m.a*cos(m.kx*x+m.kz*z-m.p);return h;}
  // something strikes the water. r: how wide, s: how hard (up or down), in metres
  hit(x,z,r,s){if(this.qu.length<40)this.qu.push([x,z,max(r,this.E/this.n*1.7),cl(s,-.5,.5)]);this.W?.shove(x,z,r,s);}
  calm(){this.first=1;this.qu.length=0;}
  step(dt,wind){const R=this.R,U=R.U,wv=U.uWind.value;this.E=U.uGR.value.x*.25;this.t+=dt;this.raise(wind,wv.x,wv.y,this.U===null?1:min(1,dt*.16));this.U=wind;if(!R.water.visible){/* no sea, no waves */this.both=1;this.acc=0;return;}
    for(let c=0;c<2;c++){if(R.mob&&!this.both&&(R.frame&1)!==c)continue;const M=this.m[c],W=this.w[c];for(let i=0;i<NW;i++){const m=M[i];m.p=(m.w*this.t+m.ph)%(2*PI);W[i].set(m.kx,m.kz,m.a,m.p);}const s=R.P.swell.uniforms;s.uW.value=W;s.uL.value=LEN[c];R.draw(R.P.swell,this.oc[c]);}
    this.both=0;if(this.first){this.first=0;for(const t of this.rp){R.r.setRenderTarget(t);R.r.setClearColor(0,0);R.r.clear(true,false,false);}}
    this.acc=min(this.acc+dt,.034);const q=R.P.ripple.uniforms;const st=R.mob?1/30:1/60;q.uSp.value.set(this.E,this.n,st,0);while(this.acc>=st*.98){this.acc-=st;for(let i=0;i<NS;i++){const e=this.qu.shift();if(e)this.src[i].set(...e);else this.src[i].set(0,0,1,0);}q.tP.value=this.rp[this.k].texture;this.k^=1;R.draw(R.P.ripple,this.rp[this.k]);}if(this.acc<0)this.acc=0;U.uRip.value=this.rp[this.k].texture;}
}
