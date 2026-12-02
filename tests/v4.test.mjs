import test from 'node:test';
import assert from 'node:assert/strict';
import recipes from '../web/data/recipes.mjs';
import library from '../web/data/library-meta.mjs';
import {findRecipes,matchRecipe} from '../web/core/matching.mjs';
import {byId,stockClasses,inventoryType} from '../web/core/catalog.mjs';
import {recipeSteps,practiceSteps} from '../web/core/recipe-text.mjs';
import {seriesRepresentatives,sameNameVersions} from '../web/core/classics.mjs';
import {defaultData,parseBackup,exportBackup} from '../web/core/user-data.mjs';

const recipe = id => recipes.find(r=>r.id===id);
test('君度归入三秒橙酒，蓝橙与未细分橙酒不能补足君度规格',()=>{
  const r=recipe('pub-cosmopolitan');
  const materials=['vodka-citron','orange-triple-sec','lime-juice','cranberry-cocktail','ice'];
  const [found]=findRecipes([r],{materials,mode:'strict'});
  assert.ok(found.complete);
  assert.deepEqual(found.groupMatched.map(i=>i.id),['orange-cointreau']);
  assert.equal(found.materialStatus.get(r.ingredients[1]).id,'orange-triple-sec');
  assert.equal(matchRecipe(r,['vodka-citron','extra-blue-curacao',...materials.slice(2)]).complete,false);
  assert.equal(matchRecipe(r,['vodka-citron','stock-orange',...materials.slice(2)]).complete,false);
  assert.equal(matchRecipe(r,['vodka-citron','extra-grand-marnier',...materials.slice(2)]).complete,false);
  assert.equal(matchRecipe(r,['vodka','orange-cointreau',...materials.slice(2)]).complete,false);
  assert.equal(matchRecipe(r,['vodka-citron','orange-cointreau',...materials.slice(2)]).groupMatched.length,0);
});
test('黑、白、金朗姆各自匹配，源方指定高斯林归入黑朗姆',()=>{
  const dark=recipe('dark-n-stormy');
  const mojito=recipe('mojito');
  const build=(id)=>[id,'ginger-beer','ice'];
  assert.ok(matchRecipe(dark,build('rum-dark')).complete);
  assert.match(dark.ingredients[0].originalName,/Goslings/);
  assert.equal(inventoryType('extra-goslings-rum'),'rum-dark');
  assert.equal(inventoryType('rum-amber'),'extra-gold-rum');
  assert.equal(inventoryType('rum-white'),'rum-white');
  for(const id of ['rum-white','extra-gold-rum','stock-rum','extra-rum','extra-blackstrap-rum'])
    assert.equal(matchRecipe(dark,build(id)).complete,false,id);
  const mojitoMaterials=['lime-juice','mint','ice','sugar','soda'];
  assert.ok(matchRecipe(mojito,['rum-white',...mojitoMaterials]).complete);
  assert.equal(matchRecipe(mojito,['rum-dark',...mojitoMaterials]).complete,false);
  assert.equal(matchRecipe({ingredients:[{id:'extra-rum'}]},['rum-dark']).complete,true);
});
test('各类材料按规格归品牌，关系唯一并保留会影响配方的差别',()=>{
  const members=stockClasses.flatMap(group=>group.members);
  assert.equal(new Set(members).size,members.length);
  assert.deepEqual([...new Set(stockClasses.map(group=>group.category))].sort(),['base','garnish','juice','liqueur','other']);
  const matches=(required,provided)=>matchRecipe({ingredients:[{id:required}]},[provided]).complete;
  assert.ok(matches('gin-london-dry','gin-bombay-sapphire'));
  assert.equal(matches('gin-london-dry','extra-old-tom-gin'),false);
  assert.equal(matches('gin-london-dry','stock-gin'),false);
  assert.ok(matches('coffee-kahlua','coffee-tia-maria'));
  assert.ok(matches('extra-coconut-cream-coco-lopez','extra-cream-of-coconut'));
  assert.equal(matches('extra-coconut-cream-coco-lopez','coconut-cream'),false);
  assert.ok(matches('extra-sprite-to-fill-rest-of-glass','extra-lemon-lime-soda'));
  assert.equal(matches('extra-sprite-to-fill-rest-of-glass','soda'),false);
  assert.equal(matches('ginger-beer','extra-ginger-ale'),false);
  assert.equal(matches('cranberry-cocktail','cranberry-unsweetened'),false);
  assert.ok(matches('extra-maraschino-cherry-garnish','maraschino-garnish-cherry'));
  assert.equal(matches('extra-maraschino-cherry-garnish','extra-brandied-cherry'),false);
  assert.equal(matchRecipe({ingredients:[{id:'campari'}]},['aperol']).complete,false);
  for(const r of recipes)for(const i of r.ingredients)assert.ok(!byId[i.id].inventoryOnly);
});
test('全库有双语步骤，社区参考译文在切换和跟做中对齐到同一来源步骤',()=>{
  for(const r of recipes){
    const text=recipeSteps(r);
    assert.ok(text.original.length,r.id);
    assert.ok(text.chinese.length,r.id);
    assert.equal(text.availableCount,text.chinese.length,r.id);
    assert.ok(text.chinese.every(s=>/\p{Script=Han}/u.test(s)),r.id);
    if(text.aligned)assert.equal(text.chinese.length,text.original.length,r.id);
  }
  const r=recipe('ba-1934-cosmo');
  const a=practiceSteps(r,'zh'),b=practiceSteps(r,'original'),c=practiceSteps(r,'both');
  assert.ok(a[0].text.includes('摇酒'));
  assert.ok(b[0].text.includes('shaker'));
  assert.equal(c[0].original,b[0].text);
});
test('系列变体可打开其原方，命名与用料不会被默认版覆盖',()=>{
  assert.ok(library.v4.publishedVersions>=58);
  const base=recipe('margarita');
  assert.ok(sameNameVersions(base,recipes).some(r=>r.id==='pub-margarita'));
  const related=seriesRepresentatives(base,recipes).map(v=>v.recipe);
  assert.ok(related.some(r=>r.familyId==='frozen-margarita'&&r.methods.includes('blend')));
  const tommy=related.find(r=>r.familyId==='tommy-s-margarita');
  assert.ok(tommy.ingredients.some(i=>i.id==='extra-agave-syrup'));
  assert.ok(!tommy.ingredients.some(i=>byId[i.id].category==='liqueur'));
  assert.ok(library.v4.series.every(series=>series.versions>=3));
});
test('第三版收藏、日记和最近浏览迁移到保留原出处的重复项，酒柜与语言可备份',()=>{
  const data=defaultData();
  data.selection.materials=['stock-rum','extra-old-tom-gin'];
  data.preferences.recipeLanguage='both';
  data.favorites=['ba-corpse-reviver-2','corpse-reviver-2','cdb-11728'];
  data.recent=[{recipeId:'od-pink-gin',at:'2026-12-01'}];
  data.logs=[{id:'old-log',recipeId:'cdb-11728',name:'马天尼',note:'留存',rating:4,servings:1,at:'2026-12-01'}];
  const restored=parseBackup(exportBackup(data));
  assert.deepEqual(restored.favorites,['corpse-reviver-2','cdb-11005']);
  assert.equal(restored.logs[0].recipeId,'cdb-11005');
  assert.equal(restored.recent[0].recipeId,'cdb-11936');
  assert.deepEqual(restored.selection.materials,data.selection.materials);
  assert.equal(inventoryType(restored.selection.materials[0]),'extra-rum');
  assert.equal(restored.preferences.recipeLanguage,'both');
});
