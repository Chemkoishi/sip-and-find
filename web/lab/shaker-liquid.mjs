import {STAGE,toolGlasses} from './glass-shapes.mjs';

const {rim,floor,bottomHalf}=toolGlasses.shake;
export const shakerChamber={left:STAGE.center-bottomHalf+3,right:STAGE.center+bottomHalf-3,top:rim+2,bottom:floor-2};
const {left,right,top,bottom}=shakerChamber;
const corners=[[left,top],[right,top],[right,bottom],[left,bottom]];

export function shakerPlane(fill,angle){
  const x=Math.sin(angle),y=Math.cos(angle);
  const width=Math.abs(x)*(right-left),height=Math.abs(y)*(bottom-top);
  const long=Math.max(width,height),short=Math.min(width,height);
  const extent=long+short;
  const end=x*(left+right)/2+y*(top+bottom)/2+extent/2;
  const fraction=Math.max(0,Math.min(1,fill));
  // A corner fills triangularly, then the slice fills at constant width.
  // Invert that area for a constant amount of liquid even against the lid.
  const cornerFraction=short/(2*long);
  const depth=fraction<cornerFraction?Math.sqrt(2*long*short*fraction)
    :fraction>1-cornerFraction?extent-Math.sqrt(2*long*short*(1-fraction))
    :short/2+long*fraction;
  return {x,y,end,level:end-depth};
}

function clip(points,plane,sign){
  const result=[];
  let before=points.at(-1);
  if(!before)return result;
  let beforeSide=sign*(before[0]*plane.x+before[1]*plane.y-plane.level);
  for(const point of points){
    const side=sign*(point[0]*plane.x+point[1]*plane.y-plane.level);
    if((side>=0)!==(beforeSide>=0)){
      const ratio=beforeSide/(beforeSide-side);
      result.push([before[0]+(point[0]-before[0])*ratio,before[1]+(point[1]-before[1])*ratio]);
    }
    if(side>=0)result.push(point);
    before=point;
    beforeSide=side;
  }
  return result;
}

export function shakerBand(lower,upper,angle){
  const surface=shakerPlane(upper,angle);
  const region=clip(corners,surface,1);
  return lower>0?clip(region,shakerPlane(lower,angle),-1):region;
}
