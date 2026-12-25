"""Mantaflow fire/smoke simulations -> lit flipbook atlases (R heat, G density, B top-light, A right-light)"""
import sys; sys.path.insert(0,'/home/claude/game/blender')
from lib import *
import mantafix
import ctypes, subprocess, os
kind=sys.argv[1]; RES=int(sys.argv[2]); OUT=sys.argv[3]
clear(); sc=bpy.context.scene; sc.render.fps=30
cfg=dict(fire=dict(size=(2,2,3.4),z=1.7),explosion=dict(size=(4,4,4),z=2),smoke=dict(size=(3.2,3.2,3.2),z=1.6),plume=dict(size=(3,3,3),z=1.5))[kind]
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,cfg['z'])); dom=bpy.context.object; dom.scale=cfg['size']; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.ops.object.modifier_add(type='FLUID'); dom.modifiers[0].fluid_type='DOMAIN'; d=dom.modifiers[0].domain_settings
d.domain_type='GAS'; d.resolution_max=RES; d.cache_type='ALL'; d.cache_directory='/tmp/fl_'+kind; d.cache_frame_start=1; d.cache_frame_end=200
d.use_adaptive_domain=False; d.vorticity=.35; d.alpha=.6; d.beta=2.2; d.use_noise=False
d.cfl_condition=4; d.timesteps_max=4
for b in('front','back','left','right','top','bottom'): setattr(d,'use_collision_border_'+b,False)
def flow(o,typ,beh,**k):
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_add(type='FLUID'); m=o.modifiers[-1]; m.fluid_type='FLOW'; f=m.flow_settings; f.flow_type=typ; f.flow_behavior=beh
    for a,b in k.items(): setattr(f,a,b)
    return f
R=random.Random(3)
if kind=='fire':
    d.burning_rate=.75; d.flame_vorticity=.9; d.flame_max_temp=2.2; d.flame_ignition=1.4; d.vorticity=.25
    bpy.ops.mesh.primitive_ico_sphere_add(radius=.42,subdivisions=4,location=(0,0,.35)); o=bpy.context.object; o.scale=(1,1,.35)
    t=bpy.data.textures.new('t','CLOUDS'); t.noise_scale=.35; f=flow(o,'FIRE','INFLOW',fuel_amount=1.15,use_texture=True,noise_texture=t,texture_size=1.0)
    f.keyframe_insert if 0 else None
    f.texture_offset=0; f.keyframe_insert('texture_offset',frame=1); f.texture_offset=9; f.keyframe_insert('texture_offset',frame=160)
    frames=[40+i for i in range(64)]
elif kind=='explosion':
    d.burning_rate=.62; d.flame_vorticity=1.0; d.flame_max_temp=2.6; d.flame_smoke=1.6; d.vorticity=.6; d.beta=1.1; d.alpha=.2; d.use_dissolve_smoke=False
    for i in range(16):
        z=1-2*(i+.5)/16; q=i*2.39996; v=Vector((math.sqrt(1-z*z)*math.cos(q),math.sqrt(1-z*z)*math.sin(q),z))
        bpy.ops.mesh.primitive_ico_sphere_add(radius=R.uniform(.2,.34),subdivisions=3,location=Vector((0,0,1.95))+v*.34); o=bpy.context.object
        f=flow(o,'BOTH','INFLOW',fuel_amount=2.4,density=1.2,use_initial_velocity=True,velocity_coord=tuple(v*R.uniform(2.6,4.2)))
        f.use_inflow=True; f.keyframe_insert('use_inflow',frame=1); f.use_inflow=False; f.keyframe_insert('use_inflow',frame=5)
    frames=[2+round(i*.52) for i in range(64)]
else:
    d.vorticity=.45; d.beta=1.4; d.alpha=.1; d.use_dissolve_smoke=True; d.dissolve_speed=75
    for i in range(6):
        v=Vector((R.gauss(0,1),R.gauss(0,1),R.gauss(0,.6))).normalized()
        bpy.ops.mesh.primitive_ico_sphere_add(radius=R.uniform(.24,.42),subdivisions=3,location=Vector((0,0,1.35))+v*.3); o=bpy.context.object
        f=flow(o,'SMOKE','INFLOW',density=1.6,temperature=1.2,use_initial_velocity=True,velocity_coord=(v.x*1.7,v.y*1.7,v.z*1.7))
        f.use_inflow=True; f.keyframe_insert('use_inflow',frame=1); f.use_inflow=False; f.keyframe_insert('use_inflow',frame=6)
    frames=[3+round(i*.75) for i in range(64)]
