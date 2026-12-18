import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../web/core/catalog.mjs';
import {labIngredientIndex,visualDose,allowsContinuousPour} from '../web/lab/ingredients.mjs';
import {pourSource,sourceIcon} from '../web/lab/pour-sources.mjs';
import {createPourMeter,readPour,squeezeStroke,HOLD_RATE_ML_PER_SECOND} from '../web/lab/pour-meter.mjs';
import {opticalSample} from '../web/lab/optics.mjs';

const inventory=labIngredientIndex(catalog,new Map());
const lookup=id=>inventory.find(x=>x.id===id);
const effect=id=>visualDose({id,quantity:30,unit:'ml'},lookup(id));
const drinkColor=id=>opticalSample(effect(id).look.optics,.7).rgb;
test('酒瓶按库存规格选外观，不向画布或图标嵌入品牌文字',()=>{
  const alcohol=inventory.filter(x=>['base','liqueur'].includes(x.category));
  assert.ok(alcohol.length>=215);
  const profiles=new Set();
  for(const item of alcohol){
    assert.equal(item.source.kind,'bottle',item.id);
    assert.ok(!['spirit','liqueur'].includes(item.source.key),item.id);
    assert.doesNotMatch(sourceIcon(item.source),/<text|<image|href|url\(|script/i);
    profiles.add(item.source);
  }
  assert.ok(profiles.size>=50);
  const distinct=['gin','gin-london-dry','vodka','rum-white','extra-gold-rum','rum-dark','bourbon','tequila','cognac','campari','aperol','orange-triple-sec','coffee-liqueur'];
  assert.equal(new Set(distinct.map(id=>effect(id).source.body)).size,distinct.length);
  assert.deepEqual(drinkColor('gin'),drinkColor('vodka'));
  assert.notEqual(effect('gin').source.body,effect('vodka').source.body);
  assert.equal(effect('extra-lime-vodka').source.kind,'bottle');
  assert.equal(effect('extra-limoncello').source.kind,'bottle');
});

test('果汁以手压器、玻璃壶或纸盒呈现，自定义果汁和额外原料也能识别',()=>{
  const juices=inventory.filter(item=>item.category==='juice');
  assert.ok(juices.length>=54);
  for(const item of juices){
    assert.ok(['press','carton','pitcher'].includes(item.source.kind),item.id);
    if(allowsContinuousPour(item))assert.equal(effect(item.id).source,item.source);
  }
  assert.equal(effect('lime-juice').source.key,'lime');
  assert.equal(effect('lemon-juice').source.kind,'press');
  assert.equal(effect('extra-lemon-juiced').source.kind,'press');
  assert.equal(effect('orange-juice').source.kind,'carton');
  assert.equal(effect('pineapple-juice').source.kind,'pitcher');
  assert.notDeepEqual(drinkColor('extra-apple-juice'),drinkColor('water'));
  assert.notDeepEqual(drinkColor('extra-grape-juice'),drinkColor('water'));
  assert.equal(effect('syrup').source.kind,'squeeze');
  assert.equal(effect('cola').source.kind,'can');
  assert.equal(effect('cream').source.kind,'pitcher');
  const custom={category:'juice',id:'user-cup',name:'自制果汁'};
  assert.equal(pourSource(custom).kind,'pitcher');
  assert.equal(pourSource({...custom,name:'鲜榨柠檬汁'}).kind,'press');
  assert.equal(effect('extra-strawberry-juice-powder').phase,'solid');
});

test('压榨时压杆闭合、出汁加速，松开时只记录已经流出的量',()=>{
  const hold=createPourMeter(0,300,null,true);
  const cycle=hold.strokeMs;
  assert.ok(squeezeStroke(cycle*.62,cycle).closure>.99);
  assert.equal(squeezeStroke(cycle,cycle).closure,0);
  const first=readPour(hold,cycle*.2).ml;
  const middle=readPour(hold,cycle*.6).ml-readPour(hold,cycle*.4).ml;
  assert.ok(middle>first*2);
  assert.equal(readPour(hold,cycle*2).ml,HOLD_RATE_ML_PER_SECOND*cycle*2/1000);
  assert.deepEqual(readPour(createPourMeter(5,2.536,null,true),500),{ml:2.53,done:true});
  assert.equal(createPourMeter(10,25,30,true),null);
});
test('小剂量、多次压榨和批量目标均连续递增、最终剂量准确且不超杯',()=>{
  for(const amount of [.01,.35,15,25,30,30.01,45,60,90,170,420]){
    const meter=createPourMeter(300,amount,amount,true);
    let previous=0;
    for(let ms=0;ms<meter.duration;ms+=13){
      const sample=readPour(meter,300+ms);
      assert.ok(sample.ml>=previous&&sample.ml<=amount);
      previous=sample.ml;
    }
    assert.deepEqual(readPour(meter,300+meter.duration),{ml:amount,done:true});
  }
  const bottle=createPourMeter(100,150);
  assert.equal(readPour(bottle,600).ml,16);
});
