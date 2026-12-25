# Builds the recorded sound library. Everything here is layered from real CC0 recordings: a transient, a body, debris and a tail, several takes of each.
# usage: python3 sfx.py <sources dir> <out dir>
import subprocess,numpy as np,glob,os,json,sys,re,random
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;S=sys.argv[1].rstrip('/')+'/';O=sys.argv[2].rstrip('/')+'/';os.makedirs(O,exist_ok=True)
C=S+'CC0-Public-Domain-Sounds/';MD='/home/claude/asset_src/git/remvze_moodist/public/sounds/';CC=json.load(open(S+'esc_cc0.json'))['cc'];rnd=random.Random(7);cache={}
def raw(f):
    if f not in cache:
        x=np.frombuffer(subprocess.run(['ffmpeg','-loglevel','quiet','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).astype(np.float64)
        cache[f]=x/(np.abs(x).max()+1e-9)
    return cache[f]
def trim(x,db=-46,pre=.004):
    e=np.abs(x);t=10**(db/20)*e.max();i=np.nonzero(e>t)[0]
    return x[max(0,i[0]-int(pre*SR)):i[-1]+1] if len(i) else x[:100]
def pool(*pats): return sorted({f for p in pats for f in glob.glob(C+p) if f.endswith(('.ogg','.wav'))})
def esc(k): return [S+'ESC-50/audio/'+f for f in CC.get(k,[])]
used={}
def pick(P):
    # never the same take twice until all have been used
    k=id(P) if not isinstance(P,tuple) else P;key=P[0]+str(len(P));q=used.setdefault(key,[])
    if not q: q.extend(rnd.sample(P,len(P)))
    return trim(raw(q.pop()))
def seg(P,d,loud=True):
    # the most eventful (or a random) stretch of a long recording
    x=pick(P);n=int(d*SR)
    if len(x)<=n: return x.copy()
    h=SR//50;e=np.add.reduceat(x**2,np.arange(0,len(x),h));w=max(1,n//h);c=np.convolve(e,np.ones(w),'valid')
    i=(int(np.argmax(c)) if loud else rnd.randrange(len(c)))*h;y=x[max(0,i-int(.01*SR)):i+n].copy();return y/(np.abs(y).max()+1e-9)
def P(x,r):
    if r>1: x=lp(x,min(20000,SR/2/r*.95))
    return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def fl(x,t,f,o=2): return sosfilt(butter(o,np.array(f)/(SR/2),t,output='sos'),x)
lp=lambda x,f:fl(x,'low',f);hp=lambda x,f:fl(x,'high',f);bp=lambda x,a,b:fl(x,'band',[a,b])
def env(x,a=.002,h=0,d=None):
    n=len(x);t=np.arange(n)/SR;e=np.minimum(1,t/max(a,1e-4))
    if d: e*=np.where(t>a+h,np.exp(-(t-a-h)/d*3),1)
    k=min(n,int(.03*SR));e[-k:]*=np.linspace(1,0,k);return x*e
def swell(x,p=2): return x*np.linspace(0,1,len(x))**p
rev=lambda x:x[::-1].copy()
sat=lambda x,g:np.tanh(x*g)/np.tanh(g)
def stretch(x,k,g=.09):
    n=int(g*SR);h=n//4;w=np.hanning(n);L=int(len(x)*k);y=np.zeros(L+n);z=np.zeros(L+n);j=random.Random(3);x=np.pad(x,(0,n+h))
    for o in range(0,L,h):
        i=int(o/k)+j.randrange(-h//2,h//2);i=max(0,min(len(x)-n,i));y[o:o+n]+=x[i:i+n]*w;z[o:o+n]+=w
    return y[:L]/np.maximum(z[:L],.2)
def cut(x,d): return env(x[:int(d*SR)])
def mix(*L,d=None,post=None):
    n=max(int(dl*SR)+len(x) for x,dl,g in L);y=np.zeros(n)
    for x,dl,g in L: x=x/(np.abs(x).max()+1e-9);i=int(dl*SR);y[i:i+len(x)]+=x*10**(g/20)
    if post: y=post(y)
    if d and len(y)>d*SR: y=y[:int(d*SR)];k=int(d*.45*SR);y[-k:]*=np.linspace(1,0,k)**1.5
    y=sat(y/(np.abs(y).max()+1e-9),1.25);return env(y/(np.abs(y).max()+1e-9)*.92,.0015)
r=lambda a,b:rnd.uniform(a,b)
def scatterd(Pl,n,d,p0=.8,p1=1.5,g=-6,f=None):
    # a shower of small pieces
    L=[]
    for i in range(n):
        x=P(pick(Pl),r(p0,p1));L.append((f(x) if f else x,d*rnd.random()**1.5,g+r(-9,0)))
    return mix(*L)
# ---- raw material
BANG=pool('25-CC0-bang-sfx/bang_*');CAN=pool('25-CC0-bang-sfx/cannon_*');FW=pool('25-CC0-bang-sfx/fw_0*');SLAM=pool('100-CC0-SFX/slam*','100-CC0-wood-metal-SFX/wood_slam*')
SPF=pool('80-CC0-RPG-SFX/spell_fire*');SP=pool('80-CC0-RPG-SFX/spell_0*');FIRE=esc('crackling_fire')
RB=pool('75-cc0-breaking-falling-hit-sfx/bfh1_rock_breaking*');RF=pool('75-cc0-breaking-falling-hit-sfx/bfh1_rock_falling*');RH=pool('75-cc0-breaking-falling-hit-sfx/bfh1_rock_hit*','100-cc0-sfx-2/sfx100v2_stones*','80-CC0-RPG-SFX/stones*','80-CC0-RPG-SFX/item_stone*');MIN=pool('kenney_impactsounds/Audio/impactMining*');HIT=pool('75-cc0-breaking-falling-hit-sfx/bfh1_hit*');BRK=pool('75-cc0-breaking-falling-hit-sfx/bfh1_breaking*','75-cc0-breaking-falling-hit-sfx/bfh1_falling*')
GLB=pool('75-cc0-breaking-falling-hit-sfx/bfh1_glass_breaking*')+esc('glass_breaking');GLF=pool('75-cc0-breaking-falling-hit-sfx/bfh1_glass_falling*','100-CC0-SFX/glass*','100-cc0-sfx-2/sfx100v2_glass*');GLH=pool('kenney_impactsounds/Audio/impactGlass_heavy*','kenney_impactsounds/Audio/impactGlass_medium*');GLL=pool('kenney_impactsounds/Audio/impactGlass_light*','75-cc0-breaking-falling-hit-sfx/bfh1_glass_hit*')
SPL=pool('40-cc0-water-splash-slime-sfx/splash*','100-CC0-SFX/splash*');BUB=pool('40-cc0-water-splash-slime-sfx/bubble*');SLI=pool('40-cc0-water-splash-slime-sfx/slime*','80-CC0-creature-sfx-2/slime*');MUD=pool('25-CC0-mud-sfx/mud*');SEA=esc('sea_waves');POUR=esc('pouring_water');DROP=esc('water_drops')
WSH=pool('Micro Pack - Organic Wooshes/*Swish*','Micro Pack - Organic Wooshes/Combo*','Micro Pack - Organic Wooshes/Slash*');TWL=pool('Micro Pack - Organic Wooshes/Twirl*');WHI=pool('Micro Pack - Organic Wooshes/Whistle*');AIR=pool('100-cc0-sfx-2/sfx100v2_air*');WIND=esc('wind')
EMH=pool('Micro Pack - NazdyNate - Electromagnetic Sounds/*Tower*','Micro Pack - NazdyNate - Electromagnetic Sounds/*Reception*');EML=pool('Micro Pack - NazdyNate - Electromagnetic Sounds/*Monitor*','Micro Pack - NazdyNate - Electromagnetic Sounds/*Phone*','Micro Pack - NazdyNate - Electromagnetic Sounds/*Room*')
MH=pool('100-CC0-wood-metal-SFX/metal_hit*','75-cc0-breaking-falling-hit-sfx/bfh1_metal_hit*','100-cc0-sfx-2/sfx100v2_metal_hit*');MF=pool('75-cc0-breaking-falling-hit-sfx/bfh1_metal_falling*','100-CC0-wood-metal-SFX/metal_falling*');SHE=pool('100-CC0-wood-metal-SFX/metal_sheet*');PLH=pool('kenney_impactsounds/Audio/impactPlate_heavy*','kenney_impactsounds/Audio/impactMetal_heavy*');BLA=pool('80-CC0-RPG-SFX/blade*','kenney_rpgaudio/Audio/drawKnife*','kenney_rpgaudio/Audio/knifeSlice*','Micro Pack - Kitchen Knives/*');CHN=pool('80-CC0-RPG-SFX/chain*');GONG=pool('100-CC0-SFX/gong*');BELL=pool('100-CC0-SFX/bell*');IB=pool('kenney_impactsounds/Audio/impactBell_heavy*');TIN=pool('kenney_impactsounds/Audio/impactTin*');CHB=esc('church_bells')
WB=pool('100-CC0-wood-metal-SFX/wood_breaking*','75-cc0-breaking-falling-hit-sfx/bfh1_wood_breaking*','100-CC0-wood-metal-SFX/wood_cracking*');WH=pool('100-CC0-wood-metal-SFX/wood_hit*','kenney_impactsounds/Audio/impactWood_heavy*','75-cc0-breaking-falling-hit-sfx/bfh1_wood_hit*');WF=pool('100-CC0-wood-metal-SFX/wood_falling*','75-cc0-breaking-falling-hit-sfx/bfh1_wood_falling*');CRK=esc('door_wood_creaks')+pool('kenney_rpgaudio/Audio/creak*','100-CC0-wood-metal-SFX/wood_squeak*')
CLO=pool('kenney_rpgaudio/Audio/cloth*');LEA=pool('kenney_impactsounds/Audio/footstep_grass*');MEL=pool('Micro Pack - CaptSubtle - Melon/*');COIN=pool('80-CC0-RPG-SFX/item_coins*','kenney_rpgaudio/Audio/handleCoins*');GEM=pool('80-CC0-RPG-SFX/item_gem*')
ROAR=pool('80-CC0-creature-sfx-2/roar*','80-CC0-creature-SFX/roar*','80-CC0-RPG-SFX/creature_roar*');MON=pool('80-CC0-creature-SFX/monster*','80-CC0-creature-sfx-2/monster*','80-CC0-RPG-SFX/creature_monster*','beast_or_animal/Growl*');BRE=pool('80-CC0-creature-SFX/breath*','80-CC0-creature-sfx-2/breath*')+esc('breathing');BUG=pool('80-CC0-creature-SFX/bug*','80-CC0-creature-sfx-2/bug*');HUR=pool('80-CC0-creature-SFX/hurt*','80-CC0-creature-SFX/grunt_0[1-5]*')
CEL=pool('bb - Novice Cello (Nov 2021)/*Sustain*');CES=pool('bb - Novice Cello (Nov 2021)/*Sforzando*');CEP=pool('bb - Novice Cello (Nov 2021)/*Pluck*');TICK=esc('clock_tick');THU=esc('thunderstorm')+[MD+'rain/thunder.mp3'];FIZ=esc('can_opening');PUN=pool('kenney_impactsounds/Audio/impactPunch*','kenney_impactsounds/Audio/impactSoft_heavy*');BOWL=[MD+'things/singing-bowl.mp3'];CHI=[MD+'things/wind-chimes.mp3'];PAP=pool('100-CC0-SFX/paper*')
boom=lambda k=.7,d=1.6:env(lp(P(pick(CAN if rnd.random()<.6 else BANG),r(.42,.6)*k/.7),260),.002,.05,d)
crack=lambda:env(hp(P(pick(BANG),r(1.1,1.5)),900),.0005,.0,.18)
whoosh=lambda k=.8,d=.7:env(P(pick(WSH),r(.75,1.05)*k),.01,.1,d)
stones=lambda n,d=1.1:scatterd(RH,n,d,.75,1.5)
def longboom(d=3): return env(lp(stretch(P(pick(CAN),.5),2.2),420),.01,.2,d)
def zap(d=.35):
    x=seg(EMH,d+.1);n=len(x);t=np.arange(n)/SR;g=(np.sin(2*np.pi*r(38,70)*t+3*np.sin(2*np.pi*r(5,11)*t))>r(-.3,.3)).astype(float);g=lp(g,900);return env(hp(sat(x*g,3),700),.0008,.03,d)
def tones(x,L,d): return mix(*[(cut(P(x,k),d),dl,g) for k,dl,g in L])
B={}
def bank(n,k,f): B[n]=[f() for _ in range(k)];print(n,k,[round(len(x)/SR,2) for x in B[n]],flush=True)
# ================================================================ elements: k_ leaves the wand, h_ arrives, f_ flies (loops, below)
E={
'fire':(lambda:mix((P(pick(SPF),r(.8,1.05)),0,0),(whoosh(.7),0,-3),(boom(.9,.5),0,-8),(hp(seg(FIRE,.7),700),.05,-9),d=1.3),
        lambda:mix((crack(),0,-6),(boom(.75),0,0),(P(pick(SPF),r(.5,.7)),.01,-3),(hp(seg(FIRE,1.5),500),.12,-6),(stones(7),.18,-13),d=2.1)),
'water':(lambda:mix((P(pick(SPL),r(.9,1.2)),.02,0),(whoosh(.8),0,-4),(hp(seg(POUR,.6),400),.05,-8),d=1.1),
        lambda:mix((P(pick(SPL),r(.5,.65)),0,0),(P(pick(SPL),r(.8,1)),.03,-3),(boom(.8,.5),0,-9),(env(seg(SEA,1.6),.05,.2,1.4),.1,-7),(scatterd(DROP,5,.8,.9,1.4),.3,-13),d=2)),
'ice':(lambda:mix((hp(P(pick(GLF),r(1.15,1.5)),1200),0,-2),(hp(P(pick(AIR),1.3),900),0,-6),(P(pick(GLL),r(1.3,1.8)),.01,-4),(whoosh(1.1,.4),0,-8),d=1),
        lambda:mix((P(pick(GLB),r(.75,1)),0,0),(P(pick(GLH),r(.55,.8)),0,-2),(P(pick(RB),1.25),0,-7),(scatterd(GLL,8,.9,1.1,1.9),.12,-9),(boom(.9,.4),0,-10),d=1.8)),
'lightning':(lambda:mix((zap(.4),0,0),(crack(),0,-2),(hp(P(pick(FW),1.4),1500),0,-9),(zap(.2),.09,-7),d=.9),
        lambda:mix((crack(),0,0),(zap(.5),0,-3),(env(seg(THU,2.2),.002,.2,1.9),.02,-1),(boom(.8),0,-5),(zap(.25),.22,-12),d=2.4)),
'earth':(lambda:mix((P(pick(MIN),r(.7,.9)),0,0),(P(pick(RF),r(.8,1)),.02,-4),(lp(whoosh(.6),900),0,-3),(stones(5,.4),.05,-9),d=1.1),
        lambda:mix((P(pick(RB),r(.65,.85)),0,0),(boom(.8),0,-2),(P(pick(RF),r(.6,.8)),.08,-3),(stones(12,1.3),.2,-8),(P(pick(MIN),.6),0,-4),d=2.2)),
'wind':(lambda:mix((P(pick(TWL),r(.8,1.1)),0,-2),(whoosh(.7),0,0),(hp(P(pick(AIR),.9),500),.03,-6),d=1.1),
        lambda:mix((P(pick(WSH),.5),0,0),(P(pick(TWL),r(.55,.75)),.02,-2),(env(seg(WIND,1.6),.06,.2,1.3),.05,-3),(boom(1,.3),0,-12),d=1.9)),
'light':(lambda:mix((hp(P(pick(IB),r(1.7,2.3)),700),0,-4),(swell(rev(cut(P(raw(CHI[0])[int(r(5,60)*SR):][:SR*2],1.2),.5)),2),0,-4),(tones(pick(GEM),[(1,0,0),(1.5,.06,-4),(2,.12,-7)],.7),.04,-5),(hp(whoosh(1.3,.4),900),0,-9),d=1.2),
        lambda:mix((P(pick(IB),r(.9,1.2)),0,0),(hp(P(pick(GONG),r(1.3,1.6)),300),0,-6),(crack(),0,-8),(tones(pick(GEM),[(1,0,0),(1.5,.09,-3),(2.25,.2,-6),(3,.3,-9)],1),.05,-6),d=2)),
'shadow':(lambda:mix((swell(rev(lp(P(pick(BRE),.55),1800)),1.5)[:int(.6*SR)],0,-3),(lp(P(pick(TWL),.55),1300),.1,0),(lp(P(pick(MON),.55),900),.2,-7),d=1.3),
        lambda:mix((lp(P(pick(ROAR),r(.4,.55)),1100),0,-1),(boom(.6),0,0),(swell(rev(lp(P(pick(TWL),.6),1500)),2)[-int(.5*SR):],0,-8),(lp(P(pick(BRE),.5),1200),.3,-6),d=2.2)),
'poison':(lambda:mix((P(pick(SLI),r(.8,1.1)),0,0),(P(pick(BUB),r(1,1.4)),.05,-4),(hp(P(pick(FIZ),1.1),1500)[:int(.6*SR)],0,-9),(whoosh(.8,.4),0,-7),d=1),
        lambda:mix((P(pick(MUD),r(.6,.8)),0,0),(P(pick(SLI),r(.5,.7)),.02,-2),(scatterd(BUB,6,1.1,.8,1.8),.15,-7),(env(hp(seg(FIZ,1.4),1200),.02,.2,1.1),.08,-10),d=1.9)),
'nature':(lambda:mix((P(pick(WB),r(1,1.3)),0,-2),(scatterd(LEA,7,.45,.9,1.7),0,-2),(P(pick(CRK),r(1.1,1.5))[:int(.5*SR)],.05,-8),(whoosh(.8,.4),0,-6),d=1.1),
        lambda:mix((P(pick(WB),r(.7,.9)),0,0),(P(pick(WF),r(.7,.9)),.06,-3),(scatterd(LEA,12,.9,.7,1.5),.05,-5),(P(pick(PUN),.7),0,-3),d=1.8)),
'blood':(lambda:mix((P(pick(MEL),r(.9,1.2)),0,0),(P(pick(SPL),r(1,1.3)),.03,-6),(P(pick(SLI),1),0,-5),d=.9),
        lambda:mix((P(pick(MEL),r(.6,.8)),0,0),(P(pick(MUD),r(.7,.9)),.01,-2),(P(pick(SPL),.8),.05,-6),(P(pick(PUN),.6),0,-3),(scatterd(DROP,5,.8,.8,1.2),.25,-14),d=1.6)),
'metal':(lambda:mix((P(pick(BLA),r(.8,1.05)),0,0),(hp(P(pick(SHE),1.2),500),.02,-9),(whoosh(1,.4),0,-5),(P(pick(TIN),1),.01,-8),d=1.1),
        lambda:mix((P(pick(PLH),r(.6,.85)),0,0),(P(pick(MH),r(.7,1)),.005,-2),(P(pick(MF),r(.8,1)),.1,-6),(boom(.9,.4),0,-7),d=2)),
'crystal':(lambda:mix((P(pick(GLL),r(1.5,2)),0,0),(tones(pick(GEM),[(1,0,0),(1.33,.05,-3),(1.78,.1,-6)],.8),.01,-2),(hp(whoosh(1.2,.4),900),0,-8),d=1),
        lambda:mix((P(pick(GLB),r(1,1.25)),0,-1),(P(pick(IB),r(1.3,1.7)),0,-4),(scatterd(GEM,7,1,.9,2),.1,-6),(P(pick(GLH),.8),0,-3),d=1.8)),
'lava':(lambda:mix((P(pick(MUD),.55),0,-1),(P(pick(SPF),r(.6,.8)),0,0),(hp(seg(FIRE,.7),500),.05,-8),(boom(.8,.5),0,-6),d=1.3),
        lambda:mix((boom(.65),0,0),(P(pick(MUD),.45),.01,-2),(P(pick(SPF),.45),.02,-4),(P(pick(RF),.7),.12,-7),(seg(FIRE,1.7),.15,-6),d=2.3)),
'smoke':(lambda:mix((lp(P(pick(AIR),.7),1800),0,0),(lp(whoosh(.6),1200),0,-2),d=1),lambda:mix((lp(P(pick(BANG),.7),900),0,-2),(lp(P(pick(AIR),.5),1600),.02,0),(lp(P(pick(TWL),.6),1200),.05,-5),d=1.6)),
'sand':(lambda:mix((hp(P(pick(RF),1.7),1500),0,-1),(hp(env(seg(SEA,.8),.03,.1,.6),1800),0,-3),(whoosh(.9,.5),0,-4),d=1),
        lambda:mix((P(pick(PUN),.6),0,0),(hp(env(seg(SEA,1.6),.004,.1,1.1),1200),0,-1),(hp(scatterd(RH,14,.9,1.6,2.4),1800),.05,-6),(boom(.9,.4),0,-8),d=1.7)),
'nuclear':(lambda:mix((zap(.6),0,-5),(swell(P(pick(TWL),.6),1),0,-3),(P(pick(BANG),.8),.12,0),(hp(seg(EMH,.7),2500),0,-14),d=1.4),
        lambda:mix((crack(),0,-3),(longboom(3.2),0,0),(boom(.5,2),0,0),(env(seg(THU,3.2),.05,.6,2.4),.15,-2),(P(pick(BRK),.6),.2,-8),(stones(14,1.8),.4,-12),d=4)),
'arcane':(lambda:mix((swell(rev(cut(P(pick(IB),1.2),.55)),2),0,-3),(P(pick(SP),r(.9,1.15)),.1,0),(hp(P(pick(CEL),2),600)[:int(.8*SR)],.05,-10),(whoosh(1,.4),.05,-7),d=1.3),
        lambda:mix((P(pick(BANG),.9),0,-1),(P(pick(GONG),r(1,1.25)),0,-4),(tones(pick(GEM),[(1,0,0),(1.41,.07,-3),(2,.16,-6)],.9),.03,-7),(P(pick(SP),.6),.02,-4),d=2)),
'time':(lambda:mix(*[(P(pick(TICK)[:int(.09*SR)],r(.9,1.2)),t,-2-i) for i,t in enumerate([0,.16,.29,.39,.47,.53,.58])],(P(pick(IB),1.4),.62,-5),d=1.5),
        lambda:mix((P(pick(GONG),.8),0,0),*[(P(pick(TICK)[:int(.09*SR)],1),t,-7) for t in[.05,.12,.21,.33,.5,.74]],(swell(rev(cut(P(pick(IB),1),.5)),2),0,-6),d=2.2)),
'gravity':(lambda:mix((swell(rev(boom(.7,.8)),1.6)[-int(.7*SR):],0,0),(lp(P(pick(CEL),.5),700)[:int(1*SR)],0,-5),d=1.3),
        lambda:mix((boom(.5,1.8),0,0),(lp(P(pick(CES),.5),900),0,-4),(P(pick(RF),.55),.1,-8),d=2.4)),
'sound':(lambda:mix((P(pick(GONG),r(1.2,1.5)),0,0),(P(pick(CES),1),0,-5),(whoosh(.9,.4),0,-6),d=1.4),lambda:mix((P(pick(GONG),r(.7,.9)),0,0),(boom(.8,.8),0,-3),(P(pick(CES),.75),0,-5),(P(pick(SHE),.7),.03,-8),d=2.4)),
'cosmic':(lambda:mix((swell(stretch(P(pick(CEL),1.5),1.2),1)[:int(.8*SR)],0,-6),(P(pick(SP),.7),.15,0),(tones(pick(GEM),[(1,0,0),(1.5,.1,-3),(2.67,.22,-6)],1),.1,-5),d=1.5),
        lambda:mix((longboom(2.2),0,0),(P(pick(GONG),.6),0,-3),(scatterd(GEM,8,1.6,.7,2),.15,-9),(swell(rev(lp(P(pick(TWL),.7),3000)),2)[-int(.4*SR):],0,-7),d=3)),
'plasma':(lambda:mix((zap(.35),0,0),(P(pick(SPF),1.4),0,-4),(crack(),0,-5),(hp(P(pick(WHI),1.2),1000),0,-10),d=.9),lambda:mix((crack(),0,-1),(boom(.9,.8),0,0),(zap(.6),.01,-3),(P(pick(SPF),.9),.02,-5),d=1.7)),
'spirit':(lambda:mix((swell(P(pick(BRE),.7),.7)[:int(1*SR)],0,0),(hp(P(pick(CEL),2),500)[:int(1*SR)],0,-9),(P(pick(TWL),.8),.05,-6),d=1.4),
        lambda:mix((P(pick(BRE),.5),0,0),(hp(P(pick(GONG),1.5),300),0,-7),(lp(P(pick(MON),.7),1500),.05,-10),(P(pick(TWL),.6),0,-3),d=2.1)),
'acid':(lambda:mix((P(pick(SLI),1.2),0,0),(hp(P(pick(FIZ),1),1800)[:int(.8*SR)],.03,-3),(P(pick(SPL),1.2),.02,-7),d=1),lambda:mix((P(pick(SPL),.7),0,-1),(P(pick(MUD),.8),0,-2),(env(hp(seg(FIZ,2),1500),.02,.5,1.6),.04,-2),(scatterd(BUB,5,1,1.2,2),.2,-9),d=2.1)),
'gold':(lambda:mix((P(pick(COIN),r(.9,1.1)),0,0),(P(pick(IB),1.8),0,-8),(whoosh(1,.4),0,-7),d=1),lambda:mix((P(pick(COIN),.8),0,0),(P(pick(COIN),1.1),.09,-3),(P(pick(MH),1.1),0,-5),(P(pick(IB),1.2),0,-7),d=1.7)),
'rainbow':(lambda:mix((tones(pick(GEM),[(1,0,0),(1.25,.05,-1),(1.5,.1,-2),(2,.15,-4)],.8),0,0),(P(pick(WHI),1),0,-9),d=1.1),lambda:mix((P(pick(IB),1.5),0,-2),(P(pick(BANG),1.1),0,-3),(tones(pick(GEM),[(1,0,0),(1.25,.07,0),(1.5,.14,-1),(1.88,.21,-2),(2,.28,-3)],1),.02,-2),d=1.7)),
'flesh':(lambda:mix((P(pick(MEL),1),0,0),(P(pick(SLI),.9),.01,-4),d=.8),lambda:mix((P(pick(PUN),.8),0,0),(P(pick(MEL),.7),0,-1),(P(pick(MUD),.8),.03,-5),d=1.3)),
}
for k,(a,b) in E.items(): bank('k_'+k,4,a);bank('h_'+k,4,b)
# ================================================================ stone, wood, metal, bodies
bank('st_small',8,lambda:mix((P(pick(RH),r(.95,1.35)),0,0),(P(pick(MIN),1.4),0,-10),d=.5))
bank('st_mid',8,lambda:mix((P(pick(RH),r(.65,.85)),0,0),(P(pick(MIN),r(.8,1)),0,-3),(P(pick(HIT),.8),0,-8),(stones(3,.3),.05,-13),d=.9))
bank('st_big',7,lambda:mix((P(pick(MIN),r(.5,.62)),0,-1),(P(pick(RB),r(.55,.7)),0,-1),(boom(.8,.7),0,-1),(stones(6,.7),.07,-10),d=1.5))
bank('st_break',7,lambda:mix((P(pick(RB),r(.8,1.05)),0,0),(P(pick(MIN),.8),0,-3),(P(pick(RF),r(.85,1.1)),.05,-4),(stones(9,.9),.1,-8),d=1.6))
bank('st_fall',5,lambda:mix((P(pick(RF),r(.5,.65)),0,0),(P(pick(RF),r(.7,.9)),.2,-3),(longboom(2),0,-3),(stones(18,2),.1,-7),(P(pick(BRK),.6),.1,-7),d=3.4))
bank('st_crack',5,lambda:mix((P(pick(RB),r(1.2,1.6))[:int(.35*SR)],0,0),(hp(P(pick(WB),.8),500)[:int(.3*SR)],0,-8),d=.5))
bank('st_grit',5,lambda:mix((hp(scatterd(RH,9,.9,1.5,2.6),1200),0,0),(hp(P(pick(RF),1.6),1500),0,-6),d=1.2))
bank('wd_hit',6,lambda:mix((P(pick(WH),r(.75,1.05)),0,0),d=.7));bank('wd_break',5,lambda:mix((P(pick(WB),r(.75,1)),0,0),(P(pick(WF),r(.8,1)),.05,-4),(P(pick(WH),.7),0,-4),d=1.4))
bank('mt_hit',6,lambda:mix((P(pick(MH),r(.8,1.05)),0,0),(P(pick(PLH),r(.9,1.1)),0,-5),d=1.2));bank('gl_break',4,lambda:mix((P(pick(GLB),r(.9,1.1)),0,0),(scatterd(GLL,5,.6,1,1.7),.1,-8),d=1.4))
bank('bd_hit',6,lambda:mix((P(pick(PUN),r(.75,1)),0,0),(P(pick(CLO),1),0,-7),d=.6));bank('bd_hurt',6,lambda:mix((lp(P(pick(HUR),r(.72,.86)),3200),0,0),(P(pick(PUN),.9),0,-6),d=.7));bank('bd_die',3,lambda:mix((lp(stretch(P(pick(HUR),.66),1.5),2600),0,0),(P(pick(PUN),.6),.35,-3),(P(pick(CLO),.8),.3,-5),d=1.7))
bank('pass',6,lambda:mix((P(pick(TWL),r(1,1.35)),0,0),(P(pick(WSH),r(.8,1)),.05,-3),d=.8))
bank('ignite',4,lambda:mix((P(pick(SPF),r(1,1.3)),0,0),(seg(FIRE,1),.1,-6),d=1.3));bank('sizzle',4,lambda:mix((env(hp(seg(FIZ,1.4),1500),.01,.3,1),0,0),(hp(P(pick(DROP),1),900)[:SR],0,-10),d=1.4))
bank('splash_s',5,lambda:mix((P(pick(SPL),r(1.1,1.5)),0,0),d=.6));bank('shield',4,lambda:mix((P(pick(GONG),r(1.5,1.9)),0,-3),(P(pick(GLH),.7),0,-3),(P(pick(IB),.8),0,0),d=1.2));bank('zap_s',5,lambda:mix((zap(.2),0,0),(hp(crack(),2000),0,-10),d=.35))
# ================================================================ steps: eight of each, so walking never ticks like a clock
F=lambda *p:pool(*p)
CONC=F('kenney_impactsounds/Audio/footstep_concrete*','kenney_rpgaudio/Audio/footstep*','warfork-cc0/sounds/world/ft_step[0-9]*');SNOW=F('kenney_impactsounds/Audio/footstep_snow*');GRA=F('kenney_impactsounds/Audio/footstep_grass*');WOO=F('kenney_impactsounds/Audio/footstep_wood*','100-cc0-sfx-2/sfx100v2_footstep_wood*');WET=F('100-cc0-sfx-2/sfx100v2_footstep_wet*')
grit=lambda g:(hp(P(pick(RH),r(1.7,2.4)),1800)[:int(.12*SR)],r(0,.03),g)
bank('ft_stone',10,lambda:mix((lp(P(pick(CONC),r(.82,1)),5200),0,0),grit(-13),(P(pick(CLO),r(.9,1.2)),0,-19),d=.4))
bank('ft_grass',8,lambda:mix((P(pick(GRA),r(.85,1.1)),0,0),(lp(P(pick(PUN),1.1),500),0,-14),d=.42));bank('ft_snow',8,lambda:mix((P(pick(SNOW),r(.82,1.05)),0,0),(lp(P(pick(PUN),1),400),0,-15),d=.45))
bank('ft_mud',8,lambda:mix((P(pick(MUD),r(1,1.35)),0,0),(lp(P(pick(PUN),1.2),500),0,-10),d=.42));bank('ft_wet',8,lambda:mix((P(pick(WET),r(.9,1.1)),0,-2),(P(pick(SPL),r(1.5,1.9)),0,-6),(lp(P(pick(CONC),.9),4000),0,-4),d=.45));bank('ft_sand',7,lambda:mix((hp(P(pick(SNOW),r(1.15,1.4)),500),0,-2),(hp(P(pick(RF),2.2),2200)[:int(.15*SR)],0,-9),(lp(P(pick(PUN),1.1),400),0,-13),d=.4));bank('ft_wood',7,lambda:mix((P(pick(WOO),r(.82,1)),0,0),d=.4))
bank('land',5,lambda:mix((P(pick(PUN),r(.6,.75)),0,0),(lp(P(pick(CONC),.6),2500),0,-3),(P(pick(CLO),.8),.02,-6),grit(-10),d=.6));bank('robe',8,lambda:mix((P(pick(CLO),r(.8,1.2)),0,0),d=.6))
# ================================================================ breath in the wand: rises while a spell is charged
bank('charge',4,lambda:mix((swell(stretch(P(pick(CEL),rnd.choice([.5,.75,1])),2.2),.8)[:int(3.4*SR)],0,-2),(swell(P(np.tile(pick(TWL),3)[:int(3.4*SR*.8)],.8),1.6),0,-4),(swell(rev(cut(P(pick(GONG),.7),3.2)),2.4),0,-3),d=3.6))
bank('ready',3,lambda:mix((P(pick(IB),r(1.05,1.25)),0,0),(tones(pick(GEM),[(1,0,0),(1.5,.05,-3)],.7),0,-6),(boom(1,.4),0,-7),d=1.3))
bank('empty',4,lambda:mix((lp(P(pick(AIR),1.1),2200),0,0),(P(pick(BRE),1.1)[:int(.6*SR)],0,-6),(P(pick(TIN),.8),0,-14),d=.7))
# ================================================================ life around the arena
def one(Pl,d0,d1,f=lambda x:x,a=.02): return lambda:mix((env(f(seg(Pl,r(d0,d1))),a,0),0,0))
bank('am_crow',6,one(esc('crow'),1.2,2.4));bank('am_owl',3,lambda:mix((env(raw(MD+'animals/owl.mp3')[int(r(0,20)*SR):][:int(4*SR)],.2),0,0)));bank('am_wolf',3,lambda:mix((env(lp(raw(MD+'animals/wolf.mp3')[int(r(0,18)*SR):][:int(5*SR)],2600),.3),0,0)));bank('am_frog',2,one(esc('frog')+[MD+'animals/frog.mp3'],1.5,2.5))
bank('am_bird',5,one(esc('chirping_birds'),1.5,3,a=.1));bank('am_bell',3,lambda:mix((env(lp(P(seg(CHB,4.5),r(.62,.8)),2200),.01),0,0)));bank('am_creak',6,one(CRK,.8,2.2,lambda x:P(x,.8)));bank('am_chain',4,lambda:mix((P(pick(CHN),r(.7,.95)),0,0),d=1.6));bank('am_drip',8,lambda:mix((P(seg(DROP,.45),r(.8,1.2)),0,0),d=.6));bank('am_pebble',6,lambda:mix((scatterd(RH,3,.5,1.2,1.9),0,0),d=.9))
bank('am_gust',5,lambda:mix((env(np.sin(np.linspace(0,np.pi,int(3.6*SR)))*seg(WIND+[MD+'nature/howling-wind.mp3'],3.6)[:int(3.6*SR)] if True else 0,.3),0,0)));bank('am_flap',5,lambda:mix((P(pick(CLO),.6),0,0),(P(pick(CLO),.75),.14,-3),(P(pick(CLO),.65),.3,-5),d=.9));bank('am_wings',5,lambda:mix(*[(lp(P(pick(CLO),r(1.2,1.5)),3500)[:int(.12*SR)],i*r(.085,.1),-i*.9) for i in range(9)],d=1.1))
bank('th_near',5,lambda:mix((crack(),0,-1),(hp(P(pick(BANG),1.3),500),.01,-2),(env(seg(THU,4),.002,.6,3.2),.03,0),(longboom(3),.02,-1),d=4.4));bank('th_far',5,lambda:mix((env(lp(P(seg(THU,4.5),.75),520),.25),0,0),(lp(longboom(3.5),260),.3,-4),d=5.6))
bank('cr_growl',6,lambda:mix((P(pick(MON),r(.6,.8)),0,0),d=1.4));bank('cr_roar',5,lambda:mix((P(pick(ROAR),r(.5,.7)),0,0),(lp(P(pick(MON),.5),900),0,-5),d=1.8));bank('cr_bug',5,lambda:mix((P(pick(BUG),r(.8,1.1)),0,0),(P(pick(BUG),1),.12,-4),d=.7))
bank('mu_start',2,lambda:mix((P(pick(GONG),.62),0,0),(P(pick(CES),.75),.02,-5),(boom(.7,1),0,-3),d=3));bank('mu_win',2,lambda:mix((P(pick(GONG),1),0,-2),(P(pick(CEP),1),0,-3),(P(pick(CEP),1.5),.16,-4),(P(pick(CEP),2),.32,-4),(P(pick(IB),1),.48,-3),d=3));bank('mu_lose',2,lambda:mix((P(pick(CES),.5),0,0),(lp(P(pick(GONG),.5),900),.05,-3),d=3))
bank('ui_tap',4,lambda:mix((P(pick(RH),1.3),0,-3),(P(pick(WH),1.4),0,-4),d=.2));bank('ui_move',4,lambda:mix((P(pick(PAP),1.4)[:int(.12*SR)],0,-4),(P(pick(RH),1.8),0,-6),d=.15));bank('ui_count',1,lambda:mix((P(pick(IB),.8),0,-2),(P(pick(MIN),.8),0,0),d=.9))
# ================================================================ blasts by size, and small things after them
bank('bm_big',7,lambda:mix((crack(),0,-4),(longboom(3),0,0),(boom(.55,1.6),0,0),(P(pick(BANG),.6),0,-2),(env(seg(THU,3),.03,.4,2.4),.08,-6),(stones(10,1.6),.3,-14),d=3.4))
bank('bm_mid',7,lambda:mix((crack(),0,-3),(boom(.8,1.1),0,0),(P(pick(BANG),r(.75,.95)),0,-1),(longboom(1.6),.01,-6),(stones(5,.8),.2,-15),d=2))
bank('bm_small',6,lambda:mix((crack(),0,-2),(P(pick(BANG),r(1,1.3)),0,0),(boom(1,.4),0,-4),d=.9))
bank('heart',3,lambda:mix((env(lp(P(pick(PUN),.45),170),.004,0,.3),0,0),(env(lp(P(pick(PUN),.5),190),.004,0,.24),.26,-4),d=.7))
bank('ember',5,lambda:mix((seg(FIRE,1.2,False),0,0),d=1.2));bank('body',4,lambda:mix((P(pick(PUN),.55),0,0),(P(pick(CLO),.7),.03,-3),(P(pick(CONC if 'CONC' in globals() else RH),.6),.12,-6),(P(pick(CLO),.8),.22,-7),d=1.1))
bank('swing',8,lambda:mix((P(pick(CLO),r(.9,1.3)),0,-2),(P(pick(WSH),r(.85,1.15)),.03,-4),d=.7))
# ================================================================ loops: the tail is folded over the head, so there is no seam
Lp={}
def loop(n,x,d,x0=.7):
    x=x[:int((d+x0)*SR)];k=int(x0*SR);m=len(x)-k;y=x[:m].copy();w=np.sin(np.linspace(0,np.pi/2,k));y[:k]=x[:k]*w+x[m:m+k]*np.cos(np.linspace(0,np.pi/2,k));rms=np.sqrt((y**2).mean());Lp[n]=np.clip(sat(y/rms*.13,1.1),-1,1);print(n,round(len(y)/SR,2),flush=True)
def tile(f,d):
    y=np.zeros(int((d+1)*SR));t=0
    while t<d+1:
        x=f();i=int(t*SR);k=int(.12*SR);x=x.copy();x[:min(k,len(x))]*=np.linspace(0,1,min(k,len(x)));x[-min(k,len(x)):]*=np.linspace(1,0,min(k,len(x)));e=min(len(y),i+len(x));y[i:e]+=x[:e-i];t+=max(.1,len(x)/SR-.12)
    return y
nrm=lambda x:x/(np.sqrt((x**2).mean())+1e-9)*.13
fr=lambda d=4:tile(lambda:nrm(seg(FIRE,1.6,False)),d)
rush=lambda p,d=4:tile(lambda:nrm(P(pick(TWL),p)),d)
FL={'fire':lambda:fr()+.8*lp(rush(.6),1200),'water':lambda:tile(lambda:nrm(seg(POUR,1.5,False)),4)+.6*lp(tile(lambda:nrm(seg(SEA,2,False)),4),1500),'ice':lambda:.7*hp(tile(lambda:nrm(P(raw(CHI[0])[int(r(5,60)*SR):][:SR*2],1.4)),4),1500)+hp(rush(1.1),900),'lightning':lambda:hp(tile(lambda:nrm(zap(r(.15,.5))),4),500)+.4*tile(lambda:nrm(seg(EML,1.5,False)),4),'earth':lambda:tile(lambda:nrm(P(pick(RF),.6)),4)+.7*lp(rush(.5),800),'wind':lambda:rush(.8)+.6*tile(lambda:nrm(seg(WIND,2,False)),4),'light':lambda:tile(lambda:nrm(hp(P(raw(CHI[0])[int(r(5,60)*SR):][:SR*2],1.2),500)),4)+.4*hp(rush(1.2),1200),'shadow':lambda:lp(tile(lambda:nrm(P(pick(BRE),.5)),4),1500)+.8*lp(rush(.45),900),'poison':lambda:tile(lambda:nrm(P(pick(BUB),r(.8,1.3))),4)+.6*tile(lambda:nrm(P(pick(SLI),.7)),4),'nature':lambda:tile(lambda:nrm(P(pick(GRA),r(.9,1.4))),4)+.4*tile(lambda:nrm(P(pick(CRK),1)[:SR]),4),'metal':lambda:.5*tile(lambda:nrm(P(pick(SHE),.8)),4)+rush(1),'crystal':lambda:.7*tile(lambda:nrm(P(pick(GEM),r(.8,1.5))),4)+.6*hp(rush(1.2),900),'nuclear':lambda:hp(tile(lambda:nrm(seg(EMH,1.5,False)),4),1800)*.5+lp(rush(.5),700)+.5*fr(),'arcane':lambda:tile(lambda:nrm(stretch(P(pick(CEL),1.5),1.5)),4)*.7+.7*rush(1),'time':lambda:tile(lambda:nrm(seg(TICK,1.6,False)),4)+.4*rush(.8),'gravity':lambda:lp(tile(lambda:nrm(P(pick(CEL),.5)),4),500)+.7*lp(rush(.4),500),'plasma':lambda:tile(lambda:nrm(zap(r(.2,.6))),4)*.7+.6*fr()+.5*rush(1.2),'spirit':lambda:tile(lambda:nrm(P(pick(BRE),.7)),4)+.4*hp(tile(lambda:nrm(P(pick(CEL),2)),4),500),'acid':lambda:hp(tile(lambda:nrm(seg(FIZ,1,False)),4),1500)*.7+tile(lambda:nrm(P(pick(BUB),1.4)),4)}
for k,f in FL.items(): loop('f_'+k,f(),3.6)
loop('am_crickets',tile(lambda:nrm(seg(esc('crickets'),4,False)),11),10);loop('am_insects',tile(lambda:nrm(hp(seg(esc('insects'),4,False),900)),9),8);loop('am_storm',tile(lambda:nrm(raw(MD+'rain/heavy-rain.mp3')[int(r(4,40)*SR):][:6*SR]),11),10);loop('am_leafrain',tile(lambda:nrm(raw(MD+'rain/rain-on-leaves.mp3')[int(r(4,40)*SR):][:6*SR]),11),10);loop('am_hail',hp(tile(lambda:nrm(raw(MD+'rain/rain-on-tent.mp3')[int(r(4,30)*SR):][:5*SR]),9),700),8);loop('am_sand',hp(tile(lambda:nrm(raw(MD+'nature/wind.mp3')[int(r(4,40)*SR):][:5*SR]),9),900)+.4*hp(tile(lambda:nrm(seg(SEA,3,False)),9),2500),8);loop('am_burn',fr(8),7)
# ================================================================ sprites
G={'a':['ft_','land','robe','st_','wd_','mt_','gl_','bd_','pass','ignite','sizzle','splash_s','shield','zap_s','charge','ready','empty','ui_','mu_','bm_','heart','ember','body','swing'],'b':['k_'],'c':['h_'],'d':['am_','th_','cr_']}
man={};man_on={};on=lambda q:round(int(np.argmax(np.abs(q)>.08))/SR,4)

for g,pre in G.items():
    y=[np.zeros(int(.05*SR))];t=.05
    for n,V in B.items():
        if not any(n.startswith(p) for p in pre): continue
        L=[]
        for x in V: L.append([round(t,4),round(len(x)/SR,3)]);y+=[x,np.zeros(int(.07*SR))];t+=len(x)/SR+int(.07*SR)/SR
        man[n]=[g,L]
    write=np.concatenate(y);man_on[g]=on(write);print('sprite',g,round(t,1),'s')
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','112k' if g in'abc' else '96k',O+'bank_'+g+'.mp3'],input=write.astype(np.float32).tobytes())
y=[np.zeros(int(.05*SR))];t=.05
for n,x in Lp.items(): L=len(x)/SR;ext=np.concatenate([x,x[:int(.12*SR)]]);man[n]=['l',[[round(t,4),round(L,4)]]];y+=[ext,np.zeros(int(.05*SR))];t+=len(ext)/SR+int(.05*SR)/SR
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','96k',O+'bank_l.mp3'],input=np.concatenate(y).astype(np.float32).tobytes());man_on['l']=on(np.concatenate(y));print('sprite l',round(t,1))
man['_on']={g:man_on[g] for g in man_on}
json.dump(man,open(O+'banks.json','w'),separators=(',',':'));print(len(man),'banks',sum(len(v[1]) for v in man.values() if isinstance(v,list)),'takes from',len(cache),'recordings')
json.dump(sorted(cache),open(S+'used.json','w'))
