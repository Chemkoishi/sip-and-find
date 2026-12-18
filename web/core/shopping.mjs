import {matchRecipe} from './matching.mjs';
import {inventoryType} from './catalog.mjs';
import {parseAmount,scaleAmount,formatNumber} from './units.mjs';
import {withAmounts,stockLevels,shoppingGaps} from './stock.mjs';

// Net new drinks under a single purchase. A second source for a drink
// already possible in this cabinet does not count as an unlock.
export function restockOptions(recipes,materials,materialMap,profile,marks={}){
 const selected=new Set(materials),levels=stockLevels(profile,selected);
 const ready=new Set(),byProduct=new Map();
 if(!selected.size)return [];
 for(const r of recipes){
   const family=r.familyId??r.id;
   if(ready.has(family))continue;
   const basic=matchRecipe(r,selected,materialMap);
   const missing=basic.missing;
   if(missing.length>1&&!missing[0].anyOf&&missing.every(i=>!i.anyOf)&&
     missing.some(i=>materialMap[i.id]?.category!==materialMap[missing[0].id]?.category))continue;
   const m=withAmounts(basic,levels);
   if(!m.gaps){ready.add(family);continue;}
   const gaps=shoppingGaps(m);
   const requirements=gaps.map(g=>g.item);
   const candidates=new Set(requirements.flatMap(i=>i.anyOf??[i.id]).map(inventoryType));
   for(const id of candidates){
     if(!matchRecipe({ingredients:requirements},[id],materialMap).complete)continue;
     if(!byProduct.has(id))byProduct.set(id,new Map());
     const versions=byProduct.get(id);
     if(!versions.has(family))versions.set(family,{recipe:r,items:requirements,wanted:marks[family]?.includes('want')??false});
   }
 }
 const result=[];
 for(const [id,variants] of byProduct){
   const drinks=[...variants].filter(([family])=>!ready.has(family)).map(([,item])=>item)
     .sort((a,b)=>Number(b.wanted)-Number(a.wanted));
   if(drinks.length)result.push({id,drinks,count:drinks.length,wanted:drinks.filter(x=>x.wanted).length});
 }
 return result.sort((a,b)=>b.count-a.count||b.wanted-a.wanted||a.id.localeCompare(b.id));
}
export function shoppingSuggestions(recipes,materials,materialMap){
 return restockOptions(recipes,materials,materialMap).map(({id,count})=>({id,count}));
}
export function addShopping(list,ingredient,{factor=1,recipeName='',id=ingredient.id}={}){
 const amount=scaleAmount(ingredient,factor,'original').text,parsed=parseAmount(amount);
 const alternatives=ingredient.anyOf?.length>1?ingredient.anyOf:[];
 const existing=list.find(x=>x.id===id&&!x.checked);
 const item=existing??{id,checked:false,amounts:[],notes:[]};
 if(parsed?.volume){const prior=item.amounts.find(x=>x.ml!==undefined);if(prior)prior.ml+=parsed.ml;else item.amounts.push({ml:parsed.ml});}
 else if(amount&&!item.amounts.some(x=>x.text===amount))item.amounts.push({text:amount});
 const note=[recipeName,alternatives.length?'配方允许替代；当前清单采用首选材料':''].filter(Boolean).join(' · ');
 if(note&&!item.notes.includes(note))item.notes.push(note);
 if(!existing)list.push(item);
 return list;
}
export function shoppingAmount(item){return (item.amounts??[]).map(x=>x.ml!==undefined?`${formatNumber(x.ml)} ml`:x.text).join(' + ');}
