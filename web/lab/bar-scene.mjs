import {STAGE} from './glass-shapes.mjs';
import {VESSEL_FRAME} from './glass-view.mjs';

const {center,width,height}=STAGE;
const circle=Math.PI*2;
const backBar=[
  {x:14,rows:[
    [[17,13,37,'#657c65'],[41,16,28,'#6b6861'],[65,12,39,'#4e686b'],[86,15,32,'#87774f']],
    [[20,16,38,'#596957'],[46,12,31,'#805d53'],[68,16,42,'#4d6f74'],[92,11,33,'#777353']]
  ]},
  {x:242,rows:[
    [[18,15,34,'#7c6e4e'],[43,12,42,'#556d73'],[66,15,29,'#74605b'],[88,12,37,'#597a65']],
    [[19,12,42,'#685b4e'],[41,16,34,'#5b7e74'],[68,13,37,'#446874'],[91,12,27,'#807755']]
  ]}
];

function shelfBottle(ctx,x,bottom,breadth,tall,tint){
  const half=breadth/2;
  const neck=Math.max(2.2,breadth*0.2),top=bottom-tall;
  const shoulder=top+tall*0.32;
  ctx.beginPath();
  ctx.moveTo(x-neck,top);
  ctx.lineTo(x+neck,top);
  ctx.lineTo(x+neck,shoulder-3);
  ctx.quadraticCurveTo(x+half,shoulder,x+half,shoulder+4);
  ctx.lineTo(x+half,bottom-2);
  ctx.quadraticCurveTo(x+half,bottom,x+half-2,bottom);
  ctx.lineTo(x-half+2,bottom);
  ctx.quadraticCurveTo(x-half,bottom,x-half,bottom-2);
  ctx.lineTo(x-half,shoulder+4);
  ctx.quadraticCurveTo(x-half,shoulder,x-neck,shoulder-3);
  ctx.closePath();
  ctx.fillStyle=tint;ctx.fill();
  ctx.strokeStyle='rgba(217,213,177,.19)';ctx.lineWidth=0.75;ctx.stroke();
  ctx.fillStyle='rgba(233,213,164,.24)';ctx.fillRect(x-neck-0.5,top,neck*2+1,3);
  ctx.fillStyle='rgba(243,228,193,.27)';ctx.fillRect(x-half+1.5,bottom-12,breadth-3,7);
  ctx.fillStyle='rgba(227,242,220,.17)';ctx.fillRect(x-half+1,shoulder+4,1.6,bottom-shoulder-6);
}

function drawCabinet(ctx,rack,pan,edge){
  ctx.save();
  ctx.translate(rack.x+pan,9);
  ctx.scale(1,Math.min(1,(edge-19)/130));
  ctx.beginPath();
  ctx.roundRect(0,0,104,130,[13,13,3,3]);
  ctx.fillStyle='rgba(8,16,18,.72)';ctx.fill();
  ctx.strokeStyle='rgba(179,152,103,.28)';ctx.lineWidth=1;ctx.stroke();

  for(const [row,bottles] of rack.rows.entries()){
    const shelf=57+row*59;
    const light=ctx.createLinearGradient(0,shelf-47,0,shelf);
    light.addColorStop(0,'rgba(228,194,124,0)');
    light.addColorStop(1,'rgba(228,194,124,.17)');
    ctx.fillStyle=light;ctx.fillRect(5,shelf-47,94,47);
    ctx.globalAlpha=0.66;
    for(const [x,breadth,tall,tint] of bottles)shelfBottle(ctx,x,shelf,breadth,tall,tint);
    ctx.globalAlpha=1;
    const rail=ctx.createLinearGradient(5,0,99,0);
    rail.addColorStop(0,'rgba(168,140,94,.18)');
    rail.addColorStop(0.46,'rgba(219,185,126,.7)');
    rail.addColorStop(1,'rgba(168,140,94,.25)');
    ctx.fillStyle=rail;ctx.fillRect(5,shelf,94,1.3);
    ctx.fillStyle='rgba(4,7,9,.52)';ctx.fillRect(5,shelf+1.3,94,4);
  }
  ctx.restore();
}

