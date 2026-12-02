import {categories,stockById,stockClasses,inventoryType} from './core/catalog.mjs';

function searchText(value) {
  return String(value).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().trim();
}

export function sourceMaterialAliases(recipes) {
  const aliases=new Map();
  for (const recipe of recipes) {
    for (const item of [...recipe.ingredients,...recipe.garnishes??[]]) {
      const label=item.originalName?.trim();
      if (!label || label.length>96 || item.anyOf?.length>1) continue;
      const type=inventoryType(item.id);
      if (!aliases.has(type)) aliases.set(type,new Set());
      aliases.get(type).add(label);
    }
  }
  return aliases;
}

export function materialPicker({materials,sourceAliases,selection,query,expanded,e,icon}) {
  const term=searchText(query);
  const choicesByType=new Map();
  for (const material of materials) {
    if (material.legacyOnly) continue;
    const type=inventoryType(material.id);
    if (!choicesByType.has(type)) choicesByType.set(type,stockById.get(type)??material);
  }
  const all=[...choicesByType.values()];
  return categories.map(category=>{
    const chosen=new Set(category.id==='method'?selection.methods:selection.materials.map(inventoryType));
    const here=all.filter(item=>item.category===category.id);
    const common=['base','liqueur'].includes(category.id)
      ? stockClasses.filter(item=>item.category===category.id&&item.preferred)
      : [];
    const ordered=[...new Map([...common,...here].map(item=>[item.id,item])).values()];
    const choices=term?ordered.filter(item=>[item.name,item.english,...item.aliases,...sourceAliases.get(item.id)??[]]
      .some(label=>searchText(label).includes(term))):ordered;
    const visible=term||expanded.has(category.id)?choices:choices.filter((item,index)=>index<category.limit||chosen.has(item.id));
    const chips=visible.map(item=>`<button class="chip ${chosen.has(item.id)?'selected':''}" data-material="${e(item.id)}"
      aria-pressed="${chosen.has(item.id)}" title="${e(item.english)}">${chosen.has(item.id)?icon('check'):''}${e(item.name)}</button>`).join('');
    return `<section class="category ${category.color}" data-category="${category.id}">
      <div class="category-heading"><h3>${icon(category.icon)}${category.name}<small>${choices.length} 项</small></h3></div>
      <p class="help">${e(category.id==='method'||category.id==='garnish'?category.hint:'按实际规格选择，可用品牌名搜索。')}</p>
      <div class="chips">${chips||'<span class="muted">该分类没有搜索结果</span>'}</div>
      ${!term&&choices.length>category.limit?`<button class="text-button more-materials" data-expand="${category.id}">${expanded.has(category.id)?'收起':`展开其余 ${choices.length-visible.length} 项`}</button>`:''}
    </section>`;
  }).join('');
}
