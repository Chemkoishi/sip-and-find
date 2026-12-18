// All dimensions here are in the same local plane as the active glass.
// Origin is the actual outlet, so the stream follows the lip as it moves.
const tau=Math.PI*2;
const edge='rgba(253,237,197,.65)';
const sheen='rgba(255,255,245,.63)';
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function ramp(ctx,lo,hi,colors){
  const g=ctx.createLinearGradient(0,lo,0,hi);
  for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
  return g;
}
function fill(ctx,color,line,width=1){
  ctx.fillStyle=color;ctx.fill();
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke();}
}
function box(ctx,x,y,w,h,r,color,line){
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);fill(ctx,color,line);
}
function oval(ctx,x,y,rx,ry,color,line){
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);fill(ctx,color,line);
}
function stroke(ctx,color,width,...points){
  ctx.beginPath();ctx.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
}
function metal(ctx,r){
  return ramp(ctx,-r,r,['#73604a','#fff4ce','#b69e72','#795e40','#d2ba8e','#4e4131']);
}

// Neck length, shoulders, radius, overall length, label width.
const shapes={
  classic:[57,83,25,179,52],
  column:[45,66,24,174,63],
  round:[34,65,29,158,49],
  square:[44,59,28,169,64],
  taper:[61,88,26,177,46],
  flask:[32,49,34,141,54],
  bell:[57,103,34,155,37],
  decanter:[37,72,36,135,40],
  ribbed:[52,72,23,178,40],
  wine:[65,108,25,186,55],
  mini:[30,42,21,105,37]
};

function bottlePath(ctx,key){
  const [neck,body,r,end]=shapes[key];
  const w=key==='wine'?8:10;
  ctx.beginPath();
  ctx.moveTo(15,-w+1);ctx.lineTo(neck,-w);
  if(key==='bell'){
    ctx.bezierCurveTo(neck+25,-w-1,body-15,-r,body+6,-r);
    ctx.quadraticCurveTo(end-14,-r,end-3,-r+10);
    ctx.quadraticCurveTo(end+5,0,end-3,r-10);
    ctx.quadraticCurveTo(end-14,r,body+6,r);
    ctx.bezierCurveTo(body-15,r,neck+25,w+1,neck,w);
  }else{
    const corner=key==='decanter'?18:key==='flask'?6:4;
    const foot=key==='taper'?r-6:key==='decanter'?r-2:r;
    const square=key==='square'||key==='flask';
    const shoulder=square?3:(body-neck)*.48;
    ctx.bezierCurveTo(neck+shoulder,-w-1,body-shoulder-4,-r,body,-r);
    ctx.lineTo(end-corner,-foot);
    ctx.quadraticCurveTo(end,-foot,end,-foot+corner);
    ctx.lineTo(end,foot-corner);
    ctx.quadraticCurveTo(end,foot,end-corner,foot);
    ctx.lineTo(body,r);
    ctx.bezierCurveTo(body-shoulder-4,r,neck+shoulder,w+1,neck,w);
  }
  ctx.lineTo(15,w-1);ctx.closePath();
}

