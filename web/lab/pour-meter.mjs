export const HOLD_RATE_ML_PER_SECOND=32;

// The display and stored result use the same hundredth-mL precision for
// hand pours. Rounding down also leaves the glass within its capacity.
export function wholeHundredths(ml) {
  return Math.floor(Math.max(0,ml)*100+1e-8)/100;
}

export function createPourMeter(startedAt,remainingMl,targetMl=null) {
  if(!Number.isFinite(startedAt)||!Number.isFinite(remainingMl)||remainingMl<=0)return null;
  const fixed=targetMl!==null;
  if(fixed && (!Number.isFinite(targetMl)||targetMl<=0||targetMl>remainingMl+1e-8))return null;
  const limit=fixed?targetMl:wholeHundredths(remainingMl);
  if(limit<=0)return null;
  const duration=fixed?Math.min(3200,Math.max(420,limit*23)):limit/HOLD_RATE_ML_PER_SECOND*1000;
  return {startedAt,duration,limit,fixed};
}

export function readPour(meter,now) {
  const elapsed=Math.max(0,now-meter.startedAt);
  const done=elapsed>=meter.duration;
  const ml=done?meter.limit:meter.limit*elapsed/meter.duration;
  return {ml:meter.fixed?ml:wholeHundredths(ml),done};
}
