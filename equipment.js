// Armor markings are small raised strokes. Their baseline follows the panel.
export function stencil(line,c,text,x,y,z,size,angle=0,mirror=1){
  const glyphs={
    X:['0069','6009'],1:['023039','0969'],0:['100108195968615010'],5:['6000054555690908'],
    A:['093069','1555'],E:['60000969','0444'],U:['000819496860'],G:['60100009696535'],
    F:['600009','0454'],'.':['3839'],'-':['1454']
  };
  for(let i=0;i<text.length;i++){
    for(const path of glyphs[text[i]]||[]){
      const pts=[];
      for(let j=0;j<path.length;j+=2){
        const a=(i*8+Number(path[j]))*size*mirror,b=Number(path[j+1])*size;
        const u=x+Math.cos(angle)*a-Math.sin(angle)*b,v=y+Math.sin(angle)*a+Math.cos(angle)*b;
        pts.push([u,v,z(u,v)]);
      }
      line(c,pts,size*.74)
    }
  }
}
export function equipment(f,paint){
  const {joint,use,body,panel,flank,axle,line,rig}=f;
  const {white:W,ivory:I,grey:G,red:D,scarlet:R,wine:M,gold:Y,brass:A,black:K,ink:V,steel:S,alloy:H}=paint;
  // The boss rotates about the forearm. Coordinates across the shield are
  // relative to the fold, which runs from the crown down to the split tip.
  const shield=joint(rig.elbow1,'shield',340,845,10);
  use(shield);
  const center=y=>340+(y-830)*.094;
  const point=(u,y,z)=>[center(y)+u,y,z];
  const skin=(u,y)=>224-Math.abs(u)*.33-Math.max(0,y-842)*.049;
  function plate(c,h,d,b,outline){
    f.press(c,outline.map(([u,y])=>point(u,y,skin(u,y)+h)),d,b);
  }
  function rivet(u,y,h,r=3.3){
    const z=skin(u,y)+h;
    axle(V,point(u,y,z-3),point(u,y,z+1.3),r,r,8);
    axle(H,point(u,y,z+1.3),point(u,y,z+2),r*.56,r*.46,6);
  }
  for(const s of [-1,1]){
    const half=(c,h,d,b,pts)=>plate(c,h,d,b,pts.map(([u,y])=>[s*u,y]));
    // Structural core, rolled perimeter armor and separate tapered tips.
    half(V,-12,28,4,[[0,439],[66,465],[106,811],[42,1423],[0,1423]]);
    half(I,1,36,5,[[0,420],[74,447],[118,820],[48,1442],[42,1512],[39,1540],[28,1542],[15,1442],[0,1442]]);
    half(W,8,25,4,[[0,418],[52,431],[76,449],[96,618],[69,619],[52,478],[0,460]]);
    half(W,9,23,3,[[71,620],[96,621],[119,822],[90,841]]);
    half(W,7,25,4,[[90,842],[118,825],[87,1097],[69,1117]]);
    half(W,7,24,4,[[68,1119],[87,1100],[49,1431],[27,1432]]);
    half(G,4,11,2,[[21,1453],[44,1453],[39,1501],[29,1523]]);
    half(s<0?R:D,12,18,4,[[0,460],[55,477],[68,602],[0,592]]);
    half(D,13,17,3,[[0,594],[69,604],[90,834],[0,820]]);
    half(s<0?M:D,12,20,4,[[0,822],[89,837],[56,1147],[28,1408],[0,1408]]);
    half(D,15,8,2,[[61,861],[86,846],[56,1133],[44,1156]]);
    half(R,14,8,1,[[17,1410],[28,1410],[25,1435],[15,1435]]);
    // Locking lugs and retaining pins across the rim.
    half(I,19,38,4,[[62,636],[103,630],[110,693],[68,705]]);
    half(S,22,11,2,[[77,648],[94,645],[98,685],[81,688]]);
    half(W,27,6,1,[[80,652],[87,651],[91,683],[84,685]]);
    for(const [u,y,h] of [[59,463,8],[77,567,8],[73,647,19],[98,686,19],[103,797,9],[80,817,13],[98,865,7],[76,1078,7],[63,1176,7],[38,1401,7],[18,1393,12],[47,492,12]])
      rivet(s*u,y,h);
    // Reinforcement trusses on the inside face, with lightening pockets.
    half(S,-43,-12,3,[[8,482],[55,498],[89,812],[39,1350],[9,1405]]);
    for(const [y,end,a,b] of [[524,644,50,60],[654,784,61,74],[897,1056,72,55],[1070,1225,52,37],[1241,1340,35,23]]){
      half(K,-46,-7,2,[[17,y],[a,y+12],[b,end-16],[18,end]]);
      half(V,-49,-8,2,[[21,y+8],[a-4,y+17],[b-5,end-22],[21,end-8]]);
    }
    axle(S,point(35*s,816,166),point(22*s,720,174),10,8);
    axle(H,point(22*s,720,174),point(15*s,633,178),5,5);
    for(let j=0;j<4;j++)half(W,15,5,1,[[28+j*7,612],[32+j*7,613],[26+j*7,622],[22+j*7,621]]);
  }
  // A recessed sight port and top crossbar bridge the two faces.
  panel(K,240,44,4,[[289,521],[344,513],[367,528],[370,572],[286,568]]);
  for(let j=0;j<3;j++)panel(S,246,12,1,[[295,529+j*11],[361,532+j*11],[361,536+j*11],[295,533+j*11]]);
  for(const y of [514,563])panel(W,259,63,3,[[279,y],[371,y+3],[375,y+15],[281,y+12]]);
  for(const x of [280,358]){
    panel(I,261,65,3,[[x,514],[x+14,516],[x+17,576],[x+2,574]]);
    for(const y of [525,564])axle(S,[x+8,y,258],[x+8,y,263],2.2,2.2,6)
  }
  // Printed unit codes wrap across the central fold.
  const print=(c,pts,r)=>line(c,pts.map(p=>point(...p)),r);
  stencil(print,W,'X105',-62,714,(u,y)=>skin(u,y)+16,4.3);
  stencil(print,I,'A.E.U.G',-55,770,(u,y)=>skin(u,y)+15,2.02);
  // Eight beveled facets meet at the apex of the gilt crest.
  const star=[[0,848],[10,1032],[52,1054],[10,1071],[0,1392],[-10,1071],[-52,1054],[-10,1032]];
  plate(M,18,9,1,star);
  const tip=point(0,1054,268);
  star.forEach(([u,y],i)=>{
    const [v,t]=star[(i+1)%8];
    const p=point(u,y,skin(u,y)+21),q=point(v,t,skin(v,t)+21);
    f.tri(tip,p,q,i%2?0x1b97914:0x1ffc13e);
    line(Y,[p,q],1.6);
    if(i===0||i===4)line(0x1ffd06d,[tip,p],1.7)
  });
  // Bearing, twin braces and locking collar are visible from the back.
  for(const [a,b,r,c] of [[41,93,34,V],[84,110,45,S],[110,144,31,V],[136,153,48,H],[152,195,54,V]])
    axle(c,[340,845,a],[340,845,b],r,r,16);
  for(const s of [-1,1]){
    axle(S,[340,845,118],point(57*s,814,173),14,17,8);
    axle(V,point(s*24,886,170),point(s*14,1012,159),11,8);
    axle(H,point(s*14,1012,159),point(s*10,1190,158),5,5);
  }
  panel(S,169,36,6,[[308,777],[374,777],[391,857],[358,922],[325,914],[293,851]]);

  // Draw the beam rifle along its local bore. The animation rotates the
  // entire assembly about the grip inside the fist, including the sight.
  const rifle=joint(rig['elbow-1'],'rifle',-355,1035,62);
  use(rifle,-1);
  const x=355,z=186,graphite=0x12e3440,titanium=0x16f7885;
  const tube=(c,a,b,r,rb=r,n=16)=>axle(c,[x,a,z],[x,b,z],r,rb,n);
  const hull=(c,stations)=>body(c,stations.map(([y,w,d,k=.32,h=0])=>[y,x,z+h,w,d,k]));
  const face=(c,h,d,b,pts)=>panel(c,z+h,d,b,pts.map(([u,y])=>[x+u,y]));
  const stud=(u,y,h,r=3)=>axle(H,[x+u,y,z+h-2],[x+u,y,z+h+1.5],r,r*.75,6);
  // Grip and curved knuckle guard.
  axle(K,[x,1035,22],[x,1035,172],19,22,10);
  axle(S,[x,1035,95],[x,1035,111],24,24,10);
  flank(V,369,28,4,[[41,1064],[62,1061],[83,1100],[147,1100],[154,1130],[75,1122],[46,1107]]);
  axle(H,[x,1097,114],[x,1070,125],6,5);
  // Rear housing and shoulder rail taper into the main casting.
  hull(V,[[824,21,24],[843,31,32],[977,36,36],[1017,38,38]]);
  hull(S,[[816,17,20],[823,29,30],[843,32,34],[854,31,33]]);
  hull(graphite,[[867,32,33],[952,37,38],[972,32,34]]);
  face(S,39,13,3,[[-22,868],[22,868],[24,937],[11,953],[-23,953]]);
  face(V,41,5,1,[[-14,878],[14,878],[14,892],[-14,892]]);
  for(const u of [-16,16])stud(u,933,39);
  for(let j=0;j<3;j++)line(j?H:D,[[344,905+j*5,226],[364-j*3,905+j*5,226]],j?1:1.8);
  tube(K,960,1436,30,26);
  hull(V,[[975,31,34],[990,46,47],[1032,46,47],[1053,38,43],[1185,38,43],[1210,46,47],[1261,46,47],[1288,36,36]]);
  face(S,52,32,4,[[-43,989],[39,989],[45,1024],[30,1045],[-37,1045]]);
  face(K,54,9,2,[[-21,997],[21,997],[21,1024],[-21,1024]]);
  face(graphite,56,6,1,[[-14,1004],[14,1004],[14,1017],[-14,1017]]);
  face(graphite,45,10,2,[[-25,1052],[25,1052],[25,1186],[-25,1186]]);
  face(K,47,7,2,[[-13,1068],[13,1068],[13,1164],[-13,1164]]);
  for(let j=0;j<8;j++){
    const y=1074+11*j;
    face(S,49,6,.8,[[-11,y],[11,y],[11,y+3],[-11,y+3]]);
  }
  // The outer rail, power cell and heat sink are visible in profile.
  for(const s of [-1,1]){
    const side=(c,u,d,b,pts)=>flank(c,x+s*u,s*d,b,pts.map(([v,y])=>[z+v,y]));
    side(S,39,20,3,[[-28,853],[22,853],[31,931],[22,973],[-28,973]]);
    side(K,41,8,1,[[-17,866],[14,866],[14,932],[-16,948]]);
    for(let j=0;j<5;j++){
      const y=877+12*j;
      side(titanium,42,6,1,[[-12,y],[10,y-7],[10,y-3],[-12,y+4]]);
    }
    side(graphite,49,24,4,[[-30,980],[25,978],[41,1006],[34,1169],[25,1211],[-31,1202],[-43,1150]]);
    side(S,53,12,3,[[11,1046],[31,1046],[31,1178],[15,1195],[9,1162]]);
    side(K,52,8,2,[[-30,1054],[4,1054],[0,1166],[-28,1153]]);
    for(const [c,start,end,r] of [[V,1043,1176,11],[H,1056,1150,7],[A,1141,1148,9]]){
      axle(c,[x+s*53,start,172],[x+s*53,end,172],r,r,10);
    }
    for(const y of [1011,1235]){
      const disk=(c,a,b,r)=>axle(c,[x+s*a,y,182],[x+s*b,y,182],r,r,12);
      disk(V,40,55,20);disk(titanium,55,58,15);disk(K,58,60,11);disk(y===1011?A:paint.light,60,62,6);
    }
    for(const y of [996,1032,1202,1259,1308,1360]){
      stud((y<1270?28:20)*s,y,y<1190?52:y<1270?54:38,2.7);
    }
    side(S,39,18,3,[[-28,1279],[22,1280],[29,1306],[23,1382],[-27,1398]]);
    side(K,41,8,2,[[-19,1304],[17,1299],[17,1368],[-19,1380]]);
    for(let j=0;j<4;j++){
      const y=1320+j*13;
      side(graphite,44,5,1,[[-16,y],[15,y-8],[15,y-3],[-16,y+5]]);
    }
    face(titanium,48,20,1,[[s*28,1050],[s*33,1048],[s*33,1191],[s*28,1189]]);
  }
  flank(V,377,44,5,[[144,1112],[160,1136],[150,1283],[69,1296],[54,1255],[80,1175]]);
  flank(graphite,382,54,3,[[86,1170],[128,1162],[117,1270],[67,1282],[62,1260]]);
  for(let j=0;j<3;j++)line(S,[[383,1197+12*j,85],[383,1192+12*j,116]],2);
  // Red rangefinder in a protective cage, small stencils on the breech.
  face(S,54,35,4,[[-47,1193],[36,1193],[46,1214],[45,1265],[-46,1265]]);
  face(V,57,12,2,[[-35,1202],[28,1202],[33,1254],[-35,1254]]);
  stencil(line,I,'X105',375,1216,()=>245,1.23,0,-1);
  line(D,[[340,1237,245],[373,1237,245]],2);
  for(let i=0;i<2;i++)line(H,[[343,1243+i*4,245],[369-i*7,1243+i*4,245]],.9);
  flank(V,308,-14,2,[[153,1200],[228,1200],[240,1212],[241,1251],[220,1266],[154,1266]]);
  // Forward glass and its folded steel shroud.
  face(S,46,32,3,[[-61,1213],[-40,1213],[-40,1255],[-61,1255]]);
  axle(K,[302,1234,229],[302,1234,236],9,9,10);
  axle(paint.light,[302,1234,236],[302,1234,238],5,4,10);
  // Stepped muzzle jacket and a recessed bore with a machined lip.
  hull(graphite,[[1275,36,37],[1305,37,37],[1378,32,34],[1402,27,29]]);
  face(S,38,13,2,[[-28,1290],[28,1290],[24,1366],[-24,1366]]);
  face(K,40,6,1,[[-15,1301],[15,1301],[13,1348],[-13,1348]]);
  tube(V,1401,1595,23,17,20);
  tube(S,1465,1569,21,17,20);
  tube(graphite,1572,1646,17,16,20);
  for(const [a,b,r,c] of [[1374,1399,35,V],[1397,1406,33,S],[1415,1422,24,H],[1433,1444,26,graphite],[1456,1466,23,K],[1504,1514,22,V],[1558,1574,20,K],[1605,1611,18,S]])
    tube(c,a,b,r,r,16);
  axle(V,[328,1358,161],[327,1511,162],8,7,10);
  axle(S,[327,1497,162],[327,1521,162],8,6,10);
  line(S,[[328,1413,160],[339,1413,177]],5);
  // Annular end cap leaves the center open down to the black liner.
  const edge=(i,y,r)=>[x+r*Math.cos(i*Math.PI/10),y,z+r*Math.sin(i*Math.PI/10)];
  tube(K,1646,1647,13);
  for(const [y,r,t,q,c] of [[1640,16,1654,17,S],[1654,17,1656,12,titanium],[1656,12,1646,11,K]]){
    for(let i=0;i<20;i++){
      const a=edge(i,y,r),b=edge(i+1,y,r),d=edge(i,t,q),e=edge(i+1,t,q);
      f.tri(a,b,d,c);f.tri(b,d,e,c);
    }
  }
}
