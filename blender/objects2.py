# Second set of conjurable things: CC0 library shapes re-sculpted (voxel remesh, relief, cavity) so they match the hand-made set, plus new models.
import sys,re,glob
src=open('/home/claude/game/blender/objects.py').read(); exec(src[:src.index('R=random.Random(1)\n# skull')]); exec(src[src.index('def blade'):src.index("done('sword'")]); exec(src[src.index('def wing'):src.index('# dragon facing')]); exec(src[src.index('def quad'):src.index("done('wolf'")]); R=random.Random(9)
PK='/home/claude/game/raw/objects'; pack.man=json.load(open(PK+'.json')); pack.buf=bytearray(open(PK+'.bin','rb').read())
LB='/home/claude/asset_src/lowpoly/'
def lib(name,file,vox=.016,tris=1900,disp=.006,freq=9,smooth=1,turn=180,lay=None,drop=None,hard=False):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=LB+file+'.glb'); no=[o for o in bpy.data.objects if o not in before]; dg=bpy.context.evaluated_depsgraph_get(); ms=[]
    for o in no:
        if o.type!='MESH' or 'icosphere' in o.name.lower() or (drop and re.search(drop,o.name,re.I)): continue
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n0=len(me.polygons); me.transform(o.matrix_world); q=bpy.data.objects.new('l',me); bpy.context.scene.collection.objects.link(q); ms.append(q)
    for o in no: bpy.data.objects.remove(o)
    o=join(ms); P=np.array([v.co[:] for v in o.data.vertices]); lo,hi=P.min(0),P.max(0); s=1/(hi-lo).max(); c=V((lo+hi)/2)
    M=Matrix.Rotation(math.radians(turn),4,'Z'); 
    if lay: M=Matrix.Rotation(math.radians(lay[1]),4,lay[0])@M
    for v in o.data.vertices: v.co=M@((v.co-c)*s)
    o.data.update(); m=o.modifiers.new('sol','SOLIDIFY'); m.thickness=.012; m.offset=0; apply_mods(o)
    mod(o,'REMESH',mode='VOXEL',voxel_size=vox)
    if smooth: mod(o,'SMOOTH',iterations=smooth,factor=.5)
    for v in o.data.vertices: v.co+=v.normal*disp*(fbm(v.co*freq+V((3,1,7)),4)-(.35*max(0,ridged(v.co*freq*1.7,3)-1.1) if hard else 0))
    o.data.update(); done(name,o,tris,smooth='auto' if hard else True); print(name,len(o.data.polygons),flush=True)
only=sys.argv[1:] if len(sys.argv)>1 and sys.argv[1]!='x' else None
L=[('trex','trex',dict(tris=2600)),('triceratops','triceratops',dict(tris=2600)),('stag','stag',dict(tris=2600,vox=.013)),('fox','fox',{}),('frog','frog',{}),('crab','crab',dict(tris=2300)),('bee','bee',dict(vox=.013)),('fish','fish',dict(vox=.013)),('cat','cat',{}),
('rocket','rocket',dict(hard=1,turn=0)),('tank','tank',dict(tris=2600,vox=.012,hard=1)),('truck','truck',dict(tris=2400,vox=.012,hard=1)),('robot','robot_large',dict(tris=2600,vox=.013,hard=1)),('ghost','ghost',dict(disp=.02,freq=4)),('skeleton','skeleton_grunt',dict(tris=2800,vox=.0125)),('orc','orc_brute',dict(tris=2600)),('demon','demon',dict(tris=2600)),('zombie','zombie',dict(tris=2400)),('yeti','yeti',dict(tris=2600,disp=.014,freq=18)),('alien','alien_big',dict(tris=2300)),('slime','slime_green',dict(tris=1500,disp=.012,freq=4)),
('pizza','pizza',dict(tris=1500,vox=.012)),('burger','burger',dict(tris=1700,disp=.01)),('cake','cake',dict(tris=1900,vox=.013)),('banana','banana',dict(tris=900)),('carrot','carrot',dict(tris=1100,vox=.012,turn=0)),('cactus','cactus',dict(tris=1900,disp=.012,freq=16,turn=0)),('palm','tree_palm',dict(tris=2300,vox=.012,turn=0)),('pine','tree_pine',dict(tris=2200,disp=.03,freq=8,turn=0)),
('chest','chest',dict(tris=1500,vox=.013,hard=1)),('house','building_a',dict(tris=2200,vox=.012,hard=1)),('tower','skyscraper_a',dict(tris=2200,vox=.010,hard=1)),('obelisk','obelisk',dict(tris=900,hard=1,turn=0)),('campfire','campfire',dict(tris=1500,vox=.013,turn=0)),('taco','taco',dict(tris=1300)),('icecream','ice_cream',dict(tris=1300,turn=0)),('turret','turret',dict(tris=1800,vox=.012,hard=1))]
for n,f,k in L:
    if (only and n not in only) or (not only and n in pack.man): continue
    lib(n,f,**k); pack.save(PK)
