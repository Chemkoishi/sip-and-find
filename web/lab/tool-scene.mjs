import {STAGE,liquidLevel} from './glass-shapes.mjs';
import {drawBench,drawVessel} from './cup-scene.mjs';
import {mixedLayer} from './liquid-layers.mjs';
import {opticalSample} from './optics.mjs';

const pivot=145;
const tau=2*Math.PI;
const shakerScale=0.9;
const ease=value=>{
  const t=Math.max(0,Math.min(1,value));
  return t*t*(3-2*t);
};

function spoonPoints(view,angle){
  const side=Math.sin(angle),depth=Math.cos(angle);
  return {
    grip:view.worldPoint(STAGE.center+side*36,23+depth*7,depth*25),
    bowl:view.worldPoint(STAGE.center+side*43,view.glass.floor-21,depth*29)
  };
}

function drawSpoon(ctx,view,angle){
  const {grip,bowl}=spoonPoints(view,angle);
  const metal=ctx.createLinearGradient(grip.x,grip.y,bowl.x,bowl.y);
  metal.addColorStop(0,'#fff0d5');metal.addColorStop(0.35,'#d4b6a2');metal.addColorStop(1,'#8f7169');
  ctx.save();ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(grip.x,grip.y);ctx.lineTo(bowl.x,bowl.y);
  ctx.strokeStyle='rgba(30,20,24,.70)';ctx.lineWidth=6;ctx.stroke();
  ctx.strokeStyle=metal;ctx.lineWidth=3.4;ctx.stroke();
  ctx.beginPath();ctx.ellipse(bowl.x,bowl.y,4,8,Math.sin(angle)*0.7,0,tau);
  ctx.fillStyle='rgba(222,215,201,.64)';ctx.fill();
  ctx.beginPath();ctx.arc(grip.x,grip.y,6,0,tau);
  ctx.fillStyle='#f1c887';ctx.fill();
  ctx.strokeStyle='rgba(255,239,207,.8)';ctx.lineWidth=1.2;ctx.stroke();
  ctx.restore();
}

function drawLid(ctx,view,open){
  const y=view.height(view.glass.rim);
  const x=STAGE.center+(open?35:0);
  const top=y-(open?52:32)*view.heightScale;
  const bottom=y+(open?-21:7)*view.heightScale;
  const width=view.glass.topHalf;
  ctx.beginPath();ctx.moveTo(x-width,bottom-4);
  ctx.quadraticCurveTo(x-width+5,top+12,x-21,top+9);
  ctx.lineTo(x-19,top+2);ctx.quadraticCurveTo(x,top-5,x+19,top+2);
  ctx.lineTo(x+21,top+9);ctx.quadraticCurveTo(x+width-5,top+12,x+width,bottom-4);
  ctx.quadraticCurveTo(x,bottom+9,x-width,bottom-4);ctx.closePath();
  const metal=ctx.createLinearGradient(x-width,0,x+width,0);
  metal.addColorStop(0,'#60585b');metal.addColorStop(0.25,'#c3bec0');
  metal.addColorStop(0.43,'#f0e4d9');metal.addColorStop(0.69,'#a79799');metal.addColorStop(1,'#62595d');
  ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='rgba(252,234,216,.65)';ctx.lineWidth=1.1;ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-width+4,bottom-5);ctx.quadraticCurveTo(x,bottom+3,x+width-4,bottom-5);
  ctx.strokeStyle='#524256';ctx.lineWidth=1.9;ctx.stroke();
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
    const {grip,bowl}=spoonPoints(view,motion.spoon);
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
  drawBench(ctx,view,false);
  ctx.save();
  if(mode==='shake')transform(ctx,{...motion,scale:shakerScale});
  drawVessel(ctx,physics,view,data);
  if(mode==='stir')drawSpoon(ctx,view,motion.spoon);
  if(mode==='shake')drawLid(ctx,view,open);
  ctx.restore();
}

function transferVessel(ctx,view,data,pose,ml,tool){
  ctx.save();
  transform(ctx,pose);
  drawVessel(ctx,{volume:ml,count:0,surface:(_,volume=ml)=>liquidLevel(view.glass,volume)},view,{
    ...data,air:null,head:null,streamSample:null,look:{...data.look,opacity:pose.opacity}
  });
  if(tool==='shake'&&pose.opacity>0){
    ctx.globalAlpha=pose.opacity;
    drawLid(ctx,view,true);
  }
  ctx.restore();
}

export function drawTransfer(ctx,transfer,data,volume,time){
  const {from,to,fromTool,toTool,start,duration}=transfer;
  const progress=Math.max(0,Math.min(1,(time-start)/duration));
  const approach=ease(progress/0.24),finish=ease((progress-0.77)/0.23);
  const angle=ease((progress-0.19)/0.24)*(1-ease((progress-0.65)/0.2));
  const poured=ease((progress-0.31)/0.42);
  const source={x:-68*approach,y:-40*angle,roll:angle*1.25,scale:1-0.32*approach,opacity:1-finish};
  const target={x:79*(1-finish),y:0,roll:0,scale:0.66+finish*0.34,opacity:approach};
  const receiver=transformedPoint(to.worldPoint(STAGE.center,to.glass.rim+3),target);
  const lip=from.worldPoint(STAGE.center+from.glass.topHalf-2,from.glass.rim);
  const firstSpout=transformedPoint(lip,source);
  source.y-=Math.max(0,firstSpout.y-receiver.y+14)*angle;
  const spout=transformedPoint(lip,source);

  drawBench(ctx,to,false);
  transferVessel(ctx,from,data,source,volume*(1-poured),fromTool);
  transferVessel(ctx,to,data,target,volume*poured,toTool);
  const streamStrength=Math.sin(Math.PI*poured);
  const combined=streamStrength>0.01?mixedLayer(data.layers):null;
  if(combined){
    const {rgb,alpha}=opticalSample(combined.optics,0.91);
    ctx.save();ctx.lineCap='round';ctx.beginPath();ctx.moveTo(spout.x,spout.y);
    ctx.quadraticCurveTo(spout.x+28,spout.y+3,receiver.x,receiver.y+6);
    ctx.strokeStyle=`rgba(${rgb.map(Math.round).join(',')},${Math.min(0.96,alpha+0.29)})`;
    ctx.lineWidth=3.6+streamStrength*4;ctx.stroke();
    ctx.strokeStyle='rgba(255,248,221,.51)';ctx.lineWidth=1.3;ctx.stroke();
    ctx.restore();
  }
  for(let cube=0;cube<Math.min(3,transfer.ice);cube++){
    const flight=(progress-0.38-cube*0.052)/0.21;
    if(flight<=0||flight>=1)continue;
    const x=spout.x+(receiver.x-spout.x)*flight;
    const y=spout.y+(receiver.y-spout.y)*flight*flight;
    ctx.save();ctx.translate(x,y);ctx.rotate(0.4+flight*2.4);
    ctx.fillStyle='rgba(215,240,247,.56)';ctx.fillRect(-5,-5,10,10);
    ctx.strokeStyle='rgba(246,253,255,.74)';ctx.strokeRect(-5,-5,10,10);ctx.restore();
  }
}
