import {glassRadius} from './glass-shapes.mjs';

export const DEFAULT_ICE='cube';
export const MAX_ICE_BODIES=16;

// The rocks glass is drawn with 184 units across an approximately 86 mm opening.
export const HALF_UNITS_PER_MM=1.07;

export const iceShapes=[
  {id:'cube',name:'方冰',widthMm:55,lengthMm:55,pieceMl:150,piecesPerPortion:1,quantity:1,unit:'cube',variation:0},
  {id:'sphere',name:'冰球',widthMm:60,lengthMm:60,pieceMl:113,piecesPerPortion:1,quantity:1,unit:'piece',variation:0},
  {id:'spear',name:'长条冰',widthMm:30,lengthMm:113,pieceMl:100,piecesPerPortion:1,quantity:1,unit:'cube',variation:0},
  {id:'crushed',name:'碎冰',widthMm:9,lengthMm:10,pieceMl:3,piecesPerPortion:7,quantity:1,unit:'serving',variation:0.32},
  {id:'small',name:'小冰块',widthMm:20,lengthMm:20,pieceMl:8,piecesPerPortion:3,quantity:3,unit:'cube',variation:0.1}
].map((shape,code)=>({
  ...shape,code,aspect:shape.lengthMm/shape.widthMm,
  footprint:shape.id==='sphere'||shape.id==='crushed'?1:Math.SQRT2
}));

const byId=new Map(iceShapes.map(shape=>[shape.id,shape]));
export const iceShapeById=id=>byId.get(id)??iceShapes[0];
export const iceShapeByCode=code=>iceShapes[code]??iceShapes[0];

export function iceHalfWidth(shape,glass,random){
  const nominal=HALF_UNITS_PER_MM*shape.widthMm*(1+(random-0.5)*shape.variation);
  const mouth=glass.id==='shaker'?glass.bottomHalf-3:glass.topHalf;
  // Serving ice should reach the lower part of a tumbler through its taper.
  const servingIce=shape.id==='cube'||shape.id==='sphere';
  const seat=servingIce&&!glass.stand&&glass.id!=='shaker'
    ?glassRadius(glass,glass.floor-6):mouth;
  const fitWidth=(Math.min(mouth,seat)-2)/shape.footprint;
  const fitHeight=shape.id==='spear'?Infinity:(glass.floor-glass.rim-6)/(2*shape.aspect);
  const width=Math.min(nominal,fitWidth,fitHeight);
  if(!servingIce||!glass.stand)return width;

  // A flared rim can hide a narrow bowl. Fit large serving ice low enough
  // to sit in the bowl instead of wedging with most of its body in the air.
  let low=0,high=width;
  for(let pass=0;pass<9;pass++){
    const size=(low+high)/2,height=iceHalfHeight(shape,glass,size);
    const center=glass.rim+height*.9;
    const sphere=shape.id==='sphere';
    const footprint=size*shape.footprint;
    const lower=glassRadius(glass,center+height*(sphere?0.6:0.86));
    if(footprint+1<=glassRadius(glass,center)&&footprint*(sphere?0.8:1)+1<=lower)low=size;
    else high=size;
  }
  return low;
}

export function iceHalfHeight(shape,glass,width){
  return Math.min(width*shape.aspect,(glass.floor-glass.rim-6)/2);
}

export function glassHasRoomForIce(glass,effects){
  const rows=[];
  const room=glass.topHalf-2;
  const depth=(glass.floor-glass.rim+6)/2;
  let totalHeight=0;
  // Small pieces can settle in gaps. Reserve whole rows for serving ice and
  // spears, whose footprints may exceed the available cross-section together.
  for(const effect of effects){
    if(effect?.phase!=='ice')continue;
    const shape=iceShapeById(effect.iceShape);
    if(shape.widthMm<30)continue;
    const width=iceHalfWidth(shape,glass,0.5);
    const footprint=width*shape.footprint;
    const height=iceHalfHeight(shape,glass,width);
    for(let piece=0;piece<Math.max(1,Math.round(effect.size));piece++){
      const row=rows.find(candidate=>candidate.width+footprint<=room+0.001);
      if(!row){
        totalHeight+=height;
        rows.push({width:footprint,height});
      }else{
        row.width+=footprint;
        totalHeight+=Math.max(0,height-row.height);
        row.height=Math.max(row.height,height);
      }
      if(totalHeight>depth)return false;
    }
  }
  return true;
}
