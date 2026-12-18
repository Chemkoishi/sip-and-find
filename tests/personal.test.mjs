import test from 'node:test';
import assert from 'node:assert/strict';
import recipes from '../web/data/recipes.mjs';
import {byId,inventoryType} from '../web/core/catalog.mjs';
import {defaultData,validateData,parseBackup,exportBackup} from '../web/core/user-data.mjs';
import {familyProgress,filterAtlas,toggleMark,estimateTaste,tasteMatches,neutralTaste} from '../web/core/collection.mjs';
import {logSnapshot,addRevision,compareSnapshots} from '../web/core/journal.mjs';
import {restockOptions} from '../web/core/shopping.mjs';
import {lessons,recordLesson,complete,checkAnswer} from '../web/core/lessons.mjs';
import {assessPractice} from '../web/lab/scoring.mjs';
import {referenceMeasure} from '../web/core/units.mjs';
import {servingGlassOptions} from '../web/lab/serving-glass.mjs';
import {addDrink,partyPlan,partyText,addPlanToShopping} from '../web/core/party.mjs';
const all=new Map(recipes.map(r=>[r.id,r]));
const recipe=id=>all.get(id);
const date='2026-12-18T08:15:00.000Z';
const journal=()=>({id:'log-a',recipeId:'negroni',name:'尼格罗尼',at:date,note:'少一点',rating:4,servings:1});
const bar=(materials,quantities={})=>({id:'home',name:'家中',materials,quantities,tools:[]});

test('同名多版本共享图鉴，日记独立标记调过，取消想喝不丢失喜欢',()=>{
 const d=defaultData();
 const initial=familyProgress(recipes,d);assert.equal(initial.length,1313);
 const g=initial.find(g=>g.id==='negroni');assert.ok(g.versions.length>1);
 for(const key of ['want','like','want'])toggleMark(d.guide,g.id,key);
 d.logs.push({...journal(),recipeId:g.versions[1].id});
 const list=familyProgress(recipes,d);
 assert.equal(filterAtlas(list,'made','negroni').length,1);
 assert.equal(filterAtlas(list,'like','尼格罗尼').length,1);
 assert.equal(filterAtlas(list,'want','').length,0);
 assert.equal(filterAtlas(list,'new','').length,1312);
});

test('风味排序优先真实品鉴，四个维度和香气均影响结果',()=>{
 const data=defaultData();data.guide.palate={...neutralTaste(),aromas:['柑橘']};
 assert.ok(estimateTaste(recipe('margarita')).aromas.includes('柑橘'));
 assert.equal(estimateTaste({alcoholic:'non-alcoholic',ingredients:[{id:'gin',amount:'20 ml'}]}).strong,0);
 data.logs.push({...journal(),taste:structuredClone(data.guide.palate)});
 const recs=tasteMatches(recipes,data);
 assert.equal(recs[0].recipe.id,'negroni');assert.equal(recs[0].score,100);assert.equal(recs[0].recorded,true);
 assert.equal(new Set(recs.map(r=>r.recipe.familyId)).size,recs.length);
});

test('实调快照与历史版本不受后续配方修改影响，差异含用量、步骤和评分',()=>{
 const a=logSnapshot(recipe('negroni'),2);
 assert.equal(a.ingredients[0].amount,'60 ml');
 const guide=defaultData().guide;
 const first={...a,id:'user-cup',source:{id:'personal'}};
 addRevision(guide,null,first,'酸甜合适',5,()=>'rev-a');
 first.ingredients[0].amount='45 ml';first.steps[0]='新的步骤';
 addRevision(guide,first,first,'减了 15 ml',4,()=>'rev-b');
 const [before,after]=guide.versions;
 assert.equal(before.recipe.ingredients[0].amount,'60 ml');
 assert.equal(before.rating,5);assert.equal(after.rating,4);
 const diffs=compareSnapshots(before.recipe,after.recipe,id=>id);
 assert.deepEqual(diffs[0],['gin','60 ml','45 ml']);
 assert.equal(diffs[1][0],'步骤 1');
 assert.equal(recipe('negroni').ingredients[0].amount,'30 ml');
});

test('新增酒款仅计算净增，同款已有可做版本、不同规格和缺口均按实际情况处理',()=>{
 const required=(id,amount='10 ml')=>({id,amount});
 const first={id:'a',familyId:'same',ingredients:[required('gin'),required('tonic')]};
 const other={...first,id:'b',ingredients:[required('gin'),required('soda')]};
 const many=[first,other,{...other,id:'c',familyId:'new'}];
 const stock=bar(['gin','tonic']);
 const res=restockOptions(many,stock.materials,byId,stock,{new:['want']});
 assert.equal(res.find(x=>x.id==='soda').count,1);assert.equal(res[0].wanted,1);
 const low=bar(['gin','tonic'],{gin:{value:1,unit:'ml'}});
 const added=restockOptions(many,low.materials,byId,low);
 assert.equal(added.length,1);assert.equal(added[0].id,'gin');assert.equal(added[0].drinks[0].items[0].amount,'9 mL');
 const dark={id:'dark',ingredients:[required('rum-dark'),required('cola')]};
 assert.equal(restockOptions([dark],['rum-white','cola'],byId)[0].id,'rum-dark');
});

