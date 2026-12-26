// Forbidden words. Either player may forbid some; in a duel both lists hold for both, and a spell that has such a word in it does not leave the wand.
const $=i=>document.getElementById(i),MAX=30,LEN=28;
const norm=t=>String(t||'').toLowerCase().replace(/[’`]/g,"'").replace(/'s\b/g,'').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
const stem=w=>w.length>4&&/ves$/.test(w)?w.slice(0,-3)+'f':w.length>4&&/(?:sh|ch|x|ss)es$/.test(w)?w.slice(0,-2):w.length>3&&/[^s]s$/.test(w)?w.slice(0,-1):w;
const END=/^(?:s|es|ed|d|ing|y|er|ers|en|n)$/;
// one word against a forbidden one: itself, its plural and its other endings, and what is built with it (fireball, firestorm, snowball)
function same(w,b){if(w===b||stem(w)===stem(b))return true;const s=stem(b),v=s.endsWith('e')&&s.length>3?s.slice(0,-1):s;if(s.length>=3&&w.startsWith(s)){const r=w.slice(s.length);if(END.test(r)&&!(r.length===1&&r!=='s'&&s.length<4)||r.length>=3)return true;}if(v!==s&&w.startsWith(v)&&/^(?:ing|y|ed)$/.test(w.slice(v.length)))return true;const z=stem(w);return s.length>=4&&z.endsWith(s)&&z.length-s.length>=3;}
export function banned(t,L){const W=norm(t).split(' ').filter(Boolean);if(!W.length)return null;for(const b of L){const B=b.split(' '),c=B.join('');if(B.length===1&&W.some(w=>same(w,b)))return b;/* several words in a row, however they were written: "black hole", "blackhole", "fire ball" */for(let i=0;i<W.length;i++){let s='';for(let j=i;j<Math.min(W.length,i+4);j++){s+=W[j];if((B.length>1||j>i)&&stem(s)===stem(c))return b;}}}return null;}
export const clean=L=>[...new Set((Array.isArray(L)?L:[]).slice(0,MAX*2).map(x=>typeof x==='string'?norm(x).slice(0,LEN).trim():'').filter(x=>x.replace(/ /g,'').length>1))].slice(0,MAX);
export class Taboo{
  constructor(G){this.G=G;this.mine=clean(G.cfg.ban);this.theirs=[];this.from=null;}
  // what the other one forbids counts for as long as that connection does
  their(){return this.G.net&&this.from===this.G.net?this.theirs:[];}
  all(){return[...new Set([...this.mine,...this.their()])];}
  hit(...t){const L=this.all();if(!L.length)return null;for(const x of t){const b=x&&banned(x,L);if(b)return b;}return null;}
  // true when it was refused; says why
  stop(...t){const b=this.hit(...t);if(!b)return false;const G=this.G;G.toast('“'+b+'”','is a forbidden word',1700);G.audio.play('u_fail',null,{v:.5});G.pad?.tap(.5,.2,140);return true;}
  parts(t,said){let s=String(t||'');if(said)s=s.replace(/^\s*(?:please |i want to |let's )?(?:ban|forbid|no more|add|the words?|words?)\b(?: the)?(?: words?)?/i,'');const E=w=>this.G.brain?.isEl(w);return s.split(/[,;.!?\n]+|\band\b|\bor\b/i).map(norm).filter(Boolean).flatMap(x=>{const W=x.split(' ');return W.length>1&&W.every(E)?W:[x];});}
  add(t,said){const o=this.mine.length,P=clean(this.parts(t,said));this.mine=clean([...this.mine,...P]);const n=this.mine.length-o;if(n)this.changed();else this.tell(!P.length?(said?'Nothing was heard. Try again.':'Write a word first.'):this.mine.length>=MAX?'The list is full.':'That word is already forbidden.');return n;}
  remove(b){this.mine=this.mine.filter(x=>x!==b);this.changed();}
  changed(){const G=this.G;G.cfg.ban=this.mine;G.store.set('cfg',G.cfg);G.net?.send('ban',this.mine);G.bot?.kit();this.tell('');this.draw();}
  // from the other side
  net(m,n){const o=this.their().join();this.theirs=clean(m);this.from=n;this.draw();if(this.theirs.join()!==o&&this.G.playing&&this.G.wait!==1)this.say();}
  say(){const L=this.all();this.G.note(L.length?'Forbidden words: '+L.slice(0,8).join(', ')+(L.length>8?' and '+(L.length-8)+' more':''):'No word is forbidden');}
  begin(n){if(n)n.send('ban',this.mine);if(this.all().length)this.say();}
  tell(t){const e=$('bnT');if(e){e.textContent=t;e.hidden=!t;}}
  draw(){const e=$('bnL');if(!e)return;const had=e.querySelector('.sel');e.textContent='';for(const b of this.mine){const c=document.createElement('button');c.className='chip';c.textContent=b+'  ×';c.setAttribute('aria-label','Allow '+b+' again');c.onclick=()=>this.remove(b);e.append(c);}e.hidden=!this.mine.length;if(had)$('bnS').classList.add('sel');const t=this.their(),f=$('bnF');f.hidden=!t.length;f.textContent=t.length?(this.G.fN||'Your rival')+' forbids: '+t.join(', '):'';}
  wire(){const w=$('bnW'),go=()=>{if(this.add(w.value))w.value='';};$('bnA').onclick=go;w.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();go();}};w.onkeyup=e=>e.stopPropagation();$('bnS').onclick=()=>this.on?this.end():this.listen();this.draw();}
  // a word said into the settings: ends by itself when it is quiet again
  listen(){const G=this.G,v=G.voice;if(G.chan||v.on||v.busy)return;if(v.state==='none'||v.state==='off'||v.model==='failed'){this.tell('Turn on the microphone first, or write the word.');return;}if(v.state==='mic'&&v.model!=='ready'){this.tell('The voice model is still loading.');return;}this.on=1;const t0=performance.now();$('bnS').textContent='Listening…';$('bnS').setAttribute('aria-pressed','true');this.tell('');v.start();clearInterval(this.iv);this.iv=setInterval(()=>{if(!$('opts').classList.contains('on')){this.end(true);return;}const n=performance.now()-t0;if(v.state==='mic'){v.poll();if(v.spoke>4&&performance.now()-v.last>850||n>6000)this.end();}else if(n>3800)this.end();},60);}
  async end(cancel){if(!this.on)return;this.on=0;clearInterval(this.iv);const b=$('bnS');b.textContent=cancel?'Say it':'…';b.setAttribute('aria-pressed','false');let t='';try{t=await this.G.voice.stop(cancel);}catch{}b.textContent='Say it';if(!cancel)this.add(t,1);}
}