function bottle(ctx,s,angle,ml){
  const [neck,body,r,end,w]=shapes[s.shape];
  bottlePath(ctx,s.shape);
  fill(ctx,s.body,edge,1.3);
  ctx.save();ctx.clip();
  const glass=ramp(ctx,-r,r,['#101f364a','#ffffff46','#fefde710','#f8eed409','#210f1528','#1a0e1866','#fff4d569']);
  ctx.fillStyle=glass;ctx.fillRect(14,-r,end,r*2);
  // Air pocket in the raised heel remains level in the room, not the bottle.
  if(s.key!=='coconut'){
    const h=-r*0.85+Math.min(1,ml/580)*r*.66+Math.sin(angle)*end*.56;
    ctx.save();ctx.rotate(-angle);
    ctx.fillStyle='#f6f6db35';ctx.fillRect(0,-140,end+20,h+140);
    stroke(ctx,'#fff8ce7d',1,0,h,end+20,h);ctx.restore();
  }
  if(s.shape==='ribbed'||s.key==='red-bitter'){
    for(let j=-4;j<=4;j++)stroke(ctx,'#fff7cf48',1.35,body,r*j*.185,end-7,r*j*.185);
  }
  // Two plain colour bands share the curvature and lighting of the body.
  const x=(body+end-w)*.5-3;
  const tall=r-(s.shape==='taper'?5:1.8);
  ctx.fillStyle=s.band;ctx.fillRect(x,-tall,w,tall*2);
  ctx.fillStyle=s.trim;ctx.fillRect(x+w*.65,-tall,w*.26,tall*2);
  ctx.fillRect(x+2,-tall,2,tall*2);
  ctx.fillStyle=glass;ctx.fillRect(x,-r,w,2*r);
  stroke(ctx,'#ffedbeaa',.9,x+w-2,-tall,x+w-2,tall);
  if(s.shape==='square'||s.shape==='flask'){
    stroke(ctx,'#ffffff54',1,body-1,-r+6,end-4,-r+6);
    stroke(ctx,'#20131b52',1.6,body+1,r-6,end-5,r-6);
  }
  ctx.fillStyle='#fff9eb44';ctx.fillRect(end-8,-r,3,r*2);
  ctx.fillStyle='#1c171d52';ctx.fillRect(end-5,-r,3,r*2);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(21,-5.6);ctx.lineTo(neck-2,-6);
  ctx.bezierCurveTo(neck+12,-7,body-13,-r+4,body+4,-r+4);
  ctx.lineTo(end-(s.shape==='decanter'?21:14),-r+(s.shape==='taper'?9:4));
  ctx.strokeStyle=sheen;ctx.lineWidth=1.6;ctx.stroke();
  stroke(ctx,'#fdf8d88a',1.2,body+8,r*.81,end-17,r*.8);
  if(s.shape==='wine'){
    box(ctx,2,-8,25,16,1,s.trim);
    box(ctx,0,-10,7,20,2,s.band,edge);
    oval(ctx,0,0,2.4,8,'#392c22',sheen);
  }else{
    box(ctx,16,-10.5,Math.min(23,neck-16),21,1,s.trim,edge);
    ctx.fillStyle=ramp(ctx,-10,10,['#070c2144','#ffffff45','#00000038']);ctx.fillRect(16,-10,Math.min(23,neck-16),20);
    box(ctx,14,-11,6,22,1.8,s.band,edge);
    box(ctx,10,-7.5,4,15,1,'#282526');
    ctx.beginPath();ctx.moveTo(0,-2.6);ctx.lineTo(9,-4.1);ctx.lineTo(11,-6.6);ctx.lineTo(12,6.6);ctx.lineTo(9,4.1);ctx.lineTo(0,2.6);ctx.closePath();
    fill(ctx,metal(ctx,6.5),'#d4b98c',.65);
    oval(ctx,0,0,1.5,2.6,'#3b302b','#f1dbac');
  }
}

// Tall folded juice pack, with a separate shaded gusset and a generic fruit
// cross-section. Cartons have a short threaded mouth instead of a bar pourer.
function fruit(ctx,key,color){
  ctx.save();ctx.translate(83,0);
  if(key==='berry'||key==='grape'){
    const points=key==='berry'?[[-7,6],[7,5],[1,-6]]:[[-7,8],[7,8],[0,-3],[0,-14]];
    for(const [x,y] of points){
      oval(ctx,x,y,8,8,color,'#fff4df');oval(ctx,x-3,y-3,2.2,1.45,'#ffe4dead');
    }
  }else if(key==='apple'){
    oval(ctx,-4,0,12,11,'#9ebe58');oval(ctx,5,0,12,11,'#a6c957');
    oval(ctx,4,1,8,8,'#f6e8a5');oval(ctx,3,0,2.1,1.5,'#624735');
  }else{
    oval(ctx,0,0,16,16,color,'#ef8524');
    oval(ctx,0,0,13,13,'#ffb133','#fff8cc');
    for(let n=0;n<8;n++){
      ctx.rotate(Math.PI/4);stroke(ctx,'#fff3bc',1.45,0,0,12,0);
    }
  }
  ctx.beginPath();ctx.moveTo(-17,-5);ctx.quadraticCurveTo(-25,2,-19,13);
  ctx.quadraticCurveTo(-10,5,-17,-5);fill(ctx,'#477e4b');ctx.restore();
}

