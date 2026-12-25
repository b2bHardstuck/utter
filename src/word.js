// What was said, beyond the spell itself: an order to magic that is already there, a condition to wait for, a name to remember it by, and how loudly it was spoken.
const norm=t=>t.toLowerCase().replace(/[’`]/g,"'").replace(/[^a-z0-9' ]/g,' ').replace(/\s+/g,' ').trim();
const IT='(?:it|them|that|this|all|everything|(?:my|the|all)(?: my)? (?:\\w+ )?(?:spells?|ones?))';
const ORDER=[['now',/^(?:now|do it|do it now|and now|fire|release|release (?:it|them)|let (?:it|them) go|unleash(?: it| them)?|strike|go now)$/],
 ['burst',new RegExp(`^(?:explode|explode now|now explode|detonate|detonate (?:now|${IT})|burst|burst now|blow(?: ${IT})? up|blow up(?: ${IT})?|boom|erupt|go off)$`)],
 ['end',new RegExp(`^(?:enough|vanish|disappear|begone|be gone|dismiss(?: ${IT})?|fade|fade away|end(?: ${IT})?|stop (?:it|that|everything)|that(?:'s| is) enough|dissolve)$`)],
 ['wait',new RegExp(`^(?:wait|stop|stay|stay there|hold|hold (?:it|on|still|there)|halt|freeze there|stand still|wait there|hover|not yet)$`)],
 ['go',new RegExp(`^(?:go|attack|attack (?:him|her|them)|get (?:him|her|them)|go get (?:him|her|them)|charge|kill (?:him|her|them)|forward|go on|onward|bite (?:him|her)|sic (?:him|her)|after (?:him|her|them)|hunt (?:him|her)(?: down)?|continue)$`)],
 ['back',/^(?:come back|return|return to me|come here|come to me|back|back to me|come back to me|follow me|protect me|guard me|to me)$/],
 ['there',/^(?:go there|over there|there|go over there|that way|move there)$/],['split',/^(?:split|split up|divide|multiply|spread|spread out|separate|scatter)$/],
 ['left',/^(?:left|go left|to the left|turn left)$/],['right',/^(?:right|go right|to the right|turn right)$/],['up',/^(?:up|higher|go up|rise|fly higher)$/],['down',/^(?:down|lower|go down|dive|fall)$/]];
export const order=t=>{const s=norm(t);if(s.split(' ').length>5)return null;return ORDER.find(([,re])=>re.test(s))?.[0]||null;};
const CUE=[['near',/,?\s*\b(?:when(?:ever)?|if|once|as soon as|until) (?:he|she|they|the enemy|my (?:enemy|rival|opponent)) (?:comes?|gets?|is|are|walks?|steps?|runs?)(?: too)? (?:close|near|nearer|closer|to me|by|up)(?: to me| enough)?\b/],['hurt',/,?\s*\b(?:when(?:ever)?|if|once|as soon as|before) i(?:'m| am| get| nearly| almost)*(?: badly| too| nearly)? (?:hurt|hit|wounded|low|weak|dying|die|injured|bleeding)\b/],['cast',/,?\s*\b(?:when(?:ever)?|if|once|as soon as) (?:he|she|they|the enemy|my (?:enemy|rival|opponent)) (?:casts?|attacks?|speaks?|shoots?|says? something)(?: a spell| me)?\b/],
 ['now',/,?\s*\b(?:on my (?:command|mark|word|signal|order)|when i (?:say|tell|give|call)(?: you)?(?: so| now| it| the word| the signal)?|(?:and )?wait for (?:me|it|my (?:word|signal|command|order))|(?:and )?hold (?:it|them)(?: ready| back)?|(?:but )?not yet)\b/]];
export function cue(t){let s=norm(t);for(const [k,re] of CUE){const m=re.exec(s);if(!m)continue;const r=(s.slice(0,m.index)+' '+s.slice(m.index+m[0].length)).replace(/^[ ,]*(?:please )?(?:prepare|ready|then|and)\b/,'').replace(/\s+/g,' ').trim();if(r.length>2)return[r,k];}const p=/^(?:prepare|ready|get ready|store|save|keep)(?: me)? (.{3,})$/.exec(s);if(p&&!/\bready$/.test(p[1]))return[p[1].replace(/^(?:a|an|the) /,m=>m),'now'];return null;}
const NAME=/^(?:i (?:will |shall )?)?(?:call|name|remember|save|keep) (?:it|this|that|this one|that one|this spell|that spell|the spell|my spell)(?: from now on)?(?: as)? (.{2,32})$/;
export const naming=t=>{const s=norm(t),m=NAME.exec(s);if(!m)return null;return m[1].replace(/^(?:the name|as) /,'').trim();};
export const tidy=norm;
// how much two phrases differ, letter by letter: 1 is the same
export function alike(a,b){if(a===b)return 1;const n=a.length,m=b.length;if(!n||!m||Math.abs(n-m)>4)return 0;let p=Array.from({length:m+1},(_,i)=>i);for(let i=1;i<=n;i++){const q=[i];for(let j=1;j<=m;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return 1-p[m]/Math.max(n,m);}
// A quiet voice and a raised one, measured against how this player usually speaks into this microphone
export class Loud{
  constructor(store){this.store=store;this.L=store.get('loud',{});}
  // decibels of the phrase -> 'whisper', 'shout' or nothing
  hear(mic,e){if(!(e>0))return null;const d=20*Math.log10(e),k=String(mic||'x').slice(-12),h=this.L[k]||(this.L[k]={m:d,n:0}),x=d-h.m;let r=null;if(h.n>=4)r=x>6?'shout':x<-7.5?'whisper':null;const w=h.n<4?1/(h.n+1):r?.025:.10;h.m+=Math.max(-9,Math.min(9,x))*w;h.n=Math.min(99,h.n+1);this.last=x;this.store.set('loud',this.L);return r;}
}
