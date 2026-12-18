import {CupPhysics,SCENE} from './physics.mjs';
import {mixedLayer,layersWithStream} from './liquid-layers.mjs';
import {opticalSample} from './optics.mjs';
import {AirEffects} from './air-effects.mjs';
import {glassById,toolGlasses} from './glass-shapes.mjs';
import {GlassProjection,boundedView} from './glass-view.mjs';
import {drawCupScene} from './cup-scene.mjs';
import {drawTool,drawTransfer,toolAt} from './tool-scene.mjs';
import {advanceTool,createToolMotion,grabTool,guideTool,releaseTool} from './tool-motion.mjs';
import {stageLook} from './studio.mjs';

export const CANVAS_WIDTH=480;
export const CANVAS_HEIGHT=336;
const frameInterval=1000/30;
const fizzFrameInterval=1000/22;
const transferMs=860;

export class CupView {
  constructor(canvas,glass=glassById(),camera=boundedView(),onMix,onFill){
    this.canvas=canvas;
    canvas.width=CANVAS_WIDTH;canvas.height=CANVAS_HEIGHT;
    this.ctx=canvas.getContext('2d');
    this.physics=new CupPhysics(Math.random,glass);
    this.servingGlass=glass;
    this.tool='cup';
    this.transfer=null;
    this.toolMotion=createToolMotion();
    this.toolTime=0;
    this.onMix=onMix;
    this.onFill=onFill;
    this.fillReading='';
    this.openUntil=0;
    this.camera=boundedView(camera.yaw,camera.pitch);
    this.projection=new GlassProjection(glass,this.camera);
    this.air=new AirEffects();
    this.contents={visibleMl:0,air:{protein:0,potential:0}};
    this.layers=[];
    this.stream=null;
    this.retiring=null;
    this.mixing=null;
    this.dropSample=null;
    this.cue=null;
    this.lastFrame=0;
    this.frame=0;
    this.viewFrame=0;
    this.end=0;
    this.visible=true;
    this.motionPreference=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.drawFrame=time=>this.animate(time);
    this.onVisibility=()=>document.hidden?this.stop(true):this.resume();
    this.canvas.dataset.motion='idle';
    this.canvas.dataset.mixing='idle';
    this.canvas.dataset.layers='0';
    this.canvas.dataset.bubbles='0';
    this.canvas.dataset.foam='none';
    this.canvas.dataset.presentation='idle';
    this.canvas.dataset.tool='cup';
    document.addEventListener('visibilitychange',this.onVisibility);
    if('IntersectionObserver'in globalThis){
      this.observer=new IntersectionObserver(([entry])=>{
        this.visible=entry.isIntersecting;
        if(!this.visible)this.stop(true);
        else this.resume();
      });
      this.observer.observe(canvas);
    }
    this.paint();
  }

  get reduced(){
    return this.motionPreference?.matches??false;
  }

  setGlass(glass,contents){
    this.servingGlass=glass;
    if(this.tool!=='cup')return;
    const air=this.airSnapshot();
    this.physics.glass=glass;
    this.projection=new GlassProjection(glass,this.camera);
    this.restore(contents,air);
    this.playCue('arrival');
  }

  setCamera(camera){
    this.camera=boundedView(camera.yaw,camera.pitch);
    this.projection=new GlassProjection(this.physics.glass,this.camera);
    if(this.transfer){
      this.transfer.from=this.projection;
      this.transfer.to=new GlassProjection(this.transfer.to.glass,this.camera);
    }
    if(this.frame||this.viewFrame||!this.ctx||!this.visible||document.hidden)return;
    this.viewFrame=requestAnimationFrame(()=>{
      this.viewFrame=0;
      this.paint();
    });
  }

  setLayers(layers){
    this.layers=layers;
    this.stream=null;
    this.retiring=null;
    delete this.canvas.dataset.pourSource;
    this.mixing=null;
    this.toolMotion.work=0;
    this.canvas.dataset.mixing='idle';
    this.canvas.dataset.layers=String(layers.length);
  }

  rememberDrop(effect){
    if(effect?.look?.optics)this.dropSample=opticalSample(effect.look.optics,0.57);
  }

