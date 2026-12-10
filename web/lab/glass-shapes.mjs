export const STAGE={width:360,height:252,center:180};
export const DEFAULT_GLASS='highball';

// Capacities are the working fill lines for representative glasses. Their
// interior profiles drive both the projected walls and the volume scale.
const shapes=[
  {id:'highball',name:'高球杯',capacity:360,profile:[[37,82],[68,79],[207,63],[222,60]],facets:12,preferredIce:'spear'},
  {id:'rocks',name:'古典杯',capacity:300,profile:[[85,92],[107,90],[204,76],[222,69]],facets:8},
  {id:'martini',name:'马天尼杯',capacity:180,profile:[[54,102],[92,71],[137,34],[158,13]],stand:[224,47],preferredIce:'small'},
  {id:'coupe',name:'碟形杯',capacity:210,profile:[[68,96],[93,89],[120,69],[140,46],[153,18]],stand:[224,46],preferredIce:'small'},
  {id:'flute',name:'香槟笛形杯',capacity:220,profile:[[34,40],[74,44],[121,43],[154,32],[174,14]],stand:[224,37],preferredIce:'small'},
  {id:'collins',name:'柯林斯杯',capacity:320,profile:[[28,57],[70,55],[207,51],[222,48]],preferredIce:'spear'},
  {id:'wine',name:'葡萄酒杯',capacity:420,profile:[[48,61],[70,71],[106,80],[134,71],[160,41],[175,11]],stand:[224,49]},
  {id:'hurricane',name:'飓风杯',capacity:470,profile:[[29,74],[59,59],[89,56],[122,68],[151,72],[178,55],[199,15]],stand:[224,41],preferredIce:'crushed'},
  {id:'mule-mug',name:'铜杯',capacity:440,profile:[[69,66],[85,71],[129,78],[168,73],[203,62],[222,52]],finish:'copper'},
  {id:'tiki',name:'提基杯',capacity:450,profile:[[49,69],[75,70],[116,60],[167,59],[208,68],[222,64]],facets:10,finish:'ceramic',preferredIce:'small'},
  {id:'shot',name:'烈酒杯',capacity:65,profile:[[131,47],[149,44],[209,34],[222,30]],facets:10,preferredIce:'small'},
  {id:'margarita',name:'玛格丽特杯',capacity:310,profile:[[71,99],[94,80],[115,50],[121,34],[136,36],[154,30],[170,12]],stand:[224,50],preferredIce:'crushed'},
  {id:'snifter',name:'白兰地杯',capacity:340,profile:[[70,47],[94,68],[130,85],[155,80],[178,53],[193,14]],stand:[224,43]}
];

const resolution=128;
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

// Integrate r² exactly over a tapered segment. The factor π cancels when
// converting the profile volume to its calibrated capacity in millilitres.
function frustum(height,lower,upper){
  return height*(lower*lower+lower*upper+upper*upper)/3;
}

function makeBands(glass){
  const cuts=[glass.fillTop,...glass.profile.map(([y])=>y).filter(y=>y>glass.fillTop)].reverse();
  const bands=[];
  let cumulative=0;
  for(let i=1;i<cuts.length;i++){
    const bottom=cuts[i-1],top=cuts[i],lower=glassRadius(glass,bottom),upper=glassRadius(glass,top);
    bands.push({top,bottom,lower,slope:(upper-lower)/(bottom-top),cumulative});
    cumulative+=frustum(bottom-top,lower,upper);
  }
  return {bands,mlPerUnit:glass.capacity/cumulative};
}

export function volumeAtLevel(glass,y){
  if(y>=glass.floor)return 0;
  if(y<=glass.fillTop)return glass.capacity;
  const band=glass.bands.find(item=>y>=item.top);
  const height=band.bottom-y;
  const upper=band.lower+height*band.slope;
  return (band.cumulative+frustum(height,band.lower,upper))*glass.mlPerUnit;
}

function makeLevels(glass){
  const levels=new Float32Array(resolution+1);
  levels[0]=glass.floor;
  levels[resolution]=glass.fillTop;
  for(let i=1;i<resolution;i++){
    const target=glass.capacity*i/resolution;
    let top=glass.fillTop,bottom=glass.floor;
    for(let pass=0;pass<17;pass++){
      const y=(top+bottom)/2;
      if(volumeAtLevel(glass,y)>target)top=y;else bottom=y;
    }
    levels[i]=(top+bottom)/2;
  }
  return levels;
}

function withLevels(shape){
  const glass={...shape,rim:shape.profile[0][0],floor:shape.profile.at(-1)[0],
    topHalf:shape.profile[0][1],bottomHalf:shape.profile.at(-1)[1],fillTop:shape.profile[0][0]+8,
    maxHalf:Math.max(...shape.profile.map(([,radius])=>radius))};
  Object.assign(glass,makeBands(glass));
  return {...glass,levels:makeLevels(glass)};
}

export const glasses=shapes.map(withLevels);
export const toolGlasses={
  stir:withLevels({id:'mixing-glass',name:'搅拌杯',capacity:640,profile:[[65,71],[92,68],[210,65],[222,62]],facets:10}),
  shake:withLevels({id:'shaker',name:'摇酒壶',capacity:800,profile:[[59,56],[80,57],[198,51],[222,48]]})
};
const byId=new Map(glasses.map(glass=>[glass.id,glass]));
export const glassById=id=>byId.get(id)??byId.get(DEFAULT_GLASS);
export const isServingGlass=id=>byId.has(id);

export function liquidLevel(glass,volume){
  const index=clamp(volume/glass.capacity,0,1)*resolution;
  const lower=Math.floor(index);
  if(lower>=resolution)return glass.levels[resolution];
  return glass.levels[lower]+(glass.levels[lower+1]-glass.levels[lower])*(index-lower);
}

export function glassHasRoom(glass,milliliters){
  return milliliters<=glass.capacity+1e-8;
}
