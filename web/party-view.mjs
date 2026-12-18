import {normalizeDrinkName} from './core/name-lookup.mjs';
import {recipeArt} from './recipe-art.mjs';
import {partyPlan,addDrink,partyText,addPlanToShopping} from './core/party.mjs';
import {versionLabel} from './detail.mjs';
import {inventoryLabel} from './core/catalog.mjs';

export function currentParty(guide){
  return guide.parties.find(p=>p.id===guide.activeParty)??guide.parties[0];
}
function partySelect(guide,e){
  const active=currentParty(guide);
  return `<label>当前酒单<select id="party-select">${guide.parties.map(p=>`<option value="${e(p.id)}" ${active.id===p.id?'selected':''}>${e(p.name)} · ${p.guests} 人</option>`).join('')}</select></label>`;
}
function setup(p,e,id=''){
  return `<form id="party-form" data-party="${e(p?.id)}" data-drink="${e(id)}"><div class="form-grid">
   <label>聚会名称<input name="title" maxlength="80" value="${e(p?.name??'周末小聚')}" required></label>
   <label>人数<input name="guests" type="number" min="1" max="500" step="1" value="${p?.guests??4}" required></label>
   </div><p class="help">新加的酒默认每人一杯，可改为固定杯数。</p><button class="primary-button">${p?'保存设置':'创建酒单'}</button></form>`;
}
export function partySearch(recipes,query,party,e){
  const key=normalizeDrinkName(query);
  if(!key)return '<p class="help">搜索中文或原名，选择要加入的配方版本。</p>';
  const found=recipes.map(r=>{
    const names=[r.name,r.originalName,r.english,...r.aliases??[]].map(normalizeDrinkName);
    return {r,rank:names.includes(key)?0:names.some(n=>n.includes(key))?1:2};
  }).filter(x=>x.rank<2).sort((a,b)=>a.rank-b.rank);
  return found.slice(0,16).map(({r})=>{
    const added=party.drinks.some(row=>row.id===r.id);
    return `<button type="button" data-action="party-insert" data-id="${e(r.id)}" class="mini-recipe" ${added?'disabled':''}>
      ${recipeArt(r)}<span><b>${e(r.name)}</b><small>${e(r.originalName??r.english)} · ${e(versionLabel(r))}</small></span><strong>${added?'已添加':'＋ 添加'}</strong></button>`;
  }).join('')||'<p>没有找到，可以换个别名。</p>';
}
const rowInput=(field,value,id)=>`<input type="number" inputmode="${field==='yield'?'decimal':'numeric'}" min="${field==='yield'?'0.1':'1'}" max="500" step="${field==='yield'?'any':'1'}" required data-party-field="${field}" data-id="${id}" value="${value}">`;
function partyLines(plan,e){
 return plan.lines.map(({recipe:r,row,n})=>`<article class="party-line">
    <div class="panel-heading"><button data-open="${e(r.id)}" class="text-button"><b>${e(r.name)} · ${n} 杯</b></button>
    <button class="text-button danger" data-action="remove-drink" data-id="${e(r.id)}">移除</button></div>
    <p class="help">${e(versionLabel(r))}${!r.servings?' · 来源未标明出杯数，请确认原方能做几杯。':''}</p>
    <div class="party-fields"><label>分配方式<select data-party-field="each" data-id="${e(r.id)}">
      <option value="each" ${row.each?'selected':''}>每人</option><option value="fixed" ${row.each?'':'selected'}>固定</option></select></label>
    <label>${row.each?'人均杯数':'总杯数'}${rowInput('count',row.count,e(r.id))}</label>
    <label>原方出杯${rowInput('yield',row.yield,e(r.id))}</label></div>
 </article>`).join('')+plan.unknown.map(id=>`<p>未找到配方 ${e(id)} <button data-action="remove-drink" data-id="${e(id)}">移除</button></p>`).join('');
}
export function mountParties({data,recipes,recipe,profile,materialMap,name,e,newId,persist,toast,showUI,download,go}){
  const guide=data.guide,active=()=>currentParty(guide);
  const currentPlan=()=>partyPlan(active(),recipe,profile(),materialMap(),data.preferences.implicitBasics);
  const label=id=>inventoryLabel(id)??name(id);
  const close=()=>document.getElementById('ui-dialog').close();
  const page=()=>document.getElementById('page');
  const redraw=()=>{page().innerHTML=render();};
  function render(){
    const p=active();
    if(!p)return `<section class="surface plan-empty"><h2>准备第一场聚会</h2>${setup(null,e)}</section>`;
    const plan=currentPlan();
    return `<div class="surface party-title"><div class="toolbar">${partySelect(guide,e)}
      <label>人数${rowInput('guests',p.guests,'')}</label>
      <button data-action="party-edit">设置</button><button data-action="party-new">新建酒单</button>
      <button class="text-button danger" data-action="party-delete">删除</button></div>
      <b>${p.guests} 人 · ${plan.lines.length} 款 · ${plan.cups} 杯</b></div>
    <div class="guide-pair">
      <section class="surface"><h2>安排饮品</h2>
      <input type="search" placeholder="搜索酒名添加" aria-label="查找酒单配方" id="party-query" maxlength="160">
      <div id="party-hits">${partySearch(recipes,'',p,e)}</div>
      ${partyLines(plan,e)||'<p class="notice">也可以从酒谱详情直接添加。</p>'}</section>
      <section class="surface"><h2>备料合计</h2><p class="help">已扣除「${e(profile().name)}」的已知库存。范围按上限合计，定性用量及未知库存请自行核对。原方允许替代时优先使用已有规格。</p>
      <div id="party-needs">${plan.ingredients.map(i=>`<div class="need-line">
       <div><b>${e(label(i.id))}</b><small>${e(i.sources.join('、'))}</small>${i.options.length?`<small>可选其一 · ${e(i.options.map(label).join(' / '))}</small>`:''}</div>
       <div><b>${e(i.totalText)}</b>
       <small class="${i.needed?'low':i.check?'caution':'good-text'}">${i.needed?'需补 '+e(i.buyText):i.check?'用量待核对':'库存充足'}</small></div>
      </div>`).join('')||'<p class="help">添加配方后自动汇总。</p>'}</div>
      ${plan.optional.length?`<details><summary>可选材料与装饰 · ${plan.optional.length} 项</summary>
        ${plan.optional.map(x=>`<p class="help">${e(x.name)} × ${x.n} 杯 · ${e(label(x.item.id))} · 原方 ${e(x.item.amount)}</p>`).join('')}</details>`:''}
      <div class="toolbar"><button class="primary-button" data-action="party-shop" ${plan.missing.length?'':'disabled'}>将 ${plan.missing.length} 项缺料加入清单</button>
       <button data-action="party-export" ${plan.lines.length?'':'disabled'}>导出酒单</button>
       <button data-view="shopping">查看清单</button></div><p class="help">同一材料只补到本次计划需要的量。未勾选的已有清单数量不会重复累加。</p></section>
    </div>`;
  }
  function insert(p,id){
    if(!recipe(id))return false;
    if(!addDrink(p,recipe(id))){toast('这款配方已在酒单中，可以直接调整杯数。');return false;}
    return true;
  }
  function saveAndGo(){
    if(!persist())return;
    close();document.getElementById('detail-dialog').close();go('party');
  }
  return {render,
   search:term=>{document.getElementById('party-hits').innerHTML=partySearch(recipes,term,active(),e);},
   submit(form){
     const fields=form.elements,title=fields.title.value.trim(),guests=fields.guests.valueAsNumber;
     if(!title||!Number.isInteger(guests)||guests<1||guests>500){toast('请填写名称与 1 至 500 人。');return;}
     let p=guide.parties.find(x=>x.id===form.dataset.party);
     if(!p){
       if(guide.parties.length>=100){toast('最多保存 100 份酒单。');return;}
       p={id:newId(),drinks:[]};guide.parties.push(p);
     }
     Object.assign(p,{name:title,guests});guide.activeParty=p.id;
     if(form.dataset.drink)insert(p,form.dataset.drink);
     saveAndGo();
   },
   change(t){
     const p=active();
     if(t.id==='party-select')guide.activeParty=t.value;
     else{
       const field=t.dataset.partyField,row=field==='guests'?p:p.drinks.find(x=>x.id===t.dataset.id);
       if(!row)return;
       if(field==='each')row.each=t.value==='each';
       else if(t.validity.valid)row[field]=Number(t.value);
       else{t.value=row[field];toast(field==='yield'?'原方出杯须在 0.1 至 500 之间。':'杯数或人数须为 1 到 500 的整数。');return;}
     }
     persist();redraw();
   },
   action(key,id,btn){
     const p=active();
     if(key==='party-add-detail'){
       showUI('加入聚会酒单',p?`<div class="menu-choices">${guide.parties.map(x=>`<button data-action="party-choose" data-party="${e(x.id)}" data-id="${e(id)}">${e(x.name)} · ${x.guests} 人${x.drinks.some(d=>d.id===id)?' · 已添加':''}</button>`).join('')}
         <button data-action="party-new" data-id="${e(id)}">新建酒单</button></div>`:setup(null,e,id));
     }else if(key==='party-new'||key==='party-edit')showUI(key==='party-new'?'新建酒单':'聚会设置',setup(key==='party-new'?null:p,e,id));
     else if(key==='party-choose'){
       const plan=guide.parties.find(x=>x.id===btn.dataset.party);
       if(plan){if(!plan.drinks.some(x=>x.id===id))insert(plan,id);guide.activeParty=plan.id;saveAndGo();}
     }else if(key==='party-insert'){if(insert(p,id)){persist();redraw();}}
     else if(key==='remove-drink'){p.drinks=p.drinks.filter(x=>x.id!==id);persist();redraw();}
     else if(key==='party-shop'){
       const plan=currentPlan();
       if(plan.missing.some(row=>row.kind==='ml'&&row.buy>1e9)){toast('所需容量过大，请核对原方用量和出杯数。');return;}
       const old=data.shopping;data.shopping=structuredClone(old);
       addPlanToShopping(data.shopping,p,plan);
       if(persist())toast('已按本次缺口更新采购清单。');else data.shopping=old;
     }else if(key==='party-export'){
       download('微醺手册-聚会酒单.txt',partyText(p,currentPlan(),label,profile().name),'text/plain;charset=utf-8');
     }else if(key==='party-delete')showUI('删除酒单',`<p>确认删除「${e(p.name)}」？酒柜和采购清单会保留。</p><button class="danger" data-action="party-confirm">确认删除</button>`);
     else if(key==='party-confirm'){
       guide.parties=guide.parties.filter(x=>x.id!==p.id);guide.activeParty=guide.parties[0]?.id??'';
       persist();close();redraw();
     }
   }
  };
}