export function drawBarStage(ctx,view,offset=0){
  ctx.clearRect(0,0,width,height);
  const {glass}=view;
  const {scale,x,y}=VESSEL_FRAME;
  const pan=-view.sinYaw*24;
  const base=glass.stand?.[0]??glass.floor;
  const contactY=y+scale*view.height(base);
  const ground=contactY+Math.max(3,view.tilt*9);
  const edge=contactY-62-view.tilt*56;

  const wall=ctx.createRadialGradient(center+pan,57,10,center+pan,74,181);
  wall.addColorStop(0,'rgba(98,138,124,.24)');
  wall.addColorStop(0.59,'rgba(41,79,76,.18)');
  wall.addColorStop(1,'rgba(7,14,17,.40)');
  ctx.fillStyle=wall;ctx.fillRect(0,0,width,edge);
  for(const rack of backBar)drawCabinet(ctx,rack,pan,edge);

  const counter=ctx.createLinearGradient(0,edge,0,height);
  counter.addColorStop(0,'rgba(128,86,56,.46)');
  counter.addColorStop(0.45,'rgba(152,107,77,.14)');
  counter.addColorStop(1,'rgba(81,49,39,.19)');
  ctx.fillStyle=counter;ctx.fillRect(0,edge,width,height-edge);
  ctx.fillStyle='rgba(226,179,121,.35)';ctx.fillRect(0,edge,width,1);
  ctx.fillStyle='rgba(14,10,11,.22)';ctx.fillRect(0,edge+1,width,3);
  ctx.beginPath();
  ctx.moveTo(13,edge+22);ctx.bezierCurveTo(99,edge+38,39,edge+58,-20,edge+72);
  ctx.moveTo(width+8,edge+27);ctx.bezierCurveTo(width-58,edge+42,width-26,edge+61,width+13,edge+83);
  ctx.strokeStyle='rgba(229,169,112,.13)';ctx.lineWidth=1;ctx.stroke();

  const poolX=center-pan*0.55;
  const depth=18+view.tilt*42;
  ctx.save();
  ctx.translate(poolX,ground);
  ctx.scale(1,depth/126);
  const pool=ctx.createRadialGradient(0,0,8,0,0,126);
  pool.addColorStop(0,'rgba(255,180,114,.38)');
  pool.addColorStop(0.55,'rgba(226,151,89,.14)');
  pool.addColorStop(1,'rgba(226,151,89,0)');
  ctx.fillStyle=pool;ctx.fillRect(-126,-126,252,252);
  ctx.restore();

  const contact=scale*((glass.stand?.[1]??glass.bottomHalf)+4);
  const shadowY=ground+view.tilt*contact*0.25;
  ctx.save();
  ctx.translate(x+(center+offset)*scale,shadowY);
  ctx.scale(1,(5+view.tilt*contact*0.7)/contact);
  const shadow=ctx.createRadialGradient(0,0,4,0,0,contact);
  shadow.addColorStop(0,'rgba(6,6,8,.72)');
  shadow.addColorStop(0.65,'rgba(8,5,6,.33)');
  shadow.addColorStop(1,'rgba(8,5,6,0)');
  ctx.fillStyle=shadow;ctx.fillRect(-contact,-contact,contact*2,contact*2);
  ctx.restore();
}

export function drawPourBottle(ctx,mouth,tilt,color){
  ctx.save();
  ctx.translate(mouth.x,mouth.y);
  ctx.rotate(tilt);
  const [red,green,blue]=color.map(Math.round);
  const glass=ctx.createLinearGradient(0,-29,0,29);
  glass.addColorStop(0,'#65716a');
  glass.addColorStop(0.29,'#303d36');
  glass.addColorStop(0.51,'#233030');
  glass.addColorStop(0.73,`rgba(${red},${green},${blue},.61)`);
  glass.addColorStop(1,'#282d26');
  ctx.beginPath();
  ctx.moveTo(16,-7);ctx.lineTo(41,-9);ctx.lineTo(59,-24);
  ctx.quadraticCurveTo(64,-29,70,-29);ctx.lineTo(184,-29);
  ctx.lineTo(184,26);ctx.lineTo(70,26);
  ctx.quadraticCurveTo(62,26,57,21);
  ctx.lineTo(41,9);ctx.lineTo(16,7);ctx.closePath();
  ctx.fillStyle=glass;ctx.fill();
  ctx.strokeStyle='#8c9582';ctx.lineWidth=0.9;ctx.stroke();
  ctx.beginPath();ctx.moveTo(22,-4);ctx.lineTo(42,-5);ctx.lineTo(64,-21);ctx.lineTo(176,-21);
  ctx.strokeStyle='rgba(231,244,219,.29)';ctx.lineWidth=1.6;ctx.stroke();
  ctx.fillStyle='rgba(21,30,27,.60)';ctx.fillRect(82,-22,38,41);
  ctx.strokeStyle='rgba(193,179,131,.55)';ctx.lineWidth=0.8;ctx.strokeRect(84,-20,34,37);
  ctx.beginPath();
  ctx.moveTo(101,-9);ctx.lineTo(107,-1);ctx.lineTo(101,7);ctx.lineTo(95,-1);ctx.closePath();
  ctx.stroke();

  const metal=ctx.createLinearGradient(0,-8,0,8);
  metal.addColorStop(0,'#817f6b');
  metal.addColorStop(0.31,'#e9d6aa');
  metal.addColorStop(0.57,'#a89978');
  metal.addColorStop(1,'#393e36');
  ctx.beginPath();
  ctx.moveTo(0,-2.3);ctx.lineTo(9,-3.2);ctx.lineTo(13,-7);
  ctx.lineTo(21,-7);ctx.lineTo(22,7);ctx.lineTo(13,7);
  ctx.lineTo(8,3.2);ctx.lineTo(0,2.4);ctx.closePath();
  ctx.fillStyle=metal;ctx.fill();
  ctx.beginPath();ctx.ellipse(0,0,1.4,2.5,0,0,circle);
  ctx.fillStyle='#403d34';ctx.fill();ctx.strokeStyle='#d6c9a6';ctx.lineWidth=0.8;ctx.stroke();
  ctx.restore();
}
