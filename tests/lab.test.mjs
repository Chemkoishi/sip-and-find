import test from 'node:test';
import assert from 'node:assert/strict';
import recipes from '../web/data/recipes.mjs';
import {assessFormula,assessPractice,canPracticeRecipe,rankCocktails,referenceMeasure,doseMeasure,totalPoints} from '../web/lab/scoring.mjs';
import {servingGlassOptions} from '../web/lab/serving-glass.mjs';
import {glassHasRoomForIce,iceHalfHeight,iceHalfWidth,iceShapeByCode,iceShapeById} from '../web/lab/ice-shapes.mjs';
import {CupPhysics,MAX_PARTICLES,MAX_CUP_PARTICLES,MAX_BUBBLES,MAX_ICE_BODIES,glassHalfWidth,SCENE} from '../web/lab/physics.mjs';
import {createPourMeter,readPour} from '../web/lab/pour-meter.mjs';
import {liquidLayers,mixedLayer,layersWithStream,splitLayersAtVolume,MAX_LIQUID_LAYERS,paints} from '../web/lab/liquid-layers.mjs';
import {blendOptics,liquidAppearance,opticalSample} from '../web/lab/optics.mjs';
import {AirEffects,airIngredients} from '../web/lab/air-effects.mjs';
import {visualDose} from '../web/lab/ingredients.mjs';
import {commonRecipeBank} from '../web/lab/recipe-bank.mjs';
import {glasses,glassById,glassHasRoom,glassRadius,liquidLevel,toolGlasses,volumeAtLevel} from '../web/lab/glass-shapes.mjs';
import {iceVolumeMl,liquidCapacity,submergedIceFraction} from '../web/lab/liquid-volume.mjs';
import {GlassProjection,boundedView,moveView,VIEW_LIMIT} from '../web/lab/glass-view.mjs';
import {shakerBand,shakerChamber} from '../web/lab/shaker-liquid.mjs';
import {advanceTool,createToolMotion,grabTool,guideTool,releaseTool,spoonPoints} from '../web/lab/tool-motion.mjs';
import {practiceAttempt,practiceFocus,previousPractice} from '../web/lab/practice-review.mjs';
import {defaultData,exportBackup,parseBackup} from '../web/core/user-data.mjs';

const dose=(id,quantity,unit='ml')=>({id,quantity,unit});
const recipe=id=>recipes.find(item=>item.id===id);
const negroni=[dose('gin',30),dose('campari',30),dose('sweet-vermouth',30)];

test('可从全量离线库识别原量尼格罗尼并优先展示对应版本',()=>{
  const result=rankCocktails(recipes,negroni);
  assert.equal(result.status,'matched');
  assert.equal(result.matches[0].recipe.id,'negroni');
  assert.deepEqual([result.matches[0].typeScore,result.matches[0].amountScore,result.matches[0].score],[100,100,100]);
  assert.equal(new Set(result.matches.map(row=>row.recipe.familyId)).size,result.matches.length);
});

test('指定练习需要实际用冰和搅拌，完全加错时也能列出缺料与多料',()=>{
  const target=recipe('negroni');
  assert.ok(canPracticeRecipe(target));
  assert.equal(assessPractice(target,negroni).score,75);
  const iced=[dose('ice',1,'cube'),...negroni];
  const stirred=[{mode:'stir',after:4}];
  assert.equal(assessPractice(target,iced,undefined,1,'rocks',stirred).score,100);
  assert.ok(assessPractice(target,[...negroni,dose('ice',1,'cube')],undefined,1,'rocks',stirred).score<100);
  assert.ok(assessPractice(target,iced,undefined,1,'rocks',[{mode:'shake',after:4}]).score<100);
  assert.ok(assessPractice(target,iced,undefined,1,'rocks',[{mode:'stir',after:2}]).score<100);
  const short=assessPractice(target,[...iced.slice(0,3),dose('sweet-vermouth',1)],undefined,1,'rocks',stirred);
  assert.ok(short.score<60);
  assert.equal(short.rows.at(-1).shortfall,'29 mL');
  const wrong=assessPractice(target,[dose('vodka',30)]);
  assert.equal(wrong.score,0);
  assert.equal(wrong.rows.filter(row=>!row.matched).length,3);
  assert.deepEqual(wrong.extras.map(item=>item.id),['vodka']);
  assert.equal(rankCocktails([target],[dose('vodka',30)]).status,'need-ingredients');
});