function carton(ctx,s){
  // The mouth is on the lower sloping panel as the carton tips.
  ctx.translate(0,-8);
  ctx.beginPath();ctx.moveTo(11,-16);ctx.lineTo(30,-32);ctx.lineTo(141,-32);ctx.lineTo(151,-22);
  ctx.lineTo(151,31);ctx.lineTo(31,31);ctx.lineTo(11,17);ctx.closePath();fill(ctx,s.body,edge);
  ctx.beginPath();ctx.moveTo(30,-32);ctx.lineTo(142,-32);ctx.lineTo(151,-22);ctx.lineTo(35,-22);ctx.closePath();
  fill(ctx,'#fff5d76b',edge);
  ctx.beginPath();ctx.moveTo(11,-16);ctx.lineTo(30,-32);ctx.lineTo(35,-22);ctx.lineTo(11,17);ctx.closePath();
  fill(ctx,s.trim,'#4e2b2c80');
  ctx.beginPath();ctx.moveTo(11,17);ctx.lineTo(35,-22);ctx.lineTo(31,31);ctx.closePath();fill(ctx,'#f8d78d70',edge);
  box(ctx,8,-17,5,34,1,s.band,edge);
  ctx.fillStyle=ramp(ctx,-22,31,['#fff6dd50','#fffae405','#260e2236']);ctx.fillRect(35,-22,116,53);
  ctx.beginPath();ctx.moveTo(44,-22);ctx.bezierCurveTo(68,-4,40,19,54,31);
  ctx.lineTo(127,31);ctx.bezierCurveTo(115,12,133,-10,120,-22);ctx.closePath();fill(ctx,'#fff7dc');
  ctx.save();ctx.translate(3,5);fruit(ctx,s.key,s.body);ctx.restore();
  stroke(ctx,'#faf5d879',1.6,40,29,149,29);
  stroke(ctx,s.trim,5,140,-21,140,29);
  box(ctx,1,0,13,16,2,'#f7f0db','#a69b81');
  for(let i=3;i<14;i+=3)stroke(ctx,'#b7ae98',1,i,1,i,15);
  oval(ctx,1,8,2.8,7.6,'#634e37','#fffbed');
}

function pitcher(ctx,s,angle,ml,sample){
  // Handle behind the far wall. The top edge runs down to the pouring lip.
  ctx.beginPath();ctx.moveTo(34,-27);ctx.bezierCurveTo(21,-51,85,-49,89,-27);
  ctx.strokeStyle='#a8ced49e';ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle='#f2fffaab';ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(18,-25);ctx.quadraticCurveTo(20,-29,23,-29);
  ctx.lineTo(116,-34);ctx.quadraticCurveTo(128,-34,128,-23);ctx.lineTo(128,20);
  ctx.quadraticCurveTo(128,31,117,31);ctx.lineTo(27,26);ctx.quadraticCurveTo(18,25,15,16);ctx.closePath();
  fill(ctx,'#cceef73d','#d8f0e8',1.7);
  ctx.save();ctx.clip();
  const color=s.juice?s.body:'rgb('+sample.rgb.join(',')+')';
  const level=-12+Math.sin(angle)*36+Math.min(1,ml/420)*12;
  ctx.save();ctx.rotate(-angle);
  ctx.fillStyle=color;
  ctx.globalAlpha*=s.key==='plain' ? .44 : .94;
  ctx.fillRect(-16,level,180,125);
  stroke(ctx,'#fffaccd9',2,-10,level,141,level);ctx.restore();
  ctx.fillStyle=ramp(ctx,-31,31,['#cff9ff57','#fffbdb02','#5e210d26','#fff9dd38']);
  ctx.fillRect(0,-35,130,70);
  stroke(ctx,'#fff4c86b',3,121,-31,121,31);
  for(let j=0;j<5;j++)stroke(ctx,'#fffdf1cc',1.5,40+j*15,24,40+j*15,j%2?18:12);
  ctx.restore();
  stroke(ctx,sheen,2.2,4,-2,20,-24,52,-26);
  stroke(ctx,'#fff6e8b3',2,65,-27,111,-29);
  stroke(ctx,'#fff9e1b3',1.1,2,1,21,18);
}

