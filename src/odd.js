// Phrases that ask for something other than matter in a shape. They are recognised by their words; everything else goes to the spell network's answer.
const WHO='(?:him|her|them|me|(?:the |my )?(?:enemy|foe|opponent|rival|wizard|mage))';
const ODD=[[new RegExp(`\\b(?:swap|switch|trade|exchange|change)\\b.*\\b(?:places?|positions?|spots?|bodies)\\b|\\bswap (?:with )?${WHO}\\b`),'swap'],
 [/\b(?:raise|wake|awaken|call|summon|command|bring back|resurrect|animate)\b.*\b(?:dead|undead|skeletons?|bones|corpses?|graves?|fallen)\b|\bnecromancy\b|\b(?:army|warriors?) of (?:the )?(?:dead|undead|skeletons?|bones?)\b|\brise from (?:your|the) graves?\b|\bskeleton (?:army|warriors?|soldiers?|guards?)\b/,'raise'],
 [new RegExp(`\\b(?:grapple|grappling|grapnel|hookshot)\\b|\\bhook\\b(?! line)|\\b(?:pull|drag|yank|reel|draw) (?:${WHO}|myself) ?(?:to|towards?|there|here|over|in|forward|up|closer)?\\b`),'hook'],
 [/\b(?:mirror|reflect(?:ing|ive|ion)?|bounce back|throw (?:it|them|his (?:magic|spells?)) back|return his)\b/,'mirror']];
const own=(g,t,d)=>{const k=Object.keys(g.elem).filter(e=>t.includes(e.slice(0,5)));if(k.length)g.elem=Object.fromEntries(k.map(e=>[e,g.elem[e]]));else g.elem=d;};
export function odd(t,g){for(const [re,f] of ODD)if(re.test(t)){
  if(f==='mirror'){if(!/\b(?:shield|ward|barrier|armou?r|spells?|magic|bubble|aura|attacks?|everything|skin|dome|reflect|bounce|throw|return)/.test(t))return;g.form='dome';g.fx={...g.fx,mirror:1};own(g,t,{crystal:1});}
  else if(f==='raise'){g.form=f;own(g,t,{spirit:.8,shadow:.4});}
  else{g.form=f;own(g,t,f==='swap'?{arcane:1}:{light:.8,arcane:.4});if(f==='hook')g.self=/\b(?:pull|drag|yank|reel|draw|take|bring) (?:me|myself)\b/.test(t)||!new RegExp('\\b'+WHO.replace('me|','')+'\\b').test(t)?1:0;}
  g.obj='none';return;}}
