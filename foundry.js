import * as T from './three.js';

// Local drawing coordinates: x across from the spine, y down, z toward the
// viewer. Mirror the tooling, never the finished lighting or decal text.
export function foundry(){
  const rig={},parts=[],uniforms={clay:{value:0},distanceToModel:{value:5300},gaze:{value:new T.Vector2()}};
  let group,sign=1;
  const palette=new Map();
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 paint,rest;
      attribute vec3 edge;
      attribute float helmet;
      uniform mat4 keyMatrix;
      varying vec3 shadowCoord,eyePosition;
      varying float headPart;
      varying vec3 edges;
      attribute float finish;
      uniform float distanceToModel;
      varying vec3 n,coat,p,bindPoint,bindNormal;
      varying float kind;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        vec4 clip=projectionMatrix*q;
        eyePosition=vec3(-q.xy,distanceToModel-(q.z+3500.));
        shadowCoord=(keyMatrix*modelMatrix*vec4(position,1.)).xyz;
        headPart=helmet;
        float w=max(.5,1.-(q.z+3500.)/distanceToModel);
        gl_Position=vec4(clip.xy,clip.z*w,w);
        bindPoint=rest;bindNormal=normal;n=normalMatrix*normal; p=position;
        coat=paint; edges=edge; kind=finish;
      }`,
    fragmentShader:`
      uniform float clay;
      uniform vec3 horizontal[16],vertical[16],directions[16];
      uniform sampler2D depthMap;
      varying vec3 n,coat,p,bindPoint,bindNormal;
      varying float kind;
      varying vec3 edges;
      float hash(vec3 a){
        a=fract(a*.1031);a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      #include <packing>
      uniform sampler2D keyMap;
      uniform float texel,quick;
      uniform vec2 gaze;
      varying vec3 shadowCoord,eyePosition;
      varying float headPart;
      // Rotate disk samples in a fixed pattern to soften the key shadow.
      float softShadow(float nl){
        vec3 q=shadowCoord;
        if(nl<=0. || any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;
        float dz=(2.+3.1*(1.-nl))/3660.;
        float shade=0.;
        vec2 d=vec2(.745,.667);
        int taps=quick>.5?4:12;
        for(int i=0;i<12;i++){
          if(i>=taps)break;
          float scale=sqrt((float(i)+.5)/float(taps));
          vec2 offset=d*scale*(1.8/1990.+texel*.7);
          float z=unpackRGBAToDepth(texture2D(keyMap,q.xy+offset));
          shade+=smoothstep(.00005,.0013,q.z-dz-z);
          d=mat2(-.7374,.6755,-.6755,-.7374)*d;
        }
        return 1.-.88*shade/float(taps);
      }
      // Extended rectangular softboxes in the reflected view vector.
      float card(vec3 r,vec3 dir,vec2 span,float blur){
        vec3 x=normalize(cross(dir,vec3(0.,1.,0.)));
        vec3 y=cross(x,dir);
        vec2 delta=abs(vec2(dot(r,x),dot(r,y)))-span;
        return (1.-smoothstep(-blur,blur,max(delta.x,delta.y)))*step(0.,dot(dir,r));
      }
      float noise3(vec3 p){
        vec3 a=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        vec2 d=vec2(1.,0.);
        return mix(mix(mix(hash(a),hash(a+d.xyy),u.x),mix(hash(a+d.yxy),hash(a+d.xxy),u.x),u.y),
          mix(mix(hash(a+d.yyx),hash(a+d.xyx),u.x),mix(hash(a+d.yxx),hash(a+1.),u.x),u.y),u.z);
      }
      void main(){
        vec3 N=normalize(n); if(N.z<0.)N=-N;
        vec3 axis=normalize(bindNormal)*(n.z<0.?-1.:1.);
        vec3 origin=bindPoint+axis*3.;
        float blocked=0.;
        for(int i=0;i<16;i++){
          if(quick>.5&&i%2==1)continue;
          float w=dot(axis,directions[i]);
          if(w<.05)continue;
          vec2 st=vec2(dot(origin,horizontal[i]),dot(origin,vertical[i]))+.5;
          vec2 tile=vec2(float(i%4),float(i/4));
          vec2 packedZ=texture2D(depthMap,(tile+st)*.25).rg;
          float dz=dot(packedZ,vec2(256.,1.))*12.75-1500.-dot(origin,directions[i]);
          blocked+=w*smoothstep(2.,18.,dz)*(1.-.83*smoothstep(120.,490.,dz));
        }
        float visibility=clamp(1.-blocked*(quick>.5?.51:.278),.13,1.);
        vec3 V=normalize(eyePosition);
        float bare=step(.5,kind)*(1.-step(1.5,kind));
        float blue=step(coat.r*1.6,coat.b)*step(.05,coat.b);
        float red=step(coat.g*1.6,coat.r)*step(.08,coat.r);
        float neutral=1.-max(blue,red);
        float brightness=max(coat.r,max(coat.g,coat.b));
        float seam=min(min(edges.x,edges.y),edges.z);
        float aa=clamp(fwidth(seam),.2,2.);
        float scored=1.-smoothstep(.18,.56+aa*.46,seam);
        float lip=smoothstep(.35,1.06,seam)*(1.-smoothstep(1.42,2.65,seam));
        // Fine machining marks, cast grain and chipped coating are in part space.
        float grain=hash(floor(p*1.5));
        float variation=quick>.5?.5:noise3(p*.045);
        float fleck=quick>.5?(.48+.045*grain):noise3(p*.64);
        vec3 brushed=p*vec3(.78,.038,.78);
        float striation=quick>.5?.5:noise3(brushed);
        float scuff=smoothstep(.69,.85,striation)*smoothstep(.31,.65,variation);
        float chip=smoothstep(.55,.78,fleck+.30*(variation-.5))
                    *(1.-smoothstep(.6,3.5,seam));
        float wear=(1.-clay)*(1.-bare)*max(chip*.84,scuff*.12);
        float grime=(1.-clay)*(1.-visibility)*(.14+.38*variation);
        vec3 c=mix(coat,vec3(.58,.57,.55),clay);
        c*=.88+.18*variation;
        c=mix(c,vec3(.48,.47,.45),wear);
        c*=1.-grime;
        // PBR-inspired layered metal finish. Even the pigmented plates have
        // a reflective conductive substrate underneath the thin enamel.
        float metal=(1.-clay)*mix(mix(.69,.81,neutral),1.,bare);
        metal=mix(metal,1.-clay,wear);
        float rough=clamp(mix(.28-.055*max(blue,red),.245,bare)
          +.043*(variation-.5)+.017*(striation-.5)+.24*grime+clay*.26,.17,.64);
        // Local derivative of the panel edge creates a rounded, reflective
        // chamfer, with a smooth micrograin at normal viewing distances.
        vec3 dx=dFdx(eyePosition),dy=dFdy(eyePosition);
        vec3 slope=normalize(dx*dFdx(seam)+dy*dFdy(seam)+vec3(.00001));
        float edgeRoll=1.-smoothstep(.14,2.7,seam);
        N=normalize(N+slope*edgeRoll*.32+vec3(fleck-.5,striation-.5,grain-.5)*.013);
        vec3 R=reflect(-V,N);
        float nv=clamp(dot(N,V),.005,1.);
        vec3 L=normalize(vec3(12.,21.,13.));
        float nl=max(dot(N,L),0.);
        float key=softShadow(nl);
        float fill=max(0.,dot(N,normalize(vec3(-.85,.23,.54))));
        float bounce=max(0.,-N.y);
        float edgeLight=pow(max(0.,dot(N,normalize(vec3(-.63,.48,-.59)))),2.);
        vec3 diffuse=vec3(.065,.067,.075)+nl*key*vec3(1.52,1.45,1.32)
                    +fill*vec3(.31,.34,.40)+edgeLight*vec3(.83,.91,1.0)
                    +bounce*vec3(.51,.28,.081);
        // A bright rectangular key, narrow silver strips, a darker studio
        // ceiling and amber ground make the reflection change as parts turn.
        float blur=.27*rough;
        float soft=card(R,normalize(vec3(.42,.48,.77)),vec2(.45,.33),blur);
        float strip=card(R,normalize(vec3(-.75,.27,.60)),vec2(.13,.68),blur*.75);
        float top=card(R,normalize(vec3(-.16,.97,-.12)),vec2(.83,.19),blur);
        float rear=card(R,normalize(vec3(.48,.48,-.73)),vec2(.33,.55),blur);
        float bar=card(R,normalize(vec3(.85,.12,.51)),vec2(.075,.58),blur*.7);
        float ceiling=smoothstep(-.12,.84,R.y);
        float horizon=exp(-pow(R.y*3.3+.29,2.));
        vec3 env=vec3(.105,.12,.145)+vec3(.32,.35,.39)*ceiling
          +vec3(.16,.17,.18)*horizon
          +vec3(3.35,3.21,3.03)*soft
          +vec3(2.65,2.85,3.18)*strip+vec3(2.8,2.91,3.1)*top
          +vec3(2.1,2.25,2.42)*rear+vec3(3.4,3.42,3.5)*bar
          +smoothstep(.15,1.,-R.y)*vec3(1.15,.67,.16);
        // GGX microfacet highlights and Schlick Fresnel.
        vec3 H=normalize(V+L);
        float a2=rough*rough; a2*=a2;
        float nh=max(dot(N,H),0.);
        float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
        float k=(rough+1.)*(rough+1.)/8.;
        float G=nl/(nl*(1.-k)+k)/(nv*(1.-k)+k);
        vec3 f0=mix(vec3(.04),clamp(c+mix(.012,.032,neutral),.026,.86),metal*.94);
        vec3 F=f0+(1.-f0)*pow(1.-clamp(dot(V,H),0.,1.),5.);
        vec3 direct=min(F*D*G*key*.38,vec3(2.1));
        float rim=pow(1.-nv,4.);
        vec3 fresnel=f0+(1.-f0)*rim*.78;
        vec3 reflection=env*fresnel*(1.-rough*.64);
        // A thin, neutral clear coat leaves bright reflections on the colored
        // shell without washing out the pigment. Darker oxide at crevices.
        vec3 clearcoat=env*(.024+.12*rim)*(1.-bare)*(.52+.48*brightness)*(1.-clay);
        vec3 result=(c*diffuse*(1.-.73*metal)+direct+reflection+clearcoat)*visibility;
        result*=1.-scored*(.78-.18*clay);
        float edgeMetal=lip*(.12+.36*wear)*(1.-clay)*(.35+.65*max(nl,soft));
        result+=vec3(.86,.88,.9)*edgeMetal*visibility;
        result*=.992+.016*grain+.021*(striation-.5);
        result+=vec3(.10,.082,.053)*rim*visibility;
        if(clay<.5){
          if(headPart>.5){
            vec3 d=vec3(abs(p.x)-26.,p.y-71.,p.z-86.);
            d.y-=.29*d.x;
            float glow=exp(-dot(d*vec3(.052,.092,.071),d*vec3(.052,.092,.071)));
            result+=vec3(.53,.007,.002)*glow;
            if(kind>1.5){
              if(coat.r>.4){
                float focus=exp(-.016*pow(abs(p.x-sign(p.x)*27.-gaze.x*8.),2.));
                result=vec3(2.9,.008,.002)+vec3(2.2,.64,.52)*focus;
              }else{
                float glass=exp(-.009*pow(abs(p.y-177.),2.));
                float aperture=1.-smoothstep(4.,8.,length(p.xy-vec2(0.,179.)));
                result=vec3(.003,.012,.05)+glass*vec3(.012,.106,.33)+.08*env
                      +aperture*vec3(.076,.47,1.4);
              }
            }
          }else if(kind>1.5)result=c*3.;
        }
        // Soft highlight roll-off retains contour on the white ceramic.
        vec3 excess=max(vec3(0.),result-.68);
        result=min(result,vec3(.68))+.32*excess/(excess+.32);
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`
  });
  function joint(parent,name,x,y,z){
    const g=rig[name]=new T.Group();
    g.origin=new T.Vector3(x+570,-y,z);g.position.copy(g.origin);g.name=name;
    if(parent){g.position.sub(parent.origin);parent.add(g)}
    g.buf={v:[],c:[],m:[],e:[]};parts.push(g);return g;
  }
  function use(g,s=1){group=g;sign=s}
  function tri(a,b,c,col,gain=1,border=0){
    if(!palette.has(col)){
      const color=new T.Color(col&0xffffff);
      palette.set(col,[color.r,color.g,color.b,col>>>24])
    }
    const [r,h,k,m]=palette.get(col),{v,c:rgb,m:surface}=group.buf,o=group.origin;
    const pts=[a,b,c];
    for(let i=0;i<3;i++){
      const q=pts[i];
      for(let j=0;j<3;j++){
        let distance=100;
        if(border&(1<<j)){
          distance=0;
          if(i===j){
            const base=new T.Vector3(...pts[(j+1)%3]);
            const edge=new T.Vector3(...pts[(j+2)%3]).sub(base).normalize();
            distance=new T.Vector3(...q).sub(base).cross(edge).length()
          }
        }
        group.buf.e.push(distance)
      }
      v.push(q[0]*sign+570-o.x,-q[1]-o.y,q[2]-o.z);
      rgb.push(r*gain,h*gain,k*gain);surface.push(m);
    }
  }
  function join(a,b,col,gain=1){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      tri(a[i],a[j],b[j],col,gain);tri(a[i],b[j],b[i],col,gain)
    }
  }
  function lid(r,col,axis=2,gain=1){
    const plane=r.map(p=>new T.Vector2(p[(axis+1)%3],p[(axis+2)%3]));
    const adjacent=(a,b)=>Math.abs(a-b)===1||Math.abs(a-b)===r.length-1;
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(plane,[])){
      const border=adjacent(b,c)+2*adjacent(a,c)+4*adjacent(a,b);
      tri(r[a],r[b],r[c],col,gain,border)
    }
  }
  // Arbitrary polygon with a rolled edge, recessed return and a closed back.
  function press(c,coords,depth,bevel,axis=2){
    const len=coords.length,center=[0,0,0],dir=Math.sign(depth);
    for(const v of coords)for(let i=0;i<3;i++)center[i]+=v[i]/len;
    const rim=(gap,drop)=>coords.map(v=>{
      const r=Math.hypot(...v.map((x,i)=>i===axis?0:x-center[i]));
      return v.map((x,i)=>i===axis?x-drop:x+(center[i]-x)*Math.min(.36,gap/Math.max(1,r)))
    });
    const outer=rim(0,dir*bevel*.84),inner=rim(bevel,0),back=rim(bevel*.6,depth);
    lid(inner,c,axis);
    if(bevel>2){
      const roll=rim(bevel*.32,dir*bevel*.22);
      join(inner,roll,c,1.07);join(roll,outer,c,1.05)
    }else if(bevel)join(inner,outer,c,1.09);
    join(outer,back,c,.74);lid(back,c,axis,.67)
  }
  const panel=(c,z,d,b,pts)=>press(c,pts.map(([x,y])=>[x,y,typeof z==='function'?z(x,y):z]),d,b);
  const flank=(c,x,d,b,pts)=>press(c,pts.map(([z,y])=>[typeof x==='function'?x(z,y):x,y,z]),d,b,0);
  const deck=(c,y,d,b,pts)=>press(c,pts.map(([x,z])=>[x,y,z]),d,b,1);
  // Section stations: height, center X, center Z, half widths X/Z,
  // fraction of corner chamfer, optional forward shear in X.
  function body(c,rows,round=0){
    let prev;
    for(const [y,x,z,w,h,k=.38,shear=0] of rows){
      const shape=round?Array.from({length:round},(_,i)=>[Math.sin(i*2*Math.PI/round),Math.cos(i*2*Math.PI/round)]):
        [[0,1],[1-k,.962],[1,1-k],[1,-1+k],[1-k,-1],[0,-1],[k-1,-1],[-1,k-1],[-1,1-k],[k-1,.962]];
      const ring=shape.map(([a,b])=>[x+a*w+b*shear,y,z+b*h]);
      if(prev)join(prev,ring,c);else lid(ring,c,1);
      prev=ring
    }
    lid(prev,c,1,.64);
  }
  function axle(c,a,b,r,rb=r,n=12){
    const A=new T.Vector3(...a),axis=new T.Vector3(...b).sub(A).normalize();
    const u=axis.clone().cross(Math.abs(axis.y)<.85?new T.Vector3(0,1,0):new T.Vector3(1,0,0)).normalize(),v=axis.clone().cross(u);
    const loop=(p,r)=>Array.from({length:n},(_,i)=>{
      const q=i*2*Math.PI/n;
      return new T.Vector3(...p).addScaledVector(u,r*Math.cos(q)).addScaledVector(v,r*Math.sin(q)).toArray()
    });
    const start=loop(a,r),end=loop(b,rb);
    join(start,end,c);
    for(let i=0;i<n;i++){
      tri(a,start[i],start[(i+1)%n],c,.87);tri(b,end[i],end[(i+1)%n],c)
    }
  }
  // Engraving and raised lines stay in the surface's local coordinates.
  const line=(c,p,r=1.3)=>p.slice(1).forEach((v,i)=>axle(c,p[i],v,r,r,5));
  function finish(){
    for(const g of parts){
      const {v,c,m}=g.buf;if(!v.length)continue;
      if(!v.every(Number.isFinite))throw Error('Bad part '+g.name);
      const geo=new T.BufferGeometry();
      for(const [name,arr,size] of [['position',v,3],['paint',c,3],['finish',m,1],['edge',g.buf.e,3]])
        geo.setAttribute(name,new T.Float32BufferAttribute(arr,size));
      geo.setAttribute('helmet',new T.Float32BufferAttribute(new Float32Array(m.length).fill(g===rig.head?1:0),1));
      geo.computeVertexNormals();
      // Smooth only matching surface tangents. Leave hard panel breaks intact.
      const n=geo.attributes.normal.array,source=n.slice(),groups=new Map();
      for(let i=0;i<v.length;i+=3){
        const key=Math.round(v[i]*100)+','+Math.round(v[i+1]*100)+','+Math.round(v[i+2]*100);
        let list=groups.get(key);if(!list)groups.set(key,list=[]);list.push(i)
      }
      for(const list of groups.values())for(const i of list){
        let x=0,y=0,z=0;
        for(const j of list){
          const dot=source[i]*source[j]+source[i+1]*source[j+1]+source[i+2]*source[j+2];
          if(dot<.84)continue;
          x+=source[j];y+=source[j+1];z+=source[j+2]
        }
        const length=Math.hypot(x,y,z)||1;
        n[i]=x/length;n[i+1]=y/length;n[i+2]=z/length
      }
      const mesh=new T.Mesh(geo,material);mesh.name=g.name+' armor';g.add(mesh);delete g.buf
    }
    rig.uniforms=uniforms;
    return rig
  }
  return {joint,use,tri,body,panel,flank,deck,axle,line,press,finish,rig}
}
