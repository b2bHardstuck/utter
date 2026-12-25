import subprocess,os,json,re
S='/home/claude/asset_src/'; B=S+'git/rafaelmardojai_blanket/data/resources/sounds/'; M=S+'git/remvze_moodist/public/sounds/'; F=S+'npm/_fastmotion_sfx/package/sounds/'; O='/home/claude/game/public/assets/snd/'; os.makedirs(O,exist_ok=True)
def ff(a): 
    r=subprocess.run(['ffmpeg','-y','-loglevel','error']+a,capture_output=True,text=True); 
    if r.returncode: print(a[-1],r.stderr[-300:])
def loop(n,src,ss,d,fl='anull',ch=1,br='80k',x=1.2,lufs=-22):
    # seamless: crossfade the tail back over the head
    g=f"[0:a]atrim={ss}:{ss+d+x},asetpts=PTS-STARTPTS,{fl},aresample=44100[s];[s]asplit[a][b];[a]atrim={x}:{d+x},asetpts=PTS-STARTPTS,afade=t=out:st={d-x}:d={x}:curve=qsin[m];[b]atrim=0:{x},asetpts=PTS-STARTPTS,afade=t=in:d={x}:curve=qsin,adelay={int((d-x)*1000)}:all=1[h];[m][h]amix=2:normalize=0,atrim=0:{d},loudnorm=I={lufs}:TP=-2:LRA=9,aresample=44100[o]"
    ff(['-i',src,'-filter_complex',g,'-map','[o]','-ac',str(ch),'-b:a',br,O+n+'.mp3'])
