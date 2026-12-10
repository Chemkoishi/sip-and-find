import {iceHalfHeight,iceHalfWidth,iceShapeById,HALF_UNITS_PER_MM,MAX_ICE_BODIES} from './ice-shapes.mjs';

export const ICE_SUBMERGED_FRACTION=0.916;

export function iceVolumeMl(shape,width,height){
  const side=width/HALF_UNITS_PER_MM,length=height/HALF_UNITS_PER_MM;
  const shapeFactor=shape.id==='sphere'?Math.PI/6:shape.id==='crushed'?0.58:0.94;
  return side*side*length*shapeFactor/1000;
}

export function submergedIceFraction(shape,center,extent,surface){
  const height=Math.max(0,Math.min(1,(center+extent-surface)/(2*extent)));
  return shape.id==='sphere'?height*height*(3-2*height):height;
}

// Ice that floats displaces its weight in liquid. The submerged fraction is
// estimated for a water-like drink. The working fill line leaves headroom.
export function liquidCapacity(glass,effects){
  let bodies=0,excluded=0;
  for(const effect of effects){
    if(effect?.phase!=='ice')continue;
    const shape=iceShapeById(effect.iceShape);
    const amount=Math.min(MAX_ICE_BODIES-bodies,Math.max(1,Math.round(effect.size)));
    const width=iceHalfWidth(shape,glass,1);
    const height=iceHalfHeight(shape,glass,width);
    excluded+=amount*iceVolumeMl(shape,width,height)*ICE_SUBMERGED_FRACTION;
    bodies+=amount;
    if(bodies===MAX_ICE_BODIES)break;
  }
  return Math.max(0,glass.capacity-excluded);
}
