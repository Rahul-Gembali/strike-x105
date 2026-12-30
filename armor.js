// Dimensions use the 1151 x 2048 livery atlas as the front elevation.
// +Z points out of the screen. All assembly pivots are given in rest coordinates.
import {buildContinuous} from './continuous.js?v=7';
import * as T from './three.js';
const ink=0x18191f, steel=0x53535c, pearl=0xd3cfc9, navy=0x103395,
      red=0xaa1d16, gold=0xe9a633;
export function buildSuit(atlas) {
  const rig={}, batches=new Map();
  const vec=([x,y,z])=>new T.Vector3(x,-y,z);
  function hinge(parent,name,x,y,z){
    const g=rig[name]=new T.Group();
    g.name=name; g.origin=vec([x,y,z]); g.position.copy(g.origin);
    if(parent){g.position.sub(parent.origin);parent.add(g)}
    batches.set(g,{pos:[],uv:[],uvSide:[],blend:[],paint:[]}); return g;
  }
  // Front faces sample the baked paint and wear. Return faces have their own
  // metal finish. Lighting is in view space to keep the softboxes stationary.
  const paint=new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas}, gaze:{value:new T.Vector2()}},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 paint; attribute vec2 uvSide; attribute float blend;
      varying vec2 st,sideSt; varying float weight;
      varying vec3 base,n,local;
      void main(){
        local=position; st=uv; sideSt=uvSide; 
        // Depth along this section is the seam coordinate. Move the join
        // off the visible faces at the two ends of the turntable.
        float side=abs(normalize(modelViewMatrix[0].xyz).z);
        float front=abs(normalize(modelViewMatrix[2].xyz).z);
        float cut=.52*front*front-.055*side*side;
        weight=(blend-cut)/.115+.50; base=paint; n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas; uniform vec2 gaze;
      varying vec2 st,sideSt; varying float weight;
      varying vec3 base,n,local;
      void main(){
        vec3 N=normalize(n); if(N.z<0.)N=-N;
        vec3 key=normalize(vec3(.55,.75,.58));
        float d=max(0.,dot(N,key));
        float rim=pow(1.-clamp(N.z,0.,1.),3.);
        float soft=pow(max(dot(N,normalize(vec3(.32,.43,1.))),0.),35.);
        float strip=smoothstep(.94,.999,dot(N,normalize(vec3(-.52,.12,1.))));
        vec3 c;
        if(st.x>=0.){
          c=texture2D(atlas,st).rgb;
          vec3 flank=texture2D(atlas,sideSt).rgb;
          // Discard the studio yellow where a reference projects past its edge.
          if(flank.r>.85 && flank.g>.32 && flank.b<.035 && (base.b>.02||base.r<.63)) flank=c;
          if(c.r>.85 && c.g>.32 && c.b<.035 && (base.b>.02||base.r<.63)) c=flank;
          float blendWeight=smoothstep(0.,1.,weight);
          c=mix(c,flank,blendWeight);
          // Suppress the yellow studio sweep at the edge of a UV island.
          if(c.r>.91 && c.g>.37 && c.b<.013 && (base.b>.02 || base.r<.63)) c=base*.62;
          
          vec2 px=vec2(st.x,1.-st.y)*vec2(2091.,2048.);
          float lensX=abs(px.x-570.);
          float lensY=abs(px.y-321.5+.29*(lensX-27.));
          if(lensX>9. && lensX<49. && lensY<8. && px.y<338. && c.r>c.g*1.05 && blendWeight<.85){
            float eyeMask=(1.-smoothstep(4.,8.,lensY))*(1.-blendWeight);
            vec2 p=vec2((px.x-570.-sign(px.x-570.)*27.)/15.,(px.y-321.5+.29*(lensX-27.))/5.5);
            float hot=1.-smoothstep(.18,.85,length((p-vec2(gaze.x*.54,-gaze.y*.38))*vec2(1.5,1.)));
            c=mix(c,vec3(.54,.006,.004)+vec3(.55,1.3,1.65)*hot,eyeMask);
          }
          c*=.93+.19*d;
          c+=vec3(.035,.04,.055)*soft+vec3(.04,.06,.084)*strip;
        }else{
          
          // Edge wear, fine stipple and recessed seams on exposed side panels.
          vec2 metalUV=fract(vec2(local.z+.24*local.x,local.y)*vec2(.007,.006));
          vec3 wear=texture2D(atlas,vec2(.1805,.48)+metalUV*vec2(.023,.052)).rgb;
          float fleck=fract(sin(dot(floor(local*1.5),vec3(21.59,45.71,17.4)))*493.45);
          float panel=abs(fract((local.z+.15*local.y)/46.)-.5);
          float seam=smoothstep(.002,.025,panel);
          c=base*(.25+.67*d+.14*N.y)*(.64+.72*wear.r+.08*fleck);
          c+=vec3(.16)*soft+vec3(.09)*strip;
          c*=.45+.55*seam;
          c+=vec3(.048)*smoothstep(.012,.02,panel)*(1.-smoothstep(.02,.04,panel));
          c+=vec3(.08,.036,.003)*max(-N.y,0.);
        }
        c+=vec3(.031,.023,.012)*rim;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const colors=new Map();
  function face(g,a,b,c,color,texture=true){
    if(!colors.has(color))colors.set(color,new T.Color(color));
    const rgb=colors.get(color),p=g.origin,buf=batches.get(g);
    if(![...a,...b,...c].every(Number.isFinite)) throw Error(g.name+" "+JSON.stringify([a,b,c]))
    for(const [x,y,z,u=x,v=y,us=u,vs=v,bw=0] of [a,b,c]){
      buf.pos.push(x-p.x,-y-p.y,z-p.z);
      buf.uv.push(texture?u/2091:-1,1-v/2048);
      buf.uvSide.push(texture?us/2091:-1,1-vs/2048);
      buf.blend.push(texture?bw:0);
      buf.paint.push(rgb.r,rgb.g,rgb.b);
    }
  }
  function quad(g,a,b,c,d,col,tex){
    face(g,a,b,c,col,tex);face(g,a,c,d,col,tex)
  }
  // A plate is a closed faceted solid with a tapered return and an inset back.
  function plate(g,col,z,depth,points,bevel=2,tex=true){
    const loop=[];
    for(let i=0;i<points.length;i+=2){
      const x=points[i],y=points[i+1];
      loop.push([x,y,typeof z==='function'?z(x,y):z])
    }
    const center=loop.reduce((a,v)=>[a[0]+v[0]/loop.length,a[1]+v[1]/loop.length],[0,0]);
    const ring=(size,drop)=>loop.map(([x,y,h])=>{
      const scale=size/Math.max(10,Math.hypot(x-center[0],y-center[1]));
      return [x+(x-center[0])*scale,y+(y-center[1])*scale,h-(typeof drop==='function'?drop(x,y):drop)]
    });
    const lip=ring(bevel,bevel*1.45),back=ring(-bevel,depth);
    const tris=T.ShapeUtils.triangulateShape(loop.map(([x,y])=>new T.Vector2(x,y)),[]);
    for(const [a,b,c] of tris){
      face(g,loop[a],loop[b],loop[c],col,tex);
      face(g,back[c],back[b],back[a],col,false)
    }
    loop.forEach((v,i)=>{
      const j=(i+1)%loop.length;
      quad(g,v,loop[j],lip[j],lip[i],col,false);
      quad(g,lip[i],lip[j],back[j],back[i],col,false)
    })
  }
  // Cross sections specify y, left, right, front depth and crown height.
  // Each shell has a central facet, two slopes, two chamfers and a rear casing.
  function shell(g,col,depth,rows,tex=true){
    let last;
    for(const [y,left,right,z,rise=24,thickness=depth] of rows){
      const w=right-left,r=[0,.11,.31,.69,.89,1,.93,.78,.22,.07].map((u,i)=>
        [left+w*u,y,z+[ -rise,-rise*.38,0,0,-rise*.38,-rise,-thickness*.78,-thickness,-thickness,-thickness*.78][i]]);
      if(last){
        r.forEach((v,i)=>{let j=(i+1)%r.length;
          quad(g,last[i],last[j],r[j],v,col,tex&&i<5)})
      }else for(let i=1;i<r.length-1;i++)face(g,r[0],r[i],r[i+1],col,false);
      last=r
    }
    for(let i=1;i<last.length-1;i++)face(g,last[0],last[i+1],last[i],col,false)
  }
  const materials=new Map();
  function rod(g,col,a,b,r,r2=r){
    const A=vec(a),B=vec(b),axis=B.clone().sub(A);
    if(!materials.has(col))materials.set(col,new T.MeshStandardMaterial({color:col,metalness:.45,roughness:.41}));
    const part=new T.Mesh(new T.CylinderGeometry(r2,r,axis.length(),24),materials.get(col));
    part.position.addVectors(A,B).multiplyScalar(.5).sub(g.origin);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    g.add(part)
  }
  const root=hinge(null,'base',570,1080,0);
  const hip=hinge(root,'pelvis',570,923,0);
  const waist=hinge(hip,'waist',570,798,0);
  const torso=hinge(waist,'thorax',570,663,0);
  const head=hinge(torso,'head',570,391,18);
  buildContinuous(rig,hinge,face,quad,rod,plate);
  for(const [part,{pos,uv,uvSide,blend,paint:colors}] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('uvSide',new T.Float32BufferAttribute(uvSide,2));
    geo.setAttribute('blend',new T.Float32BufferAttribute(blend,1));
    geo.setAttribute('paint',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    // Weld the shading normals along matching ring vertices. Preserve hard
    // corners at the cap, fin and mechanical boundary rather than smoothing
    // unrelated surfaces across a joint.
    const normals=geo.attributes.normal,source=normals.array.slice();
    const groups=new Map();
    for(let i=0;i<pos.length;i+=3){
      const key=pos.slice(i,i+3).map(n=>Math.round(n*1000)).join(',');
      let list=groups.get(key);if(!list)groups.set(key,list=[]);list.push(i)
    }
    for(const list of groups.values())for(const i of list){
      let x=0,y=0,z=0;
      for(const j of list){
        if(source[i]*source[j]+source[i+1]*source[j+1]+source[i+2]*source[j+2]<.65)continue;
        x+=source[j];y+=source[j+1];z+=source[j+2];
      }
      const len=Math.hypot(x,y,z)||1;
      normals.setXYZ(i/3,x/len,y/len,z/len)
    }
    const mesh=new T.Mesh(geo,paint);
    mesh.name=part.name+' armor';part.add(mesh)
  }
  rig.gaze=paint.uniforms.gaze.value;
  rig.optics=[(x,y)=>rig.gaze.set(x,y)];
  return rig
}

