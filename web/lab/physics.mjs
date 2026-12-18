import {STAGE,glassById,glassRadius,liquidLevel} from './glass-shapes.mjs';
import {shakerChamber,shakerPlane} from './shaker-liquid.mjs';
import {iceHalfHeight,iceHalfWidth,iceShapeByCode,iceShapeById,MAX_ICE_BODIES} from './ice-shapes.mjs';
import {iceVolumeMl,submergedIceFraction,ICE_SUBMERGED_FRACTION} from './liquid-volume.mjs';

export const MAX_PARTICLES=192;
export const MAX_BUBBLES=44;
export const MAX_CUP_PARTICLES=MAX_PARTICLES-MAX_BUBBLES;
export {MAX_ICE_BODIES};
const originalGlass=glassById();
export const SCENE={...STAGE,rim:originalGlass.rim,floor:originalGlass.floor,
  topHalf:originalGlass.topHalf,bottomHalf:originalGlass.bottomHalf};
export const GLASS_CAPACITY=originalGlass.capacity;

const cell=36;
const columns=Math.ceil(SCENE.width/cell);
const rows=Math.ceil(SCENE.height/cell);
const liquid=0,ice=1,solid=2;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const floatCenter=(shape,height)=>height*(shape.id==='sphere'?0.644:2*ICE_SUBMERGED_FRACTION-1);

function iceFloor(glass,radius,height,inset){
  const floor=glass.floor-height;
  if(glassRadius(glass,floor+inset)>=radius+1)return floor;
  for(let index=glass.profile.length-1;index>0;index--){
    const [upper,wide]=glass.profile[index-1];
    const [lower,narrow]=glass.profile[index];
    if(wide<radius+1||narrow>=radius+1)continue;
    const side=upper+(lower-upper)*(wide-radius-1)/(wide-narrow);
    return Math.min(floor,side-inset);
  }
  return floor;
}

function supportedIceFloor(glass,footprint,height,inset,offset=0){
  const bottom=iceFloor(glass,footprint+offset,height,inset);
  return inset?bottom:Math.min(bottom,iceFloor(glass,footprint*.8+offset,height,height*.6));
}

export function glassHalfWidth(y) {
  return glassRadius(originalGlass,y);
}

export class CupPhysics {
  x=new Float32Array(MAX_CUP_PARTICLES);
  y=new Float32Array(MAX_CUP_PARTICLES);
  vx=new Float32Array(MAX_CUP_PARTICLES);
  vy=new Float32Array(MAX_CUP_PARTICLES);
  radius=new Float32Array(MAX_CUP_PARTICLES);
  depth=new Float32Array(MAX_CUP_PARTICLES);
  paint=new Uint8Array(MAX_CUP_PARTICLES);
  kind=new Uint8Array(MAX_CUP_PARTICLES);
  iceSlots=new Uint8Array(MAX_ICE_BODIES);
  iceMl=new Float32Array(MAX_ICE_BODIES);
  next=new Int16Array(MAX_CUP_PARTICLES);
  grid=new Int16Array(columns*rows);
  count=0;
  iceCount=0;
  solidIceMl=0;
  volumeSample=null;
  recycled=0;
  volume=0;
  targetVolume=0;
  wave=0;
  waveVelocity=0;
  swirl=0;
  energy=0;
  time=0;
  sealed=false;
  shakerRoll=0;
  sloshAngle=0;
  sloshSpeed=0;
  driveX=0;
  driveY=0;

  constructor(random=Math.random,glass=originalGlass) {
    this.random=random;
    this.glass=glass;
  }

  halfWidth(y) {
    return glassRadius(this.glass,y);
  }

  halfHeight(index){
    const radius=this.radius[index];
    return this.kind[index]===ice?iceHalfHeight(iceShapeByCode(this.paint[index]),this.glass,radius):radius;
  }

  iceFootprint(index){
    return this.radius[index]*iceShapeByCode(this.paint[index]).footprint;
  }