def want(n): return n in only if only else n not in pack.man
if want('crate'): done('crate',organic([box((0,0,0),(.82,.82,.82),bev=.01)]+[box((sx*.0+(0 if a else (i-1.5)*.225),0 if not a else (i-1.5)*.225,s2*.44),(.21 if not a else .9,.9 if not a else .21,.05),bev=.012) for s2,a in((1,0),(-1,1)) for i in range(4) for sx in(0,)]+[box((s2*.44,(i-1.5)*.225,0),(.05,.21,.86),bev=.012) for s2 in(-1,1) for i in range(4)]+[box(((i-1.5)*.225,s2*.44,0),(.21,.05,.86),bev=.012) for s2 in(-1,1) for i in range(4)]+[box((x*.44,y*.44,0),(.1,.1,.96),bev=.012) for x in(-1,1) for y in(-1,1)]+[box((0,y*.47,z*.4),(.92,.05,.12),bev=.01) for y in(-1,1) for z in(-1,1)]+[box((x*.47,0,z*.4),(.05,.92,.12),bev=.01) for x in(-1,1) for z in(-1,1)],.0135,1,.004,14),1700)
if want('barrel'): done('barrel',organic([lathe([(0,-.5),(.30,-.5),(.30,-.47),(.36,-.25),(.385,0),(.36,.25),(.30,.47),(.30,.5),(.265,.5),(.265,.45),(0,.45)],60)]+[lathe([(r0,z-.035),(r0+.022,z-.035),(r0+.022,z+.035),(r0,z+.035)],60) for r0,z in((.312,-.42),(.312,.42),(.362,-.2),(.362,.2))],.0125,1,.003,12,cut=[box((math.cos(a)*.40,math.sin(a)*.40,0),(.012,.06,1.1),(math.degrees(a),'Z')) for a in np.linspace(0,2*pi,19)[:-1]]),1900)
if want('apple'): done('apple',organic([lathe([(0,-.36),(.1,-.40),(.24,-.36),(.38,-.18),(.44,.06),(.40,.26),(.26,.37),(.12,.35),(.03,.24),(0,.22)],56)]+limb([(0,0,.2),(.02,0,.38),(.07,.01,.5)],[.022,.018,.026])+[sph((.17,.02,.46),.13,(1,.5,.12))],.015,2,.006,4),1500)
if want('donut'): done('donut',organic(curve(lambda t:(.34*math.cos(t*2*pi),.34*math.sin(t*2*pi),0),60,lambda t:.16)+curve(lambda t:(.34*math.cos(t*2*pi)*(1+.03*math.sin(t*38)),.34*math.sin(t*2*pi)*(1+.03*math.cos(t*44)),.035),60,lambda t:.152)+[cone((math.cos(a)*r,math.sin(a)*r,.185),(math.cos(a)*r+.05*math.cos(b),math.sin(a)*r+.05*math.sin(b),.19),.012,.012,8) for a,r,b in[(R.random()*6.28,.26+R.random()*.16,R.random()*6.28) for _ in range(34)]],.0125,1,.002,8),1900)
if want('cheese'): done('cheese',organic([extrude([(0,-.6),(.42,.42),(.2,.5),(0,.52),(-.2,.5),(-.42,.42)],.42,.02)],.014,1,.004,10,cut=[sph((x,y,z),r) for x,y,z,r in((.2,-.1,.1,.09),(-.17,-.2,-.05,.08),(.05,.2,.23,.1),(-.2,.25,.2,.07),(.3,.2,-.08,.1),(-.33,.2,.0,.1),(.02,-.25,.22,.06),(.0,.52,.0,.1),(.22,.5,.12,.06),(-.2,.5,-.08,.07))]),1500)
if want('sushi'): done('sushi',organic([sph((0,0,-.1),.3,(1,1.65,.72))]+[sph((R.uniform(-.24,.24),R.uniform(-.42,.42),R.uniform(-.28,.05)),.035,(1,1.7,.8)) for _ in range(90)]+[sph((0,0,.13),.31,(1.0,1.78,.36)),box((0,0,0),(.66,.13,.52),bev=.05)],.015,1,.003,9),1700)
if want('watermelon'): done('watermelon',organic([sph((0,0,0),.4,(1,1.28,1)),cone((0,-.5,.02),(.03,-.6,.08),.02,.012,10)],.018,2,.004,5),1300)
if want('snowman'): done('snowman',organic([sph((0,0,-.42),.4),sph((0,0,.13),.29),sph((0,0,.52),.2),cone((0,.17,.52),(0,.5,.5),.035,.004,10)]+mirror([sph((.07,.175,.58),.022)]+limb([(.24,0,.2),(.5,.05,.38),(.62,.02,.5)],[.026,.018,.01])+limb([(.5,.05,.38),(.6,.12,.36)],[.014,.007]))+[sph((0,.27,.2-.1*i),.024) for i in range(3)]+[lathe([(0,.72),(.24,.72),(.24,.69),(0,.69)],28),lathe([(0,1.0),(.15,1.0),(.16,.7),(0,.7)],28)],.018,1,.012,6),2000)
if want('duck'): done('duck',organic([sph((0,-.05,-.12),.36,(.86,1.2,.75)),sph((0,.27,.27),.21),cone((0,-.32,-.05),(0,-.62,.16),.16,.02),sph((0,.5,.22),.085,(1.15,1.2,.4))]+mirror([sph((.3,-.08,-.06),.17,(.35,1.15,.7)),sph((.09,.43,.34),.028)]),.018,2,.002,5),1500)
if want('teapot'): done('teapot',organic([lathe([(0,-.3),(.24,-.3),(.36,-.16),(.4,.02),(.34,.18),(.2,.27),(0,.29)],44),lathe([(0,.3),(.17,.29),(.2,.26),(0,.24)],32),sph((0,0,.34),.05)]+limb([(0,.33,-.08),(0,.5,.02),(0,.58,.18),(0,.68,.27)],[.085,.062,.048,.04])+curve(lambda t:(0,-.33-.24*math.sin(t*pi),.17-.34*t),14,lambda t:.034),.016,2,.004,8,cut=[cone((0,.62,.23),(0,.74,.33),.028,.03,12)]),1900)
if want('ufo'): done('ufo',organic([lathe([(0,-.14),(.2,-.16),(.34,-.11),(.8,-.02),(.98,.03),(.82,.09),(.4,.17),(.3,.2),(0,.21)],72),sph((0,0,.17),.3,(1,1,.85))]+[sph((math.cos(a)*.72,math.sin(a)*.72,-.045),.05) for a in np.linspace(0,2*pi,11)[:-1]]+[lathe([(.96,.0),(1.0,.03),(.96,.06)],72)][:0],.02,1,.003,7),2000)
if want('guitar'):
    body=extrude([(.0,-.92),(.2,-.9),(.33,-.76),(.33,-.58),(.24,-.44),(.22,-.34),(.27,-.22),(.24,-.08),(.12,0),(0,.01),(-.12,0),(-.24,-.08),(-.27,-.22),(-.22,-.34),(-.24,-.44),(-.33,-.58),(-.33,-.76),(-.2,-.9)],.15,.02)
    done('guitar',organic([body,box((0,-.06,.38),(.085,.05,.86),bev=.012),box((0,-.02,.88),(.14,.05,.2),bev=.015),box((0,-.09,-.66),(.2,.03,.04),bev=.006)]+[cone((s*.06,-.02,.82+.055*i),(s*.12,-.02,.82+.055*i),.012,.016,8) for s in(-1,1) for i in range(3)]+[cone((x*.012,-.092,-.66),(x*.009,-.092,.84),.0045,.0045,6) for x in(-2,-1,0,1,2)],.0125,1,.002,8,cut=[cone((0,-.12,-.32),(0,-.03,-.32),.1,.1,28)]),2300)