  restore(contents,airSnapshot){
    this.stop();
    this.transfer=null;
    this.tool='cup';
    this.canvas.dataset.tool='cup';
    delete this.canvas.dataset.transfer;
    this.physics.glass=this.servingGlass;
    this.projection=new GlassProjection(this.servingGlass,this.camera);
    this.cue=null;
    this.loadContents(contents,airSnapshot);
    this.resume();
  }

  loadContents(contents,airSnapshot){
    this.contents=contents;
    this.openUntil=0;
    this.physics.sealed=this.tool==='shake';
    this.toolMotion=createToolMotion();
    this.toolTime=performance.now();
    this.air.restore(performance.now(),contents,airSnapshot);
    this.setLayers(contents.layers);
    this.physics.clear();
    this.physics.setVolume(contents.visibleMl);
    this.physics.volume=this.physics.targetVolume;
    this.dropSample=null;
    for(const effect of contents.effects){
      this.physics.add({...effect,settled:true});
      this.rememberDrop(effect);
    }
    this.physics.settleIce();
  }

  pour(effect,contents){
    this.contents=contents;
    this.setLayers(contents.layers);
    this.rememberDrop(effect);
    this.physics.setVolume(contents.visibleMl);
    this.physics.volume=this.physics.targetVolume;
    this.air.add(effect.look,effect.visibleMl,performance.now());
    const settled=!this.canAnimate();
    if(this.tool==='shake'&&!settled){
      this.openUntil=performance.now()+570;
      this.physics.sealed=false;
    }
    // Drops and barspoons are booked once in their original unit.
    // A short visual pour must not create a second dose or guessed mL.
    if(effect.phase==='liquid'&&!settled){
      const startedAt=performance.now();
      const strokeMs=effect.source.kind==='press'?640:0;
      this.retiring={source:effect.source,meter:{startedAt,strokeMs},lastMl:effect.visibleMl,at:startedAt+(strokeMs||365)};
      if(this.tool==='shake')this.openUntil=this.retiring.at+210;
    }
    this.physics.add({...effect,settled,atSurface:effect.phase==='liquid'});
    if(settled){this.physics.settleIce();this.paint();}
    else this.wake(2350);
  }

  canAnimate(){
    return !this.reduced&&!document.hidden&&this.visible&&Boolean(this.ctx);
  }

  playCue(kind){
    if(!this.ctx)return;
    const start=performance.now();
    this.cue={kind,start,settled:this.reduced};
    this.paint(start);
    if(this.canAnimate()&&stageLook(this.cue,start,this.reduced).active)this.wake(0);
  }

  clearShowcase(){
    if(this.cue?.kind!=='showcase')return;
    this.cue=null;
    this.paint();
  }

  startStream(effect,committed,meter){
    if(this.tool==='shake')this.physics.sealed=false;
    this.setLayers(committed);
    this.rememberDrop(effect);
    const preview=layersWithStream(committed,effect);
    this.layers=preview.layers;
    this.canvas.dataset.pourSource=effect.source.kind+'-'+effect.source.key;
    this.stream={effect,meter,layer:preview.stream,baselineMl:preview.baselineMl,lastDrip:-Infinity,
      lastEmissionMl:0,lastMl:0,lastFeed:performance.now(),rate:0};
  }

  feedStream(ml,total){
    const stream=this.stream;
    if(!stream)return;
    const now=performance.now();
    const added=Math.max(0,ml-stream.lastMl);
    const instantaneous=added/Math.max(0.016,(now-stream.lastFeed)/1000);
    stream.rate=stream.rate*0.4+instantaneous*0.6;
    stream.lastFeed=now;
    stream.layer.ml=stream.baselineMl+ml;
    this.physics.setVolume(total);
    this.physics.volume=this.physics.targetVolume;
    this.air.add(stream.effect.look,added,now);
    stream.lastMl=ml;
    if(!this.canAnimate()){
      this.paint();
      return;
    }
    const delta=ml-stream.lastEmissionMl;
    if(delta>=0.5&&now-stream.lastDrip>=135){
      this.physics.add({phase:'liquid',color:stream.effect.color,size:delta,splash:0.13,atSurface:true});
      stream.lastDrip=now;
      stream.lastEmissionMl=ml;
    }
    this.wake(320);
  }