  iceWallInset(index,height){
    return iceShapeByCode(this.paint[index]).id==='sphere'?0:height*0.86;
  }

  icePieces(limit){
    const pieces=[];
    for(let index=0;index<this.count&&pieces.length<limit;index++){
      if(this.kind[index]!==ice)continue;
      pieces.push({code:this.paint[index],width:this.radius[index],height:this.halfHeight(index),seed:this.depth[index]});
    }
    return pieces;
  }

  setVolume(ml) {
    this.targetVolume=clamp(ml,0,this.glass.capacity);
  }

  displacedAt(occupied){
    const {glass}=this;
    const plane=this.sealed?shakerPlane(occupied/glass.capacity,this.sloshAngle):null;
    const level=plane?plane.level:liquidLevel(glass,occupied);
    let displaced=0;
    for(let slot=0;slot<this.iceCount;slot++){
      const index=this.iceSlots[slot];
      const shape=iceShapeByCode(this.paint[index]),height=this.halfHeight(index);
      const center=plane?plane.x*this.x[index]+plane.y*this.y[index]:this.y[index];
      const extent=plane?Math.hypot(plane.x*this.radius[index],plane.y*height):height;
      displaced+=this.iceMl[slot]*submergedIceFraction(shape,center,extent,level);
    }
    return displaced;
  }

  occupiedVolume(volume=this.volume){
    const liquid=clamp(volume,0,this.glass.capacity);
    if(!this.iceCount||liquid===0||liquid===this.glass.capacity)return liquid;
    const cache=this.volumeSample;
    if(cache?.liquid===liquid&&cache.sealed===this.sealed&&cache.angle===this.sloshAngle)return cache.occupied;

    // At the surface, the calibrated volume below that plane equals the
    // measured liquid plus just the part of the ice below the same plane.
    let low=liquid,high=Math.min(this.glass.capacity,liquid+this.solidIceMl);
    if(this.displacedAt(liquid)===0)high=liquid;
    const precision=Math.min(0.005,liquid*0.02);
    for(let pass=0;pass<22&&high-low>precision;pass++){
      const middle=(high+low)/2;
      if(middle-this.displacedAt(middle)<liquid)low=middle;else high=middle;
    }
    const occupied=(low+high)/2;
    if(volume===this.volume)this.volumeSample={liquid,occupied,sealed:this.sealed,angle:this.sloshAngle};
    return occupied;
  }

  levelAt(volume=this.volume){
    return liquidLevel(this.glass,this.occupiedVolume(volume));
  }

  shakePlaneAt(volume=this.volume){
    return shakerPlane(this.occupiedVolume(volume)/this.glass.capacity,this.sloshAngle);
  }

  surface(x,volume=this.volume,level) {
    const {glass}=this;
    const fill=clamp(volume/glass.capacity,0,1);
    if(this.sealed && Math.cos(this.sloshAngle)>0.24){
      const plane=this.shakePlaneAt(volume);
      return clamp((plane.level-x*plane.x)/plane.y,shakerChamber.top,shakerChamber.bottom);
    }
    const tilt=(x-SCENE.center)/glass.topHalf;
    const vortex=glass.id==='mixing-glass'?Math.min(this.swirl*this.swirl*2.1,11)*Math.min(1,fill*4)*(0.47-tilt*tilt):0;
    return (level??this.levelAt(volume))
      + this.wave*tilt*fill
      + vortex
      + Math.sin(tilt*4+this.time*5)*2.1*this.energy*fill;
  }

