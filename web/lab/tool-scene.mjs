import {STAGE,glassRadius,liquidLevel} from './glass-shapes.mjs';
import {drawBench,drawVessel} from './cup-scene.mjs';
import {splitLayersAtVolume} from './liquid-layers.mjs';
import {opticalSample} from './optics.mjs';
import {shakerChamber} from './shaker-liquid.mjs';
import {spoonPoints} from './tool-motion.mjs';
import {frameVessels} from './glass-view.mjs';
import {drawIcePiece} from './render-ice.mjs';

const pivot=145;
const tau=2*Math.PI;
const shakerScale=0.9;
const ease=value=>{
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
};

function steel(ctx,x,width,yaw){
  const shift=Math.sin(yaw)*width*0.33;
  const metal=ctx.createLinearGradient(x-width+shift,0,x+width+shift,0);
  metal.addColorStop(0,'#43464e');metal.addColorStop(0.19,'#929ca2');
  metal.addColorStop(0.31,'#e6eaeb');metal.addColorStop(0.44,'#faf0e4');
  metal.addColorStop(0.57,'#aeb2b8');metal.addColorStop(0.79,'#636d77');
  metal.addColorStop(1,'#3b3740');
  return metal;
}

function drawSpoon(ctx,points,angle){
  const {grip,bowl}=points;
  const dx=bowl.x-grip.x,dy=bowl.y-grip.y;
  const length=Math.hypot(dx,dy);
  ctx.save();ctx.translate(grip.x,grip.y);ctx.rotate(-Math.atan2(dx,dy));ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,length-7);
  ctx.strokeStyle='rgba(36,30,37,.62)';ctx.lineWidth=5.4;ctx.stroke();
  ctx.strokeStyle=steel(ctx,0,2,angle);ctx.lineWidth=3.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,10);
  ctx.lineWidth=5.3;ctx.stroke();
  ctx.lineWidth=0.85;
  for(let y=14;y<length-19;y+=7){
    const glint=Math.sin(angle*2+y*0.52);
    ctx.beginPath();ctx.moveTo(-1.5,y);ctx.quadraticCurveTo(glint*1.5,y+1.1,1.55,y+3.6);
    ctx.strokeStyle=glint>0?'rgba(247,248,249,.81)':'rgba(52,55,66,.64)';ctx.stroke();
  }
  const width=4.3+Math.abs(Math.cos(angle))*2.9;
  ctx.beginPath();ctx.ellipse(0,length,width,10.4,0,0,tau);
  ctx.fillStyle=steel(ctx,0,width,angle);ctx.fill();
  ctx.strokeStyle='rgba(244,250,255,.78)';ctx.lineWidth=0.85;ctx.stroke();
  ctx.beginPath();ctx.ellipse(-width*0.11,length-0.9,width*0.66,7.8,0,Math.PI*0.13,Math.PI*1.14);
  ctx.strokeStyle='rgba(48,57,68,.65)';ctx.lineWidth=1;ctx.stroke();
  ctx.restore();
}

function glassSpout(view){
  return view.worldPoint(STAGE.center+view.glass.topHalf+7,view.glass.rim-3);
}