if want('chair'): done('chair',organic([box((0,0,0),(.52,.5,.06),bev=.015)]+[box((x*.22,y*.2,-.3),(.055,.055,.6),bev=.01) for x in(-1,1) for y in(-1,1)]+[box((x*.22,-.22,.36),(.055,.05,.74),bev=.01) for x in(-1,1)]+[box((0,-.22,z),(.42,.03,.09),bev=.01) for z in(.24,.44,.64)],.015,1,.004,12),1400)
if want('umbrella'):
    bm=bmesh.new(); n=48; rg=[]
    for i in range(9):
        t=i/8; rg.append([bm.verts.new((math.cos(2*pi*j/n)*.62*math.sin(t*1.45)*(1-.05*t*abs(math.sin(4*2*pi*j/n))),math.sin(2*pi*j/n)*.62*math.sin(t*1.45)*(1-.05*t*abs(math.sin(4*2*pi*j/n))),.34*math.cos(t*1.45)+.03*t*abs(math.cos(4*2*pi*j/n)))) for j in range(n)])
    for a,b in zip(rg,rg[1:]):
        for j in range(n): bm.faces.new((a[j],b[j],b[(j+1)%n],a[(j+1)%n]))
    bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.001); u=new(bm); m=u.modifiers.new('s','SOLIDIFY'); m.thickness=.02; apply_mods(u)
    done('umbrella',organic([u,cone((0,0,-.6),(0,0,.4),.018,.014,12)]+curve(lambda t:(0,.07-.07*math.cos(t*pi),-.6-.08*math.sin(t*pi)),10,lambda t:.022)+[cone((0,0,.34),(0,0,.46),.016,.004,8)],.014,1),1900)