  add({phase='liquid',color=0,size=15,settled=false,splash=0.32,atSurface=false,iceShape}) {
    const kind=phase==='ice'?ice:phase==='solid'?solid:liquid;
    const form=kind===ice?iceShapeById(iceShape):null;
    const desired=kind===ice ? Math.max(1,Math.round(size))
      : kind===solid ? clamp(Math.round(size)+2,3,13) : clamp(Math.round(6+size/5),6,32);
    const count=kind===ice?Math.min(desired,MAX_ICE_BODIES-this.iceCount):desired;
    for(let point=0;point<count;point++){
      const index=this.reserve();
      if(index<0)break;
      const radius=form?iceHalfWidth(form,this.glass,this.random())
        :kind===solid?2.3+this.random()*2:1.7+this.random()*1.8;
      const height=form?iceHalfHeight(form,this.glass,radius):radius;
      this.radius[index]=radius;
      this.kind[index]=kind;
      // Ice uses the existing paint slot for its shape code.
      this.paint[index]=form?.code??color;
      this.depth[index]=this.random();
      const footprint=form?radius*form.footprint:radius;
      const half=Math.max(1,this.halfWidth((this.glass.rim+this.glass.floor)*0.5)-footprint-8);
      this.x[index]=SCENE.center+(this.random()-0.5)*(settled?half*1.5:form?Math.min(50,half*1.5):18);
      const surface=this.surface(this.x[index]);
      this.y[index]=settled
        ? kind===ice ? Math.min(this.glass.floor-height,surface+floatCenter(form,height))
          : surface+(this.glass.floor-radius-surface)*this.depth[index]
        : atSurface ? surface-radius*0.45 : 8-point*2.5+this.random()*9;
      this.vx[index]=settled?0:(this.random()-0.5)*36;
      this.vy[index]=settled?0:atSurface ? -24-this.random()*48 : 40+this.random()*35;
      if(settled){
        this.boundary(index);
        if(form)this.placeSettledIce(index);
      }
      if(form){
        const ml=iceVolumeMl(form,this.glass,radius,height);
        this.iceSlots[this.iceCount]=index;
        this.iceMl[this.iceCount++]=ml;
        this.solidIceMl+=ml;
        this.volumeSample=null;
      }
    }
    if(!settled&&kind!==solid&&splash)this.agitate(splash,0.75);
  }

  placeSettledIce(index){
    const radius=this.radius[index];
    const footprint=this.iceFootprint(index);
    const height=this.halfHeight(index);
    const inset=this.iceWallInset(index,height);
    const depth=floatCenter(iceShapeByCode(this.paint[index]),height);
    const center=SCENE.center;
    const half=Math.max(0,(this.sealed?shakerChamber.right-center:this.glass.maxHalf)-footprint-2);
    const top=this.sealed?shakerChamber.top+height:this.glass.rim-height*0.3;
    let xBest=this.x[index],yBest=-Infinity,best=-Infinity;
    // Pick the deepest free lane when reconstructing a cup without animation.
    for(let lane=-4;lane<=4;lane++){
      const x=center+half*lane/4;
      const floor=this.sealed?shakerChamber.bottom-height:supportedIceFloor(this.glass,footprint,height,inset,Math.abs(x-center));
      let y=Math.min(floor,this.surface(x)+depth);
      for(let other=0;other<this.count;other++){
        if(other===index||this.kind[other]!==ice)continue;
        const side=Math.abs(x-this.x[other])/(radius+this.radius[other]);
        if(side>=1)continue;
        const reach=(height+this.halfHeight(other))*Math.sqrt(1-side*side)*0.87;
        y=Math.min(y,this.y[other]-reach);
      }
      const quality=y-Math.abs(x-this.x[index])*0.045;
      if(quality>best){xBest=x;yBest=y;best=quality;}
    }
    this.x[index]=xBest;
    this.y[index]=Math.max(top,yBest);
    this.boundary(index);
  }

  settleIce(){
    if(!this.iceCount)return;
    for(let pass=0;pass<3;pass++){
      for(let slot=0;slot<this.iceCount;slot++){
        this.volumeSample=null;
        this.placeSettledIce(this.iceSlots[slot]);
      }
    }
    this.volumeSample=null;
  }