function finishMixingGlass(ctx,view){
  const {rim,floor,topHalf}=view.glass;
  view.band(ctx,floor-12,floor);
  const base=ctx.createLinearGradient(0,view.height(floor-13),0,view.height(floor+3));
  base.addColorStop(0,'rgba(229,246,252,.37)');base.addColorStop(0.3,'rgba(167,190,204,.09)');
  base.addColorStop(0.67,'rgba(220,219,205,.46)');base.addColorStop(1,'rgba(235,229,216,.13)');
  ctx.fillStyle=base;ctx.fill();
  for(let row=0;row<2;row++)for(let index=0;index<8;index++){
    const angle=(index*0.39+0.22+row*0.15)*view.front;
    const y=floor-31-row*25;
    const upper=view.ringPoint(y-13,angle,glassRadius(view.glass,y-13)-1);
    const lower=view.ringPoint(y+13,angle,glassRadius(view.glass,y+13)-1);
    const left=view.ringPoint(y,angle-0.19*view.front,glassRadius(view.glass,y)-1);
    const right=view.ringPoint(y,angle+0.19*view.front,glassRadius(view.glass,y)-1);
    ctx.beginPath();ctx.moveTo(upper.x,upper.y);ctx.lineTo(left.x,left.y);ctx.lineTo(lower.x,lower.y);
    ctx.strokeStyle='rgba(233,244,250,.27)';ctx.lineWidth=0.9;ctx.stroke();
    ctx.beginPath();ctx.moveTo(upper.x,upper.y);ctx.lineTo(right.x,right.y);ctx.lineTo(lower.x,lower.y);
    ctx.strokeStyle='rgba(39,34,43,.31)';ctx.stroke();
  }
  ctx.beginPath();view.ringAt(ctx,rim-1,topHalf-3,true,true);
  ctx.strokeStyle='rgba(219,241,248,.55)';ctx.lineWidth=1.2;ctx.stroke();
  const tip=glassSpout(view);
  const outside=view.worldPoint(STAGE.center+topHalf-8,rim+1,13);
  const inside=view.worldPoint(STAGE.center+topHalf-12,rim,-11);
  ctx.beginPath();ctx.moveTo(outside.x,outside.y);
  ctx.quadraticCurveTo(tip.x+1,tip.y+5,tip.x,tip.y);ctx.quadraticCurveTo(tip.x-8,tip.y-2,inside.x,inside.y);
  ctx.strokeStyle='rgba(231,246,251,.75)';ctx.lineWidth=1.7;ctx.stroke();
}

function drawShakerFrame(ctx,view){
  const {rim,floor,topHalf}=view.glass;
  const {left,right,top,bottom}=shakerChamber;
  const window=[[left+4,top],[right-4,top],[right,top+4],[right,bottom-4],
    [right-4,bottom],[left+4,bottom],[left,bottom-4],[left,top+4]].map(point=>view.worldPoint(...point));
  view.band(ctx,rim,floor);
  ctx.moveTo(window[0].x,window[0].y);
  for(const point of window.slice(1))ctx.lineTo(point.x,point.y);
  ctx.closePath();
  ctx.fillStyle=steel(ctx,STAGE.center,topHalf,view.yaw);ctx.fill('evenodd');
  ctx.beginPath();ctx.moveTo(window[0].x,window[0].y);
  for(const point of window.slice(1))ctx.lineTo(point.x,point.y);
  ctx.closePath();ctx.strokeStyle='rgba(224,235,241,.57)';ctx.lineWidth=1;ctx.stroke();
  for(const y of [rim+4,floor-4,floor]){
    ctx.beginPath();view.ringAt(ctx,y,glassRadius(view.glass,y)-0.6,true,true);
    ctx.strokeStyle=y===floor?'rgba(39,43,51,.84)':'rgba(224,235,243,.53)';ctx.lineWidth=1.3;ctx.stroke();
  }
}

function drawLid(ctx,view,open){
  const {rim,topHalf:width}=view.glass;
  // Park the lid clear of the right-hand pouring area and open throat.
  const x=STAGE.center-(width+47)*open,y=view.height(rim)-27*open;
  const scale=view.heightScale;
  const collar=y-18*scale,cap=collar-13*scale;
  const metal=steel(ctx,x,width,view.yaw);
  ctx.beginPath();ctx.moveTo(x-width,y-3);
  ctx.quadraticCurveTo(x-width+7,collar+3,x-18,collar);
  ctx.lineTo(x+18,collar);ctx.quadraticCurveTo(x+width-7,collar+3,x+width,y-3);
  ctx.lineTo(x+width-1,y+5);ctx.quadraticCurveTo(x,y+15,x-width+1,y+5);ctx.closePath();
  ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='rgba(235,240,239,.72)';ctx.lineWidth=1.1;ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-width+3,y+2);ctx.quadraticCurveTo(x,y+11,x+width-3,y+2);
  ctx.strokeStyle='#4d5059';ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-18,cap);ctx.lineTo(x+18,cap);ctx.lineTo(x+19,collar-1);
  ctx.quadraticCurveTo(x,collar+5,x-19,collar-1);ctx.closePath();
  ctx.fillStyle=steel(ctx,x,18,view.yaw);ctx.fill();ctx.strokeStyle='rgba(236,240,241,.66)';ctx.lineWidth=0.9;ctx.stroke();
  ctx.beginPath();ctx.ellipse(x,cap,18,3.2+Math.abs(view.tilt)*6,0,0,tau);
  ctx.fillStyle='#c3c9ce';ctx.fill();ctx.strokeStyle='#e4e7e9';ctx.stroke();
}

