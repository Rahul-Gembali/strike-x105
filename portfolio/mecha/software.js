// Canvas fallback for WebGL-disabled browsers. Rasterize the very same
// moving triangles, with perspective and a short screen-space shadow pass.
export function softwareRenderer(canvas,rig){
  const ctx=canvas.getContext('2d'),parts=[];
  let width,height,ratio=1,image,depth;
  rig.base.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const a=mesh.geometry.attributes;
    parts.push({mesh,pos:a.position.array,colors:a.paint.array,kind:a.finish.array,edge:a.edge.array,
      normals:a.normal.array,v:new Float32Array(a.position.array.length)});
  });
  const byte=v=>Math.min(255,Math.round(255*Math.pow(Math.max(0,v),.4545)));
  const s0=new Float32Array(3),s1=new Float32Array(3),s2=new Float32Array(3);
  function render(scene,cam){
    scene.updateMatrixWorld();
    depth.fill(-Infinity);const px=image.data;px.fill(0);
    const scale=width/(cam.right-cam.left),distance=rig.uniforms.distanceToModel.value,clay=rig.uniforms.clay.value;
    for(const {mesh,pos,colors,kind,normals,edge,v} of parts){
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
        const mat=kind[i/3],seam=edge[i]!==100||edge[i+1]!==100||edge[i+2]!==100;
        // Match the WebGL studio using the same reflective lobes. Smooth
        // vertex lighting across the rasterized triangle for turned metal.
        const shade=(k,out)=>{
          const u=normals[k],h=normals[k+1],l=normals[k+2];
          let nx=m[0]*u+m[4]*h+m[8]*l,ny=m[1]*u+m[5]*h+m[9]*l,nz=m[2]*u+m[6]*h+m[10]*l;
          const normal=(nz<0?-1:1)/Math.max(1e-6,Math.hypot(nx,ny,nz));
          nx*=normal;ny*=normal;nz*=normal;
          let vx=-(m[0]*pos[k]+m[4]*pos[k+1]+m[8]*pos[k+2]+m[12]-cam.position.x);
          let vy=-(m[1]*pos[k]+m[5]*pos[k+1]+m[9]*pos[k+2]+m[13]-cam.position.y);
          let vz=distance-(m[2]*pos[k]+m[6]*pos[k+1]+m[10]*pos[k+2]+m[14]);
          const inv=1/Math.hypot(vx,vy,vz);vx*=inv;vy*=inv;vz*=inv;
          const nv=Math.max(.005,nx*vx+ny*vy+nz*vz);
          const rx=2*nv*nx-vx,ry=2*nv*ny-vy,rz=2*nv*nz-vz;
          if(mat!==1||clay){
            const key=Math.max(0,nx*.437+ny*.764+nz*.473);
            const fill=Math.max(0,-nx*.71+ny*.36+nz*.61);
            const bounce=Math.max(0,-ny);
            const spec=(Math.pow(Math.max(0,nx*.254+ny*.312+nz*.915),38)
              +.58*Math.pow(Math.max(0,-nx*.511+ny*.12+nz*.85),76))*.21;
            for(let j=0;j<3;j++){
              const base=clay?.58:colors[k+j];
              if(!clay&&mat===2){out[j]=byte(base*2.4);continue}
              const value=base*(.064+key*1.28+fill*(.245+.038*j)+bounce*(.49-.21*j))+spec;
              out[j]=byte(value<.68?value:.68+.32*(value-.68)/(value-.36))
            }
            return;
          }
          const card=(cx,cy,cz,w,h,blur)=>{
            const a=Math.hypot(cx,cz),xx=-cz/a,xz=cx/a;
            const ux=cy*xz,uy=-a,uz=-cy*xx;
            if(rx*cx+ry*cy+rz*cz<0)return 0;
            const q=Math.max(Math.abs(rx*xx+rz*xz)-w,Math.abs(rx*ux+ry*uy+rz*uz)-h);
            const f=Math.max(0,Math.min(1,.5-q/(blur*2)));
            return f*f*(3-2*f)
          };
          const key=Math.max(0,nx*.437+ny*.764+nz*.473);
          const fill=Math.max(0,-nx*.82+ny*.23+nz*.52);
          const bounce=Math.max(0,-ny),rim=(1-nv)**4;
          const soft=card(.42,.48,.77,.45,.33,.07);
          const strip=card(-.75,.27,.60,.13,.68,.053);
          const top=card(-.16,.979,-.12,.83,.19,.07);
          const side=card(.85,.12,.51,.075,.58,.05)+card(.48,.48,-.73,.33,.55,.08)*.6;
          const horizon=Math.exp(-((ry*3.3+.29)**2));
          const env=.125+.33*Math.max(0,ry)+.17*horizon+2.65*soft+2.45*strip+2.64*top+2.8*side;
          const metal=.95;
          const clearcoat=clay||mat===1?0:(.026+.12*rim)*env;
          for(let j=0;j<3;j++){
            const base=clay?.58:colors[k+j];
            if(!clay&&mat===2){out[j]=byte(base*2.4);continue}
            const f0=.04*(1-metal)+Math.max(.026,Math.min(.86,base+.018))*metal;
            const reflection=(env+Math.max(0,-ry)*(1.15-.49*j))*(f0+(1-f0)*rim*.74)*.83;
            const value=base*(.067+key*1.52+fill*.32+bounce*(.51-.21*j))*(1-.73*metal)+reflection+clearcoat;
            out[j]=byte(value<.68?value:.68+.32*(value-.68)/(value-.36))
          }
        };
        shade(i,s0);shade(i+3,s1);shade(i+6,s2);
        const dr=s1[0]-s0[0],dg=s1[1]-s0[1],db=s1[2]-s0[2],
              er=s2[0]-s0[0],eg=s2[1]-s0[1],eb=s2[2]-s0[2];
        for(let row=c;row<=d;row++){
          let r=(a-x)*dx+(row-y)*dy,s=(a-x)*ex+(row-y)*ey;
          for(let col=a,j=row*width+a;col<=b;col++,j++,r+=dx,s+=ex){
            if(r<-.0001||s<-.0001||r+s>1.0001)continue;
            const dist=z+r*(v[i+5]-z)+s*(v[i+8]-z);
            if(dist<=depth[j])continue;
            depth[j]=dist;
            const p=j*4;
            let gain=1,metalEdge=0;
            if(seam){
              const t=1-r-s;
              const distance=Math.min(t*edge[i]+r*edge[i+3]+s*edge[i+6],
                t*edge[i+1]+r*edge[i+4]+s*edge[i+7],t*edge[i+2]+r*edge[i+5]+s*edge[i+8]);
              gain=distance<.62?.67:distance<1.7?1.10:1;
              if(!clay&&mat===1&&distance>.7&&distance<2.2)metalEdge=9+((col^row)&3)*2
            }
            px[p]=(s0[0]+r*dr+s*er)*gain+metalEdge;px[p+1]=(s0[1]+r*dg+s*eg)*gain+metalEdge;px[p+2]=(s0[2]+r*db+s*eb)*gain+metalEdge;px[p+3]=255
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
    ctx.putImageData(image,0,0);
    if(!clay){
      ctx.save();ctx.globalCompositeOperation='lighter';
      for(const s of [-1,1]){
        const o=rig['optic'+s].matrixWorld.elements, k=scale/(1-o[14]/distance);
        const x=width*.5+k*(o[12]-cam.position.x),y=height*.5-k*(o[13]-cam.position.y);
        if(x<0||x>=width||y<0||y>=height||depth[Math.floor(y)*width+Math.floor(x)]>o[14]*k+12*k)continue;
        const radius=24*k,halo=ctx.createRadialGradient(x,y,0,x,y,radius);
        halo.addColorStop(0,'#ff593dca');halo.addColorStop(.45,'#ff10004a');halo.addColorStop(1,'#ff100000');
        ctx.fillStyle=halo;ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
      }
      ctx.restore()
    }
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