test('按配方版本核对出杯杯型，最多扣五分，酒名识别仍依据用料',()=>{
  const target=recipe('negroni');
  assert.deepEqual(servingGlassOptions(recipe('moscow-mule')),['mule-mug','rocks']);
  assert.deepEqual(servingGlassOptions(recipe('porn-star-martini')),['coupe','martini']);
  assert.deepEqual(servingGlassOptions({glass:'高球杯',glassOriginal:'Collins Glass'}),['collins']);
  const good=assessFormula(target,negroni,undefined,1,'rocks');
  const [wrong]=rankCocktails(commonRecipeBank(recipes),negroni,undefined,{glassId:'highball'}).matches;
  assert.equal(good.score,100);
  assert.equal(wrong.recipe.id,target.id);
  assert.equal(wrong.rank,100);
  assert.equal(wrong.score,95);
  assert.deepEqual(wrong.servingGlass,{selected:'highball',expected:['rocks'],deduction:5});
  const unknown=assessFormula({...target,glass:'按来源原文选杯'},negroni,undefined,1,'highball');
  assert.equal(unknown.score,100);
  assert.deepEqual(unknown.servingGlass.expected,[]);
  const qualitative={...target,ingredients:target.ingredients.map(item=>({...item,amount:'适量'}))};
  assert.equal(totalPoints(assessPractice(qualitative,negroni,undefined,1,'highball')),95);
  assert.equal(totalPoints(assessPractice(target,[dose('vodka',30)],undefined,1,'highball')),0);
});

test('练习份数采用原方每份基准，比例配方按比例核对',()=>{
  const single=recipe('negroni');
  const batch={...single,servings:2,ingredients:single.ingredients.map(item=>item.id==='ice'?item:{...item,amount:'60 ml'})};
  const found=assessPractice(batch,negroni,undefined,2);
  assert.ok(found.score<100);
  assert.deepEqual(found.rows.find(row=>row.id==='gin').measure,{kind:'ml',low:60,high:60,reading:30});
  assert.equal(assessFormula(batch,negroni.map(row=>({...row,quantity:60})),undefined,2).score,100);
  const ratio={...single,ingredients:single.ingredients.map(item=>item.id==='ice'?item:{...item,amount:'1 part'})};
  assert.equal(assessFormula(ratio,negroni,undefined,4).score,100);
  assert.equal(assessPractice(ratio,negroni,undefined,4).ratioScored,true);
});

test('复盘按同版同份数比较，旧备份可读取，新复盘可往返保存',()=>{
  const target=recipe('negroni');
  const composition=negroni.slice(0,2);
  const attempt=practiceAttempt(assessPractice(target,composition,undefined,1,'highball'),1,id=>id,'trial-1','2026-12-02T12:00:00.000Z');
  const past=practiceAttempt(assessPractice(target,negroni,undefined,2),2,id=>id,'trial-2','2026-12-01T12:00:00.000Z');
  assert.equal(practiceFocus(attempt.rows,attempt.extras).name,'sweet-vermouth');
  assert.equal(previousPractice([attempt,past],target,1).id,'trial-1');
  assert.equal(previousPractice([attempt,past],target,1,'trial-1'),null);
  assert.equal(previousPractice([attempt,past],target,2).id,'trial-2');
  const changed={...target,ingredients:target.ingredients.map(item=>item.id==='gin'?{...item,amount:'35 ml'}:item)};
  assert.equal(previousPractice([attempt],changed,1),null);
  const data=defaultData();
  delete data.practiceAttempts;
  assert.deepEqual(parseBackup(exportBackup(data)).practiceAttempts,[]);
  data.practiceAttempts=[attempt,past];
  assert.deepEqual(parseBackup(exportBackup(data)).practiceAttempts,data.practiceAttempts);
  assert.equal(attempt.servingGlass.selected,'highball');
  assert.throws(()=>parseBackup(exportBackup({...data,practiceAttempts:[{...attempt,servingGlass:{...attempt.servingGlass,deduction:6}}]})),/练习复盘格式/);
  assert.throws(()=>parseBackup(exportBackup({...data,practiceAttempts:[{...attempt,score:101}]})),/练习复盘格式/);
});

test('同料错量、缺料和多料分别反映到得分及明细',()=>{
  const over=rankCocktails([recipe('negroni')],[dose('gin',60),...negroni.slice(1)]).matches[0];
  assert.equal(over.typeScore,100);
  assert.ok(over.amountScore<100);
  assert.equal(over.rows.find(row=>row.id==='gin').note,'用量偏多');
  const edited=rankCocktails([recipe('negroni')],[...negroni.slice(0,2),dose('cola',30)]).matches[0];
  assert.ok(edited.typeScore<over.typeScore);
  assert.ok(edited.score<over.score);
  assert.equal(edited.rows.find(row=>row.id==='sweet-vermouth').note,'缺少');
  assert.deepEqual(edited.extras.map(row=>row.id),['cola']);
  const diluted=rankCocktails([recipe('negroni')],[...negroni,dose('water',300)]).matches[0];
  assert.ok(diluted.amountScore<30);
});