function transform(ctx,{x=0,y=0,roll=0,scale=1}){
  ctx.translate(STAGE.center+x,pivot+y);
  ctx.rotate(roll);ctx.scale(scale,scale);
  ctx.translate(-STAGE.center,-pivot);
}

function transformedPoint(point,{x,y,roll,scale}){
  const dx=(point.x-STAGE.center)*scale,dy=(point.y-pivot)*scale;
  return {x:STAGE.center+x+dx*Math.cos(roll)-dy*Math.sin(roll),y:pivot+y+dx*Math.sin(roll)+dy*Math.cos(roll)};
}

export function toolAt(mode,view,motion,x,y){
  if(mode==='stir'){
    const {grip,bowl}=spoonPoints(view,motion.spoon,motion.dip);
    const dx=bowl.x-grip.x,dy=bowl.y-grip.y;
    const along=Math.max(0,Math.min(1,((x-grip.x)*dx+(y-grip.y)*dy)/(dx*dx+dy*dy)));
    return Math.hypot(x-grip.x-along*dx,y-grip.y-along*dy)<=16;
  }
  if(mode==='shake'){
    const tx=x-STAGE.center-motion.x,ty=y-pivot-motion.y;
    const localX=(tx*Math.cos(motion.roll)+ty*Math.sin(motion.roll))/shakerScale;
    const localY=pivot+(-tx*Math.sin(motion.roll)+ty*Math.cos(motion.roll))/shakerScale;
    return Math.abs(localX)<=view.glass.topHalf+7&&localY>=view.height(view.glass.rim-40)&&localY<=view.height(view.glass.floor+9);
  }
  return false;
}

export function drawTool(ctx,mode,physics,view,data,motion,open){
  drawBench(ctx,view,null,mode==='shake'?motion.x*0.85:0);
  ctx.save();
  frameVessels(ctx);
  if(mode==='shake'){
    transform(ctx,{...motion,scale:shakerScale});
    drawVessel(ctx,physics,view,data);
    drawShakerFrame(ctx,view);
    drawLid(ctx,view,open?1:0);
  }else{
    const points=spoonPoints(view,motion.spoon,motion.dip);
    drawVessel(ctx,physics,view,{...data,interior:()=>drawSpoon(ctx,points,motion.spoon)});
    finishMixingGlass(ctx,view);
    ctx.beginPath();ctx.rect(0,0,STAGE.width,view.height(view.glass.rim)+3);ctx.clip();
    drawSpoon(ctx,points,motion.spoon);
  }
  ctx.restore();
}

function transferVessel(ctx,view,data,pose,ml,displaced,tool,lid){
  ctx.save();
  transform(ctx,pose);
  const levelAt=(volume=ml)=>liquidLevel(view.glass,ml>0?volume+displaced*volume/ml:0);
  drawVessel(ctx,{volume:ml,count:0,levelAt,surface:(_,volume,level)=>level??levelAt(volume)},view,{
    ...data,air:null,head:null,streamSample:null,look:{...data.look,opacity:pose.opacity}
  });
  ctx.globalAlpha=pose.opacity;
  if(tool==='shake'){
    drawShakerFrame(ctx,view);
    drawLid(ctx,view,lid);
  }else if(tool==='stir')finishMixingGlass(ctx,view);
  ctx.restore();
}

