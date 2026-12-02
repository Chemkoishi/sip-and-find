export const STAGE={width:360,height:252,center:180};
export const DEFAULT_GLASS='highball';

// Capacities are the playable fill limits. The radius profiles are shared by
// the level gauge, particle walls and projected glass geometry.
const shapes=[
  {id:'highball',name:'高球杯',capacity:500,profile:[[37,82],[68,79],[207,63],[222,60]],facets:12},
  {id:'rocks',name:'古典杯',capacity:300,profile:[[85,92],[107,90],[204,76],[222,69]],facets:8},
  {id:'martini',name:'马天尼杯',capacity:180,profile:[[54,102],[92,71],[137,34],[158,13]],stand:[224,47]},
  {id:'coupe',name:'碟形杯',capacity:210,profile:[[68,96],[93,89],[120,69],[140,46],[153,18]],stand:[224,46]},
  {id:'flute',name:'香槟笛形杯',capacity:220,profile:[[34,40],[74,44],[121,43],[154,32],[174,14]],stand:[224,37]}
];

const resolution=128;
const slices=72;
const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));

export function glassRadius(glass,y){
  const profile=glass.profile;
  if(y<=profile[0][0])return profile[0][1];
  for(let i=1;i<profile.length;i++){
    const [toY,toRadius]=profile[i];
    if(y>toY)continue;
    const [fromY,fromRadius]=profile[i-1];
    return fromRadius+(toRadius-fromRadius)*(y-fromY)/(toY-fromY);
  }
  return profile.at(-1)[1];
}

function makeLevels(glass){
  const bottom=glass.floor-3,top=glass.rim+10,step=(bottom-top)/slices;
  const cumulative=new Float64Array(slices+1);
  for(let i=1;i<=slices;i++){
    const from=glassRadius(glass,bottom-(i-1)*step),to=glassRadius(glass,bottom-i*step);
    cumulative[i]=cumulative[i-1]+step*(from*from+from*to+to*to)/3;
  }
  const levels=new Float32Array(resolution+1);
  levels[0]=bottom;
  let slice=1;
  for(let i=1;i<=resolution;i++){
    const volume=cumulative[slices]*i/resolution;
    while(slice<slices&&cumulative[slice]<volume)slice++;
    const fraction=(volume-cumulative[slice-1])/(cumulative[slice]-cumulative[slice-1]);
    levels[i]=bottom-(slice-1+fraction)*step;
  }
  return levels;
}

function withLevels(shape){
  const glass={...shape,rim:shape.profile[0][0],floor:shape.profile.at(-1)[0],
    topHalf:shape.profile[0][1],bottomHalf:shape.profile.at(-1)[1]};
  return {...glass,levels:makeLevels(glass)};
}

export const glasses=shapes.map(withLevels);
export const toolGlasses={
  stir:withLevels({id:'mixing-glass',name:'搅拌杯',capacity:640,profile:[[65,71],[92,68],[210,65],[222,62]],facets:10}),
  shake:withLevels({id:'shaker',name:'摇酒壶',capacity:800,profile:[[59,56],[80,57],[198,51],[222,48]]})
};
const byId=new Map(glasses.map(glass=>[glass.id,glass]));
export const glassById=id=>byId.get(id)??byId.get(DEFAULT_GLASS);

export function liquidLevel(glass,volume){
  const index=clamp(volume/glass.capacity,0,1)*resolution;
  const lower=Math.floor(index);
  if(lower>=resolution)return glass.levels[resolution];
  return glass.levels[lower]+(glass.levels[lower+1]-glass.levels[lower])*(index-lower);
}

export function glassHasRoom(glass,milliliters){
  return milliliters<=glass.capacity+1e-8;
}
