import {GLASS_CAPACITY} from './physics.mjs';
import {measureUnits} from './scoring.mjs';

export const allUnitsForDisplay=Object.entries(measureUnits)
  .filter(([id])=>id!=='liter').map(([id,unit])=>({id,label:unit.label}));

export function doseLimit(unit,capacity=GLASS_CAPACITY) {
  const measure=measureUnits[unit];
  if(!measure)return 0;
  return measure.kind==='ml'?Math.floor(1000*capacity/measure.factor)/1000:measure.kind==='g'?500:99;
}
