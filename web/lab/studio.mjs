import {STAGE} from './glass-shapes.mjs';
import {VESSEL_FRAME} from './glass-view.mjs';

export const SHOWCASE_MS=940;
export const CUP_ARRIVAL_MS=310;

const clamp=value=>Math.min(1,Math.max(0,value));
const smooth=value=>value*value*(3-2*value);
const neutral={kind:'idle',active:false,glow:0,sweep:null,opacity:1,lift:0};
const restingLight={...neutral,kind:'lit',glow:0.68};

export function stageLook(cue,time,reduced=false){
  if(!cue)return neutral;
  const arrival=cue.kind==='arrival';
  const duration=arrival?CUP_ARRIVAL_MS:SHOWCASE_MS;
  const progress=reduced||cue.settled?1:clamp((time-cue.start)/duration);
  if(progress===1)return arrival?neutral:restingLight;
  if(arrival){
    const ease=1-(1-progress)**3;
    return {...neutral,kind:'arrival',active:true,opacity:0.38+0.62*ease,lift:-7*(1-ease)};
  }
  const glow=progress<0.37?0.96*smooth(progress/0.37):0.96-0.28*smooth((progress-0.37)/0.63);
  const across=(progress-0.20)/0.64;
  return {...restingLight,kind:'showcase',active:true,glow,sweep:across>0&&across<1?smooth(across):null};
}

const warm=(alpha)=>'rgba(255,198,125,'+alpha+')';
const softWhite=(alpha)=>'rgba(255,239,207,'+alpha+')';

export function drawStudioAmbience(ctx,view,look){
  if(look.glow<=0)return;
  const light=look.glow;
  const {center,width,height}=STAGE;
  const base=view.glass.stand?.[0]??view.glass.floor;
  const floor=VESSEL_FRAME.y+VESSEL_FRAME.scale*view.height(base);
  const chamber=ctx.createRadialGradient(center+12,floor-53,32,center+8,floor-55,198);
  chamber.addColorStop(0,'rgba(22,11,16,0)');
  chamber.addColorStop(0.61,'rgba(22,11,16,'+light*0.12+')');
  chamber.addColorStop(1,'rgba(22,11,16,'+light*0.42+')');
  ctx.fillStyle=chamber;ctx.fillRect(0,0,width,height);

  // A soft pool behind the glass, with the direction picked out above it.
  const halo=ctx.createRadialGradient(center+7,floor-45,3,center+7,floor-45,124);
  halo.addColorStop(0,warm(light*0.40));halo.addColorStop(0.54,warm(light*0.17));halo.addColorStop(1,warm(0));
  ctx.fillStyle=halo;ctx.fillRect(0,0,width,height);
  const beam=ctx.createLinearGradient(center+91,-12,center-5,floor);
  beam.addColorStop(0,softWhite(light*0.23));beam.addColorStop(0.47,warm(light*0.13));beam.addColorStop(1,warm(0));
  ctx.beginPath();ctx.moveTo(center+73,-4);ctx.lineTo(center+105,-4);
  ctx.quadraticCurveTo(center+98,floor*0.46,center+64,floor+7);
  ctx.quadraticCurveTo(center-1,floor+26,center-71,floor+7);ctx.closePath();
  ctx.fillStyle=beam;ctx.fill();
}

export function drawStudioReflection(ctx,view,look){
  if(look.glow<=0)return;
  const {center,height}=STAGE;
  const half=view.glass.topHalf;
  const edge=ctx.createLinearGradient(center-half,0,center+half,0);
  edge.addColorStop(0,softWhite(look.glow*0.23));edge.addColorStop(0.23,warm(0));
  edge.addColorStop(0.72,warm(0));edge.addColorStop(1,warm(look.glow*0.37));
  ctx.fillStyle=edge;ctx.fillRect(center-half-2,0,half*2+4,height);
  if(look.sweep===null)return;
  const x=center+(look.sweep*2-1)*(half+28);
  const fade=Math.sin(look.sweep*Math.PI)*look.glow;
  const trace=ctx.createLinearGradient(x-20,0,x+23,0);
  trace.addColorStop(0,softWhite(0));
  trace.addColorStop(0.42,softWhite(fade*0.19));
  trace.addColorStop(0.53,softWhite(fade*0.47));
  trace.addColorStop(1,softWhite(0));
  ctx.fillStyle=trace;ctx.fillRect(x-20,0,43,height);
}
