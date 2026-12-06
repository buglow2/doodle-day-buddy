import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
const W=420,H=420;
const R=new THREE.WebGLRenderer({antialias:true,alpha:true});R.setSize(W,H);R.setPixelRatio(Math.min(2,devicePixelRatio));R.outputColorSpace=THREE.SRGBColorSpace;
document.getElementById('stage').appendChild(R.domElement);
const S=new THREE.Scene();const cam=new THREE.PerspectiveCamera(30,W/H,0.01,100);
S.add(new THREE.HemisphereLight(0xffffff,0x8899aa,2.0));const dl=new THREE.DirectionalLight(0xffffff,1.8);dl.position.set(1,2,3);S.add(dl);
window.createImageBitmap=undefined;
const bin=Uint8Array.from(atob(window.GLB64),c=>c.charCodeAt(0)).buffer;

function cvTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');draw(x,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function plane(tex,w,h){const m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,opacity:0});const p=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);p.renderOrder=5;return p;}
function sprite(ch,sz){const t=cvTex(128,128,(x)=>{x.font='100px serif';x.textAlign='center';x.textBaseline='middle';x.fillText(ch,64,70);});const m=new THREE.SpriteMaterial({map:t,transparent:true,opacity:0,depthTest:false});const s=new THREE.Sprite(m);s.scale.set(sz,sz,sz);s.renderOrder=6;return s;}
function brow(ang,col){return cvTex(256,64,(x,w,h)=>{x.strokeStyle=col;x.lineWidth=16;x.lineCap='round';for(const s of [-1,1]){const cx=w/2+s*62,cy=h/2;const dy=s*ang*20;x.beginPath();x.moveTo(cx-32,cy-dy);x.quadraticCurveTo(cx,cy-dy*0.2-6,cx+32,cy+dy);x.stroke();}});}
function blushT(){return cvTex(256,64,(x,w,h)=>{for(const s of [-1,1]){const g=x.createRadialGradient(w/2+s*80,h/2,4,w/2+s*80,h/2,30);g.addColorStop(0,'rgba(255,90,120,.85)');g.addColorStop(1,'rgba(255,90,120,0)');x.fillStyle=g;x.beginPath();x.ellipse(w/2+s*80,h/2,34,20,0,0,7);x.fill();}});}
const FC=Object.assign({by:0.178,bz:0.236,cy:0.085,cz:0.235,ex:0.082,ty:0.1,tz:0.25,bs:0.9,top:0.3},window.FACE||{});

