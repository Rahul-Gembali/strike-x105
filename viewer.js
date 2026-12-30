import * as T from './three.js';
import {buildSuit} from './armor.js?v=7';

const el=id=>document.getElementById(id);
const canvas=el('scene'),scale=el('scale'),status=el('status');
const views=[...document.querySelectorAll('nav button')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
const {sin,exp}=Math;
const aim=new T.Vector2(),eyes=aim.clone(),body=aim.clone(),gear=aim.clone();
const damp=(v,target,k,dt)=>v.lerp(target,1-exp(-dt*k));
let zoom=0,goal=0,tracking=true,touch=matchMedia('(pointer: coarse)').matches;
let homeX=570,homeY=-1080;
let idle=false,needsFrame=true;
let w=0,h=0,renderer,rig,cam,scene,then=0,elapsed=0,raf;
const fingers=new Map();
let stageCenter=.5,aimHeight=.5;
let angle=0,turn=0,unit=1;
const orbit=el('orbit');
function faceDirection(degrees){
  const d=clamp(degrees,-90,90);
  turn=d*Math.PI/180;
  orbit.value=d;
  orbit.setAttribute('aria-valuetext',d===0?'Front':Math.abs(d)+' degrees '+(d<0?'left':'right'));
  document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.angle===d));
  orbit.title=orbit.getAttribute('aria-valuetext');
  aim.set(0,0);needsFrame=true;
}
function equipment(){
  const visible=!rig.rifle.visible;
  rig.rifle.visible=rig.shield.visible=visible;
  el('gear').setAttribute('aria-pressed',visible);
  el('gear').title=visible?'Hide rifle and shield (G)':'Show rifle and shield (G)';
  needsFrame=true;
}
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
  aim.set(u*(1.23-.23*u*u),clamp((stageCenter-y)/aimHeight,-1,1))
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
    if(e.target===canvas||canvas.hasPointerCapture(e.pointerId)||
      (e.pointerType==='mouse'&&!e.buttons&&!e.target.closest('.rotate,.zoom,nav,button,input')))point(e.clientX,e.clientY)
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
  el('gear').onclick=equipment;
  document.querySelectorAll('[data-angle]').forEach(b=>b.onclick=()=>faceDirection(+b.dataset.angle));
  orbit.oninput=()=>faceDirection(+orbit.value);
  faceDirection(0);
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
    if(k==='g')equipment();
    if(k==='q'||k==='e'||k==='w')faceDirection(k==='q'?-90:k==='e'?90:0);
    if(e.target===orbit&&k.startsWith('arrow'))return;
    if(k==='+'||k==='=')setZoom(goal+.25);
    if(k==='-')setZoom(goal-.25);
    if(k==='0'||k==='home'){faceDirection(0);setZoom(0)}
    if(k.startsWith('arrow')&&tracking){
      e.preventDefault();
      aim.x=clamp(aim.x+.2*((k==='arrowright')-(k==='arrowleft')),-1,1);
      aim.y=clamp(aim.y+.2*((k==='arrowup')-(k==='arrowdown')),-1,1)
    }
  }
}
function resize(){
  needsFrame=true;w=innerWidth;h=innerHeight;
  // Reserve the actual space occupied by the two mobile control rows.
  const narrow=w<=h||(w<=700&&h>540);
  const top=narrow?document.querySelector('.identity').getBoundingClientRect().bottom+12:0;
  const bottom=narrow?document.querySelector('.rotate').getBoundingClientRect().top-18:h;
  stageCenter=(top+bottom)*.5;
  aimHeight=Math.max(h*.2,(bottom-top)*.5);
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio||1,1.22),2.25,Math.sqrt(3400000/(w*h))));
  renderer.setSize(w,h,false);
}
function frame(){
  const narrow=w<=h||(w<=700&&h>540),wide=w/h>1.3;
  const full=Math.max(narrow?1880*h/(2*aimHeight):1850/.89, (narrow?1430:wide?1580:1460)*h/w);
  const torso=Math.max(963,Math.min(1370,1050*h/w));
  const helmet=Math.max(492,479*h/w);
  const a=zoom<=1?full:torso,b=zoom<=1?torso:helmet,t=zoom<=1?zoom:zoom-1;
  const height=a*Math.pow(b/a,t);unit=h/height;
  const center=narrow?620:558;
  const cy=zoom<=1?lerp(1080+(h*.5-stageCenter)*full/h,center,t):lerp(center,narrow?392:331,t);
  const cx=570+(narrow?10:0)*(1-Math.min(1,zoom))-(wide?Math.max(0,Math.min(w*.044,(w-1.2*h)*.18)):0)*Math.max(0,1-zoom)/unit;
  homeX=cx;homeY=-cy;cam.position.set(cx,-cy,3500);
  cam.left=-w/(2*unit);cam.right=-cam.left;cam.top=height/2;cam.bottom=-cam.top;
  cam.updateProjectionMatrix();
  const floor=el('floor');
  floor.style.cssText='width:'+1440*unit+'px;height:'+182*unit+'px;left:'+(w*.5+(570-cx)*unit)+'px;top:'+(h*.5+(1966-cy)*unit)+'px'
}
// Work in the suit's rest frame, before the turntable rotates it.
// Align the two rigid links independently so the shin doesn't inherit
// the full heel pitch and the thigh continues to point into its socket.
const ankleToKnee=new T.Vector3(),kneeToHip=new T.Vector3(),target=new T.Vector3();
const pivot=new T.Vector3(),delta=new T.Vector3(),knee=new T.Vector3();
const up=new T.Vector3(0,1,0),swing=new T.Group().quaternion.clone(),inverse=swing.clone();
const contacts=document.querySelectorAll('#floor i');
const soles=new Map();
function prepareContacts(){
  for(const s of [-1,1]){
    const foot=rig['foot'+s];
    const mesh=foot.children.find(child=>child.name===foot.name+' armor');
    const verts=mesh.geometry.attributes.position;
    const points=[];
    for(let i=0;i<verts.count;i++)if(verts.getY(i)<-125)
      points.push(new T.Vector3(verts.getX(i),verts.getY(i),verts.getZ(i)));
    soles.set(s,{points,ground:Math.min(...points.map(p=>p.y))})
  }
}
const contactHeight=new T.Vector3();
function stance(s,lateral,forward,y,reach){
  const foot=rig['foot'+s],shin=rig['leg'+s],thigh=rig['thigh'+s];
  const trail=Math.max(0,-s*lateral),upward=Math.max(0,y),crouch=Math.max(0,-y);
  const rise=trail*(.38+.62*upward)+Math.max(0,forward)*(.24+.24*upward);
  const roll=trail*(.068+.105*upward);
  // Roll onto the front inside corner of the unloaded boot. Keep that
  // contact point fixed, including as the boot turns toward the target.
  pivot.set(-s*75,-194,185);
  foot.rotation.set(.255*rise,.16*lateral*(.22+trail),s*roll,'YXZ');
  foot.position.set(s*316,-720,36).add(pivot).sub(delta.copy(pivot).applyQuaternion(foot.quaternion));
  // A small recovery step lets the unloaded foot follow diagonally.
  // Measure sole clearance so the boot stays above the floor while rolling.
  foot.position.x+=lateral*(17+26*trail)*upward;
  foot.position.z+=forward*(16+16*upward);
  const sole=soles.get(s);let lowest=Infinity;
  for(const v of sole.points)lowest=Math.min(lowest,contactHeight.copy(v).applyQuaternion(foot.quaternion).y);
  foot.position.y=-720+sole.ground-lowest+trail*upward*12;
  contacts[s<0?0:1].style.opacity=1-.58*rise;

  // Move each knee toward the pointer and bend forward under load.
  const drive=lateral*(56+20*upward);
  const bend=forward*54+56*crouch+rise*53+reach*18;
  ankleToKnee.set(-113*s,545,-36).normalize();
  target.set(-113*s+drive,545,-36+bend).normalize();
  shin.quaternion.setFromAxisAngle(up,.14*lateral);
  swing.setFromUnitVectors(ankleToKnee.applyQuaternion(shin.quaternion),target);
  shin.quaternion.premultiply(swing);
  knee.copy(thigh.position).applyQuaternion(shin.quaternion).add(foot.position);
  inverse.copy(shin.quaternion).invert();
  shin.quaternion.premultiply(swing.copy(foot.quaternion).invert());

  kneeToHip.set(-68*s,332,0).normalize();
  target.set(135*s,0,0).applyQuaternion(rig.pelvis.quaternion).add(rig.pelvis.position).sub(knee).normalize();
  thigh.quaternion.setFromAxisAngle(up,.18*lateral);
  swing.setFromUnitVectors(kneeToHip.applyQuaternion(thigh.quaternion),target);
  thigh.quaternion.premultiply(swing).premultiply(inverse);
}