test('十堂课均能按选定版本完成，答题和已保存实操缺一不可',()=>{
 const learning={};assert.equal(lessons.length,10);
 for(const lesson of lessons){
   const r=recipe(lesson.id),glass=servingGlassOptions(r)[0];
   const ingredients=r.ingredients.map(item=>{
     const ref=referenceMeasure(item.amount);
     return {id:inventoryType(item.id),unit:ref?.kind??(item.id==='ice'?'cube':'ml'),quantity:ref?.low??1};
   });
   const ice=ingredients.find(i=>i.id==='ice');
   let doses=[...ice?[ice]:[],...ingredients.filter(i=>i!==ice)];
   const actions=[];
   if(lesson.id==='daiquiri'){
     doses=[...doses.slice(1),ice];
     actions.push({mode:'stir',after:doses.length-1});
   }
   if(lesson.id==='gin-fizz')doses=[...doses.filter(d=>d.id!=='soda'),doses.find(d=>d.id==='soda')];
   if(!r.methods.includes('layer'))actions.push({mode:r.methods.includes('shake')?'shake':'stir',after:doses.length-(lesson.id==='gin-fizz'?1:0)});
   const result=assessPractice(r,doses,byId,1,glass,actions);
   assert.equal(result.score,100,lesson.id);
   assert.equal(recordLesson(learning,result,2),null);
   assert.equal(recordLesson(learning,result,1),true);
   assert.equal(complete(learning,lesson),false);
   assert.equal(checkAnswer(learning,lesson,(lesson.answer+1)%3),false);
   checkAnswer(learning,lesson,lesson.answer);
   assert.ok(complete(learning,lesson));
   recordLesson(learning,{...result,score:20},1);assert.equal(learning[lesson.id].best,100);
 }
});
test('B-52 分层还核对倒入顺序，不能倒序通关',()=>{
 const d=['coffee-liqueur','liqueur-irish-cream','orange-brandy-liqueur'].map(id=>({id,quantity:15,unit:'ml'}));
 const r=assessPractice(recipe('ba-b-52'),d.reverse(),byId,1,'shot');
 assert.equal(recordLesson({},r,1),false);
});
test('多人混合酒单合并共用材料，原方出杯数、固定杯数、库存和重复加入清单均生效',()=>{
 const p={name:'聚会',id:'p',guests:4,drinks:[]};addDrink(p,recipe('negroni'));addDrink(p,recipe('dry-martini'));
 assert.equal(addDrink(p,recipe('dry-martini')),false);
 p.drinks[1].each=false;
 const stock=bar(['gin'],{gin:{value:5,unit:'cl'}});
 const plan=partyPlan(p,recipe,stock,byId);
 assert.equal(plan.cups,5);const gin=plan.ingredients.find(i=>i.id==='gin');
 assert.equal(gin.total,180);assert.equal(gin.buy,130);
 assert.match(partyText(p,plan,id=>id,'家中'),/需补 130 mL/);
 const list=[];for(let k=0;k<2;k++)addPlanToShopping(list,p,plan);
 assert.equal(list.find(x=>x.id==='gin').amounts[0].ml,130);
 p.drinks[0].yield=2;p.guests=8;
 assert.equal(partyPlan(p,recipe,stock,byId).ingredients.find(i=>i.id==='gin').buy,130);
 assert.equal(stock.quantities.gin.value,5);
});

test('聚会对未知余量不报精确缺口，保留定性用量和可选装饰',()=>{
 const p={name:'聚会',id:'p',guests:3,drinks:[]};addDrink(p,recipe('negroni'));
 const plan=partyPlan(p,recipe,bar(['gin']),byId);
 assert.equal(plan.ingredients.find(i=>i.id==='gin').check,true);
 assert.ok(!plan.missing.some(i=>i.id==='gin'));
 assert.equal(plan.ingredients.find(i=>i.id==='ice').totalText,'适量');
 assert.equal(plan.optional[0].item.id,'orange-slice');
});

test('旧备份兼容，拒绝无效酒单、风味、进度、快照与外部照片地址',()=>{
 const d=defaultData();delete d.guide;
 assert.deepEqual(parseBackup(exportBackup(d)).guide,defaultData().guide);
 const c=defaultData();c.logs.push(journal());
 for(const mutate of [
   x=>x.guide.marks.a=['bad'],x=>x.guide.palate={...neutralTaste(),bitter:8},
   x=>x.guide.learning.a={quiz:true,passed:true,best:200},
   x=>x.guide.parties=[{id:'a',name:'宴会',guests:-2,drinks:[]}],
   x=>x.logs[0].photo='https://example.org/file.jpg',x=>x.logs[0].mix={}
 ]){
   const t=structuredClone(c);mutate(t);assert.throws(()=>validateData(t));
 }
});