function brow1(ang,col,side){return cvTex(128,64,(x,w,h)=>{x.strokeStyle=col;x.lineWidth=19;x.lineCap="round";const cy=h/2;const dy=-side*ang*20;x.beginPath();x.moveTo(w/2-40,cy-dy);x.quadraticCurveTo(w/2,cy-dy*0.2-6,w/2+40,cy+dy);x.stroke();});}
function onFace(o,x,y,zFallback,K,off){const r=window.SURF&&window.SURF(x,y);if(r){o.position.copy(r.p).addScaledVector(r.n,(off||0.012)*K);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),r.n);}else o.position.set(x*K,y*K,zFallback*K);o.material.depthTest=true;o.material.polygonOffset=true;o.material.polygonOffsetFactor=-4;return o;}
function browPair(ang,col,K){const g=new THREE.Group();for(const sd of [-1,1]){const ey=FC.eyes?(sd<0?FC.eyes.L:FC.eyes.R):null;const p=plane(brow1(ang,col,sd),0.12*K*FC.bs,0.06*K*FC.bs);onFace(p,ey?ey.x:sd*FC.ex,FC.by,FC.bz,K,0.022);g.add(p);}return g;}
function blush1(){return cvTex(128,64,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,4,w/2,h/2,30);g.addColorStop(0,'rgba(255,90,120,.85)');g.addColorStop(1,'rgba(255,90,120,0)');x.fillStyle=g;x.beginPath();x.ellipse(w/2,h/2,34,20,0,0,7);x.fill();});}
function blushPair(K,red){const g=new THREE.Group();for(const sd of [-1,1]){const p=plane(blush1(),0.12*K*FC.bs,0.06*K*FC.bs);if(red)p.material.color=new THREE.Color(1,0.3,0.25);{const ey=FC.eyes?(sd<0?FC.eyes.L:FC.eyes.R):null;onFace(p,ey?ey.x*1.2:sd*FC.ex*1.15,FC.cy,FC.cz,K);}g.add(p);}return g;}
function mkExpr(K){const E={};const mk=()=>new THREE.Group();
 const ang=mk();ang.add(browPair(1,'#3a1d12',K));const v=sprite('💢',0.1*K);v.position.set(0.15*K,FC.top*K,0.12*K);ang.add(v);ang.add(blushPair(K,true));ang.userData.pulse=v;E.angry=ang;
 const sad=mk();sad.add(browPair(-1,'#4a2a1a',K));const tears=[];for(const sx of [-1,1])for(let i=0;i<2;i++){const t=sprite('💧',0.05*K);t.userData={sx,ph:i*0.5};sad.add(t);tears.push(t);}sad.userData.tears=tears;const TZ={};for(const sx of [-1,1])for(let i=0;i<=12;i++){const yy=FC.ty-i*0.01;const ey=FC.eyes?(sx<0?FC.eyes.L:FC.eyes.R):null;const r=window.SURF&&window.SURF(ey?ey.x:sx*FC.ex,yy);TZ[sx+':'+i]=r?r.p.z/K+0.015:FC.tz;}sad.userData.TZ=TZ;const gl=sprite('💦',0.08*K);gl.position.set(-0.17*K,FC.top*K,0.1*K);sad.add(gl);E.sad=sad;
 const hap=mk();hap.add(blushPair(K,false));const hs=[];for(let i=0;i<3;i++){const h=sprite(i%2?'✨':'💕',0.07*K);h.userData={ph:i/3};hap.add(h);hs.push(h);}hap.userData.fl=hs;E.happy=hap;
 const dz=mk();dz.add(browPair(-0.6,'#4a2a1a',K));const st=[];for(let i=0;i<3;i++){const t=sprite(i%2?'💫':'⭐',0.07*K);t.userData={ph:i/3};dz.add(t);st.push(t);}dz.userData.st=st;E.dizzy=dz;
 const ef=mk();ef.add(browPair(0.6,'#3a1d12',K));const sw=[];for(let i=0;i<3;i++){const t=sprite('💦',0.06*K);t.userData={ph:i/3,sx:i%2?1:-1};ef.add(t);sw.push(t);}ef.userData.sw=sw;E.effort=ef;
 const gm=mk();gm.add(browPair(-1,'#4a2a1a',K));const cl=sprite('🌧️',0.13*K);cl.position.set(0,(FC.top+0.08)*K,0.02*K);gm.add(cl);gm.userData.cloud=cl;E.gloom=gm;
 const sc=mk();sc.add(browPair(-1.2,'#4a2a1a',K));const sw2=[];for(let i=0;i<3;i++){const t=sprite('💦',0.06*K);t.userData={ph:i/3,sx:i%2?1:-1};sc.add(t);sw2.push(t);}sc.userData.sw=sw2;E.scared=sc;
 const sm=mk();sm.add(browPair(0.25,'#3a1d12',K));sm.add(blushPair(K,false));const sp=sprite('😎',0.09*K);sp.position.set(0.17*K,(FC.top-0.02)*K,0.12*K);sm.add(sp);const tw=sprite('✨',0.06*K);tw.position.set(-0.16*K,(FC.top-0.05)*K,0.14*K);sm.add(tw);sm.userData.tw=tw;E.smug=sm;
 return E;}
