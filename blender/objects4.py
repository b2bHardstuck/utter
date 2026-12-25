# Hard-surface pieces rebuilt with crisp panels, and rounder silhouettes for smooth things.
src=open('/home/claude/game/blender/objects3.py').read(); exec(src[:src.index("if want('orc')")])
s2=open('/home/claude/game/blender/objects2.py').read()
def sm(P,n=7):
    P=[np.array(p,float) for p in P]; o=[]
    for i in range(len(P)-1):
        a,b,c,d=P[max(0,i-1)],P[i],P[i+1],P[min(len(P)-1,i+2)]
        for k in range(n): t=k/n; o.append(tuple(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)))
    return [(max(0,x),y) for x,y in o+[tuple(P[-1])]]
_lathe=lathe
def again(n,t):
    import re
    l=[x for x in s2.split('\n') if x.startswith("if want('%s')"%n)][0]; l=re.sub(r",\d+\)$",",%d)"%t,l); globals()['lathe']=(lambda p,k:_lathe(sm(p) if len(p)>8 or n=='teapot' and len(p)>6 else p,k)); exec(l,globals()); globals()['lathe']=_lathe
if want('apple'): again('apple',3400)
if want('watermelon'): again('watermelon',2800)
if want('snowman'): again('snowman',3600)
if want('donut'): again('donut',3000)
if want('teapot'): again('teapot',3200)
if want('barrel'): again('barrel',2900)
if want('rocket'):
    fin=lambda a:[(lambda o:(o.data.transform(Matrix.Rotation(a,4,'Z')),o)[1])(extrude([(.17,-.62),(.42,-.88),(.42,-.66),(.30,-.36),(.17,-.18)],.035,.008))]
    q=[lathe([(0,-.62),(.17,-.62),(.215,-.45),(.235,-.15),(.225,.15),(.185,.42),(.12,.66),(.05,.84),(0,.92)],56),lathe([(.0,-.60),(.10,-.62),(.155,-.78),(.135,-.78),(.09,-.64),(0,-.63)],40),lathe([(.05,.82),(.02,.95),(0,1.04)],16)]+[lathe([(r,z-.014),(r+.014,z-.012),(r+.014,z+.012),(r,z+.014)],56) for r,z in((.222,-.40),(.232,.02),(.186,.40))]
    # extrude is made in the xz plane, so the profile stands upright and is turned around the body
    for k in range(4): q+=fin(k*pi/2)
    q+=[lathe([(.0,.0),(.072,.0),(.072,.03),(.05,.03),(.05,.012),(0,.012)],28)]; q[-1].data.transform(Matrix.Translation((0,-.215,.24))@Matrix.Rotation(pi/2+.05,4,'X'))
    done('rocket',organic(q,.0125,1,.001,20),3000)
if want('tank'):
    q=[box((0,0,.02),(.56,1.18,.17),bev=.02),box((0,.52,.07),(.56,.22,.14),(28,'X'),.015),box((0,-.05,.135),(.60,.92,.08),bev=.015),box((0,-.50,.16),(.46,.22,.05),bev=.01)]
    q+=[lathe([(0,.0),(.235,.0),(.25,.05),(.215,.15),(.15,.185),(0,.19)],40)]; q[-1].data.transform(Matrix.Translation((0,.02,.17))@Matrix.Scale(1.18,4,(0,1,0)))
    q+=[box((0,.27,.25),(.17,.1,.11),bev=.02),cone((0,.28,.255),(0,1.02,.275),.034,.028,24),cone((0,.96,.273),(0,1.06,.276),.044,.044,24),cone((0,.55,.262),(0,.68,.266),.041,.041,24),cone((.09,-.06,.35),(.09,-.06,.40),.07,.066,24),box((-.10,-.02,.375),(.05,.09,.04),bev=.008),cone((-.16,-.16,.33),(-.18,-.24,.72),.007,.004,8)]
    for s in(-1,1):
        tr=[(-.60,.06),(-.48,-.14),(.44,-.14),(.62,.02),(.55,.12),(-.52,.12)]; o=extrude([(y,z) for y,z in tr],.17,.02); o.data.transform(Matrix.Translation((s*.36,0,0))@Matrix.Rotation(pi/2,4,'Z')); q+=[o]
        q+=[cone((s*.30,y,-.075),(s*.455,y,-.075),.068,.068,22) for y in np.linspace(-.42,.38,5)]+[cone((s*.30,y,.03),(s*.455,y,.03),.075,.075,22) for y in(-.52,.52)]+[box((s*.36,y,-.147),(.185,.028,.03),bev=.004) for y in np.linspace(-.46,.42,15)]+[box((s*.37,0,.135),(.21,1.12,.02),bev=.005)]
    done('tank',organic(q,.0122,1,.0012,18),4200)
pack.save(PK)
