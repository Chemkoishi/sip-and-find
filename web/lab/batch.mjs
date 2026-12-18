import {inventoryType} from '../core/catalog.mjs';
import {visualDose} from './ingredients.mjs';
import {liquidCapacity} from './liquid-volume.mjs';

// A batch has one ledger in total doses and one representative serving in
// the physics engine. Ice is added per glass and is never split into fractions.
export function perGlass(effect,count){
  if(count===1||effect.phase!=='liquid')return effect;
  return {...effect,milliliters:effect.milliliters/count,visibleMl:effect.visibleMl/count,size:effect.size/count};
}

export function planBatch(rows,index,glass,contents,multiplier,count=1){
  let total=0,remaining=0,partial=false;
  for(const row of rows){
    const item=index.get(inventoryType(row.addedId??row.id));
    const m=row.measure;
    if(!item||!m||m.kind!=='ml'){partial=true;continue;}
    const effect=visualDose({unit:'ml',quantity:m.low},item);
    if(effect.phase!=='liquid')continue;
    total+=effect.visibleMl;
    remaining+=Math.max(0,m.low-(m.reading??0));
  }
  const capacity=liquidCapacity(glass,contents.effects);
  const projected=Math.max(total,contents.visibleMl*count+remaining);
  const minimum=capacity>0?Math.max(1,Math.ceil((projected-1e-8)/capacity)):Infinity;
  const preferred=multiplier>1?Math.ceil(multiplier):1;
  // Keep a complete serving together when possible.
  const suggested=Math.ceil(minimum/preferred)*preferred;
  return {total,capacity,minimum,suggested,partial,overflow:minimum>count};
}
