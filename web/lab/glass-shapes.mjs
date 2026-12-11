export const STAGE={width:360,height:252,center:180};
export const DEFAULT_GLASS='highball';

// Capacities are the working fill lines for representative glasses. Their
// interior profiles drive both the projected walls and the volume scale.
const shapes=[
  {id:'highball',name:'高球杯',capacity:360,profile:[[17,55],[184,54],[205,51],[214,46]],wall:2.1,base:[224,50],preferredIce:'spear'},
  {id:'rocks',name:'古典杯',capacity:300,profile:[[65,84],[184,83],[204,81],[213,75]],wall:3,base:[224,78]},
  {id:'martini',name:'马天尼杯',capacity:180,profile:[[28,65],[33,62],[74,32],[106,9],[114,4]],wall:2,stand:[224,43],preferredIce:'small'},
  {id:'coupe',name:'碟形杯',capacity:210,profile:[[44,66],[58,63],[75,54],[91,39],[101,22],[106,8]],rounded:true,wall:2.2,stand:[224,42],preferredIce:'small'},
  {id:'flute',name:'香槟笛形杯',capacity:220,profile:[[14,25],[37,26],[76,29],[110,28],[130,22],[143,8]],rounded:true,wall:1.8,stand:[224,34],preferredIce:'small'},
  {id:'collins',name:'柯林斯杯',capacity:320,profile:[[8,48],[188,47],[208,46],[216,42]],wall:2,base:[224,44],preferredIce:'spear'},
  {id:'wine',name:'葡萄酒杯',capacity:420,profile:[[23,41],[43,49],[79,60],[103,62],[125,54],[141,32],[150,8]],rounded:true,wall:1.9,stand:[224,43]},
  {id:'hurricane',name:'飓风杯',capacity:470,profile:[[18,57],[34,50],[69,43],[94,42],[117,49],[143,62],[163,61],[185,42],[200,10]],rounded:true,wall:2.2,stand:[224,41],preferredIce:'crushed'},
  {id:'mule-mug',name:'铜杯',capacity:440,profile:[[79,61],[98,68],[129,75],[158,76],[188,67],[214,53]],rounded:true,wall:2.6,base:[224,55],finish:'copper'},
  {id:'tiki',name:'提基杯',capacity:450,profile:[[41,56],[56,57],[103,55],[171,52],[205,50],[214,47]],rounded:true,wall:4,base:[224,50],facets:10,finish:'ceramic',preferredIce:'small'},
  {id:'shot',name:'烈酒杯',capacity:65,profile:[[140,36],[184,32],[201,30],[211,25]],wall:2.6,base:[224,28],preferredIce:'small'},
  {id:'margarita',name:'玛格丽特杯',capacity:310,profile:[[47,71],[53,67],[65,55],[77,39],[83,23],[91,20],[109,23],[132,18],[144,7]],rounded:true,wall:2.4,stand:[224,45],preferredIce:'crushed'},
  {id:'snifter',name:'白兰地杯',capacity:340,profile:[[59,37],[79,45],[111,61],[143,67],[165,59],[183,35],[193,8]],rounded:true,wall:2.1,stand:[224,44]}
];

const resolution=128;
const clamp=(value,low,high)=>Math.min(high,Math.max(low,value));

export function glassRadius(glass,y,profile=glass.profile){
  if(y<=profile[0][0])return profile[0][1];
  for(let i=1;i<profile.length;i++){
    const [toY,toRadius]=profile[i];
    if(y>toY)continue;
    const [fromY,fromRadius]=profile[i-1];
    return fromRadius+(toRadius-fromRadius)*(y-fromY)/(toY-fromY);
  }
  return profile.at(-1)[1];
}

// Sample the rounded bowls once. Drawing and volume integration use these
// same points so the liquid follows the visible curve of the walls.
function roundedProfile(points){
  const slopes=points.slice(1).map(([y,r],i)=>(r-points[i][1])/(y-points[i][0]));
  const tangent=i=>{
    if(i===0)return slopes[0];
    if(i===points.length-1)return slopes.at(-1);
    const before=slopes[i-1],after=slopes[i];
    return before*after>0?2*before*after/(before+after):0;
  };
  const profile=[points[0]];
  for(let i=1;i<points.length;i++){
    const [top,from]=points[i-1],[bottom,to]=points[i];
    const depth=bottom-top,steps=Math.ceil(depth/7);
    const start=tangent(i-1),end=tangent(i);
    for(let sample=1;sample<=steps;sample++){
      const t=sample/steps;
      const radius=from+(to-from)*t*t*(3-2*t)+depth*t*(1-t)*(start*(1-t)-end*t);
      profile.push([top+t*depth,clamp(radius,Math.min(from,to),Math.max(from,to))]);
    }
  }
  return profile;
}

function outsideProfile(glass){
  if(!glass.wall)return glass.profile;
  const shell=glass.profile.map(([y,radius])=>[y,radius+glass.wall]);
  if(glass.base){
    const [bottom,radius]=glass.base;
    shell.push([bottom-3,radius+1],[bottom,radius-1.5]);
  }else{
    shell.push([glass.floor+2.6,glass.bottomHalf+glass.wall-1.2]);
  }
  return shell;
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
  const profile=shape.rounded?roundedProfile(shape.profile):shape.profile;
  const glass={...shape,profile,rim:profile[0][0],floor:profile.at(-1)[0],
    topHalf:profile[0][1],bottomHalf:profile.at(-1)[1],fillTop:profile[0][0]+8,
    maxHalf:Math.max(...profile.map(([,radius])=>radius))};
  Object.assign(glass,makeBands(glass));
  const shellProfile=outsideProfile(glass),[shellFloor,shellBottomHalf]=shellProfile.at(-1);
  const shellMaxHalf=Math.max(...shellProfile.map(([,radius])=>radius));
  // Invert the same cavity calibration to turn real ice dimensions in mm
  // into stage half-widths and back into their displaced volume in mL.
  const halfUnitsPerMm=Math.cbrt(Math.PI/(1000*glass.mlPerUnit))/2;
  const contact=glass.stand??[shellFloor,shellBottomHalf];
  return {...glass,shellProfile,shellFloor,shellMaxHalf,contact,halfUnitsPerMm,levels:makeLevels(glass)};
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