test('英美单位、分数、来源范围和不可换算的单位分别处理',()=>{
  assert.equal(referenceMeasure('1½ ounces').low,1.5*29.5735295625);
  assert.equal(referenceMeasure('45–60 ml').high,60);
  assert.equal(referenceMeasure('2 茶匙').low,10);
  assert.equal(doseMeasure(3,'dash').kind,'dash');
  assert.equal(referenceMeasure('补满'),null);
  assert.equal(referenceMeasure('1/0 oz'),null);
  assert.equal(referenceMeasure('不明剂量 1'),null);
  assert.equal(doseMeasure(Infinity,'ml'),null);
  const mix=rankCocktails([recipe('negroni')],[dose('gin',30,'g'),...negroni.slice(1)]).matches[0];
  assert.equal(mix.rows.find(row=>row.id==='gin').note,'单位待统一');
  assert.ok(mix.amountScore<100);
});

test('白朗姆无法补黑朗姆，同规格品牌可以按规格识别',()=>{
  const original=recipe('dark-n-stormy');
  const wrong=rankCocktails([original],[dose('rum-white',60),dose('ginger-beer',100)]).matches[0];
  const right=rankCocktails([original],[dose('rum-dark',60),dose('ginger-beer',100)]).matches[0];
  assert.equal(wrong.rows.find(row=>row.id==='extra-goslings-rum').note,'缺少');
  assert.equal(right.score,100);
  assert.equal(right.rows.find(row=>row.id==='extra-goslings-rum').addedId,'rum-dark');
});

test('部分定量配方能核对现有用量，补满与适量冰块不臆造分值',()=>{
  const doses=[dose('rum-white',45),dose('lime-juice',20),dose('mint',6,'sprig'),dose('sugar',2,'tsp'),dose('soda',70)];
  const [match]=rankCocktails([recipe('mojito')],doses).matches;
  assert.equal(match.score,100);
  assert.equal(match.measurable,4);
  assert.equal(match.requiredCount,5);
  assert.equal(match.rows.find(row=>row.id==='soda').note,'按种类核对');
  const reference={id:'qualitative',ingredients:[{id:'gin',amount:'适量'},{id:'tonic',amount:'补满'}]};
  const qualitative=rankCocktails([reference],[dose('gin',35),dose('tonic',100)]).matches[0];
  assert.equal(qualitative.typeScore,100);
  assert.equal(qualitative.amountScore,null);
  assert.equal(qualitative.score,null);
  assert.equal(rankCocktails(recipes,[dose('ice',1,'cube'),dose('gin',30)]).status,'need-ingredients');
});

test('比例、明确的份数和原方替代项保留各自的计分语义',()=>{
  const proportional={id:'ratio',ingredients:[{id:'gin',amount:'1 part'},{id:'tonic',amount:'2 parts'}]};
  assert.equal(rankCocktails([proportional],[dose('gin',25),dose('tonic',50)]).matches[0].score,100);
  assert.ok(rankCocktails([proportional],[dose('gin',25),dose('tonic',25)]).matches[0].amountScore<100);
  const scaled={id:'serves-two',servings:2,ingredients:[{id:'gin',amount:'60 ml',anyOf:['gin','vodka']},{id:'tonic',amount:'200 ml'}]};
  assert.equal(rankCocktails([scaled],[dose('vodka',30),dose('tonic',100)]).matches[0].score,100);
  const split={id:'split',ingredients:[{id:'extra-rum',amount:'30 ml'},{id:'rum-dark',amount:'30 ml'},{id:'ginger-beer',amount:'60 ml'}]};
  const incomplete=rankCocktails([split],[dose('rum-dark',60),dose('ginger-beer',60)]).matches[0];
  assert.equal(incomplete.rows.filter(row=>row.note==='缺少').length,1);
});

