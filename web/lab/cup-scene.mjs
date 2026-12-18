import {STAGE,liquidLevel,glassRadius} from './glass-shapes.mjs';
import {paints} from './liquid-layers.mjs';
import {blendOptics,opticalSample} from './optics.mjs';
import {drawBubbles,drawFoam} from './render-air.mjs';
import {drawIcePiece} from './render-ice.mjs';
import {iceShapeByCode} from './ice-shapes.mjs';
import {drawStudioAmbience,drawStudioReflection} from './studio.mjs';
import {shakerBand} from './shaker-liquid.mjs';
import {drawBarStage} from './bar-scene.mjs';
import {sourcePose,drawSource} from './pour-art.mjs';
import {squeezeStroke} from './pour-meter.mjs';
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

export function drawBench(ctx,view,physics=null,offset=0){
  drawBarStage(ctx,view,offset);
  if(!physics)return;
  const {glass}=view;
  const handleSpace=glass.finish==='copper'?46:0;
  const guide=Math.min(STAGE.width-46,STAGE.center+glass.shellMaxHalf+16+handleSpace);
  const lowest=view.height(glass.floor),highest=view.height(glass.fillTop);
  const labelStep=glass.capacity<=90?10:glass.capacity<=230?25:50;
  ctx.save();
  frameVessels(ctx);
  ctx.font='12px system-ui, sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.lineWidth=1;
  ctx.strokeStyle='rgba(239,193,149,.28)';
  ctx.beginPath();ctx.moveTo(guide,highest);ctx.lineTo(guide,lowest);ctx.stroke();

  function tick(ml,labeled){
    const y=view.height(liquidLevel(glass,ml));
    ctx.strokeStyle=labeled?'rgba(248,216,174,.69)':'rgba(248,216,174,.35)';
    ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(guide,y);ctx.lineTo(guide+(labeled?9:5),y);ctx.stroke();
    if(labeled){
      ctx.strokeStyle='rgba(11,19,20,.82)';ctx.lineWidth=2.7;ctx.strokeText(String(ml),guide+13,y);
      ctx.fillStyle='#f5dcc0';ctx.fillText(String(ml),guide+13,y);
    }
    return y;
  }
  let lastLabel=tick(glass.capacity,true);
  for(let index=Math.floor(glass.capacity*2/labelStep);index>0;index--){
    const ml=index*labelStep/2;
    if(ml>=glass.capacity)continue;
    const y=view.height(liquidLevel(glass,ml));
    const showLabel=index%2===0&&y-lastLabel>=14&&lowest-y>=14;
    tick(ml,showLabel);
    if(showLabel)lastLabel=y;
  }
  tick(0,true);
  ctx.font='10px system-ui, sans-serif';ctx.fillStyle='#e5bb8a';ctx.fillText('mL',guide+13,highest-15);

  if(physics.volume>0.1){
    const level=physics.levelAt(),from=view.ringPoint(level,0,glassRadius(glass,level,glass.shellProfile));
    const y=view.height(level);
    ctx.strokeStyle='rgba(255,206,135,.82)';ctx.lineWidth=1;ctx.setLineDash([2.5,2.5]);
    ctx.beginPath();ctx.moveTo(from.x+2,y);ctx.lineTo(guide,y);ctx.stroke();ctx.setLineDash([]);
    ctx.fillStyle='#ffd291';ctx.beginPath();ctx.moveTo(guide-4,y);
    ctx.lineTo(guide+3,y-4);ctx.lineTo(guide+3,y+4);ctx.closePath();ctx.fill();
  }
  ctx.restore();
}

