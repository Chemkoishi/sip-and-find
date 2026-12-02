import {MAX_BUBBLES,SCENE} from './physics.mjs';

const gasDecay=7.8;
const gasCap=125;
const milkFoamTint=[251,244,226];
const styles={
  water:{size:1,rate:1,rise:37,tint:[252,245,221],coarse:0},
  wine:{size:0.63,rate:1.45,rise:42,tint:[249,235,194],coarse:0},
  soda:{size:1.25,rate:0.91,rise:39,tint:[248,218,178],coarse:1},
  cola:{size:1.18,rate:1,rise:36,tint:[217,173,121],coarse:1},
  beer:{size:0.98,rate:0.94,rise:31,tint:[246,224,176],coarse:0},
  stout:{size:0.63,rate:1.32,rise:23,tint:[213,176,137],coarse:0}
};
const emitters=[-0.71,-0.32,0.11,0.56,0.81];
const limit=(value,min,max)=>Math.min(max,Math.max(min,value));
const rising=0,popping=1;

export function airIngredients(effects) {
  let protein=0,potential=0;
  for(const effect of effects){
    if(effect?.phase!=='liquid')continue;
    protein+=(effect.look?.protein??0)*effect.visibleMl;
    potential+=(effect.look?.gas??0)*effect.visibleMl*0.76;
  }
  return {protein,potential:Math.min(gasCap,potential)};
}

// One shared gas budget and a fixed bubble pool. Surface foam is a height
// field, so its texture does not allocate a particle per little foam cell.
export class AirEffects {
  x=new Float32Array(MAX_BUBBLES);
  y=new Float32Array(MAX_BUBBLES);
  radius=new Float32Array(MAX_BUBBLES);
  speed=new Float32Array(MAX_BUBBLES);
  age=new Float32Array(MAX_BUBBLES);
  phase=new Uint8Array(MAX_BUBBLES);
  count=0;
  gas=0;
  style='water';
  quick=0;
  protein=0;
  formation=null;
  debt=0;
  serial=0;
  now=0;

  constructor(random=Math.random){
    this.random=random;
  }

  ageTo(time){
    const seconds=Math.max(0,time-this.now)/1000;
    this.now=time;
    this.gas=Math.max(0,this.gas-gasDecay*seconds);
    const foamLifetime=this.style==='stout'?9.5:this.style==='beer'?5.9:2.6;
    this.quick*=Math.exp(-seconds/foamLifetime);
    if(this.formation){
      const {start,end,from,target}=this.formation;
      const fraction=limit((time-start)/(end-start),0,1);
      this.protein=from+(target-from)*fraction*fraction*(3-2*fraction);
      if(fraction===1){
        this.protein*=Math.exp(-Math.max(0,time-end)/40500);
        this.formation=null;
      }
    }else{
      this.protein*=Math.exp(-seconds/40500);
    }
  }

  restore(time,contents,snapshot=null){
    this.count=0;
    this.debt=0;
    this.gas=Math.min(contents.air.potential,snapshot?.gas??0);
    this.style=snapshot?.style??'water';
    this.quick=contents.visibleMl>0&&(this.style==='water'||contents.air.potential>0)?(snapshot?.quick??0):0;
    this.protein=contents.air.protein>0?(snapshot?.protein??0):0;
    this.formation=contents.air.protein>0?(snapshot?.formation??null):null;
    this.now=snapshot?.now??time;
    this.ageTo(time);
  }

  snapshot(time){
    this.ageTo(time);
    return {gas:this.gas,style:this.style,quick:this.quick,protein:this.protein,formation:this.formation,now:this.now};
  }

  add(effectiveLook,ml,time){
    this.ageTo(time);
    const amount=ml*(effectiveLook?.gas??0)*0.76;
    if(amount<=0)return;
    if(this.gas<Math.max(10,amount*1.3)||effectiveLook.head*this.gas>4){
      this.style=effectiveLook.style;
    }
    this.gas=Math.min(gasCap,this.gas+amount);
    this.quick=Math.min(24,this.quick+effectiveLook.head*ml);
    // A fresh serving begins visibly effervescing straight away.
    this.debt=Math.max(this.debt,0.64);
  }

