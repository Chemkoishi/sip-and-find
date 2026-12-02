import {CupPhysics,SCENE} from './physics.mjs';
import {mixedLayer,layersWithStream} from './liquid-layers.mjs';
import {opticalSample} from './optics.mjs';
import {AirEffects} from './air-effects.mjs';
import {glassById} from './glass-shapes.mjs';
import {GlassProjection,boundedView} from './glass-view.mjs';
import {drawCupScene} from './cup-scene.mjs';
import {stageLook} from './studio.mjs';

export const CANVAS_WIDTH=480;
export const CANVAS_HEIGHT=336;
const frameInterval=1000/30;
const fizzFrameInterval=1000/22;
export class CupView {
  constructor(canvas,glass=glassById(),camera=boundedView()){
    this.canvas=canvas;
    canvas.width=CANVAS_WIDTH;canvas.height=CANVAS_HEIGHT;
    this.ctx=canvas.getContext('2d');
    this.physics=new CupPhysics(Math.random,glass);
    this.camera=boundedView(camera.yaw,camera.pitch);
    this.projection=new GlassProjection(glass,this.camera);
    this.air=new AirEffects();
    this.contents={visibleMl:0,air:{protein:0,potential:0}};
    this.layers=[];
    this.stream=null;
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
    const air=this.airSnapshot();
    this.physics.glass=glass;
    this.projection=new GlassProjection(glass,this.camera);
    this.restore(contents,air);
    this.playCue('arrival');
  }

  setCamera(camera){
    this.camera=boundedView(camera.yaw,camera.pitch);
    this.projection=new GlassProjection(this.physics.glass,this.camera);
    if(this.frame||this.viewFrame||!this.ctx||!this.visible||document.hidden)return;
    this.viewFrame=requestAnimationFrame(()=>{
      this.viewFrame=0;
      this.paint();
    });
  }

  setLayers(layers){
    this.layers=layers;
    this.stream=null;
    this.mixing=null;
    this.canvas.dataset.mixing='idle';
    this.canvas.dataset.layers=String(layers.length);
  }

  rememberDrop(effect){
    if(effect?.look?.optics)this.dropSample=opticalSample(effect.look.optics,0.57);
  }

  restore(contents,airSnapshot){
    this.stop();
    this.cue=null;
    this.contents=contents;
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
    this.resume();
  }

  pour(effect,contents){
    this.contents=contents;
    this.setLayers(contents.layers);
    this.rememberDrop(effect);
    this.physics.setVolume(contents.visibleMl);
    this.air.add(effect.look,effect.visibleMl,performance.now());
    const settled=!this.canAnimate();
    if(settled)this.physics.volume=this.physics.targetVolume;
    this.physics.add({...effect,settled});
    if(settled)this.paint();else this.wake(2350);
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

  startStream(effect,committed){
    this.setLayers(committed);
    this.rememberDrop(effect);
    const preview=layersWithStream(committed,effect);
    this.layers=preview.layers;
    this.stream={effect,layer:preview.stream,lastDrip:-Infinity,lastEmissionMl:0,lastGasMl:0};
  }

  feedStream(ml,total){
    const stream=this.stream;
    if(!stream)return;
    stream.layer.ml=ml;
    this.physics.setVolume(total);
    const now=performance.now();
    this.air.add(stream.effect.look,Math.max(0,ml-stream.lastGasMl),now);
    stream.lastGasMl=ml;
    if(!this.canAnimate()){
      this.physics.volume=this.physics.targetVolume;
      this.paint();
      return;
    }
    const delta=ml-stream.lastEmissionMl;
    if(delta>=0.5&&now-stream.lastDrip>=135){
      this.physics.add({phase:'liquid',color:stream.effect.color,size:delta,splash:0.13});
      stream.lastDrip=now;
      stream.lastEmissionMl=ml;
    }
    this.wake(320);
  }

  endStream(contents,ml){
    if(this.stream){
      this.air.add(this.stream.effect.look,Math.max(0,ml-this.stream.lastGasMl),performance.now());
    }
    this.contents=contents;
    this.setLayers(contents.layers);
    this.physics.setVolume(contents.visibleMl);
    if(this.canAnimate())this.wake(1200);else{
      this.physics.volume=this.physics.targetVolume;
      this.paint();
    }
  }

  move(mode,direction=1){
    this.air.agitate(mode,performance.now(),this.physics,this.contents);
    const stirring=mode==='stir'||mode==='shake';
    const target=stirring?mixedLayer(this.layers):null;
    if(!this.canAnimate()){
      this.air.settleFoam();
      this.air.count=0;
      if(target&&this.layers.length>1)this.setLayers([target]);
      this.paint();
      return;
    }
    if(target&&this.layers.length>1&&!this.mixing){
      this.mixing={target,start:performance.now(),duration:mode==='stir'?2050:1450,progress:0};
      this.canvas.dataset.mixing='active';
    }
    if(!this.physics.count)return;
    if(mode==='stir')this.physics.agitate(0.72,direction,1.8*direction);
    else if(mode==='shake')this.physics.agitate(1.42,direction,-0.5*direction);
    else this.physics.agitate(0.32,direction,0.34*direction);
    this.wake(mode==='slide'?1000:2400);
  }

  paint(now=performance.now()){
    if(!this.ctx)return;
    this.air.ageTo(now);
    if(this.mixing){
      const elapsed=Math.min(1,Math.max(0,(now-this.mixing.start)/this.mixing.duration));
      if(elapsed>=1)this.setLayers([this.mixing.target]);
      else this.mixing.progress=elapsed*elapsed*(3-2*elapsed);
    }
    const streamSample=!this.reduced&&this.stream?.layer.ml>0?this.dropSample:null;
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
    drawCupScene(this.ctx,this.physics,this.projection,{
      layers:this.layers,mixing:this.mixing,streamSample,dropSample:this.dropSample,air:this.air,head:foam,look
    });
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
    const presenting=stageLook(this.cue,time,this.reduced).active;
    if(!movingLiquid&&this.end){
      this.end=0;
      this.settleLiquid();
    }
    if(elapsed>=(movingLiquid||presenting?frameInterval:fizzFrameInterval)-1){
      this.lastFrame=time;
      if(movingLiquid)this.physics.step(elapsed/1000);
      this.air.step(elapsed/1000,time,this.physics);
      this.paint(time);
    }
    if(!movingLiquid&&!presenting&&!this.air.moving){this.stop(true);return;}
    this.frame=requestAnimationFrame(this.drawFrame);
  }

  stop(settle=false){
    if(this.frame)cancelAnimationFrame(this.frame);
    if(this.viewFrame)cancelAnimationFrame(this.viewFrame);
    this.frame=0;
    this.viewFrame=0;
    this.end=0;
    this.canvas.dataset.motion='idle';
    if(settle){
      if(this.cue&&(!this.visible||document.hidden))this.cue.settled=true;
      if(!this.visible||document.hidden)this.air.count=0;
      this.settleLiquid();
      this.paint();
    }
  }

  settleLiquid(){
    if(this.mixing)this.setLayers([this.mixing.target]);
    this.physics.volume=this.physics.targetVolume;
    this.physics.wave=0;this.physics.swirl=0;this.physics.energy=0;
    const {rim,floor}=this.physics.glass;
    for(let i=0;i<this.physics.count;i++){
      if(this.physics.y[i]>=rim)continue;
      const r=this.physics.radius[i];
      this.physics.y[i]=Math.min(floor-r,this.physics.surface(this.physics.x[i])+r);
      this.physics.boundary(i);
    }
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
