// How a place sounds. Rays go out from the ear all the time: they tell how far the walls stand, what they are made of and how much is open sky, and that
// becomes the echo of this very spot. A sound behind a wall is not simply cut off: it comes around the nearest corner or over the top, and what goes through
// the stone is only its low end. Walls broken down in a fight open the way at once, because the rays run through the same stones.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),N=48,FAR=70;
const SOAK={wood:.13,cloth:.35,grass:.3,coal:.2}; // how much of a sound each surface swallows; stone .05, bare ground .12
// before the first picture nobody is listening from anywhere yet
const NOEAR={x:0,y:1.6,z:0};
export class Acoustics{
  constructor(A){this.A=A;this.D=[];for(let i=0;i<N;i++){const y=1-(i+.5)/N*1.32,s=Math.sqrt(Math.max(0,1-y*y)),a=i*2.399963;this.D.push({x:Math.cos(a)*s,y,z:Math.sin(a)*s});}this.H=new Array(N).fill(null);this.i=0;this.rays=0;this.open=.6;this.sky=1;this.rt=1.1;this.mix=.35;this.near=.4;this.first=1;}
  get W(){return this.A.world?.();} get self(){return this.A.self?.();}
  ray(o,d,m){this.rays++;return this.W.ray(o,d,m,this.self);}
  // a few rays per frame, all of them within a fifth of a second; at once when the ear is suddenly somewhere else
  listen(e){this.rays=0;const W=this.W;if(!W?.phys)return false;const jump=!this.at||(this.at.x-e.x)**2+(this.at.y-e.y)**2+(this.at.z-e.z)**2>36,n=jump||this.first?N:4;this.at={x:e.x,y:e.y,z:e.z};this.first=0;for(let k=0;k<n;k++){const i=this.i=(this.i+17)%N;/* every third of the sphere is touched early */const h=W.rayN(e,this.D[i],FAR,this.self);this.H[i]=h?{t:h.t,p:h.p,n:h.n,k:h.i===undefined?null:W.kind[h.i]}:null;}
    if(!jump&&(this.k=(this.k||0)+1)%6)return false;
    let up=0,upO=0,out=0,all=0,len=0,n1=0,soak=0,close=0;const snow=this.A.snow||0;for(let i=0;i<N;i++){const d=this.D[i],h=this.H[i];all++;if(d.y>.25){up++;if(!h)upO++;}if(!h){out++;continue;}n1++;len+=h.t;soak+=(h.k===null?.12:SOAK[h.k]??.05)+(h.n.y>.5?.45*snow:.06*snow);if(h.t<5)close++;}
    const mean=n1?len/n1:30,al=(out+soak)/all;this.open=out/all;this.sky=up?upO/up:1;this.near=close/all;
    // Sabine: big hard rooms ring, open ground swallows
    this.rt=clamp(.161*Math.max(2,mean)/(4*Math.max(.035,al))*1.25,.28,3.4);this.mix=clamp(.62*Math.pow(1-this.open,1.35)+.10,.1,.62);return true;}
  // the way from a sound to the ear: how much arrives, how dull, and from where it seems to come
  path(p,q={}){const e=this.A.ear||NOEAR,dx=p.x-e.x,dy=p.y-e.y,dz=p.z-e.z,d=Math.hypot(dx,dy,dz);q.d=d;q.x=p.x;q.y=p.y;q.z=p.z;q.g=1;q.f=20000;q.sh=0;if(d<1.6||!this.W?.phys)return q;if(this.rays>90){return q;}
    const u={x:dx/d,y:dy/d,z:dz/d},h=this.ray(e,u,d-.7);if(!h)return q;
    // through: only the far side of the stone tells how thick it is
    const b=this.ray(p,{x:-u.x,y:-u.y,z:-u.z},d-.3),th=clamp(d-h.t-(b?b.t:0),.15,6),soft=h.i!==undefined&&this.W.kind[h.i]==='wood';let g=Math.pow(10,-((soft?6:11)+7*Math.min(th,2.5))/20),f=(soft?900:620)/(1+.45*th);let X=null,bl=1e9;
    // around: left, right and over, first close to the edge, then further out
    const l=Math.hypot(u.x,u.z)||1,sx=-u.z/l,sz=u.x/l;const mid=clamp(h.t+th*.5,Math.min(.8,d*.4),d-.5);for(const r of[.9,2,3.6,6]){for(let s=0;s<3;s++){const B=s===2?{x:e.x+u.x*mid,y:e.y+u.y*mid+r,z:e.z+u.z*mid}:{x:e.x+u.x*mid+sx*(s?r:-r),y:e.y+u.y*mid,z:e.z+u.z*mid+sz*(s?r:-r)};if(B.y<.15)continue;const a=[B.x-e.x,B.y-e.y,B.z-e.z],L1=Math.hypot(...a),c=[p.x-B.x,p.y-B.y,p.z-B.z],L2=Math.hypot(...c);if(L1+L2>=bl)continue;if(this.ray(e,{x:a[0]/L1,y:a[1]/L1,z:a[2]/L1},L1))continue;if(L2>.8&&this.ray(B,{x:c[0]/L2,y:c[1]/L2,z:c[2]/L2},L2-.7))continue;bl=L1+L2;X=[a[0]/L1,a[1]/L1,a[2]/L1];}if(X)break;}
    if(X){const dl=bl-d,gd=Math.pow(10,-(3+9*Math.log10(1+2.2*dl))/20);if(gd>g){/* the ear turns to the edge it comes around, and the detour counts as distance */g=gd;f=clamp(1500/(dl+.18),620,7000);q.x=e.x+X[0]*bl;q.y=e.y+X[1]*bl;q.z=e.z+X[2]*bl;q.d=bl;}}
    q.g=g;q.f=f;q.sh=1;return q;}
  // walls that throw a loud sound back: the mirror image behind the wall gives direction, distance and delay in one
  back(p,d,max=3){const e=this.A.ear,L=[];for(let i=0;i<N;i++){const h=this.H[i];if(!h||h.t<2.2||h.n.y>.6)continue;const n=h.n,s=(p.x-h.p.x)*n.x+(p.y-h.p.y)*n.y+(p.z-h.p.z)*n.z;if(s<.8)continue;const m={x:p.x-2*s*n.x,y:p.y-2*s*n.y,z:p.z-2*s*n.z},a=(e.x-h.p.x)*n.x+(e.y-h.p.y)*n.y+(e.z-h.p.z)*n.z,k=a/(a+s),rx=e.x+(m.x-e.x)*k,ry=e.y+(m.y-e.y)*k,rz=e.z+(m.z-e.z)*k;if((rx-h.p.x)**2+(ry-h.p.y)**2+(rz-h.p.z)**2>16+h.t*.6)continue;const len=Math.hypot(m.x-e.x,m.y-e.y,m.z-e.z),lag=(len-d)/343;if(lag<.014||lag>.42)continue;L.push({m,len,lag,k:h.k,r:{x:rx+n.x*.15,y:ry+n.y*.15,z:rz+n.z*.15}});}
    L.sort((a,b)=>a.len-b.len);const O=[];for(const w of L){if(O.length>=max||this.rays>110)break;if(O.some(o=>Math.abs(o.lag-w.lag)<.011))continue;const x=p.x-w.r.x,y=p.y-w.r.y,z=p.z-w.r.z,l=Math.hypot(x,y,z);if(l>1&&this.ray(w.r,{x:x/l,y:y/l,z:z/l},l-.7))continue;O.push(w);}return O;}
}
