// Playing with two thumbs. Left: a stick that appears where the thumb lands. Right: the whole half turns the view, and so does every button on it, because one
// has to aim while one speaks. Everything goes through the same doors as the controller. As soon as a real controller is used, all of it leaves the screen.
import {TOUCH} from './phone.js';
const $=i=>document.getElementById(i),cl=(x,a,b)=>x<a?a:x>b?b:x,{hypot,min,max}=Math,now=()=>performance.now();
const IC={
  speak:'<path d="M12 3.2a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.6 11a6.4 6.4 0 0 0 12.8 0M12 17.4v3.4"/>',
  again:'<path d="M19.2 12a7.2 7.2 0 1 1-2.2-5.2M19.4 3.4v3.9h-3.9"/><path d="M12 8.6l.9 2.5 2.5.9-2.5.9-.9 2.5-.9-2.5-2.5-.9 2.5-.9z"/>',
  strike:'<path d="M19.8 4.2 9.4 14.6M19.8 4.2l-.7 3.6L11 16M19.8 4.2l-3.6.7L8 13M6.4 12.2l5.4 5.4M8.3 15.7l-3.9 3.9"/>',
  block:'<path d="M12 3.4c2.4 1.5 4.7 2.2 7 2.3 0 7-2 11.7-7 14.9-5-3.2-7-7.9-7-14.9 2.3-.1 4.6-.8 7-2.300zM12 7.600v8.800M8.4 10.800h7.2"/>',
  dodge:'<path d="M4 7.500h7.500M3 12h6M4 16.500h7.500M13 6l6 6-6 6"/>',
  jump:'<path d="M5.5 13.5 12 7l6.5 6.500M5.5 18.5 12 12l6.5 6.5"/>',
  wheel:'<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="2.7"/><path d="M12 3.400v5.900M12 14.700v5.900M3.4 12h5.900M14.7 12h5.900M5.9 5.900l4.2 4.200M13.9 13.900l4.2 4.200M18.1 5.900l-4.2 4.200M10.1 13.900l-4.2 4.2"/>',
  stop:'<path d="M6.5 6.500l11 11M17.5 6.500l-11 11"/>'};
