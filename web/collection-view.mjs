import {flags,axes,aromas,neutralTaste,filterAtlas,familyProgress,tasteMatches,familyKey} from './core/collection.mjs';
import {recipeArt} from './recipe-art.mjs';

export const personalPages=[
  ['atlas','个人图鉴','个人图鉴','book','按酒名收集，同名版本共享标记。'],
  ['palate','风味档案','风味档案','citrus','保存喜欢的风味，在酒谱中寻找相近的一杯。'],
  ['course','调酒课堂','调酒课堂','shaker','先看步骤，再试调。练习数据和真实调酒日记分别保存。'],
  ['party','聚会酒单','聚会酒单','wine','按人数安排每款的杯数，共用材料合并备料。']
];

export function hubView(recipes,data,completed,lessonCount,icon){
  const groups=familyProgress(recipes,data);
  const metrics=[groups.filter(g=>g.marks.size).length+' / '+groups.length+' 款',
    data.guide.palate?data.guide.palate.aromas.join(' · ')||'已设置偏好':'设置我的偏好',
    completed+' / '+lessonCount+' 课',data.guide.parties.length+' 份计划'];
  return `<section class="guide-hub" aria-label="个人工具">${personalPages.map(([id,title,,symbol],i)=>`
    <button type="button" data-view="${id}"><span>${icon(symbol)}</span><b>${title}</b><small>${metrics[i]}</small></button>`).join('')}</section>`;
}

export function markButtons(recipe,data,e){
  const key=familyKey(recipe);
  const logged=data.logs.some(l=>l.familyId===key||l.recipeId===recipe.id);
  return `<div class="mark-row" role="group" aria-label="个人图鉴">${Object.entries(flags).map(([id,title])=>{
    const fixed=logged&&id==='made',pressed=fixed||data.guide.marks[key]?.includes(id);
    return `<button type="button" data-mark="${id}" data-family="${e(key)}" aria-pressed="${Boolean(pressed)}" ${fixed?'disabled title="来自调酒日记"':''}>${pressed?'✓ ':''}${title}</button>`;
  }).join('')}</div>`;
}
export function atlasView(recipes,data,state,e){
  const groups=familyProgress(recipes,data);
  const nav=Object.entries({all:'全部',new:'未尝试',...flags}).map(([key,title])=>{
    const count=filterAtlas(groups,key,'').length;
    return `<button type="button" data-atlas="${key}" aria-pressed="${state.atlas===key}">${title} <b>${count}</b></button>`;
  }).join('');
  return `<section class="surface"><div class="guide-filters">${nav}</div>
    <p class="help">标记可多选，未标记的酒列在“未尝试”。写入日记会自动计入“调过”。</p>
    <input id="atlas-query" type="search" aria-label="搜索个人图鉴" placeholder="输入中文名或原名" value="${e(state.atlasQuery)}">
    <div id="atlas-list">${atlasList(groups,data,state,e)}</div></section>`;
}
export function atlasList(groups,data,state,e){
  const filtered=filterAtlas(groups,state.atlas,state.atlasQuery);
  return `<p class="help" role="status">共 ${filtered.length} 款</p><div class="atlas-grid">${filtered.slice(0,state.atlasLimit).map(g=>{
    const r=g.recipe,info=g.tried?'调过 '+g.tried+' 次':g.versions.length+' 个版本';
    return `<article class="atlas-entry"><button class="mini-recipe" data-open="${e(r.id)}">${recipeArt(r)}
      <span><b>${e(r.name)}</b><i>${e(r.originalName??r.english)}</i><small>${info}</small></span></button>
      ${markButtons(r,data,e)}</article>`;
  }).join('')||'<p class="help">没有符合条件的酒，试试切换到“全部”。</p>'}</div>
  ${filtered.length>state.atlasLimit?'<button class="load-more" data-action="atlas-more">显示更多</button>':''}`;
}

export function tasteFields(value){
  const t=value??neutralTaste();
  return `<div class="taste-sliders">${Object.entries(axes).map(([key,label])=>`
    <label>${label}<input type="range" data-taste="${key}" min="0" max="5" step="1" value="${t[key]}"><output>${t[key]}</output></label>`).join('')}</div>
    <p class="help">0 表示没有，5 表示很强。酒感是主观感受。</p>
    <div class="aromas">${aromas.map(a=>`<label><input type="checkbox" value="${a}" data-aroma ${t.aromas.includes(a)?'checked':''}>${a}</label>`).join('')}</div>`;
}
export function readTaste(form){
  const result=Object.fromEntries([...form.querySelectorAll('[data-taste]')].map(input=>[input.dataset.taste,Number(input.value)]));
  return {...result,aromas:[...form.querySelectorAll('[data-aroma]:checked')].map(input=>input.value)};
}
export function tasteSummary(t){
  return Object.entries(axes).map(([key,label])=>label+' '+t[key]).concat(t.aromas).join(' · ');
}
export function palateView(recipes,data,map,e){
  const matches=tasteMatches(recipes,data,map);
  return `<div class="guide-pair"><form class="surface" id="palate-form">
    <h2>我的口味</h2>${tasteFields(data.guide.palate)}
    <div class="toolbar"><button class="primary-button">保存偏好</button>${data.guide.palate?'<button type="button" data-action="taste-clear">清除偏好</button>':''}</div>
    <p class="help">保存后也会用于首页推荐。酒感不表示实际酒精度。</p>
  </form><section class="surface"><h2>风味相近</h2>
    <p class="help">同款优先使用最近一次品鉴记录，其余按原料粗略估计。相近度只反映风味偏好，不检查酒柜。</p>
    ${matches.slice(0,12).map(({recipe:r,score,common,recorded,taste})=>`<button class="mini-recipe taste-match" data-open="${e(r.id)}">${recipeArt(r)}
      <span><b>${e(r.name)}</b><small>${e(tasteSummary(taste))}</small><small>${recorded?'来自品鉴':'原料估计'}${common.length?' · '+e(common.join('、')):''}</small></span>
      <strong>${score}%</strong></button>`).join('')||'<p>保存你的口味后，这里会显示推荐酒款。</p>'}
  </section></div>`;
}
