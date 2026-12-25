import * as THREE from 'three';import RAPIER from '@dimforge/rapier3d-compat';import {Render} from './render.js';import {World} from './world.js';import {loadAll} from './assets.js';
const q=new URLSearchParams(location.search);const w=+q.get('w')||960,h=+q.get('h')||540;
try{await RAPIER.init();const R=new Render(document.getElementById('c'));const k=await loadAll(R);const W=new World(R,k);let t0=performance.now();W.build();W.initDraw();console.log('build ms',performance.now()-t0,'chunks',W.N,'pruned',W.pruned);
R.resize(w,h);window.R=R;window.W=W;window.T=THREE;let t=10;
for(const b of W.braz)R.lights.push({p:new THREE.Vector3(b.x,b.y+.25,b.z),c:[1,.42,.13],i:34,r:.22,range:17});
window.frames=(n,cam,look,dt=1/30)=>{R.cam.position.set(...cam);R.cam.lookAt(...look);for(let i=0;i<n;i++){t+=dt;W.step(dt);R.cam.updateMatrixWorld();W.draw(R.cam,true);R.shDirty=true;R.render(t,dt);}R.gl.finish();const e=R.gl.getError();if(e)console.log('glerr',e);return R.r.info.render.triangles;};window.ready=1;}catch(e){console.error(e.stack||e);window.ready=2;}
