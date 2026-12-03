import {STAGE,liquidLevel,glassRadius} from './glass-shapes.mjs';
import {paints} from './liquid-layers.mjs';
import {blendOptics,opticalSample} from './optics.mjs';
import {drawBubbles,drawFoam} from './render-air.mjs';
import {drawStudioAmbience,drawStudioReflection} from './studio.mjs';
import {shakerBand,shakerPlane} from './shaker-liquid.mjs';
import {drawBarStage,drawPourBottle} from './bar-scene.mjs';
import {frameVessels} from './glass-view.mjs';

const rgb=(color,alpha)=>'rgba('+color.map(Math.round).join(',')+','+alpha+')';
const dots=paints.map(color=>rgb(color,0.78));
const circle=Math.PI*2;
const finishes={
  glass:['rgba(220,248,239,.24)','rgba(171,218,214,.13)','rgba(218,240,235,.025)',
    'rgba(243,226,206,.025)','rgba(250,213,173,.15)','rgba(255,228,198,.32)'],
  copper:['rgba(236,164,103,.85)','rgba(149,70,37,.51)','rgba(183,103,61,.17)',
    'rgba(103,45,25,.28)','rgba(189,103,56,.70)','rgba(239,158,92,.92)'],
  ceramic:['rgba(113,163,141,.67)','rgba(49,110,90,.53)','rgba(47,99,83,.18)',
    'rgba(39,92,69,.22)','rgba(42,83,65,.64)','rgba(124,162,124,.77)']
};
const finishStops=[0,0.07,0.20,0.78,0.95,1];

export function drawBench(ctx,view,gauge=true,offset=0){
  drawBarStage(ctx,view,offset);
  if(!gauge)return;
  const {glass}=view;
  const handleSpace=glass.finish==='copper'?46:0;
  const guide=Math.min(STAGE.width-43,STAGE.center+glass.maxHalf+15+handleSpace);
  ctx.save();
  frameVessels(ctx);
  ctx.font='11px system-ui, sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  for(let mark=4;mark>=1;mark--){
    const ml=Math.round(glass.capacity*mark/4);
    const y=view.height(liquidLevel(glass,ml));
    ctx.strokeStyle='rgba(11,19,20,.67)';ctx.lineWidth=2.4;
    ctx.strokeText(String(ml),guide+13,y);
    ctx.fillStyle='#f2d8bb';ctx.fillText(String(ml),guide+13,y);
    ctx.strokeStyle='rgba(239,193,149,.44)';
    ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(guide,y);ctx.lineTo(guide+9,y);ctx.stroke();
  }
  ctx.restore();
}

function shakenSurface(ctx,physics,layers,mixing,view){
  const total=layers.reduce((sum,layer)=>sum+layer.ml,0);
  if(total<0.001)return;
  const filled=physics.volume/view.glass.capacity;
  let below=0;
  for(const layer of layers){
    if(layer.ml<0.001)continue;
    const lower=filled*below/total;
    below+=layer.ml;
    const upper=filled*below/total;
    const points=shakerBand(lower,upper,physics.sloshAngle);
    const optics=mixing?blendOptics(layer.optics,mixing.target.optics,mixing.progress):layer.optics;
    const sample=opticalSample(optics,1.05);
    ctx.beginPath();
    for(const [index,[x,y]] of points.entries()){
      const point=view.worldPoint(x,y);
      if(index===0)ctx.moveTo(point.x,point.y);else ctx.lineTo(point.x,point.y);
    }
    ctx.closePath();
    ctx.fillStyle=rgb(sample.rgb,Math.min(0.97,sample.alpha+0.1));ctx.fill();
    if(below<total-0.001)continue;

    const plane=shakerPlane(upper,physics.sloshAngle);
    const surface=points.filter(([x,y])=>Math.abs(plane.x*x+plane.y*y-plane.level)<0.01);
    if(surface.length<2)continue;
    const from=view.worldPoint(...surface[0]),to=view.worldPoint(...surface.at(-1));
    const ripple=Math.sin(physics.time*13)*physics.energy*6;
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    ctx.quadraticCurveTo((from.x+to.x)/2+plane.x*ripple,(from.y+to.y)/2+plane.y*ripple,to.x,to.y);
    ctx.strokeStyle=rgb(sample.rgb.map(channel=>channel+(255-channel)*0.46),0.72);
    ctx.lineWidth=1.6;ctx.stroke();
  }
}

