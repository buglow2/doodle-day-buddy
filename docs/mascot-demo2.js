import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const W=420,H=420;
const R=new THREE.WebGLRenderer({antialias:true,alpha:true});R.setSize(W,H);R.setPixelRatio(Math.min(2,devicePixelRatio));R.outputColorSpace=THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(R.domElement);
const S=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,W/H,0.01,100);
S.add(new THREE.HemisphereLight(0xffffff,0x8899aa,2.0));const dl=new THREE.DirectionalLight(0xffffff,1.8);dl.position.set(1,2,3);S.add(dl);
window.createImageBitmap=undefined;
const bin=Uint8Array.from(atob(window.GLB64),c=>c.charCodeAt(0)).buffer;
let mixer,acts={},cur=null,model,head,hs=1,acc={};const clock=new THREE.Clock();
function mkAcc(){const g={};const M=(c,o)=>new THREE.MeshStandardMaterial({color:c,roughness:.5,metalness:.1,...(o||{})});
 // units relative to head size hs; built at head local frame then placed
 const glasses=new THREE.Group();for(const s of [-1,1]){const r=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.025,12,32),M(0x222222));r.position.set(s*0.2,0,0);glasses.add(r);const l=new THREE.Mesh(new THREE.CircleGeometry(0.15,32),M(0xaaddff,{transparent:true,opacity:.25}));l.position.set(s*0.2,0,0);glasses.add(l);}
 const br=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.018,0.1,8),M(0x222222));br.rotation.z=Math.PI/2;glasses.add(br);g.glasses=glasses;
 const sun=new THREE.Group();for(const s of [-1,1]){const l=new THREE.Mesh(new THREE.CircleGeometry(0.17,32),M(0x111111,{metalness:.6,roughness:.15}));l.scale.y=0.75;l.position.set(s*0.21,0,0);sun.add(l);const r=new THREE.Mesh(new THREE.TorusGeometry(0.17,0.02,10,32),M(0x111111));r.scale.y=.75;r.position.set(s*0.21,0,0);sun.add(r);}
 const b2=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.025,0.02),M(0x111111));sun.add(b2);g.sun=sun;
 const mask=new THREE.Group();const mb=new THREE.Mesh(new THREE.SphereGeometry(0.5,32,20),M(0xf5f7fa,{roughness:.9}));mb.scale.set(0.62,0.36,0.3);mask.add(mb);for(const y of [-0.06,0.06]){const ln=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.008,0.02),M(0xd7dde5));ln.position.set(0,y,0.15);mask.add(ln);}g.mask=mask;
 const beanie=new THREE.Group();const cap=new THREE.Mesh(new THREE.SphereGeometry(0.56,32,16,0,Math.PI*2,0,Math.PI*0.5),M(0xe05a7a,{roughness:.95}));beanie.add(cap);const rim=new THREE.Mesh(new THREE.TorusGeometry(0.54,0.08,12,40),M(0xf3d36b,{roughness:.95}));rim.rotation.x=Math.PI/2;beanie.add(rim);const pom=new THREE.Mesh(new THREE.SphereGeometry(0.13,16,12),M(0xffffff,{roughness:1}));pom.position.y=0.58;beanie.add(pom);g.beanie=beanie;
 return g;}
new GLTFLoader().parse(bin,'',g=>{try{model=g.scene;S.add(model);model.traverse(o=>{if(o.isMesh)o.frustumCulled=false;if(o.isBone&&/Head$/.test(o.name))head=o;});
 mixer=new THREE.AnimationMixer(model);g.animations.forEach(a=>acts[a.name]=mixer.clipAction(a));
 model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model,true);const c=box.getCenter(new THREE.Vector3()),sz=box.getSize(new THREE.Vector3());
 model.position.x-=c.x;model.position.z-=c.z;model.position.y-=box.min.y;
 const d=sz.y*2.4;cam.position.set(d*0.35,sz.y*0.6,d);cam.lookAt(0,sz.y*0.5,0);
 const top=model.getObjectByName('mixamorigHeadTop_End');model.updateMatrixWorld(true);
 const hp=head.getWorldPosition(new THREE.Vector3()),tp=top?top.getWorldPosition(new THREE.Vector3()):hp.clone().add(new THREE.Vector3(0,sz.y*0.25,0));hs=hp.distanceTo(tp);
 // head bone world scale compensation
 const ws=head.getWorldScale(new THREE.Vector3()).x;window.__info={hs,ws,anim:Object.keys(acts).length,sz:[sz.x,sz.y,sz.z].map(v=>v.toFixed(2))};
 acc=mkAcc();const K=sz.y;hs=K;const P=window.ACCP||{glasses:[0,0.13,0.23,0.36],sun:[0,0.13,0.23,0.36],mask:[0,0.035,0.215,0.52],beanie:[0,0.22,-0.01,0.38]};
 for(const k in acc){const o=acc[k];const p=P[k];o.position.set(hp.x+p[0]*K,hp.y+p[1]*K,hp.z+p[2]*K);o.scale.setScalar(p[3]*K);o.visible=false;S.add(o);o.updateMatrixWorld(true);head.attach(o);}
 document.getElementById('info').textContent='동작 '+Object.keys(acts).length+'개 · 면 5,969 · '+JSON.stringify(window.__info)+' top:'+(!!top);
 const sel=document.getElementById('anim');Object.keys(acts).forEach(n=>{const op=document.createElement('option');op.value=n;op.textContent=n+' ('+acts[n].getClip().duration.toFixed(1)+'s)';sel.appendChild(op);});
 sel.onchange=()=>play(sel.value);if(window.AUTOACC)window.AUTOACC.forEach(k=>toggle(k,true));play(window.AUTOANIM||'wait');
 loop();}catch(e){document.getElementById('info').textContent='ERR '+e.message}},e=>{document.getElementById('info').textContent='LOAD ERR '+(e&&e.message)});
function play(n){const a=acts[n];if(!a)return;if(cur&&cur!==a){a.reset().play();cur.crossFadeTo(a,0.35,false);}else a.reset().play();cur=a;document.getElementById('anim').value=n;}
window.toggle=(k,v)=>{const o=acc[k];if(!o)return;o.visible=v===undefined?!o.visible:v;if(k==='sun'&&o.visible&&acc.glasses)acc.glasses.visible=false;if(k==='glasses'&&o.visible&&acc.sun)acc.sun.visible=false;};
function loop(){requestAnimationFrame(loop);mixer.update(Math.min(0.05,clock.getDelta()));R.render(S,cam);}
