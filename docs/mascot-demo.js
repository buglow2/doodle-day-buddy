import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const W=360,H=360;
const R=new THREE.WebGLRenderer({antialias:true,alpha:true});R.setSize(W,H);R.setPixelRatio(Math.min(2,devicePixelRatio));R.outputColorSpace=THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(R.domElement);
const S=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,W/H,0.01,50);
S.add(new THREE.HemisphereLight(0xffffff,0x8899aa,2.2));const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(1,2,2);S.add(dl);
window.createImageBitmap=undefined;
const bin=Uint8Array.from(atob(window.GLB64),c=>c.charCodeAt(0)).buffer;
let mixer=null,walkA=null,lastT=performance.now(),wx=0,wdir=1,model,B={},rest={},PW={},mood='idle',t0=performance.now(),mat=null,F,SD,U=new THREE.Vector3(0,1,0),y0=0,earSide={};
const wp=n=>B[n].getWorldPosition(new THREE.Vector3());
new GLTFLoader().parse(bin,'',g=>{try{model=g.scene;S.add(model);if(g.animations&&g.animations.length){mixer=new THREE.AnimationMixer(model);walkA=mixer.clipAction(g.animations[0]);}
 model.traverse(o=>{if(o.isBone){B[o.name]=o;rest[o.name]={q:o.quaternion.clone(),p:o.position.clone()};} if(o.isMesh){mat=o.material;mat.emissive=new THREE.Color(0);o.frustumCulled=false;}});
 model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model,true);const c=box.getCenter(new THREE.Vector3()),sz=box.getSize(new THREE.Vector3());
 model.position.sub(c);y0=model.position.y;model.updateMatrixWorld(true);
 for(const n in B){PW[n]=B[n].parent.getWorldQuaternion(new THREE.Quaternion());}
 const head=wp('tripoHead_2'),tail=wp('tripoTail_0');F=head.clone().sub(tail);F.y=0;F.normalize();SD=new THREE.Vector3().crossVectors(F,U).normalize();
 const hc=wp('tripoHead_1');window.__restFeet=['tripo1_Left_Limb_3','tripo1_Right_Limb_3'].map(n=>wp(n));for(const e of ['tripo0_Left_Limb_0','tripo0_Right_Limb_0','tripo1_Left_Limb_0','tripo1_Right_Limb_0'])earSide[e]=Math.sign(wp(e).sub(wp('tripoSpine_0')).dot(SD))||1;for(const e of ['bone_12','bone_14'])earSide[e]=Math.sign(wp(e).sub(hc).dot(SD))||1;
 const d=Math.max(sz.x,sz.y,sz.z)*2.7;const camDir=F.clone().multiplyScalar(0.75).add(SD.clone().multiplyScalar(-0.55)).add(new THREE.Vector3(0,0.25,0)).normalize();
 cam.position.copy(camDir.multiplyScalar(d)).add(new THREE.Vector3(0,sz.y*0.18,0));cam.lookAt(0,sz.y*0.18,0);
 document.getElementById('info').textContent='뼈 '+Object.keys(B).length+'개 · 면 9,044 · 그림 1024²';
 loop(); if(window.AUTOMOOD) setTimeout(()=>setMood(window.AUTOMOOD),300);}catch(e){document.getElementById('info').textContent='ERR '+e.message}},e=>{document.getElementById('info').textContent='LOAD ERR '+(e&&e.message)});
