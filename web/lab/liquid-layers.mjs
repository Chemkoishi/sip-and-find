export const MAX_LIQUID_LAYERS=8;
export const paints=[
  [184,218,202],[231,236,219],[231,171,75],[178,103,67],[239,116,81],
  [220,79,105],[159,111,179],[86,175,217],[126,178,92],[110,67,56],
  [244,218,166],[218,184,127],[244,231,207],[235,160,62],[166,97,57]
];

const isLiquid=effect=>effect?.phase==='liquid'&&effect.visibleMl>0;
const toLayer=effect=>({ml:effect.visibleMl,density:effect.density??1,
  optics:effect.look?.optics??opticForColor(paints[effect.color]??paints[0])});

export function mixedLayer(layers) {
  let ml=0, density=0, haze=0;
  const absorption=[0,0,0],scatter=[0,0,0];
  for(const layer of layers){
    ml+=layer.ml;
    density+=layer.density*layer.ml;
    haze+=layer.optics.haze*layer.ml;
    for(let channel=0;channel<3;channel++){
      absorption[channel]+=layer.optics.absorption[channel]*layer.ml;
      scatter[channel]+=layer.optics.scatter[channel]*layer.ml;
    }
  }
  return ml>0?{ml,density:density/ml,optics:{
    absorption:absorption.map(depth=>depth/ml),scatter:scatter.map(light=>light/ml),haze:haze/ml
  }}:null;
}

function boundedLayers(layers,limit) {
  const result=[...layers].sort((a,b)=>b.density-a.density);
  while(result.length>limit){
    let best=0;
    for(let index=1;index<result.length-1;index++){
      if(result[index].ml+result[index+1].ml < result[best].ml+result[best+1].ml)best=index;
    }
    result.splice(best,2,mixedLayer([result[best],result[best+1]]));
  }
  return result;
}

// A stirring checkpoint describes the homogeneous portion of the cup.
// Later pours form new layers. Opening the view again or undoing a pour
// only needs the bounded list of original doses and this checkpoint.
export function liquidLayers(effects,mixedThrough=0) {
  const blended=[];
  const untouched=[];
  for(const [index,effect] of effects.entries()){
    if(!isLiquid(effect))continue;
    (index<mixedThrough?blended:untouched).push(toLayer(effect));
  }
  const base=mixedLayer(blended);
  if(base)untouched.unshift(base);
  return boundedLayers(untouched,MAX_LIQUID_LAYERS);
}

export function layersWithStream(layers,effect) {
  const stream={...toLayer(effect),ml:0};
  const committed=boundedLayers(layers,MAX_LIQUID_LAYERS-1);
  let index=committed.findIndex(layer=>layer.density<stream.density);
  if(index<0)index=committed.length;
  committed.splice(index,0,stream);
  return {layers:committed,stream};
}
import {opticForColor} from './optics.mjs';
