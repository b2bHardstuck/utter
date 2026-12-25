# Python 3.13 pip builds of Blender lose the C++ base classes of the fluid solver's grid types; restore them.
import bpy, manta, ctypes
def P(o): return id(o)
def rd(t,off): return ctypes.c_void_p.from_address(P(t)+off).value
assert rd(bool,256)==P(int) and rd(bool,344)==P(bool.__mro__)
_keep=[]
def rebase(cls,*bases):
    mro=(cls,)+bases+(object,)
    if len(cls.__mro__)>2: return
    _keep.append(mro); ctypes.pythonapi.Py_IncRef(ctypes.py_object(mro)); ctypes.pythonapi.Py_IncRef(ctypes.py_object(bases[0]))
    b=(bases[0],); _keep.append(b); ctypes.pythonapi.Py_IncRef(ctypes.py_object(b))
    ctypes.c_void_p.from_address(P(cls)+256).value=P(bases[0]); ctypes.c_void_p.from_address(P(cls)+336).value=P(b); ctypes.c_void_p.from_address(P(cls)+344).value=P(mro)
    ctypes.pythonapi.PyType_Modified(ctypes.py_object(cls))
m=manta; pb=m.PbClass
for c in('Grid_Real','Grid_Vec3','Grid_int'): rebase(getattr(m,c),m.GridBase,pb)
G=lambda n:getattr(m,n)
rebase(m.GridBase,pb)
rebase(m.LevelsetGrid,m.Grid_Real,m.GridBase,pb); rebase(m.MACGrid,m.Grid_Vec3,m.GridBase,pb); rebase(m.FlagGrid,m.Grid_int,m.GridBase,pb)
import sys
others=[(k,v) for k,v in vars(m).items() if isinstance(v,type) and v.__mro__==(v,object) and v is not pb]
for k,v in others:
    base=None
    if k.startswith('Grid4'): base=m.Grid4dBase if v is not m.Grid4dBase else None
    if 'ParticleSystem' in k and k!='ParticleBase': base=getattr(m,'ParticleBase',None)
    if base is not None and base is not v: rebase(v,base,pb)
    elif v is not pb: rebase(v,pb)