test('连续倒入和晃动时复用限量粒子，杯壁和底部约束保持有限',()=>{
  let seed=1337;
  const cup=new CupPhysics(()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32));
  cup.setVolume(340);
  for(let i=0;i<100;i++)cup.add({phase:i%5===0?'ice':'liquid',color:i%10,size:18});
  assert.equal(cup.count,MAX_CUP_PARTICLES);
  assert.equal(cup.iceCount,MAX_ICE_BODIES);
  assert.ok(cup.bufferBytes<8192);
  cup.agitate(1.25,-1,1.9);
  for(let frame=0;frame<200;frame++)cup.step(1/30);
  for(let i=0;i<cup.count;i++){
    assert.ok(Number.isFinite(cup.x[i])&&Number.isFinite(cup.y[i]));
    assert.ok(cup.y[i]<=SCENE.floor-cup.radius[i]+0.001);
    // Splashes above the lip have not reached the glass walls.
    if(cup.kind[i]===0&&cup.y[i]+cup.radius[i]<SCENE.rim){
      assert.ok(cup.x[i]>=-cup.radius[i]&&cup.x[i]<=SCENE.width+cup.radius[i]);
      continue;
    }
    const half=glassHalfWidth(cup.y[i])-cup.radius[i]-1;
    assert.ok(Math.abs(cup.x[i]-SCENE.center)<=half+0.001);
  }
  cup.clear();
  assert.equal(cup.count,0);
  assert.equal(cup.volume,0);
});

test('倒入液量按经过时间结算，定量精确且长按遇到杯容量会停下',()=>{
  const fixed=createPourMeter(1000,100,37.65);
  assert.equal(readPour(fixed,950).ml,0);
  assert.ok(Math.abs(readPour(fixed,1000+fixed.duration/2).ml-18.825)<1e-10);
  assert.deepEqual(readPour(fixed,9000),{ml:37.65,done:true});
  assert.equal(createPourMeter(1000,10,20),null);
  const held=createPourMeter(1000,85);
  const released=readPour(held,1376.5);
  assert.equal(released.ml,12.04);
  assert.equal(released.done,false);
  assert.deepEqual(readPour(createPourMeter(1000,2.536),1200),{ml:2.53,done:true});
  const evaluated=rankCocktails([recipe('negroni')],[dose('gin',released.ml),dose('campari',30),dose('sweet-vermouth',30)]).matches[0];
  const gin=evaluated.rows.find(row=>row.id==='gin');
  assert.match(gin.actual,/^12\.04 mL$/);
  assert.equal(gin.note,'用量偏少');
});

test('按视觉密度叠层，搅拌逐渐靠近加权颜色，后倒入的液体可再次分层',()=>{
  const effect=(visibleMl,density,color)=>({phase:'liquid',visibleMl,density,color});
  const sample=[effect(60,0.94,0),effect(85,1.055,4),effect(20,1.25,5)];
  const layers=liquidLayers(sample);
  assert.deepEqual(layers.map(layer=>layer.ml),[20,85,60]);
  const mix=mixedLayer(layers);
  assert.equal(mix.ml,165);
  const middle=blendOptics(layers[0].optics,mix.optics,0.5);
  assert.ok(middle.absorption.every((channel,index)=>Math.abs(channel-mix.optics.absorption[index])<=Math.abs(layers[0].optics.absorption[index]-mix.optics.absorption[index])));
  const restored=liquidLayers(sample,3);
  assert.equal(restored.length,1);
  assert.deepEqual(opticalSample(restored[0].optics),opticalSample(mix.optics));
  const later=liquidLayers([...sample,effect(15,0.92,2)],3);
  assert.equal(later.length,2);
  assert.equal(later[1].ml,15);
  const capped=liquidLayers(Array.from({length:64},(_,index)=>effect(2,1+index/100,index%paints.length)));
  assert.equal(capped.length,MAX_LIQUID_LAYERS);
  assert.equal(mixedLayer(capped).ml,128);
  const preview=layersWithStream(capped,effect(0,1.8,5));
  preview.stream.ml=13;
  assert.equal(preview.layers.length,MAX_LIQUID_LAYERS);
  assert.equal(mixedLayer(preview.layers).ml,141);
  assert.equal(mixedLayer(capped).ml,128);
  const same=effect(30,0.95,2),once=liquidLayers([same]);
  const refill=layersWithStream(once,same);
  assert.equal(refill.baselineMl,30);
  refill.stream.ml=refill.baselineMl+30;
  assert.deepEqual(refill.layers.map(layer=>layer.ml),[60]);
  assert.deepEqual(once.map(layer=>layer.ml),[30]);
  assert.deepEqual(liquidLayers([same,same]).map(layer=>layer.ml),[60]);
});

