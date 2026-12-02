import {STAGE,liquidLevel,glassRadius} from './glass-shapes.mjs';
import {paints} from './liquid-layers.mjs';
import {blendOptics,opticalSample} from './optics.mjs';
import {drawBubbles,drawFoam} from './render-air.mjs';
import {drawStudioAmbience,drawStudioReflection} from './studio.mjs';
import {shakerBand,shakerPlane} from './shaker-liquid.mjs';

const rgb=(color,alpha)=>'rgba('+color.map(Math.round).join(',')+','+alpha+')';
const dots=paints.map(color=>rgb(color,0.78));
const circle=Math.PI*2;

export function drawBench(ctx,view,gauge=true,offset=0){
  ctx.clearRect(0,0,STAGE.width,STAGE.height);
  const {glass}=view;
  const base=glass.stand?.[0]??glass.floor;
  const ground=Math.min(STAGE.height-8,view.height(base)+10);
  const width=glass.stand?glass.stand[1]+11:glass.bottomHalf+20;
  ctx.beginPath();ctx.ellipse(STAGE.center+offset,ground,width,6+Math.abs(view.tilt)*6,0,0,circle);
  ctx.fillStyle='rgba(6,4,5,.22)';ctx.fill();
  ctx.strokeStyle='rgba(239,193,149,.16)';ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(39,ground);ctx.lineTo(STAGE.center-width-8,ground);
  ctx.moveTo(STAGE.center+width+8,ground);ctx.lineTo(321,ground);
  ctx.stroke();

  if(!gauge)return;
  const guide=Math.min(STAGE.width-43,STAGE.center+glass.topHalf+15);
  ctx.font='11px system-ui, sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  for(let mark=4;mark>=1;mark--){
    const ml=Math.round(glass.capacity*mark/4);
    const y=view.height(liquidLevel(glass,ml));
    ctx.fillStyle='#dec0ab';ctx.fillText(String(ml),guide+13,y);
    ctx.strokeStyle='rgba(239,193,149,.44)';
    ctx.beginPath();ctx.moveTo(guide,y);ctx.lineTo(guide+9,y);ctx.stroke();
  }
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
  const x=STAGE.center;
  const gradient=ctx.createLinearGradient(x-4,0,x+4,0);
  gradient.addColorStop(0,'rgba(250,224,200,.17)');
  gradient.addColorStop(0.45,'rgba(251,229,207,.65)');
  gradient.addColorStop(1,'rgba(233,192,172,.27)');
  ctx.fillStyle=gradient;
  ctx.beginPath();
  ctx.moveTo(x-4,from-1);ctx.quadraticCurveTo(x-2.4,from+8,x-2.8,from+14);
  ctx.lineTo(x-2.8,to-4);ctx.quadraticCurveTo(x-3.7,to-1,x-6.5,to);
  ctx.lineTo(x+6.5,to);ctx.quadraticCurveTo(x+3.7,to-1,x+2.8,to-4);
  ctx.lineTo(x+2.8,from+14);ctx.quadraticCurveTo(x+2.4,from+8,x+4,from-1);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(246,219,196,.36)';ctx.lineWidth=0.8;ctx.stroke();
  ctx.beginPath();ctx.ellipse(x,to,radius,Math.max(2.5,Math.abs(view.tilt)*radius),0,0,circle);
  ctx.fillStyle='rgba(227,198,177,.14)';ctx.fill();
  ctx.strokeStyle='rgba(249,226,202,.50)';ctx.lineWidth=1.25;ctx.stroke();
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
  const {rim,floor}=view.glass;
  const endY=Math.max(rim+10,Math.min(floor-1,physics.surface(STAGE.center+sway)+1));
  const from=view.worldPoint(STAGE.center-33,5), bend=view.worldPoint(STAGE.center+sway,rim-12);
  const end=view.worldPoint(STAGE.center+sway,endY);
  ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.quadraticCurveTo(bend.x,bend.y,end.x,end.y);
  ctx.lineWidth=4.9+Math.sin(physics.time*18)*0.9;ctx.lineCap='round';
  ctx.strokeStyle=rgb(sample.rgb,0.33+sample.alpha*0.42);ctx.stroke();
  ctx.lineWidth=1.35;ctx.strokeStyle='rgba(255,245,222,.42)';ctx.stroke();ctx.lineCap='butt';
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
  const {rim,floor,topHalf}=view.glass;
  const plane=physics.sealed?shakerPlane(physics.volume/view.glass.capacity,physics.sloshAngle):null;
  ctx.save();
  ctx.globalAlpha=look.opacity;
  if(look.lift)ctx.translate(0,look.lift);
  stand(ctx,view);
  view.band(ctx,rim,floor);
  const glassLight=ctx.createLinearGradient(STAGE.center-topHalf,0,STAGE.center+topHalf,0);
  glassLight.addColorStop(0,'rgba(227,195,190,.15)');
  glassLight.addColorStop(0.19,'rgba(238,208,196,.035)');
  glassLight.addColorStop(0.82,'rgba(238,208,196,.035)');
  glassLight.addColorStop(1,'rgba(227,195,190,.16)');
  ctx.fillStyle=glassLight;ctx.fill();ctx.save();ctx.clip();
  if(plane)shakenSurface(ctx,physics,layers,mixing,view);
  else pourSurface(ctx,physics,layers,mixing,view);
  interior?.(ctx);
  for(let i=0;i<physics.count;i++)if(physics.y[i]>=rim)particle(ctx,physics,i,dropSample,view,plane);
  if(air&&(!plane||plane.y>0.55))drawBubbles(ctx,air,physics,view);
  if(head&&(!plane||plane.y>0.72))drawFoam(ctx,head,physics,view);
  reflections(ctx,view);
  drawStudioReflection(ctx,view,look);
  ctx.restore();
  for(let i=0;i<physics.count;i++)if(physics.y[i]<rim)particle(ctx,physics,i,dropSample,view);
  view.band(ctx,rim,floor);
  ctx.strokeStyle='rgba(251,226,202,.51)';ctx.lineWidth=1.4;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,topHalf);ctx.closePath();
  ctx.strokeStyle='rgba(255,226,205,.42)';ctx.lineWidth=1.05;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,topHalf,true,true);
  ctx.strokeStyle='rgba(255,231,210,'+(0.65+look.glow*0.22)+')';ctx.lineWidth=1.35;ctx.stroke();
  if(streamSample)fallingStream(ctx,physics,streamSample,view);
  ctx.restore();
}

export function drawCupScene(ctx,physics,view,data){
  drawBench(ctx,view);
  drawStudioAmbience(ctx,view,data.look);
  drawVessel(ctx,physics,view,data);
}
