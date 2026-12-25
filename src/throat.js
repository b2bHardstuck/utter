// A voice is not a sound file that hangs in the air. It leaves a mouth that faces somewhere, in a body that runs, freezes, burns and runs out of breath.
// What a head does to its own voice from the side and from behind, what a step does to a diaphragm, what a small or a giant throat does to the resonances:
// all of it is worked out anew while somebody speaks, for the rivals and for the friend on the other end of the line alike.
const {min,max,sin,cos,hypot,exp,sqrt,PI}=Math,cl=(x,a=0,b=1)=>max(a,min(b,x));
export class Mouth{
  // src: anything that sounds. raw: a live person, who is tired or cold all by themselves
  constructor(c,src,raw=false){this.c=c;this.raw=raw;this.src=src;const F=(t,f,q=.7,g=0)=>{const b=c.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;b.gain.value=g;return b;};
    this.body=c.createGain();this.chest=F('peaking',165,.8);this.lip=F('peaking',620,.9);this.tw=F('peaking',2700,.8);this.thr=F('lowpass',14000,.3);this.head=F('highshelf',1500,.5);this.low=F('lowshelf',420,.5);
    src.connect(this.body).connect(this.chest).connect(this.lip).connect(this.tw).connect(this.thr);/* the room hears a head from all sides, the listener only from one */this.thr.connect(this.low).connect(this.head);this.out=this.head;this.room=this.thr;this.ph=0;this.st=0;this.last=c.currentTime;this.rate=1;}
  // p: who speaks. ear: where one listens from
  step(p,ear,dist){const c=this.c,t=c.currentTime,dt=min(.1,max(0,t-this.last));this.last=t;if(!p)return;const T=(a,v,k=.05)=>a.setTargetAtTime(v,t,k),sz=p.sz||1,S=p.st||{},v=hypot(p.vel?.x||0,p.vel?.z||0),hp=p.hp??100;
    // 1. the head in the way of its own voice. Low tones bend around it, high ones do not
    const e=p.eye?p.eye():p.pos,dx=ear.x-e.x,dy=ear.y-e.y,dz=ear.z-e.z,d=hypot(dx,dy,dz)||1,a=p.aim||{x:0,y:0,z:-1},q=(1-(a.x*dx+a.y*dy+a.z*dz)/d)/2,near=cl(d/1.2);
    T(this.head.gain,-(1.0*q+12*q*q)*near);T(this.low.gain,-(3.2*q*q)*near+(d<2.2?(2.2-d)*2.2:0));this.q=q;
    // 2. the size of the throat. A longer one rings lower, a short one higher; the folds follow
    const k=cl(sz**-.62,.55,1.7);T(this.lip.frequency,620*k);T(this.tw.frequency,2700*k);T(this.chest.frequency,cl(165*k,70,320));T(this.chest.gain,sz>1.15?6:sz<.8?-9:0);T(this.lip.gain,sz>1.15?3:0);
    // 3. how hard it is pushed. Far away one has to shout, and a shout has more edge, not just more level
    const far=cl((d-6)/16),tired=this.raw?0:cl((55-hp)/55),work=cl(v/6.5);T(this.tw.gain,3.4*far-3.2*tired+(this.raw?0:1.2*work));T(this.thr.frequency,(S.poison?3600:14000)*(1-.45*tired)*(p.cu?.k==='mute'?.12:1));
    // 4. a body in motion shakes the breath under the voice: every step a jolt, cold a shiver, a shock a cramp
    let g=1,w=0;if(v>1.2&&p.ground!==false){this.st+=dt*(1.5+v*.27)*2*PI;const j=max(0,sin(this.st))**6;g-=.30*work*j;w-=.020*work*j;}if(!this.raw){if(S.freeze||S.slow){const s=sin(t*2*PI*8.6)*(.6+.4*sin(t*2.7));g-=.26*(.5+.5*s);w+=.011*s;}if(S.shock){const s=sin(t*2*PI*23);g-=.34*(.5+.5*s);w+=.02*s;}
      if(tired>0){this.ph+=dt*2*PI*(5.1+1.3*sin(t*.9));w+=.007*tired*sin(this.ph);g-=.12*tired*(.5+.5*sin(this.ph*.37+1));}}
    T(this.body.gain,max(.2,g*(1-.22*tired)),.012);const r=cl(k*(1+w)*(1-.035*tired)*(1+.03*far*(this.raw?0:1)),.5,1.8);if(this.src.playbackRate&&!this.raw)T(this.src.playbackRate,r,.016);this.rate=r;}
  off(){for(const n of[this.body,this.chest,this.lip,this.tw,this.thr,this.low,this.head])n.disconnect();}
}