export function drawTransfer(ctx,transfer,data,volume,time){
  const {from,to,fromTool,toTool,start,duration,startPose}=transfer;
  const progress=Math.max(0,Math.min(1,(time-start)/duration));
  const approach=ease(progress/0.24),finish=ease((progress-0.77)/0.23);
  const angle=ease((progress-0.19)/0.24)*(1-ease((progress-0.65)/0.2));
  const poured=ease((progress-0.31)/0.42);
  const startScale=fromTool==='shake'?shakerScale:1;
  const endScale=toTool==='shake'?shakerScale:1;
  const source={x:startPose.x*(1-approach)-68*approach,y:startPose.y*(1-approach)-40*angle,
    roll:startPose.roll*(1-approach)+angle*1.32,scale:startScale*(1-approach)+0.68*approach,opacity:1-finish};
  const target={x:79*(1-finish),y:0,roll:0,scale:0.66+(endScale-0.66)*finish,opacity:approach};
  const receiver=transformedPoint(to.worldPoint(STAGE.center,to.glass.rim+3),target);
  const lip=fromTool==='stir'?glassSpout(from):from.worldPoint(STAGE.center+from.glass.topHalf-2,from.glass.rim);
  const firstSpout=transformedPoint(lip,source);
  source.y-=Math.max(0,firstSpout.y-receiver.y+14)*angle;
  const spout=transformedPoint(lip,source);

  drawBench(ctx,to);
  ctx.save();
  frameVessels(ctx);
  const remaining=volume*(1-poured);
  const layers=splitLayersAtVolume(data.layers,remaining);
  transferVessel(ctx,from,{...data,layers:layers.source},source,remaining,
    transfer.displacedMl*(1-poured),fromTool,ease(progress/0.25));
  transferVessel(ctx,to,{...data,layers:layers.receiver},target,volume-remaining,
    transfer.displacedMl*poured,toTool,1-ease((progress-0.77)/0.23));
  if(fromTool==='stir'&&approach<1){
    ctx.save();transform(ctx,source);ctx.globalAlpha=1-approach;
    ctx.translate(0,-58*approach);
    drawSpoon(ctx,spoonPoints(from,startPose.spoon,startPose.dip),startPose.spoon);
    ctx.restore();
  }
  if(toTool==='stir'&&finish>0){
    ctx.save();transform(ctx,target);ctx.globalAlpha=finish;
    ctx.translate(0,-58*(1-finish));drawSpoon(ctx,spoonPoints(to,0,0),0);
    ctx.restore();
  }
  const streamStrength=Math.sin(Math.PI*poured);
  if(streamStrength>0.01&&layers.outlet){
    const {rgb,alpha}=opticalSample(layers.outlet.optics,0.91);
    ctx.save();ctx.lineCap='round';ctx.beginPath();ctx.moveTo(spout.x,spout.y);
    ctx.quadraticCurveTo(spout.x+28,spout.y+3,receiver.x,receiver.y+6);
    ctx.strokeStyle=`rgba(${rgb.map(Math.round).join(',')},${Math.min(0.96,alpha+0.29)})`;
    ctx.lineWidth=3.6+streamStrength*4;ctx.stroke();
    ctx.strokeStyle='rgba(255,248,221,.51)';ctx.lineWidth=1.3;ctx.stroke();
    ctx.restore();
  }
  for(const [index,piece] of transfer.ice.entries()){
    const flight=(progress-0.38-index*0.039)/0.21;
    if(flight<=0||flight>=1)continue;
    const x=spout.x+(receiver.x-spout.x)*flight;
    const y=spout.y+(receiver.y-spout.y)*flight*flight;
    drawIcePiece(ctx,from,piece.code,x,y,piece.width*0.72,piece.height*0.72,0.4+flight*2.4,piece.seed);
  }
  ctx.restore();
}
