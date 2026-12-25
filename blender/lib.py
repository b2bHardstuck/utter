import bpy, bmesh, math, random, json, struct
import numpy as np
from mathutils import Vector, Matrix, Quaternion, noise
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def obj_from_bm(bm,name='o'):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def apply_mods(o):
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data=me; return o
def mod(o,t,**k):
    m=o.modifiers.new(t,t)
    for a,b in k.items(): setattr(m,a,b)
    return apply_mods(o)
def dup(o):
    n=o.copy(); n.data=o.data.copy(); bpy.context.scene.collection.objects.link(n); return n
def join(objs):
    bm=bmesh.new()
    for o in objs:
        m=o.data.copy(); m.transform(o.matrix_world); bm.from_mesh(m)
    return obj_from_bm(bm,'j')
def fbm(p,oct=4,lac=2.1,gain=.5):
    a=1;s=0
    for i in range(oct): s+=a*noise.noise(p); p=p*lac+Vector((3.1,7.7,1.3)); a*=gain
    return s
def ridged(p,oct=4):
    a=1;s=0
    for i in range(oct): s+=a*(1-abs(noise.noise(p))*2); p=p*2.13+Vector((5.1,1.7,9.3)); a*=.5
    return s
def mesh_arrays(o,interior=None):
    """verts split only where needed: smooth normals; returns pos,normal,extra(cavity,fresh),idx"""
    me=o.data; me.calc_loop_triangles()
    n=len(me.vertices); P=np.empty(n*3,'f4'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3)
    corner=np.empty(len(me.loops)*3,'f4'); me.corner_normals.foreach_get('vector',corner); corner=corner.reshape(-1,3)
    lv=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',lv)
    T=np.empty(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('loops',T)
    cav=np.zeros(n,'f4'); fr=np.zeros(len(me.loops),'f4')
    if 'cav' in me.attributes: me.attributes['cav'].data.foreach_get('value',cav)
    if 'fresh' in me.attributes:
        ff=np.empty(len(me.polygons),'f4'); me.attributes['fresh'].data.foreach_get('value',ff)
        lt=np.empty(len(me.polygons),'i4'); me.polygons.foreach_get('loop_total',lt); fr=np.repeat(ff,lt)
    key=np.concatenate([P[lv]*4000, np.round(corner*60)*10, fr[:,None]*7],1).round().astype('i4')
    u,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1)
    return P[lv][first],corner[first],np.stack([cav[lv][first],fr[first]],1),inv[T].reshape(-1,3)
class Pack:
    """binary mesh library. y-up conversion (x,y,z)->(x,z,-y)"""
    def __init__(s): s.buf=bytearray(); s.man={}
    def add(s,name,lods,**meta):
        L=[]
        for o in lods:
            P,N,X,I=mesh_arrays(o)
            P=np.stack([P[:,0],P[:,2],-P[:,1]],1); N=np.stack([N[:,0],N[:,2],-N[:,1]],1)
            ext=float(np.abs(P).max())*1.0001
            v=np.zeros(len(P),dtype=[('p','<i2',3),('c','<i2'),('n','i1',3),('f','i1')])
            v['p']=np.round(P/ext*32767); v['c']=np.clip(X[:,0]*32767,-32767,32767); v['n']=np.round(N*127); v['f']=np.round(X[:,1]*127)
            while len(s.buf)%4: s.buf+=b'\0'
            vo=len(s.buf); s.buf+=v.tobytes()
            it='<u2' if len(P)<65536 else '<u4'
            io=len(s.buf); s.buf+=I.astype(it).tobytes()
            L.append(dict(v=vo,nv=len(P),i=io,ni=int(I.size),w=2 if it=='<u2' else 4,e=ext,min=P.min(0).round(3).tolist(),max=P.max(0).round(3).tolist()))
        s.man[name]=dict(lods=L,**meta)
    def save(s,path):
        open(path+'.bin','wb').write(s.buf); json.dump(s.man,open(path+'.json','w'),separators=(',',':'))
        print(path,len(s.buf)//1024,'KB',len(s.man),'meshes',sum(l['lods'][0]['ni']//3 for l in s.man.values()),'tris lod0')
