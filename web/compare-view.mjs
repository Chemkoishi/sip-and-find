import {versionLabel} from './detail.mjs';
import {recipeName} from './core/recipe-text.mjs';
import {inventoryType,inventoryLabel} from './core/catalog.mjs';

export function compareView({versions,selected,language,name,e}) {
  const shown = versions.filter(recipe=>selected.includes(recipe.id));
  const ids = [...new Set(shown.flatMap(recipe=>recipe.ingredients.map(item=>inventoryType(item.id))))];
  const description = recipe => `${recipeName(recipe,language)} · ${versionLabel(recipe)}`;
  const makeRow = (title, render) => `<tr><th scope="row">${e(title)}</th>${shown.map(render).join('')}</tr>`;
  return `
    <details class="comparison-choices">
      <summary>选择对比配方 · 已选 ${shown.length} 份</summary>
      <div class="check-options">${versions.map(recipe=>`
        <label><input type="checkbox" data-compare-id="${recipe.id}" ${selected.includes(recipe.id)?'checked':''}
          ${!selected.includes(recipe.id)&&shown.length>=4?'disabled':''}>${e(description(recipe))}</label>`).join('')}
      </div>
    </details>
    <p class="help">可同时对比 2 至 4 份，保留各来源的用量与杯量。</p>
    ${shown.length<2 ? '<p class="notice">再选一份配方即可对比。</p>' : `
      <div class="table-scroll compare-scroll" tabindex="0" aria-label="配方对比表，可横向滚动">
      <table class="compare-table">
        <thead><tr><th scope="col">材料与做法</th>${shown.map(recipe=>`<th scope="col">
          <button data-open="${recipe.id}" data-compare-open="true">${e(recipeName(recipe,language))}</button>
          <small>${e(versionLabel(recipe))} · ${e(recipe.source.name)}</small></th>`).join('')}</tr></thead>
        <tbody>
        ${makeRow('做法',recipe=>`<td>${e(recipe.methods.map(name).join('、'))}</td>`)}
        ${makeRow('杯型',recipe=>`<td>${e(recipe.glass)}</td>`)}
        ${ids.map(id=>makeRow(inventoryLabel(id)??name(id),recipe=>{
          const items = recipe.ingredients.filter(item=>inventoryType(item.id)===id);
          return `<td>${items.map(item=>`<div>${e(item.amount)}<small>${item.optional?'可选':'必需'}
            ${item.anyOf?.length>1?` · 或 ${item.anyOf.filter(option=>option!==item.id).map(name).map(e).join(' / ')}`:''}</small>
            ${item.originalName?`<small>${e(item.originalName)}</small>`:''}</div>`).join('')||'—'}</td>`;
        })).join('')}
        </tbody>
      </table></div>`}
  `;
}
