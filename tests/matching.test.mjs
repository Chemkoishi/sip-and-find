import test from 'node:test';
import assert from 'node:assert/strict';
import library from '../web/data/recipes.mjs';
import {readFileSync} from 'node:fs';
const seedIds=new Set(JSON.parse(readFileSync(new URL('./fixtures/seed-ids.json',import.meta.url),'utf8')));
const recipes=library.filter(r=>seedIds.has(r.id));
import {catalog,byId,normalizeName} from '../web/core/catalog.mjs';
import {matchRecipe,findRecipes} from '../web/core/matching.mjs';
const recipe=id=>recipes.find(r=>r.id===id);
test('配方库至少30款，材料/方法/来源可追溯且无重复标识',()=>{
 assert.ok(recipes.length>=30);assert.equal(new Set(recipes.map(r=>r.id)).size,recipes.length);
 assert.equal(new Set(catalog.map(i=>i.id)).size,catalog.length);
 for(const r of recipes){
  assert.ok(r.source.url.startsWith('https://iba-world.com/iba-cocktail/'));
  assert.ok(r.source.originalIngredients.length>=2);
  assert.ok(r.steps.length>=2);
  for(const i of [...r.ingredients,...r.garnishes]){assert.ok(byId[i.id]);assert.ok(i.amount);for(const id of i.anyOf??[])assert.ok(byId[id]);}
  for(const id of r.methods)assert.equal(byId[id]?.category,'method');
 }
});
test('未选择材料时显示全部；只有做法时按做法过滤',()=>{
 assert.equal(findRecipes(recipes,{mode:'strict'}).length,36);
 const results=findRecipes(recipes,{mode:'strict',methods:['blend']});assert.deepEqual(results.map(m=>m.recipe.id),['pina-colada']);
});
test('严格匹配检查必需材料；库存有多余材料仍然匹配',()=>{
 const materials=['gin','dry-vermouth','ice'];
 assert.ok(findRecipes(recipes,{materials,mode:'strict'}).some(m=>m.recipe.id==='dry-martini'));
 assert.ok(findRecipes(recipes,{materials:[...materials,'vodka','orange-juice'],mode:'strict'}).some(m=>m.recipe.id==='dry-martini'));
 assert.ok(!findRecipes(recipes,{materials:['gin','dry-vermouth'],mode:'strict'}).some(m=>m.recipe.id==='dry-martini'));
});
test('装饰、可选蛋清不阻止匹配；莫吉托薄荷属于必需材料',()=>{
 assert.ok(matchRecipe(recipe('whiskey-sour'),['bourbon','lemon-juice','syrup','ice']).complete);
 const materials=['rum-white','lime-juice','sugar','soda','ice'];
 assert.deepEqual(matchRecipe(recipe('mojito'),materials).missing.map(i=>i.id),['mint']);
 assert.ok(matchRecipe(recipe('mojito'),[...materials,'mint']).complete);
});
test('模糊匹配按满足比例降序、同分时优先缺料少；缺料正确',()=>{
 const found=findRecipes(recipes,{materials:['gin','lemon-juice','ice']});
 for(let n=1;n<found.length;n++){assert.ok(found[n-1].ratio>=found[n].ratio);if(found[n-1].ratio===found[n].ratio)assert.ok(found[n-1].missing.length<=found[n].missing.length);}
 const m=found.find(m=>m.recipe.id==='white-lady');assert.deepEqual(m.missing.map(i=>i.id),['orange-triple-sec']);assert.equal(m.ratio,.75);
});
test('做法多选采用并集，始终作为过滤条件',()=>{
 const found=findRecipes(recipes,{materials:['gin'],methods:['shake','blend']});
 assert.ok(found.length>1);assert.ok(found.every(m=>m.recipe.methods.some(id=>['shake','blend'].includes(id))));
 assert.ok(found.some(m=>m.recipe.id==='pina-colada'));
 assert.deepEqual(findRecipes(recipes,{methods:['layer']}).map(m=>m.recipe.id),['tequila-sunrise']);
});
test('支持中英文搜索；搜索条件与做法条件同时生效',()=>{
 assert.deepEqual(findRecipes(recipes,{query:'玛格丽特'}).map(m=>m.recipe.id),['margarita']);
 assert.deepEqual(findRecipes(recipes,{query:'DAIQUIRI'}).map(m=>m.recipe.id),['daiquiri']);
 assert.deepEqual(findRecipes(recipes,{query:'DAIQUIRI',methods:['stir']}),[]);
});
test('无匹配返回空数组，切换模糊后显示可补料的配方',()=>{
 assert.equal(findRecipes(recipes,{materials:['gin'],mode:'strict'}).length,0);
 assert.equal(findRecipes(recipes,{materials:['gin'],mode:'fuzzy'}).length,36);
});
test('指定基酒子类型不会互相冒充；确有替代选项时允许替代',()=>{
 assert.equal(matchRecipe(recipe('whiskey-sour'),['scotch','lemon-juice','syrup','ice']).complete,false);
 assert.equal(matchRecipe(recipe('old-fashioned'),['rye','sugar-cube','bitters','water','ice']).complete,true);
 assert.equal(matchRecipe(recipe('cosmopolitan'),['vodka','orange-liqueur','lime-juice','cranberry-juice','ice']).complete,false);
});
test('名称别名统一；椰子利口酒与椰子奶油不会误判',()=>{
 assert.equal(normalizeName('君度'),'orange-cointreau');assert.equal(normalizeName('糖浆'),'syrup');
 assert.equal(normalizeName('orange liqueur'),'orange-liqueur');assert.equal(normalizeName('Bourbon'),'bourbon');
 assert.equal(matchRecipe(recipe('pina-colada'),['rum-white','coconut-liqueur','pineapple-juice','ice']).complete,false);
});
test('浏览全部酒谱忽略库存和做法但保留搜索',()=>{
 assert.equal(findRecipes(recipes,{browse:true,materials:['gin'],methods:['layer'],mode:'strict'}).length,36);
 assert.equal(findRecipes(recipes,{browse:true,query:'Negroni'}).length,1);
});
