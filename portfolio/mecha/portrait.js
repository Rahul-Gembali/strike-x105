// Adapted from the original Mecha Lab viewer. One rig moves between both stages.
import {tiltControls} from './tilt.js';
import * as T from './three.js';
import {buildSuit} from './armor.js?v=12';
import {bake} from './occlusion.js?v=12';
const el=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp,lerp=T.MathUtils.lerp;
const {sin,exp}=Math;
const aim=new T.Vector2(),eyes=aim.clone(),body=aim.clone(),gear=aim.clone();
const damp=(v,target,k,dt)=>v.lerp(target,1-exp(-dt*k));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const touch=matchMedia('(pointer: coarse)').matches;
let tracking=true,elapsed=0,angle=-.35,bankWeight=0,gallery=false;
let scene,cam,rig,renderer;
// Work in the suit's rest frame, before the turntable rotates it.
// Align the two rigid links independently so the shin doesn't inherit
// the full heel pitch and the thigh continues to point into its socket.
const ankleToKnee=new T.Vector3(),kneeToHip=new T.Vector3(),target=new T.Vector3();
const pivot=new T.Vector3(),delta=new T.Vector3(),knee=new T.Vector3();
const up=new T.Vector3(0,1,0),swing=new T.Group().quaternion.clone(),inverse=swing.clone();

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
  const yaw=(gallery?0:-.105)+.54*turn+scan+.085*(eyes.x-neck.x)*steering*(1-turn*turn);
  const pitch=(gallery?0:.055)-up*(up>0 ? .304 : .216)+.017*breath+.032*Math.abs(turn);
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

  base.updateMatrixWorld(true);
  cam.position.x=570+(gallery?0:90)*x;
  cam.position.y=gallery?-1080:-585+24*y;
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


const canvas=el('scene'),hero=el('portrait'),vault=el('return'),toggle=el('pause');
let previous=0,raf=0,dirty=true,first=true,tilt,visible=true,software=false,paused=false;
function resize(){
  const stage=gallery?vault:hero;
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const height=gallery?Math.max(2080,1250*h/w):Math.max(1040,1060*h/w);
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.3),2,Math.sqrt(2100000/(w*h))));
  renderer.setSize(w,h,false);
  cam.top=height/2;cam.bottom=-cam.top;cam.right=w/h*cam.top;cam.left=-cam.right;
  cam.updateProjectionMatrix();
  rig.uniforms.distanceToModel.value=gallery?6200:4160;
  dirty=true;
}
function updateHint(){
  const label=tracking?'Pause tracking':'Resume tracking';
  toggle.title=label;toggle.setAttribute('aria-label',label);
  toggle.setAttribute('aria-pressed',String(!tracking));
  toggle.classList.toggle('paused',!tracking)
}
function frame(t){
  raf=0;
  if(!visible||paused||document.hidden)return;
  const dt=Math.min((t-previous)/1000,.15);
  if(!dirty&&dt<(software?1/22:1/65)){wake();return}
  previous=t;
  if(tracking&&!reduced.matches)elapsed+=dt;
  const steering=tracking&&tilt.active;
  if(steering)tilt.apply(aim,dt);
  bankWeight=lerp(bankWeight,steering?1:0,1-exp(-10*dt));
  damp(eyes,aim,34,dt);followHead(dt);damp(body,aim,8.7,dt);damp(gear,aim,6.5,dt);
  if(rig.uniforms.quick){
    lag=clamp(lag+(dt>.043?1:-.25),0,14);
    rig.uniforms.quick.value=lag>4?1:0
  }
  const settled=gear.distanceToSquared(aim)<1e-7&&neck.distanceToSquared(aim)<1e-8&&velocity.lengthSq()<1e-6;
  if(dirty||!settled||tracking&&!reduced.matches){pose();renderSuit();dirty=false}
  if(first){first=false;document.body.classList.add('ready')}
  if(!settled||tracking&&(!reduced.matches||steering))wake()
}
function wake(){
  if(!raf&&visible&&!paused&&!document.hidden)raf=requestAnimationFrame(frame)
}
function reset(){aim.set(0,0);dirty=true;wake()}
function init(){
  const options={alpha:true,antialias:true,powerPreference:'high-performance'};
  const gl=canvas.getContext('webgl2',options);
  scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  rig=buildSuit();scene.add(rig.base);prepareContacts();
  if(gl){
    renderer=new T.WebGLRenderer({canvas,context:gl,...options});
    bake(rig);studio();
  }else{
    software=true;renderer=softwareRenderer(canvas,rig)
  }
  tilt=tiltControls({onReset:reset,onEnable(){tracking=true;updateHint();wake()}});
  toggle.onclick=()=>{
    tracking=!tracking;
    if(!tracking&&tilt.enabled)tilt.stop();
    updateHint();reset()
  };
  const present=new Set();
  const io=new IntersectionObserver(entries=>{
    for(const e of entries)e.isIntersecting?present.add(e.target):present.delete(e.target);
    visible=present.size>0;
    if(!visible)return;
    const next=present.has(vault);
    if(next!==gallery){
      gallery=next;
      (gallery?vault:hero).append(canvas);
      angle=gallery?0:-.35;resize();reset()
    }
    dirty=true;wake()
  });
  io.observe(hero);io.observe(vault);
  const ro=new ResizeObserver(()=>{resize();wake()});ro.observe(hero);ro.observe(vault);
  function point(e){
    if(!visible||!tracking||tilt.enabled||paused||e.target.closest('dialog'))return;
    const box=(gallery?vault:hero).getBoundingClientRect();
    aim.set(clamp((e.clientX/innerWidth-.5)*1.7,-.84,.84),clamp((box.top+box.height*.43-e.clientY)/(box.height*.61),-.83,.86));
    dirty=true;wake()
  }
  window.addEventListener('pointermove',point,{passive:true});
  window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!e.target.closest('button,a'))point(e)},{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{if(!tilt.enabled)reset()});
  document.addEventListener('visibilitychange',wake);
  document.addEventListener('portfolio:dialog',e=>{paused=e.detail;if(!paused){dirty=true;wake()}});
  reduced.addEventListener('change',()=>{dirty=true;wake()});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();document.body.classList.remove('ready');paused=true});
  canvas.addEventListener('webglcontextrestored',()=>{paused=false;first=true;dirty=true;wake()});
  resize();updateHint();wake();
}
import {softwareRenderer} from './software.js';
try{init()}catch(e){console.error(e);document.body.classList.add('static')}