function stand(ctx,view){
  const {glass}=view;
  if(!glass.stand)return;
  const [foot,radius]=glass.stand;
  const from=view.height(glass.floor-1),to=view.height(foot);
  const stemLength=to-from;
  const x=STAGE.center;
  const gradient=ctx.createLinearGradient(x-4,0,x+4,0);
  gradient.addColorStop(0,'rgba(250,224,200,.17)');
  gradient.addColorStop(0.45,'rgba(251,229,207,.65)');
  gradient.addColorStop(1,'rgba(233,192,172,.27)');
  ctx.fillStyle=gradient;
  ctx.beginPath();
  ctx.moveTo(x-4,from-1);ctx.quadraticCurveTo(x-2.4,from+stemLength*0.24,x-2.8,from+stemLength*0.4);
  ctx.lineTo(x-2.8,to-stemLength*0.2);ctx.quadraticCurveTo(x-3.7,to-1,x-6.5,to);
  ctx.lineTo(x+6.5,to);ctx.quadraticCurveTo(x+3.7,to-1,x+2.8,to-stemLength*0.2);
  ctx.lineTo(x+2.8,from+stemLength*0.4);ctx.quadraticCurveTo(x+2.4,from+stemLength*0.24,x+4,from-1);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(246,219,196,.36)';ctx.lineWidth=0.8;ctx.stroke();
  ctx.beginPath();ctx.ellipse(x,to,radius,Math.max(2.5,Math.abs(view.tilt)*radius),0,0,circle);
  ctx.fillStyle='rgba(227,198,177,.14)';ctx.fill();
  ctx.strokeStyle='rgba(249,226,202,.50)';ctx.lineWidth=1.25;ctx.stroke();
}

function copperHandle(ctx,view){
  const {center}=STAGE;
  const top=view.worldPoint(center+68,107,6),bottom=view.worldPoint(center+65,184,6);
  const reach=45*view.cosYaw;
  ctx.save();
  ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(top.x,top.y);
  ctx.bezierCurveTo(top.x+reach+12,top.y-24,bottom.x+reach+8,bottom.y+9,bottom.x,bottom.y);
  ctx.lineWidth=13;ctx.strokeStyle='#462b26';ctx.stroke();
  ctx.lineWidth=8;ctx.strokeStyle='#b97750';ctx.stroke();
  ctx.lineWidth=2;ctx.strokeStyle='#efbd8f';ctx.stroke();
  ctx.restore();
}

function pourSurface(ctx,physics,layers,mixing,view){
  if(physics.volume<0.1)return;
  const total=layers.reduce((sum,layer)=>sum+layer.ml,0);
  if(total<=0)return;
  const top=view.height(physics.surface(STAGE.center));
  let mlBelow=0;
  for(const layer of layers){
    if(layer.ml<=0)continue;
    const lower=physics.volume*mlBelow/total;
    mlBelow+=layer.ml;
    const upper=physics.volume*mlBelow/total;
    const upperY=physics.surface(STAGE.center,upper);
    const lowerY=lower===0?view.glass.floor:physics.surface(STAGE.center,lower);
    const wave=x=>physics.surface(x,upper)-upperY;
    const lowerWave=lower===0?null:x=>physics.surface(x,lower)-lowerY;
    const optics=mixing?blendOptics(layer.optics,mixing.target.optics,mixing.progress):layer.optics;
    const shallow=opticalSample(optics,0.58), middle=opticalSample(optics,0.92), deep=opticalSample(optics,1.24);
    const gradient=ctx.createLinearGradient(0,top,0,view.height(view.glass.floor));
    gradient.addColorStop(0,rgb(shallow.rgb,shallow.alpha));
    gradient.addColorStop(0.43,rgb(middle.rgb,middle.alpha));
    gradient.addColorStop(1,rgb(deep.rgb,deep.alpha));
    view.band(ctx,upperY,lowerY,wave,lowerWave);
    ctx.fillStyle=gradient;ctx.fill();

    const surface=mlBelow>=total-0.0001;
    const brightness=surface?0.64:0.25*(1-(mixing?.progress??0));
    const radius=glassRadius(view.glass,upperY);
    if(surface&&view.tilt>0.08){
      ctx.beginPath();view.ringAt(ctx,upperY,radius,true,false,wave);ctx.closePath();
      ctx.fillStyle=rgb(shallow.rgb,0.07+shallow.alpha*0.21);ctx.fill();
    }
    if(brightness<0.02)continue;
    ctx.beginPath();view.ringAt(ctx,upperY,radius,true,true,wave);
    ctx.strokeStyle=rgb(shallow.rgb.map(channel=>channel+(255-channel)*0.28),brightness);
    ctx.lineWidth=surface?1.55:0.85;ctx.stroke();
  }
}

