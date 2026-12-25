// The sky on its own. A clock runs, the sun takes the path it has over Luxembourg in April, the moon follows at night, and the weather comes in the order it does
// outside: clouds before rain, wind before a storm, fog on a still morning. All of it follows from one number and a start, so two players see the same sky.
import {TIMES,SKIES} from './env.js';
const {sin,cos,tan,asin,atan2,abs,min,max,PI}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x)),sm=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;
export const HOUR=40; // seconds of play for one hour of the day: a full day takes sixteen minutes
const LAT=.8657,DEC=.222,NOON=.56;
const at=(h,dec)=>{const H=(h-12)/12*PI,el=asin(sin(LAT)*sin(dec)+cos(LAT)*cos(dec)*cos(H));return{el,az:NOON-atan2(sin(H),cos(H)*sin(LAT)-tan(dec)*cos(LAT))};};
export const sunAt=h=>at(h,DEC),moonAt=h=>at(h+11.2,.14); // a moon just short of full: up at dusk, gone after dawn
// light by the height of the sun: height, sun, sky, saturation, shade, exposure, glare
const N=TIMES.night,A=TIMES.dawn,D=TIMES.day,E=TIMES.dusk;
const LOW=[[-.24,[0,0,0],N.tint,.3,N.amb,1,0],[-.10,[0,0,0],[.050,.070,.140],.62,[.026,.034,.060],1,0]];
const UP=[...LOW,[0,[2.0,.70,.28],[.185,.150,.200],.95,[.044,.043,.064],1,.3],[.10,[4.6,1.95,.95],[.262,.215,.275],.95,[.056,.054,.080],1,.5],[A.el,A.sun,A.tint,A.sat,A.amb,1,A.disc],[.50,[7.3,5.6,4.0],[.43,.48,.60],.9,[.105,.120,.160],1.2,.55],[D.el,D.sun,D.tint,D.sat,D.amb,D.key,D.disc]];
const DOWN=[...LOW,[0,[2.3,.62,.24],[.190,.130,.165],1,[.040,.040,.062],1,.25],[.10,[4.9,2.0,.90],[.225,.185,.230],.92,[.046,.052,.078],1,.35],[E.el,E.sun,E.tint,E.sat,E.amb,1,.1],[.60,[7.6,6.1,4.5],[.44,.52,.68],.85,[.105,.130,.170],1.25,.4],[D.el,D.sun,D.tint,D.sat,D.amb,D.key,D.disc]];
const light=(el,up)=>{const K=up?UP:DOWN;let i=0;while(i<K.length-2&&el>K[i+1][0])i++;const a=K[i],b=K[i+1],t=cl((el-a[0])/(b[0]-a[0])),v=(p,q)=>p.map((x,j)=>mix(x,q[j],t));return{sun:v(a[1],b[1]),tint:v(a[2],b[2]),sat:mix(a[3],b[3],t),amb:v(a[4],b[4]),key:mix(a[5],b[5],t),disc:mix(a[6],b[6],t)};};
// states of the weather. The named ones are those a player can choose; between them lie the ones nobody chooses but everybody knows
const S={...SKIES,
  fair:{...SKIES.clear,sun:.96,sky:1,sat:1.12,cloud:.42,wind:.45,wet:.1},
  grey:{sun:.40,sky:.76,sat:.68,cloud:1.15,rain:0,wet:.2,snow:0,fog:1.15,bolt:0,wind:.6,patter:0,veil:.15},
  front:{sun:.26,sky:.46,sat:.45,cloud:1.45,rain:0,wet:.2,snow:0,fog:1.3,bolt:.3,wind:1.15,patter:0,veil:.3},
  rain:{...SKIES.rain,sun:.48,sky:.74,sat:.66,cloud:1.25,fog:1.4}, // steady rain under a closed sky; the player's own “Rain” lets the sun through
  drizzle:{sun:.62,sky:.86,sat:.8,cloud:1.05,rain:.45,wet:.8,snow:0,fog:1.7,bolt:0,wind:.35,patter:.2,pa:.6,veil:.7},
  mist:{sun:.70,sky:.86,sat:.7,cloud:.7,rain:0,wet:.45,snow:0,fog:2.9,bolt:0,wind:.15,patter:0,veil:.3,bank:1.1},
  flurry:{sun:.6,sky:.88,sat:.6,cloud:1.1,rain:0,wet:.1,snow:.45,fog:1.3,bolt:0,wind:.5,patter:0,pk:1,pa:.45,veil:.5}};
export const NAMES=Object.keys(S);const LABEL={fair:'clear',grey:'clear',front:'storm',drizzle:'rain',mist:'fog',flurry:'snow'};
const FIELDS=['sun','sky','sat','cloud','rain','wet','snow','fog','bolt','wind','patter','pa','veil','bank'],DEF={bank:.35};
// what may follow, how likely, given the hour and whether the air is cold; and how long it stays
const NEXT={clear:(h,c)=>({fair:3,clear:1,mist:h<7||h>22?3:0}),fair:(h,c)=>({grey:4,clear:2.5,mist:h<6?1.5:0}),grey:(h,c)=>c?{flurry:4,fair:1}:{drizzle:3,rain:2.5,front:h>12&&h<21?2.5:.6,fair:2,flurry:.7},front:(h,c)=>({storm:5,rain:1,fair:.6}),drizzle:(h,c)=>({rain:3,grey:2,mist:h<8||h>21?1.5:0}),rain:(h,c)=>({drizzle:3,storm:h>12&&h<22?1.6:.6,grey:1.5}),storm:(h,c)=>({rain:4,hail:1.4,drizzle:1}),hail:()=>({rain:3,storm:1}),
  mist:(h)=>({fog:h>1&&h<8?2.5:.4,fair:h>8?4:1,clear:1}),fog:(h)=>({mist:h>7?5:2,fog:h<7?1.5:0}),flurry:()=>({snow:4,grey:1}),snow:()=>({flurry:2.5,snow:1}),sand:()=>({fair:1}),ash:()=>({grey:1})};