  reserve() {
    if(this.count<MAX_CUP_PARTICLES)return this.count++;
    for(let pass=0;pass<MAX_CUP_PARTICLES;pass++){
      const index=this.recycled++%MAX_CUP_PARTICLES;
      if(this.kind[index]!==ice)return index;
    }
    return -1;
  }

  agitate(force=0.7,direction=1,rotation=0) {
    this.waveVelocity=clamp(this.waveVelocity+direction*80*force,-170,170);
    this.energy=Math.max(this.energy,Math.min(1,force));
    this.swirl=clamp(this.swirl+rotation,-3,3);
    for(let i=0;i<this.count;i++){
      if(this.y[i]<this.glass.rim)continue;
      this.vx[i]+=force*(direction*35+(this.random()-0.5)*54);
      this.vy[i]-=force*(12+this.random()*36);
    }
  }

  shakeImpulse(x,y){
    if(!this.sealed)return;
    this.driveX=clamp(this.driveX+x*4.8,-4900,4900);
    this.driveY=clamp(this.driveY+y*4.8,-4900,4900);
    this.energy=Math.max(this.energy,Math.min(1,Math.hypot(x,y)/620));
    for(let i=0;i<this.count;i++){
      this.vx[i]=clamp(this.vx[i]+x*0.49,-630,630);
      this.vy[i]=clamp(this.vy[i]+y*0.58,-680,680);
    }
  }

  stirTurn(angle){
    this.swirl=clamp(this.swirl+angle*2.8,-3,3);
    this.waveVelocity=clamp(this.waveVelocity+angle*5,-26,26);
    this.energy=Math.max(this.energy,Math.min(0.46,Math.abs(angle)*1.5));
  }

  stepShaker(dt){
    const gravity=460;
    const target=Math.atan2(this.driveX+Math.sin(this.shakerRoll)*gravity,
      this.driveY+Math.cos(this.shakerRoll)*gravity);
    const difference=Math.atan2(Math.sin(target-this.sloshAngle),Math.cos(target-this.sloshAngle));
    this.sloshSpeed=clamp(this.sloshSpeed+(difference*142-this.sloshSpeed*10.8)*dt,-13,13);
    const angle=this.sloshAngle+this.sloshSpeed*dt;
    this.sloshAngle=Math.atan2(Math.sin(angle),Math.cos(angle));
    this.driveX*=Math.exp(-dt*4.6);
    this.driveY*=Math.exp(-dt*4.6);
    const plane=this.shakePlaneAt();
    const pulling=Math.min(1400,gravity+Math.hypot(this.driveX,this.driveY)*0.26);
    for(let i=0;i<this.count;i++){
      const projected=plane.x*this.x[i]+plane.y*this.y[i];
      const submerged=projected>=plane.level;
      const depth=this.kind[i]===ice?0.17:this.depth[i];
      const targetDepth=plane.level+(plane.end-plane.level)*depth;
      const force=submerged?clamp((targetDepth-projected)*19,-1350,1350):pulling;
      const damping=Math.exp(-dt*(submerged?3.15:0.58));
      this.vx[i]=clamp((this.vx[i]+(force*plane.x+this.driveX*0.14)*dt)*damping,-640,640);
      this.vy[i]=clamp((this.vy[i]+(force*plane.y+this.driveY*0.14)*dt)*damping,-690,690);
      this.x[i]+=this.vx[i]*dt;
      this.y[i]+=this.vy[i]*dt;
      this.boundary(i);
    }
  }

