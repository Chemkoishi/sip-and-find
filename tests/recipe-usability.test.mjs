import test from 'node:test';
import assert from 'node:assert/strict';
import recipes from '../web/data/recipes.mjs';
import {findRecipes,matchRecipe,groupMatches} from '../web/core/matching.mjs';
import {stockLevels,withAmounts,shoppingGaps} from '../web/core/stock.mjs';
import {addShopping,shoppingAmount} from '../web/core/shopping.mjs';
import {catalog} from '../web/core/catalog.mjs';
import {scaleAmount,referenceMeasure} from '../web/core/units.mjs';
import {recipeArt} from '../web/recipe-art.mjs';
import {assessPractice,assessFormula,rankCocktails} from '../web/lab/scoring.mjs';
import {techniqueReview} from '../web/lab/technique.mjs';
import {commonRecipeBank} from '../web/lab/recipe-bank.mjs';
import {glassById,glasses} from '../web/lab/glass-shapes.mjs';
import {planBatch,perGlass} from '../web/lab/batch.mjs';
import {labIngredientIndex,visualDose} from '../web/lab/ingredients.mjs';
import {practiceAttempt,validatePracticeAttempts} from '../web/lab/practice-review.mjs';
const bank=commonRecipeBank(recipes);
const index=new Map(labIngredientIndex(catalog,new Map()).map(item=>[item.id,item]));
const get=id=>recipes.find(r=>r.id===id);
const materials=['gin','tonic','ice'];
const levels=(gin,tonic={value:1,unit:'L'})=>stockLevels({materials,quantities:{gin,tonic}},materials);
const ginTonic=get('ba-gin-tonic');
const ginMatch=matchRecipe(ginTonic,materials);
const dose=(id,quantity)=>({id,quantity,unit:'ml'});

test('酒谱忽略重音与间隔符，精确命中优先，最近浏览保留访问顺序',()=>{
  for(const q of ['Pina Colada','PIÑA colada','pi-na colada','椰林飘香']){
    assert.equal(groupMatches(findRecipes(recipes,{query:q,browse:true}))[0].recipe.name,'椰林飘香');
  }
  assert.equal(findRecipes(recipes,{query:'金汤力'})[0].recipe.name,'金汤力');
  const ids=['mojito','negroni','alexander'];
  assert.deepEqual(findRecipes(ids.map(get),{browse:true,preserveOrder:true}).map(m=>m.recipe.id),ids);
});

test('三种库存状态按份数和实际单位判断，缺口只加入一次，未知不作零处理',()=>{
  const ready=levels({value:6,unit:'cl'});
  assert.equal(withAmounts(ginMatch,ready).readiness,'enough');
  assert.equal(withAmounts(ginMatch,ready,2).short[0].gap,'还差 60 mL');
  for(const q of [undefined,{value:1,unit:'瓶'}])assert.equal(withAmounts(ginMatch,levels(q)).readiness,'unknown');
  const low=withAmounts(ginMatch,levels({value:5,unit:'ml'}));
  assert.equal(low.materialStatus.get(ginTonic.ingredients[0]).gap,'还差 55 mL');
  const list=[];
  for(const row of shoppingGaps(low))addShopping(list,row.item);
  assert.equal(shoppingAmount(list[0]),'55 ml');
  const profile={materials,quantities:{gin:{value:0,unit:'mL'}}};
  assert.equal(findRecipes([ginTonic],{materials,profile,mode:'strict'}).length,0);
  assert.equal(findRecipes([ginTonic],{materials,profile,mode:'fuzzy'})[0].gaps,1);
});

test('库存规格可用品牌余额，同一瓶不能重复计入，替代原料优先选量足的一项',()=>{
  const selected=['gin-london-dry','vodka'];
  const table=stockLevels({materials:selected,quantities:{'gin-london-dry':{value:50,unit:'ml'},vodka:{value:1,unit:'L'}}},selected);
  const inspect=ingredients=>withAmounts(matchRecipe({ingredients},selected),table);
  assert.equal(inspect([{id:'gin',amount:'30 ml'},{id:'gin-london-dry',amount:'30 ml'}]).short[0].gap,'还差 10 mL');
  assert.equal(inspect([{id:'gin',anyOf:['gin','vodka'],amount:'60 ml'}]).readiness,'enough');
});

test('酒谱、清单、练习共用计量解析，对歧义计数不打分',()=>{
  const syrup=get('bees-knees').ingredients.find(i=>i.amount==='2 teaspoons');
  assert.equal(scaleAmount(syrup,2,'ml').text,'20 ml');
  assert.equal(referenceMeasure('6/8 pcs'),null);
  assert.equal(scaleAmount({id:'mint',amount:'6/8 pcs'},2).scaled,false);
  for(const r of bank)for(const item of r.ingredients.filter(i=>!i.optional&&i.id!=='ice')){
    const ref=referenceMeasure(item.amount);
    if(!ref?.unit)continue;
    const doubled=scaleAmount(item,2);
    assert.ok(doubled.scaled,r.id+' '+item.amount);
  }
});

