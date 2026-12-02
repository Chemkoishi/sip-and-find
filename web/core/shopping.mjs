import {matchRecipe} from './matching.mjs';
import {inventoryType} from './catalog.mjs';
import {parseAmount,scaleAmount,formatNumber} from './units.mjs';
export function shoppingSuggestions(recipes,materials,materialMap){
 const counts=new Map(),selected=new Set(materials);
 for(const r of recipes){const m=matchRecipe(r,selected,materialMap);if(!m.missing.length||!m.coreOverlap)continue;
  const candidates=new Set(m.missing.flatMap(i=>i.anyOf??[i.id]).map(inventoryType));
  for(const id of candidates){
   if(!matchRecipe({ingredients:m.missing},[id],materialMap).complete)continue;
   if(!counts.has(id))counts.set(id,new Set());
   counts.get(id).add(r.familyId??r.id);
  }
 }
 return [...counts].map(([id,families])=>({id,count:families.size})).sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));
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