const EXPR_OF={defeat_02:'gloom',depressed:'gloom',flee_01:'scared',afraid:'scared',fire:'effort',cheer:'happy',jump:'happy',flip:'happy',dribble:'happy',crossover_dribble:'happy',dance_04:'happy',dance_06:'happy',swagger:'smug',complain_01:'angry',cry:'sad',fall:'dizzy',basketball_shot:'happy',play_video_game:'happy',dance_01:'happy','press-up':'effort',angry_01:'angry',angry_02:'angry',angry_03:'angry',box_01:'angry',box_02:'angry',box_03:'angry',defeat_03:'sad',swim:'',clap:'happy',dance_02:'happy',dance_03:'happy',dance_05:'happy',agree:'happy'};
let EX={},exTarget={},K0=1;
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
 mixer=new THREE.AnimationMixer(model);g.animations.forEach(a=>acts[a.name.replace(/\.\d+$/,'')]=mixer.clipAction(a));
 model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model,true);const c=box.getCenter(new THREE.Vector3()),sz=box.getSize(new THREE.Vector3());
 model.position.x-=c.x;model.position.z-=c.z;model.position.y-=box.min.y;
 const d=sz.y*2.4;cam.position.set(d*0.35,sz.y*0.6,d);cam.lookAt(0,sz.y*0.5,0);
 const top=model.getObjectByName('mixamorigHeadTop_End');model.updateMatrixWorld(true);
 const hp=head.getWorldPosition(new THREE.Vector3()),tp=top?top.getWorldPosition(new THREE.Vector3()):hp.clone().add(new THREE.Vector3(0,sz.y*0.25,0));hs=hp.distanceTo(tp);
 // head bone world scale compensation
 const ws=head.getWorldScale(new THREE.Vector3()).x;window.__info={hs,ws,anim:Object.keys(acts).length,sz:[sz.x,sz.y,sz.z].map(v=>v.toFixed(2))};
 acc=mkAcc();const K=sz.y;hs=K;const P=window.ACCP||{glasses:[0,0.13,0.23,0.36],sun:[0,0.13,0.23,0.36],mask:[0,0.035,0.215,0.52],beanie:[0,0.22,-0.01,0.38],...(window.ACCP2||{})};
 {const rc=new THREE.Raycaster();const meshes=[];model.traverse(o=>{if(o.isMesh)meshes.push(o)});
  const hit=(x,y)=>{rc.set(new THREE.Vector3(hp.x+x*K,hp.y+y*K,hp.z+5*K),new THREE.Vector3(0,0,-1));const h=rc.intersectObjects(meshes,false)[0];return h?h.point.clone():null;};
  window.__faceZ=y=>{const p=hit(0,y);return p?(p.z-hp.z)/K:null;};
  window.SURF=(x,y)=>{const p=hit(x,y);if(!p)return null;const d=0.01;const a=hit(x+d,y),b=hit(x-d,y),c=hit(x,y+d),e=hit(x,y-d);let n=new THREE.Vector3(0,0,1);if(a&&b&&c&&e){const tx=a.sub(b),ty=c.sub(e);n=new THREE.Vector3().crossVectors(tx,ty).normalize();if(n.z<0)n.negate();}return{p:p.sub(hp),n};};}
 if(!window.NOAUTO){try{const N=256,x0=hp.x-0.32*K,x1=hp.x+0.32*K,y0=hp.y-0.12*K,y1=hp.y+0.52*K;const ocx=(x0+x1)/2,ocy=(y0+y1)/2;const oc=new THREE.OrthographicCamera(x0-ocx,x1-ocx,y1-ocy,y0-ocy,0.001,20*K);oc.position.set(ocx,ocy,hp.z+5*K);oc.lookAt(ocx,ocy,hp.z);oc.updateProjectionMatrix();
  const rt=new THREE.WebGLRenderTarget(N,N);const bg=S.background;R.setRenderTarget(rt);R.setClearColor(0xffffff,1);R.clear();R.render(S,oc);const px=new Uint8Array(N*N*4);R.readRenderTargetPixels(rt,0,0,N,N,px);R.setRenderTarget(null);R.setClearColor(0x000000,0);rt.dispose();
  if(window.DBGS){const c=document.createElement('canvas');c.width=N;c.height=N;const x=c.getContext('2d');const im=x.createImageData(N,N);for(let yy=0;yy<N;yy++)for(let xx=0;xx<N;xx++){const si=((N-1-yy)*N+xx)*4,di=(yy*N+xx)*4;for(let q=0;q<4;q++)im.data[di+q]=px[si+q];}x.putImageData(im,0,0);c.style.cssText='position:fixed;left:0;top:60px;border:1px solid red;width:256px';document.body.appendChild(c);}
  const detect=TH=>{  const dark=new Uint8Array(N*N);for(let i=0;i<N*N;i++){const r=px[i*4],g=px[i*4+1],b=px[i*4+2];const l=0.3*r+0.59*g+0.11*b;dark[i]=l<TH?1:0;}
  const seen=new Uint8Array(N*N),comps=[];for(let i=0;i<N*N;i++){if(!dark[i]||seen[i])continue;let st=[i],n=0,sx=0,sy=0,mnx=N,mxx=0,mny=N,mxy=0;seen[i]=1;while(st.length){const j=st.pop();const x=j%N,y=(j/N)|0;n++;sx+=x;sy+=y;if(x<mnx)mnx=x;if(x>mxx)mxx=x;if(y<mny)mny=y;if(y>mxy)mxy=y;for(const d of [1,-1,N,-N]){const k=j+d;if(k>=0&&k<N*N&&dark[k]&&!seen[k]&&Math.abs((k%N)-x)<=1){seen[k]=1;st.push(k);}}}if(n>12)comps.push({n,cx:sx/n,cy:sy/n,mnx,mxx,mny,mxy});}
  const cxp=N*(hp.x-x0)/(x1-x0);const pxK=N/(x1-x0)*K;const cyp=N*(hp.y-y0)/(y1-y0);const side=s=>comps.filter(c=>{const w=c.mxx-c.mnx+1,h=c.mxy-c.mny+1;return (s<0?c.cx<cxp-pxK*0.02:c.cx>cxp+pxK*0.02)&&Math.abs(c.cx-cxp)<pxK*0.22&&c.cy>cyp-pxK*0.02&&c.cy<cyp+pxK*0.34&&w/h>0.45&&w/h<2.2&&c.n>20&&w<pxK*0.16;}).sort((a,b)=>b.n-a.n)[0];const L=side(-1),Rr2=side(1);if(window.DBGS)window.__comps=comps.filter(c=>Math.abs(c.cx-cxp)<pxK*0.3).sort((a,b)=>b.n-a.n).slice(0,8).map(c=>[Math.round(c.cx-cxp),Math.round(c.cy-cyp),c.mxx-c.mnx+1,c.mxy-c.mny+1,c.n].join('/')).join(' ')+' pxK='+Math.round(pxK);
  const toW=(pxX,pxY)=>[(x0+(pxX/N)*(x1-x0)-hp.x)/K,(y0+(pxY/N)*(y1-y0)-hp.y)/K];
  return [L,Rr2];};
  let L=null,Rr2=null;for(const TH of (window.DTH?[window.DTH]:[30,40,25,50,20,60])){const r=detect(TH);if(r[0]&&r[1]&&Math.abs(r[0].cy-r[1].cy)<N*0.05&&Math.abs(r[0].n-r[1].n)<Math.max(r[0].n,r[1].n)*0.6){L=r[0];Rr2=r[1];window.__th=TH;break;}}
  const toW=(pxX,pxY)=>[(x0+(pxX/N)*(x1-x0)-hp.x)/K,(y0+(pxY/N)*(y1-y0)-hp.y)/K];
  if(L&&Rr2){const e=c=>{const [cx,cy]=toW(c.cx,c.cy);const [ax,ay]=toW(c.mnx,c.mny),[bx,by]=toW(c.mxx+1,c.mxy+1);return{x:cx,y:cy,w:bx-ax,h:by-ay,top:by,bot:ay};};FC.eyes={L:e(L),R:e(Rr2)};const E2=FC.eyes;const eh=(E2.L.h+E2.R.h)/2,ew=(E2.L.w+E2.R.w)/2;FC.ex=(Math.abs(E2.L.x)+Math.abs(E2.R.x))/2;FC.by=(E2.L.top+E2.R.top)/2+eh*0.38;FC.ty=(E2.L.bot+E2.R.bot)/2-eh*0.15;FC.bs=Math.max(0.85,ew*1.25/0.12);FC.cy=(E2.L.bot+E2.R.bot)/2-eh*0.35;window.__eyes=JSON.stringify(E2);}}catch(err){window.__eyes='ERR '+err.message;}}
 EX=mkExpr(K);K0=K;for(const k in EX){const o=EX[k];o.position.set(hp.x,hp.y,hp.z);S.add(o);o.updateMatrixWorld(true);head.attach(o);exTarget[k]=0;}
 for(const k in acc){const o=acc[k];const p=P[k];o.position.set(hp.x+p[0]*K,hp.y+p[1]*K,hp.z+p[2]*K);o.scale.setScalar(p[3]*K);o.visible=false;S.add(o);o.updateMatrixWorld(true);head.attach(o);}
 document.getElementById('info').textContent='동작 '+Object.keys(acts).length+'개 · 소품·표정은 머리뼈에 붙어 같이 움직여요'+(window.DBG?(' hpy='+(hp.y/K).toFixed(3)+' hpz='+(hp.z/K).toFixed(3)+' faceZ='+JSON.stringify(window.__fz)):'');
 const sel=document.getElementById('anim');Object.keys(acts).forEach(n=>{const op=document.createElement('option');op.value=n;op.textContent=n+' ('+acts[n].getClip().duration.toFixed(1)+'s)';sel.appendChild(op);});
 sel.onchange=()=>play(sel.value);if(window.AUTOACC)window.AUTOACC.forEach(k=>toggle(k,true));play(window.AUTOANIM&&acts[window.AUTOANIM]?window.AUTOANIM:(acts.wait?'wait':Object.keys(acts)[0]));
 loop();}catch(e){document.getElementById('info').textContent='ERR '+e.message}},e=>{document.getElementById('info').textContent='LOAD ERR '+(e&&e.message)});
