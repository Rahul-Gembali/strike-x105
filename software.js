// Canvas fallback for WebGL-disabled browsers. Rasterize the very same
// moving triangles, with perspective and a short screen-space shadow pass.
export function softwareRenderer(canvas,rig){
  const ctx=canvas.getContext('2d'),parts=[];
  let width,height,ratio=1,image,depth;
  rig.base.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const a=mesh.geometry.attributes;
    parts.push({mesh,pos:a.position.array,colors:a.paint.array,kind:a.finish.array,
      normals:a.normal.array,v:new Float32Array(a.position.array.length)});
  });
  const byte=v=>Math.min(255,Math.round(255*Math.pow(Math.max(0,v),.4545)));
  function render(scene,cam){
    scene.updateMatrixWorld();
    depth.fill(-Infinity);const px=image.data;px.fill(0);
    const scale=width/(cam.right-cam.left),distance=rig.uniforms.distanceToModel.value,clay=rig.uniforms.clay.value;
    for(const {mesh,pos,colors,kind,normals,v} of parts){
      if(!mesh.parent.visible)continue;
      const m=mesh.matrixWorld.elements;
      for(let i=0;i<pos.length;i+=3){
        const x=pos[i],y=pos[i+1],z=pos[i+2],d=m[2]*x+m[6]*y+m[10]*z+m[14];
        const k=scale/Math.max(.5,1-d/distance);
        v[i]=width*.5+k*(m[0]*x+m[4]*y+m[8]*z+m[12]-cam.position.x);
        v[i+1]=height*.5-k*(m[1]*x+m[5]*y+m[9]*z+m[13]-cam.position.y);
        v[i+2]=d*k;
      }
      for(let i=0;i<v.length;i+=9){
        const x=v[i],y=v[i+1],z=v[i+2],bx=v[i+3],by=v[i+4],cx=v[i+6],cy=v[i+7];
        const a=Math.max(0,Math.ceil(Math.min(x,bx,cx))),b=Math.min(width-1,Math.floor(Math.max(x,bx,cx)));
        const c=Math.max(0,Math.ceil(Math.min(y,by,cy))),d=Math.min(height-1,Math.floor(Math.max(y,by,cy)));
        if(b<a||d<c)continue;
        const det=(bx-x)*(cy-y)-(by-y)*(cx-x);if(Math.abs(det)<.001)continue;
        const dx=(cy-y)/det,dy=(x-cx)/det,ex=(y-by)/det,ey=(bx-x)/det;
        const u=normals[i],h=normals[i+1],l=normals[i+2];
        const nz=m[2]*u+m[6]*h+m[10]*l,sign=nz<0?-1:1;
        const nx=sign*(m[0]*u+m[4]*h+m[8]*l),ny=sign*(m[1]*u+m[5]*h+m[9]*l);
        const key=Math.max(0,nx*.475+ny*.72+Math.abs(nz)*.51);
        const fill=Math.max(0,-nx*.71+ny*.36+Math.abs(nz)*.61);
        const bounce=Math.max(0,-ny),mat=kind[i/3];
        const spec=Math.pow(Math.max(0,nx*.30+ny*.49+Math.abs(nz)*.815),36)*(mat===1?.34:.13);
        const rgb=j=>{
          const base=clay ? .58 : colors[i+j];
          if(!clay&&mat===2)return byte(base*2.4);
          return byte(base*(.085+key+fill*(.31+.038*j)+bounce*(.43-.19*j))+spec)
        };
        const red=rgb(0),green=rgb(1),blue=rgb(2);
        for(let row=c;row<=d;row++){
          let r=(a-x)*dx+(row-y)*dy,s=(a-x)*ex+(row-y)*ey;
          for(let col=a,j=row*width+a;col<=b;col++,j++,r+=dx,s+=ex){
            if(r<-.0001||s<-.0001||r+s>1.0001)continue;
            const dist=z+r*(v[i+5]-z)+s*(v[i+8]-z);
            if(dist<=depth[j])continue;
            depth[j]=dist;
            const p=j*4;px[p]=red;px[p+1]=green;px[p+2]=blue;px[p+3]=255
          }
        }
      }
    }
    const offsets=[2,-2,2*width,-2*width,6*width+6,6*width-6,6-6*width,-6-6*width,12,-12,12*width,-12*width];
    for(let j=0;j<depth.length;j++){
      if(depth[j]===-Infinity)continue;
      let ao=1;
      for(let k=0;k<offsets.length;k++){
        const dz=depth[j+offsets[k]]-depth[j];
        if(dz>3+Math.floor(k/4)*5&&dz<170*scale)ao-=.044
      }
      px[j*4]*=ao;px[j*4+1]*=ao;px[j*4+2]*=ao
    }
    ctx.putImageData(image,0,0)
  }
  return {
    setPixelRatio(n){ratio=n},
    setSize(w,h){
      const k=Math.min(ratio,Math.sqrt(1200000/(w*h)));
      width=canvas.width=Math.round(k*w);height=canvas.height=Math.round(k*h);
      image=ctx.createImageData(width,height);depth=new Float32Array(width*height)
    },render
  }
}