  step(seconds) {
    const dt=clamp(seconds,0,0.04);
    if(!dt)return;
    this.time+=dt;
    this.volume+=(this.targetVolume-this.volume)*Math.min(1,dt*10);
    this.waveVelocity+=(-this.wave*25-this.waveVelocity*4.6)*dt;
    this.wave+=this.waveVelocity*dt;
    this.swirl*=Math.max(0,1-dt*1.25);
    this.energy*=Math.max(0,1-dt*1.4);
    this.volumeSample=null;
    const iceInDrink=!this.sealed&&this.iceCount>0&&this.volume>1;
    const before=iceInDrink?this.levelAt():0;

    if(this.sealed)this.stepShaker(dt);
    else this.stepOpenGlass(dt);
    this.collide();
    for(let i=0;i<this.count;i++)this.boundary(i);
    this.volumeSample=null;
    if(iceInDrink){
      const rise=before-this.levelAt();
      if(rise>0.45){
        const direction=this.x[this.iceSlots[this.iceCount-1]]<SCENE.center?-1:1;
        this.waveVelocity=clamp(this.waveVelocity+direction*rise*12,-170,170);
        this.energy=Math.max(this.energy,Math.min(0.78,rise*.095));
      }
    }
  }

  stepOpenGlass(dt){
    const {rim,floor}=this.glass;
    const level=this.levelAt();
    for(let i=0;i<this.count;i++){
      const y=this.y[i], x=this.x[i], r=this.radius[i], kind=this.kind[i];
      const height=this.halfHeight(i);
      const surface=this.surface(x,this.volume,level);
      let gravity=384;
      if(this.volume>2 && y+height>=surface){
        if(kind===ice) {
          const depth=floatCenter(iceShapeByCode(this.paint[i]),height);
          gravity=(surface+depth-y)*48-this.vy[i]*2.4;
        } else if(kind===liquid) {
          // A damped depth constraint distributes drops through the liquid.
          const target=surface+r+(floor-surface-r*2)*this.depth[i];
          gravity=(target-y)*16-this.vy[i]*1.15;
        } else {
          gravity=126;
        }
      }
      const flow=y>=rim?(surface+42-y)*this.swirl*2.1:0;
      this.vx[i]=clamp((this.vx[i]+(this.wave*4+flow)*dt)*(y>=surface?0.956:0.994),-225,225);
      this.vy[i]=clamp((this.vy[i]+(gravity+(x-SCENE.center)*this.swirl*1.7)*dt)*(y>=surface?0.978:0.994),-230,290);
      this.x[i]+=this.vx[i]*dt;
      this.y[i]+=this.vy[i]*dt;
      this.boundary(i);
    }
  }

  boundary(index) {
    const radius=this.radius[index];
    const isIce=this.kind[index]===ice;
    const footprint=isIce?this.iceFootprint(index):radius;
    const height=this.halfHeight(index);
    if(this.sealed){
      const {left,right,top,bottom}=shakerChamber;
      const x=clamp(this.x[index],left+footprint,right-footprint);
      const y=clamp(this.y[index],top+height,bottom-height);
      if(x!==this.x[index]){
        this.vx[index]*=-0.46;
        this.vy[index]*=0.92;
      }
      if(y!==this.y[index]){
        this.vy[index]*=-0.41;
        this.vx[index]*=0.89;
      }
      this.x[index]=x;
      this.y[index]=y;
      return;
    }
    const {rim,floor}=this.glass;
    const inset=isIce?this.iceWallInset(index,height):0;
    const bottom=isIce?supportedIceFloor(this.glass,footprint,height,inset):floor-radius;
    if(this.y[index]>bottom){
      this.y[index]=bottom;
      this.vy[index]=-Math.abs(this.vy[index])*0.26;
      this.vx[index]*=0.86;
    }
    const y=this.y[index];
    if(y<rim-height&&!isIce)return;
    let width=this.halfWidth(y);
    if(isIce){
      const lowerWidth=inset?this.halfWidth(y+inset):this.halfWidth(y+height*.6)+footprint*.2;
      width=Math.min(width,lowerWidth);
    }
    const half=Math.max(0,width-footprint-1);
    const left=SCENE.center-half,right=SCENE.center+half;
    if(this.x[index]<left){
      this.x[index]=left;
      this.vx[index]=Math.abs(this.vx[index])*0.37;
    }else if(this.x[index]>right){
      this.x[index]=right;
      this.vx[index]=-Math.abs(this.vx[index])*0.37;
    }
  }