const NAME={speak:'Speak',again:'Repeat the last spell',block:'Block',dodge:'Dodge',jump:'Jump',wheel:'Spell wheel'};
export const icon=k=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
// a round pane in lead: rim, inner line, and a ring that fills while power gathers
const pane=k=>`<svg class="fr" viewBox="-50 -50 100 100" aria-hidden="true"><circle class="a" r="48"/><circle class="b" r="${k==='speak'?43.5:42}"/>${k==='speak'?'<circle class="c" r="45.8" pathLength="100"/>':''}</svg>`;
export class Touch{
  constructor(G){this.G=G;this.p=new Map();this.v=[0,0];this.st=null;this.dx=this.dy=0;this.hold={};this.was='';if(!TOUCH)return;
    const e=this.e=document.createElement('div');e.id='tc';e.innerHTML=`<div id="tS"><svg viewBox="-60 -60 120 120" aria-hidden="true"><circle class="a" r="57"/><circle class="b" r="51"/><path class="t" d="M0-51 5-41 0-31-5-41zM51 0 41 5 31 0 41-5zM0 51-5 41 0 31 5 41zM-51 0-41-5-31 0-41 5z"/></svg><i></i></div>`+Object.keys(NAME).map(k=>`<button type="button" tabindex="-1" class="tb" data-k="${k}" aria-label="${NAME[k]}">${pane(k)}${icon(k)}${k==='again'?icon('strike'):k==='dodge'?icon('stop'):''}</button>`).join('');
    $('hud').after(e);this.S=e.firstChild;this.K=this.S.lastChild;this.B=Object.fromEntries([...e.querySelectorAll('.tb')].map(b=>[b.dataset.k,b]));this.ring=e.querySelector('.c');
    // nothing the browser does by itself with a finger: no selecting, no zoom, no mouse made out of a tap
    for(const t of['touchstart','touchmove','touchend'])e.addEventListener(t,x=>{if(x.cancelable)x.preventDefault();},{passive:false});e.addEventListener('contextmenu',x=>x.preventDefault());
    e.addEventListener('pointerdown',x=>this.down(x));e.addEventListener('pointermove',x=>this.move(x));for(const t of['pointerup','pointercancel','lostpointercapture'])e.addEventListener(t,x=>this.up(x,t!=='pointerup'));
    // a finger on the picture while the controller lies on the table: back to the thumbs
    $('view').addEventListener('pointerdown',x=>{if(x.pointerType!=='mouse'&&this.can&&G.pad.on&&now()-G.pad.act>1500){G.pad.use(false);this.show();}});
    addEventListener('blur',()=>this.drop());document.addEventListener('visibilitychange',()=>{if(document.hidden)this.drop();});}
  get can(){return TOUCH&&(this.G.cfg.touch??1)!==0;}
  // the thumbs are what this player plays with right now
  get on(){return this.can&&!this.G.pad?.on;}
  say(k){return{speak:'Hold the large button',cast:'The large button casts, hold for more power',again:'Tap the arrow'}[k];}
  show(){if(!this.e)return;const G=this.G,o=this.on,B=document.body.classList,v=o&&G.playing&&!G.paused&&!G.wait&&!B.contains('menu');if(B.contains('thumbs')!==o){B.toggle('thumbs',o);G.bind?.draw();G.idleHint?.();}if(this.vis!==v){this.vis=v;this.e.classList.toggle('on',v);if(!v)this.drop();}}
  buzz(ms=9){if(this.G.cfg.rumble)try{navigator.vibrate?.(ms);}catch{}}
  down(x){const G=this.G;if(!this.vis||x.pointerType==='mouse'&&x.button)return;x.preventDefault();try{this.e.setPointerCapture(x.pointerId);}catch{}G.wake();if(G.typing){G.type(false);return;}
    const f={x:x.clientX,y:x.clientY,x0:x.clientX,y0:x.clientY,t:x.timeStamp,k:''},hit=x.target.closest?.('.tb');
    if(G.askd){const r=$('say').getBoundingClientRect();if(f.x>r.left&&f.x<r.right&&f.y>r.top-12&&f.y<r.bottom+12){G.accept();return;}}
    // the open window of spells takes the next finger, wherever it is put down on it
    if(this.open&&G.wh.on&&!hit){const r=$('rose').getBoundingClientRect(),q=150/(r.width*.36);G.wh.v=[0,0];G.wh.move((f.x-r.left-r.width/2)*q,(f.y-r.top-r.height/2)*q);f.k='pick';this.open=0;this.p.set(x.pointerId,f);return;}
    if(hit){f.k=hit.dataset.k;hit.classList.add('dn');this.buzz();this.press(f.k,f);}
    else if(f.x<innerWidth*.42&&!this.st){f.k='stick';this.st=f;const R=this.R=this.S.offsetWidth/2;f.x0=cl(f.x,R*.8,innerWidth);f.y0=cl(f.y,R*.8,innerHeight-R*.7);this.S.classList.add('dn');this.S.style.left=f.x0+'px';this.S.style.top=f.y0+'px';this.tilt(f);}
    else f.k='look';this.p.set(x.pointerId,f);}
  press(k,f){const G=this.G,W=G.wh,v=G.voice;
    if(k==='speak'){if(W.on){this.open=0;W.close();}if(W.fire())return;/* nothing to listen with: the same button brings the keyboard, once the finger is up, because only then a phone lets it come */if(v.state==='none'||v.state==='off'||v.model==='failed'){f.type=1;return;}G.listen(true);}
    else if(k==='again'){if(!W.fire()){if(!G.lastP&&!G.me?.wd)G.toast('','Nothing to repeat yet',1400);G.wind();}}
    else if(k==='dodge'){if(G.chan){G.release(true);f.k='look';}else G.dodge();}
    else if(k==='wheel'){if(W.on){this.open=0;W.close(false);f.k='';}else{W.open();this.open=0;}}
    else this.hold[k]=1;}
  move(x){const f=this.p.get(x.pointerId);if(!f)return;x.preventDefault();const dx=x.clientX-f.x,dy=x.clientY-f.y;f.x=x.clientX;f.y=x.clientY;
    if(f.k==='stick'){this.tilt(f);return;}if(f.k==='wheel'||f.k==='pick'){this.G.wh.move(dx*1.7,dy*1.7);return;}if(!f.k)return;
    // a button that is only pressed does not nudge the aim; one that is dragged turns the view like the empty half
    if(f.k!=='look'&&!f.far){if(hypot(f.x-f.x0,f.y-f.y0)<7)return;f.far=1;return;}this.dx+=dx;this.dy+=dy;}
  // the base follows a thumb that wanders off, so the way back is never long
  tilt(f){const R=this.R*.62;let x=f.x-f.x0,y=f.y-f.y0,l=hypot(x,y);if(l>R*1.5){const q=1-R*1.5/l;f.x0+=x*q;f.y0+=y*q;this.S.style.left=f.x0+'px';this.S.style.top=f.y0+'px';x=f.x-f.x0;y=f.y-f.y0;l=R*1.5;}const m=min(1,l/R),d=m<.14?0:(m-.14)/.86;this.v=l?[x/l*d,y/l*d]:[0,0];this.run=l>R*1.16&&-y>l*.45;this.S.classList.toggle('run',this.run);const c=l?min(l,R)/l:0;this.K.style.transform=`translate(${(x*c).toFixed(1)}px,${(y*c).toFixed(1)}px)`;}
  up(x,lost){const f=this.p.get(x.pointerId);if(!f)return;this.p.delete(x.pointerId);f.d=x.timeStamp-f.t;this.end(f,lost);}
  end(f,lost){const G=this.G,W=G.wh,k=f.k;for(const b in this.B)if(![...this.p.values()].some(q=>q.k===b))this.B[b].classList.remove('dn');
    if(k==='stick'){this.st=null;this.v=[0,0];this.run=false;const s=this.S;s.classList.remove('dn','run');s.style.left=s.style.top='';this.K.style.transform='';}
    else if(k==='speak'){if(f.type){if(!lost){G.type(true);$('spell').focus();}}else if(!W.let_()){if(G.chan)G.release(lost);}}
    else if(k==='again'){if(!W.let_())G.unwind(lost);}
    else if(k==='wheel'){/* a short tap leaves it open for a second tap, a held one chooses where the thumb lets go */if(!lost&&f.d<280&&hypot(f.x-f.x0,f.y-f.y0)<12)this.open=1;else W.close(!lost);}
    else if(k==='pick')W.close(!lost);else this.hold[k]=0;}
  drop(){if(!this.e)return;const L=[...this.p.values()];this.p.clear();for(const f of L)this.end(f,true);this.hold={};this.dx=this.dy=0;this.open=0;const P=this.G.pad;if(P&&!P.on){P.lx=P.ly=0;P.jump=P.run=false;}if(this.G.me)this.G.me.wantP=false;}
  poll(dt){if(!this.e)return;this.show();if(!this.vis)return;const G=this.G,P=G.pad,m=G.me,H=this.hold;if(!m)return;P.lx=this.v[0];P.ly=this.v[1];P.run=this.run;P.jump=!!H.jump;m.wantP=!!H.block;if(this.open&&!G.wh.on)this.open=0;
    let x=this.dx,y=this.dy;this.dx=this.dy=0;if((x||y)&&m.alive&&!G.wh.on){const f=G.foe,s=hypot(x,y)/max(dt,.004);let near=0;if(f?.alive&&!(f.hidden>0)){const e=m.eye(),a=f.pos.x-e.x,b=f.pos.y+1-e.y,c=f.pos.z-e.z,l=hypot(a,b,c)||1;near=cl(((a*m.aim.x+b*m.aim.y+c*m.aim.z)/l-.975)/.02,0,1);}
      /* slow is exact, a flick goes far; a little calmer over the rival and behind a raised shield, like on the controller */const k=.0052*(G.cfg.look/100)*(1+.9*cl((s-250)/1500,0,1))*(1-.28*near*cl(1-s/900,0,1))*(H.block?.8:1);x*=k;y*=k*.86;m.yaw-=x;m.pitch=cl(m.pitch-y,-1.5,1.5);G.mx+=x*330;G.my+=y*330;}
    // what the buttons show
    const w=(G.chan?'c':'')+(m.wd?'w':'')+(G.wh.on?'r':'')+(G.wh.ready?'a':'');if(w!==this.was){this.was=w;const C=this.e.classList;C.toggle('chan',!!G.chan);C.toggle('armed',!!m.wd);C.toggle('rose',!!G.wh.on);C.toggle('ready',!!G.wh.ready);}
    const c=G.chan||G.rc?cl(m.chg||0,0,1):0,q=Math.round(c*50)*2;if(q!==this.q){this.q=q;this.ring.style.strokeDashoffset=100-q;}
    const l=G.chan?Math.round((G.voice.state==='mic'?cl(G.voice.level||0,0,1):.4)*20)/20:0;if(l!==this.l){this.l=l;this.B.speak.style.setProperty('--l',l);}}
}