function pose(){
  const {base,pelvis,waist,thorax,head,shield,rifle}=rig;
  const profile=Math.abs(sin(angle));
  base.rotation.set(.018*profile,angle,0,'XYZ');
  const breath=sin(elapsed*1.45),lift=sin(elapsed*1.45-.5);
  // One filtered body input drives all load-bearing joints. Taper any
  // further turn away from the camera at the ends of the profile arc.
  const gain=u=>u*angle>0?Math.cos(angle):1;
  const x=body.x*gain(body.x),y=body.y;
  // Resolve screen-space weight transfer along both model axes. Turning
  // stops at the profile limit but leaning continues all the way to the edge.
  const lateral=body.x*Math.cos(angle),forward=body.x*sin(angle);
  const reach=body.x*body.x,shift=lateral*(68+9*Math.max(0,y));
  const gx=gear.x*gain(gear.x),gy=gear.y;
  pelvis.position.set(shift,157-14*reach+7*y-25*Math.max(0,-y),forward*67-6*y);
  pelvis.rotation.set(-y*.032+forward*.048,x*.166,-lateral*.064,'YXZ');
  waist.rotation.set(-y*.06+forward*.045,x*.125,-lateral*.05,'YXZ');
  thorax.rotation.set(-y*.079+breath*.008,x*.166,-x*.053,'YXZ');
  thorax.position.y=135+breath*4+9*y;
  head.position.set(0,280,32);
  head.rotation.set(-y*.119+breath*.007,x*.163,x*.021,'YXZ');
  rig.optics.forEach(fn=>fn(eyes.x,eyes.y,1.1+.1*breath,angle+.62*x));
  for(const s of [-1,1]){
    const side=s*x,shoulder=rig['arm'+s],elbow=rig['elbow'+s];
    stance(s,lateral,forward,y,reach);
    shoulder.position.set(s*(218+9*x*x),163-17*side+9*y,-side*21-52);
    shoulder.rotation.set(.095*side-.12*y,-.145*x,
      .128*x+s*(.07*y+.035*x*x+.012*lift)-s*.103*Math.max(0,side),'YXZ');
    elbow.rotation.set(-.135*y-.072*side-.125*profile*profile,-.05*x,.07*x-s*.05*y,'YXZ');
  }
  shield.position.x=79;
  shield.rotation.set(.08*gy-.10*profile,-.165*gx+.21,-.108*gx+.075*Math.max(0,gx)-.035*gy-.094*gx*gy);
  rifle.rotation.set(-.065*gy-.36*profile,-.085*gx-.21,-.12*gx+.13*Math.min(0,gx)+.033*gy-.167*gx*gy);
  const close=T.MathUtils.smoothstep(zoom,.72,2);
  const sideView=sin(angle);
  cam.position.x=homeX+close*(183*x*Math.cos(angle)+sideView*(65-38*x*x-47*y+90*forward));
  cam.position.y=homeY+close*(28*y-21*x*x);
  el('floor').style.transform='translate(-50%,-50%) translateX('+(sideView*unit*48)+'px) scaleX('+(1-.55*sideView**2)+')';
}
function animate(time){
  const dt=clamp((time-then)/1000,0,.25); then=time;
  if(!reduced.matches&&tracking)elapsed+=dt;
  const previous=zoom;
  zoom=lerp(zoom,goal,reduced.matches?1:1-exp(-8*dt));
  if(Math.abs(zoom-goal)<.0005)zoom=goal;
  if(previous!==zoom)frame();
  const prevAngle=angle;
  angle=lerp(angle,turn,reduced.matches?1:1-exp(-8.8*dt));
  if(Math.abs(turn-angle)<.0002)angle=turn;
  damp(eyes,aim,23,dt);damp(body,aim,8.7,dt);damp(gear,aim,6.5,dt);
  pose();
  // A paused or reduced-motion view can keep its last frame when settled.
  const settled=(!tracking||reduced.matches)&&angle===turn&&zoom===goal&&gear.distanceToSquared(aim)<1e-7;
  if(!idle||!settled||needsFrame||previous!==zoom||prevAngle!==angle)renderer.render(scene,cam);
  idle=settled;needsFrame=false;
  raf=requestAnimationFrame(animate)
}
async function init(){
  const options={alpha:true,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',options);
  if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,...options});
  scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  const loader=new T.TextureLoader();
  const [front,profiles]=await Promise.all(['livery.webp','profiles.webp'].map(f=>loader.loadAsync('./'+f)));
  // Both renderers sample the same two projections per vertex.
  const sheet=document.createElement('canvas');sheet.width=2091;sheet.height=2048;
  const ctx=sheet.getContext('2d');
  ctx.drawImage(front.image,0,0);ctx.drawImage(profiles.image,1151,0);
  // The shoulder's unit number is on the front plate. Both profile photos
  // repeat it on the outer panel. Continue the adjacent navy paint across
  // that panel and add two small maintenance stripes in its place.
  for(const flip of [false,true]){
    ctx.save();
    ctx.translate(1151+(flip?939:0),0);if(flip)ctx.scale(-1,1);
    const blue=ctx.createLinearGradient(235,339,282,375);
    blue.addColorStop(0,'#0c1c39');blue.addColorStop(.64,'#162658');blue.addColorStop(1,'#102045');
    ctx.beginPath();ctx.moveTo(233,337);ctx.lineTo(290,337);ctx.lineTo(286,377);
    ctx.lineTo(231,377);ctx.closePath();ctx.fillStyle=blue;ctx.fill();
    ctx.fillStyle='#c0c8d8';ctx.fillRect(242,359,19,2);ctx.fillRect(242,363,13,1);
    ctx.fillStyle='#ddac53';ctx.fillRect(238,359,2,5);ctx.restore();
  }
  const atlas=new T.CanvasTexture(sheet);
  atlas.colorSpace=T.SRGBColorSpace;if(gl)atlas.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  rig=buildSuit(atlas);
  // Narrow the suit front-to-back without reducing its shoulder span.
  // Keep some extra room for the helmet and its protruding visor.
  rig.base.scale.z=.735;
  rig.head.scale.z=1.12;
  prepareContacts();
  if(!gl){
    const {softwareRenderer}=await import('./software.js?v=7');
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
