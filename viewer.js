import {tiltControls} from './tilt.js?v=15';
import {bake} from './occlusion.js?v=12';
import * as T from './three.js';
import {buildSuit} from './armor.js?v=12';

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
let tilt,bankWeight=0;
const fingers=new Map();
let stageCenter=.5,aimHeight=.5;
let angle=0,turn=0,unit=1;
const orbit=el('orbit');
function faceDirection(degrees){
  const d=clamp(degrees,-180,180);
  turn=d*Math.PI/180;
  orbit.value=d;
  orbit.setAttribute('aria-valuetext',d===0?'Front':Math.abs(d)+' degrees '+(d<0?'left':'right'));
  document.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.angle===d||(+b.dataset.angle===180&&d===-180)));
  orbit.title=orbit.getAttribute('aria-valuetext');
  if(!tilt?.enabled)aim.set(0,0);
  needsFrame=true;
}
function inspect(){
  const clay=rig.uniforms.clay;
  clay.value=1-clay.value;
  el('clay').setAttribute('aria-pressed',!!clay.value);
  el('clay').title=clay.value?'Show paint (C)':'Inspect unpainted geometry (C)';
  needsFrame=true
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
  if(!tracking||tilt?.enabled)return;
  // Accelerate a little near center but keep turning all the way to the edge.
  const u=clamp(2*x/w-1,-1,1);
  aim.set(u*(1.23-.23*u*u),clamp((stageCenter-y)/aimHeight,-1,1))
}
function updateHint(tiltEnabled=tilt?.enabled){
  el('hint').textContent=tracking?(tiltEnabled?'Tilt phone to track':touch?'Drag to track':'Move cursor to track'):'Tracking paused';
}
function track(){
  tracking=!tracking;
  el('track').setAttribute('aria-pressed',tracking);
  el('track').querySelector('span').textContent=tracking?'Tracking':'Paused';
  if(!tracking){
    if(tilt?.enabled)tilt.stop();
    aim.set(0,0)
  }
  needsFrame=true;
  updateHint();
}
function distance(){
  const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)
}
function controls(){
  updateHint();
  tilt=tiltControls({
    onReset(){aim.set(0,0);needsFrame=true},
    onEnable(){if(!tracking)track()},
    onModeChange:updateHint
  });
  window.addEventListener('pointermove',e=>{
    if((e.pointerType==='touch'||tilt.enabled)&&!fingers.has(e.pointerId))return;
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
  document.documentElement.onpointerleave=e=>{if(e.pointerType==='mouse'&&!tilt.enabled)aim.set(0,0)};
  window.onblur=()=>{fingers.clear();if(!tilt.enabled)aim.set(0,0)};
  canvas.onwheel=e=>{e.preventDefault();setZoom(goal-clamp(e.deltaY*(e.deltaMode?.045:.0016),-.25,.25))};
  views.forEach((b,i)=>b.onclick=()=>setZoom(i));
  scale.oninput=()=>setZoom(+scale.value);
  el('plus').onclick=()=>setZoom(goal+.25);
  el('minus').onclick=()=>setZoom(goal-.25);
  el('track').onclick=track;
  el('gear').onclick=equipment;
  el('clay').onclick=inspect;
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
    if(k==='c')inspect();
    if(k==='b')faceDirection(180);
    if(k==='q'||k==='e'||k==='w')faceDirection(k==='q'?-90:k==='e'?90:0);
    if(e.target===orbit&&k.startsWith('arrow'))return;
    if(k==='+'||k==='=')setZoom(goal+.25);
    if(k==='-')setZoom(goal-.25);
    if(k==='0'||k==='home'){faceDirection(0);setZoom(0);if(tilt.active)tilt.recenter()}
    if(k.startsWith('arrow')&&tracking){
      e.preventDefault();
      if(tilt.enabled)return;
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
  const full=Math.max(narrow?1940*h/(2*aimHeight):1910/.89, (narrow?1490:wide?1580:1460)*h/w);
  const torso=Math.max(963,Math.min(1370,1050*h/w));
  const helmet=Math.max(521,552*h/w);
  const a=zoom<=1?full:torso,b=zoom<=1?torso:helmet,t=zoom<=1?zoom:zoom-1;
  const height=a*Math.pow(b/a,t);unit=h/height;
  const center=narrow?620:558;
  const cy=zoom<=1?lerp(1080+(h*.5-stageCenter)*full/h,center,t):lerp(center,narrow?392:331,t);
  const cx=570+(narrow?10:0)*(1-Math.min(1,zoom))-(wide?Math.max(0,Math.min(w*.044,(w-1.2*h)*.18)):0)*Math.max(0,1-zoom)/unit;
  homeX=cx;homeY=-cy;cam.position.set(cx,-cy,3500);
  cam.left=-w/(2*unit);cam.right=-cam.left;cam.top=height/2;cam.bottom=-cam.top;
  cam.updateProjectionMatrix();
  rig.uniforms.distanceToModel.value=6800-1750*Math.min(2,zoom);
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

// Critically damped angular response. Evaluate the spring exactly over the
// frame interval, including on slow phones and after a dropped frame.
const upAxis=new T.Vector3(0,1,0);
const neck=aim.clone(),velocity=aim.clone();
function followHead(dt){
  const rate=26,decay=exp(-rate*dt);
  for(const key of ['x','y']){
    const displacement=neck[key]-aim[key];
    const drift=velocity[key]+rate*displacement;
    neck[key]=aim[key]+(displacement+dt*drift)*decay;
    velocity[key]=(velocity[key]-rate*dt*drift)*decay
  }
}
function look(head,breath){
  const view=Math.cos(angle),side=sin(angle);
  // When seen edge-on, allow a look over the shoulder in either direction.
  const steering=clamp(2.45*view+.78,-1,1);
  const sweep=steering*neck.x*(1-.26*Math.max(0,side*neck.x));
  const turn=clamp(sweep*1.22-.22*sweep*sweep*sweep,-1,1);
  const up=neck.y,down=Math.max(0,-up),moving=clamp(velocity.x*.09,-1,1);
  const idle=tracking&&!reduced.matches;
  const scan=idle ? .023*sin(.79*elapsed)*sin(.51*elapsed)*(1-.8*Math.abs(turn)):0;
  const yaw=.54*turn+scan+.085*(eyes.x-neck.x)*steering*(1-turn*turn);
  const pitch=-up*(up>0 ? .304 : .216)+.017*breath+.032*Math.abs(turn);
  const bank=-.07*turn+.045*moving*steering+(idle ? .011*sin(elapsed*1.27):0);
  head.rotation.set(pitch,yaw,bank,'YXZ');
  // Rotate around the socket inside the helmet, allowing the neck to
  // extend on down-look so the chin clears the collar.
  pivot.set(0,35,-14).multiply(head.scale).applyQuaternion(head.quaternion);
  head.position.set(7*turn,319+down*27+Math.abs(turn)*4+breath*1.8,18+down*7).sub(pivot);
  for(const s of [-1,1]){
    const rod=rig['ram'+s];
    target.set(36*s,18,26).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position).sub(rod.position);
    rod.scale.y=target.length()/60;
    rod.quaternion.setFromUnitVectors(upAxis,target.normalize())
  }
  const focus=clamp(eyes.x*.76+(eyes.x-neck.x)*.52,-1,1);
  const gazeY=clamp(eyes.y*.85+(eyes.y-neck.y)*.54,-1,1);
  const gazeX=focus*steering;
  rig.optics.forEach(fn=>fn(gazeX,gazeY));
  rig.uniforms.gaze.value.set(gazeX,gazeY)
}

function pose(){
  const {base,pelvis,waist,thorax,head,shield,rifle}=rig;
  const profile=Math.abs(sin(angle));
  base.rotation.set(.006*profile,angle,0,'XYZ');
  const breath=tracking&&!reduced.matches?sin(elapsed*1.45):0,lift=tracking&&!reduced.matches?sin(elapsed*1.45-.5):0;
  // Resolve motion across the full orbit. Reverse steering when viewing
  // the back, so the suit follows the same screen-space target.
  const gain=u=>Math.cos(angle)<0?Math.cos(angle):u*angle>0?Math.cos(angle):1;
  const x=body.x*gain(body.x),y=body.y;
  // Resolve screen-space weight transfer along both model axes. Turning
  // stops at the profile limit but leaning continues all the way to the edge.
  const lateral=body.x*Math.cos(angle),forward=body.x*sin(angle);
  const reach=body.x*body.x,shift=lateral*(68+9*Math.max(0,y));
  const gx=gear.x*gain(gear.x),gy=gear.y;
  pelvis.position.set(shift,157-14*reach+7*y-25*Math.max(0,-y),forward*67-6*y);
  pelvis.rotation.set(-y*.032+forward*.048,x*.166,-lateral*.064,'YXZ');
  // Lean with gravity through the waist, leaving the feet planted.
  waist.rotation.set(-y*.06+forward*.045,x*.125,-lateral*(.05+.063*bankWeight),'YXZ');
  thorax.rotation.set(-y*.079+breath*.008+forward*.037*bankWeight,x*.166,-x*.053-lateral*.041*bankWeight,'YXZ');
  thorax.position.y=135+breath*4+9*y;
  look(head,breath);
  for(const s of [-1,1]){
    const side=s*x,shoulder=rig['arm'+s],elbow=rig['elbow'+s];
    stance(s,lateral,forward,y,reach);
    shoulder.position.set(s*(218+9*x*x),163-17*side+9*y,-side*21-52);
    // Open the elbows as the knees bend so the equipment clears the shins.
    const clearance=Math.max(0,-y)*(s<0 ? .155+.04*x : .04);
    shoulder.rotation.set(.095*side-.12*y,-.145*x,
      .128*x+.088*lateral*bankWeight+s*(.07*y+clearance+.035*x*x+.012*lift)-s*.103*Math.max(0,side),'YXZ');
    elbow.rotation.set(-.135*y-.072*side-.125*profile*profile,-.05*x,.07*x-s*.05*y,'YXZ');
  }
  shield.rotation.set(.08*gy-.10*profile,-.15*gx+.57,-.108*gx+.075*Math.max(0,gx)-.035*gy-.094*gx*gy);
  rifle.rotation.set(-.055*gy-.085*profile,-.075*gx-.085,-.251-.12*gx+.13*Math.min(0,gx)+.033*gy-.167*gx*gy);
  const close=T.MathUtils.smoothstep(zoom,.72,2);
  const sideView=sin(angle);
  cam.position.x=homeX+close*(183*x*Math.cos(angle)+sideView*(65-38*x*x-47*y+90*forward));
  cam.position.y=homeY+close*(28*y-21*x*x);
  // Project each contact patch independently. Its screen height changes
  // with perspective when the near foot passes in front of the far foot.
  base.updateMatrixWorld(true);
  // In full view follow the equipment only if a tip reaches the frame.
  // Project the muzzle and both ends of the shield in camera space.
  if(zoom<.6&&rifle.visible){
    let left=-Infinity,right=Infinity;
    const keepInView=(part,x,y,z,r)=>{
      pivot.set(x,y,z).applyMatrix4(part.matrixWorld);
      const limit=cam.right*(1-pivot.z/rig.uniforms.distanceToModel.value)-r-24;
      left=Math.max(left,pivot.x-limit);
      right=Math.min(right,pivot.x+limit)
    };
    keepInView(rifle,0,-620,124,18);
    keepInView(rifle,0,-200,124,67);
    keepInView(shield,0,20,167,122);
    keepInView(shield,-35,365,180,82);
    keepInView(shield,67,-685,154,50);
    const fit=left>right?(left+right)*.5:clamp(homeX,left,right);
    cam.position.x=lerp(homeX,fit,1-T.MathUtils.smoothstep(zoom,0,.6))
  }
  if(close>0){
    // Follow the skull center without locking the face to screen center.
    pivot.set(0,89,4).applyMatrix4(head.matrixWorld);
    cam.position.x=lerp(cam.position.x,pivot.x,close*.61);
    cam.position.y=lerp(cam.position.y,homeY+(pivot.y+298)*.7,close)
  }
  for(const s of [-1,1]){
    const foot=rig['foot'+s],shadow=contacts[s<0?0:1];
    pivot.set(34*s,-190,66).applyMatrix4(foot.matrixWorld);
    const perspective=1-pivot.z/rig.uniforms.distanceToModel.value;
    const sx=(pivot.x-cam.position.x)*unit/perspective;
    const sy=(1991+cam.position.y)*unit/perspective;
    shadow.style.left=(50+100*(sx-(570-homeX)*unit)/(1440*unit))+'%';
    shadow.style.top=(50+100*(sy-(1966+homeY)*unit)/(182*unit))+'%';
    shadow.style.transform='translate(-50%,-50%) scaleX('+(1+.22*profile)+')';
  }
}
let lag=0,depthPass;
function renderSuit(){
  if(!depthPass){renderer.render(scene,cam);return}
  // Reject hidden fragments before running the multilayer paint shader.
  // Both passes must use the same perspective transform and depth values.
  renderer.clear();
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  scene.overrideMaterial=depthPass;
  renderer.render(scene,cam);
  scene.overrideMaterial=null;
  renderer.render(scene,cam)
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
  // Tilt owns the aim even while a finger or mouse is held for zoom.
  const steering=tracking&&tilt.active;
  if(steering)tilt.apply(aim,dt);
  bankWeight=lerp(bankWeight,steering?1:0,1-exp(-10*dt));
  damp(eyes,aim,34,dt);followHead(dt);damp(body,aim,8.7,dt);damp(gear,aim,6.5,dt);
  if(rig.uniforms.quick){
    if(!idle)lag=clamp(lag+(dt>.034?1:-.3),0,15);
    const inMotion=angle!==turn||zoom!==goal||body.distanceToSquared(aim)>.0003;
    const quality=lag>=4&&inMotion?1:0;
    if(quality!==rig.uniforms.quick.value)needsFrame=true;
    rig.uniforms.quick.value=quality
  }
  pose();
  // A paused or reduced-motion view can keep its last frame when settled.
  const settled=(!tracking||reduced.matches)&&Math.abs(bankWeight-(steering?1:0))<.001&&angle===turn&&zoom===goal&&gear.distanceToSquared(aim)<1e-7&&neck.distanceToSquared(aim)<1e-8&&velocity.lengthSq()<1e-6;
  if(!idle||!settled||needsFrame||previous!==zoom||prevAngle!==angle)renderSuit();
  idle=settled;needsFrame=false;
  raf=requestAnimationFrame(animate)
}
// A stationary high key casts a fresh shadow map from the moving parts.
// Its direction matches the rectangular key used by the paint shader.
function studio(){
  const light=new T.DirectionalLight(0xffffff,1);
  light.position.set(1770,1020,1300);
  light.target.position.set(570,-1080,0);
  scene.add(light,light.target);
  light.castShadow=true;
  const shadow=light.shadow;
  const size=touch?1024:1536;
  shadow.mapSize.set(size,size);
  // Switch to a shorter filter only for slow devices in motion.
  rig.uniforms.quick={value:0};
  Object.assign(shadow.camera,{left:-995,right:995,top:995,bottom:-995,near:900,far:4560});
  shadow.camera.updateProjectionMatrix();
  const uniforms=rig.uniforms;
  uniforms.keyMatrix={value:shadow.matrix};
  uniforms.keyMap={value:null};
  uniforms.texel={value:1/size};
  rig.base.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.castShadow=true;
    mesh.onBeforeRender=()=>{uniforms.keyMap.value=shadow.map.texture}
  });
  renderer.shadowMap.enabled=true;
  renderer.autoClear=false;
  renderer.setClearColor(0x000000,0);
  depthPass=new T.ShaderMaterial({
    uniforms:rig.uniforms,side:T.DoubleSide,colorWrite:false,
    vertexShader:rig.base.getObjectByName('head armor').material.vertexShader,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
  });
}

async function init(){
  const options={alpha:true,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',options);
  if(gl)renderer=new T.WebGLRenderer({canvas,context:gl,...options});
  scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  rig=buildSuit();
  scene.add(rig.base);
  prepareContacts();
  if(!gl){
    const {softwareRenderer}=await import('./software.js?v=12');
    renderer=softwareRenderer(canvas,rig)
  }
  resize();frame();controls();window.onresize=()=>{resize();frame()};
  pose();
  if(gl){bake(rig);studio()}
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