  endStream(contents,ml){
    const ended=this.stream;
    if(ended){
      this.air.add(this.stream.effect.look,Math.max(0,ml-this.stream.lastMl),performance.now());
    }
    this.contents=contents;
    this.setLayers(contents.layers);
    this.physics.setVolume(contents.visibleMl);
    this.physics.volume=this.physics.targetVolume;
    if(this.canAnimate()){
      if(ended&&ml>0){
        this.retiring={source:ended.effect.source,meter:ended.meter,lastMl:ml,at:performance.now()};
        if(this.tool==='shake')this.openUntil=this.retiring.at+220;
      }
      this.wake(1200);
      this.paint();
    }else{
      this.physics.settleIce();
      this.paint();
    }
  }

  transferTo(tool,done){
    if(tool===this.tool){done?.();return;}
    this.retiring=null;
    this.settleLiquid();
    this.end=0;
    this.cue=null;
    const glass=tool==='cup'?this.servingGlass:toolGlasses[tool];
    this.transfer={from:this.projection,to:new GlassProjection(glass,this.camera),ice:this.physics.icePieces(6),
      displacedMl:this.physics.occupiedVolume()-this.physics.volume,
      startPose:{x:this.toolMotion.x,y:this.toolMotion.y,roll:this.toolMotion.roll,
        spoon:this.toolMotion.spoon,dip:this.toolMotion.dip},
      fromTool:this.tool,toTool:tool,start:performance.now(),duration:transferMs,done};
    this.canvas.dataset.transfer=`${this.tool}-${tool}`;
    if(this.canAnimate())this.wake(0);
    else{
      this.finishTransfer();
      this.paint();
    }
  }

  finishTransfer(){
    const transfer=this.transfer;
    if(!transfer)return;
    this.transfer=null;
    delete this.canvas.dataset.transfer;
    this.tool=transfer.toTool;
    this.canvas.dataset.tool=this.tool;
    this.physics.glass=transfer.to.glass;
    this.projection=transfer.to;
    this.loadContents({...this.contents,layers:this.layers},this.airSnapshot());
    transfer.done?.();
  }

  isToolPoint(x,y){
    return !this.transfer&&toolAt(this.tool,this.projection,this.toolMotion,x,y);
  }

  beginToolDrag(point){
    if(this.canAnimate())this.stepToolTo(performance.now());
    grabTool(this.toolMotion,this.tool,this.projection,point);
    if(this.tool==='shake'){
      this.openUntil=0;
      this.physics.sealed=true;
    }
  }

  endToolDrag(){
    const motion=this.toolMotion;
    if(!motion.held)return;
    if(this.canAnimate())this.stepToolTo(performance.now());
    releaseTool(motion,this.tool);
    if(this.canAnimate()){
      if(this.tool==='shake'&&(motion.x||motion.y||motion.roll))this.wake(1200);
      else if(this.tool==='stir'&&Math.abs(motion.spoonSpeed)>0.02)this.wake(680);
    }
    else if(this.reduced){
      Object.assign(motion,{x:0,y:0,roll:0});
      this.settleLiquid();
      this.paint();
    }
  }

  dragTool(point){
    if(this.transfer||!this.toolMotion.held)return;
    const time=performance.now();
    if(this.canAnimate())this.stepToolTo(time);
    guideTool(this.toolMotion,this.tool,this.projection,point);
    if(this.canAnimate())this.wake(this.tool==='shake'?1600:1350);
    else if(this.reduced){
      this.stepTool(1/30,performance.now(),true);
      this.physics.step(1/30);
      this.paint();
    }
  }

  nudgeTool(direction){
    if(this.transfer||this.tool==='cup')return;
    const motion=this.toolMotion;
    const now=performance.now();
    if(this.canAnimate())this.stepToolTo(now);
    if(this.tool==='stir'){
      motion.targetSpoon=Math.min(motion.targetSpoon+0.79,motion.spoon+3.2);
    }else{
      this.openUntil=0;
      this.physics.sealed=true;
      motion.targetX=direction*45;
      motion.targetY=direction>0?15:-24;
      motion.keyUntil=now+155;
    }
    if(this.canAnimate())this.wake(1550);
    else if(this.reduced){
      this.stepTool(1/30,now,true);
      this.physics.step(1/30);
      if(this.tool==='shake'){
        releaseTool(motion,this.tool);
        Object.assign(motion,{x:0,y:0,roll:0});
        this.settleLiquid();
      }
      this.paint();
    }
  }

  stepToolTo(now){
    if(now<=this.toolTime)return;
    const elapsed=(now-this.toolTime)/1000;
    this.toolTime=now;
    this.stepTool(elapsed,now);
  }

