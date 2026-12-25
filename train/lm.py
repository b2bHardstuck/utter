# Word model of spoken spells: what people say to this game, from the same grammar that trains the spell network plus the composer's sentence patterns.
import sys; sys.argv=['train.py']
exec(open('train.py').read().split("if __name__=='__main__':")[0])
import collections,math
R.seed(5)
FOE=['him','her','them','the enemy','my enemy','the opponent','that wizard'];PL=lambda:R.choice(['around','behind','above','under','in front of','on','at','over','below','beneath','next to','towards','against','into'])+' '+R.choice(FOE*3+['me','me','myself','my feet','his feet','his head','the statue','the middle','the arena'])
NUMS='two three four five six seven eight nine ten twelve twenty thirty fifty a hundred a thousand hundreds of thousands of dozens of'.split(' a ');NUMS='two,three,four,five,six,seven,eight,nine,ten,twelve,twenty,thirty,fifty,a hundred,a thousand,hundreds of,thousands of,dozens of,a dozen,many,several'.split(',')
PAT=['a ring of','ring of','a circle of','a line of','a row of','a spiral of','a wall of','a cross of','a grid of','a pair of','a storm of','a swarm of','an army of','a pile of'];PATH=['spiraling','rolling','zigzag','boomerang','curving','returning','homing','bouncing','flying','spinning']
SKY=['make it night','make it day','make it snow','make it rain','let it snow','let it rain','turn it to night','turn the sky dark','clear the sky','stop the rain','bring back the sun','let there be light','make it foggy','make it stormy','make it dawn','make it dusk','make it sunny','change the weather to snow','change the time to night','sunrise','sunset','midnight','clear skies','start a thunderstorm']
MISC=['stop time','freeze time','slow down time','reverse gravity','turn gravity upside down','rebuild the ruin','repair the arena','restore everything','undo the damage','make copies of myself','three copies of myself','clone myself','decoys','stairs of stone','build a bridge','build a tower','build a wall','raise a platform under me','make me invisible','make me faster','heal me','teleport behind him','teleport me away','jump behind him','throw rocks at him','lift the rocks and throw them','protect me','shield me','breathe fire','dragon breath','whip of lightning','hit him with a hammer','drop a piano on his head','crush him','burn him','freeze him','launch him into the air','push him away','pull him towards me','trap him in a cage of bones','explode','kill him','blow him up','bury him','drown him','strike him with lightning']
def obj():
    w,_=pick('O'); return w
def sent():
    r=R.random()
    if r<.52: return sample()[0]
    if r<.60: return R.choice(SKY)
    if r<.68: return R.choice(MISC)
    a=sample()[0]
    if r<.76: return R.choice(PAT if R.random()<.6 else NUMS)+' '+(pick('E')[0]+' ' if R.random()<.5 else '')+plural(obj() if R.random()<.7 else pick('F')[0])+(' '+PL() if R.random()<.5 else '')
    if r<.82: return a+' '+PL()
    if r<.87: return a+R.choice([' then ',' and then ',' followed by '])+sample()[0]
    if r<.90: return a+' and '+sample()[0]
    if r<.95: return a+' '+R.choice(['that explodes into','that turns into','which explodes into','exploding into','that shoots','that throws','shooting','that bursts into','that leaves','breathing','spitting'])+' '+(pick('E')[0]+' ' if R.random()<.6 else '')+(plural(obj()) if R.random()<.6 else pick('E')[0])
    if r<.97: return a+' '+R.choice(['from the sky','from above','from all sides','from the ground','from behind','everywhere','three times','twice','again and again','for ten seconds','as big as a house','the size of a mountain','in a circle','in a line'])
    return R.choice(PATH)+' '+a
U=collections.Counter();B=collections.Counter();T=collections.Counter();n=0
for _ in range(700000):
    w=['<s>']+re.findall(r"[a-z']+",sent().lower())+['</s>']
    U.update(w[1:]); B.update(zip(w,w[1:])); T.update(zip(w,w[1:],w[2:])); n+=len(w)-1
V=[w for w,c in U.most_common() if c>=2]; ix={w:i for i,w in enumerate(V)}; ix['<s>']=len(V)
ctx=collections.Counter()
for (a,b),c in B.items(): ctx[a]+=c
bi={}
for (a,b),c in B.items():
    if c>=4 and a in ix and b in ix: bi.setdefault(ix[a],[]).append((ix[b],c))
q=lambda p:max(0,min(255,round(-math.log(p)*14)))
out=dict(v=V,u=[q(U[w]/n) for w in V],b=[[a,[x for t in sorted((b,q(c/ctx[V[a] if a<len(V) else '<s>'])) for b,c in L) for x in t]] for a,L in sorted(bi.items())])
json.dump(out,open('/home/claude/game/raw/lm.json','w'),separators=(',',':')); import os; print(len(V),sum(len(x[1])//2 for x in out['b']),os.path.getsize('/home/claude/game/raw/lm.json'))