function play(n){const a=acts[n];if(!a)return;if(cur&&cur!==a){a.reset().play();cur.crossFadeTo(a,0.35,false);}else a.reset().play();cur=a;document.getElementById('anim').value=n;const e=window.EXPR_OFF?'':(window.FORCEEXPR||EXPR_OF[n]||'');for(const k in exTarget){const o=EX[k];if(o){o.userData.from=o.userData.v||0;}exTarget[k]=k===e?1:0;}window.__exT0=performance.now();document.getElementById('ex').textContent=e?({angry:'😠 화난 표정',sad:'😢 슬픈 표정',happy:'😊 기쁜 표정',dizzy:'😵 어질어질',effort:'💪 힘주는 표정',gloom:'🌧 우울',scared:'😨 겁먹음',smug:'😎 으쓱'})[e]+' 장착':'표정 없음';}
window.toggle=(k,v)=>{const o=acc[k];if(!o)return;o.visible=v===undefined?!o.visible:v;if(k==='sun'&&o.visible&&acc.glasses)acc.glasses.visible=false;if(k==='glasses'&&o.visible&&acc.sun)acc.sun.visible=false;};
function setOp(o,v){o.traverse(c=>{if(c.material){c.material.opacity=v*(c.userData.op??1);c.visible=v>0.01;}});}
function loop(){requestAnimationFrame(loop);const dt=Math.min(0.05,clock.getDelta());mixer.update(dt);const T=performance.now()/1000;
 for(const k in EX){const o=EX[k];{const f=Math.min(1,(performance.now()-(window.__exT0||0))/300);o.userData.v=(o.userData.from||0)+((exTarget[k]||0)-(o.userData.from||0))*f;}setOp(o,o.userData.v);
  if(window.DBGS&&!window.__dbgDone){window.__dbgDone=1;document.getElementById('info').textContent+=' COMPS '+window.__comps+' EYES '+window.__eyes+' FC '+JSON.stringify({ex:FC.ex,by:FC.by,ty:FC.ty,bs:FC.bs});const pts=[];[-1,1].forEach(sd=>{const r=window.SURF(sd*FC.ex,FC.by);pts.push(r?[r.p.x/K0,r.p.y/K0,r.p.z/K0,r.n.z].map(v=>v.toFixed(3)).join(','):'none');});document.getElementById('info').textContent+=' SURF '+pts.join(' | ');}
  if(k==='angry'){const p=o.userData.pulse;const s=0.1*K0*(1+Math.max(0,Math.sin(T*8))*0.35);p.scale.set(s,s,s);}
  if(k==='dizzy'){o.userData.st.forEach((t,i)=>{const a=T*3+i*2.09;t.position.set(Math.cos(a)*0.16*K0,(FC.top+0.02)*K0+Math.sin(a*2)*0.01*K0,Math.sin(a)*0.16*K0);});}
  if(k==='gloom'){const c=o.userData.cloud;c.position.x=Math.sin(T*1.2)*0.03*K0;}
  if(k==='scared'){o.userData.sw.forEach(t=>{const f=((T*1.3+t.userData.ph)%1);t.position.set(t.userData.sx*(0.17+f*0.08)*K0,(FC.top-0.02+f*0.04)*K0,0.12*K0);t.material.opacity=o.userData.v*(1-f);});}
  if(k==='smug'){const t=o.userData.tw;const s2=0.06*K0*(0.7+Math.abs(Math.sin(T*3))*0.6);t.scale.set(s2,s2,s2);}
  if(k==='effort'){o.userData.sw.forEach(t=>{const f=((T*0.9+t.userData.ph)%1);t.position.set(t.userData.sx*(0.17+f*0.08)*K0,(FC.top-0.04+f*0.04)*K0,0.12*K0);t.material.opacity=o.userData.v*(1-f);});}
  if(k==='sad'){o.userData.tears.forEach(t=>{const f=((T*0.7+t.userData.ph)%1);const yy=FC.ty-f*0.12;const zz=o.userData.TZ[t.userData.sx+':'+Math.min(12,Math.round(f*12))];const ey=FC.eyes?(t.userData.sx<0?FC.eyes.L:FC.eyes.R):null;t.position.set((ey?ey.x:t.userData.sx*FC.ex)*K0,yy*K0,zz*K0);t.material.opacity=o.userData.v*(f<0.85?1:(1-f)/0.15);});}
  if(k==='happy'){o.userData.fl.forEach((h,i)=>{const f=((T*0.45+h.userData.ph)%1);const a=i*2.1+T*0.6;h.position.set(Math.cos(a)*0.2*K0,(0.18+f*0.25)*K0,0.1*K0+Math.sin(a)*0.05*K0);h.material.opacity=o.userData.v*(f<0.7?1:(1-f)/0.3);});}}
 R.render(S,cam);}