const STAY={clear:[95,170],fair:[70,130],grey:[45,85],front:[24,40],drizzle:[45,85],rain:[75,140],storm:[60,115],hail:[22,38],mist:[50,90],fog:[70,120],flurry:[35,60],snow:[90,170],sand:[60,90],ash:[60,90]};
const COLD=new Set(['flurry','snow']);
const rnd=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
export class Dynamic{
  // seed, hour at the start, weather at the start, seconds already gone by
  constructor(seed,h,k,gone=0){this.seed=seed>>>0;this.h0=h;this.k0=S[k]?k:'fair';this.t0=performance.now()-gone*1000;this.r=rnd(this.seed);this.L=[{t:0,k:this.k0,n:this.stay(this.k0),f:0}];}
  stay(k){const [a,b]=STAY[k];return a+(b-a)*this.r();}
  get gone(){return(performance.now()-this.t0)/1000;}
  hour(t=this.gone){return(this.h0+t/HOUR)%24;}
  seg(t){const L=this.L;for(let l=L[L.length-1];l.t+l.n<=t;l=L[L.length-1]){const e=l.t+l.n,h=this.hour(e),W=NEXT[l.k](h,COLD.has(l.k)),K=Object.keys(W);let q=this.r()*K.reduce((s,k)=>s+W[k],0),k=K[0];for(const x of K){k=x;if((q-=W[x])<0)break;}L.push({t:e,k,n:this.stay(k),f:k==='hail'?7:k==='storm'?14:18+16*this.r()});if(L.length>40)L.shift();}
    let i=L.length-1;while(i>0&&L[i].t>t)i--;return i;}
  // everything the sky needs at this moment
  now(t=this.gone){const h=this.hour(t),i=this.seg(t),s=this.L[i],p=this.L[i-1],a=S[s.k],b=p&&S[p.k],q=b?sm(0,s.f,t-s.t):1,w={};for(const f of FIELDS){const x=a[f]??DEF[f]??0;w[f]=b?mix(b[f]??DEF[f]??0,x,q):x;}const col=(f)=>[0,1,2].map(j=>b?mix(b[f]?.[j]??1,a[f]?.[j]??1,q):a[f]?.[j]??1),tm=col('tm'),fc=col('fc');
    // single clouds draw over the sun, broken sky only
    const br=sm(.2,.45,w.cloud)*(1-sm(.75,1.1,w.cloud)),pass=sm(.15,.75,.5+.5*sin(t*.083+this.seed%7)*sin(t*.031+1.7)),shade=1-.5*br*pass;
    const S_=sunAt(h),M_=moonAt(h),up=h<12,L=light(S_.el,up),night=sm(-.09,-.20,S_.el)*sm(.03,.22,M_.el),sun=S_.el>-.055,k=sun?sm(-.02,.075,S_.el):night,c=sun?L.sun:N.sun,P=sun?S_:M_,cloudy=w.cloud<.4?1:w.cloud<1?mix(1,.55,(w.cloud-.4)/.6):mix(.55,0,cl((w.cloud-1)/.35));
    this.state=s.k;this.time=S_.el>.5?'day':S_.el>-.1?(up?'dawn':'dusk'):'night';this.sky=LABEL[s.k]||s.k;
    return{src:sun?0:1,g:{az:P.az,el:max(.055,P.el),sa:S_.az,s0:c[0]*k*w.sun*shade,s1:c[1]*k*w.sun*shade,s2:c[2]*k*w.sun*shade,t0:L.tint[0]*w.sky*tm[0],t1:L.tint[1]*w.sky*tm[1],t2:L.tint[2]*w.sky*tm[2],pa:w.pa,veil:w.veil,bank:w.bank,f0:fc[0],f1:fc[1],f2:fc[2],sat:min(1.15,L.sat*w.sat),a0:L.amb[0],a1:L.amb[1],a2:L.amb[2],star:sm(-.08,-.22,S_.el)*cloudy*(1-sm(1.8,3.6,w.fog)),key:L.key,disc:L.disc*sm(.72,.95,w.sun*shade)*(sun?1:0),cloud:w.cloud,rain:w.rain,wet:w.wet,snow:w.snow,fog:w.fog,bolt:w.bolt,wind:w.wind,patter:w.patter},pk:(q>.5?a:b).pk||0};}
  // for the other player, and back
  pack(){return[this.seed,+this.h0.toFixed(3),NAMES.indexOf(this.k0),+this.gone.toFixed(2)];}
  static open(m){return Array.isArray(m)&&m.length===4&&m.every(Number.isFinite)&&NAMES[m[2]]&&m[1]>=0&&m[1]<24&&m[3]>=0&&m[3]<1e5?new Dynamic(m[0],m[1],NAMES[m[2]],m[3]):null;}
}
export const HOURS={dawn:6.35,day:12.6,dusk:16.7,night:22.8};