  collide() {
    this.grid.fill(-1);
    for(let i=0;i<this.count;i++){
      if(this.kind[i]===ice||this.y[i]<this.glass.rim-10)continue;
      const col=clamp(Math.floor(this.x[i]/cell),0,columns-1);
      const row=clamp(Math.floor(this.y[i]/cell),0,rows-1);
      for(let cy=Math.max(0,row-1);cy<=Math.min(rows-1,row+1);cy++)
        for(let cx=Math.max(0,col-1);cx<=Math.min(columns-1,col+1);cx++)
          for(let j=this.grid[cy*columns+cx];j>=0;j=this.next[j])this.separate(i,j);
      const slot=row*columns+col;
      this.next[i]=this.grid[slot];
      this.grid[slot]=i;
    }
    if(!this.iceCount)return;
    // Oversized cubes and spears can span several cells. Ice is capped, so
    // handle those pairs directly and keep the drop grid at its present size.
    for(let slot=0;slot<this.iceCount;slot++){
      const i=this.iceSlots[slot];
      if(this.y[i]+this.halfHeight(i)<this.glass.rim)continue;
      for(let j=0;j<this.count;j++){
        if(j===i||(this.kind[j]===ice&&j<i)||this.y[j]+Math.max(10,this.halfHeight(j))<this.glass.rim)continue;
        this.separate(i,j);
      }
    }
  }

  separate(a,b) {
    const ra=this.radius[a],rb=this.radius[b];
    const radius=ra+rb;
    const dx=this.x[a]-this.x[b];
    if(Math.abs(dx)>=radius)return;
    const ha=this.halfHeight(a),hb=this.halfHeight(b);
    const aspect=(ha+hb)/radius;
    const dy=(this.y[a]-this.y[b])/aspect;
    const dist2=dx*dx+dy*dy;
    if(dist2>=radius*radius)return;
    const distance=Math.sqrt(dist2);
    const nx=distance>0.0001?dx/distance:1,ny=distance>0.0001?dy/distance:0;
    const penetration=(radius-distance)*0.59;
    const aIce=this.kind[a]===ice,bIce=this.kind[b]===ice;
    const share=aIce&&bIce?rb*hb/(ra*ha+rb*hb):aIce?0.14:bIce?0.86:0.5;
    this.x[a]+=nx*penetration*share;this.y[a]+=ny*penetration*share*aspect;
    this.x[b]-=nx*penetration*(1-share);this.y[b]-=ny*penetration*(1-share)*aspect;
    const normalSpeed=(this.vx[a]-this.vx[b])*nx+(this.vy[a]-this.vy[b])*ny/aspect;
    if(normalSpeed<0){
      const bounce=-normalSpeed*0.66;
      this.vx[a]+=nx*bounce*share;this.vy[a]+=ny*bounce*share*aspect;
      this.vx[b]-=nx*bounce*(1-share);this.vy[b]-=ny*bounce*(1-share)*aspect;
    }
  }

  clear() {
    this.count=0;this.iceCount=0;this.recycled=0;
    this.solidIceMl=0;this.volumeSample=null;
    this.volume=0;this.targetVolume=0;
    this.wave=0;this.waveVelocity=0;this.swirl=0;this.energy=0;this.time=0;
    this.settleShaker();
  }

  settleShaker(){
    this.shakerRoll=0;
    this.sloshAngle=0;
    this.sloshSpeed=0;
    this.driveX=0;
    this.driveY=0;
  }

  get bufferBytes() {
    return this.x.byteLength+this.y.byteLength+this.vx.byteLength+this.vy.byteLength+
      this.radius.byteLength+this.depth.byteLength+this.paint.byteLength+this.kind.byteLength+
      this.iceSlots.byteLength+this.iceMl.byteLength+this.next.byteLength+this.grid.byteLength;
  }
}
