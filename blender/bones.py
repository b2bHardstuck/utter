# bones_sdf.py grew them; here they lose their excess, get their wear and dirt values, and go out as one file: every vertex knows its bone.
import sys; exec(open('/home/claude/game/blender/gear.py').read()); clear(); import pickle,struct,json as js, numpy as np
D=pickle.load(open('/tmp/bones.pkl','rb')); BUD=dict(skull=6800,jaw=2200,neck=1300,ribs=7600,lumbar1=620,lumbar0=900,pelvis=2600,girdle=900,humerus=620,fore=900,hand=1500,femur=900,shin=1100,foot=1300)
up=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1))); objs=[]; meta=[]
for n,(b,v,t) in D.items():
    me=bpy.data.meshes.new(n); me.from_pydata([tuple(up@V(p)) for p in v.tolist()],[],t.tolist()); o=bpy.data.objects.new(n,me); bpy.context.scene.collection.objects.link(o); mod(o,'SMOOTH',iterations=2,factor=.5)
    slim(o,BUD.get(n) or BUD[n.replace('Left','').replace('Right','')]); paint(o,12); g=o.vertex_groups.new(name='p'); objs.append(o); meta.append([n,b,len(o.data.vertices)]); print('##',n,len(o.data.polygons),len(o.data.vertices),flush=True)
dg=bpy.context.evaluated_depsgraph_get()
o=merge(objs,'bones'); openness(o,36,.10,.12); me=o.data; N=len(me.vertices); co=np.empty(N*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[:,[0,2,1]]*np.array([1,1,-1],np.float32)
no=np.array([v.normal[:] for v in me.vertices],np.float32)[:,[0,2,1]]*np.array([1,1,-1]); nn=np.zeros((N,4),np.int8); nn[:,:3]=np.round(no*127); c=np.array([q.color[:] for q in me.color_attributes['Color'].data]); JJ=np.array([v for k,v in js.load(open('/home/claude/game/blender/joints.json')).items() if not any(x in k for x in('Thumb','Index','Middle','Ring','Pinky','Eye','Toe','Top','Head','Hips'))]); dj=np.sqrt(((co[:,None,:]-JJ[None])**2).sum(-1)).min(1); c[:,2]=np.exp(-(np.maximum(dj-.012,0)/.030)**2)  # how near a joint: where the binding light gathers
col=np.clip(np.round(c*255),0,255).astype(np.uint8); col[:,0]=round(12/16*255); I=np.array([p.vertices[:] for p in me.polygons],np.uint16)
P=[]; a=0
for n,b,k in meta:
    q=co[a:a+k]; P.append([n,b,a,k,[round(float(x),4) for x in (q.min(0)+q.max(0))/2],[round(float(x),4) for x in (q.max(0)-q.min(0))/2]]); a+=k
h=js.dumps({'n':N,'t':len(I),'p':P}).encode(); h+=b' '*(-(len(h)+4)%4); open('/home/claude/game/raw/bones.bin','wb').write(struct.pack('<I',len(h))+h+co.astype(np.float32).tobytes()+nn.tobytes()+col.tobytes()+I.tobytes()); print('## total',N,len(I))
if 'R' in __import__('os').environ:
    sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=False; sc.render.resolution_x=560; sc.render.resolution_y=760; m=bpy.data.materials.new('b'); m.use_nodes=True; bs=m.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value=(.5,.42,.3,1); bs.inputs['Roughness'].default_value=.6; me.materials.clear(); me.materials.append(m)
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.25,.28,.33,1); l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); l.data.energy=3; l.rotation_euler=(.7,.3,.5); sc.collection.objects.link(l)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'
    for i,(p,t,s) in enumerate([((.0,-3,1.0),(0,0,.95),2.0),((2.2,-2.2,1.9),(0,0,1.32),.72),((.9,-2,1.75),(0,0,1.65),.34),((-1.5,2.4,1.6),(0,0,1.25),.85)]):
        cam.location=p; cam.rotation_euler=(V(t)-V(p)).to_track_quat('-Z','Y').to_euler(); cam.data.ortho_scale=s; sc.render.filepath=f'/tmp/ch/bn{i}.png'; bpy.ops.render.render(write_still=True)
