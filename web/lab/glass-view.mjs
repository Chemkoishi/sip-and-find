import {STAGE,glassRadius} from './glass-shapes.mjs';

export const VIEW_LIMIT=45;
export const CAMERA_PRESETS=[
  {id:'bar',label:'吧台',yaw:0,pitch:0},
  {id:'side',label:'侧看',yaw:-26,pitch:2},
  {id:'top',label:'俯看',yaw:0,pitch:35}
];
const framingScale=0.8;
export const VESSEL_FRAME={
  scale:framingScale,
  x:STAGE.center*(1-framingScale),
  y:(STAGE.height-22)*(1-framingScale)
};
const radians=Math.PI/180;
const barElevation=10;
const minimumPitch=3-barElevation;
const pivot=130;
const depthScale=0.83;
const segments=24;
const circle=Math.PI*2;
const ORIGIN_X=STAGE.center;

export function boundedView(yaw=0,pitch=0) {
  if(!Number.isFinite(yaw)||!Number.isFinite(pitch))return {yaw:0,pitch:0};
  pitch=Math.max(minimumPitch,pitch);
  const length=Math.hypot(yaw,pitch);
  const scale=length>VIEW_LIMIT?VIEW_LIMIT/length:1;
  return {yaw:yaw*scale,pitch:pitch*scale};
}

export function moveView(view,deltaX,deltaY){
  return boundedView(view.yaw+deltaX*0.48,view.pitch-deltaY*0.48);
}

export function viewDegrees(view){
  return Math.min(VIEW_LIMIT,Math.round(Math.hypot(view.yaw,view.pitch)));
}

export function frameVessels(ctx){
  const {scale,x,y}=VESSEL_FRAME;
  ctx.transform(scale,0,0,scale,x,y);
}

// Projection of horizontal glass rings. The game uses its existing 2-D
// particle solver; fixed-depth coordinates let those particles parallax as
// the observation angle changes, without a second simulation.
export class GlassProjection {
  constructor(glass,view){
    this.glass=glass;
    this.yaw=view.yaw*radians;
    const elevation=(barElevation+view.pitch)*radians;
    this.tilt=Math.sin(elevation)*depthScale;
    this.heightScale=Math.cos(elevation)/Math.cos(barElevation*radians);
    this.cosYaw=Math.cos(this.yaw);
    this.sinYaw=Math.sin(this.yaw);
    this.front=this.tilt>=0?1:-1;
  }

  height(y,z=0){
    return pivot+(y-pivot)*this.heightScale+z*this.tilt;
  }

  worldPoint(x,y,z=0){
    const relative=x-ORIGIN_X;
    return {
      x:ORIGIN_X+relative*this.cosYaw+z*this.sinYaw,
      y:this.height(y,z*this.cosYaw-relative*this.sinYaw)
    };
  }

  particle(x,y,seed=0.5,radius=0){
    const half=Math.max(0,glassRadius(this.glass,y)-radius-1);
    const relative=Math.min(half,Math.max(-half,x-ORIGIN_X));
    const availableDepth=Math.sqrt(Math.max(0,half*half-relative*relative));
    return this.worldPoint(x,y,(seed-0.5)*1.26*availableDepth);
  }

  ringPoint(y,angle,radius=glassRadius(this.glass,y)){
    let outside=radius;
    if(this.glass.facets){
      const wedge=circle/this.glass.facets;
      const worldAngle=angle+this.yaw;
      const toFace=worldAngle-(Math.floor(worldAngle/wedge)+0.5)*wedge;
      outside*=0.27+0.73*Math.cos(wedge/2)/Math.cos(toFace);
    }
    return {x:ORIGIN_X+outside*Math.cos(angle),y:this.height(y,outside*Math.sin(angle))};
  }

  ringAt(ctx,y,radius,move=true,nearOnly=false,wave=null){
    const arc=nearOnly?Math.PI:circle;
    for(let index=0;index<=segments;index++){
      const angle=index/segments*arc*this.front;
      const ripple=wave?.(ORIGIN_X+radius*Math.cos(angle+this.yaw))??0;
      const point=this.ringPoint(y+ripple,angle,radius);
      if(index===0&&move)ctx.moveTo(point.x,point.y);else ctx.lineTo(point.x,point.y);
    }
  }

  band(ctx,top,bottom,topWave=null,bottomWave=null,profile=this.glass.profile){
    const glass=this.glass;
    const topRadius=glassRadius(glass,top,profile),bottomRadius=glassRadius(glass,bottom,profile);
    const ring=(y,radius,near,move,wave)=>{
      for(let i=0;i<=segments/2;i++){
        const angle=(near?i/segments*circle:Math.PI+i/segments*circle)*this.front;
        const ripple=wave?.(ORIGIN_X+radius*Math.cos(angle+this.yaw))??0;
        const point=this.ringPoint(y+ripple,angle,radius);
        if(i===0&&move)ctx.moveTo(point.x,point.y);else ctx.lineTo(point.x,point.y);
      }
    };
    ctx.beginPath();
    ring(top,topRadius,false,true,topWave);
    for(const [y,radius] of profile){
      if(y<=top||y>=bottom)continue;
      const point=this.ringPoint(y,0,radius);
      ctx.lineTo(point.x,point.y);
    }
    ring(bottom,bottomRadius,true,false,bottomWave);
    for(let i=profile.length-1;i>=0;i--){
      const [y,radius]=profile[i];
      if(y<=top||y>=bottom)continue;
      const point=this.ringPoint(y,Math.PI,radius);
      ctx.lineTo(point.x,point.y);
    }
    ctx.closePath();
  }

  shell(ctx){
    const {rim,shellFloor,shellProfile}=this.glass;
    this.band(ctx,rim,shellFloor,null,null,shellProfile);
  }
}