function fallingStream(ctx,physics,sample,view){
  const sway=Math.sin(physics.time*11)*2.6;
  const {rim,floor,topHalf}=view.glass;
  const endY=Math.max(rim+10,Math.min(floor-1,physics.surface(STAGE.center+sway)+1));
  const lip=view.worldPoint(STAGE.center+Math.min(29,topHalf*0.6),rim);
  const from={x:lip.x+sway*0.4,y:Math.max(-20,lip.y-54)};
  const end=view.worldPoint(STAGE.center+sway,endY);
  ctx.beginPath();ctx.moveTo(from.x,from.y);
  ctx.bezierCurveTo(from.x-12,from.y+3,end.x+1,lip.y,end.x,end.y);
  ctx.lineWidth=4.9+Math.sin(physics.time*18)*0.9;ctx.lineCap='round';
  ctx.strokeStyle=rgb(sample.rgb,0.33+sample.alpha*0.42);ctx.stroke();
  ctx.lineWidth=1.35;ctx.strokeStyle='rgba(255,245,222,.42)';ctx.stroke();ctx.lineCap='butt';
  drawPourBottle(ctx,from,-0.16+view.sinYaw*0.12+sway*0.008,sample.rgb);
}

function particle(ctx,physics,i,dropSample,view,plane){
  const worldX=physics.x[i],worldY=physics.y[i],r=physics.radius[i];
  const point=worldY<view.glass.rim?view.worldPoint(worldX,worldY)
    :view.particle(worldX,worldY,(physics.depth[i]*3.618)%1,r);
  const {x,y}=point;
  if(physics.kind[i]===1){
    ctx.save();ctx.translate(x,y);
    ctx.rotate((physics.depth[i]-0.5)*0.8+physics.vx[i]*0.005-view.yaw*0.31);
    ctx.beginPath();
    ctx.moveTo(-r*0.72,-r*0.87);ctx.lineTo(r*0.45,-r);
    ctx.lineTo(r*0.87,-r*0.62);ctx.lineTo(r*0.92,r*0.62);
    ctx.lineTo(r*0.54,r*0.9);ctx.lineTo(-r*0.85,r*0.66);
    ctx.lineTo(-r*0.92,-r*0.5);ctx.closePath();
    ctx.fillStyle='rgba(202,234,242,.46)';ctx.fill();
    ctx.strokeStyle='rgba(229,250,255,.74)';ctx.lineWidth=1;ctx.stroke();
    ctx.beginPath();ctx.moveTo(-r*0.56,-r*0.42);ctx.lineTo(-r*0.44,r*0.3);
    ctx.moveTo(-r*0.56,-r*0.42);ctx.lineTo(r*0.39,-r*0.61);
    ctx.strokeStyle='rgba(244,255,255,.55)';ctx.stroke();ctx.restore();
    return;
  }
  const submerged=physics.volume>0.2&&(plane?worldX*plane.x+worldY*plane.y>=plane.level:worldY>=physics.surface(worldX));
  if(physics.kind[i]===0&&submerged){
    if(physics.energy<0.09)return;
    ctx.beginPath();ctx.arc(x,y,r*0.4,0,circle);
    ctx.fillStyle='rgba(255,244,220,'+(0.07+physics.energy*0.16)+')';ctx.fill();
    return;
  }
  ctx.beginPath();
  ctx.ellipse(x,y,r,physics.kind[i]===2?r*0.55:r*Math.min(1.8,1+Math.abs(physics.vy[i])/280),0,0,circle);
  ctx.fillStyle=physics.kind[i]===0&&dropSample?rgb(dropSample.rgb,0.36+dropSample.alpha*0.46)
    :dots[physics.paint[i]]??dots[0];
  ctx.fill();
}

