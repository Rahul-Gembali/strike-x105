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
  // The front and side textures meet on the curved shoulder of the same mesh.
  function loft(part,color,rows,{s=0,shape=.57,frontMap,detail=24,profile=true,transition=.69}={}){
    const rings=[];
    const pow=(v,e)=>Math.sign(v)*Math.pow(Math.abs(v),e);
    const sideU=(side,u)=>1151+(side>0?u:939-u);
    for(let q=0;q<rows.length-1;q++){
      const a=rows[q],b=rows[q+1];
      const segments=Math.max(1,Math.ceil(Math.abs(b[0]-a[0])/38));
      for(let j=0;j<segments;j++)rings.push(a.map((v,k)=>v+(b[k]-v)*j/segments))
    }
    rings.push(rows.at(-1));
    const ringVertices=rings.map(([y,l,r,f,b,u0,u1,v])=> {
      const cx=(l+r)/2,rx=(r-l)/2,cz=(f+b)/2,rz=(f-b)/2;
      return Array.from({length:detail},(_,i)=>{
        const angle=2*Math.PI*i/detail,si=Math.sin(angle),co=Math.cos(angle);
        const x0=cx+rx*pow(si,shape),z=cz+rz*pow(co,shape);
        const x=s?X(s,x0):x0;
        const side=s||Math.sign(si)||1;
        const u=u0+(u1-u0)*(1-pow(co,shape))*.5;
        const fu=frontMap?frontMap(x0,y,si,cx):[x,y];
        // Favor the front photo through the forward bevel. Profile takes over
        // at the side; on rear faces the profile wraps into a darker finish.
        const amount=profile?clamp((Math.abs(si)-transition)/(1-transition-.01),0,1):0;
        const blend=co>=0?amount:profile?1:0;
        return [x,y,z,fu[0],fu[1],profile?sideU(side,u):fu[0],profile?v:fu[1],blend,side];
      });
    });
    for(let j=0;j<ringVertices.length-1;j++){
      const a=ringVertices[j],b=ringVertices[j+1];
      for(let i=0;i<detail;i++){
        const k=(i+1)%detail;
        // At the back center of symmetric parts, keep UVs within one side
        // of the atlas. Mirror the transverse mapping across the seam.
        const fix=(v,near)=>{
          if(s||v[5]<1151||near[5]<1151||v[8]===near[8])return v;
          const cp=[...v];cp[5]=1151+939-(cp[5]-1151);return cp
        };
        quad(part,a[i],fix(a[k],a[i]),fix(b[k],a[i]),fix(b[i],a[i]),color,true);
      }
    }
    for(const [ring,flip] of [[ringVertices[0],true],[ringVertices.at(-1),false]]){
      const center=ring.reduce((out,v)=>out.map((x,i)=>x+v[i]/ring.length),Array(8).fill(0));
      center[3]=center[0];center[4]=center[1];center[5]=ring[0][5];center[6]=ring[0][6];center[7]=0;
      for(let i=0;i<detail;i++){
        const a=ring[i],b=ring[(i+1)%detail];
        face(part,center,flip?b:a,flip?a:b,color,false)
      }
    }
  }
  const solid=(part,c,rows,opt={})=>loft(part,c,rows,opt);
  // Neck, face and helmet form a single envelope. Texture markings are part
  // of the shell, including the visor recess, respirator and cheek intakes.
  rod(t,ink,[570,435,6],[570,365,6],54);
  for(let y=383;y<419;y+=12)rod(t,steel,[570,y,6],[570,y+3,6],56);
  solid(h,pearl,[
    [211,554,586,49,7,151,196,149],
    [220,532,608,80,-29,142,211,157],
    [239,508,633,102,-68,137,241,174],
    [262,494,648,117,-85,125,253,190],
    [281,483,657,133,-91,150,256,207],
    [302,474,665,146,-91,163,258,223],
    [320,478,663,142,-89,165,257,235],
    [343,482,660,155,-82,159,253,250],
    [365,493,649,155,-68,148,241,270],
    [385,518,625,146,-42,135,220,283],
    [398,553,588,158,76,127,157,293],
    [404,563,577,151,105,128,147,297]
  ],{shape:.64,detail:36,transition:.83});
  // Crown sensor and its casing remain one small smoothly tapered solid.
  solid(h,pearl,[
    [177,556,583,103,67,133,147,145],
    [183,553,587,115,63,132,160,153],
    [207,549,591,130,64,128,171,171],
    [232,550,590,138,75,125,173,188],
    [250,549,591,140,87,121,154,200]
  ],{shape:.38,detail:20});
  // V-fin is genuine thin hardware. It is intentionally separated from the
  // helmet shell, with a small root and no tall extrusion behind the face.
  for(const s of [-1,1]){
    const m=pts=>pts.map((v,i)=>i%2?v:X(s,v));
    plate(h,gold,(x,y)=>y>=260?119+(289-y)*.32:128+(260-y)*.37,(x,y)=>Math.max(.5,(y-175)*.054),m([593,276,626,176,610,263,597,287]),.25);
    plate(h,pearl,(x,y)=>y>=253?124+(294-y)*.21:133+(253-y)*.39,(x,y)=>Math.max(.7,(y-175)*.066),m([586,265,609,253,730,176,615,273,589,294]),.35);
  }
  // Trunk is one chest carapace and a separate articulated abdomen.
  solid(t,navy,[
    [389,409,731,35,-95,241,305,298],
    [411,381,758,117,-146,159,334,312],
    [443,374,765,165,-158,120,341,341],
    [478,373,768,194,-162,115,338,363],
    [519,378,762,221,-148,128,326,397],
    [556,391,750,216,-134,127,310,424],
    [594,404,737,183,-117,118,291,448],
    [626,421,721,148,-81,103,253,466],
    [650,444,696,111,-55,116,218,481]
  ],{shape:.36,detail:32,transition:.78});
  solid(w,red,[
    [589,429,712,110,-65,105,219,455],
    [620,422,719,135,-82,112,222,476],
    [657,423,717,135,-85,118,218,497],
    [700,426,714,132,-80,125,216,530],
    [746,409,730,136,-73,130,214,566],
    [783,411,729,112,-60,135,211,585]
  ],{shape:.44,detail:28});
  solid(p,navy,[
    [746,399,741,88,-67,113,292,588],
    [768,375,765,151,-99,94,312,605],
    [806,357,783,198,-125,79,323,634],
    [853,337,803,213,-148,62,332,670],
    [910,318,822,222,-151,56,334,715],
    [955,333,807,218,-148,59,332,752],
    [987,359,781,190,-130,79,320,774],
    [1018,438,702,164,-64,101,271,783],
    [1031,536,604,190,58,110,174,786]
  ],{shape:.37,detail:32});
  for(const s of [-1,1]){
    const x=v=>X(s,v);
    const shoulder=hinge(t,'arm'+s,x(788),488,0);
    const elbow=hinge(shoulder,'elbow'+s,x(873),722,0);
    const foot=hinge(base,'foot'+s,x(886),1800,36);
    const leg=hinge(foot,'leg'+s,x(886),1800,36);
    const thigh=hinge(leg,'thigh'+s,x(773),1255,0);
    const opt={s,shape:.37,detail:24};
    const hub=(part,cx,y,z,r,inner=false)=>{
      const d=inner?-1:1;
      for(const [a,b,m,col] of [[-11,0,1,ink],[0,4,.88,steel],[4,7,.73,ink],[7,9,.58,steel],[9,10,.18,gold]]){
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
      [329,955,966,69,-16,251,282,262],
      [346,853,977,105,-69,223,295,274],
      [365,806,988,127,-97,204,311,292],
      [398,779,975,143,-111,187,315,315],
      [445,786,958,139,-107,177,313,345],
      [487,800,937,124,-86,179,302,373],
      [527,811,913,102,-61,191,291,397],
      [558,829,875,80,-25,200,256,410]
    ],opt);
    solid(shoulder,pearl,[
      [536,818,900,81,-48,219,277,413],
      [567,800,907,99,-61,210,286,435],
      [611,810,919,107,-65,215,290,466],
      [657,824,920,97,-53,223,284,490],
      [695,842,906,71,-35,236,275,505],
      [714,853,900,44,-30,239,277,518]
    ],opt);
    rod(shoulder,ink,[x(822),725,0],[x(924),725,0],47);
    hub(shoulder,925,725,0,47);
    solid(elbow,pearl,[
      [730,851,930,55,-44,235,276,546],
      [758,843,952,87,-63,232,296,568],
      [797,835,972,115,-69,216,299,593],
      [844,844,988,120,-60,204,288,629],
      [895,858,1008,115,-53,199,282,670],
      [948,875,1016,103,-37,201,270,718],
      [978,894,984,80,-19,207,256,741]
    ],{...opt,frontMap:(u,y,si)=>{
      const a=clamp((y-745)/225,0,1),f=clamp((u-843)/171,0,1);
      return [1151+(s>0?235-30*a+53*f:939-(235-30*a+53*f)),568+163*a]
    }});
    solid(elbow,ink,[
      [970,899,982,68,-24,201,252,750],
      [996,887,978,95,-30,195,251,770],
      [1028,874,975,101,-27,190,249,802],
      [1064,883,970,86,-18,188,245,830],
      [1085,917,941,64,26,193,236,840]
    ],{...opt,frontMap:(u,y)=>[1151+(s>0?192+clamp((u-875)/108,0,1)*57:939-(192+clamp((u-875)/108,0,1)*57)),751+clamp(y-973,0,112)*.77]});
    solid(thigh,pearl,[
      [911,623,758,75,-70,133,236,785],
      [968,622,778,94,-93,147,279,818],
      [1025,635,790,113,-97,146,284,853],
      [1085,650,806,129,-93,152,280,877],
      [1145,666,822,119,-88,165,276,910],
      [1190,685,835,85,-79,182,265,938],
      [1237,710,833,60,-47,201,242,964],
      [1255,725,826,45,-34,207,236,973]
    ],opt);
    rod(leg,ink,[x(691),1255,0],[x(854),1255,0],59);
    hub(leg,860,1255,3,53);
    hub(leg,686,1255,3,44,true);
    // Blue knee guard and white calf use one shell, with the depth crown
    // and texture giving the appearance of a fitted blue armor insert.
    solid(leg,pearl,[
      [1156,757,813,139,58,140,169,918],
      [1190,738,838,188,12,126,236,950],
      [1243,730,850,215,-54,122,294,984],
      [1290,718,872,220,-82,121,293,1026],
      [1337,700,891,219,-111,123,301,1062],
      [1385,683,910,204,-122,132,313,1112],
      [1442,691,916,187,-115,152,305,1156],
      [1493,710,906,159,-99,175,298,1197],
      [1550,748,898,143,-91,179,291,1241],
      [1611,769,928,150,-83,188,289,1290],
      [1676,765,971,167,-78,176,302,1350],
      [1736,779,985,159,-56,180,310,1394],
      [1776,818,960,95,-32,200,266,1416]
    ],{...opt,shape:.47,detail:32});
    // Foot wraps from ankle guard through toe and heel without separate
    // rectangular plate returns. Independent ankle joint is retained.
    solid(foot,pearl,[
      [1714,819,974,84,-26,171,216,1400],
      [1751,774,1005,174,-98,148,292,1420],
      [1797,761,1020,189,-122,137,319,1448],
      [1836,782,995,159,-95,169,294,1474],
      [1860,774,998,127,-111,201,322,1496],
      [1905,747,1034,213,-135,83,342,1533],
      [1946,747,1062,238,-159,42,353,1565],
      [1982,814,1073,238,-156,31,352,1587],
      [1993,933,1060,230,-147,46,344,1591]
    ],{...opt,shape:.39,detail:32});
    hub(foot,1019,1800,0,43);hub(foot,760,1800,0,40,true);
  }
  const shield=hinge(rig.elbow1,'shield',969,845,170);
  // Solid equipment shells use original front markings around their shallow edges.
  rod(shield,ink,[926,821,35],[978,815,195],27);
  solid(shield,red,[
    [428,982,1004,202,145,0,0,0],[442,954,1027,211,151,0,0,0],
    [474,948,1065,229,156,0,0,0],[540,944,1084,251,167,0,0,0],
    [682,935,1106,266,177,0,0,0],[826,932,1136,284,178,0,0,0],
    [861,940,1137,281,174,0,0,0],[960,968,1135,266,164,0,0,0],
    [1106,984,1132,253,154,0,0,0],[1407,1034,1126,218,140,0,0,0],
    [1440,1038,1126,207,137,0,0,0],[1548,1058,1120,191,143,0,0,0]
  ],{shape:.24,detail:24,profile:false,frontMap:(u,y,si,cx)=>[u+(cx-u)*Math.pow(Math.abs(si),4)*.65,y]});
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
  ],{shape:.42,detail:20,profile:false,frontMap:(u,y,si,cx)=>[u+(cx-u)*Math.pow(Math.abs(si),3)*.83,y]});
}
