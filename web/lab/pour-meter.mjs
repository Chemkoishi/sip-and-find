export const HOLD_RATE_ML_PER_SECOND=32;

// The display and stored result use the same hundredth-mL precision for
// hand pours. Rounding down also leaves the glass within its capacity.
export function wholeHundredths(ml) {
  return Math.floor(Math.max(0,ml)*100+1e-8)/100;
}

const tau=2*Math.PI;
const pressCycleMs=960;
// The integral of a periodic positive flow. There is still a slow trickle
// between presses. Each full stroke delivers exactly one cycle's volume.
export function squeezeStroke(elapsed,cycleMs){
  const t=Math.max(0,elapsed)/cycleMs,phase=t-Math.floor(t);
  const closing=phase<.62?phase/.62:(1-phase)/.38;
  return {closure:closing*closing*(3-2*closing),flow:1-.93*Math.cos(tau*phase),
    volume:t-.93*Math.sin(tau*phase)/tau};
}

export function createPourMeter(startedAt,remainingMl,targetMl=null,press=false) {
  if(!Number.isFinite(startedAt)||!Number.isFinite(remainingMl)||remainingMl<=0)return null;
  const fixed=targetMl!==null;
  if(fixed && (!Number.isFinite(targetMl)||targetMl<=0||targetMl>remainingMl+1e-8))return null;
  const limit=fixed?targetMl:wholeHundredths(remainingMl);
  if(limit<=0)return null;
  if(press){
    const strokes=fixed?Math.min(3,Math.ceil(limit/30)):Math.ceil(limit*1000/(HOLD_RATE_ML_PER_SECOND*pressCycleMs));
    return {startedAt,limit,fixed,strokeMs:pressCycleMs,duration:strokes*pressCycleMs,
      mlPerStroke:fixed?limit/strokes:HOLD_RATE_ML_PER_SECOND*pressCycleMs/1000};
  }
  const duration=fixed?Math.min(3200,Math.max(680,limit*23)):limit/HOLD_RATE_ML_PER_SECOND*1000;
  return {startedAt,duration,limit,fixed};
}

export function readPour(meter,now) {
  const elapsed=Math.max(0,now-meter.startedAt);
  if(meter.strokeMs){
    const value=squeezeStroke(elapsed,meter.strokeMs).volume*meter.mlPerStroke;
    const done=elapsed>=meter.duration||value>=meter.limit;
    return {ml:done?meter.limit:meter.fixed?value:wholeHundredths(value),done};
  }
  const done=elapsed>=meter.duration;
  const ml=done?meter.limit:meter.limit*elapsed/meter.duration;
  return {ml:meter.fixed?ml:wholeHundredths(ml),done};
}
