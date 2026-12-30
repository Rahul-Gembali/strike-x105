import * as T from './three.js';

// Local drawing coordinates: x across from the spine, y down, z toward the
// viewer. Mirror the tooling, never the finished lighting or decal text.
export function foundry(){
  const rig={},parts=[],uniforms={clay:{value:0},distanceToModel:{value:5300}};
  let group,sign=1;
  const palette=new Map();
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 paint,rest;
      attribute vec3 edge;
      varying vec3 edges;
      attribute float finish;
      uniform float distanceToModel;
      varying vec3 n,coat,p,bindPoint,bindNormal;
      varying float kind;
      void main(){
        vec4 q=modelViewMatrix*vec4(position,1.);
        vec4 clip=projectionMatrix*q;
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
      void main(){
        vec3 N=normalize(n); if(N.z<0.)N=-N;
        vec3 axis=normalize(bindNormal)*(n.z<0.?-1.:1.);
        vec3 origin=bindPoint+axis*3.;
        float blocked=0.;
        for(int i=0;i<16;i++){
          float w=dot(axis,directions[i]);
          if(w<.05)continue;
          vec2 st=vec2(dot(origin,horizontal[i]),dot(origin,vertical[i]))+.5;
          vec2 tile=vec2(float(i%4),float(i/4));
          vec2 packedZ=texture2D(depthMap,(tile+st)*.25).rg;
          float dz=dot(packedZ,vec2(256.,1.))*12.75-1500.-dot(origin,directions[i]);
          blocked+=w*smoothstep(2.,18.,dz)*(1.-.83*smoothstep(120.,490.,dz));
        }
        float visibility=clamp(1.-blocked*.247,.17,1.);
        vec3 V=vec3(0.,0.,1.),R=reflect(-V,N);
        float metal=step(.5,kind)*(1.-step(1.5,kind));
        vec3 c=mix(coat,vec3(.58,.57,.55),clay);
        float key=max(0.,dot(N,normalize(vec3(.54,.84,.59))));
        float fill=max(0.,dot(N,normalize(vec3(-.72,.36,.61))));
        float floorLight=max(0.,-N.y);
        vec3 light=vec3(.083,.088,.114)+key*vec3(1.01,1.,.96)+fill*vec3(.30,.34,.41)
                  +floorLight*vec3(.43,.236,.041);
        float rim=pow(1.-N.z,3.);
        float soft=pow(max(0.,dot(R,normalize(vec3(.43,.75,.46)))),12.);
        float strip=smoothstep(.86,.99,dot(R,normalize(vec3(-.87,.22,.42))));
        float sky=smoothstep(.67,.98,R.y);
        float grain=hash(floor(p*1.45));
        float sparkle=.89+.17*grain;
        vec3 spec=vec3(.92,.96,1.)*(.31*soft+.22*strip+.13*sky+.085*rim);
        spec*=mix(.57,1.75,metal)*(1.-clay*.79);
        vec3 result=(c*light+spec*visibility)*visibility*mix(1.,sparkle,.45+metal*.4);
        // Distance to the closest boundary of a machined face, in model units.
        float seam=min(min(edges.x,edges.y),edges.z);
        float aa=min(fwidth(seam),2.);
        float scored=1.-smoothstep(.2,.73+aa*.45,seam);
        float lip=smoothstep(.32,.93,seam)*(1.-smoothstep(1.,2.1,seam));
        float chip=step(.69,hash(floor(p*.45)));
        result*=1.-scored*(.55-.19*clay);
        result+=lip*(.057+.14*chip)*visibility*(.25+key)*(1.-clay*.62);
        result*=vec3(.98,.964,.938);result+=vec3(.85,.57,.16)*rim*.09*visibility;
        if(kind>1.5 && clay<.5)result=c*2.4;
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
    const outer=rim(0,dir*bevel*.72),inner=rim(bevel,0),back=rim(bevel*.6,depth);
    lid(inner,c,axis);
    if(bevel)join(inner,outer,c,1.19);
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
      geo.computeVertexNormals();
      const mesh=new T.Mesh(geo,material);mesh.name=g.name+' armor';g.add(mesh);delete g.buf
    }
    rig.uniforms=uniforms;
    return rig
  }
  return {joint,use,tri,body,panel,flank,deck,axle,line,press,finish,rig}
}