test('清澈基酒、琥珀酒和果汁保留不同透光效果，清水确实稀释混色',()=>{
  const clear=liquidAppearance('rum-white');
  const amber=liquidAppearance('bourbon');
  const orange=liquidAppearance('orange-juice');
  const red=liquidAppearance('campari');
  const transparent=opticalSample(clear.optics);
  const whisky=opticalSample(amber.optics);
  assert.ok(transparent.rgb.every(channel=>channel>=248));
  assert.ok(transparent.alpha<0.1);
  assert.ok(whisky.rgb[0]>whisky.rgb[1]&&whisky.rgb[1]>whisky.rgb[2]);
  assert.ok(orange.optics.haze>amber.optics.haze);
  const combined=mixedLayer([{ml:20,density:1.1,optics:red.optics},{ml:80,density:1,optics:clear.optics}]);
  const diluted=opticalSample(combined.optics);
  assert.ok(diluted.rgb[1]>opticalSample(red.optics).rgb[1]);
  assert.ok(diluted.alpha<opticalSample(red.optics).alpha);
  assert.equal(liquidAppearance('extra-chocolate-liqueur').gas,0);
  assert.equal(liquidAppearance('extra-baking-soda').gas,0);
});

test('碳酸液体持续冒泡后消退；蛋清搅拌无泡帽、摇和生成浅色泡沫',()=>{
  const cup=new CupPhysics(()=>0.48);
  cup.volume=150;
  const soda=visualDose(dose('soda',120),{id:'soda',category:'other',color:0});
  const air=new AirEffects(()=>0.54);
  air.restore(0,{visibleMl:120,air:airIngredients([soda])});
  air.add(soda.look,soda.visibleMl,0);
  assert.ok(air.gas>0);
  assert.equal(air.head,null);
  for(let frame=1;frame<=90;frame++)air.step(1/30,frame*1000/30,cup);
  assert.ok(air.count>0);
  assert.ok(air.count<=MAX_BUBBLES);
  for(let frame=91;frame<=900;frame++)air.step(1/30,frame*1000/30,cup);
  assert.equal(air.count,0);
  assert.equal(air.gas,0);

  const egg=visualDose(dose('egg-white',1,'piece'),{id:'egg-white',category:'other',color:12});
  assert.equal(egg.milliliters,0);
  const contents={visibleMl:105,air:airIngredients([egg])};
  air.restore(0,contents);
  air.agitate('stir',0,cup,contents);
  assert.equal(air.head,null);
  air.agitate('shake',100,cup,contents);
  air.step(1/30,710,cup);
  const growing=air.head;
  assert.equal(growing.kind,'protein');
  air.step(1/30,1850,cup);
  assert.ok(air.head.height>growing.height);
  assert.ok(air.head.fine);
  assert.ok(air.head.tint.every(channel=>channel>210));
  const snapshot=air.snapshot(1900);
  air.restore(3500,contents,snapshot);
  assert.equal(air.head.kind,'protein');
  air.restore(3600,{visibleMl:20,air:{protein:0,potential:0}},snapshot);
  assert.notEqual(air.head?.kind,'protein');
  assert.equal(MAX_CUP_PARTICLES+MAX_BUBBLES,MAX_PARTICLES);
  assert.ok(cup.bufferBytes+air.bufferBytes<=5706);
});

test('游戏只从 200 至 300 份有计量依据的常见参考配方评分',()=>{
  const bank=commonRecipeBank(recipes);
  assert.ok(bank.length>=200&&bank.length<=300);
  assert.equal(new Set(bank.map(r=>r.familyId)).size,bank.length);
  assert.ok(bank.every(r=>r.ingredients.filter(i=>!i.optional&&i.id!=='ice'&&referenceMeasure(i.amount)).length>=2));
  assert.ok(bank.some(r=>r.familyId==='virgin-mojito'));
  assert.ok(!bank.some(r=>r.id==='ba-absent-stars'));
  const ref=rankCocktails(bank,negroni);
  assert.equal(ref.matches[0].recipe.id,'negroni');
  assert.equal(ref.matches[0].score,100);
});

test('各杯型容量参与液面与碰撞，换小杯按实际液体容量判断',()=>{
  assert.equal(glassById().capacity,360);
  for(const glass of glasses){
    const cup=new CupPhysics(()=>0.63,glass);
    cup.setVolume(1000);
    assert.equal(cup.targetVolume,glass.capacity);
    assert.ok(liquidLevel(glass,glass.capacity)<liquidLevel(glass,glass.capacity/2));
    assert.ok(liquidLevel(glass,glass.capacity/2)<liquidLevel(glass,0));
    cup.add({phase:'ice',size:8});
    for(let frame=0;frame<170;frame++)cup.step(1/30);
    for(let i=0;i<cup.count;i++){
      assert.ok(cup.y[i]<=glass.floor-cup.radius[i]+0.001);
      assert.ok(Math.abs(cup.x[i]-SCENE.center)<=cup.halfWidth(cup.y[i])-cup.radius[i]-1+0.001);
    }
  }
  assert.ok(glassHasRoom(glassById('martini'),180));
  assert.equal(glassHasRoom(glassById('martini'),180.01),false);
});