test('247 款的分杯预判在 1、2、4 倍下均能容纳已知液量，冰按杯计算',()=>{
  const glass=glassById('rocks');
  const ice=visualDose({quantity:1,unit:'cube',iceShape:'cube'},index.get('ice'));
  const drink=visualDose(dose('gin',120),index.get('gin'));
  assert.equal(perGlass(drink,4).milliliters,30);
  assert.equal(perGlass(ice,4),ice);
  const contents={effects:[ice],visibleMl:0};
  const n=planBatch(assessFormula(get('negroni'),[],undefined,4).rows,index,glass,contents,4);
  assert.ok(n.overflow&&n.capacity<300);assert.equal(n.suggested,4);
  assert.equal(n.total,360);
  for(const r of bank)for(const count of [1,2,4]){
    const rows=assessFormula(r,[],undefined,count).rows;
    for(const vessel of glasses){
      const p=planBatch(rows,index,vessel,{effects:[],visibleMl:0},count);
      assert.ok(p.total/p.suggested<=p.capacity+1e-8,r.id);
    }
  }
});

test('手法记录跟随版本，苏打水顺序与实际混合可核对，旧复盘不会被误解',()=>{
  const r=get('gin-fizz'),doses=[dose('gin',45),dose('lemon-juice',30),dose('syrup',10),{id:'ice',quantity:1,unit:'cube'},dose('soda',15)];
  const ok=assessPractice(r,doses,undefined,1,'collins',[{mode:'shake',after:4}]);
  assert.equal(ok.technique.score,100);
  assert.ok(techniqueReview(r,doses,[{mode:'shake',after:5}]).score<100);
  assert.ok(techniqueReview(r,doses,[{mode:'stir',after:4}]).score<100);
  const entry=practiceAttempt({...ok,glassCount:2},1,id=>id,'verified');
  assert.equal(validatePracticeAttempts([entry])[0].technique.score,100);
  assert.throws(()=>validatePracticeAttempts([{...entry,technique:{checks:['invalid'],ungraded:[],score:130}}]));
  assert.equal(techniqueReview({methods:['blend'],ingredients:[]},[],[]).score,null);
});

test('精确的种类组合仍识别为尼格罗尼，但严重偏量无法获得高分',()=>{
  for(const n of [1,7,12,18]){
    const {matches}=rankCocktails(bank,[dose('gin',n),dose('campari',30),dose('sweet-vermouth',30)]);
    assert.equal(matches[0].recipe.id,'negroni');assert.ok(matches[0].score<85);
  }
});

test('酒谱依照成品杯型绘图，未知杯型保留中性色样，不直接嵌入配方文本',()=>{
  for(const [id,type] of [['negroni','rocks'],['bellini','flute'],['dry-martini','martini'],['moscow-mule','mule-mug']])
    assert.ok(recipeArt(get(id)).includes('data-shape="'+type+'"'));
  for(const glass of glasses)assert.ok(recipeArt({glass:glass.name,ingredients:[]}).includes('data-shape="'+glass.id+'"'));
  const neutral=recipeArt({ingredients:[],garnishText:'<script>bad</script>'});
  assert.match(neutral,/data-shape="unknown"/);assert.doesNotMatch(neutral,/script/);
});

test('参考译文保留可比原文，常见错误不再出现',()=>{
  const mojito=get('ba-parisien-mojito');
  assert.match(mojito.steps[0],/轻捣薄荷/);assert.match(mojito.steps[2],/半杯/);
  assert.match(mojito.source.originalSteps,/Muddle mint/);
  assert.match(get('ba-ramos-fizz').steps[2],/双重过滤/);
  assert.doesNotMatch(recipes.flatMap(r=>r.steps).join(' '),/混乱薄荷|在冰上建造玻璃|双重应变|石灰轮|摇床/);
});

test('原方明示的干摇顺序和碎冰要求独立核对，未说明冰型不扣分',()=>{
  const withIce=[dose('gin',55),{id:'ice',quantity:1,unit:'cube',iceShape:'cube'}];
  const dry=get('od-gin-sour');
  const check=events=>techniqueReview(dry,withIce,events).checks.find(c=>c.label==='干摇后加冰');
  assert.equal(check([{mode:'shake',after:2}]).pass,false);
  assert.equal(check([{mode:'shake',after:1},{mode:'shake',after:2}]).pass,true);
  const plan=get('ba-blue-hawaii');
  assert.equal(techniqueReview(plan,withIce).checks.find(c=>c.label==='冰型').pass,false);
  withIce[1].iceShape='crushed';
  assert.equal(techniqueReview(plan,withIce).checks.find(c=>c.label==='冰型').pass,true);
  assert.equal(techniqueReview(get('negroni'),withIce).checks.some(c=>c.label==='冰型'),false);
});
