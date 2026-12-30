import * as T from './three.js';
// Bake visibility at assembly time. The atlas stores depth, never paint.
// Each of 16 orthographic maps uses a different direction on the sphere.
// Sampling in bind space keeps the crevice shadows fixed to the rigid part.
export function bake(rig){
  const size=512,stride=size*4,scale=(size-10)/2380;
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=stride;
  const ctx=sheet.getContext('2d'),image=ctx.createImageData(stride,stride),pixels=image.data;
  const directions=[],horizontal=[],vertical=[],parts=[];
  rig.base.updateMatrixWorld(true);
  rig.base.traverse(o=>{
    if(!o.isMesh)return;
    const p=o.geometry.attributes.position, a=new Float32Array(p.count*3);
    const t=new T.Vector3();
    for(let i=0;i<p.count;i++){
      t.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      t.x-=570;t.y+=1080;
      t.toArray(a,3*i)
    }
    o.geometry.setAttribute('rest',new T.Float32BufferAttribute(a,3));
    if(o.parent!==rig.shield&&o.parent!==rig.rifle)parts.push(a)
  });
  const depth=new Float32Array(size*size);
  for(let j=0;j<16;j++){
    const z=(j+.5)/8-1,r=Math.sqrt(1-z*z),a=j*2.399963;
    const n=new T.Vector3(r*Math.cos(a),z,r*Math.sin(a));
    const u=new T.Vector3(-Math.sin(a),0,Math.cos(a)),v=n.clone().cross(u);
    directions.push(n);horizontal.push(u.clone().multiplyScalar(scale/size));vertical.push(v.clone().multiplyScalar(scale/size));
    depth.fill(-1500);
    for(const p of parts){
      const data=new Float32Array(p.length);
      for(let k=0;k<p.length;k+=3){
        const x=p[k],y=p[k+1],z=p[k+2];
        data[k]=(u.x*x+u.z*z)*scale+.5*size-.5;
        data[k+1]=(v.x*x+v.y*y+v.z*z)*scale+.5*size-.5;
        data[k+2]=n.x*x+n.y*y+n.z*z;
      }
      for(let k=0;k<p.length;k+=9){
        const x=data[k],y=data[k+1],z=data[k+2];
        const bx=data[k+3],by=data[k+4],cx=data[k+6],cy=data[k+7];
        const d=(bx-x)*(cy-y)-(by-y)*(cx-x);
        if(Math.abs(d)<.01)continue;
        const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx))),x1=Math.min(size-1,Math.floor(Math.max(x,bx,cx)));
        const y0=Math.max(0,Math.ceil(Math.min(y,by,cy))),y1=Math.min(size-1,Math.floor(Math.max(y,by,cy)));
        const dx=(cy-y)/d,dy=(x-cx)/d,ex=(y-by)/d,ey=(bx-x)/d;
        for(let b=y0;b<=y1;b++){
          let h=(x0-x)*dx+(b-y)*dy,l=(x0-x)*ex+(b-y)*ey;
          for(let f=x0,i=b*size+x0;f<=x1;f++,i++,h+=dx,l+=ex){
            if(h<0||l<0||h+l>1)continue;
            depth[i]=Math.max(depth[i],z+h*(data[k+5]-z)+l*(data[k+8]-z))
          }
        }
      }
    }
    const off=(j%4)*size+Math.floor(j/4)*stride*size;
    for(let i=0;i<depth.length;i++){
      const m=(off+(i%size)+Math.floor(i/size)*stride)*4,q=Math.round((depth[i]+1500)*20);
      pixels[m]=q>>8;pixels[m+1]=q&255;pixels[m+3]=255
    }
  }
  ctx.putImageData(image,0,0);
  const map=new T.CanvasTexture(sheet);map.flipY=false;map.generateMipmaps=false;map.minFilter=map.magFilter;
  Object.assign(rig.uniforms,{depthMap:{value:map},directions:{value:directions},horizontal:{value:horizontal},vertical:{value:vertical}});
}
