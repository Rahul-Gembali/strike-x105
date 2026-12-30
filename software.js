// Orthographic software rasterizer for browsers with WebGL disabled.
// Uses the same Three.js geometry, transforms, UVs and camera as the GPU path.
export function softwareRenderer(canvas,atlas,rig) {
  const ctx=canvas.getContext('2d',{alpha:true});
  const surface=document.createElement('canvas');
  const tw=surface.width=atlas.image.width,th=surface.height=atlas.image.height;
  const brush=surface.getContext('2d');
  brush.drawImage(atlas.image,0,0);
  const tex=brush.getImageData(0,0,tw,th).data;
  let width,height,image,pixels,depth,scale=1,ratio=1;
  const batches=[],lenses=[];
  const byte=c=>Math.min(255,Math.round(255*Math.pow(c,.4545)));
  rig.base.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.material.uniforms?.aim){lenses.push(mesh);return}
    const geo=mesh.geometry,{position,uv,paint,uvSide,blend}=geo.attributes;
    const verts=new Float32Array(position.count*3);
    const colors=new Uint8Array(position.count*3);
    const map=new Float32Array(position.count*2),sideMap=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++){
      map[2*i]=paint&&uv.getX(i)>=0?uv.getX(i)*tw:-1;
      map[2*i+1]=(1-uv.getY(i))*th;
      sideMap[2*i]=paint?uvSide.getX(i)*tw:-1;sideMap[2*i+1]=paint?(1-uvSide.getY(i))*th:0;
      for(let j=0;j<3;j++)
        colors[i*3+j]=byte(paint?paint.array[i*3+j]:mesh.material.color["rgb"[j]])
    }
    const ids=geo.index?.array||Uint32Array.from({length:position.count},(_,i)=>i);
    batches.push({mesh,verts,colors,map,sideMap,blend:blend?.array,ids,positions:position.array})
  });
  const bg=(r,g,b)=>r>244&&g>155&&b<36;
  function triangle(v,colors,uv,sideMap,blend,i,j,k,cut){
    const ax=v[3*i],ay=v[3*i+1],az=v[3*i+2],bx=v[3*j],by=v[3*j+1],cx=v[3*k],cy=v[3*k+1];
    const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
    if(x0>x1||y0>y1)return;
    const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,dz=v[3*j+2]-az,ez=v[3*k+2]-az;
    const det=dx*ey-dy*ex;
    if(Math.abs(det)<.012)return;
    const fu=ey/det,fv=-dy/det,gu=-ex/det,gv=dx/det;
    const nx=-(fu*dz+fv*ez),ny=gu*dz+gv*ez;
    const light=(.55*nx+.75*ny+.58)/Math.sqrt(1+nx*nx+ny*ny);
    const u0=uv[2*i],v0=uv[2*i+1],du=uv[2*j]-u0,dv=uv[2*j+1]-v0,eu=uv[2*k]-u0,ev=uv[2*k+1]-v0;
    const su=sideMap[2*i],sv=sideMap[2*i+1],sdu=sideMap[2*j]-su,sdv=sideMap[2*j+1]-sv,seu=sideMap[2*k]-su,sev=sideMap[2*k+1]-sv;
    const bw=blend?.[i]||0,db=(blend?.[j]||0)-bw,eb=(blend?.[k]||0)-bw;
    let gain=u0<0?.52+.43*Math.max(light,0):.965+.082*Math.max(light,0);
    const r=colors[3*i],g=colors[3*i+1],b=colors[3*i+2];
    for(let y=y0;y<=y1;y++){
      let u=(x0-ax)*fu+(y-ay)*gu,v=(x0-ax)*fv+(y-ay)*gv,idx=y*width+x0;
      for(let x=x0;x<=x1;x++,idx++,u+=fu,v+=fv){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const z=az+u*dz+v*ez;
        if(z<=depth[idx])continue;
        depth[idx]=z;
        const p=4*idx;
        let red=r,green=g,blue=b;
        if(u0>=0){
          const tx=u0+du*u+eu*v,ty=v0+dv*u+ev*v;
          const q=((ty|0)*tw+(tx|0))*4;
          red=tex[q];green=tex[q+1];blue=tex[q+2];
          const sq=(((sv+sdv*u+sev*v)|0)*tw+((su+sdu*u+seu*v)|0))*4;
          let sr=tex[sq],sg=tex[sq+1],sb=tex[sq+2];
          if(bg(sr,sg,sb)){sr=red;sg=green;sb=blue}
          if(bg(red,green,blue)){red=sr;green=sg;blue=sb}
          const a=Math.max(0,Math.min(1,(bw+db*u+eb*v-cut)/.115+.5));
          const mix=a*a*(3-2*a);
          red+=(sr-red)*mix;green+=(sg-green)*mix;blue+=(sb-blue)*mix;
          if(bg(red,green,blue)&&(b>40||r<207)){red=.76*r;green=.76*g;blue=.76*b}
          const lx=Math.abs(tx-570),ly=Math.abs(ty-321.5+.29*(lx-27));
          if(lx>9&&lx<49&&ly<8&&red>green*1.05&&mix<.85){
            const mask=Math.max(0,Math.min(1,(8-ly)/4))*(1-mix);
            const dx=((tx-570-Math.sign(tx-570)*27)/15-rig.gaze.x*.54)*1.5;
            const dy=(ty-321.5+.29*(lx-27))/5.5+rig.gaze.y*.38;
            const hot=Math.max(0,Math.min(1,(.85-Math.hypot(dx,dy))/.67));
            red+=(Math.min(255,210+80*hot)-red)*mask;
            green+=(Math.min(255,10+245*hot)-green)*mask;
            blue+=(Math.min(255,8+245*hot)-blue)*mask
          }
        }
        pixels[p]=red*gain;pixels[p+1]=green*gain;pixels[p+2]=blue*gain;pixels[p+3]=255
      }
    }
  }
  function render(scene,cam){
    scene.updateMatrixWorld();
    scale=width/(cam.right-cam.left);
    const offsetX=width*.5-cam.position.x*scale,offsetY=height*.5+cam.position.y*scale;
    depth.fill(-Infinity);pixels.fill(0);
    for(const {mesh,verts,colors,map,sideMap,blend,ids,positions} of batches){
      if(!mesh.parent.visible || !mesh.visible)continue;
      const m=mesh.matrixWorld.elements;
      const side=m[2]/Math.hypot(m[0],m[1],m[2]);
      const front=m[10]/Math.hypot(m[8],m[9],m[10]);
      const cut=.52*front*front-.055*side*side;
      for(let t=0;t<positions.length;t+=3){
        const x=positions[t],y=positions[t+1],z=positions[t+2];
        verts[t]=offsetX+scale*(m[0]*x+m[4]*y+m[8]*z+m[12]);
        verts[t+1]=offsetY-scale*(m[1]*x+m[5]*y+m[9]*z+m[13]);
        verts[t+2]=scale*(m[2]*x+m[6]*y+m[10]*z+m[14])
      }
      for(let j=0;j<ids.length;j+=3)triangle(verts,colors,map,sideMap,blend,ids[j],ids[j+1],ids[j+2],cut)
    }
    ctx.putImageData(image,0,0);
    for(const lens of lenses){
      if(!lens.visible)continue;
      const m=lens.matrixWorld.elements,aim=lens.material.uniforms.aim.value;
      ctx.save();
      ctx.setTransform(scale*m[0],-scale*m[1],-scale*m[4],scale*m[5],offsetX+m[12]*scale,offsetY-m[13]*scale);
      ctx.shadowColor='#ff0e00';ctx.shadowBlur=10*scale;
      ctx.beginPath();ctx.ellipse(0,0,16,5.6,0,0,Math.PI*2);ctx.fillStyle='#f3180a';ctx.fill();
      ctx.beginPath();ctx.ellipse(aim.x*16,-aim.y*5.5,4.6,2.95,0,0,Math.PI*2);
      ctx.fillStyle='#fff';ctx.shadowColor='#fff';ctx.shadowBlur=4*scale;ctx.fill();ctx.restore()
    }
  }
  return {
    setPixelRatio(n){ratio=n},
    setSize(w,h){
      const s=Math.min(ratio,Math.sqrt(1150000/(w*h)));
      width=canvas.width=Math.round(w*s);height=canvas.height=Math.round(h*s);
      image=ctx.createImageData(width,height);pixels=image.data;
      depth=new Float32Array(width*height)
    },
    render
  }
}