function reflections(ctx,view){
  const {glass}=view;
  const facets=glass.facets??6;
  for(let index=0;index<facets;index++){
    const angle=(index+0.21)*circle/facets-view.yaw;
    if(Math.sin(angle)<0.22)continue;
    const start=glass.rim+9+(index%3)*4;
    const end=glass.floor-6-(index%3)*7;
    const from=view.ringPoint(start,angle,glassRadius(glass,start)-1.2);
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    for(const [y,radius] of glass.profile){
      if(y<=start||y>=end)continue;
      const point=view.ringPoint(y,angle,radius-1.2);
      ctx.lineTo(point.x,point.y);
    }
    const to=view.ringPoint(end,angle,glassRadius(glass,end)-1.2);
    ctx.lineTo(to.x,to.y);
    ctx.strokeStyle=index%3===1?'rgba(255,236,217,.24)':'rgba(255,236,217,.11)';
    ctx.lineWidth=index%3===1?2.8:1;
    ctx.stroke();
  }
}

export function drawVessel(ctx,physics,view,{layers,mixing,streamSample,dropSample,air,head,look,interior}){
  const {rim,floor,topHalf,maxHalf,finish}=view.glass;
  const plane=physics.sealed?shakerPlane(physics.volume/view.glass.capacity,physics.sloshAngle):null;
  ctx.save();
  ctx.globalAlpha=look.opacity;
  if(look.lift)ctx.translate(0,look.lift);
  stand(ctx,view);
  if(finish==='copper')copperHandle(ctx,view);
  view.band(ctx,rim,floor);
  const glassLight=ctx.createLinearGradient(STAGE.center-maxHalf,0,STAGE.center+maxHalf,0);
  const stops=finishes[finish]??finishes.glass;
  finishStops.forEach((offset,index)=>glassLight.addColorStop(offset,stops[index]));
  ctx.fillStyle=glassLight;ctx.fill();ctx.save();ctx.clip();
  if(plane)shakenSurface(ctx,physics,layers,mixing,view);
  else pourSurface(ctx,physics,layers,mixing,view);
  interior?.(ctx);
  for(let i=0;i<physics.count;i++)if(physics.y[i]>=rim)particle(ctx,physics,i,dropSample,view,plane);
  if(air&&(!plane||plane.y>0.55))drawBubbles(ctx,air,physics,view);
  if(head&&(!plane||plane.y>0.72))drawFoam(ctx,head,physics,view);
  reflections(ctx,view);
  if(finish==='ceramic'){
    ctx.strokeStyle='rgba(158,192,145,.54)';ctx.lineWidth=1;
    for(const y of [rim+9,rim+14,floor-16,floor-11]){
      ctx.beginPath();view.ringAt(ctx,y,glassRadius(view.glass,y)-1,true,true);ctx.stroke();
    }
  }
  drawStudioReflection(ctx,view,look);
  ctx.restore();
  const baseDepth=view.glass.stand?2:5;
  const baseLight=ctx.createLinearGradient(STAGE.center-maxHalf,0,STAGE.center+maxHalf,0);
  baseLight.addColorStop(0,'rgba(194,231,222,.62)');
  baseLight.addColorStop(0.39,'rgba(230,241,224,.16)');
  baseLight.addColorStop(0.69,'rgba(250,228,198,.31)');
  baseLight.addColorStop(1,'rgba(243,201,152,.48)');
  ctx.save();
  ctx.beginPath();ctx.rect(0,view.height(floor-baseDepth),STAGE.width,STAGE.height);ctx.clip();
  view.band(ctx,floor-baseDepth,floor);
  ctx.fillStyle=baseLight;ctx.fill();
  ctx.restore();
  for(let i=0;i<physics.count;i++)if(physics.y[i]<rim)particle(ctx,physics,i,dropSample,view);
  view.band(ctx,rim,floor);
  ctx.strokeStyle=baseLight;ctx.lineWidth=1.5;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,topHalf);ctx.closePath();
  ctx.strokeStyle='rgba(255,226,205,.42)';ctx.lineWidth=1.05;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,topHalf,true,true);
  ctx.strokeStyle='rgba(255,231,210,'+(0.65+look.glow*0.22)+')';ctx.lineWidth=1.35;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,topHalf-2.6,true,true);
  ctx.strokeStyle='rgba(180,221,221,.51)';ctx.lineWidth=0.85;ctx.stroke();
  if(streamSample)fallingStream(ctx,physics,streamSample,view);
  ctx.restore();
}

export function drawCupScene(ctx,physics,view,data){
  drawBench(ctx,view);
  drawStudioAmbience(ctx,view,data.look);
  ctx.save();
  frameVessels(ctx);
  drawVessel(ctx,physics,view,data);
  ctx.restore();
}
