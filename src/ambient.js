// The place is alive: what calls, creaks and drips depends on where one stands, the hour and the weather.
const R=Math.random,rr=(a,b)=>a+R()*(b-a);
const CALM={clear:1,fog:.8,rain:.25,storm:0,snow:.5,hail:0,sand:0,ash:.3};
export class Ambient{
  constructor(G){this.G=G;this.t={};this.beds={};}
  // each voice: name, seconds between calls, loudness, distance, height
  list(){const G=this.G,T=G.env.time,S=G.env.sky,K=G.spec?.kind,E=G.env.c,q=CALM[S]??1,L=[],on=(n,a,b,v,d,h)=>L.push([n,a,b,v,d,h]);
    if(q>.2&&T!=='night')on('am_crow',11/q,34/q,.55,26,9);if(q>.6&&(T==='dawn'||T==='day'))on('am_bird',5,17,.34,22,6);if(T==='night'&&q>.4)on('am_owl',16,44,.5,28,8);if((T==='night'||T==='dusk')&&q>.25)on('am_wolf',38,95,.55,60,6);if((S==='rain'||S==='fog')&&T!=='day')on('am_frog',10,28,.3,19,0);
    if(K==='cloister'||K==='graveyard'||K==='temple'||K==='village')on('am_bell',46,120,.5,70,14);if(K==='fortress'||K==='village'){on('am_creak',9,30,.4,15,3);on('am_chain',12,34,.36,14,4);}else if(K!=='henge')on('am_creak',22,60,.3,17,3);if(K==='graveyard')on('am_wings',20,55,.4,14,4);
    if(E.wet>.5)on('am_drip',.35,1.8,.34,8,1.2);on('am_pebble',12,36,.36,13,2);if(E.wind>.45)on('am_gust',7/E.wind,16/E.wind,.28+.36*E.wind,15,3);if(E.wind>.45)on('am_flap',9,26,.3,12,4);return L;}
  step(dt){const G=this.G,A=G.audio;A.snow=G.env.c.snow||0;if(A.c?.state!=='running'||!A.reel_l)return;const quiet=G.playing&&G.paused;if((this.k=(this.k||0)-dt)<=0){this.k=1.2;this.L=this.list();this.bed();}const c=G.R.cam.position;for(const [n,a,b,v,d,h] of this.L||[]){if(this.t[n]===undefined)this.t[n]=rr(0,b);if((this.t[n]-=dt)>0)continue;this.t[n]=rr(a,b);if(quiet)continue;const an=R()*6.283,q=d*rr(.55,1.1);let y=h*rr(.6,1.3);A.play(n,{x:c.x+Math.cos(an)*q,y:Math.max(.2,c.y-1.6+y),z:c.z+Math.sin(an)*q},{v:v*rr(.7,1.1),far:d>24});}}
  bed(){const G=this.G,A=G.audio,T=G.env.time,S=G.env.sky,E=G.env.c,q=CALM[S]??1,W={am_crickets:(T==='night'||T==='dusk')&&E.snow<.3?.30*q:0,am_insects:T==='day'&&S==='clear'?.16:0,am_storm:S==='storm'?.55:0,am_leafrain:S==='rain'?.30:0,am_hail:S==='hail'?.55:0,am_sand:S==='sand'?.55:0,am_burn:Math.min(.6,(G.burning||0)*.14)};
    for(const n in W){const b=this.beds[n];if(W[n]>.01){if(!b){const l=A.loop(n,null,0);if(l.rate)this.beds[n]={l,v:0};}if(this.beds[n]&&Math.abs(this.beds[n].v-W[n])>.01){this.beds[n].v=W[n];this.beds[n].l.vol(W[n]);}}else if(b){b.l.stop(2.5);delete this.beds[n];}}}
}
// what lies under a foot
export function surface(G,b){const p=b.pos;const E=G.env.c,W=G.W,h=W.ray({x:p.x,y:p.y+.5,z:p.z},{x:0,y:-1,z:0},1.1,b.body);const k=h&&h.i!==undefined?W.kind[h.i]:null;const ground=!k;if(E.snow>.42)return'snow';if(G.env.sky==='sand'&&E.pa>.5)return'sand';if(k==='wood')return'wood';if(ground){const K=G.spec?.kind;return E.wet>.6?'mud':K==='temple'||K==='fortress'||K==='pillars'||K==='theatre'?'sand':'grass';}return E.wet>.6?'wet':'stone';}
