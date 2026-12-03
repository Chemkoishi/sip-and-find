import {iceShapeByCode} from './ice-shapes.mjs';

const cube=[[-.78,-.82],[.51,-.94],[.91,-.59],[.95,.60],[.54,.94],[-.75,.77],[-.94,.43],[-.94,-.46]];
const spear=[[-.69,-.91],[.55,-1],[.87,-.81],[.94,.78],[.61,.98],[-.60,.95],[-.89,.78],[-.92,-.74]];
const shards=[
  [[-.71,-.63],[.08,-.97],[.91,-.51],[.64,.41],[.14,.95],[-.72,.64],[-.98,.04]],
  [[-.19,-.99],[.78,-.71],[.92,.12],[.21,.93],[-.73,.82],[-.95,-.27]],
  [[-.88,-.53],[.09,-.94],[.96,-.24],[.56,.77],[-.29,.90],[-.95,.35]]
];

export function drawIcePiece(ctx,code,x,y,width,height,angle,seed){
  const {id}=iceShapeByCode(code);
  const crushed=id==='crushed';
  const outline=crushed?shards[Math.min(shards.length-1,Math.floor(seed*shards.length))]
    :id==='spear'?spear:cube;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(outline[0][0]*width,outline[0][1]*height);
  for(let i=1;i<outline.length;i++)ctx.lineTo(outline[i][0]*width,outline[i][1]*height);
  ctx.closePath();
  ctx.fillStyle=crushed?'rgba(212,237,240,.70)':'rgba(168,218,234,.44)';
  ctx.fill();
  ctx.strokeStyle='rgba(226,250,255,.86)';ctx.lineWidth=crushed?0.75:1.1;ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-width*.74,-height*.44);
  ctx.lineTo(-width*.39,-height*.62);ctx.lineTo(width*.51,-height*.72);
  ctx.lineTo(width*.65,-height*.48);ctx.lineTo(-width*.34,-height*.31);ctx.closePath();
  ctx.fillStyle='rgba(242,253,255,.46)';ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-width*.37,-height*.26);
  ctx.lineTo(-width*.28,height*.64);
  ctx.moveTo(width*.73,-height*.34);ctx.lineTo(width*.75,height*.33);
  ctx.strokeStyle='rgba(244,255,255,.55)';ctx.lineWidth=0.75;ctx.stroke();
  ctx.restore();
}
