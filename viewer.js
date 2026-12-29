import * as T from './three.js';
import {buildSuit} from './armor.js?v=3';

const el=id=>document.getElementById(id);
const canvas=el('scene'),scale=el('scale'),status=el('status');
const views=[...document.querySelectorAll('nav button')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
const {sin,exp}=Math;
const aim=new T.Vector2(),eyes=aim.clone(),neck=aim.clone(),body=aim.clone(),arms=aim.clone(),hips=aim.clone(),gear=aim.clone();
const damp=(v,target,k,dt)=>v.lerp(target,1-exp(-dt*k));
let zoom=0,goal=0,tracking=true,touch=matchMedia('(pointer: coarse)').matches;
let homeX=570,homeY=-1080;
let idle=false,needsFrame=true;
let w=0,h=0,renderer,rig,cam,scene,then=0,elapsed=0,raf;
const fingers=new Map();
function setZoom(z){
  goal=clamp(z,0,2);
  scale.value=goal;
  views.forEach((b,i)=>b.setAttribute('aria-pressed',Math.round(goal)===i));
  document.body.classList.toggle('close',goal>.42)
}
function point(x,y){
  if(!tracking)return;
  // Accelerate a little near center but keep turning all the way to the edge.
  const u=clamp(2*x/w-1,-1,1);
  aim.set(u*(1.23-.23*u*u),clamp(1-2*y/h,-1,1))
}
function track(){
  tracking=!tracking;
  el('track').setAttribute('aria-pressed',tracking);
  el('track').querySelector('span').textContent=tracking?'Tracking':'Paused';
  if(!tracking)aim.set(0,0);needsFrame=true;
  el('hint').textContent=tracking?(touch?'Drag to track':'Move cursor to track'):'Tracking paused';
}
function distance(){
  const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)
}
function controls(){
  if(touch)el('hint').textContent='Drag to track';
  window.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'&&!fingers.has(e.pointerId))return;
    if(fingers.size===2&&fingers.has(e.pointerId)){
      const prev=distance();fingers.set(e.pointerId,e);
      setZoom(goal+Math.log(Math.max(distance(),1)/Math.max(prev,1)));return
    }
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,e);
    if(e.pointerType==='mouse'||e.target===canvas||canvas.hasPointerCapture(e.pointerId))point(e.clientX,e.clientY)
  });
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);
    if(fingers.size===1)point(e.clientX,e.clientY)
  };
  canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId)};
  document.documentElement.onpointerleave=e=>{if(e.pointerType==='mouse')aim.set(0,0)};
  window.onblur=()=>{fingers.clear();aim.set(0,0)};
  canvas.onwheel=e=>{e.preventDefault();setZoom(goal-clamp(e.deltaY*(e.deltaMode?.045:.0016),-.25,.25))};
  views.forEach((b,i)=>b.onclick=()=>setZoom(i));
  scale.oninput=()=>setZoom(+scale.value);
  el('plus').onclick=()=>setZoom(goal+.25);
  el('minus').onclick=()=>setZoom(goal-.25);
  el('track').onclick=track;
  const fs=el('fullscreen');
  fs.hidden=!document.fullscreenEnabled;
  fs.onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{fs.hidden=true}
  };
  document.onfullscreenchange=()=>{
    fs.setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');
    fs.querySelector('path').setAttribute('d',document.fullscreenElement?'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6':'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')
  };
  window.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.target===scale)return;
    const k=e.key.toLowerCase();
    if(['1','2','3'].includes(k))setZoom(+k-1);
    if(k==='f'&&!fs.hidden)fs.click();
    if(k==='t')track();
    if(k==='+'||k==='=')setZoom(goal+.25);
    if(k==='-')setZoom(goal-.25);
    if(k==='0'||k==='home'){aim.set(0,0);setZoom(0)}
    if(k.startsWith('arrow')&&tracking){
      e.preventDefault();
      aim.x=clamp(aim.x+.2*((k==='arrowright')-(k==='arrowleft')),-1,1);
      aim.y=clamp(aim.y+.2*((k==='arrowup')-(k==='arrowdown')),-1,1)
    }
  }
}
function resize(){
  needsFrame=true;w=innerWidth;h=innerHeight;
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio||1,1.22),2.25,Math.sqrt(3400000/(w*h))));
  renderer.setSize(w,h,false);
}
function frame(){
  const narrow=w<=h||(w<=700&&h>540),wide=w/h>1.3;
  const full=Math.max(1850/(narrow ? clamp(1-217/h,.51,.716) : .89), (narrow?1390:wide?1580:1460)*h/w);
  const torso=Math.max(963,Math.min(1370,1050*h/w));
  const helmet=Math.max(460,435*h/w);
  const a=zoom<=1?full:torso,b=zoom<=1?torso:helmet,t=zoom<=1?zoom:zoom-1;
  const height=a*Math.pow(b/a,t),unit=h/height;
  const center=narrow?620:558;
  const cy=zoom<=1?lerp(1080+(narrow?42:0),center,t):lerp(center,narrow?392:331,t);
  const cx=570+(narrow?10:0)*(1-Math.min(1,zoom))-(wide?Math.max(0,Math.min(w*.044,(w-1.2*h)*.18)):0)*Math.max(0,1-zoom)/unit;
  homeX=cx;homeY=-cy;cam.position.set(cx,-cy,3500);
  cam.left=-w/(2*unit);cam.right=-cam.left;cam.top=height/2;cam.bottom=-cam.top;
  cam.updateProjectionMatrix();
  const floor=el('floor');
  floor.style.cssText='width:'+1440*unit+'px;height:'+182*unit+'px;left:'+(w*.5+(570-cx)*unit)+'px;top:'+(h*.5+(1966-cy)*unit)+'px'
}
function pose(){
  const {pelvis,waist,thorax,head,shield,rifle}=rig;
  const breath=sin(elapsed*1.45),lift=sin(elapsed*1.45-.5);
  const x=body.x,y=body.y,shift=32*hips.x;
  // Bend the thighs about the stationary knees to transfer weight between feet.
  pelvis.position.x=shift;
  pelvis.position.y=157-9*hips.x**2+6*hips.y;
  pelvis.rotation.set(-hips.y*.029,hips.x*.083,-hips.x*.029,'YXZ');
  waist.rotation.set(-y*.063,x*.163,-x*.064,'YXZ');
  thorax.rotation.set(-y*.079+breath*.008,x*.211,-x*.062,'YXZ');
  thorax.position.y=135+breath*4+9*y;
  // The eyes lead the turn. Stabilize the helmet against the body bank.
  head.rotation.set(-neck.y*.135+lift*.013,neck.x*.18-x*.087,x*.105-neck.x*.013,'YXZ');
  rig.optics.forEach(fn=>fn(eyes.x,eyes.y,1.15+.13*breath));
  const lag=x-arms.x;
  for(const s of [-1,1]){
    const shoulder=rig['arm'+s],elbow=rig['elbow'+s];
    const side=s*arms.x;
    rig['thigh'+s].rotation.set(-s*hips.x*.034,hips.x*.048,-shift/313);
    // Drop the far shoulder, raise and advance the near one. The upper arm
    // counter-rotates so the forearm and the carried load can swing freely.
    shoulder.position.set(s*(218+9*arms.x**2),175-17*side+9*arms.y,-side*21);
    shoulder.rotation.set(.095*side-.12*arms.y,-.145*arms.x,
      .128*arms.x+s*(.07*arms.y+.035*arms.x**2+.012*lift)-.058*lag-s*.103*Math.max(0,side),'YXZ');
    elbow.rotation.set(-.135*arms.y-.072*side,-.05*arms.x,
      .07*arms.x-s*.05*arms.y-.05*lag,'YXZ');
  }
  // Compensate at the wrists on diagonal turns to keep the equipment in frame.
  shield.rotation.set(.08*gear.y,-.165*gear.x,-.108*gear.x+.075*Math.max(0,gear.x)-.035*gear.y-.094*gear.x*gear.y);
  rifle.rotation.set(-.065*gear.y,-.085*gear.x,-.12*gear.x+.13*Math.min(0,gear.x)+.033*gear.y-.167*gear.x*gear.y);
  // Leave the floor fixed at full length. Follow the helmet in tight views.
  const close=T.MathUtils.smoothstep(zoom,.75,2);
  cam.position.x=homeX+close*(115*x+22*neck.x);
  cam.position.y=homeY+close*(27*y-26*x*x);
}
function animate(time){
  const dt=clamp((time-then)/1000,0,.25); then=time;
  if(!reduced.matches&&tracking)elapsed+=dt;
  const previous=zoom;
  zoom=lerp(zoom,goal,reduced.matches?1:1-exp(-8*dt));
  if(Math.abs(zoom-goal)<.0005)zoom=goal;
  if(previous!==zoom)frame();
  damp(eyes,aim,23,dt);damp(neck,aim,14,dt);damp(body,aim,8,dt);
  damp(hips,aim,5.8,dt);damp(arms,aim,5,dt);damp(gear,aim,3.9,dt);
  pose();
  // A paused or reduced-motion view can keep its last frame when settled.
  const settled=(!tracking||reduced.matches)&&zoom===goal&&gear.distanceToSquared(aim)<1e-7;
  if(!idle||!settled||needsFrame||previous!==zoom)renderer.render(scene,cam);
  idle=settled;needsFrame=false;
  raf=requestAnimationFrame(animate)
}
async function init(){
  const options={alpha:true,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',options);
  if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,...options});
  scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  const atlas=await new T.TextureLoader().loadAsync('./livery.webp');
  atlas.colorSpace=T.SRGBColorSpace;if(gl)atlas.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  rig=buildSuit(atlas);
  if(!gl){
    const {softwareRenderer}=await import('./software.js');
    renderer=softwareRenderer(canvas,atlas,rig)
  }
  const light=new T.DirectionalLight(0xfff7ee,2.6);light.position.set(4,6,4);
  scene.add(rig.base,light,new T.HemisphereLight(0xe7edff,0xe09725,1.15));
  resize();frame();controls();window.onresize=()=>{resize();frame()};
  status.hidden=true;
  animate(performance.now());
  document.onvisibilitychange=()=>{
    cancelAnimationFrame(raf);
    if(!document.hidden){then=performance.now();raf=requestAnimationFrame(animate)}
  }
}
init().catch(error=>{
  console.error(error);
  document.body.classList.add('fallback');
  status.textContent='Unable to load the model. Reload to retry.';
  status.hidden=false
});