test('标准器型保留直壁、浅碟和 V 形特征，杯间冰块体积采用同一毫米基准',()=>{
  const rocks=glassById('rocks'),highball=glassById('highball'),collins=glassById('collins');
  const martini=glassById('martini'),coupe=glassById('coupe');
  const aspect=glass=>(glass.contact[0]-glass.rim)/(2*glass.shellMaxHalf);
  assert.ok(aspect(rocks)<1.05);
  assert.ok(aspect(highball)>1.7);
  assert.ok(aspect(collins)>aspect(highball)+0.2);
  for(const glass of [highball,collins]){
    assert.ok(glassRadius(glass,glass.floor-30)>glass.topHalf*0.95);
  }
  const middle=(martini.rim+martini.floor)/2;
  assert.ok(Math.abs(glassRadius(martini,middle)-(martini.topHalf+martini.bottomHalf)/2)<2);
  assert.ok(coupe.floor-coupe.rim<martini.floor-martini.rim);
  for(const glass of glasses){
    assert.ok(glass.shellFloor>glass.floor);
    assert.ok(glassRadius(glass,glass.rim,glass.shellProfile)>glass.topHalf);
    assert.ok(glass.contact[0]>=glass.shellFloor);
  }
  const cube=iceShapeById('small');
  for(const glass of [rocks,highball,collins]){
    const width=iceHalfWidth(cube,glass,0.5),height=iceHalfHeight(cube,glass,width);
    assert.ok(Math.abs(iceVolumeMl(cube,glass,width,height)-7.52)<0.001);
  }
});

test('刻度与空杯体积互算，窄杯的同量液体柱更高',()=>{
  for(const glass of [...glasses,...Object.values(toolGlasses)]){
    assert.equal(volumeAtLevel(glass,glass.floor),0);
    assert.equal(volumeAtLevel(glass,glass.fillTop),glass.capacity);
    const portions=[0.01,0.1,0.35,0.79,1,2,7,30,60].filter(ml=>ml<glass.capacity);
    for(const ml of [...portions,...[0.1,0.33,0.6,0.92,1].map(fraction=>glass.capacity*fraction)]){
      assert.ok(Math.abs(volumeAtLevel(glass,liquidLevel(glass,ml))-ml)<0.000001,`${glass.id} ${ml} mL`);
    }
  }
  const rocks=glassById('rocks'),collins=glassById('collins'),coupe=glassById('coupe');
  assert.ok(collins.floor-liquidLevel(collins,60)>(rocks.floor-liquidLevel(rocks,60))*1.2);
  assert.ok(coupe.floor-liquidLevel(coupe,30)>liquidLevel(coupe,90)-liquidLevel(coupe,120));
});

test('分层液体从上层流出，转移中每种液体的毫升数守恒',()=>{
  const dense={ml:20,optics:liquidAppearance('grenadine').optics};
  const light={ml:60,optics:liquidAppearance('gin').optics};
  const original=[dense,light];
  const early=splitLayersAtVolume(original,70);
  assert.deepEqual(early.source.map(layer=>layer.ml),[20,50]);
  assert.deepEqual(early.receiver.map(layer=>layer.ml),[10]);
  assert.equal(early.receiver[0].optics,light.optics);
  assert.equal(early.outlet.optics,light.optics);
  const late=splitLayersAtVolume(original,7.3);
  assert.deepEqual(late.source.map(layer=>layer.ml),[7.3]);
  assert.deepEqual(late.receiver.map(layer=>layer.ml),[12.7,60]);
  assert.equal(late.outlet.optics,dense.optics);
  assert.deepEqual(splitLayersAtVolume(original,0).receiver,original);
  assert.deepEqual(original.map(layer=>layer.ml),[20,60]);
});

test('入液后的冰按浸没部分排水，刻度额外占用量与实倒量分别计算',()=>{
  const glass=glassById('rocks'),cube={phase:'ice',iceShape:'cube',size:1};
  const cup=new CupPhysics(()=>0.5,glass);
  cup.setVolume(60);
  cup.volume=cup.targetVolume;
  const clearLevel=cup.levelAt();
  cup.add(cube);
  assert.equal(cup.occupiedVolume(),60);
  for(let step=0;step<160;step++)cup.step(1/30);
  const occupied=cup.occupiedVolume(),displaced=occupied-cup.volume;
  assert.equal(cup.volume,60);
  assert.ok(cup.levelAt()<clearLevel-8);
  assert.ok(displaced>10&&displaced<cup.solidIceMl);
  for(const ml of [0.07,0.35,1,15,40,cup.volume]){
    const withIce=cup.occupiedVolume(ml);
    assert.ok(Math.abs(withIce-cup.displacedAt(withIce)-ml)<0.006);
  }
  assert.ok(Math.abs(volumeAtLevel(glass,cup.levelAt())-occupied)<0.000001);
  assert.ok(liquidCapacity(glass,[cube])<250);
  assert.equal(submergedIceFraction({id:'sphere'},0,10,5),0.15625);
  assert.equal(submergedIceFraction({id:'cube'},0,10,5),0.25);
});

