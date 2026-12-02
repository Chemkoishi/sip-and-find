import {SCENE} from './physics.mjs';

const tint=(color,alpha)=>'rgba('+color.join(',')+','+alpha+')';

export function drawBubbles(ctx,air,cup,view){
  for(let index=0;index<air.count;index++){
    const x=air.x[index],age=air.age[index];
    const seed=(air.speed[index]*0.137)%1;
    if(air.phase[index]===1){
      const radius=air.radius[index]+age*13;
      const point=view.particle(x,cup.surface(x),seed,radius);
      ctx.beginPath();
      ctx.ellipse(point.x,point.y,radius,radius*(0.17+Math.abs(view.tilt)*0.56),0,0,Math.PI*2);
      ctx.strokeStyle='rgba(255,248,223,'+((1-age/0.2)*0.50)+')';
      ctx.lineWidth=0.7;ctx.stroke();
      continue;
    }
    const y=air.y[index];
    const radius=air.radius[index]*(1+Math.min(0.66,age*0.33));
    const point=view.particle(x,y,seed,radius);
    ctx.beginPath();ctx.arc(point.x,point.y,radius,0,Math.PI*2);
    ctx.fillStyle='rgba(28,26,20,.075)';ctx.fill();
    ctx.strokeStyle='rgba(255,246,215,.58)';ctx.lineWidth=0.58;ctx.stroke();
    ctx.beginPath();ctx.arc(point.x-radius*0.23,point.y-radius*0.26,Math.max(0.23,radius*0.31),0,Math.PI*2);
    ctx.fillStyle='rgba(255,255,242,.58)';ctx.fill();
  }
}

function foamTop(cup,x,height){
  const side=(x-SCENE.center)/cup.glass.topHalf;
  const rimCurve=Math.min(1.65,side*side*2.1);
  const texture=Math.sin(x*0.31+cup.time*1.6)*Math.min(0.65,height*0.065);
  return Math.max(cup.glass.rim+0.45,cup.surface(x)-height+rimCurve+texture);
}

export function drawFoam(ctx,head,cup,view){
  if(!head||cup.volume<2)return;
  const {height,fine}=head;
  const surface=cup.surface(SCENE.center);
  const top=foamTop(cup,SCENE.center,height);
  const gradient=ctx.createLinearGradient(0,view.height(top),0,Math.max(view.height(top)+1,view.height(surface+0.8)));
  const ivory=head.tint.map(value=>Math.min(255,Math.round(value+(255-value)*0.39)));
  const base=head.tint.map(value=>Math.round(value*0.86));
  const alpha=head.kind==='protein'?0.98:Math.min(0.94,0.50+height*0.053);
  gradient.addColorStop(0,tint(ivory,alpha));
  gradient.addColorStop(0.43,tint(head.tint,alpha));
  gradient.addColorStop(1,tint(base,alpha));
  view.band(ctx,top,surface+0.75,x=>foamTop(cup,x,height)-top,x=>cup.surface(x)-surface);
  ctx.fillStyle=gradient;ctx.fill();

  // A stable, bounded stipple pattern suggests closely packed foam cells;
  // it is textured shading rather than an array of foam particle objects.
  const points=fine?48:24;
  const half=cup.halfWidth(surface)-2;
  for(let index=0;index<points;index++){
    const x=SCENE.center+(2*((0.618034*index+0.065)%1)-1)*half;
    const seam=cup.surface(x),edge=foamTop(cup,x,height);
    const depth=seam-edge;
    if(depth<1.35)continue;
    const along=(0.47+index*0.414214)%1;
    const y=edge+0.66+along*(depth-1.11);
    const radius=Math.min(depth*0.32,(fine?0.31:0.55)+((index*0.754877)%1)*(fine?0.60:1.02));
    const point=view.particle(x,y,0.56+(index*0.414213)%0.40,radius);
    ctx.beginPath();ctx.arc(point.x,point.y,radius,0,Math.PI*2);
    ctx.fillStyle=index%3?'rgba(255,255,239,.41)':'rgba(169,126,88,.24)';
    ctx.fill();
  }
}
