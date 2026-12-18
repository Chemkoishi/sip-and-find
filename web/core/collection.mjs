import {byId,inventoryType} from './catalog.mjs';
import {normalizeDrinkName} from './name-lookup.mjs';
import {referenceMeasure} from './units.mjs';

export const flags={want:'想喝',made:'调过',like:'喜欢',master:'已掌握'};
export const axes={sweet:'甜',sour:'酸',bitter:'苦',strong:'烈'};
const aromaRules={
  柑橘:/lime|lemon|orange|grapefruit|triple-sec|curacao|柑橘|青柠|柠檬|西柚|橙汁/,
  果香:/juice|fruit|apple|peach|berry|pineapple|mango|grenadine|果汁|草莓|菠萝/,
  草本:/mint|gin(?!ger)|herbal|chartreuse|vermouth|basil|absinthe|薄荷|草本|味美思/,
  花香:/elderflower|violette|rose-|jasmine|lavender|hibiscus|接骨木|花香|玫瑰/,
  木质:/whisk|bourbon|rye|scotch|cognac|brandy|rum-dark|木质|威士忌|白兰地/,
  香料:/cinnamon|ginger|nutmeg|pepper|clove|spice|bitters|肉桂|生姜|姜汁/,
  烘焙:/coffee|espresso|cacao|chocolate|咖啡|可可|巧克力/,
  奶香:/cream|milk|coconut|yogurt|奶油|椰|牛奶/
};
export const aromas=Object.keys(aromaRules);
export const neutralTaste=()=>({sweet:2,sour:2,bitter:1,strong:2,aromas:[]});
export const familyKey=r=>r.familyId??r.id;
export function emptyGuide(){
  return {marks:{},palate:null,versions:[],learning:{},parties:[],activeParty:''};
}
export function toggleMark(guide,id,key){
  if(!Object.hasOwn(flags,key))return;
  const set=new Set(guide.marks[id]??[]);
  if(set.has(key))set.delete(key);else set.add(key);
  if(set.size)guide.marks[id]=[...set];else delete guide.marks[id];
}

export function familyProgress(recipes,data){
  const byRecipe=new Map(),groups=new Map();
  for(const r of recipes){
    const id=familyKey(r);
    byRecipe.set(r.id,id);
    if(!groups.has(id))groups.set(id,{id,recipe:r,versions:[],marks:new Set(data.guide.marks[id]??[]),tried:0});
    const group=groups.get(id);
    group.versions.push(r);
    if(r.dataQuality?.status==='complete'&&group.recipe.dataQuality?.status!=='complete')group.recipe=r;
  }
  for(const entry of data.logs){
    const g=groups.get(byRecipe.get(entry.recipeId)??entry.familyId);
    if(g){g.tried++;g.marks.add('made');}
  }
  return [...groups.values()];
}
export function filterAtlas(groups,filter,query){
  const text=normalizeDrinkName(query);
  return groups.filter(g=>(filter==='all'||(filter==='new'?!g.marks.size:g.marks.has(filter)))&&
    (!text||g.versions.some(r=>[r.name,r.english,r.originalName,...r.aliases??[]].some(n=>normalizeDrinkName(n).includes(text)))));
}

// These are rough taste cues, not measured strength or ABV. Never write them
// into a tasting log unless the user explicitly enters their own assessment.
export function estimateTaste(recipe,materials=byId){
  let sweet=0,sour=0,bitter=0,spirit=0,liquid=0;
  const scents=new Set();
  for(const ing of recipe.ingredients){
    if(ing.optional||ing.id==='ice')continue;
    const id=inventoryType(ing.id),material=materials[id]??materials[ing.id];
    const label=[id,ing.id,material?.name].join(' ').toLowerCase();
    const amount=referenceMeasure(ing.amount);
    const n=amount?.kind==='ml'?amount.low:0;
    const base=material?.category==='base',liqueur=material?.category==='liqueur';
    liquid+=n;
    if(base)spirit+=n;
    if(liqueur)spirit+=n*.55;
    if(/syrup|sugar|honey|grenadine|糖浆|蜂蜜/.test(label))sweet+=n>20?3:2;
    else if(liqueur||/pineapple|mango|cola|peach|甜/.test(label))sweet++;
    if(/lime|lemon|青柠|柠檬/.test(label))sour+=n>=20?4:2;
    else if(/grapefruit|cranberry|西柚|蔓越莓/.test(label))sour+=2;
    if(/campari|fernet|金巴利/.test(label))bitter+=4;
    else if(/bitters|tonic|espresso|aperol|amaro|coffee|苦精|咖啡/.test(label))bitter+=2;
    for(const [term,re] of Object.entries(aromaRules))if(re.test(label))scents.add(term);
  }
  const clamp=x=>Math.min(5,Math.max(0,Math.round(x)));
  const strong=recipe.alcoholic==='non-alcoholic'?0:clamp(liquid?5*spirit/liquid:0);
  return {sweet:clamp(sweet),sour:clamp(sour),bitter:clamp(bitter),strong,aromas:[...scents]};
}

export function tasteMatches(recipes,data,materials=byId){
  const target=data.guide.palate;
  if(!target)return [];
  const tasted=new Map();
  for(const log of data.logs)if(log.taste&&(!tasted.has(log.recipeId)||Date.parse(tasted.get(log.recipeId).at)<Date.parse(log.at)))tasted.set(log.recipeId,log);
  const unique=new Map();
  for(const r of recipes){
    if(r.dataQuality?.status==='incomplete')continue;
    const id=familyKey(r),log=tasted.get(r.id),taste=log?.taste??estimateTaste(r,materials);
    const delta=Object.keys(axes).reduce((n,k)=>n+Math.abs(target[k]-taste[k]),0);
    const common=target.aromas.filter(a=>taste.aromas.includes(a));
    const aroma=target.aromas.length?common.length/target.aromas.length:1;
    const score=Math.round((1-delta/20)*(target.aromas.length?75:100)+(target.aromas.length?25*aroma:0));
    const row={recipe:r,score,common,taste,recorded:!!log};
    const old=unique.get(id);
    if(!old||row.recorded&&!old.recorded||row.recorded===old.recorded&&score>old.score)unique.set(id,row);
  }
  return [...unique.values()].sort((a,b)=>b.score-a.score||Number(b.recorded)-Number(a.recorded));
}

export function validTaste(value){
  return value&&Object.keys(axes).every(k=>Number.isInteger(value[k])&&value[k]>=0&&value[k]<=5)&&
    Array.isArray(value.aromas)&&value.aromas.length<=aromas.length&&value.aromas.every(a=>aromas.includes(a));
}
