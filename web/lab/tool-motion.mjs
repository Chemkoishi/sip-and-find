import {STAGE} from './glass-shapes.mjs';

const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));
const wrapped=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));

export function createToolMotion(){
  return {
    x:0,y:0,roll:0,spoon:0,dip:0,
    targetX:0,targetY:0,targetSpoon:0,targetDip:0,
    velocityX:0,velocityY:0,rollSpeed:0,spoonSpeed:0,dipSpeed:0,
    gripX:0,gripY:0,work:0,held:false,keyUntil:0
  };
}

function spoonOrbit(view,dip){
  const y=view.glass.rim-39+dip;
  const origin=view.worldPoint(STAGE.center,y);
  const side=view.worldPoint(STAGE.center+45,y);
  const depth=view.worldPoint(STAGE.center,y,29);
  return {origin,sideX:side.x-origin.x,sideY:side.y-origin.y,
    depthX:depth.x-origin.x,depthY:12+Math.abs(depth.y-origin.y)};
}

export function spoonPoints(view,angle,dip){
  const orbit=spoonOrbit(view,dip);
  const side=Math.sin(angle),depth=Math.cos(angle);
  return {
    grip:{x:orbit.origin.x+side*orbit.sideX+depth*orbit.depthX,
      y:orbit.origin.y+side*orbit.sideY+depth*orbit.depthY},
    bowl:view.worldPoint(STAGE.center+side*43,view.glass.floor-18+dip*0.65,depth*40)
  };
}

export function grabTool(motion,tool,view,point){
  motion.held=true;
  motion.keyUntil=0;
  if(tool==='shake'){
    motion.gripX=motion.x-point.x;
    motion.gripY=motion.y-point.y;
    motion.targetX=motion.x;
    motion.targetY=motion.y;
  }else{
    const {grip}=spoonPoints(view,motion.spoon,motion.dip);
    motion.gripX=grip.x-point.x;
    motion.gripY=grip.y-point.y;
    motion.targetSpoon=motion.spoon;
  }
}

export function guideTool(motion,tool,view,point){
  const x=point.x+motion.gripX,y=point.y+motion.gripY;
  if(tool==='shake'){
    motion.targetX=clamp(x,-54,54);
    motion.targetY=clamp(y,-25,16);
    return;
  }
  const {origin,sideX,sideY,depthX,depthY}=spoonOrbit(view,motion.dip);
  const dx=x-origin.x,dy=y-origin.y;
  const determinant=sideX*depthY-sideY*depthX;
  const side=(dx*depthY-dy*depthX)/determinant;
  const depth=(sideX*dy-sideY*dx)/determinant;
  const reach=Math.hypot(side,depth);
  if(reach<0.18)return;
  const angle=Math.atan2(side,depth);
  const turn=wrapped(angle-motion.targetSpoon);
  motion.targetSpoon=clamp(motion.targetSpoon+turn,motion.spoon-2.5,motion.spoon+2.5);
  motion.targetDip=clamp((reach-1)*4,-6,8);
}

export function releaseTool(motion,tool){
  motion.held=false;
  motion.keyUntil=0;
  if(tool==='shake'){
    motion.targetX=0;
    motion.targetY=0;
  }else{
    const trailing=(motion.targetSpoon-motion.spoon)*0.32+motion.spoonSpeed*0.045;
    motion.targetSpoon=motion.spoon+clamp(trailing,-0.58,0.58);
    motion.targetDip=0;
  }
}

export function advanceTool(motion,tool,seconds,immediate=false){
  const {x,y,velocityX,velocityY,spoon}=motion;
  const duration=clamp(seconds,0,0.05);
  const steps=Math.max(1,Math.ceil(duration*120));
  const dt=duration/steps;
  if(tool==='stir'){
    if(immediate){
      motion.spoon=motion.targetSpoon;
      motion.dip=motion.targetDip;
      motion.spoonSpeed=motion.dipSpeed=0;
    }else for(let step=0;step<steps;step++){
      motion.spoonSpeed=clamp(motion.spoonSpeed+((motion.targetSpoon-motion.spoon)*275-motion.spoonSpeed*26)*dt,-18,18);
      motion.spoon+=motion.spoonSpeed*dt;
      motion.dipSpeed+=((motion.targetDip-motion.dip)*220-motion.dipSpeed*26)*dt;
      motion.dip+=motion.dipSpeed*dt;
    }
    const turn=motion.spoon-spoon;
    return {turn,travel:Math.abs(turn)*42};
  }

  if(immediate){
    motion.x=motion.targetX;
    motion.y=motion.targetY;
    motion.roll=motion.x*0.0045;
    motion.velocityX=motion.velocityY=motion.rollSpeed=0;
    return {travel:Math.hypot(motion.x-x,motion.y-y),impulseX:(x-motion.x)*12,impulseY:(y-motion.y)*12};
  }
  const held=motion.held||Boolean(motion.keyUntil);
  const stiffness=held?375:154;
  const damping=held?24:21;
  for(let step=0;step<steps;step++){
    motion.velocityX+=((motion.targetX-motion.x)*stiffness-motion.velocityX*damping)*dt;
    motion.velocityY+=((motion.targetY-motion.y)*stiffness-motion.velocityY*damping)*dt;
    motion.x+=motion.velocityX*dt;
    motion.y+=motion.velocityY*dt;
    const roll=clamp(motion.x*0.0045+motion.velocityX*0.00043,-0.43,0.43);
    motion.rollSpeed+=((roll-motion.roll)*235-motion.rollSpeed*27)*dt;
    motion.roll+=motion.rollSpeed*dt;
  }
  return {travel:Math.hypot(motion.x-x,motion.y-y),
    impulseX:(velocityX-motion.velocityX)*4.2,impulseY:(velocityY-motion.velocityY)*4.2};
}