  stepTool(seconds,now,immediate=false){
    if(this.tool==='cup'||this.transfer)return;
    const motion=this.toolMotion;
    if(motion.keyUntil&&now>=motion.keyUntil)releaseTool(motion,this.tool);
    const movement=advanceTool(motion,this.tool,seconds,immediate);
    if(this.tool==='stir'){
      const turn=movement.turn;
      if(Math.abs(turn)>0.004)this.physics.stirTurn(turn);
    }else{
      const cos=Math.cos(motion.roll),sin=Math.sin(motion.roll);
      this.physics.shakerRoll=motion.roll;
      const x=movement.impulseX,y=movement.impulseY;
      if(Math.hypot(x,y)>2)this.physics.shakeImpulse(x*cos+y*sin,y*cos-x*sin);
    }
    motion.work+=movement.travel;
    if(motion.work>=(this.tool==='stir'?70:112)){
      motion.work=0;
      this.mixContents(this.tool);
      this.onMix?.(this.tool);
    }
  }

  mixContents(mode){
    this.air.agitate(mode,performance.now(),this.physics,this.contents);
    const target=mixedLayer(this.layers);
    if(target)this.dropSample=opticalSample(target.optics,0.63);
    if(!this.canAnimate()){
      this.air.settleFoam();
      this.air.count=0;
      if(target&&this.layers.length>1)this.setLayers([target]);
      return;
    }
    if(target&&this.layers.length>1&&!this.mixing){
      this.mixing={target,start:performance.now(),duration:mode==='stir'?2050:1450,progress:0};
      this.end=Math.max(this.end,this.mixing.start+this.mixing.duration+80);
      this.canvas.dataset.mixing='active';
    }
  }

  paint(now=performance.now()){
    if(!this.ctx)return;
    if(this.transfer&&(this.reduced||now-this.transfer.start>=this.transfer.duration))this.finishTransfer();
    const open=this.tool==='shake'&&(Boolean(this.stream)||now<this.openUntil);
    if(this.tool==='shake'&&this.physics.sealed===open){
      this.physics.sealed=!open;
      if(!open)for(let i=0;i<this.physics.count;i++)this.physics.boundary(i);
    }
    this.air.ageTo(now);
    if(this.mixing){
      const elapsed=Math.min(1,Math.max(0,(now-this.mixing.start)/this.mixing.duration));
      if(elapsed>=1)this.setLayers([this.mixing.target]);
      else this.mixing.progress=elapsed*elapsed*(3-2*elapsed);
    }
    if(this.retiring&&(now-this.retiring.at>=210||!this.canAnimate()))this.retiring=null;
    const active=this.stream??this.retiring;
    const streamSample=active?this.dropSample:null;
    const pouring=active?{
      source:this.stream?active.effect.source:active.source,ml:active.lastMl,
      elapsed:this.reduced?460:Math.max(0,Math.min(this.retiring?.at??now,now)-active.meter.startedAt),
      strokeMs:active.meter.strokeMs,exit:this.retiring?Math.max(0,now-this.retiring.at)/210:0,
      flowing:(!!this.stream||now<this.retiring.at)&&active.lastMl>0,still:this.reduced
    }:null;
    const showingGauge=!this.transfer&&this.tool==='cup';
    const occupied=showingGauge?this.physics.occupiedVolume():0;
    const displaced=showingGauge?Math.max(0,Math.round(occupied-this.physics.volume)):0;
    const reading=Math.round(occupied)+'/'+displaced;
    if(showingGauge){
      const level=String(Number(this.physics.levelAt().toFixed(2)));
      if(this.canvas.dataset.liquidLevel!==level)this.canvas.dataset.liquidLevel=level;
    }else if(this.canvas.dataset.liquidLevel!==undefined)delete this.canvas.dataset.liquidLevel;
    if(this.fillReading!==reading){
      this.fillReading=reading;
      this.onFill?.(Math.round(occupied),displaced);
    }
    const count=String(this.layers.filter(layer=>layer.ml>0.001).length);
    if(this.canvas.dataset.layers!==count)this.canvas.dataset.layers=count;
    const foam=this.air.head;
    const bubbles=String(this.air.count), foamKind=foam?.kind??'none';
    if(this.canvas.dataset.bubbles!==bubbles)this.canvas.dataset.bubbles=bubbles;
    if(this.canvas.dataset.foam!==foamKind)this.canvas.dataset.foam=foamKind;
    const look=stageLook(this.cue,now,this.reduced);
    if(this.canvas.dataset.presentation!==look.kind)this.canvas.dataset.presentation=look.kind;
    if(this.cue&&!look.active){
      if(this.cue.kind==='arrival')this.cue=null;
      else this.cue.settled=true;
    }
    this.ctx.setTransform(CANVAS_WIDTH/SCENE.width,0,0,CANVAS_HEIGHT/SCENE.height,0,0);
    const data={
      layers:this.layers,mixing:this.mixing,pouring,streamSample,streamRate:this.stream?.rate??0,dropSample:this.dropSample,air:this.air,head:foam,look
    };
    if(this.transfer)drawTransfer(this.ctx,this.transfer,data,this.physics.volume,now);
    else if(this.tool==='cup')drawCupScene(this.ctx,this.physics,this.projection,data);
    else drawTool(this.ctx,this.tool,this.physics,this.projection,data,this.toolMotion,open);
  }