test('多种冰体有各自的尺寸与数量，长条冰按纵向尺寸参与碰撞',()=>{
  const cup=new CupPhysics(()=>0.5,glassById('collins'));
  const cube=visualDose(dose('ice',1,'cube'),{id:'ice'});
  const spear=visualDose({...dose('ice',1,'cube'),iceShape:'spear'},{id:'ice'});
  const crushed=visualDose({...dose('ice',1,'serving'),iceShape:'crushed'},{id:'ice'});
  assert.equal(crushed.size,7);
  assert.equal(spear.milliliters,0);
  cup.add(spear);
  cup.add(spear);
  assert.ok(cup.halfHeight(0)>2.5*cup.radius[0]);
  cup.x[0]=cup.x[1]=SCENE.center;
  cup.y[0]=120;
  cup.y[1]=150;
  cup.separate(0,1);
  assert.ok(cup.y[0]<120&&cup.y[1]>150);
  cup.add(cube);
  cup.add(crushed);
  cup.add({...cube,iceShape:'small',size:3});
  for(let frame=0;frame<160;frame++)cup.step(1/30);
  assert.equal(cup.iceCount,13);
  assert.equal(new Set(cup.icePieces(MAX_ICE_BODIES).map(piece=>iceShapeByCode(piece.code).id)).size,4);
  for(let index=0;index<cup.count;index++){
    assert.ok(cup.y[index]+cup.halfHeight(index)<=cup.glass.floor+0.001);
    assert.ok(Math.abs(cup.x[index]-SCENE.center)+cup.radius[index]<=cup.halfWidth(cup.y[index]));
  }
});

test('古典杯大冰靠近杯底，长条冰接近柯林斯杯深度，大冰碰撞跨越网格',()=>{
  const rocks=glassById('rocks');
  const cube={phase:'ice',iceShape:'cube',size:1};
  assert.ok(glassHasRoomForIce(rocks,[cube,{...cube,iceShape:'small',size:3}]));
  assert.equal(glassHasRoomForIce(rocks,[cube,cube]),false);
  const cup=new CupPhysics(()=>0.5,rocks);
  cup.add({...cube,settled:true});
  assert.ok(cup.iceFootprint(0)>0.9*rocks.bottomHalf);
  assert.ok(cup.y[0]+cup.halfHeight(0)>=rocks.floor-7);
  cup.add({phase:'ice',iceShape:'sphere',size:1,settled:true});
  assert.equal(cup.radius[1],cup.halfHeight(1));
  assert.ok(cup.radius[1]>cup.radius[0]);
  cup.x[0]=119;cup.x[1]=205;cup.y[0]=cup.y[1]=154;
  cup.collide();
  assert.ok(cup.x[1]-cup.x[0]>86);

  const tall=new CupPhysics(()=>0.5,glassById('collins'));
  tall.add({phase:'ice',iceShape:'spear',size:1,settled:true});
  assert.ok(2*tall.halfHeight(0)>0.88*(tall.glass.floor-tall.glass.rim));
  const narrow=new CupPhysics(()=>0.5,glassById('shot'));
  narrow.add({phase:'ice',iceShape:'sphere',size:1,settled:true});
  assert.ok(narrow.iceFootprint(0)<narrow.glass.topHalf);
  assert.ok(narrow.y[0]+narrow.halfHeight(0)<=narrow.glass.floor+0.001);
});

test('自由视角可双轴转动，斜向拖动也被限制在45度范围内',()=>{
  const view=moveView(boundedView(),500,-320);
  assert.ok(view.yaw>0&&view.pitch>0);
  assert.ok(Math.abs(Math.hypot(view.yaw,view.pitch)-VIEW_LIMIT)<1e-8);
  const cup=glassById('rocks');
  const base=new GlassProjection(cup,boundedView());
  const angled=new GlassProjection(cup,view);
  assert.notDeepEqual(angled.worldPoint(SCENE.center,120,40),base.worldPoint(SCENE.center,120,40));
  assert.deepEqual(boundedView(NaN,3),{yaw:0,pitch:0});
});