C='''
#include <math.h>
static float S(const float*g,int nx,int ny,int nz,float x,float y,float z){
 x-=.5f;y-=.5f;z-=.5f; int i=floorf(x),j=floorf(y),k=floorf(z); if(i<0||j<0||k<0||i>=nx-1||j>=ny-1||k>=nz-1)return 0; float a=x-i,b=y-j,c=z-k;
 #define G(p,q,r) g[(k+r)*nx*ny+(j+q)*nx+i+p]
 return (1-c)*((1-b)*((1-a)*G(0,0,0)+a*G(1,0,0))+b*((1-a)*G(0,1,0)+a*G(1,1,0)))+c*((1-b)*((1-a)*G(0,0,1)+a*G(1,0,1))+b*((1-a)*G(0,1,1)+a*G(1,1,1)));}
void shade(const float*d,const float*f,int nx,int ny,int nz,int W,float span,float cx,float cz,float kd,float kf,float*out){
 #pragma omp parallel for schedule(dynamic,4)
 for(int py=0;py<W;py++)for(int px=0;px<W;px++){ float x=cx+((px+.5f)/W-.5f)*span,z=cz-((py+.5f)/W-.5f)*span; float T=1,h=0,lt=0,lr=0;
  for(float y=0;y<ny;y+=.6f){ float de=S(d,nx,ny,nz,x,y,z)*kd, fl=S(f,nx,ny,nz,x,y,z); if(de<1e-4f&&fl<1e-3f)continue;
   float a=1-expf(-de*.6f); h+=T*fl*kf*.6f; float st=0,sr=0; if(de>1e-3f){for(int s=1;s<22;s++){float t=s*1.6f; st+=S(d,nx,ny,nz,x+.25f*t,y-.35f*t,z+.9f*t); sr+=S(d,nx,ny,nz,x+.93f*t,y-.35f*t,z+.1f*t);} st*=1.6f*kd*.75f; sr*=1.6f*kd*.75f;
    lt+=T*a*(.82f*expf(-st)+.18f*expf(-st*.2f)); lr+=T*a*(.82f*expf(-sr)+.18f*expf(-sr*.2f));} T*=1-a; if(T<.004f)break;}
  float A=1-T; out[0]=h;out[1]=A;out[2]=A>1e-3f?lt/A:0;out[3]=A>1e-3f?lr/A:0; out+=0; float*o=out; (void)o; 
  ((float*)out)[0]=h; }
}
'''
C=C.replace("out[0]=h;out[1]=A;out[2]=A>1e-3f?lt/A:0;out[3]=A>1e-3f?lr/A:0; out+=0; float*o=out; (void)o; \n  ((float*)out)[0]=h; }","float*o=out+4*(py*W+px); o[0]=h;o[1]=A;o[2]=A>1e-3f?lt/A:0;o[3]=A>1e-3f?lr/A:0; }")
open('/tmp/rm.c','w').write(C); subprocess.check_call('gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o /tmp/rm_%s.so /tmp/rm.c -lm'%kind,shell=True)
L=ctypes.CDLL('/tmp/rm_%s.so'%kind); W=192; atlas=np.zeros((8*W,8*W,4),'f4')
import time,shutil; t0=time.time(); shutil.rmtree('/tmp/fl_'+kind,ignore_errors=True); d.cache_frame_end=max(frames); sc.frame_end=max(frames)
with bpy.context.temp_override(active_object=dom,object=dom,scene=sc): bpy.ops.fluid.bake_all()
print('baked',time.time()-t0,flush=True); want=set(frames); got={}
for fr in sorted(set(frames)):
    sc.frame_set(fr); dg=bpy.context.evaluated_depsgraph_get(); s=dom.evaluated_get(dg).modifiers[0].domain_settings
    if fr in want:
        r=tuple(s.domain_resolution); n=r[0]*r[1]*r[2]
        den=np.zeros(n,'f4'); fl=np.zeros(n,'f4')
        try: den=np.array(s.density_grid,'f4')
        except Exception as e: print('d',e)
        try: fl=np.array(s.flame_grid,'f4')
        except Exception: pass
        if fl.size!=n: fl=np.zeros(n,'f4')
        got[fr]=(den,fl,r)
        if fr%16==0: print(kind,fr,r,'den',den.max(),'fl',fl.max(),round(time.time()-t0),flush=True)
for i,fr in enumerate(frames):
    den,fl,r=got[fr]; o=np.zeros((W,W,4),'f4'); span={'fire':r[2]*.66,'explosion':r[2]*1.0,'smoke':r[2]*1.0}.get(kind,r[2]); cz=r[2]*(.35 if kind=='fire' else .5)
    kd={'fire':.05,'explosion':.16*64/RES,'smoke':.22*64/RES}.get(kind,.2); kf={'fire':.055*64/RES*1.6,'explosion':.17*64/RES}.get(kind,0)
    F=ctypes.c_float; p=lambda a:a.ctypes.data_as(ctypes.c_void_p)
    L.shade(p(den),p(fl),r[0],r[1],r[2],W,F(span),F(r[0]/2),F(cz),F(kd),F(kf),p(o)); atlas[(i//8)*W:(i//8+1)*W,(i%8)*W:(i%8+1)*W]=o
np.save('/tmp/atlas_%s.npy'%kind,atlas)
print('heat max',atlas[...,0].max(),'p99',np.percentile(atlas[...,0],99),'alpha mean',atlas[...,1].mean())
import cv2
a=atlas.copy()
yy,xx=np.mgrid[0:W,0:W]; e=np.minimum(np.minimum(xx,W-1-xx),np.minimum(yy,W-1-yy))/(W*.07); m=np.tile(np.clip(e,0,1)**1.0,(8,8)); a[...,0]*=m; a[...,1]*=m
a[...,0]=1-np.exp(-a[...,0]*1.6)
u=(np.clip(a,0,1)*255).astype('u1'); cv2.imwrite(OUT,u[...,[2,1,0,3]]); print('ok',OUT,flush=True); import os; os._exit(0)
