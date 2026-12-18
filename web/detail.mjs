import {recipeArt} from './recipe-art.mjs';
import {scaleAmount} from './core/units.mjs';
import {requiredTools,toolCatalog} from './core/matching.mjs';
import {languageButtons,recipeName,secondaryRecipeName,stepList} from './core/recipe-text.mjs';
import {termDefinitions} from './data/curation.mjs';
import {inventoryLabel,inventoryType} from './core/catalog.mjs';

export function versionLabel(recipe) {
  return recipe.variantLabel || (recipe.source.id==='iba' ? 'IBA 官方' : recipe.source.name);
}

export function detailTemplate({r,match,versions,related,series,materials,escape:e,icon,favorite,factor,unit,hasInventory,logs,language,labPractice}) {
  const name = id => materials[id]?.name ?? id;
  const row = (ingredient,garnish=false) => {
    const amount = scaleAmount({...ingredient,garnish},factor,unit);
    const state = match.materialStatus.get(ingredient);
    const status = garnish || ingredient.optional ? ['','可选']
      : !hasInventory ? ['','必需']
      : state?.balance==='short' ? ['warn','余量不足']
      : state?.balance==='unknown' ? ['pending','待确认']
      : state?.balance==='enough' ? ['good','充足']
      : state?.kind === 'exact' ? ['good','已具备']
      : state?.kind === 'group' ? ['good','规格符合']
      : ['warn','缺少'];
    const type=inventoryLabel(ingredient.id)??name(ingredient.id);
    const original=ingredient.originalName || materials[ingredient.id]?.english || name(ingredient.id);
    const label=language==='original'?original:type;
    const designation=language==='original'
      ? type
      : [inventoryType(ingredient.id)!==ingredient.id?name(ingredient.id):'',original].filter(value=>value&&value!==label);
    const sourceLabel=[...new Set(Array.isArray(designation)?designation:[designation])].join(' · ');
    return `<tr><td><b>${e(label)}</b>
      ${ingredient.anyOf?.length>1 ? `<small>可选其一：${ingredient.anyOf.map(id=>e(name(id))).join(' / ')}</small>` : ''}
      ${ingredient.note && !ingredient.note.startsWith('原料原文：') ? `<small>${e(ingredient.note)}</small>` : ''}
      ${sourceLabel&&sourceLabel!==label?`<small>${language==='original'?'库存规格':'原方用料'} · ${e(sourceLabel)}</small>`:''}
      ${state?.kind==='group' ? `<small>规格符合 · ${e(inventoryLabel(state.id)??name(state.id))}</small>` : ''}
      ${state?.balance==='short' ? `<small class="low">${state.left?'剩 '+e(state.left)+' · ':''}${e(state.gap)}</small>` : ''}
    </td><td><strong>${e(amount.text)}</strong>${amount.note ? `<small>${e(amount.note)}</small>` : ''}</td>
    <td><span class="pill ${status[0]}">${status[1]}</span></td></tr>`;
  };
  const personal = r.source.id==='personal';
  const secondary = secondaryRecipeName(r,language);
  const counterpart = language==='original' ? r.name : r.originalName ?? r.english;
  const isSummary = r.source.stepTextType==='summary';
  return `
    <div class="dialog-top detail-top">
      <button class="text-button" data-action="close-detail">${icon('back')}返回列表</button>
      ${languageButtons(language,'detail')}
      <button class="icon-button" data-action="close-detail" aria-label="关闭配方">${icon('close')}</button>
    </div>
    <div class="detail-heading">
      <div class="detail-art">${recipeArt(r)}</div>
      <span class="eyebrow">${e(r.source.name)}${r.variantLabel ? ` · ${e(r.variantLabel)}` : ''}</span>
      <h2 id="detail-title">${e(recipeName(r,language))}</h2>
      ${secondary || (counterpart && counterpart!==recipeName(r,language)) ? `<p class="english">${e(secondary || counterpart)}</p>` : ''}
      <div class="toolbar">
        <button data-action="favorite" data-id="${r.id}" aria-pressed="${favorite}">${icon('heart')}${favorite?'已收藏':'收藏配方'}</button>
        <button data-action="log" data-id="${r.id}">${icon('plus')}记一次调酒</button>
        <button class="primary-button" data-action="practice" data-id="${r.id}">${icon('shaker')}照着做</button>
        ${labPractice?`<button data-action="lab-practice" data-id="${e(r.id)}">${icon('shaker')}模拟练习</button>`:''}
      </div>
    </div>
    <div class="detail-body">
      <div class="recipe-facts"><b>${r.methods.map(id=>e(name(id))).join('、')}</b><span>${e(r.glass??'来源未注明杯型')}</span>
      ${hasInventory?`<span class="${match.gaps?'low':match.unknown.length?'caution':'good-text'}">${match.gaps?'缺 '+match.gaps+' 项':match.unknown.length?'余量待确认':'材料及用量充足'}</span>`:''}</div>
      <h3>材料与用量</h3>
      <div class="toolbar amount-controls">
        <label>${r.servings?'制作份数':'原配方倍数'}<select id="detail-factor">${[1,2,4].map(n=>`<option value="${n}" ${factor===n?'selected':''}>${r.servings?`${r.servings*n} 份`:`× ${n}`}</option>`).join('')}</select></label>
        <label>显示单位<select id="detail-unit">${[['original','原配方单位'],['ml','毫升 ml'],['cl','厘升 cl'],['oz','美制液体盎司 oz']].map(([id,label])=>`<option value="${id}" ${unit===id?'selected':''}>${label}</option>`).join('')}</select></label>
      </div>
      <div class="table-scroll"><table class="ingredients-table"><thead><tr><th>材料</th><th>当前用量</th><th>状态</th></tr></thead>
      <tbody>${r.ingredients.map(i=>row(i)).join('')}${(r.garnishes??[]).map(i=>row(i,true)).join('')}</tbody></table></div>
      ${hasInventory && match.gaps ? `<button data-action="shop-missing" data-id="${r.id}">${icon('plus')}将 ${match.gaps} 项缺料加入清单</button><p class="help">已知库存只补差额，替代材料默认采用首选。</p>` : ''}
      <p class="help">${r.servings?`原配方按 ${r.servings} 份标注。`:'来源没有明确份数，按原配方倍率计算。'}冰块、装饰和适量项目保留原说明。</p>
      ${r.dataQuality?.status==='incomplete' ? '<p class="notice warn">来源有用量待核对，请结合来源文字查看。</p>' : ''}
      ${r.nameTranslation?.status==='reference' ? '<p class="help">中文名称为参考译名。</p>' : ''}
      ${match.groupMatched.length ? `<p class="notice">${match.groupMatched.length} 项按规格匹配，原方写法见上表。</p>` : ''}
      ${logs.length ? `<p class="notice good">你已调过 ${logs.length} 次 · 最近评分 ${logs[0].rating} / 5</p>` : ''}
      ${versions.length>1||related.length?`<details class="series-panel">
        <summary>配方对照 · ${versions.length} 个版本${related.length?` · ${e(series.name)}系列`:''}</summary>
      ${versions.length>1 ? `<div class="version-controls">
        <label>同名配方版本<select id="detail-version">${versions.map(version=>`<option value="${version.id}" ${version.id===r.id?'selected':''}>${e(versionLabel(version))}${version.variantLabel ? ` · ${e(version.source.name)}` : ''}</option>`).join('')}</select></label>
        <button data-action="compare" data-id="${r.id}">比较 ${versions.length} 个版本</button>
      </div>` : ''}
      ${related.length ? `<div>
        <b>${e(series.name)}系列 · ${related.length} 款相关变体</b>
        <div class="related-versions">${related.map(({recipe,count})=>`<button data-open="${recipe.id}">
          <b>${e(recipeName(recipe,language))}</b><small>${e(versionLabel(recipe))} · ${count} 个版本</small>
        </button>`).join('')}</div>
        <button class="text-button" data-action="compare-series" data-id="${r.id}">对比同系列配方</button>
      </div>` : ''}
      </details>`:''}
      <h3 id="recipe-steps-heading">调制步骤</h3>
      <section aria-labelledby="recipe-steps-heading" id="recipe-step-text">${stepList(r,language,e)}</section>
      <h3>装饰说明</h3>
      <p>${e(r.garnishText || (r.garnishes??[]).map(i=>`${name(i.id)} ${i.amount}`).join('；') || '来源未注明额外装饰。')}</p>
      <details><summary>工具参考与术语</summary>
        <p>按做法推断：${requiredTools(r).map(id=>toolCatalog.find(tool=>tool.id===id)?.name??'工具待确认').join('、')}。</p>
        <dl class="glossary">${Object.entries(termDefinitions).map(([term,description])=>`<dt>${e(term)}</dt><dd>${e(description)}</dd>`).join('')}</dl>
      </details>
      ${r.notes ? `<p class="notice">${e(r.notes)}</p>` : ''}
      <details class="source-section">
        <summary>来源与版本</summary>
        <p>${e(r.source.name)} · ${e(r.source.version??'收录版本')} ${r.source.checkedAt?`· 核对 ${e(r.source.checkedAt)}`:''}</p>
        ${r.parentId ? `<p>个人修订基于配方 ${e(r.parentId)}。</p>` : ''}
        ${!personal&&/^https:\/\//.test(r.source.url??'') ? `<a href="${e(r.source.url)}" target="_blank" rel="noreferrer">查看公开来源 ${icon('external')}</a>` : ''}
        ${!personal ? `<details><summary>${isSummary?'查看来源用料与步骤整理':'查看保留原文（材料、步骤、装饰）'}</summary>
          <ul>${(r.source.originalIngredients??[]).map(item=>`<li>${e(typeof item==='string'?item:JSON.stringify(item))}</li>`).join('')}</ul>
          <p class="preserve">${e(Array.isArray(r.source.originalSteps)?r.source.originalSteps.join('\n'):r.source.originalSteps??'')}</p>
          <p>${e(r.source.originalGarnish??'')}</p></details>` : ''}
      </details>
      <div class="toolbar">
        <button data-action="edit-recipe" data-id="${r.id}">${personal?'编辑个人配方':'建立个人修订版'}</button>
        ${personal ? `<button data-action="timeline" data-id="${e(r.id)}">配方演变</button><button class="danger" data-action="delete-recipe" data-id="${r.id}">删除个人配方</button>` : ''}
      </div>
    </div>`;
}
