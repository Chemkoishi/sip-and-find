import {restockOptions} from './core/shopping.mjs';
import {inventoryLabel} from './core/catalog.mjs';

export function restockPanel(data,profile,recipes,materials,selection,state,name,e){
 const fromBar=state.supply==='bar'||(state.supply==='auto'&&!data.selection.materials.length);
 const stock=fromBar?[...profile.materials]:[...selection];
 if(fromBar&&data.preferences.implicitBasics&&stock.length)stock.push('ice','water');
 const results=restockOptions(recipes.filter(r=>r.dataQuality?.status==='complete'),stock,materials,profile,data.guide.marks);
 const list=state.wantedOnly?results.filter(x=>x.wanted).sort((a,b)=>b.wanted-a.wanted):results;
 state.suggestions=list;
 return `<section class="surface suggestion-panel"><h2>智能补料</h2>
 <div class="guide-filters"><button data-supply="bar" aria-pressed="${fromBar}">当前酒柜</button><button data-supply="selection" aria-pressed="${!fromBar}">当前选材</button></div>
 <label class="check-label"><input type="checkbox" id="only-wanted" ${state.wantedOnly?'checked':''}>优先看有“想喝”的建议</label>
 <p class="help">${fromBar?e(profile.name):'本次选材'} · 假设补足一种材料，按可新增的酒名计数。已能做的版本不重复计入，未知余量需核对。</p>
 ${list.slice(0,state.supplyLimit).map((s,k)=>`<div class="suggestion">
   <details><summary><b>${e(inventoryLabel(s.id)??name(s.id))}</b>
     <span>可新增 ${s.count} 款${s.wanted?' · 想喝 '+s.wanted+' 款':''}</span></summary>
     <div class="unlocks">${s.drinks.map(({recipe:r,wanted,items},n)=>`<div><button class="text-button" data-open="${e(r.id)}">${wanted?'♡ ':''}${e(r.name)}</button>
       <button data-unlock="${k}" data-index="${n}">补 ${items.map(i=>e(i.amount)).join(' + ')}</button></div>`).join('')}</div>
   </details><button data-action="shop-suggestion" data-id="${e(s.id)}">加入清单</button></div>`).join('')||
   `<p class="notice">${!stock.length?'还没有库存，可先载入酒柜或选材。':state.wantedOnly?'暂无只差一种材料的想喝酒款。':'目前没有只补一项即可齐料的酒款。'}</p>`}
 ${list.length>state.supplyLimit?'<button data-action="more-supply">查看更多建议</button>':''}
 <button data-view="${fromBar?'cabinet':'mix'}">${fromBar?'管理酒柜':'调整选材'}</button></section>`;
}