function can(ctx,s){
  ctx.translate(0,-13);
  box(ctx,5,-26,113,52,10,s.body,edge);
  ctx.fillStyle=s.trim;ctx.fillRect(36,-26,19,52);
  ctx.fillStyle=ramp(ctx,-26,26,['#101c2c88','#fffdf460','#ffffff03','#0b141834','#10182077']);
  ctx.fillRect(14,-26,94,52);
  for(const [x,y,r] of [[69,-10,5],[76,6,8],[92,-4,3],[66,13,2]])oval(ctx,x,y,r,r,'#ffffff2e',sheen);
  for(const x of [4,111])box(ctx,x,-24,6,48,2,metal(ctx,24),sheen);
  oval(ctx,4,0,5,23,'#b9b9af',sheen);
  oval(ctx,3,13,3,7,'#233331');
  oval(ctx,3,-2,1.7,5,'#838f88','#eae8d1');
}
function squeezeBottle(ctx,s){
  ctx.beginPath();ctx.moveTo(0,-2);ctx.lineTo(22,-9);ctx.lineTo(22,9);ctx.lineTo(0,2);ctx.closePath();fill(ctx,s.trim,edge);
  box(ctx,20,-18,13,36,3,s.trim,edge);
  box(ctx,32,-23,95,46,10,s.body,edge);
  ctx.fillStyle=ramp(ctx,-23,23,['#ffe8b291','#ffedca22','#5926174d']);
  ctx.fillRect(41,-23,77,46);
  for(let x=49;x<118;x+=11)stroke(ctx,sheen,1.2,x,18,x,12);
  stroke(ctx,sheen,1.8,42,-17,112,-17);
}

// Hinged citrus press. Both the compression of the fruit and the lever
// angle are functions of the same stroke that drives the metered juice.
function press(ctx,s,force){
  const gold=ramp(ctx,-22,0,[s.band,s.body,s.trim,'#804311']);
  const joint=-35;
  ctx.save();
  ctx.rotate(.235);
  const grip=(upper)=>{
    const y=upper?-8:0;
    ctx.beginPath();ctx.moveTo(22,-24+y);
    ctx.bezierCurveTo(54,-26+y,82,-20+y,119,-17+y);
    ctx.quadraticCurveTo(134,-16+y,131,-8+y);
    ctx.quadraticCurveTo(130,-3+y,119,-5+y);
    ctx.lineTo(53,-12+y);ctx.quadraticCurveTo(37,-15+y,23,-12+y);
    ctx.closePath();
    fill(ctx,ramp(ctx,-26+y,-6+y,[s.band,s.body,s.trim]),'#714119',1.3);
    stroke(ctx,'#fffacfbb',1.6,38,-22+y,119,-14+y);
    oval(ctx,121,-11+y,4.4,2.25,'#423821','#fff0ad');
  };
  grip(false);
  // Far rim and the cut face of the halved fruit.
  oval(ctx,0,-20,35,8,s.trim,s.band);
  oval(ctx,0,-19,30,5,'#6f5118');
  ctx.save();
  ctx.translate(0,-17);
  ctx.scale(1+.06*force,1-.74*force);
  ctx.beginPath();ctx.arc(0,0,24,Math.PI,tau);ctx.closePath();
  fill(ctx,s.band,s.body,3.8);
  ctx.beginPath();ctx.arc(0,0,20,Math.PI,tau);ctx.closePath();
  fill(ctx,s.key==='lime'?'#b4d751':'#ffda49','#fff6be',2);
  for(let n=1;n<6;n++){
    const a=n*Math.PI/6;
    stroke(ctx,'#fffee2',1.5,0,-1,19*Math.cos(a),-19*Math.sin(a));
  }
  oval(ctx,0,-1,3,3,'#fffde4');
  ctx.restore();
  // Moving upper jaw, hinged to the stationary perforated bowl.
  ctx.save();ctx.translate(joint,-23);
  ctx.rotate(-.475+.46*force);ctx.translate(-joint,23);
  grip(true);
  ctx.beginPath();ctx.moveTo(-24,-31);ctx.bezierCurveTo(-21,-18,18,-18,25,-31);ctx.closePath();
  fill(ctx,ramp(ctx,-31,-21,['#676052','#d0c5a8','#eadcb7']),'#6e5931');
  ctx.beginPath();ctx.moveTo(joint,-29);
  ctx.quadraticCurveTo(-7,-46,27,-31);
  ctx.lineTo(43,-31);ctx.lineTo(42,-23);ctx.lineTo(21,-24);
  ctx.quadraticCurveTo(0,-30,-26,-23);ctx.lineTo(joint,-19);ctx.closePath();
  fill(ctx,ramp(ctx,-38,-24,[s.band,s.body,s.trim]),'#6e4218');
  ctx.beginPath();ctx.moveTo(-21,-32);ctx.quadraticCurveTo(-2,-39,18,-32);ctx.strokeStyle=sheen;ctx.lineWidth=2.2;ctx.stroke();
  ctx.restore();
  ctx.beginPath();ctx.moveTo(-34,-20);ctx.quadraticCurveTo(-30,-2,-5,0);
  ctx.lineTo(6,0);ctx.quadraticCurveTo(29,-2,34,-20);ctx.quadraticCurveTo(0,-13,-34,-20);ctx.closePath();
  fill(ctx,gold,'#91591f');
  ctx.beginPath();ctx.moveTo(-32,-19);ctx.quadraticCurveTo(0,-12,33,-19);ctx.strokeStyle=s.band;ctx.lineWidth=3.4;ctx.stroke();
  stroke(ctx,'#fff7b3bb',2,-22,-13,-16,-9,-10,-7);
  for(const x of [-9,-3,3,9])oval(ctx,x,-2.4,1.8,1.1,'#60451d');
  oval(ctx,joint,-23,8.6,8.6,s.trim,s.band);
  oval(ctx,joint,-23,5.4,5.4,'#cfc6a6','#654426');
  oval(ctx,joint,-23,2.9,2.9,'#5f604e',sheen);
  ctx.restore();
}

