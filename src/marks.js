// What has happened to the ground, in centimetres: R how deep it was pressed, G how flat the grass lies, B what was burnt or blown away, A where plants stand.
// One picture seen from above. The ground reads it for footprints, the plants read it to bend, to stay down and to be gone.
import * as THREE from 'three';
const N=2048,{sin,cos,min,max,hypot,abs,floor,ceil,exp}=Math,R=Math.random;
export class Marks{
  constructor(Rn){this.R=Rn;this.d=new Uint8Array(N*N*4);const t=this.t=new THREE.DataTexture(this.d,N,N,THREE.RGBAFormat,THREE.UnsignedByteType);t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.unpackAlignment=4;t.needsUpdate=true;Rn.U.uMarks.value=t;this.live=new Uint8Array(N/16);this.row=0;this.side=new Map();this.q=[];this.half=32;}
  // a new arena: clean ground, and the map covers just that arena
  fit(half,keep){this.half=half;this.R.U.uMk.value=half;if(!keep)this.d.fill(0);this.live.fill(0);this.q.length=0;this.t.needsUpdate=true;}
  // time runs backwards here too
  clean(){const d=this.d;for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=0;}this.live.fill(0);this.q.length=0;this.t.needsUpdate=true;}
  px(v){return(v/this.half*.5+.5)*N;}
  // f(u,v) in the frame of the stamp -> [press, flat, gone]; the strongest wins
  stamp(x,z,ax,az,rx,rz,f){const k=N/(2*this.half),r=max(rx,rz)*1.1,x0=max(0,floor(this.px(x-r))),x1=min(N-1,ceil(this.px(x+r))),z0=max(0,floor(this.px(z-r))),z1=min(N-1,ceil(this.px(z+r)));if(x1<x0||z1<z0)return;const d=this.d,big=x1-x0>90;
    /* wide marks are worked out on a grid four times coarser; nobody sees the difference in flattened grass, the frame rate does */if(big){const T=4,X0=x0>>2<<2,Z0=z0>>2<<2;for(let j=Z0;j<=z1;j+=T)for(let i=X0;i<=x1;i+=T){const wx=(i+2)/k-this.half-x,wz=(j+2)/k-this.half-z,o=f((wx*az-wz*ax)/rx,(wx*ax+wz*az)/rz);if(!o)continue;const s0=o[0]*255|0,s1=o[1]*255|0,s2=o[2]*255|0;if(!(s0|s1|s2))continue;for(let b=j;b<j+T&&b<N;b++)for(let q=(b*N+i)*4,e=q+T*4;q<e;q+=4){if(s0>d[q])d[q]=s0;if(s1>d[q+1])d[q+1]=s1;if(s2>d[q+2])d[q+2]=s2;}}for(let j=z0>>4;j<=Math.min(N-1,z1+3)>>4;j++)this.live[j]=1;this.put(X0,Z0,Math.min(N,x1+5),Math.min(N,z1+5));return;}
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const wx=(i+.5)/k-this.half-x,wz=(j+.5)/k-this.half-z,u=(wx*az-wz*ax)/rx,v=(wx*ax+wz*az)/rz;if(abs(u)>1.1||abs(v)>1.1)continue;const o=f(u,v);if(!o)continue;const q=(j*N+i)*4;for(let c=0;c<3;c++){const s=o[c]*255;if(s>d[q+c])d[q+c]=s;}}
    for(let j=z0>>4;j<=z1>>4;j++)this.live[j]=1;this.put(x0,z0,x1+1,z1+1);}
  // boots: a rounded sole, a waist, a heel, and a tread
  foot(b,surf,run){const v=b.vel,l=hypot(v.x,v.z);if(l<.4)return;const ax=v.x/l,az=v.z/l,s=(this.side.get(b)||1)*-1;this.side.set(b,s);const soft={snow:1,mud:1,sand:.85,grass:.62,wet:0,stone:0,wood:0}[surf]??0;b.mud=soft?min(1,(b.mud||0)+(surf==='mud'?.5:surf==='snow'?.35:surf==='grass'?.08:.15)):(b.mud||0)*.80;
    const p=b.pos,x=p.x-az*s*.105+ax*.05,z=p.z+ax*s*.105+az*.05,dep=soft||min(.5,b.mud*.55);if(dep<.05)return;const fl=soft?1:0,tr=surf==='mud'||surf==='snow'||surf==='sand';
    this.stamp(x,z,ax,az,.062,.155,(u,w)=>{const toe=w>-.18,cx=u-(toe?.06*s*-1:0),wd=toe?.98-.55*max(0,w-.35)**1.5:.72,q=1-hypot(cx/wd,toe?(w-.36)/.64:(w+.66)/.34);if(q<=0)return null;const e=min(1,q*3.4),t=tr?.80+.20*(sin(w*26)>0?1:0):1;return[dep*e*t,0,0];});if(fl&&surf!=='snow')this.ease(x,z,ax,az,.17,.24,(u,w)=>{const q=1-hypot(u,w);return q>0?[0,min(1,q*2.2)*(run?.95:.8),0]:null;});}
  // something heavy lies or lands here
  press(x,z,r,k=1){this.stamp(x,z,0,1,r,r,(u,w)=>{const q=1-hypot(u,w)-.12*sin(u*9+w*7);return q>0?[k*min(1,q*2)*.8,min(1,q*3),0]:null;});}
  // plants go down over a few frames, not between two
  ease(...a){this.G_=this.G_||[];if(this.G_.length<24)this.G_.push([0,a,a[4]>1?.034:0]);}
  // a blast: bare in the middle, flattened further out, in rays away from it
  blast(p,r,f,hot){const x=p.x,z=p.z,s=R()*9,g=min(1,f/110);if(r<.25)return;this.ease(x,z,0,1,r*2.1,r*2.1,(u,w)=>{const d=hypot(u,w)*2.1,a=Math.atan2(u,w),n=.16*sin(a*5+s)+.10*sin(a*11+s*2)+.07*sin(a*23+s);const c=min(1,max(0,(1.0+n*1.6-d)*3)),l=min(1,max(0,(2+n*2-d)*1.4));return c||l?[0,l*g,c*(hot?1:.92)*g]:null;});}
  put(x0,y0,x1,y1){for(const q of this.q)if(x0<=q[2]&&x1>=q[0]&&y0<=q[3]&&y1>=q[1]){q[0]=min(q[0],x0);q[1]=min(q[1],y0);q[2]=max(q[2],x1);q[3]=max(q[3],y1);return;}this.q.push([x0,y0,x1,y1]);}
  // grass rises again over a minute, rain and snow close the prints
  step(dt,E){let left=2;const Q=this.G_||[];for(let i=0;i<Q.length&&left>0;i++){const g=Q[i],big=g[1][4]>1;if(big&&left<2)continue;left-=big?2:.5;g[0]=min(1,g[0]+max(dt,g[2]||0)/(big?.10:.13));const k=g[0]*g[0]*(3-2*g[0]),[x,z,ax,az,rx,rz,f]=g[1];this.stamp(x,z,ax,az,rx,rz,(u,w)=>{const o=f(u,w);return o&&[o[0]*k,o[1]*k,o[2]*k];});if(g[0]>=1)Q.splice(i--,1);}
    const wash=.0016+(E.snow>.4&&E.pa>.2?.006:0)+(E.rain>.5?.0035:0);this.w=min(.1,(this.w||0)+dt);for(let rep=0;this.w>.0125&&rep<6;rep++){this.w-=.0125;const b=this.row;this.row=(b+1)%this.live.length;if(this.live[b]){const d=this.d,a=b*16*N*4,e=a+16*N*4,kr=1-wash*1.6*1.6,kg=1-.016*1.6*.5;let any=0,x0=N,x1=0;for(let i=a;i<e;i+=4){if(d[i]|d[i+1]){d[i]=d[i]*kr|0;d[i+1]=d[i+1]*kg|0;any=1;const x=(i>>2)&(N-1);if(x<x0)x0=x;if(x>x1)x1=x;}}if(any)this.put(x0,b*16,x1+1,b*16+16);else this.live[b]=0;}}
    const L=this.q;if(!L.length)return;const gl=this.R.gl,r=this.R.r,p=r.properties.get(this.t);if(!p.__webglTexture||this.t.version!==p.__version){if(L.length>300)L.length=0;return;}r.state.activeTexture(gl.TEXTURE0);r.state.bindTexture(gl.TEXTURE_2D,p.__webglTexture);const fy=gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),pm=gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL),al=gl.getParameter(gl.UNPACK_ALIGNMENT);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
    let bud=260000;while(L.length&&bud>0){const [x0,y0,x1,y1]=L.shift(),w=x1-x0,h=y1-y0,b=new Uint8Array(w*h*4);for(let y=0;y<h;y++){const s=((y0+y)*N+x0)*4;b.set(this.d.subarray(s,s+w*4),y*w*4);}gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);bud-=w*h;}gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,fy);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,pm);gl.pixelStorei(gl.UNPACK_ALIGNMENT,al);}
}