if want('plane'): done('plane',organic([cone((0,-.85,.02),(0,.55,0),.06,.13,28),sph((0,.55,0),.13,(1,2.0,1)),extrude([(0,0),(0,.1),(-.02,.3),(-.12,.3),(-.2,.0)],.03,.004)][:2]+[box((0,-.76,.19),(.03,.2,.3),(.5,'X'),.01),sph((0,.42,.11),.085,(.85,1.7,.8))]+mirror([sph((.46,.03,-.02),.46,(1,.27,.045)),sph((.17,-.75,.04),.2,(1,.42,.06)),cone((.3,-.02,-.09),(.3,.24,-.09),.055,.062,18)]),.0145,1,.002,8),2300)
if want('elephant'): done('elephant',organic([sph((0,-.1,.08),.33,(.92,1.32,1)),sph((0,.4,.2),.2,(1,1.05,1.1))]+limb([(0,.55,.16),(0,.68,-.02),(0,.7,-.22),(0,.74,-.38),(0,.82,-.42)],[.09,.07,.055,.042,.036])+mirror([sph((.24,.32,.2),.2,(.28,.9,1.15)),cone((.09,.55,.08),(.15,.82,.1),.032,.006),*limb([(.17,.2,-.1),(.18,.2,-.35),(.18,.22,-.52)],[.12,.095,.1]),*limb([(.17,-.36,-.1),(.18,-.34,-.35),(.18,-.33,-.52)],[.13,.095,.1]),sph((.1,.54,.27),.018)])+limb([(0,-.52,.14),(0,-.6,-.05),(0,-.6,-.2)],[.03,.018,.024]),.02,2,.012,16),2600)
if want('key'): done('key',organic([cone((0,0,-.42),(0,0,.62),.045,.045,14),box((.12,0,.5),(.2,.05,.09),bev=.01),box((.1,0,.34),(.16,.05,.08),bev=.01)]+curve(lambda t:(.2*math.cos(t*2*pi),0,-.6+.2*math.sin(t*2*pi)),26,lambda t:.045)+[lathe([(.06,-.4),(.075,-.38),(.06,-.36)],18)][:0],.0125,1,.003,10),1000)
pack.save(PK)
