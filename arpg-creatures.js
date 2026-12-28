// The dead court. Each moving bone carries one indexed mesh. Build the
// geometry once per species, then share it between the pooled actors.
import { THREE, V, TAU } from './core.js';
import { grp, mat, glow, M } from './models.js';
import { haloMap, aura, patina } from './arpg-stage.js';

const bone=0xd5c6a5, ivory=0xffecc4, socket=0x130f0d, iron=0x535452, edge=0xd6c9aa;
const rust=0x825739, brass=0xb68b51, silver=0xa3aaa6, hide=0x493628, soot=0x242425;
const sides=[-1,1], sin=Math.sin,cos=Math.cos;
const joint=(p,name,x,y,z)=>{const q=grp(x,y,z,p);q.name=name;return q;};

// Parametric surfaces in the local frame of a joint. Shade creases and hems
// here so they retain contrast even when only a few pixels across.
function surface(p,color,nu,nv,point){
  const part={xyz:[],uv:[],rgb:[],index:[]};
  (p.userData.parts??=[]).push(part);
  const c=new THREE.Color(color);
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv,[x,y,z,l=1]=point(u,v,i,j);
    part.xyz.push(x,y,z);part.uv.push(u,v);
    part.rgb.push(c.r*l,c.g*l,c.b*l);
    if(i&&j){
      const d=j*(nu+1)+i,a=d-nu-2;
      part.index.push(a,a+1,d,a,d,d-1);
    }
  }
}
// Sections are [height, half width, half depth, forward offset, shade, lateral offset].
function loft(p,color,rows,folds=0,rough=0,n=folds?44:12){
  surface(p,color,n,rows.length-1,(u,v,i,j)=>{
    const [y,w,d,z=0,light=1,x=0]=rows[j],a=u*TAU;
    const f=folds?sin(a*folds+v*.9+sin(a*3)*.8):0;
    const rib=1+f*.098+rough*.047*sin(17*a+2*j);
    const hem=rough*Math.pow(1-v,6)*(.48+.32*sin(13*a)+.24*sin(27*a));
    return [x+sin(a)*w*rib,y+hem,z+cos(a)*d*rib,light*(.92+.27*f+.08*cos(a*3+v))];
  });
}
// Generalized swept elliptical profile. Carry the side vector along the
// centreline to avoid sudden seam flips at shoulders, knuckles and horns.
function sweep(p,color,rows,flat=1,n=7){
  const points=rows.map(([x,y,z])=>V(x,y,z));
  let side=V(1,0,0);
  const frames=points.map((v,i)=>{
    const tangent=points[Math.min(points.length-1,i+1)].clone().sub(points[Math.max(0,i-1)]).normalize();
    if(Math.abs(side.dot(tangent))>.99)side=Math.abs(tangent.y)<.9?V(0,1,0):V(0,0,1);
    const cross=V().crossVectors(tangent,side).normalize();
    side=V().crossVectors(cross,tangent).normalize();
    return [side,cross];
  });
  surface(p,color,n,points.length-1,(u,v,i,j)=>{
    const [x,y,z,r,l=1]=rows[j],[a,b]=frames[j],s=r*cos(u*TAU),t=r*flat*sin(u*TAU);
    return [x+a.x*s+b.x*t,y+a.y*s+b.y*t,z+a.z*s+b.z*t,l*(.91+.09*sin(u*TAU*3))];
  });
}
function oval(p,c,x,y,z,w,h,d){
  surface(p,c,10,7,(u,v)=>{
    const a=TAU*u,b=(v-.5)*Math.PI;
    return [x+w*sin(a)*cos(b),y+h*sin(b),z+d*cos(a)*cos(b),.58+.58*v];
  });
}
function wire(p,c,r,...pts){sweep(p,c,pts.map(a=>[...a,r]),1,5);}
function circle(p,c,x,y,z,rx,ry,r,count=36){
  const pts=Array.from({length:count+1},(_,i)=>[x+rx*sin(i*TAU/count),y+ry*cos(i*TAU/count),z,r]);
  sweep(p,c,pts,1,6);
}
function bake(root,metal){
  function pack(p){
    for(const child of [...p.children])if(child.name)pack(child);
    const xyz=[],uv=[],rgb=[],indices=[];
    function append(q,matrix){
      const v=V();
      for(const part of q.userData.parts||[]){
        const base=xyz.length/3;
        for(let i=0;i<part.xyz.length;i+=3){
          v.fromArray(part.xyz,i).applyMatrix4(matrix);xyz.push(v.x,v.y,v.z);
        }
        for(const j of part.index)indices.push(j+base);
        uv.push(...part.uv);rgb.push(...part.rgb);
      }
      delete q.userData.parts;
      for(const child of [...q.children]){
        if(child.name||!child.isGroup)continue;
        child.updateMatrix();append(child,matrix.clone().multiply(child.matrix));child.removeFromParent();
      }
    }
    append(p,new THREE.Matrix4());
    if(!xyz.length)return;
    const g=new THREE.BufferGeometry();
    for(const [name,a,size] of [['position',xyz,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(name,new THREE.Float32BufferAttribute(a,size));
    g.setIndex(indices);g.computeVertexNormals();
    M(g,metal,0,0,0,p);
  }
  pack(root);
}
function skull(p,hood=0){
  // Broad zygomatic arches, narrow lower jaw, sunken orbits and a nasal cavity.
  loft(p,bone,[[-.145,.052,.04,.091,.55],[-.116,.082,.064,.09],[-.065,.09,.072,.086],
    [-.033,.131,.114,.024],[.014,.126,.118,.008,.64],[.049,.141,.156,.01],
    [.115,.153,.164,-.006],[.177,.124,.125,-.009],[.209,.078,.073,-.012],[.217,.002,.003]]);
  for(const k of sides){
    oval(p,socket,k*.063,.012,.132,.052,.054,.041);
    sweep(p,bone,[[k*.012,.017,.172,.017],[k*.049,.038,.173,.019],[k*.11,.061,.121,.023],[k*.13,.043,.093,.006]]);
    sweep(p,ivory,[[k*.013,.043,.162,.017],[k*.082,.069,.152,.026],[k*.134,.059,.083,.021],[k*.12,.017,.038,.005]]);
    sweep(p,bone,[[k*.126,-.026,.06,.027],[k*.105,-.049,.127,.035],[k*.051,-.079,.142,.016]]);
    sweep(p,bone,[[k*.103,-.031,.026,.024],[k*.085,-.143,.071,.017],[k*.044,-.167,.13,.023],[0,-.16,.134,.021]]);
    for(let i=0;i<4;i++){
      if(i===2&&k<0)continue;
      oval(p,bone,k*(.009+i*.018),-.117,.153-i*i*.002,.007,.016-.002*i,.009);
    }
  }
  sweep(p,socket,[[0,-.078,.157,.023],[0,-.021,.165,.006]],.6);
  if(hood){
    loft(p,hood,[[-.23,.231,.203,-.042,.5],[-.124,.217,.178,-.047],[.033,.203,.191,-.053],
      [.146,.183,.219,-.013],[.234,.138,.17,-.034],[.281,.061,.094,-.081],[.294,.004,.002,-.13]],8,.053);
    for(const k of sides)sweep(p,brass,[[k*.194,-.16,.094,.008],[k*.177,.048,.096,.013],[k*.113,.137,.177,.013],[0,.136,.226,.017]]);
  }
}
function pauldron(p,k,scale){
  const q=grp(0,0,0,p);q.scale.setScalar(scale);q.rotation.z=-k*.27;
  for(let i=0;i<3;i++){
    const y=i*.073-.109,r=.18-i*.013;
    loft(q,i===2?iron:soot,[[y,r,r,0,.53],[y+.025,r,r,0,1.3],[y+.107,r*.77,r*.77],[y+.16,.02,.026]],0,0,10);
    loft(q,brass,[[y,r+.003,r+.003],[y+.014,r+.005,r+.005,0,1.5]],0,0,10);
    for(let j=0;j<12;j++){
      const a=TAU*j/12;
      oval(q,i===2?brass:silver,r*cos(a),y+.034,r*sin(a),.008,.008,.008);
    }
  }
}
function shroud(p,color,h,w){
  loft(p,color,[[0,w,w*.8,-w*.22,.38],[.23*h,w*.87,w*.73,-w*.19,.7],[.53*h,w*.6,w*.56,0,1.2],
    [.81*h,w*.68,w*.63],[h,w*.47,w*.49,0,.5]],13,h*.32,74);
  for(let j=0;j<13;j++){
    const a=TAU*j/13,x=sin(a),z=cos(a),len=.08+.17*(1+sin(j*7));
    sweep(p,j%4===0?rust:color,[[x*w*.57,.79*h,z*w*.56,w*.095],[x*w*.78,.4*h,z*w*.69-.1*w,w*.12],[x*w*1.03,len*h,z*w*.86-.19*w,w*.073],[x*w*1.08,(len-.08)*h,z*w*.9-.3*w,.001]],.26);
  }
}
function bow(p){
  // Cant the bow across the body so its profile reads from above.
  p.rotation.set(.21,-1.04,.63);
  for(const k of sides){
    sweep(p,hide,[[0,0,0,.03],[0,.19*k,.01,.024],[0,.46*k,-.052,.038],[0,.73*k,-.207,.018],[0,.88*k,-.177,.002]]);
    sweep(p,brass,[[0,.28*k,.02,.012],[0,.48*k,-.027,.023],[0,.74*k,-.189,.001]]);
    wire(p,ivory,.006,[0,.77*k,-.195],[0,0,-.36]);
    for(let j=0;j<3;j++){
      const y=k*(.37+j*.074);
      sweep(p,bone,[[0,y,-.031-.033*j,.033],[0,y+k*.069,.046-j*.029,.018],[0,y+k*.118,.147-j*.043,.001]]);
    }
  }
  wire(p,hide,.014,[0,0,-.43],[0,0,.49]);
  sweep(p,silver,[[0,0,.42,.053],[0,0,.636,.001]],.38);
}
function sword(p,scale){
  const q=grp(0,0,0,p);q.rotation.x=.62;q.scale.setScalar(scale);
  wire(q,hide,.029,[0,-.248,0],[0,.15,0]);
  sweep(q,brass,[[-.234,.038,0,.004],[-.146,.086,0,.023],[0,.135,0,.044],[.146,.086,0,.023],[.234,.038,0,.004]]);
  loft(q,silver,[[.122,.051,.023],[.223,.085,.027],[.289,.067,.02],[1.01,.043,.012],[1.26,.001,.001]],0,0,6);
  wire(q,iron,.012,[0,.179,.026],[0,.27,.025],[0,.95,.013]);
}
function shield(p){
  p.rotation.set(-.46,-.29,.17);
  surface(p,iron,32,7,(u,v)=>[.36*cos(TAU*u)*v,.466*sin(TAU*u)*v,.115*(1-v*v),.55+v*.47]);
  for(const r of [1,.87,.292])circle(p,r===1?edge:brass,0,0,.115*(1-r*r),.358*r,.466*r,r===1?.019:.01);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    oval(p,brass,.332*cos(a),.43*sin(a),.016,.014,.014,.013);
    if(i%3===0)sweep(p,brass,[[0,0,.123,.046],[.145*cos(a),.19*sin(a),.095,.029],[.3*cos(a),.392*sin(a),.04,.002]]);
  }
  oval(p,silver,0,0,.117,.09,.119,.056);
}

function revenant(p,type){
  const archer=type==='archer',heavy=type==='rare',seer=type==='scribe';
  const rag=heavy?0x482736:seer?0x25494a:archer?0x534738:0x343d40;
  const neck=joint(p,'neck',0,1.863,.194);neck.rotation.x=-.28;
  skull(neck,archer||seer?rag:0);
  if(heavy||seer){
    for(const k of sides){
      sweep(neck,iron,[[k*.121,.061,.153,.037],[k*.101,-.033,.169,.028],[k*.048,-.235,.173,.009]]);
      for(let j=0;j<4;j++){
        const x=k*(.014+j*.02);
        sweep(neck,j%2?iron:brass,[[x,-.022,.185,.013],[x,-.131,.19,.01],[x*.52,-.232+j*.012,.187,.002]]);
      }
      if(seer)for(let j=0;j<3;j++){
        const x=k*(.05+j*.042);
        sweep(neck,brass,[[x,.108,.167,.022],[x*1.62,.24,.071,.018],[x*2,.427-j*.054,-.066,.001]]);
      }
    }
  }
  if(!archer&&!seer){
    loft(neck,iron,[[.074,.157,.192],[.104,.162,.194],[.178,.14,.142],[.249,.062,.062],[.268,0,0]],0,0,16);
    loft(neck,brass,[[.07,.16,.193],[.094,.166,.198]]);
    sweep(neck,brass,[[0,-.036,.203,.01],[0,.065,.203,.022],[0,.202,.144,.018],[0,.273,0,.022],[0,.19,-.138,.012]]);
    for(let j=0;j<16;j++){
      const a=j*TAU/16;
      oval(neck,edge,.165*cos(a),.084,.195*sin(a),.007,.008,.008);
    }
    for(const k of sides){
      sweep(neck,iron,[[k*.132,.086,.059,.055],[k*.149,-.06,.087,.034],[k*.1,-.127,.12,.012]],.51);
      if(heavy)sweep(neck,brass,[[k*.131,.146,0,.073],[k*.257,.314,-.041,.047],[k*.319,.457,-.164,.031],[k*.285,.673,-.109,.001]]);
    }
  }
  // Bent spine with individual ribs, no solid cylinder behind them.
  sweep(p,bone,[[0,.916,0,.074],[0,1.264,-.094,.055],[0,1.565,-.048,.054],[0,1.799,.14,.064]]);
  for(let j=0;j<7;j++){
    const y=1.195+j*.071,r=.193+.076*sin(j*.48),z=(j-3)*.019;
    for(const k of sides)sweep(p,bone,[[0,y,-.108+z,.024],[k*r*.71,y-.023,-.118+z,.026],
      [k*r,y-.068,.025+z,.03],[k*r*.7,y-.079,.165+z,.023],[k*.025,y-.053,.226+z,.016]],.8);
  }
  // Crossing leather baldric and a high mail collar.
  for(const k of sides){
    const outer=heavy||seer?.314:.245;
    const strip=grp(0,0,0,p);
    sweep(strip,k===1?hide:iron,[[k*.27,1.651,.07,.056],[k*.177,1.558,outer,.048],
      [k*.006,1.407,outer+.042,.041],[-k*.145,1.26,outer-.044,.036],[-k*.183,1.004,.074,.027]],.34);
    if(heavy||seer){
      for(let j=0;j<3;j++)sweep(p,j===2?brass:iron,[[0,1.481+j*.053,.379,.023],[k*.219,1.522+j*.057,.312,.024],[k*.356,1.63+j*.041,.076,.011]]);
    }
  }
  if(heavy||seer){
    shroud(p,rag,1.3,.463);
    loft(p,iron,[[.99,.227,.177],[1.32,.383,.224],[1.54,.411,.292,.031],[1.68,.302,.243,.059],[1.72,.097,.135,.086]],8);
    for(let i=0;i<4;i++)for(const k of sides){
      const y=1.158+.112*i;
      sweep(p,i===3?brass:silver,[[k*.322,y+.09,.072,.038],[k*.218,y,.21,.024],[0,y-.107,.25,.006]]);
    }
  }else shroud(grp(0,.607,0,p),rag,.436,.305);
  loft(p,hide,[[.911,.234,.167],[.986,.242,.194],[1.055,.204,.182]]);
  for(const k of sides){
    if(!seer){
      const thigh=joint(p,'hip'+k,k*.151,.941,0);
      const shin=joint(thigh,'knee'+k,0,-.409,.044);
      sweep(thigh,heavy?iron:bone,[[0,.021,0,.075],[0,-.084,0,.041],[k*.051,-.319,.035,.043],[0,-.414,.044,.072]]);
      for(const t of sides)sweep(shin,bone,[[t*.023,0,0,.038],[t*.027,-.185,-.033,.023],[t*.019,-.41,-.048,.039]]);
      loft(shin,heavy?iron:hide,[[-.424,.063,.074,-.04],[-.353,.073,.067,-.045],[-.257,.061,.066,-.039],[-.171,.079,.071,-.028]]);
      oval(shin,iron,0,-.445,.032,.077,.063,.168);
      oval(shin,brass,0,-.023,.041,.068,.097,.036);
    }
    const arm=joint(p,'arm'+k,k*(heavy?.407:.299),1.569,.052);
    const elbow=joint(arm,'elbow'+k,k*.086,-.369,-.044);
    const hand=joint(elbow,'hand'+k,0,-.168,.36);
    pauldron(arm,k,heavy?1.51:.85);
    sweep(arm,bone,[[0,0,0,.067],[k*.038,-.085,0,.044],[k*.082,-.29,-.048,.039],[k*.086,-.369,-.044,.062]]);
    for(const t of sides)sweep(elbow,bone,[[t*.028,0,0,.042],[t*.035,-.11,.213,.023],[t*.023,-.168,.36,.037]]);
    sweep(elbow,heavy?iron:hide,[[0,-.053,.116,.095],[0,-.143,.269,.072],[0,-.155,.316,.062]]);
    oval(hand,bone,0,0,0,.07,.082,.062);
    for(let i=0;i<4;i++)wire(hand,bone,.014,[k*.043,-.032+i*.024,.022],[0,-.022+i*.024,.09],[-k*.042,-.041+i*.024,.059]);
    if(seer){
      if(k===1){
        wire(hand,hide,.035,[0,-.873,0],[0,1.146,0]);
        for(const t of sides)sweep(hand,brass,[[0,.665,0,.047],[t*.173,1,0,.021],[t*.084,1.32,0,.001]]);
      }
    }else if(archer){
      if(k===-1)bow(grp(0,0,0,hand));
      for(let i=0;i<3;i++){
        const x=k*(.101+.052*i);
        wire(p,hide,.016,[0,1.023,-.174],[x,1.885-i*.046,-.29]);
        oval(p,bone,x,1.88-i*.046,-.297,.024,.089,.015);
      }
    }else if(k===-1&&!heavy)shield(grp(0,0,.07,hand));
    else sword(hand,heavy?1.09:.91);
  }
  // Torn cowl pulled behind the shoulders.
  surface(p,rag,22,6,(u,v)=>{
    const x=u*2-1;
    return [x*(.298+.115*v)+v*.134,1.681-v*(.83+.22*sin(33*u)+.088*sin(63*u)),-.19-.26*v+.052*sin(28*u+v*2),.6+.31*sin(28*u)];
  });
}
function hellhound(p){
  // High withers, tucked belly, lowered muzzle and digitigrade hocks.
  sweep(p,hide,[[0,.627,-.806,.043],[0,.696,-.54,.309],[0,.772,-.292,.252],[0,.797,.125,.384],[0,.887,.386,.402],[0,.76,.592,.284],[0,.615,.711,.223]],1.13,14);
  sweep(p,soot,[[0,.73,-.656,.091],[0,.642,-.902,.059],[.12,.353,-1.128,.042],[.253,.428,-1.282,.001]]);
  const head=joint(p,'neck',0,.693,.637);
  loft(head,bone,[[-.372,.11,.157,.383],[-.28,.162,.244,.314],[-.165,.22,.242,.215],[.038,.24,.295,.093],[.16,.209,.192],[.241,.006,.009]]);
  for(let i=0;i<9;i++){
    const z=.391-i*.105,y=1.149-i*.036;
    sweep(p,i%3?iron:brass,[[0,y-.057,z,.085],[0,y+.119,z-.079,.048],[0,y+.232,z-.222,.002]],.53);
  }
  for(const k of sides){
    oval(head,socket,k*.151,.003,.291,.075,.041,.071);
    const horn=[];
    for(let i=0;i<=25;i++){
      const t=i/25,a=t*4.89-.55;
      horn.push([k*(.169+.432*sin(t*2.28)),.039+.377*sin(a),.16-.408*cos(a),.151*(1-t**1.4),i%2?.68:1.13]);
    }
    sweep(head,brass,horn,1,10);
    sweep(head,ivory,[[k*.131,-.341,.376,.066],[k*.207,-.148,.591,.04],[k*.228,.063,.609,.001]]);
    for(let i=0;i<11;i++){
      const t=i/11,x=k*(.245+.077*sin(i)),y=1.108-.31*t,z=.452-t;
      sweep(p,i%2?iron:soot,[[k*.062,y,z,.117],[x,y-.078,z-.098,.123],[x*1.26,y-.211,z-.18,.069],[x*1.17,y-.266,z-.345,.001]],.51);
    }
    for(const end of sides){
      const leg=joint(p,'leg'+k+':'+end,k*.238,.725,end*.429);
      sweep(leg,hide,[[0,.136,0,.164],[k*.067,-.135,.02,.142],[k*.027,-.278,.125,.084],[0,-.483,-.068,.059],[0,-.62,.03,.047]]);
      oval(leg,soot,.01,-.639,.084,.081,.074,.157);
      for(let j=-1;j<=1;j++)sweep(leg,bone,[[j*.045,-.646,.161,.031],[j*.045,-.69,.289,.001]]);
    }
  }
}
function fiend(p){
  const skin=0x78372b;
  sweep(p,skin,[[0,.79,-.339,.052],[0,.902,-.186,.131],[0,.987,.09,.21],[0,1.092,.242,.135]]);
  const face=grp(0,1.11,.284,p);face.rotation.x=.18;skull(face);
  sweep(p,skin,[[0,.81,-.31,.057],[0,.581,-.56,.033],[.07,.476,-.9,.026],[-.16,.699,-1.32,.001]]);
  for(const k of sides){
    sweep(face,iron,[[k*.104,.116,0,.069],[k*.172,.28,-.087,.051],[k*.248,.381,-.298,.001]]);
    sweep(p,skin,[[k*.071,.873,-.191,.078],[k*.27,.653,.075,.069],[k*.172,.48,-.178,.043],[k*.23,.337,-.059,.005]]);
    const wing=joint(p,'wing'+k,k*.117,1.033,.082);
    const tips=[[1.38,.13,.287],[1.21,-.104,-.154],[.849,-.247,-.563],[.5,-.372,-.766],[.045,-.433,-.595]];
    const wrist=V(.688,.326,.149);
    sweep(wing,hide,[[0,0,0,.069],[k*.28,.068,-.176,.062],[k*wrist.x,wrist.y,wrist.z,.041],[k*.819,.49,.303,.001]]);
    tips.forEach(([x,y,z],i)=>{
      sweep(wing,iron,[[k*wrist.x,wrist.y,wrist.z,.034],[k*(wrist.x+x)*.5,(wrist.y+y)*.5+.053,(wrist.z+z)*.5,.019],[x*k,y,z,.001]]);
      if(!i)return;
      const a=V(...tips[i-1]),b=V(x,y,z);
      surface(wing,skin,9,7,(u,v)=>{
        const q=a.clone().lerp(b,u).lerp(wrist,v),scallop=sin(u*Math.PI);
        return [q.x*k,q.y+.072*scallop,q.z+scallop*(1-v)**5*.125,.65+.61*scallop+.09*sin(u*32)];
      });
    });
  }
}

function plumage(wing,k){
  // Thin, ridged vanes hanging from the wing bones. Unequal tips and
  // gaps between primaries break up the outline against the paving.
  sweep(wing,iron,[[0,0,0,.182],[k*.61,.606,-.367,.169],[k*1.52,1.086,-.664,.12],[k*2.364,1.221,-1.021,.005]]);
  for(let row=0;row<4;row++){
    const n=18+row*2;
    for(let i=0;i<n;i++){
      const t=i/n,reach=(1-row*.189)*(.89+.13*cos(i*45+row));
      const x=.08+1.84*t,y=.224+1.156*t,z=-.91*t+row*.138;
      const dx=(.39+1.122*t)*reach,dy=(-2.24+2.77*t)*reach,dz=(-.657-.46*sin(3*t))*reach;
      const len=Math.hypot(dx,dy),tone=[0x272935,0x39393d,0x484545,0x65605a][row];
      surface(wing,tone,6,13,(u,v,j,l)=>{
        const w=(u*2-1)*(.173-row*.016)*sin(Math.PI*(v*.84+.16))**.68*(l%5===1&&j===0?.54:1);
        return [k*(x+dx*v-w*dy/len+.135*sin(v*3)),y+dy*v+w*dx/len-.243*sin(v*3),
          z+dz*v-.063*Math.abs(2*u-1),(.35+v*.96)*(j===3?1.58:.83+.17*cos(l+u*5))];
      });
      if(!(i%3))sweep(wing,row===3?brass:silver,[[x*k,y,z,.014],[k*(x+.5*dx+.135),y+.5*dy-.243,z+.5*dz,.009],[k*(x+dx),y+dy,z+dz,.001]]);
    }
  }
  for(let i=0;i<4;i++){
    const x=.17+i*.38,y=.116+i*.236;
    sweep(wing,brass,[[k*x,y,.221,.061],[k*(x+.281),y+.364,.172,.048],[k*(x+.452),y+.953,-.112,.002]]);
  }
}
function auditor(p){
  shroud(p,0x37222a,2.39,1.034);
  loft(p,iron,[[1.48,.517,.456],[1.87,.605,.438],[2.137,.562,.387],[2.584,.963,.623],[2.964,1.036,.55],[3.16,.47,.421],[3.276,.26,.25]],9);
  for(let i=0;i<5;i++){
    const y=1.541+.118*i,w=.65-i*.014;
    loft(p,i%2?soot:brass,[[y,w,.482],[y+.027,w+.018,.5,0,1.45],[y+.117,w-.034,.439,0,.51]]);
  }
  // Narrow embossed brass trim follows the robe pleats.
  for(let i=0;i<17;i++){
    const a=i*TAU/17,x=sin(a),z=cos(a);
    sweep(p,i%3?rust:brass,[[.57*x,1.711,z*.51,.025],[x*.713,1.198,z*.581-.018,.016],[x*.887,.537+.078*sin(7*i),z*.725-.103,.025],[x*.965,.168+.18*cos(i*11),z*.809-.178,.001]]);
  }
  const head=joint(p,'neck',0,3.62,.316);head.rotation.x=-.29;
  const hood=grp(0,0,0,head);hood.scale.setScalar(2.27);skull(hood,0x282528);
  // A battered ceremonial faceplate and swept, fluted antlers.
  for(const k of sides){
    for(let j=0;j<4;j++){
      const x=k*(.053+j*.066);
      sweep(head,j===3?brass:iron,[[x,.006,.448-j*.038,.051],[x*1.1,-.198,.47-j*.046,.053],[x*.81,-.626+j*.087,.402-j*.062,.008]],.61);
    }
    sweep(head,brass,[[0,.12,.543,.068],[k*.214,.184,.468,.064],[k*.411,.377,.215,.042],[k*.534,.635,-.034,.003]]);
    for(let j=0;j<3;j++){
      const path=[];
      for(let i=0;i<=18;i++){
        const t=i/18,a=t*(1.32+j*.21);
        path.push([k*(.19+j*.075+(.33+.136*j)*sin(a*1.54)),.279+t*(1.16-j*.212),.159-.58*t+.21*sin(t*6),.113*(1-t**1.45),i%2?.51:1.22]);
      }
      sweep(head,j===1?brass:iron,path,1,9);
    }
    for(let i=0;i<3;i++){
      sweep(p,i===1?brass:iron,[[k*.051,2.26,.735,.033],[k*(.173+i*.071),2.681,.736,.045],
        [k*(.189+i*.133),3.119,.592,.042],[k*(.395+i*.114),3.314,.157,.003]]);
    }
    for(let j=0;j<6;j++){
      const y=1.998+j*.17;
      sweep(p,j===5?brass:silver,[[k*(.565+.083*j),y+.176,.121,.113],[k*.51,y+.184,.526,.085],[k*.265,y+.061,.618,.052],[k*.078,y-.083,.69,.004]],.65);
    }
    const arm=joint(p,'arm'+k,k*1.046,2.936,.011);
    pauldron(arm,k,2.97);
    sweep(arm,iron,[[0,.036,0,.308],[k*.226,-.621,-.089,.223],[k*.384,-.971,.044,.177],[k*.323,-1.615,.34,.144]]);
    for(let j=0;j<3;j++){
      sweep(arm,iron,[[k*.141,-.18,.063*j,.092],[k*.412,.214,j*.122,.113],[k*.508,.47+j*.061,j*.083,.071],[k*.523,.701-j*.089,-.12+j*.082,.001]]);
    }
    for(let j=0;j<5;j++){
      const r=.318-j*.028,y=-.884-j*.139,z=.064+j*.066;
      const cuff=grp(k*.352,y,z,arm);cuff.rotation.x=-.36;
      loft(cuff,iron,[[-.172,r*.88,r*.86],[.006,r,r],[.073,r,r,0,.59]],6);
      loft(cuff,brass,[[0,r+.012,r+.012],[.032,r+.021,r+.021]]);
    }
    const hand=grp(k*.327,-1.634,.368,arm);
    oval(hand,iron,0,0,0,.214,.225,.152);
    for(let i=-2;i<=2;i++){
      const x=i*.084;
      sweep(hand,brass,[[x,0,.02,.05],[x*1.245,-.197,.076,.045],[x,-.37,.151,.03],[x*.62,-.419,.303,.001]]);
    }
    if(k===1){
      const staff=grp(0,0,.133,hand);staff.rotation.x=.28;staff.rotation.z=-.276;
      wire(staff,hide,.054,[0,-1.53,0],[0,2.807,0]);
      for(let i=0;i<8;i++)wire(staff,brass,.072,[0,1.95+i*.12,0],[0,2.012+i*.12,0]);
      sweep(staff,silver,[[-.264,2.498,0,.004],[0,2.639,0,.16],[.394,2.663,0,.127],[.89,2.408,0,.098],[1.289,1.994,0,.052],[1.531,1.39,0,.001]],.41,8);
    }
    plumage(joint(p,'wing'+k,k*.51,2.772,-.353),k);
  }
  const crown=joint(p,'crown',0,3.125,-1.29);crown.rotation.x=-.23;
  for(const r of [1.481,1.602,1.681])circle(crown,brass,0,0,0,r,r,.016,96);
  for(let i=0;i<56;i++){
    const a=TAU*i/56;
    wire(crown,brass,.013,[sin(a)*1.486,cos(a)*1.486,0],[sin(a)*1.682,cos(a)*1.682,0]);
    if(!(i%8))circle(crown,edge,1.587*sin(a),1.587*cos(a),.03,.14,.14,.013,16);
  }
}
function ward(p){
  for(let i=0;i<3;i++){
    const arch=grp(0,0,0,p);arch.rotation.y=i*TAU/6;
    circle(arch,brass,0,1.52,0,.564,.78,.027);
  }
  loft(p,iron,[[0,.755,.755],[.16,.769,.769],[.28,.501,.51],[.41,.437,.438],[.63,.2,.2]],0,0,8);
  for(let i=0;i<5;i++){
    const a=i*TAU/5,x=sin(a),z=cos(a);
    sweep(p,brass,[[.31*x,.262,.31*z,.109],[.537*x,1.081,.537*z,.077],[.616*x,1.758,.616*z,.049],[.409*x,2.31,.409*z,.002]]);
  }
  loft(p,0x608297,[[.589,0,0],[1.188,.292,.285],[1.758,.24,.205],[2.545,.009,.011]],0,0,6);
}

export function bestiary(scene){
  const halo=haloMap(),wear=patina(),templates=new Map(),pools=new Map();
  const armor=mat(0xffffff,{vertexColors:true,side:THREE.DoubleSide,map:wear,bumpMap:wear,bumpScale:.052,
    metalness:.35,roughness:.51,emissiveIntensity:.19});
  const shade=new THREE.MeshBasicMaterial({color:0x080504,map:halo,opacity:.99,transparent:true,depthWrite:false});
  const plane=new THREE.PlaneGeometry(1,1);
  const spark=new THREE.SphereGeometry(1,9,6);
  function spawn(type){
    if(!pools.has(type))pools.set(type,[]);
    const pool=pools.get(type);
    if(pool.length)return pool.pop();
    const boss=type==='boss',bat=type==='imp',beast=type==='ram',caster=type==='scribe',archer=type==='archer';
    if(!templates.has(type)){
      const shape=grp();
      if(boss)auditor(shape);
      else if(bat)fiend(shape);
      else if(beast)hellhound(shape);
      else if(type==='ward')ward(shape);
      else revenant(shape,type);
      bake(shape,armor);templates.set(type,shape);
    }
    const m=grp(0,0,0,scene),body=templates.get(type).clone(),bm=armor.clone();
    m.add(body);body.traverse(q=>{if(q.isMesh)q.material=bm;});
    const pivot=name=>body.getObjectByName(name);
    const foot=new THREE.Mesh(plane,shade);foot.rotation.x=-Math.PI/2;foot.position.y=.027;
    foot.scale.setScalar(boss?6.8:beast?3.8:2.94);m.add(foot);
    const core=glow(caster?0x60ebbe:type==='ward'?0x57dfff:0xff973f,2.38);
    function light(parent,x,y,z,w,h,d){
      const o=M(spark,core,x,y,z,parent);o.scale.set(w,h,d);o.castShadow=false;
      return o;
    }
    const neck=pivot('neck');
    if(neck&&!boss&&!beast)neck.scale.setScalar(archer?.94:type==='husk'?.897:1);
    if(neck)for(const k of sides){
      if(boss)light(neck,k*.144,.041,.435,.106,.019,.019).rotation.z=k*.19;
      else if(beast)light(neck,k*.162,.002,.351,.037,.015,.026);
      else if(!archer)light(neck,k*.063,.006,.173,.014,.007,.008);
    }
    if(caster){
      light(pivot('hand1'),0,1,0,.101,.166,.101);
      aura(pivot('hand1'),halo,0x54eec2,0,1.04,0,1.4);
    }
    if(type==='ward'){
      light(body,0,1.4,0,.284,.546,.31);aura(body,halo,0x26cbff,0,1.52,0,3.18);
    }
    if(boss){
      light(body,0,2.631,.635,.079,.513,.074);
      aura(body,halo,0xff6124,0,2.559,.706,1.911,.69);
      for(const k of sides){
        for(let i=0;i<7;i++){
          const a=i*.211;
          light(pivot('crown'),k*1.56*cos(a),1.56*sin(a),.021,.043,.049,.049);
        }
      }
    }
    const hands=sides.map(k=>pivot('arm'+k));
    const legs=sides.map(k=>({hip:pivot('hip'+k),shin:pivot('knee'+k),elbow:pivot('elbow'+k),
      wing:pivot('wing'+k),fore:pivot('leg'+k+':1'),hind:pivot('leg'+k+':-1')}));
    function animate(f,time){
      const t=time*(bat?17:beast&&f.rush?22:10)+(f.seed||0);
      const lift=f.action?Math.min(1,1-f.wind/f.duration):0;
      if(!boss)body.position.y=bat||caster?.109+.114*sin(t*.51):.047*(1-cos(t*2));
      if(neck&&!boss)neck.rotation.x=(beast?.091:-.257)+.045*sin(t*2)+.09*lift;
      for(const [i,k] of sides.entries()){
        const {wing,hip,shin,fore,hind,elbow}=legs[i],stride=k*sin(t);
        if(wing&&boss){
          wing.rotation.y=k*(-.193+.154*sin(time*1.83));
          wing.rotation.z=k*(.103*sin(time*2.33)+(f.action?.24:0)+.104*(f.phase-1));
        }else if(wing){
          wing.rotation.z=k*(.13+sin(t)*.69);wing.rotation.y=k*.24*cos(t);
        }
        if(hip){
          hip.rotation.x=(-.144-stride*.591)*(1-lift);
          shin.rotation.x=.184+Math.max(0,k*cos(t))*.81*(1-lift);
        }
        if(fore){fore.rotation.x=stride*.54;hind.rotation.x=-stride*.47;}
        if(elbow){
          hands[i].rotation.x=archer?(i?-.37-lift*.39:-1.05-lift*.19):caster?-.47-lift:stride*.29-.11-(i?1.29:.41)*lift;
          hands[i].rotation.y=archer?(i?-.65:.19):.066*stride;
          elbow.rotation.x=archer?(i?-.68-.7*lift:.61):-.21+lift*.23;
          hands[i].rotation.z=k*(archer?.08:.174+.13*lift);
        }
      }
    }
    const model={m,body,bm,core,hands,crown:pivot('crown'),animate,recycle(){
      m.visible=false;m.rotation.set(0,0,0);body.position.set(0,0,0);bm.color.setScalar(1);core.emissiveIntensity=2.38;
      pool.push(model);
    }};
    return model;
  }
  const dead=[];
  function fall(f){
    f.m.visible=true;
    f.core.emissiveIntensity=0;f.bm.emissive.setHex(0);
    dead.push({f,age:0,start:f.body.rotation.x,roll:.29*Math.sin(f.seed*51),size:f.m.scale.x});
    if(dead.length>24)dead.shift().f.recycle();
  }
  function remains(dt){
    for(let i=dead.length-1;i>=0;i--){
      const d=dead[i],{f,start,roll,size}=d;
      const t=d.age+=dt,k=Math.min(t/.324,1),sink=Math.max(0,(t-1.9)/.81);
      const low=f.type==='ram'||f.type==='imp';
      f.body.rotation.set(start*(1-k)-k*(low?.81:1.56),roll+k*roll,k*roll);
      f.body.position.set(0,Math.sin(k*Math.PI)*.185+(low?-.39:.14)*k-sink*.65,-k*.257);
      f.bm.color.setScalar(.26+.74*(1-k));
      f.m.scale.y=size*(1-.36*k);
      if(sink>=1){f.recycle();dead.splice(i,1);}
    }
  }
  return {fall,remains,monster:spawn,judge:()=>spawn('boss'),totem:()=>spawn('ward')};
}
