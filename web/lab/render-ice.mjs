import {iceShapeByCode} from './ice-shapes.mjs';

const quarterTurn=Math.PI/2;
const circle=Math.PI*2;
const shards=[
  [[-.71,-.63],[.08,-.97],[.91,-.51],[.64,.41],[.14,.95],[-.72,.64],[-.98,.04]],
  [[-.19,-.99],[.78,-.71],[.92,.12],[.21,.93],[-.73,.82],[-.95,-.27]],
  [[-.88,-.53],[.09,-.94],[.96,-.24],[.56,.77],[-.29,.90],[-.95,.35]]
];

function drawSphere(ctx,radius){
  const light=ctx.createRadialGradient(-radius*.27,-radius*.34,radius*.1,0,0,radius);
  light.addColorStop(0,'rgba(226,248,254,.37)');
  light.addColorStop(.5,'rgba(143,205,222,.17)');
  light.addColorStop(.83,'rgba(151,212,229,.35)');
  light.addColorStop(1,'rgba(218,250,254,.61)');
  ctx.beginPath();
  ctx.arc(0,0,radius,0,circle);
  ctx.fillStyle=light;ctx.fill();
  ctx.strokeStyle='rgba(222,247,255,.82)';ctx.lineWidth=1.2;ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-radius*.10,-radius*.08,radius*.83,radius*.77,-.22,Math.PI*.98,Math.PI*1.43);
  ctx.strokeStyle='rgba(249,255,255,.74)';ctx.lineWidth=1.6;ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(radius*.07,radius*.05,radius*.79,radius*.75,-.18,Math.PI*.11,Math.PI*.45);
  ctx.strokeStyle='rgba(201,236,249,.45)';ctx.lineWidth=.9;ctx.stroke();
}

function drawBlock(ctx,width,halfHeight,seed,view){
  const heading=(0.66+(seed-.5)*.22+view.yaw+quarterTurn)%quarterTurn;
  const cos=Math.cos(heading),sin=Math.sin(heading);
  const side=width*(cos+sin),near=width*(sin-cos);
  const h=halfHeight*view.heightScale;
  const cornerDepth=side*view.tilt,edgeDepth=-near*view.tilt;

  ctx.beginPath();ctx.moveTo(-side,-h-edgeDepth);ctx.lineTo(near,-h+cornerDepth);
  ctx.lineTo(near,h+cornerDepth);ctx.lineTo(-side,h-edgeDepth);ctx.closePath();
  ctx.fillStyle='rgba(151,206,225,.31)';ctx.fill();
  ctx.beginPath();ctx.moveTo(near,-h+cornerDepth);ctx.lineTo(side,-h+edgeDepth);
  ctx.lineTo(side,h+edgeDepth);ctx.lineTo(near,h+cornerDepth);ctx.closePath();
  ctx.fillStyle='rgba(107,172,195,.39)';ctx.fill();
  ctx.beginPath();ctx.moveTo(-side,-h-edgeDepth);ctx.lineTo(-near,-h-cornerDepth);
  ctx.lineTo(side,-h+edgeDepth);ctx.lineTo(near,-h+cornerDepth);ctx.closePath();
  ctx.fillStyle='rgba(213,240,250,.42)';ctx.fill();
  ctx.strokeStyle='rgba(224,249,255,.81)';ctx.lineWidth=1.15;ctx.stroke();

  ctx.beginPath();ctx.moveTo(-side,-h-edgeDepth);ctx.lineTo(-side,h-edgeDepth);
  ctx.lineTo(near,h+cornerDepth);ctx.lineTo(side,h+edgeDepth);ctx.lineTo(side,-h+edgeDepth);
  ctx.moveTo(near,h+cornerDepth);ctx.lineTo(near,-h+cornerDepth);
  ctx.strokeStyle='rgba(223,247,255,.70)';ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-side*.9,-h-edgeDepth*.68);
  ctx.lineTo((near-side)*.46,-h+(cornerDepth-edgeDepth)*.43);
  ctx.lineTo((near-side)*.43,h*.74+(cornerDepth-edgeDepth)*.43);
  ctx.moveTo(side*.90,-h+edgeDepth*.72);
  ctx.lineTo((near+side)*.46,-h+(edgeDepth+cornerDepth)*.41);
  ctx.strokeStyle='rgba(251,255,255,.46)';ctx.lineWidth=1;ctx.stroke();
}

function drawShard(ctx,width,height,seed){
  const outline=shards[Math.min(shards.length-1,Math.floor(seed*shards.length))];
  ctx.beginPath();ctx.moveTo(outline[0][0]*width,outline[0][1]*height);
  for(let i=1;i<outline.length;i++)ctx.lineTo(outline[i][0]*width,outline[i][1]*height);
  ctx.closePath();ctx.fillStyle='rgba(212,237,240,.70)';ctx.fill();
  ctx.strokeStyle='rgba(226,250,255,.86)';ctx.lineWidth=.75;ctx.stroke();
}

export function drawIcePiece(ctx,view,code,x,y,width,height,angle,seed){
  const {id}=iceShapeByCode(code);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.lineJoin='round';
  if(id==='sphere')drawSphere(ctx,width);
  else if(id==='crushed')drawShard(ctx,width,height*view.heightScale,seed);
  else drawBlock(ctx,width*.96,height*.97,seed,view);
  ctx.restore();
}
