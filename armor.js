// Dimensions use the 1151 x 2048 livery atlas as the front elevation.
// +Z points out of the screen. All assembly pivots are given in rest coordinates.
import {addProfiles} from './profiles.js?v=4';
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
    batches.set(g,{pos:[],uv:[],paint:[]}); return g;
  }
  // Front faces sample the baked paint and wear. Return faces have their own
  // metal finish. Lighting is in view space to keep the softboxes stationary.
  const paint=new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas}},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 paint;
      varying vec2 st;
      varying vec3 base,n,local;
      void main(){
        local=position; st=uv; base=paint; n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 st;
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
          // Suppress the yellow studio sweep at the edge of a UV island.
          if(c.r>.91 && c.g>.37 && c.b<.013 && (base.b>.02 || base.r<.63)) c=base*.62;
          
          vec2 px=vec2(st.x,1.-st.y)*vec2(2091.,2048.);
          float lensX=abs(px.x-570.);
          float lensY=abs(px.y-321.5+.29*(lensX-27.));
          if(lensX>9. && lensX<46. && lensY<8. && px.y<338. && c.r>c.g*1.05){
            c=mix(c,vec3(.47,.001,.001),1.-smoothstep(4.,8.,lensY));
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
    for(const [x,y,z,u=x,v=y] of [a,b,c]){
      buf.pos.push(x-p.x,-y-p.y,z-p.z);
      // In the front reference both forearms are covered by equipment.
      // Use clean armor from the profile sheet even when the arm is turned.
      if(texture&&g.name.startsWith('elbow')&&u===x&&y>=745){
        const fist=y>=973;
        const center=fist?922:Math.min(937,891+(y-745)*.224);
        const t=T.MathUtils.clamp((570+Math.abs(x-570)-center)/(fist?93:153)+.5,0,1);
        const a=T.MathUtils.clamp((y-745)/225,0,1);
        const tu=fist?190+57*t:235-30*a+53*t;
        const tv=fist?751+(y-973)*.77:568+163*a;
        buf.uv.push((1151+(g.name==='elbow1'?tu:939-tu))/2091,1-tv/2048);
      }else buf.uv.push(texture?u/2091:-1,1-v/2048);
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
  const sides=[-1,1];
  const mirror=(s,loop)=>loop.map((v,i)=>i%2?v:570+s*(v-570));
  // Power spine, revolving collar and backpack.
  shell(torso,ink,140,[[390,527,613,16,16,80],[412,478,663,20],[530,378,761,23],[678,402,737,16,23,92],[704,428,712,8,20,72]]);
  rod(torso,ink,[570,434,6],[570,355,6],60);
  for(let y=381;y<419;y+=11)rod(torso,steel,[570,y,6],[570,y+4,6],63);
  for(const s of sides){
    const x=u=>570+s*(u-570),m=p=>mirror(s,p);
    const rows=a=>a.map(([y,l,r,...h])=>[y,Math.min(x(l),x(r)),Math.max(x(l),x(r)),...h]);
    shell(torso,pearl,36,rows([[214,781,799,-153,7],[220,777,806,-152,10],[228,773,807,-151,12],
      [265,764,799,-145,13],[360,741,772,-124,13],[391,732,766,-116,12],[433,722,757,-110,10]]));
    plate(torso,steel,-50,77,m([718,384,763,400,752,463,698,458]));
    plate(torso,ink,44,116,m([685,385,725,389,735,445,663,445]));
    shell(waist,ink,172,rows([[587,569,706,89,17,144],[640,569,713,93],[701,569,692,97],[783,569,712,103]]));
    plate(waist,red,(x,y)=>132-(y-688)*.17,49,m([629,602,704,591,712,640,692,683,622,695]));
    plate(waist,red,129,55,m([629,694,683,681,693,701,706,771,610,782]));
    plate(torso,navy,142,110,m([585,432,720,420,753,438,759,525,754,611,729,641,634,604,599,690]));
    plate(torso,navy,(u,y)=>199-.35*(y-470)-Math.abs(u-670*s-(1-s)*570)*.34,80,
      m([654,416,717,423,750,434,730,525,624,536,608,492]));
    plate(torso,gold,(x,y)=>175+.22*(y-410),34,m([615,456,638,394,647,391,664,417,632,480]));
    // Recessed cooling block with separate vanes
    plate(torso,ink,187,65,m([623,517,722,507,737,536,734,595,633,611,613,591]));
    plate(torso,gold,195,10,m([630,528,721,517,727,580,634,598]));
    for(let i=0;i<2;i++){
      let y=554+i*21;
      plate(torso,gold,201,7,m([638,y,720,y-12,720,y-7,638,y+5]),.65)
    }
  }
  shell(waist,red,90,[[566,526,607,157],[650,527,609,154],[744,531,604,150]]);
  for(const s of sides)plate(waist,navy,161,54,mirror(s,[598,554,629,546,624,662,613,752,598,752]));
  plate(torso,red,151,47,[511,422,628,422,612,461,520,461]);
  shell(torso,navy,83,[[452,514,621,195,17],[469,505,631,211,21],[544,524,611,229,22],[567,531,602,213,15]]);
  // Helmet liner, molded dome, cheeks and respirator
  shell(head,pearl,73,[[229,539,601,12],[249,514,626,34],[281,497,643,52],[322,494,646,53],[358,502,638,55],[379,519,621,52]]);
  shell(head,pearl,117,[[211,558,582,44,10,24],[217,537,603,66,25,66],[235,515,625,85,34],
    [266,499,641,106,49],[299,492,648,124,58],[322,501,639,130,54],[351,518,622,112,42],[383,542,598,108,20]]);
  for(const s of sides){
    const m=p=>mirror(s,p);
    // Layered ear actuator with a dark hub and a polished center cap.
    const ear=sideX=>570+s*sideX;
    for(const [lo,hi,r,c] of [[59,76,32,steel],[76,80,28,ink],[80,83,22,pearl],[83,85,13,steel],[85,86,7,ink]])
      rod(head,c,[ear(lo),333,42],[ear(hi),333,42],r);
    plate(head,pearl,83,32,m([634,278,659,291,664,334,657,375,648,381,619,389,624,299]));
    plate(head,ink,88,12,m([641,301,654,302,657,328,641,335,641,339,657,338,652,369,635,378]),.8);
    plate(head,pearl,(x,y)=>124-Math.abs(x-570)*.27,23,
      m([632,287,640,308,636,335,629,344,628,389,620,395,610,394,609,343,624,327]));
    plate(head,ink,130,13,m([570,312,627,300,622,326,598,344,570,335]),.4);
    plate(head,pearl,(u,y)=>151-Math.abs(u-570)*.52,17,
      m([570,293,605,277,632,299,629,304,570,322]),.6);
  }
  shell(head,pearl,46,[[334,563,577,150,5],[341,539,601,154,14],[354,541,599,158,17],[376,546,594,155,15],[390,558,582,144,9]]);
  shell(head,red,33,[[368,567,573,161,3],[377,562,578,169,6],[397,561,579,165,6],[404,564,576,160,5]]);
  shell(head,pearl,65,[[177,557,583,113,4,34],[191,553,587,124,7,52],[221,549,591,112,8],[258,546,594,141,8]]);
  plate(head,ink,135,14,[558,193,582,193,586,245,554,245],1);
  for(const s of sides){
    plate(head,gold,(u,y)=>153+(276-y)*.63,(x,y)=>Math.max(1,(y-175)*.115),mirror(s,[593,276,626,176,610,263,597,287]),.25);
    plate(head,pearl,(u,y)=>150+Math.abs(u-570)*.64,(x,y)=>Math.max(1,(y-175)*.135),mirror(s,[586,265,609,253,730,176,615,273,589,294]),.6);
  }
  
  for(const s of sides){
    // Crown beacon frame, louvered cheek vents and a brass hinge.
    for(let i=0;i<3;i++){
      const y=306+i*22;
      plate(head,steel,91,8,mirror(s,[642,y,653,y-2,653,y+1,642,y+3]),.32)
    }
    rod(head,ink,[570+62*s,278,77],[570+62*s,278,101],5.7);
    rod(head,gold,[570+62*s,278,101],[570+62*s,278,102],3.1);
    rod(head,steel,[570+62*s,278,102],[570+62*s,278,103],1.45);
  }
  plate(head,red,169,19,[552,245,587,245,592,292,570,317,548,292],1);
  for(const s of sides)plate(head,red,(u,y)=>183-Math.abs(u-570)*.55,21,mirror(s,[570,293,589,275,589,295,570,316]),.3);
  // Load-bearing frame, flared hip skirts, independent arms and greaves.
  shell(hip,ink,174,[[743,468,672,96],[818,414,726,96],[947,460,680,85],[1019,540,600,75]],false);
  for(const s of sides){
    const x=u=>570+s*(u-570),m=p=>mirror(s,p);
    const rows=a=>a.map(([y,l,r,...h])=>[y,Math.min(x(l),x(r)),Math.max(x(l),x(r)),...h]);
    const shoulder=hinge(torso,'arm'+s,x(788),488,0);
    const elbow=hinge(shoulder,'elbow'+s,x(873),722,0);
    const foot=hinge(root,'foot'+s,x(886),1800,36);
    const leg=hinge(foot,'leg'+s,x(886),1800,36);
    rod(torso,steel,[x(721),495,0],[x(829),495,0],67);
    for(let u=749;u<822;u+=12)rod(torso,ink,[x(u),495,0],[x(u+7),495,0],76);
    shell(shoulder,ink,159,rows([[421,764,884,65],[484,756,925,91],[565,792,892,88],[684,828,908,86],[759,835,917,65]]));
    plate(shoulder,navy,(u,y)=>132-.38*(y-410),105,m([782,407,814,366,851,357,964,329,987,371,958,421,921,527,821,567,790,545]));
    plate(shoulder,navy,(u,y)=>166-.33*Math.abs(u-x(866)),78,m([795,406,844,386,946,362,964,409,936,438,913,503,814,550,801,527]));
    plate(shoulder,navy,161,17,m([797,408,855,389,876,398,855,435,800,453]));
    plate(shoulder,ink,96,29,m([813,544,912,499,919,526,817,564]));
    shell(shoulder,pearl,143,rows([[529,815,892,88],[559,799,901,93],[616,814,915,106],[658,824,918,102],[695,838,907,81]]));
    plate(shoulder,pearl,115,37,m([821,567,884,549,905,626,899,671,845,690]),1);
    rod(shoulder,ink,[x(823),725,0],[x(923),725,0],45);
    rod(shoulder,steel,[x(838),725,0],[x(903),725,0],51);
    plate(elbow,steel,59,46,m([820,711,843,699,851,747,828,757]),.7);
    shell(elbow,steel,106,rows([[651,852,896,111],[713,846,915,109],[773,850,925,112],[815,877,926,113]]));
    shell(elbow,pearl,156,rows([[745,892,938,63,18,105],[770,838,963,108],[810,832,976,126],[870,848,996,126],[940,861,1016,106],[979,883,985,96]]));
    plate(elbow,pearl,130,43,m([840,806,897,793,911,871,929,944,879,959]),1);
    shell(elbow,ink,109,rows([[960,898,980,72],[992,897,971,95],[1018,877,973,96],[1054,872,973,89],[1078,901,957,74],[1086,921,940,64]]));
    if(s===1)plate(elbow,steel,117,48,[903,981,919,990,890,1057,874,1053,862,1043,868,1021]);
    // Pelvis articulation and skirt panels
    plate(hip,steel,51,140,m([662,709,726,712,792,821,817,980,715,929,655,922]));
    plate(hip,pearl,108,85,m([714,768,760,746,786,789,824,966,812,999,786,966,745,863]));
    plate(hip,navy,117,56,m([778,948,800,921,824,963,814,998,800,989]));
    plate(hip,pearl,(u,y)=>186+.1*(y-810)-.26*Math.abs(u-x(660)),56,m([611,774,700,759,752,932,708,968,631,1030,618,1024]));
    plate(hip,navy,(u,y)=>212+.08*(y-822)-.24*Math.abs(u-x(660)),51,m([615,771,694,759,715,775,736,868,707,875,701,915,638,950,618,928]));
    plate(hip,navy,217,30,m([620,772,700,760,690,816,617,849]),1);
    const thigh=hinge(leg,'thigh'+s,x(773),1255,0);
    shell(thigh,pearl,184,rows([[919,633,752,80],[988,624,778,107],[1085,650,804,128],[1142,668,818,117],[1197,685,831,86,24,163],[1245,716,834,60,24,110]]));
    plate(thigh,pearl,134,60,m([685,1005,759,967,786,1096,724,1114]),1);
    plate(thigh,pearl,138,48,m([724,1114,786,1096,792,1134,736,1153]),1);
    rod(leg,ink,[x(691),1255,0],[x(854),1255,0],58);
    rod(leg,steel,[x(701),1255,0],[x(838),1255,0],69);
    for(const [u,v,r,c] of [[686,695,43,ink],[689,697,33,steel],[683,689,23,ink],[850,858,44,ink],[858,861,35,steel],[861,864,21,ink]])
      rod(leg,c,[x(u),1255,0],[x(v),1255,0],r);
    shell(leg,pearl,203,rows([[1265,733,835,71,20,119],[1314,704,872,83],[1389,688,900,122],[1450,698,903,128],[1500,718,893,112],[1556,760,897,110],[1615,773,918,110],[1683,771,976,131],[1732,781,990,119],[1800,824,943,75]]));
    plate(leg,ink,87,42,m([699,1216,755,1205,780,1303,712,1315,697,1293]),1);
    plate(leg,steel,92,28,m([830,1207,850,1229,851,1279,830,1306,808,1210]),1);
    plate(leg,pearl,147,84,m([703,1351,740,1309,826,1381,792,1461,731,1508,705,1448]));
    plate(leg,pearl,139,66,m([822,1321,867,1312,897,1389,885,1506,852,1493]));
    shell(leg,navy,151,rows([[1157,756,809,146,20],[1175,734,818,165],[1213,738,830,194,39],[1305,751,854,218,53],[1387,785,867,212,48],[1463,813,865,171],[1498,834,861,159]]));
    plate(leg,navy,(x,y)=>179+(y-1180)*.31,27,m([761,1192,812,1180,851,1299,790,1313]));
    plate(leg,ink,(x,y)=>206-(y-1380)*.39,35,m([815,1391,853,1382,866,1455,858,1500,838,1504]));
    plate(leg,pearl,(u,y)=>147+.13*(y-1550),51,m([789,1473,862,1501,933,1679,856,1701,825,1742,801,1712]));
    shell(foot,ink,195,rows([[1680,791,962,113],[1740,773,991,127],[1844,786,991,122],[1902,776,979,119]]));
    rod(foot,steel,[x(760),1800,39],[x(1000),1800,39],43);
    plate(foot,steel,160,29,m([755,1776,771,1758,789,1759,815,1792,802,1853,770,1842,754,1815]),.8);
    plate(foot,pearl,181,35,m([768,1767,790,1747,817,1761,856,1720,974,1706,995,1727,1016,1788,998,1815,974,1786,894,1796,855,1848,799,1852,761,1822]));
    shell(foot,red,243,rows([[1845,793,933,73,20,140],[1867,762,1000,104,24,210],[1919,748,1034,179],[1944,755,1050,209],[1975,821,1067,226],[1992,936,1058,221]]));
    plate(foot,pearl,(u,y)=>139+(y-1800)*.65,63,m([850,1828,898,1801,978,1794,1029,1909,921,1929,874,1907]));
    plate(foot,red,(x,y)=>Math.min(237,158+(y-1850)*.93),41,m([919,1915,1031,1905,1069,1974,1060,1988,940,1994,914,1981,817,1955,811,1878,836,1858,867,1905,895,1923]));
  }
  shell(hip,pearl,138,[[751,536,598,175,9],[767,524,608,209,13],[850,522,609,224,15],[964,527,604,228,16],[993,539,594,222,10]]);
  plate(hip,red,232,33,[536,765,596,765,594,845,539,845]);
  plate(hip,gold,237,12,[548,781,566,794,583,780,579,792,570,800,566,818,561,803],.6);
  const shield=hinge(rig.elbow1,'shield',969,845,170);
  rod(shield,steel,[926,821,26],[982,815,228],33);
  shell(shield,pearl,114,[[428,982,1003,202,5],[436,952,1012,209,14],[461,949,1060,217,18],[528,947,1076,229],[682,935,1103,252],[830,932,1135,264],[862,941,1137,259],[958,969,1135,251],[1106,984,1132,245],[1405,1033,1126,218],[1440,1038,1126,207]]);
  plate(shield,pearl,208,65,[1027,1341,1084,1402,1070,1548,1057,1551,1040,1478]);
  plate(shield,pearl,213,67,[1100,1392,1125,1396,1123,1539,1115,1541]);
  plate(shield,red,(x,y)=>285-Math.abs(y-830)*.073,61,[990,477,1007,471,1074,503,1106,688,1120,735,1137,858,1126,1403,1065,1406,1022,1091,1012,942,975,830,984,701]);
  plate(shield,pearl,273,46,[1008,521,1032,519,1093,549,1100,588,1078,605,1013,574]);
  plate(shield,pearl,289,58,[937,634,1027,656,1040,708,997,710,934,702]);
  plate(shield,gold,(x,y)=>302-Math.abs(y-830)*.09,29,[1094,866,1110,1053,1130,1066,1110,1075,1108,1445,1101,1446,1091,1076,1060,1053,1091,1045],.8);
  const gun=hinge(rig['elbow-1'],'rifle',204,1017,123);
  rod(gun,ink,[181,1008,29],[186,1022,187],34);
  shell(gun,ink,95,[[817,224,256,141,8],[847,181,261,171],[966,146,239,181],[1029,126,220,193],[1107,112,204,202],[1209,83,195,212],[1254,74,173,213],[1398,44,129,206],[1424,60,108,202]]);
  plate(gun,steel,216,58,[190,862,234,879,202,1009,149,999]);
  plate(gun,steel,223,69,[130,1014,180,1022,161,1095,115,1089,113,1061]);
  plate(gun,steel,224,52,[82,1203,155,1215,183,1250,174,1302,61,1272]);
  plate(gun,ink,174,78,[208,1057,227,1171,209,1247,178,1249,159,1204]);
  shell(gun,ink,48,[[1401,65,108,192,14],[1447,49,99,193,15],[1518,32,75,192,13],[1531,29,67,191,13],[1606,9,47,191,12],[1641,1,31,190,9],[1648,7,26,189,7]]);
  addProfiles(rig,quad,face,rod,shell);
  for(const [part,{pos,uv,paint:colors}] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('paint',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,paint);
    mesh.name=part.name+' armor';part.add(mesh)
  }
  rig.optics=sides.map(s=>optic(head,s));
  return rig
}

// Move a white-hot tracking core inside each fixed red optical aperture.
function optic(head,side){
  const uniform={value:new T.Vector2()};
  const material=new T.ShaderMaterial({
    uniforms:{aim:uniform},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v; uniform vec2 aim;
    void main(){
      vec2 p=v*2.-1.;
      float aperture=1.-smoothstep(.74,1.,abs(p.y)+.39*pow(abs(p.x),3.));
      float core=length((p-aim)*vec2(1.82,1.06));
      float hot=1.-smoothstep(.22,.91,core);
      vec3 c=mix(vec3(.41,.005,.0),vec3(.92,.045,.022),aperture);
      c+=vec3(.65,1.52,1.7)*hot;
      gl_FragColor=vec4(c,aperture);
    }`,transparent:true,depthWrite:false,side:T.DoubleSide
  });
  const eye=new T.Mesh(new T.PlaneGeometry(33,11.2),material);
  eye.rotation.z=side*.29;
  eye.position.set(570+side*27,-321.5,134).sub(head.origin);
  head.add(eye);
  const canvas=document.createElement('canvas');canvas.height=canvas.width=96;
  const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'#ff3a2599');grad.addColorStop(.29,'#ff101061');grad.addColorStop(1,'#f0000000');
  ctx.fillStyle=grad;ctx.fillRect(0,0,96,96);
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
  glow.scale.set(58,32,1);glow.position.copy(eye.position);glow.position.z+=9;head.add(glow);
  return (x,y,power,angle)=>{
    const visible=side*Math.sin(angle)<.62 && Math.cos(angle)>.29;
    eye.visible=glow.visible=visible;
    uniform.value.set(x*.57,y*.35);
    glow.position.x=eye.position.x+x*7;
    glow.position.y=eye.position.y+y*2.5;
    glow.material.opacity=power
  }
}