test('密闭摇酒壶的大幅倾斜保留各层体积',()=>{
  const {left,right,top,bottom}=shakerChamber;
  const chamberArea=(right-left)*(bottom-top);
  const area=points=>Math.abs(points.reduce((sum,point,index)=>{
    const next=points[(index+1)%points.length];
    return sum+point[0]*next[1]-point[1]*next[0];
  },0))/2;
  for(const angle of [0,Math.PI/4,Math.PI/2,Math.PI,-Math.PI*0.79]){
    for(const [lower,upper] of [[0,0.09],[0.09,0.27],[0.27,0.69],[0.69,1]]){
      assert.ok(Math.abs(area(shakerBand(lower,upper,angle))-chamberArea*(upper-lower))<0.001);
    }
  }
});

test('摇酒壶往复加速时液滴能到达壶盖并受到封闭边界约束',()=>{
  const cup=new CupPhysics(()=>0.52,toolGlasses.shake);
  cup.sealed=true;
  cup.setVolume(120);
  cup.volume=cup.targetVolume;
  cup.add({settled:true,size:120});
  const liquidCount=cup.count;
  const start=Math.min(...cup.y.slice(0,liquidCount));
  cup.add({phase:'ice',settled:true,size:2});
  let highest=start,largestTilt=0;
  const {left,right,top,bottom}=shakerChamber;
  for(let frame=0;frame<100;frame++){
    if(frame%12===0){
      const direction=frame%24===0?-1:1;
      cup.shakeImpulse(direction*420,direction*1080);
    }
    cup.step(1/30);
    largestTilt=Math.max(largestTilt,Math.abs(cup.sloshAngle));
    for(let i=0;i<cup.count;i++){
      if(i<liquidCount)highest=Math.min(highest,cup.y[i]);
      const height=cup.halfHeight(i),width=i<liquidCount?cup.radius[i]:cup.iceFootprint(i);
      assert.ok(cup.y[i]>=top+height-0.001&&cup.y[i]<=bottom-height+0.001);
      assert.ok(cup.x[i]>=left+width-0.001&&cup.x[i]<=right-width+0.001);
    }
  }
  assert.ok(start-highest>100);
  assert.ok(highest<top+20);
  assert.ok(largestTilt>Math.PI/2);
  assert.equal(cup.volume,120);
  assert.ok(cup.count<=MAX_CUP_PARTICLES);
});

test('摇壶有加速和制动，松手后沿连续轨迹回位',()=>{
  const motion=createToolMotion();
  const view=new GlassProjection(toolGlasses.shake,boundedView());
  grabTool(motion,'shake',view,{x:180,y:120});
  guideTool(motion,'shake',view,{x:225,y:135});
  assert.equal(motion.x,0);
  const first=advanceTool(motion,'shake',1/30);
  assert.ok(motion.x>0&&motion.x<45);
  assert.ok(first.impulseX<0);
  for(let tick=0;tick<4;tick++)advanceTool(motion,'shake',1/30);
  guideTool(motion,'shake',view,{x:135,y:109});
  const brake=advanceTool(motion,'shake',1/30);
  assert.ok(brake.impulseX>0);
  assert.ok(motion.x>0);
  releaseTool(motion,'shake');
  advanceTool(motion,'shake',1/30);
  assert.ok(Math.abs(motion.x)>0.1);
  for(let tick=0;tick<38;tick++)advanceTool(motion,'shake',1/30);
  assert.ok(Math.hypot(motion.x,motion.y)<0.1);
  assert.ok(Math.hypot(motion.velocityX,motion.velocityY)<0.2);
});

test('吧勺沿投影轨道绕杯，越过角度边界时平顺跟随',()=>{
  const view=new GlassProjection(toolGlasses.stir,boundedView(19,13));
  const motion=createToolMotion();
  const start=2.91;
  motion.spoon=start;
  grabTool(motion,'stir',view,spoonPoints(view,start,0).grip);
  guideTool(motion,'stir',view,spoonPoints(view,-2.86,0).grip);
  const target=motion.targetSpoon;
  assert.ok(target>Math.PI&&target-start<0.65);
  const step=advanceTool(motion,'stir',1/30);
  assert.ok(step.turn>0&&motion.spoon<target);
  const before=motion.spoon;
  releaseTool(motion,'stir');
  advanceTool(motion,'stir',1/30);
  assert.ok(motion.spoon>before);
  for(let tick=0;tick<25;tick++)advanceTool(motion,'stir',1/30);
  assert.ok(Math.abs(motion.spoon-motion.targetSpoon)<0.005);
});
