import {opticForColor} from './optics.mjs';

export const MAX_LIQUID_LAYERS=8;
export const paints=[
  [184,218,202],[231,236,219],[231,171,75],[178,103,67],[239,116,81],
  [220,79,105],[159,111,179],[86,175,217],[126,178,92],[110,67,56],
  [244,218,166],[218,184,127],[244,231,207],[235,160,62],[166,97,57]
];

const isLiquid=effect=>effect?.phase==='liquid'&&effect.visibleMl>0;
const toLayer=effect=>({ml:effect.visibleMl,density:effect.density??1,
  optics:effect.look?.optics??opticForColor(paints[effect.color]??paints[0])});
const layerTolerance=1e-9;

function sameLiquid(first,second){
  if(!first||Math.abs(first.density-second.density)>layerTolerance)return false;
  const a=first.optics,b=second.optics;
  return a===b||(Math.abs(a.haze-b.haze)<=layerTolerance&&a.absorption.every((value,index)=>
    Math.abs(value-b.absorption[index])<=layerTolerance&&Math.abs(a.scatter[index]-b.scatter[index])<=layerTolerance));
}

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
  const result=[];
  for(const layer of [...layers].sort((a,b)=>b.density-a.density)){
    const previous=result.at(-1);
    if(sameLiquid(previous,layer))result[result.length-1]={...previous,ml:previous.ml+layer.ml};
    else result.push(layer);
  }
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
  const lighterThanStream=layer=>layer.density<stream.density-layerTolerance;
  let committed=boundedLayers(layers,MAX_LIQUID_LAYERS);
  let index=committed.findIndex(lighterThanStream);
  if(index<0)index=committed.length;
  const previous=committed[index-1];
  if(sameLiquid(previous,stream)){
    stream.ml=previous.ml;
    committed[index-1]=stream;
    return {layers:committed,stream,baselineMl:previous.ml};
  }
  if(committed.length===MAX_LIQUID_LAYERS){
    committed=boundedLayers(committed,MAX_LIQUID_LAYERS-1);
    index=committed.findIndex(lighterThanStream);
    if(index<0)index=committed.length;
  }
  committed.splice(index,0,stream);
  return {layers:committed,stream,baselineMl:0};
}

// Layers are ordered from the bottom. The source retains its lower volume
// while lighter liquid at the top moves into the receiving vessel first.
export function splitLayersAtVolume(layers,remainingMl){
  const source=[],receiver=[];
  let remaining=Math.max(0,remainingMl);
  for(const layer of layers){
    const kept=Math.min(remaining,layer.ml),moved=layer.ml-kept;
    if(kept>0)source.push(kept===layer.ml?layer:{...layer,ml:kept});
    if(moved>0)receiver.push(moved===layer.ml?layer:{...layer,ml:moved});
    remaining-=kept;
  }
  return {source,receiver,outlet:source.at(-1)??receiver[0]};
}