const tmpQ=new THREE.Quaternion(),tq2=new THREE.Quaternion();
function rotW(n,axis,a){const b=B[n];if(!b||!a)return;tmpQ.setFromAxisAngle(axis,a);const p=PW[n];tq2.copy(p).invert().multiply(tmpQ).multiply(p);b.quaternion.premultiply(tq2);}
window.setMood=m=>{mood=m;t0=performance.now();};
const fxL=()=>document.getElementById('fx');let lastFx=0;
function spawn(ch,x,y,cls){const s=document.createElement('span');s.textContent=ch;s.className=cls;s.style.left=x+'px';s.style.top=y+'px';fxL().appendChild(s);setTimeout(()=>s.remove(),1900);}
function scr(v){const p=v.clone().project(cam);return{x:(p.x+1)/2*W,y:(1-p.y)/2*H};}
function loop(){requestAnimationFrame(loop);const t=(performance.now()-t0)/1000,T=performance.now()/1000;
 for(const n in B){B[n].quaternion.copy(rest[n].q);B[n].position.copy(rest[n].p);}
 model.position.set(model.userData.x0??(model.userData.x0=model.position.x),y0,model.userData.z0??(model.userData.z0=model.position.z));let em=0;const ears=['bone_12','bone_14'];const tails=[0,1,2,3].map(k=>'tripoTail_'+k);
 const now=performance.now(),dt=Math.min(0.05,(now-lastT)/1000);lastT=now;
 if(mood==='walk'&&mixer){if(!walkA.isRunning())walkA.reset().play();mixer.update(dt);wx+=wdir*dt*0.18;if(Math.abs(wx)>0.35){wdir=-wdir;wx=Math.sign(wx)*0.35;}model.rotation.y=wdir>0?0:Math.PI;model.position.addScaledVector(F,wx);model.updateMatrixWorld(true);R.render(S,cam);return;}else{if(walkA&&walkA.isRunning())walkA.stop();model.rotation.y=0;}
 rotW('tripoSpine_0',SD,Math.sin(T*2.2)*0.02);
 if(mood==='idle'){tails.forEach((n,k)=>rotW(n,U,Math.sin(T*1.6-k*0.6)*0.18));rotW('tripoHead_0',U,Math.sin(T*0.6)*0.25);const tw=(T%4)<0.3?Math.sin((T%4)*30)*0.25:0;rotW('bone_12',F,tw*earSide.bone_12);}
 if(mood==='happy'){const j=Math.abs(Math.sin(t*6));model.position.y=y0+j*0.07;tails.forEach((n,k)=>rotW(n,U,Math.sin(T*11-k*0.8)*0.4));rotW('tripoHead_0',F,Math.sin(t*4)*0.15);rotW('tripoHead_0',SD,0.12);ears.forEach(e=>rotW(e,F,-0.15*earSide[e]));rotW('tripo0_Left_Limb_0',SD,0.9+Math.sin(t*10)*0.25);rotW('tripo0_Right_Limb_0',SD,0.9+Math.sin(t*10+1)*0.25);}
 if(mood==='sad'){rotW('tripoHead_0',SD,-0.28);rotW('tripoHead_0',U,Math.sin(t*0.8)*0.1);ears.forEach(e=>rotW(e,F,0.9*earSide[e]));tails.forEach(n=>rotW(n,SD,0.35));model.position.y=y0-0.015;}
 if(mood==='angry'){model.position.x+=Math.sin(t*55)*0.01*(t<1.2?1:0.35);rotW('tripoHead_0',SD,-0.15);ears.forEach(e=>rotW(e,SD,-0.9));tails.forEach((n,k)=>rotW(n,SD,0.15));em=0.03+Math.max(0,Math.sin(t*7))*0.04;rotW('tripo0_Left_Limb_0',SD,Math.max(0,Math.sin(t*9))*0.35);}

 const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
 if(mood==='beg'){const k=ease(t/0.5);const a=1.15*k;rotW('tripoRoot',SD,a);
  ['tripo1_Left_Limb_0','tripo1_Right_Limb_0'].forEach(n=>rotW(n,SD,-a*0.95));['tripo1_Left_Limb_1','tripo1_Right_Limb_1'].forEach(n=>rotW(n,SD,-0.35*k));
  const bob=Math.sin(t*9)*0.22*k;['tripo0_Left_Limb_0','tripo0_Right_Limb_0'].forEach(n=>{rotW(n,SD,(0.45)*k+bob);rotW(n,F,-0.2*earSide[n]*k);});['tripo0_Left_Limb_1','tripo0_Right_Limb_1'].forEach(n=>rotW(n,SD,-0.7*k));['tripo0_Left_Limb_2','tripo0_Right_Limb_2'].forEach(n=>rotW(n,SD,-1.1*k));
  rotW('tripoHead_0',SD,-a*0.55);rotW('tripoHead_0',F,Math.sin(t*3)*0.15*k);tails.forEach((n,i)=>rotW(n,U,Math.sin(T*9-i*0.7)*0.35));ears.forEach(e=>rotW(e,F,-0.12*earSide[e]));}
 if(mood==='scratch'){const k=ease(t/0.4);rotW('tripoRoot',SD,-0.18*k);rotW('tripoHead_0',SD,-0.25*k);ears.forEach(e=>rotW(e,SD,-0.9*k));
  ['tripo0_Left_Limb_0','tripo0_Right_Limb_0'].forEach((n,i)=>{const ph=Math.sin(t*16+i*Math.PI);rotW(n,SD,(0.15+ph*0.55)*k);});['tripo0_Left_Limb_1','tripo0_Right_Limb_1'].forEach((n,i)=>{const ph=Math.sin(t*16+i*Math.PI+0.8);rotW(n,SD,(-0.35+ph*0.35)*k);});
  tails.forEach((n,i)=>rotW(n,U,Math.sin(T*14-i)*0.2));model.position.x+=Math.sin(t*40)*0.004;em=0.02+Math.max(0,Math.sin(t*7))*0.03;}
 if(mood==='beg'){model.updateMatrixWorld(true);const rf=window.__restFeet;const cur=['tripo1_Left_Limb_3','tripo1_Right_Limb_3'].map(n=>wp(n));const dx=(rf[0].x+rf[1].x-cur[0].x-cur[1].x)/2,dy=(rf[0].y+rf[1].y-cur[0].y-cur[1].y)/2,dz=(rf[0].z+rf[1].z-cur[0].z-cur[1].z)/2;model.position.x+=dx;model.position.y+=dy;model.position.z+=dz;}
 if(mat)mat.emissive.setRGB(em,0,0);
 model.updateMatrixWorld(true);
 const fm=mood==='beg'?'happy':mood==='scratch'?'angry':mood;if(fm!=='idle'&&performance.now()-lastFx>(fm==='happy'?280:fm==='sad'?650:520)){lastFx=performance.now();const h=scr(wp('tripoHead_2'));const e=scr(wp('tripoHead_1'));
  if(fm==='happy')spawn(Math.random()<.5?'✨':'💕',h.x-60+Math.random()*120,h.y-40-Math.random()*30,'up');
  if(fm==='sad')spawn('💧',e.x+(Math.random()<.5?-14:10),e.y+6,'drop');
  if(fm==='angry')spawn('💢',h.x+(Math.random()<.5?-55:40),h.y-45,'pop');if(mood==='scratch'){const p=scr(wp('tripo0_Left_Limb_3'));spawn('💨',p.x-20+Math.random()*30,p.y-6,'up');}}
 R.render(S,cam);}
