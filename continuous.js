// Contoured closed shells with a common front/profile UV layout.
// A ring is a rounded rectangle with a more angular crown than the back.
// Coordinates match the original front elevation. Each part is independently
// articulated at the existing mechanical pivot.
const pearl=0xd3cfc9, navy=0x17389c, red=0xa9241e, ink=0x191c24, steel=0x53535c, gold=0xca9b3b;
export function buildContinuous(rig,hinge,face,quad,rod,plate){
  const {thorax:t,waist:w,pelvis:p,head:h,base}=rig;
  const X=(s,x)=>570+s*(x-570);
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  // [y, leftX, rightX, frontZ, backZ, profileLeftU, profileRightU, profileV]
  // The front and side textures share the same shell.
  // Each half-section runs from the front ridge to the rear seam. A row
  // can specify where the narrow front ridge blends into the wider casing.
  // This is one manifold surface even at the bent knee and ankle.
  function halfSection([y,l,r,f,b,u0,u1,v,fl,fr,depth],sign,shape,n){
    const cx=(l+r)*.5, edge=sign<0?l:r;
    if(fl===undefined){
      const pow=x=>Math.sign(x)*Math.pow(Math.abs(x),shape);
      return Array.from({length:n+1},(_,i)=>{
        const a=i*Math.PI/n;
        return [cx+(edge-cx)*pow(Math.sin(a)),.5-.5*pow(Math.cos(a))]
      })
    }
    const nose=(fl+fr)*.5,lip=sign<0?fl:fr, d=(f-depth)/(f-b);
    const path=[[nose,0],[nose*.3+lip*.7,.026],[lip,.085],
      [lip*.88+edge*.12,d*.74],[lip*.74+edge*.26,d],
      [lip*.37+edge*.63,d+.07],[edge*.95+lip*.05,d+.165],
      [edge,d+.24],[edge*.95+cx*.05,.81],[edge*.74+cx*.26,.94],
      [edge*.43+cx*.57,.99],[cx,1]];
    return path;
  }
  function loft(part,color,rows,{s=0,shape=.74,frontMap,detail=24,profile=true,align,edgeMap,sculpt}={}){
    const rings=[];
    const sideU=(side,u)=>1151+(side>0?u:939-u);
    for(let q=0;q<rows.length-1;q++){
      const a=rows[q],b=rows[q+1];
      const segments=Math.max(1,Math.ceil(Math.abs(b[0]-a[0])/38));
      for(let j=0;j<segments;j++)rings.push(a.map((v,k)=>v+(b[k]-v)*j/segments))
    }
    rings.push(rows.at(-1));
    const ringVertices=rings.map(row=>{
      const [y,l,r,f,b,u0,u1,v]=row;
      const half=sign=>halfSection(row,sign,shape,detail/2).map(([u,t])=>{
        const x=s?X(s,u):u, z=f+(b-f)*(sculpt?sculpt(t,y):t);
        const [fu,fv]=frontMap?frontMap(u,y):[x,y];
        
        // Register corresponding landmarks in the two photographs on the
        // same vertices (notably the optical slit and radiator openings).
        const a=align?align(t,Math.abs(x-570),y,u0,u1):u0+(u1-u0)*t;
        const su=profile?sideU(s||sign,a):edgeMap?edgeMap(u,y,t,l,r):fu;
        return [x,y,z,fu,fv,su,profile?v:fv,profile||edgeMap?t:0];
      });
      // Duplicate only the UV seam. No triangle crosses from one photograph
      // in the profile atlas to the other, even at the two center vertices.
      return [half(-1),half(1)];
    });
    for(let j=1;j<ringVertices.length;j++){
      for(let k=0;k<2;k++){
        const a=ringVertices[j-1][k],b=ringVertices[j][k];
        for(let i=1;i<a.length;i++){
          if(k)quad(part,a[i-1],a[i],b[i],b[i-1],color,true);
          else quad(part,a[i],a[i-1],b[i-1],b[i],color,true);
        }
      }
    }
    for(const [halves,flip] of [[ringVertices[0],true],[ringVertices.at(-1),false]]){
      const ring=[...halves[1].slice(0,-1),...halves[0].slice(1).reverse()];
      const center=[0,0,0];
      for(const v of ring)for(let i=0;i<3;i++)center[i]+=v[i]/ring.length;
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        face(part,center,flip?b:a,flip?a:b,color,false)
      }
    }
  }
  const solid=(part,c,rows,opt={})=>loft(part,c,rows,opt);
  const register=(t,mid,at,amount)=>{
    const anchored=t<mid?t*at/mid:at+(t-mid)*(1-at)/(1-mid);
    return t+amount*(anchored-t);
  };
  // Neck, face and helmet form a single envelope. Texture markings are part
  // of the shell, including the visor recess, respirator and cheek intakes.
  rod(t,ink,[570,435,6],[570,365,6],54);
  for(let y=383;y<419;y+=12)rod(t,steel,[570,y,6],[570,y+3,6],56);
  solid(h,pearl,[
    [210,552,588,50,-22,161,209,150],
    [219,532,608,71,-45,147,222,155],
    [236,513,627,93,-73,136,248,172],
    [254,503,637,105,-82,117,241,187],
    [273,493,647,116,-87,111,252,200],
    [291,477,662,128,-89,109,257,214],
    [307,474,666,134,-89,113,260,224],
    [315,475,665,127,-87,121,261,231],
    [325,477,663,122,-84,127,260,239],
    [333,479,661,130,-83,124,259,247],
    [343,481,659,137,-81,124,256,254],
    [362,485,655,132,-76,129,247,270],
    [378,494,646,129,-63,133,204,281],
    [390,519,620,135,-33,130,178,288],
    [398,553,588,134,77,131,150,293],
    [403,563,577,129,102,133,142,296]
  ],{shape:.98,detail:40,
    sculpt:(t,y)=>register(t,.095,.196,clamp((y-252)/46,0,1)*clamp((394-y)/45,0,1)),
    align:(t,x,y,a,b)=>{
    const eye=clamp((y-270)/37,0,1)*clamp((374-y)/39,0,1);
    return a+(b-a)*register(t,.095,.313,eye);
  }});
  solid(h,pearl,[
    [177,556,583,96,64,133,147,151],
    [183,553,587,106,59,132,160,155],
    [207,549,591,117,61,128,171,169],
    [232,550,590,123,69,125,173,180],
    [250,549,591,126,81,121,154,195]
  ],{shape:.52,detail:20});
  // V-fin is genuine thin hardware. It is intentionally separated from the
  // helmet shell, with a small root and no tall extrusion behind the face.
  for(const s of [-1,1]){
    const m=pts=>pts.map((v,i)=>i%2?v:X(s,v));
    plate(h,gold,(x,y)=>y>=260?119+(289-y)*.32:128+(260-y)*.37,(x,y)=>Math.max(.5,(y-175)*.054),m([593,276,626,176,610,263,597,287]),.25);
    plate(h,pearl,(x,y)=>y>=253?124+(294-y)*.21:133+(253-y)*.39,(x,y)=>Math.max(.7,(y-175)*.066),m([586,265,609,253,730,176,615,273,589,294]),.35);
  }
  // Trunk is one chest carapace and a separate articulated abdomen.
  solid(t,navy,[
    [388,424,716,20,-82,185,303,296],
    [401,411,729,65,-103,166,332,308],
    [418,385,755,98,-110,149,336,321],
    [435,376,764,126,-117,122,339,342],
    [455,373,767,141,-123,101,334,355],
    [481,375,765,162,-129,76,326,365],
    [520,381,759,178,-125,58,324,391],
    [550,382,758,192,-118,48,317,418],
    [566,387,753,182,-112,56,315,431],
    [584,390,750,162,-101,73,310,447],
    [603,396,744,142,-90,87,292,457],
    [626,404,736,117,-76,100,281,465],
    [644,422,718,93,-55,120,243,473]
  ],{shape:.83,detail:36,
    sculpt:(t,y)=>register(t,.20,.265,clamp((y-415)/85,0,1)*clamp((643-y)/36,0,1)),
    align:(t,x,y,a,b)=>{
    const vent=clamp((y-453)/57,0,1)*clamp((633-y)/41,0,1);
    return a+(b-a)*register(t,.20,.373,vent);
  }});
  solid(w,red,[
    [586,448,692,87,-46,114,235,454],
    [613,430,710,106,-73,94,243,472],
    [632,425,715,107,-78,98,240,486],
    [675,432,708,97,-75,105,236,510],
    [687,440,700,85,-68,114,233,520],
    [709,434,706,87,-70,115,230,538],
    [744,420,720,95,-76,118,227,561],
    [765,416,724,104,-78,116,233,579],
    [793,428,712,87,-55,114,223,588]
  ],{shape:.72,detail:28});
  solid(p,navy,[
    [746,411,729,80,-55,116,229,580],
    [757,388,752,100,-69,107,257,588],
    [772,372,768,120,-82,89,285,598],
    [803,358,782,129,-92,84,305,619],
    [828,349,791,137,-101,77,315,640],
    [849,338,802,148,-105,60,320,661],
    [864,334,806,151,-111,54,322,670],
    [900,319,821,144,-114,61,331,697],
    [936,309,831,136,-119,68,333,732],
    [961,314,826,129,-117,76,330,750],
    [982,329,811,121,-108,91,326,766],
    [999,371,769,111,-91,96,323,779],
    [1016,441,699,103,-43,106,168,789],
    [1028,519,621,94,38,109,125,793]
  ],{shape:.73,detail:36});
  for(const s of [-1,1]){
    const x=v=>X(s,v);
    const shoulder=hinge(t,'arm'+s,x(788),488,0);
    const elbow=hinge(shoulder,'elbow'+s,x(873),722,0);
    const foot=hinge(base,'foot'+s,x(886),1800,36);
    const leg=hinge(foot,'leg'+s,x(886),1800,36);
    const thigh=hinge(leg,'thigh'+s,x(773),1255,0);
    const opt={s,shape:.72,detail:24};
    const hub=(part,cx,y,z,r,inner=false)=>{
      const d=inner?-1:1;
      const finish=y===1800?pearl:steel;
      for(const [a,b,m,col] of [[-11,0,1,ink],[0,4,.88,steel],[4,7,.73,ink],[7,9,.63,finish],[9,10,.18,gold]]){
        rod(part,col,[x(cx+d*a),y,z],[x(cx+d*b),y,z],r*m)
      }
    };
    // The two cylindrical saber housings are kept separate from the chest.
    // Their markings wrap around a closed rounded section.
    solid(t,pearl,[
      [213,781,804,-129,-169,285,312,124],
      [220,775,807,-126,-176,283,318,130],
      [262,764,800,-119,-170,273,318,158],
      [318,754,787,-109,-160,272,314,205],
      [364,741,775,-101,-149,267,307,245],
      [417,731,761,-92,-143,267,304,287],
      [438,722,751,-82,-132,263,300,304]
    ],{s,shape:.8,detail:20});
    rod(t,ink,[x(720),495,0],[x(835),495,0],63);
    for(let u=732;u<831;u+=12)rod(t,u%24===12?steel:ink,[x(u),495,0],[x(u+4),495,0],67);
    // Outer shoulder pauldron follows the front silhouette and transitions
    // continuously around the depth of its own joint.
    solid(shoulder,navy,[
      [329,954,966,43,1,254,284,262],
      [339,910,971,56,-25,243,293,267],
      [354,848,982,78,-53,233,300,278],
      [370,807,988,94,-70,209,307,290],
      [396,781,974,107,-84,183,315,309],
      [420,783,966,119,-90,174,317,328],
      [449,790,951,124,-86,171,315,346],
      [483,796,940,115,-79,178,310,369],
      [504,800,931,103,-68,184,305,388],
      [528,804,917,88,-53,191,301,401],
      [548,811,888,65,-36,196,272,410],
      [565,818,849,38,-18,193,215,420]
    ],{s,shape:.66,detail:28});
    solid(shoulder,pearl,[
      [519,818,882,48,-40,224,272,411],
      [550,806,901,69,-53,212,285,424],
      [583,805,911,77,-57,211,290,444],
      [620,813,919,73,-53,214,292,467],
      [641,819,923,70,-49,219,291,481],
      [655,822,922,66,-45,226,288,491],
      [683,833,909,49,-39,238,281,505],
      [707,849,899,29,-30,242,275,518]
    ],opt);
    rod(shoulder,ink,[x(821),725,0],[x(921),725,0],47);
    for(let i=0;i<5;i++){
      const u=832+18*i;
      rod(shoulder,i===3?gold:steel,[x(u),725,0],[x(u+4),725,0],49);
    }
    hub(shoulder,922,725,0,44);
    solid(elbow,pearl,[
      [739,857,922,34,-39,245,284,543],
      [759,845,945,56,-58,231,299,562],
      [781,839,953,71,-62,218,305,581],
      [815,836,972,86,-57,205,300,612],
      [847,845,980,91,-51,198,290,638],
      [865,852,986,89,-47,200,286,650],
      [887,857,996,87,-41,199,283,669],
      [943,869,1011,83,-29,196,274,717],
      [959,876,1006,79,-21,195,271,730],
      [981,898,980,61,-9,210,257,745]
    ],{...opt,frontMap:(u,y)=>{
      const a=clamp((y-743)/235,0,1),f=clamp((u-834-44*a)/(115+12*a),0,1);
      return [1151+(s>0?225-30*a+68*f:939-(225-30*a+68*f)),554+186*a]
    }});
    solid(elbow,ink,[
      [972,900,978,58,-13,206,253,746],
      [994,888,980,80,-19,195,257,761],
      [1025,874,976,93,-21,182,253,793],
      [1054,866,969,98,-15,177,248,818],
      [1074,889,958,81,-3,186,245,835],
      [1084,918,941,62,21,201,229,841]
    ],{...opt,frontMap:(u,y)=>[1151+(s>0?192+clamp((u-875)/108,0,1)*57:939-(192+clamp((u-875)/108,0,1)*57)),751+clamp(y-973,0,112)*.77]});
    // Recess behind the patella and taper to the spindle. The two ends
    // of the upper leg remain under the hip skirt and knee hinge in motion.
    solid(thigh,pearl,[
      [897,639,742,54,-49,154,233,776],
      [941,624,766,78,-70,143,271,837],
      [991,627,784,105,-80,139,282,850],
      [1045,639,796,105,-80,142,282,864],
      [1097,654,812,101,-78,148,281,885],
      [1137,665,821,90,-71,155,278,907],
      [1159,673,825,77,-64,165,276,921],
      [1174,682,826,65,-58,177,263,931],
      [1209,693,818,51,-47,194,257,958],
      [1237,718,805,40,-39,208,237,975],
      [1255,740,799,14,-24,215,228,978]
    ],{s,shape:.78});
    rod(leg,ink,[x(773),1201,27],[x(773),1290,28],39);
    rod(leg,ink,[x(696),1255,0],[x(850),1255,0],55);
    for(let u=709;u<850;u+=23)rod(leg,steel,[x(u),1255,0],[x(u+5),1255,0],56);
    hub(leg,850,1255,0,52);
    hub(leg,697,1255,0,48,true);
    // Last three values trace the two edges of the blue crest in the front
    // photo and the depth of the white casing under it, in model units.
    solid(leg,pearl,[
      [1156,755,808,116,94,141,154,919,760,805,112],
      [1167,744,820,128,82,133,162,927,750,814,116],
      [1197,738,831,150,51,123,178,949,744,824,117],
      [1240,741,843,156,31,121,198,982,747,836,108],
      [1260,740,851,158,21,120,211,1001,752,843,101],
      [1293,711,877,159,-42,120,281,1029,760,852,78],
      [1325,697,893,158,-64,120,305,1050,767,858,70],
      [1354,690,903,148,-73,128,313,1079,779,862,66],
      [1398,686,907,139,-78,138,317,1115,792,865,60],
      [1434,694,905,128,-74,148,315,1142,807,863,56],
      [1479,714,895,115,-63,164,307,1182,816,862,52],
      [1503,726,886,92,-55,180,298,1200,819,860,52],
      [1515,732,884,77,-52,184,295,1212,805,858,56],
      [1554,749,888,74,-49,187,291,1240,796,859,58],
      [1594,756,905,80,-47,186,291,1274,802,868,64],
      [1633,760,926,92,-49,181,296,1310,807,881,75],
      [1655,761,941,107,-56,172,302,1334,806,885,86],
      [1681,765,961,123,-64,163,315,1355,808,892,98],
      [1701,777,971,128,-68,161,320,1369,814,899,100],
      [1729,793,978,103,-64,201,324,1390,823,913,82],
      [1752,822,960,73,-48,226,308,1404,844,913,52],
      [1799,847,929,59,-29,249,306,1422,863,907,41]
    ],{s});
    // The ankle cuff recedes into a narrow instep. Forward of the instep
    // the toe box fans out towards the outer corner of the red sole.
    solid(foot,pearl,[
      [1716,846,949,124,78,154,183,1391,869,927,116],
      [1732,814,967,143,44,146,211,1401,842,944,126],
      [1758,789,990,165,-30,134,308,1422,824,961,127],
      [1783,769,1003,172,-53,127,327,1441,814,969,118],
      [1802,765,1011,161,-55,142,333,1453,817,967,108],
      [1828,773,1001,131,-48,178,332,1476,832,960,96],
      [1847,785,986,119,-36,193,320,1489,840,955,83],
      [1861,765,997,144,-48,168,330,1500,850,972,106],
      [1885,753,1017,181,-60,124,342,1516,862,995,128],
      [1906,748,1034,218,-68,87,348,1535,886,1013,155],
      [1915,746,1042,242,-71,64,349,1540,909,1020,171],
      [1940,747,1057,264,-78,43,356,1558,928,1041,189],
      [1959,763,1066,282,-81,32,360,1573,936,1053,201],
      [1975,813,1071,289,-78,27,356,1584,943,1059,213],
      [1985,853,1068,284,-63,34,342,1589,947,1057,229],
      [1991,920,1052,281,-44,41,339,1590,953,1042,201]
    ],{s});
    rod(foot,ink,[x(773),1800,30],[x(1007),1800,30],54);
    hub(foot,1009,1800,30,50);hub(foot,767,1800,30,47,true);
  }
  const shield=hinge(rig.elbow1,'shield',969,845,170);
  // Solid equipment shells use original front markings around their shallow edges.
  rod(shield,ink,[926,821,35],[978,815,195],27);
  for(let i=0;i<4;i++)rod(shield,steel,[940+i*8,819,78+24*i],[942+i*8,819,83+24*i],31);
  solid(shield,red,[
    [428,982,1004,202,145,0,0,0],[442,954,1027,211,151,0,0,0],
    [474,948,1065,229,156,0,0,0],[540,944,1084,251,167,0,0,0],
    [682,935,1106,266,177,0,0,0],[826,932,1136,284,178,0,0,0],
    [861,940,1137,281,174,0,0,0],[960,968,1135,266,164,0,0,0],
    [1106,984,1132,253,154,0,0,0],[1407,1034,1126,214,154,0,0,0],
    [1440,1038,1126,205,161,0,0,0],[1548,1058,1072,191,163,0,0,0]
  ],{shape:.46,detail:24,profile:false,edgeMap:(u,y,t,l,r)=>l+(r-l)*(.33+.17*t)});
  solid(shield,pearl,[
    [1432,1104,1125,196,156,0,0,0],[1538,1114,1122,185,161,0,0,0]
  ],{shape:.68,detail:12,profile:false});
  const gun=hinge(rig['elbow-1'],'rifle',204,1017,123);
  rod(gun,ink,[181,1008,29],[186,1022,187],29);
  solid(gun,ink,[
    [817,224,256,141,94,0,0,0],[847,181,261,171,93,0,0,0],
    [966,146,239,198,104,0,0,0],[1029,120,220,220,103,0,0,0],
    [1107,112,204,211,105,0,0,0],[1209,78,195,225,111,0,0,0],
    [1254,60,174,223,104,0,0,0],[1398,44,129,208,119,0,0,0],
    [1424,60,108,202,145,0,0,0],[1447,49,99,194,143,0,0,0],
    [1518,32,75,192,143,0,0,0],[1531,29,67,191,144,0,0,0],
    [1606,9,47,191,145,0,0,0],[1641,1,31,190,149,0,0,0]
  ],{shape:.72,detail:24,profile:false,edgeMap:(u,y,t,l,r)=>l+(r-l)*(.24+.42*t)});
}