export function sourcePose(source,lip,center,yaw,tilt,elapsed,exit=0){
  const pressing=source.kind==='press';
  const settle=Math.min(1,elapsed/190);
  const lift=(1-settle)**2+exit*exit;
  const sway=Math.sin(elapsed*.006)*1.35;
  const y=pressing?Math.max(-2,lip.y-34):Math.max(-8,lip.y-56);
  const x=pressing?center:lip.x+1.5*sway;
  // In vessel space y = -57.5 is the top edge of the bench. Shorten
  // the tilt for long necks over tall glasses, leaving the outlet clear.
  const reach=shapes[source.shape]?.[3]??151;
  const radius=shapes[source.shape]?.[2]??(source.kind==='pitcher'?44:40);
  const scale=pressing?Math.min(1.08,(y+53)/69):
    Math.min(1,(y+53)/(radius+reach*.105));
  const maxPitch=clamp(((y+53)/scale-radius)/reach,.08,.44);
  const angle=pressing?0:Math.max(-maxPitch,-.29+yaw*.055+tilt*.06+sway*.012);
  return {x:x+lift*(pressing?5:19),y:y-9*lift,scale,angle:angle+lift*.19};
}

export function drawSource(ctx,pose,source,sample,ml,force,exit){
  ctx.save();ctx.translate(pose.x,pose.y);ctx.rotate(pose.angle);
  ctx.scale(pose.scale,pose.scale);ctx.globalAlpha*=1-exit*exit;
  ctx.lineCap='round';ctx.lineJoin='round';
  switch(source.kind){
    case 'bottle':bottle(ctx,source,pose.angle,ml);break;
    case 'press':press(ctx,source,force*(1-exit));break;
    case 'carton':carton(ctx,source);break;
    case 'pitcher':pitcher(ctx,source,pose.angle,ml,sample);break;
    case 'can':can(ctx,source);break;
    case 'squeeze':squeezeBottle(ctx,source);break;
  }
  ctx.restore();
}
