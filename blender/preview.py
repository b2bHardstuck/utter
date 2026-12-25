import sys; sys.path.insert(0,'/home/claude/game/blender')
from lib import *
# preview packed meshes: python preview.py pack out names...
def load(path,name,lod=0):
    man=json.load(open(path+'.json')); buf=open(path+'.bin','rb').read(); L=man[name]['lods']; L=L[min(lod,len(L)-1)]
    v=np.frombuffer(buf,dtype=[('p','<i2',3),('c','<i2'),('n','i1',3),('f','i1')],count=L['nv'],offset=L['v']); I=np.frombuffer(buf,dtype='<u2' if L['w']==2 else '<u4',count=L['ni'],offset=L['i']).reshape(-1,3)
    P=v['p'].astype('f4')/32767*L['e']; P=np.stack([P[:,0],-P[:,2],P[:,1]],1); N=v['n'].astype('f4')/127; N=np.stack([N[:,0],-N[:,2],N[:,1]],1)
    me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],I.tolist()); me.update()
    for f in me.polygons: f.use_smooth=True
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-6); me.validate(); (me.set_sharp_from_angle(angle=.7) if "--front" in sys.argv else None)
    me.validate(); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def render(out,cam,look,res=(1100,700),spp=24,lens=40):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=spp; s.cycles.use_denoising=True; s.render.resolution_x,s.render.resolution_y=res; s.render.filepath=out; s.render.image_settings.file_format='JPEG'
    c=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); s.collection.objects.link(c); c.location=cam; c.data.lens=lens; c.rotation_euler=(Vector(look)-Vector(cam)).to_track_quat('-Z','Y').to_euler(); s.camera=c
    l=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); l.data.energy=3.5; l.data.angle=.03; l.rotation_euler=(.9,.25,.7); s.collection.objects.link(l)
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.35,.42,.55,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
    bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    clear(); path,out,cols,sp=sys.argv[1],sys.argv[2],int(sys.argv[3]),float(sys.argv[4]); names=[a for a in sys.argv[5:] if a[:2]!='--']; names=names or list(json.load(open(path+'.json')))
    for i,n in enumerate(names):
        n,_,l=n.partition(':'); o=load(path,n,int(l or 0)); o.location=((i%cols)*sp,0,-(i//cols)*sp) if '--front' in sys.argv else ((i%cols)*sp,-(i//cols)*sp,0); o.rotation_euler=(.25,0,.5) if '--front' in sys.argv else (0,0,0)
    r=(len(names)-1)//cols; cx=(cols-1)*sp/2; cy=-r*sp/2; d=max(cols*sp,(r+1)*sp*1.5)
    if '--front' in sys.argv: render(out,(cx,-d*1.25,cy),(cx,0,cy),(1500,1000),16,42); sys.exit()
    render(out,(cx-d*.15,cy-d*1.05,d*.85),(cx,cy,0))