function shakenSurface(ctx,physics,layers,mixing,view){
  const total=layers.reduce((sum,layer)=>sum+layer.ml,0);
  if(total<0.001)return;
  let below=0;
  for(const layer of layers){
    if(layer.ml<0.001)continue;
    const lower=physics.occupiedVolume(physics.volume*below/total)/view.glass.capacity;
    below+=layer.ml;
    const upperMl=physics.volume*below/total;
    const upper=physics.occupiedVolume(upperMl)/view.glass.capacity;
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

    const plane=physics.shakePlaneAt(upperMl);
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
  const from=view.height(glass.shellFloor-1),to=view.height(foot);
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
  const footDepth=Math.max(2.5,Math.abs(view.tilt)*radius);
  ctx.beginPath();ctx.ellipse(x,to,radius,footDepth,0,0,circle);
  ctx.fillStyle='rgba(227,198,177,.14)';ctx.fill();
  ctx.strokeStyle='rgba(249,226,202,.50)';ctx.lineWidth=1.25;ctx.stroke();
  ctx.beginPath();ctx.ellipse(x,to-1.3,radius*.92,footDepth*.86,0,0,circle);
  ctx.strokeStyle='rgba(226,238,229,.24)';ctx.lineWidth=.75;ctx.stroke();
}

function copperHandle(ctx,view){
  const {center}=STAGE;
  const {glass}=view,height=glass.shellFloor-glass.rim;
  const upper=glass.rim+.24*height,lower=glass.rim+.73*height;
  const top=view.worldPoint(center+glassRadius(glass,upper,glass.shellProfile)-2,upper,3);
  const bottom=view.worldPoint(center+glassRadius(glass,lower,glass.shellProfile)-2,lower,3);
  const reach=glass.shellMaxHalf*.57*view.cosYaw;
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
  let mlBelow=0,previousY=view.glass.floor,previousWave=null,visibleSurface;
  for(const layer of layers){
    if(layer.ml<=0)continue;
    mlBelow+=layer.ml;
    const upper=physics.volume*mlBelow/total;
    const flat=physics.levelAt(upper);
    const upperY=physics.surface(STAGE.center,upper,flat);
    const wave=x=>physics.surface(x,upper,flat)-upperY;
    const optics=mixing?blendOptics(layer.optics,mixing.target.optics,mixing.progress):layer.optics;
    const shallow=opticalSample(optics,0.58), middle=opticalSample(optics,0.92), deep=opticalSample(optics,1.24);
    const gradient=ctx.createLinearGradient(0,top,0,view.height(view.glass.floor));
    gradient.addColorStop(0,rgb(shallow.rgb,shallow.alpha));
    gradient.addColorStop(0.43,rgb(middle.rgb,middle.alpha));
    gradient.addColorStop(1,rgb(deep.rgb,deep.alpha));
    view.band(ctx,upperY,previousY,wave,previousWave);
    ctx.fillStyle=gradient;ctx.fill();
    previousY=upperY;previousWave=wave;

    const surface=mlBelow>=total-0.0001;
    if(surface)visibleSurface=shallow;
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
  return visibleSurface;
}

function juiceJets(ctx,from,end,sample,elapsed,flow){
  const w=Math.min(1,flow*.72);
  const drops=flow<.32;
  const color=rgb(sample.rgb,.82);
  // Thin, broken jets from three perforations converge over the glass.
  // The fixed number of beads does not consume any physics particle slots.
  for(const direction of [-1,0,1]){
    const x=from.x+direction*6*from.scale,y=from.y+direction*1.4*from.scale;
    const side=direction*(3+Math.sin(elapsed*.018+direction));
    if(!drops&&(direction===0||flow>.65)){
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+side,y+7,end.x+side,end.y-12,end.x+direction*2,end.y);
      ctx.lineCap='round';ctx.lineWidth=(direction ? .65 : 1.4)+w*(direction ? .9 : 1.9);
      ctx.strokeStyle=rgb(sample.rgb,(direction ? .44 : .64)+.26*w);ctx.stroke();
    }
    for(let i=0;i<3;i++){
      const p=(elapsed/365+i/3+(direction+1)*.14)%1;
      if(drops&&i!==0)continue;
      const t=p*p;
      ctx.beginPath();ctx.ellipse(x+(end.x-x)*t+side*p,y+(end.y-y)*t,1.05+w*.42,1.25+2.1*p,0,0,circle);
      ctx.fillStyle=color;ctx.fill();
    }
  }
}

function fallingStream(ctx,physics,sample,view,rate,pouring){
  const {source,elapsed,strokeMs,exit,flowing,ml,still}=pouring;
  const stroke=strokeMs?squeezeStroke(elapsed,strokeMs):null;
  const sway=still?0:Math.sin(elapsed*.011)*(stroke ? .7 : 2.1);
  const {rim,floor,topHalf}=view.glass;
  const worldX=STAGE.center+sway;
  const endY=Math.max(rim+3,Math.min(floor-1,physics.surface(worldX)+1));
  let intercept=endY,hit=-1;
  for(let slot=0;slot<physics.iceCount;slot++){
    const index=physics.iceSlots[slot],width=physics.radius[index];
    const side=Math.abs(worldX-physics.x[index])/width;
    if(side>=1||physics.y[index]<rim)continue;
    const shape=iceShapeByCode(physics.paint[index]),height=physics.halfHeight(index);
    const upper=physics.y[index]-height*(shape.id==='sphere'?Math.sqrt(1-side*side):1);
    if(upper<intercept-2){intercept=upper;hit=index;}
  }
  const lip=view.worldPoint(STAGE.center+Math.min(29,topHalf*0.6),rim);
  const from=sourcePose(source,lip,worldX,view.sinYaw,view.tilt,elapsed,exit);
  const end=view.worldPoint(worldX,Math.max(rim-4,intercept));
  const streamWidth=1.7+Math.min(4.8,Math.sqrt(Math.max(0,rate))*.58);
  if(flowing&&stroke)juiceJets(ctx,from,end,sample,elapsed,stroke.flow);
  if(flowing&&!stroke){
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    const reach=(from.x-end.x)*.62;
    ctx.bezierCurveTo(from.x-reach,from.y+3,end.x+1,lip.y,end.x,end.y);
    ctx.lineWidth=streamWidth;ctx.lineCap='round';
    ctx.strokeStyle=rgb(sample.rgb,0.33+sample.alpha*0.42);ctx.stroke();
    ctx.lineWidth=Math.min(1.25,streamWidth*.29);ctx.strokeStyle='rgba(255,245,222,.55)';ctx.stroke();
  }
  if(flowing&&hit>=0&&(!stroke||stroke.flow>.42)){
    ctx.save();
    view.band(ctx,rim,floor);ctx.clip();
    const width=physics.radius[hit],wall=glassRadius(view.glass,endY)-3;
    const rounded=iceShapeByCode(physics.paint[hit]).id==='sphere';
    for(const direction of [-1,1]){
      const x=Math.max(STAGE.center-wall,Math.min(STAGE.center+wall,physics.x[hit]+width*direction));
      const target=view.worldPoint(x,Math.min(floor,physics.surface(x)+2));
      const edge=view.worldPoint(x,Math.min(endY,intercept+(rounded?width*.38:1.5)));
      ctx.beginPath();ctx.moveTo(end.x,end.y);
      ctx.quadraticCurveTo(edge.x-direction*width*.15,end.y,edge.x,edge.y);
      ctx.quadraticCurveTo(edge.x+direction*2,(edge.y+target.y)/2,target.x,target.y);
      ctx.strokeStyle=rgb(sample.rgb,0.48+sample.alpha*.22);ctx.lineWidth=streamWidth*.43;ctx.stroke();
      ctx.strokeStyle='rgba(255,238,203,.34)';ctx.lineWidth=.8;ctx.stroke();
    }
    ctx.restore();
  }
  ctx.lineCap='butt';
  drawSource(ctx,from,source,sample,ml,stroke?.closure??0,exit);
}

function particle(ctx,physics,i,dropSample,view,plane,water){
  const worldX=physics.x[i],worldY=physics.y[i],r=physics.radius[i];
  const isIce=physics.kind[i]===1;
  const depthRadius=isIce?physics.iceFootprint(i):r;
  const point=worldY<view.glass.rim?view.worldPoint(worldX,worldY)
    :view.particle(worldX,worldY,(physics.depth[i]*3.618)%1,depthRadius);
  const {x,y}=point;
  if(isIce){
    const height=physics.halfHeight(i);
    const tilt=(physics.depth[i]-0.5)*0.32+physics.vx[i]*0.001;
    const angle=Math.max(-0.13,Math.min(0.13,tilt));
    drawIcePiece(ctx,view,physics.paint[i],x,y,r,height,angle,physics.depth[i]);
    if(water){
      const level=physics.surface(worldX),fraction=(level-worldY)/height;
      if(Math.abs(fraction)<0.98){
        const shape=iceShapeByCode(physics.paint[i]);
        const across=shape.id==='sphere'?r*Math.sqrt(1-fraction*fraction):depthRadius*.90;
        const line=y+(level-worldY)*view.heightScale;
        const ripple=Math.min(3.4,physics.energy*3.4);
        ctx.beginPath();ctx.ellipse(x,line,across+1.3+ripple,Math.max(1.4,across*view.tilt+ripple*.32),0,0,Math.PI);
        ctx.strokeStyle=rgb(water.rgb.map(channel=>channel+(255-channel)*.43),0.78);
        ctx.lineWidth=1.35;ctx.stroke();
        ctx.beginPath();ctx.ellipse(x,line+1.3,across+3.1+ripple,Math.max(1.8,across*view.tilt+ripple*.42),0,0,Math.PI);
        ctx.strokeStyle=rgb(water.rgb,0.22+water.alpha*.41);ctx.lineWidth=.8;ctx.stroke();
      }
    }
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

export function drawVessel(ctx,physics,view,{layers,mixing,streamSample,streamRate,pouring,dropSample,air,head,look,interior}){
  const {glass}=view;
  const {rim,floor,topHalf,shellFloor,shellMaxHalf,shellProfile,finish}=glass;
  const plane=physics.sealed?physics.shakePlaneAt():null;
  ctx.save();
  ctx.globalAlpha=look.opacity;
  if(look.lift)ctx.translate(0,look.lift);
  stand(ctx,view);
  if(finish==='copper')copperHandle(ctx,view);
  view.shell(ctx);
  const glassLight=ctx.createLinearGradient(STAGE.center-shellMaxHalf,0,STAGE.center+shellMaxHalf,0);
  const stops=finishes[finish]??finishes.glass;
  finishStops.forEach((offset,index)=>glassLight.addColorStop(offset,stops[index]));
  ctx.fillStyle=glassLight;ctx.fill();ctx.save();
  view.band(ctx,rim,floor);ctx.clip();
  let water;
  if(plane)shakenSurface(ctx,physics,layers,mixing,view);
  else water=pourSurface(ctx,physics,layers,mixing,view);
  interior?.(ctx);
  for(let i=0;i<physics.count;i++)if(physics.y[i]>=rim)particle(ctx,physics,i,dropSample,view,plane,water);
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
  const baseTop=shellFloor>floor?floor:floor-5;
  const baseLight=ctx.createLinearGradient(STAGE.center-shellMaxHalf,0,STAGE.center+shellMaxHalf,0);
  baseLight.addColorStop(0,'rgba(194,231,222,.62)');
  baseLight.addColorStop(0.39,'rgba(230,241,224,.16)');
  baseLight.addColorStop(0.69,'rgba(250,228,198,.31)');
  baseLight.addColorStop(1,'rgba(243,201,152,.48)');
  ctx.save();
  ctx.beginPath();ctx.rect(0,view.height(baseTop),STAGE.width,STAGE.height);ctx.clip();
  view.band(ctx,baseTop,shellFloor,null,null,shellProfile);
  ctx.fillStyle=baseLight;ctx.fill();
  ctx.restore();
  for(let i=0;i<physics.count;i++)if(physics.y[i]<rim)particle(ctx,physics,i,dropSample,view);
  view.shell(ctx);
  ctx.strokeStyle=baseLight;ctx.lineWidth=1.5;ctx.stroke();
  const lip=glassRadius(glass,rim,shellProfile);
  ctx.beginPath();view.ringAt(ctx,rim,lip);ctx.closePath();
  ctx.strokeStyle='rgba(255,226,205,.42)';ctx.lineWidth=1.05;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,lip,true,true);
  ctx.strokeStyle='rgba(255,231,210,'+(0.65+look.glow*0.22)+')';ctx.lineWidth=1.35;ctx.stroke();
  ctx.beginPath();view.ringAt(ctx,rim,lip===topHalf?topHalf-2.6:topHalf,true,true);
  ctx.strokeStyle='rgba(180,221,221,.51)';ctx.lineWidth=0.85;ctx.stroke();
  if(streamSample&&pouring)fallingStream(ctx,physics,streamSample,view,streamRate,pouring);
  ctx.restore();
}

export function drawCupScene(ctx,physics,view,data){
  drawBench(ctx,view,physics);
  drawStudioAmbience(ctx,view,data.look);
  ctx.save();
  frameVessels(ctx);
  drawVessel(ctx,physics,view,data);
  ctx.restore();
}