def shot(n,layers,d=None,post='anull',br='112k',ch=1):
    # layers: (src, start, dur, delay, gain dB, filter)
    inp=[];g='';k=[]
    for i,(s,ss,du,dl,db,f) in enumerate(layers):
        inp+=['-i',s]; g+=f"[{i}:a]atrim={ss}:{ss+du},asetpts=PTS-STARTPTS,aformat=sample_rates=44100:channel_layouts=stereo,{f},volume={db}dB,afade=t=in:d=0.004,adelay={int(dl*1000)}:all=1[l{i}];"; k.append(f'[l{i}]')
    g+=''.join(k)+f"amix={len(layers)}:normalize=0:duration=longest,{post},alimiter=limit=.9[o]"; 
    if d: g=g.replace('alimiter',f'atrim=0:{d},afade=t=out:st={d*.6}:d={d*.4},alimiter')
    g=re.sub(r'([=:])\.(\d)',r'\g<1>0.\2',g); w='/tmp/_s.wav'; ff(inp+['-filter_complex',g,'-map','[o]','-ac',str(ch),w])
    v=float(re.search(r'max_volume: (\S+)',subprocess.run(['ffmpeg','-i',w,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr)[1])
    ff(['-i',w,'-af',f'volume={-1.2-v}dB','-b:a',br,O+n+'.mp3'])
fm=lambda n:F+n+'.flac'
P=lambda r:f'asetrate=44100*{r},aresample=44100'; LP=lambda f:f'lowpass=f={f}'; HP=lambda f:f'highpass=f={f}'
# ---- ambience + element loops
loop('amb_wind',B+'wind.ogg',10,16,HP(60),2,'96k'); loop('amb_rain',M+'rain/light-rain.mp3',12,14,HP(120),2,'96k')
loop('l_fire',B+'fireplace.ogg',3,8,'bass=g=5:f=110',lufs=-19); loop('l_inferno',M+'nature/campfire.mp3',10,8,P(.7)+',bass=g=9:f=90,treble=g=3',lufs=-17)
loop('l_water',B+'stream.ogg',8,8); loop('l_surf',M+'nature/waterfall.mp3',4,8,'bass=g=6:f=90',lufs=-17); loop('l_ice',M+'nature/howling-wind.mp3',3,8,HP(500)+',treble=g=5')
loop('l_wind',M+'nature/howling-wind.mp3',12,8,'bass=g=4',lufs=-18); loop('l_leaves',M+'nature/wind-in-trees.mp3',6,7); loop('l_bubbles',M+'things/boiling-water.mp3',4,7,P(.8)); loop('l_acid',M+'things/bubbles.mp3',2,6)
loop('l_chimes',M+'things/wind-chimes.mp3',10,9,HP(400)); loop('l_bowl',M+'things/singing-bowl.mp3',1,7,P(.75)); loop('l_void',M+'places/underwater.mp3',4,8,P(.6)+','+LP(900)+',bass=g=7',lufs=-18)
loop('l_choir',M+'places/church.mp3',10,9,P(.8)); loop('l_radio',M+'things/tuning-radio.mp3',4,7,HP(700)); loop('l_clock',M+'things/clock.mp3',2,6); loop('l_hum',M+'things/ceiling-fan.mp3',2,6,P(1.6)+',acrusher=bits=6:mix=.25,bass=g=6'); loop('l_bees',M+'animals/beehive.mp3',4,7)
loop('l_gravel',M+'nature/walk-on-gravel.mp3',6,7,P(.55)+',bass=g=8',lufs=-18); loop('l_sand',M+'nature/wind.mp3',8,8,HP(900)); loop('l_whale',M+'animals/whale.mp3',2,9,P(.8))
# ---- layered one-shots
shot('s_boom_big',[(fm('cinematic-hits/cinematic-slam-massive'),0,4,0,0,'anull'),(fm('booms-and-bass/boom-drop-strong'),0,3,0,2,'anull'),(M+'nature/campfire.mp3',20,3,.05,2,P(.5)+',afade=t=out:st=1:d=2'),(fm('booms-and-bass/bass-rumble-long'),0,4,.1,1,'anull')],4.5)
shot('s_boom_mid',[(fm('impacts/impact-heavy-hard'),0,2,0,1,'anull'),(fm('booms-and-bass/boom-hit-strong'),0,2,0,1,'anull'),(M+'nature/campfire.mp3',14,2,.02,0,P(.6)+',afade=t=out:st=.6:d=1.2')],2.4)
shot('s_boom_small',[(fm('impacts/impact-deep-hard'),0,1.5,0,1,'anull'),(fm('booms-and-bass/boom-hit-medium'),0,1.5,0,-1,'anull')],1.4)
shot('s_nuke',[(fm('cinematic-hits/cinematic-thunder-massive'),0,6,0,2,P(.6)),(fm('booms-and-bass/bass-sub-drop-long'),0,5,0,4,'anull'),(fm('booms-and-bass/bass-rumble-long'),0,6,.3,4,P(.7)),(M+'nature/waterfall.mp3',4,7,.4,0,P(.5)+','+LP(1400)+',afade=t=in:d=.6,afade=t=out:st=3:d=5')],9,ch=2,br='128k')
shot('s_thunder',[(fm('cinematic-hits/cinematic-thunder-massive'),0,5,0,1,'anull'),(fm('digital/digital-static'),0,.5,0,-2,HP(1800))],5)
shot('s_zap',[(fm('digital/digital-interference'),0,.9,0,-1,HP(900)),(fm('cinematic-hits/cinematic-thunder-big'),0,2,.01,-1,P(1.5)),(fm('impacts/impact-light-hard'),0,1,0,0,HP(1500))],1.8)
shot('s_fire',[(M+'nature/campfire.mp3',8,1.8,0,5,P(.75)+',bass=g=6,afade=t=out:st=.9:d=1.2'),(fm('whooshes/whoosh-medium-hard'),0,1.4,0,1,P(.8)),(fm('booms-and-bass/boom-hit-soft'),0,1,0,-1,'anull')],2)
shot('s_ice',[(fm('foley/foley-glass-slide'),0,1.2,0,3,P(1.2)),(fm('shimmers/shimmer-short-bright'),0,1.6,0,-2,'anull'),(fm('swishes-and-zips/swish-hard'),0,1,0,0,HP(600))],1.8)
shot('s_shatter',[(fm('foley/foley-glass-touch'),0,.8,0,5,'anull'),(fm('foley/foley-glass-touch'),0,.8,.05,4,P(1.4)),(fm('foley/foley-glass-touch'),0,.8,.11,3,P(.8)),(fm('foley/foley-glass-slide'),0,1,.02,3,P(1.5)),(fm('impacts/impact-medium-hard'),0,1,0,-2,HP(300)),(fm('money/money-coins-pour'),0,1.2,.05,-8,P(1.6)+','+HP(2500))],1.6)
shot('s_water',[(fm('everyday-props/props-splash'),0,2,0,3,P(.7)),(M+'nature/waves.mp3',10,2,0,-1,'afade=t=out:st=.8:d=1.2'),(fm('whooshes/whoosh-medium-medium'),0,1.4,0,-2,P(.8))],2)
shot('s_splash',[(fm('everyday-props/props-splash'),0,2,0,5,P(.5)),(M+'nature/waterfall.mp3',3,1.8,0,1,'afade=t=out:st=.5:d=1.3'),(fm('impacts/impact-deep-soft'),0,1,0,0,'anull')],2.2)
shot('s_wind',[(fm('whooshes/whoosh-slow-hard'),0,2.2,0,2,'anull'),(M+'nature/howling-wind.mp3',14,2,0,0,'afade=t=out:st=.7:d=1.3')],2.2)
g=M+'nature/walk-on-gravel.mp3'
shot('s_rock',[(fm('impacts/impact-heavy-hard'),0,1.5,0,1,P(.8)),(g,7,1.6,.02,6,P(.6)+',afade=t=out:st=.6:d=1.2'),(g,11,1.2,.12,3,P(.8)+',afade=t=out:st=.4:d=.8')],2)
shot('s_crumble',[(g,14,2.2,0,8,P(.5)+',bass=g=6,afade=t=out:st=1.4:d=2'),(g,20,1.8,.2,5,P(.7)+',afade=t=out:st=.8:d=1'),(fm('impacts/impact-deep-firm'),0,1.2,0,2,P(.7)),(fm('impacts/impact-heavy-soft'),0,1.2,.35,1,P(.6)),(fm('impacts/impact-deep-soft'),0,1,.7,0,P(.8))],3)
for i,(a,p) in enumerate((('impact-medium-hard',.7),('impact-heavy-firm',.75),('impact-deep-firm',.9))): shot(f's_stone{i}',[(fm('impacts/'+a),0,.9,0,1,P(p)),(g,6+i*2.3,.5,0,3,P(.7)+',afade=t=out:st=.1:d=.5')],.9)
shot('s_shadow',[(fm('reverse-whooshes/reverse-whoosh-medium-strong'),0,1.6,0,0,P(.6)),(fm('booms-and-bass/bass-sub-drop-medium'),0,2,.5,2,'anull'),(M+'animals/whale.mp3',4,2.4,0,0,P(.4))],2.6)
shot('s_arcane',[(fm('shimmers/shimmer-medium-sparkle'),0,2,0,0,'anull'),(fm('appear-and-vanish/appear-materialise'),0,2,0,0,'anull'),(fm('whooshes/whoosh-fast-hard'),0,1,.05,0,'anull')],2.2)
shot('s_heal',[(fm('shimmers/shimmer-long-soft'),0,3,0,1,'anull'),(M+'things/singing-bowl.mp3',0,3,0,0,P(1.5)+',afade=t=out:st=1:d=1'),(M+'things/wind-chimes.mp3',12,2.5,.1,-4,'afade=t=out:st=1:d=1.5')],3)
shot('s_poison',[(M+'things/bubbles.mp3',1,1.6,0,3,P(.6)),(fm('whooshes/whoosh-medium-soft'),0,1.4,0,0,P(.7)),(M+'things/boiling-water.mp3',5,1.5,0,0,'afade=t=out:st=.6:d=.9')],1.9)
shot('s_metal',[(fm('cinematic-hits/cinematic-metal-big'),0,2.4,0,0,P(1.5)),(fm('swishes-and-zips/zip-out-hard'),0,.8,0,0,'anull')],2)
shot('s_clang',[(fm('cinematic-hits/cinematic-metal-massive'),0,3,0,1,P(1.2)),(fm('impacts/impact-medium-hard'),0,1,0,0,'anull')],2.6)
shot('s_plasma',[(fm('digital/digital-power-up'),0,1.2,0,0,P(1.3)),(fm('digital/digital-static'),0,.7,.1,-3,HP(700)),(fm('booms-and-bass/bass-808-medium'),0,1.4,.12,1,'anull')],1.7)
shot('s_time',[(M+'things/clock.mp3',2,1.6,0,4,P(.6)),(fm('reverse-whooshes/reverse-whoosh-long-soft'),0,2,0,0,'anull'),(M+'things/singing-bowl.mp3',0,2,.3,0,P(.6))],2.6)
shot('s_gravity',[(fm('booms-and-bass/bass-sub-drop-long'),0,3,0,3,'anull'),(fm('reverse-whooshes/reverse-whoosh-long-strong'),0,2.6,0,0,P(.7)),(fm('risers-and-fallers/faller-2s-strong'),0,2,.1,-3,P(.6))],3.2)
shot('s_sound',[(fm('booms-and-bass/bass-808-long'),0,2,0,3,'anull'),(fm('whooshes/whoosh-fast-hard'),0,1,0,2,'anull'),(M+'things/singing-bowl.mp3',0,2,0,2,P(.5))],2.2)
shot('s_spirit',[(M+'animals/whale.mp3',3,2.4,0,1,P(1.4)),(fm('whooshes/whoosh-slow-medium'),0,2,0,0,'aecho=.8:.6:90|170:.4|.3')],2.8)
shot('s_nature',[(M+'nature/walk-on-leaves.mp3',4,1.2,0,5,P(.8)),(fm('whooshes/whoosh-medium-medium'),0,1.3,0,-2,'anull'),(fm('foley/foley-wood-slide'),0,1.2,.05,2,P(.5))],1.8)
shot('s_blood',[(fm('everyday-props/props-splash'),0,1.4,0,2,P(.45)),(fm('pops/pop-large-bubble'),0,.6,0,0,P(.5)),(fm('impacts/impact-deep-soft'),0,1,0,1,'anull')],1.5)
shot('s_gold',[(fm('money/money-coins-pour'),0,1.8,0,3,'anull'),(fm('shimmers/shimmer-short-sparkle'),0,1.5,0,-3,'anull')],1.9)
shot('s_beam',[(fm('risers-and-fallers/riser-1s-strong'),0,1,0,-3,'anull'),(fm('cinematic-hits/cinematic-slam-big'),0,2,.0,0,P(1.2)),(fm('digital/digital-power-up'),0,1,0,-3,P(.6))],2)
shot('s_charge',[(fm('risers-and-fallers/riser-2s-soft'),0,2,0,0,'anull'),(fm('shimmers/shimmer-long-soft'),0,2,0,-6,'anull')],2)
shot('s_shield',[(fm('appear-and-vanish/appear-burst'),0,1.4,0,0,P(.8)),(M+'things/singing-bowl.mp3',0,2,0,2,P(.9)),(fm('booms-and-bass/boom-hit-soft'),0,1,0,0,'anull')],2)
shot('s_blink',[(fm('reverse-whooshes/reverse-whoosh-short-strong'),0,.6,0,0,'anull'),(fm('whooshes/whoosh-fast-hard'),0,1,.35,1,'anull'),(fm('shimmers/shimmer-short-soft'),0,1,.35,-3,'anull')],1.4)
shot('s_piano',[(fm('impacts/impact-heavy-hard'),0,1.4,0,0,'anull'),(M+'things/singing-bowl.mp3',0,2.6,0,1,P(1.33)),(M+'things/singing-bowl.mp3',0,2.6,.01,1,P(1.41)),(M+'things/singing-bowl.mp3',0,2.6,.03,0,P(.94)),(fm('foley/foley-wood-touch'),0,.6,.03,5,P(.6))],2.6)
shot('s_bell',[(M+'things/singing-bowl.mp3',0,4,0,4,P(.7)),(fm('cinematic-hits/cinematic-metal-big'),0,2.5,0,-3,P(.9))],4)
for n,a,s,d,p in(('wolf','wolf',0,3,.95),('crow','crows',1,2,1),('horse','horse-gallop',1,2.4,1),('cow','cows',.5,2.4,.9),('bird','seagulls',1,2,.8),('hiss','cat-purring',1,1.5,1.3)): shot('c_'+n,[(M+f'animals/{a}.mp3',s,d,0,2,P(p))],d)
shot('c_roar',[(M+'animals/wolf.mp3',0,2.4,0,3,P(.38)),(M+'animals/cows.mp3',.5,1.6,0,3,P(.42)),(M+'nature/campfire.mp3',9,2,.2,0,P(.5))],3)
for i,t in enumerate((3.1,4.0,5.2,6.4)): shot(f'f_step{i}',[(g,t,.32,0,-2,'afade=t=out:st=.1:d=.2'),(fm('impacts/impact-light-soft'),0,.3,0,-8,P(.8+.07*i)),(fm('everyday-props/props-drip'),0,.3,.03,-14,P(1.2))],.34)
shot('f_land',[(g,8,.5,0,1,P(.8)),(fm('impacts/impact-deep-soft'),0,.6,0,0,'anull')],.6)
shot('f_cloth',[(fm('foley/foley-fabric-slide'),0,.8,0,0,'anull')],.8)
shot('u_tap',[(fm('interface/click-tap-soft'),0,.4,0,-2,'anull')],.3); shot('u_on',[(fm('pops/pop-small-in'),0,.4,0,-6,'anull'),(fm('interface/click-toggle-on-soft'),0,.4,0,-2,'anull')],.4); shot('u_ok',[(fm('notifications/notification-success-soft'),0,1.4,0,-3,'anull')],1.4); shot('u_fail',[(fm('notifications/notification-failure-low'),0,1.2,0,-4,'anull')],1.2)
shot('u_win',[(fm('cinematic-hits/cinematic-drum-massive'),0,3,0,0,'anull'),(fm('logo-stings/sting-bold-long'),0,4,.1,-2,'anull')],4.5,ch=2); shot('u_lose',[(fm('risers-and-fallers/faller-4s-strong'),0,3.6,0,-2,P(.7)),(fm('cinematic-hits/cinematic-drum-big'),0,3,0,0,P(.7))],4,ch=2); shot('u_round',[(fm('cinematic-hits/cinematic-drum-big'),0,3,0,0,'anull'),(M+'things/singing-bowl.mp3',0,4,0,2,P(.5))],3.5,ch=2)
shot('p_hurt',[(fm('impacts/impact-heavy-firm'),0,.8,0,0,'anull'),(fm('foley/foley-fabric-touch'),0,.5,0,3,'anull')],.8); shot('p_rewind',[(fm('reverse-whooshes/reverse-whoosh-long-strong'),0,3,0,0,P(.7)),(g,14,3,0,4,'areverse,'+P(.6))],3.4,ch=2)
fs=sorted(os.listdir(O)); json.dump([f[:-4] for f in fs],open('/home/claude/game/src/sounds.json','w')); print(len(fs),'sounds',sum(os.path.getsize(O+f) for f in fs)//1024,'KB'); 
for f in fs:
    v=subprocess.run(['ffmpeg','-i',O+f,'-af','volumedetect','-f','null','-'],capture_output=True,text=True).stderr; m=re.search(r'max_volume: (\S+)',v); a=re.search(r'mean_volume: (\S+)',v); 
    if float(m[1])<-9 or float(a[1])<-36: print('quiet',f,m[1],a[1])