  resume(){
    this.paint();
    if(this.canAnimate()&&(this.air.moving||stageLook(this.cue,performance.now()).active))this.wake(0);
  }

  wake(duration){
    if(!this.ctx||!this.visible||document.hidden)return;
    const now=performance.now();
    if(duration>0)this.end=Math.max(this.end,now+duration);
    if(this.frame)return;
    this.lastFrame=now;
    this.canvas.dataset.motion='active';
    this.frame=requestAnimationFrame(this.drawFrame);
  }

  animate(time){
    this.frame=0;
    if(!this.visible||document.hidden){this.stop(true);return;}
    const elapsed=time-this.lastFrame;
    const movingLiquid=time<this.end;
    const presenting=Boolean(this.transfer)||stageLook(this.cue,time,this.reduced).active;
    if(!movingLiquid&&this.end){
      this.end=0;
      this.settleLiquid();
    }
    if(elapsed>=(movingLiquid||presenting?frameInterval:fizzFrameInterval)-1){
      this.lastFrame=time;
      if(movingLiquid){
        this.stepToolTo(time);
        this.physics.step(elapsed/1000);
      }
      this.air.step(elapsed/1000,time,this.physics);
      this.paint(time);
    }
    if(!movingLiquid&&!presenting&&!this.air.moving){this.stop(true);return;}
    if(!this.frame)this.frame=requestAnimationFrame(this.drawFrame);
  }

  stop(settle=false){
    if(this.frame)cancelAnimationFrame(this.frame);
    if(this.viewFrame)cancelAnimationFrame(this.viewFrame);
    this.frame=0;
    this.viewFrame=0;
    this.end=0;
    this.canvas.dataset.motion='idle';
    if(settle){
      if(this.transfer&&!this.canAnimate())this.finishTransfer();
      if(this.cue&&(!this.visible||document.hidden))this.cue.settled=true;
      if(!this.visible||document.hidden){
        this.air.count=0;
        const {spoon,work}=this.toolMotion;
        this.toolMotion={...createToolMotion(),spoon,targetSpoon:spoon,work};
      }
      this.settleLiquid();
      this.paint();
    }
  }

  settleLiquid(){
    if(this.mixing)this.setLayers([this.mixing.target]);
    this.physics.volume=this.physics.targetVolume;
    this.physics.wave=0;this.physics.waveVelocity=0;this.physics.swirl=0;this.physics.energy=0;
    this.physics.settleShaker();
    if(this.physics.sealed){
      this.physics.shakerRoll=this.toolMotion.roll;
      this.physics.sloshAngle=this.toolMotion.roll;
    }
    const {rim,floor}=this.physics.glass;
    for(let i=0;i<this.physics.count;i++){
      if(this.physics.y[i]>=rim)continue;
      const height=this.physics.halfHeight(i);
      this.physics.y[i]=Math.min(floor-height,this.physics.surface(this.physics.x[i])+height);
      this.physics.boundary(i);
    }
    this.physics.settleIce();
  }

  airSnapshot(){
    return this.air.snapshot(performance.now());
  }

  dispose(){
    this.stop();
    this.observer?.disconnect();
    document.removeEventListener('visibilitychange',this.onVisibility);
    this.canvas.width=0;
    this.canvas.height=0;
    this.ctx=null;
  }
}
