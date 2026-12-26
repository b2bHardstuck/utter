// What people say and what they mean by it. Fillers, second thoughts, everyday words for things the spell network knows under another name,
// and phrases that lean on the spell before: "again", "bigger", "the same with ice", "three times", "now behind him".
const HIM='(?:him|her|them|it|the (?:enemy|foe|rival|opponent|guy|wizard|mage))';
const R=(s,f='')=>new RegExp(s,f);
// only the last thing counts when somebody corrects themselves in mid-sentence
const OOPS=/^.*\b(?:no,? (?:wait|weight|way)|wait no|no no|i mean|i meant|sorry|scratch that|or rather|no actually|actually no)\b[ ,]*/;
const FILL=/^(?:(?:um+|uh+|uhm|erm?|hmm+|okay|ok|alright|right|well|hey|yo|so|then|now|please|hello|and|just|let me see|let's see|i think|maybe|like)\b[ ,]*)+/;
const WISH=/^(?:(?:i (?:will |want to |wanna |would like to |'d like to |shall |now |hereby )?(?:cast|summon|conjure|invoke|use|choose|unleash|call upon)(?: the spell(?: of)?)?|i (?:want|need|would like|choose)|i'd like|give me|can you(?: please)?(?: cast| make| do)?|could you(?: please)?(?: cast| make| do)?|cast(?: the spell(?: of)?| a spell(?: of)?)?|the spell(?: of)?)\s+)(?=\S)/;
export const NEVER=/^(?:never ?mind|cancel(?: (?:it|that|this))?|forget (?:it|that|about it)|nothing|no|nope|abort|stop listening|oops)$/;
const MEAN=[
 [/\b(?:make|let) it rain (?!again\b|harder\b|now\b|on\b|down\b|in\b|here\b|please\b|stop)(?:down )?/,'rain of '],
 [/^turn into (an? )?/,'turn me into $1'],[/^(?:become|be) (an? )/,'turn me into $1'],
 [/\bbetween (?:us|me and him|him and me|the two of us)\b/,'in front of me'],
 [R(`^(?:throw|toss|fling|hurl|kick|knock|blow|send) ${HIM} (?:away|back|into the (?:sea|water|ocean)|off the (?:island|map|edge|cliff)|out|flying)$`),'push him away with wind'],
 [R(`^slow ${HIM}(?: down)?$`),'make him heavy as stone'],[R(`^(?:steal|take|grab) (?:his|her|the) (?:wand|staff|weapon)$|^disarm ${HIM}$`),'silence him'],
 [R(`^(?:steal|take|drain|suck) (?:his|her|their) (?:health|life|blood|soul|hp|energy)$`),'beam of blood'],
 [R(`^(?:suffocate|choke|gas|strangle) ${HIM}$`),'poison cloud over his head'],[R(`^(?:scare|terrify|frighten|confuse) ${HIM}$|^fear$`),'make his head spin'],
 [R(`^(?:tie|chain|bind|wrap) ${HIM}(?: up| down)?$`),'cage of chains made of metal'],[R(`^(?:hold|grab|catch|trap|imprison|lock) ${HIM}(?: up| in)?$`),'cage of stone'],
 [R(`^(?:stab|slice|cut|slash) ${HIM}(?: in half| up| open| to pieces)?$`),'barrage of metal knives'],[R(`^(?:shoot|hit|attack|hurt|get|destroy|smash) ${HIM}$`),'arcane barrage'],
 [R(`^(?:lift|pick) ${HIM} up(?: and (?:drop|throw|let go of) ${HIM})?$`),'reverse gravity'],
 [/^(?:break|destroy|smash|blow up|shatter) (?:the|his|that|this) (?:walls?|shield|stones?|rocks?|cover)$/,'sonic shockwave'],
 [/^(?:destroy|kill|burn|blow up|smash|end) (?:everything|everyone|it all|all of it|the world|the arena)$/,'huge explosion of fire'],
 [/^(?:toxic|radioactive|nuclear) waste$/,'turn the ground to poison'],[/\bice age\b/,'giant blizzard'],[/\bbazooka\b/,'rocket'],[/\b(?:spider(?:'s)? web|cobweb)\b/,'cage of vines'],[/^(?:a )?net$/,'cage of metal'],
 [/^(?:a )?mirror$/,'mirror shield'],[/^(?:block|guard|defend|defend me|cover me|save me|help|help me|protect me|guard me|shield me|keep me safe)$/,'shield'],[/^(?:raise|put up|put on|lift|hold up|bring up|get|activate|ready|open) (?:up )?(?:an? |my |the )?((?:\w+ )?shield)s?(?: up)?$/,'$1'],[/^(?:an? )?bubble$/,'water shield'],[/^(?:my )?(iron|steel|metal|stone|ice|fire|diamond|crystal) skin$/,'$1 armor'],[/^(?:faster|speed|speed up|make me (?:fast|faster|quick|speedy)|run faster|haste)$/,'run'],
 [/^(?:a )?(?:river|stream|torrent) of (\w+)$/,'wave of $1'],[/\bflash flood\b/,'tidal wave'],[/^(?:some |a few )?(?:flying )?sharks$/,'swarm of sharks'],[/\bmountain on (?:him|his head)\b/,'giant boulder falls on his head'],
 [/\bflame ?thrower\b/,'stream of fire'],[/\bhand grenades?\b/,'grenade'],[/\bspikes (?:from|out of) the ground$/,'stone spikes from the ground']];
const AGAIN=/^(?:(?:do |cast |say )?(?:it |that |the same(?: spell| one)? |this )?(?:again|once more|one more time)|repeat(?: it| that)?|(?:the )?same(?: again| spell| one)?|another(?: one)?|one more|encore|more)$/;
const LEAN=/^(?:(?:(?:do |cast )?(?:it |that )?again|once more|(?:the )?same(?: spell| one| thing)?(?: again)?|another(?: one)?|but|now|this time|make it|only|and)\b[ ,]*)+/;
const MORE=/^(?:much |even |way |a lot |a bit |a little )?(bigger|larger|huge|giant|stronger|more powerful|massive|gigantic|smaller|tiny|weaker|little)$/,FAST=/^(?:much |even )?(faster|quicker|slower)$/,TIMES=/^(?:(twice|two times|three times|four times|five times|double|triple))$/,WITH=/^(?:with|in|made of|made out of|out of|from|of|using|as) (?:an? )?(\w+)$/;
const WHERE=/^(?:behind|on|over|under|around|in front of|beneath|above|from|at|to|between|below|everywhere|next to)\b/;
const T3={twice:'two times',double:'two times',triple:'three times'};
// E: is this word an element?   last: the words of the spell before
export function follow(t,last,E){if(!last)return null;if(AGAIN.test(t))return last;const m=LEAN.exec(t),r=(m?t.slice(m[0].length):t).trim();if(!r)return null;const lead=!!m,whole=last.replace(/^(?:an? |the )/,''),base=whole.replace(/^(?:huge |giant |tiny |small )+/,'');let q;
  if(q=MORE.exec(r))return(/small|tiny|weak|little/.test(q[1])?'tiny ':'giant ')+base;if(q=FAST.exec(r))return(q[1]==='slower'?'slow ':'fast ')+whole.replace(/^(?:fast |slow )+/,'');if(q=TIMES.exec(r))return whole+' '+(T3[q[1]]||q[1]);
  if(lead&&(q=WITH.exec(r))||lead&&(q=/^(\w+)$/.exec(r))&&E(q[1])){const w=q[1];if(!E(w))return null;const L=whole.split(' ');let hit=0;const o=L.map(x=>{if(E(x)&&!hit){hit=1;return w;}return x;});if(hit)return o.join(' ');for(const [a,b]of[['fireball','ball'],['snowball','ball'],['firestorm','storm']])if(whole.includes(a))return whole.replace(a,w+' '+b);return whole+' made of '+w;}
  if(lead&&WHERE.test(r))return whole.replace(/\s+(?:behind|on|over|under|around|in front of|beneath|above|at) (?:me|him|her|them|his \w+|her \w+)$/,'')+' '+r;return null;}
// the words themselves, without the humming and hawing
export const bare=t=>core(t);
// said to somebody in the room, not to the wand
export const CHAT=/^(?:i (?:like|am|was|have|had|think|don't|do|did|know|hate|love|got|just|really|said|see)|i'm|i've|what|why|how|who|where|when|which|do you|are you|did you|can i|yeah|yes|yep|haha|lol|oh|wow|dude|bro|man|mom|mum|dad|that (?:was|is)|that's|this is|it's|he (?:is|was)|he's|she|we|you|they|there|if|because)\b/;
function core(t){let s=t.toLowerCase().replace(/[’`]/g,"'").replace(/[.!?;:]+/g,' , ').replace(/\s+/g,' ').trim().replace(/^[ ,]+|[ ,]+$/g,'');const o=s.replace(OOPS,'').trim();if(o.length>2)s=o;const f=s.replace(FILL,'').trim();if(f.length>2)s=f;const w=s.replace(WISH,'').trim();if(w.length>2)s=w;return s;}
export function plainly(t){let s=core(t);for(const[re,to]of MEAN)if(re.test(s)){s=s.replace(re,to);break;}return s;}
// words after which nobody has finished speaking
export const OPEN=/\b(?:a|an|the|of|with|and|or|on|in|at|to|from|behind|under|over|around|into|made|then|that|which|his|my|her|made of|front|two|three|four|big|huge|giant|small|fast)$/i;