  agitate(mode,time,cup,contents){
    this.ageTo(time);
    if(mode==='slide'||contents.visibleMl<1)return;
    const shaken=mode==='shake';
    const proteinFoam=shaken&&contents.air.protein>0;
    const before=this.gas;
    // Turbulence releases dissolved gas in a burst and leaves less to fizz later.
    this.gas*=shaken?0.59:0.87;
    if(shaken||before>4){
      const burst=shaken?Math.min(25,(proteinFoam?17:6)+Math.round(before/7)):Math.min(10,Math.round(before/13)+2);
      for(let index=0;index<burst;index++)this.emit(cup,true,proteinFoam);
      const briefHead=shaken?1.4+Math.min(10,before*0.095):Math.min(3.1,before*0.042);
      this.quick=Math.min(25,Math.max(this.quick,briefHead));
    }
    if(proteinFoam){
      const ratio=contents.air.protein/Math.max(1,contents.visibleMl);
      const dryFactor=cup.iceCount?0.84:1;
      const height=limit((4.5+Math.sqrt(ratio)*22)*dryFactor,3,22);
      this.formation={start:time,end:time+1240,from:this.protein,target:Math.max(height,this.protein)};
    }
  }

  get moving(){
    return this.gas>1.4 || this.count>0 || this.formation!==null;
  }

  settleFoam(){
    if(this.formation){
      this.protein=this.formation.target;
      this.formation=null;
    }
  }

  get head(){
    if(this.protein>=1.1){
      return {kind:'protein',height:Math.min(25,this.protein+this.quick*0.14),tint:milkFoamTint,fine:true};
    }
    if(this.quick<0.68)return null;
    const style=styles[this.style]??styles.water;
    return {kind:this.style,height:this.quick,tint:style.tint,fine:!style.coarse};
  }

  emit(cup,turbulent=false,fine=false){
    if(this.count>=MAX_BUBBLES||cup.volume<1)return;
    const style=styles[this.style]??styles.water;
    const origin=emitters[this.serial++%emitters.length];
    const floor=cup.glass.floor;
    const x=SCENE.center+origin*(cup.halfWidth(floor)-5)+(this.random()-0.5)*4.2;
    const top=cup.surface(x);
    const depth=floor-2-top;
    if(depth<3)return;
    const slot=this.count++;
    this.x[slot]=x;
    this.y[slot]=turbulent?top+depth*(0.21+this.random()*0.74):floor-2-this.random()*Math.min(9,depth*0.2);
    this.radius[slot]=(0.46+this.random()*0.75)*style.size*(fine?0.64:turbulent?1.36:1);
    this.speed[slot]=style.rise*(0.70+this.random()*0.52)*(fine?0.84:turbulent?1.45:1);
    this.age[slot]=0;
    this.phase[slot]=rising;
  }

  step(seconds, time, cup){
    this.ageTo(time);
    const dt=limit(seconds,0,0.06);
    const style=styles[this.style]??styles.water;
    if(this.gas>1.4&&cup.volume>2){
      this.debt+=dt*Math.min(22,(2.4+this.gas*0.132)*style.rate);
      while(this.debt>=1){
        this.emit(cup);
        this.debt--;
      }
    }else{
      this.debt=0;
    }
    for(let index=this.count-1;index>=0;index--){
      const age=this.age[index]+dt;
      this.age[index]=age;
      if(this.phase[index]===popping){
        if(age>=0.20)this.remove(index);
        continue;
      }
      const y=this.y[index]-this.speed[index]*dt;
      const half=cup.halfWidth(y)-2.5;
      const drift=Math.sin(age*6+this.x[index]*0.11)*7+cup.wave*0.22+cup.swirl*3;
      const x=limit(this.x[index]+dt*drift,SCENE.center-half,SCENE.center+half);
      this.x[index]=x;
      this.y[index]=y;
      if(y<=cup.surface(x)){
        this.phase[index]=popping;
        this.age[index]=0;
      }
    }
  }

  remove(index){
    const last=--this.count;
    if(last===index)return;
    this.x[index]=this.x[last];this.y[index]=this.y[last];this.radius[index]=this.radius[last];
    this.speed[index]=this.speed[last];this.age[index]=this.age[last];this.phase[index]=this.phase[last];
  }

  get bufferBytes() {
    return this.x.byteLength+this.y.byteLength+this.radius.byteLength+
      this.speed.byteLength+this.age.byteLength+this.phase.byteLength;
  }
}
