// Elements know each other. What a spell leaves on the ground stays for a while, and the next spell meets it there:
// lightning runs through water, fire lights gas, frost takes a puddle, water kills a fire, wind carries it on.
import * as THREE from 'three';
const {min,max,hypot,random:R}=Math,rr=(a,b)=>a+R()*(b-a),v3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const LEAVES={water:['wet',14],blood:['wet',10],ice:['ice',10],fire:['fire',4.5],lava:['fire',7],nuclear:['fire',6],plasma:['fire',3],poison:['gas',6.5],acid:['gas',4.5]},HOT=new Set(['fire','lava','nuclear','plasma']);
const SAY={whirl:'The whirlwind takes it up',conduct:'The lightning runs through the water',gas:'The poison catches fire',freeze:'The water freezes over',steam:'Fire and water turn to steam',spread:'The wind carries the fire',melt:'The ice melts',soaked:'Soaked: lightning bites deeper',shatter:'Frozen: a heavy blow shatters'};
export class React{
  constructor(G){this.G=G;this.F=[];this.tk=0;}
  clear(){this.F=[];}
  tell(k,by){const G=this.G,s=this.said||(this.said={});if(by!==G.me||s[k]||G.chan)return;s[k]=1;G.toast(SAY[k],'',2400);}
  near(k,p,r){return this.F.filter(f=>f.k===k&&hypot(f.p.x-p.x,f.p.z-p.z)<f.r+r&&Math.abs(f.p.y-p.y)<2.4);}
  leave(k,p,r,by,T){if(this.F.length>22)this.F.shift();const f={k,p:p.clone(),r,by,t:0,T,live:0};this.F.push(f);return f;}
  // a spell struck here
  strike(sp,M,p,r,o={}){const G=this.G,W=G.W;if(!o.small)G.live?.cling(M,p,r,o);if(o.small&&r<.5||W.q_(p.x,p.z)>26)return;const g=W.floor(p.x,p.z,p.y+1.2);if(p.y-g>1.6+r)return;const at=v3(p.x,g+.05,p.z),R_=max(.9,min(3.6,r*1.5)),by=sp.by,rain=G.env.c.wet>.6&&G.env.c.snow<.4;let n=0;
    for(const {k,v} of M.list.slice(0,2)){if(v<.22)continue;
      if(k==='lightning'){const L=this.near('wet',at,R_*1.3);if(!L.length&&rain)L.push(this.leave('wet',at,min(4,R_*1.5),by,2.2));for(const f of L){if(f.live>0)continue;f.live=1.7;f.by=by;n++;G.audio.play('zap_s',f.p,{v:.9,r:.7});this.tell('conduct',by);}}
      else if(HOT.has(k)){for(const f of this.near('gas',at,R_)){f.T=0;n++;this.flare(sp,f);this.tell('gas',by);}for(const f of this.near('ice',at,R_*.8)){f.T=0;n++;this.steam(f.p,f.r*.7);this.leave('wet',f.p,f.r,by,9);W.splat(f.p,f.r,3,.8);this.tell('melt',by);}for(const f of this.near('wet',at,R_*.6)){f.T=min(f.T,f.t+.2);n++;this.steam(f.p,f.r);this.tell('steam',by);}}
      else if(k==='water'){for(const f of this.near('fire',at,R_)){f.T=0;n++;this.steam(f.p,f.r);this.tell('steam',by);}for(const x of G.players)if(x.st.burn&&hypot(x.pos.x-at.x,x.pos.z-at.z)<R_+1){delete x.st.burn;this.steam(x.pos,.8);}}
      else if(k==='ice'){for(const f of this.near('wet',at,R_*1.2)){f.k='ice';f.t=0;f.T=13;n++;W.splat(f.p,f.r*1.1,2,1);G.audio.play('st_crack',f.p,{v:.5,r:1.6});G.fx.ring(f.p.clone().add(v3(0,.2,0)),f.r*1.2,.5);for(let i=0;i<14*f.r;i++){const a=R()*6.283,d=f.r*Math.sqrt(R());G.fx.p(7,v3(f.p.x+Math.cos(a)*d,f.p.y+rr(.02,.5),f.p.z+Math.sin(a)*d),v3(0,.1,0),rr(.5,1.2),.03,.006,{c:[.7,.88,1],e:6,drag:1});}this.tell('freeze',by);}}
      else if(k==='wind'){for(const f of this.near('fire',at,R_*1.4)){if(f.sp)continue;f.sp=1;n++;const d=f.p.clone().sub(by?by.pos:at).setY(0).normalize();for(let i=1;i<4;i++)sp.after(.14*i,()=>{const q=f.p.clone().addScaledVector(d,i*1.7).add(v3(rr(-.8,.8),0,rr(-.8,.8)));W.keep(q,25);q.y=W.floor(q.x,q.z,q.y+1.5)+.05;this.leave('fire',q,1.1,by,3.6);G.after.add(G.blendOf('fire'),q.clone().add(v3(0,.1,0)),1.0,{});G.fx.emit(G.blendOf('fire'),q,16,{s:.6,sp:2,life:.7,dir:d,along:3});G.audio.play('s_fire',q,{v:.4,r:1.3});});this.tell('spread',by);}for(const f of this.near('gas',at,R_*1.6))f.T=min(f.T,f.t+.6);}
      const L=LEAVES[k];if(L&&!n){const f=this.near(L[0],at,-.4)[0];if(f){f.t=0;f.T=L[1];f.r=min(4.2,max(f.r,R_)+.12);f.by=by;}else this.leave(L[0],at,R_,by,L[1]);}}}
  steam(p,r){const G=this.G;G.audio.play('sizzle',p,{v:.7,r:.8});for(let i=0;i<10+r*9;i++){const a=R()*6.283,d=r*Math.sqrt(R());G.fx.p(2,v3(p.x+Math.cos(a)*d,p.y+rr(0,.5),p.z+Math.sin(a)*d),v3(Math.cos(a)*.7,rr(.7,1.9),Math.sin(a)*.7),rr(1.8,3.6),rr(.2,.4),rr(1.1,2.1),{c:[.70,.74,.78],a:.34,drag:1.3,grav:-.25,turb:.6});}}
  flare(sp,f){const G=this.G,M=G.blendOf('fire'),p=f.p.clone().add(v3(0,.7,0)),r=f.r;G.fx.burst(M,p,r*.95,{pow:1.2});G.audio.impact?.(M,p,r,{});G.audio.play('s_boom_mid',p,{v:.9});sp.hitP(p,r*1.7,24,8,{self:true});sp.smash(p,r*1.5,120,{crater:.4,char:1});}
  // the ground works on whoever stands there; each player answers for their own body
  step(dt){const G=this.G;for(let i=this.F.length-1;i>=0;i--){const f=this.F[i];f.t+=dt;if(f.t>=f.T){this.F.splice(i,1);continue;}
      if(f.live>0){f.live-=dt;f.z=(f.z||0)-dt;if(f.z<0){f.z=rr(.05,.10);const M=G.blendOf('lightning'),q=()=>{const a=R()*6.283,d=f.r*Math.sqrt(R()),x=f.p.x+Math.cos(a)*d,z=f.p.z+Math.sin(a)*d;return v3(x,G.W.floor(x,z,f.p.y+1)+.05,z);};G.fx.bolt(q(),q(),M,{w:.014,life:.12,forks:1,i:20,far:1});if(R()<.4){G.fx.light({p:f.p.clone().add(v3(0,.4,0)),c:M.c,i:26*f.live,r:.2,life:.1,range:8});G.audio.play('zap_s',f.p,{v:.35,r:rr(.8,1.3)});}}}}
    for(const x of G.players)x.slip=0;if((this.tk+=dt)<.1)var hot=0;else{hot=this.tk;this.tk=0;}
    for(const x of G.players){if(!x.alive||!x.ground)continue;for(const f of this.F){const d=hypot(f.p.x-x.pos.x,f.p.z-x.pos.z);if(d>f.r+.25||Math.abs(f.p.y-x.pos.y)>1.1)continue;if(f.k==='ice'){if(!/shield/.test(x.el||''))x.slip=1;}if(!hot)continue;const own=x.isLocal||x.bot;
        if(f.k==='wet'){if(x.wr)x.wr.w=min(1,x.wr.w+hot*.8);else x.wear?.('water',.2);if(f.live>0&&own&&(x.zt||0)<G.t){x.zt=G.t+.36;G.hurt(x,7,{by:f.by,el:'lightning',fx:{shock:1},raw:1});}}
        else if(f.k==='fire'&&own&&d<f.r*.75)G.hurt(x,5*hot,{by:f.by,q:1,el:x.st.burn?undefined:'fire'});else if(f.k==='gas'&&own&&!x.shield)x.st.poison=max(x.st.poison||0,.5);}}}
  // the state a body is in changes what the next blow does. Returns the factor
  meet(x,o){const k=o.el,w=x.wr,S=x.st;let m=1;if(!k)return m;const wet=w&&w.w>.35;if(k==='lightning'&&wet){m=1.35;S.shock=max(S.shock||0,.8);this.tell('soaked',o.by);}else if(HOT.has(k)&&wet){m=.72;w.w*=.4;if(!o.q)this.steam(x.pos,.5);}else if(k==='water'&&S.burn){delete S.burn;if(!o.q)this.steam(x.pos,.6);}else if(k==='ice'&&wet&&!o.q)S.freeze=max(S.freeze||0,1.1);if(S.freeze&&!o.q&&/earth|metal|crystal|sound|gravity/.test(k)){m*=1.3;delete S.freeze;this.G.audio.play('gl_break',x.pos,{v:.8});for(let i=0;i<22;i++)this.G.fx.p(7,v3(x.pos.x+rr(-.4,.4),x.pos.y+rr(.2,1.8),x.pos.z+rr(-.4,.4)),v3(rr(-3,3),rr(0,3),rr(-3,3)),.7,.05,.01,{c:[.7,.88,1],e:7,drag:1.5,grav:7});this.tell('shatter',o.by);}return m;}
}
