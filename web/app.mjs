import {mountParties} from './party-view.mjs';
import {courseView} from './lessons-view.mjs';
import {lessons,checkAnswer,recordLesson,complete} from './core/lessons.mjs';
import {journalCard,journalForm,revisionFields,timelineView} from './journal-view.mjs';
import {addRevision,revisionsFor} from './core/journal.mjs';
import {personalPages,hubView,atlasView,atlasList,palateView,readTaste,markButtons} from './collection-view.mjs';
import {familyProgress,toggleMark,tasteMatches} from './core/collection.mjs';
import {stockLevels,withAmounts,shoppingGaps,receivePurchase} from './core/stock.mjs';
import {scaleAmount} from './core/units.mjs';
import {servingGlassOptions} from './lab/serving-glass.mjs';
import {recipeArt} from './recipe-art.mjs';
import publicRecipes from './data/recipes.mjs';
import libraryMeta from './data/library-meta.mjs';
import {catalog,byId,categories,stockClasses,canonicalMaterial,inventoryType,inventoryLabel,legacyStockSelection} from './core/catalog.mjs';
import {findRecipes,matchRecipe,groupMatches,toolCatalog} from './core/matching.mjs';
import {loadData,saveData,newId,exportBackup,parseBackup,validateRecipe,STORAGE_KEY} from './core/user-data.mjs';
import {isAndroid,readNativePersonalData,storeNativePersonalData,saveExport,copyText,openExternal,exitAndroid} from './platform.mjs';
import {restockPanel} from './restock-view.mjs';
import {addShopping,shoppingAmount} from './core/shopping.mjs';
import {buildNameIndex,lookupDrinkNames} from './core/name-lookup.mjs';
import {nameLookupPage,nameResultsTemplate} from './name-lookup-view.mjs';
import {detailTemplate,versionLabel} from './detail.mjs';
import {materialPicker,sourceMaterialAliases} from './material-picker.mjs';
import {languageButtons,recipeName,secondaryRecipeName,recipeSteps,practiceSteps,stepTranslationNote} from './core/recipe-text.mjs';
import {classicSeries,seriesById,recipeSeries,sameNameVersions,seriesRepresentatives} from './core/classics.mjs';
import {compareView} from './compare-view.mjs';
import {icon,drinkArt} from './icons.mjs';
import {mountTranslation} from './translation-view.mjs';
import {createTranslationCatalog} from './core/translation.mjs';
import {canPracticeRecipe} from './lab/scoring.mjs';
import {MAX_PRACTICE_ATTEMPTS,practiceAttempt} from './lab/practice-review.mjs';
import {practiceHistoryView,practiceReviewView} from './lab/practice-history-view.mjs';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let nativeLoadWarning='';
try{const snapshot=await readNativePersonalData();if(snapshot&&!localStorage.getItem(STORAGE_KEY))localStorage.setItem(STORAGE_KEY,snapshot);}catch{nativeLoadWarning='安卓资料备份暂未能读取，请检查本机保存并导出备份。';}
const loaded=loadData(localStorage);let data=loaded.data,storageBlocked=!!loaded.corrupt;
const state={view:'mix',supply:'auto',supplyLimit:12,wantedOnly:false,atlas:'all',atlasQuery:'',atlasLimit:30,quick:'',rotation:0,query:'',materialQuery:'',source:'',alcohol:'',quality:'complete',limit:40,expanded:new Set(),detailId:null,factor:1,unit:'original',editor:null,practice:null,nameQuery:'',nameDirection:'auto',nameLimit:24,historyMode:'journal'};
const publicMaterialAliases=sourceMaterialAliases(publicRecipes);
const labDrafts={challenge:null,practice:null};
let labMode='challenge',labController,nextLabTarget;
state.series='';
const mainViews=[
 ['mix','选材','选材调酒','shaker','选好手边的材料，让下一杯灵感自然发生。'],
 ['lab','试调','调酒实验台','shaker','自己选料、按量倒入，再和酒谱比一比。'],
 ['library','酒谱','全部酒谱','book','同名配方合并展示，打开后可查看和比较不同来源的版本。'],
 ['mine','我的','我的','person','']
];
const personalViews=[
 ['cabinet','酒柜','我的酒柜','bottle','保存家中、聚会等不同场景的库存和工具。'],
 ['favorites','收藏','收藏与最近','heart','常喝的一杯、刚看过的配方，都放在这里。'],
 ['history','历史记录','调酒记录','clock','记下评分和心得，慢慢找到喜欢的比例。'],
 ['custom','配方','个人配方','plus','记录自己的创作，或在保留原版的基础上修订。'],
 ['shopping','清单','补料清单','list','少买一项，也许就多了一杯选择。']
];
const views=[...mainViews,...personalViews,...personalPages];
const personalRoutes=new Set([...personalViews,...personalPages].map(([id])=>id));
const allRecipes=()=>[...publicRecipes,...data.recipes];
const allMaterials=()=>[...catalog,...data.materials];
const materialMap=()=>({...byId,...Object.fromEntries(data.materials.map(m=>[m.id,m]))});
const name=id=>materialMap()[id]?.name??id;
const recipe=id=>allRecipes().find(r=>r.id===id);
const currentLanguage=()=>data.preferences.recipeLanguage;
const seriesOptions=()=>[['','全部系列'],...classicSeries.map(series=>[series.id,series.name])]
  .map(([id,label])=>`<option value="${id}" ${state.series===id?'selected':''}>${e(label)}</option>`).join('');
const profile=()=>data.profiles.find(p=>p.id===data.activeProfileId);
const selected=()=>new Set(data.selection.materials.length&&data.preferences.implicitBasics?[...data.selection.materials,'ice','water']:data.selection.materials);
const fmtDate=s=>new Date(s).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
let toastTimeout,timer;
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('#toast').classList.remove('show'),4200);}
function persist(){
 refreshPersonalOverview();
 if(storageBlocked){toast('原有本地资料无法读取，请先导入备份恢复；当前修改只保留在本次窗口。');return false;}
 try{
   saveData(localStorage,data);
   storeNativePersonalData(data).catch(()=>toast('安卓资料备份保存失败，请导出个人备份。'));
   return true;
 }catch{toast('本机保存失败，请立即导出个人备份。');return false;}
}
function download(filename,content,type='application/json'){return saveExport(filename,content,type).catch(()=>{toast('导出失败，请重试并选择可写的保存位置。');return false;});}
function showUI(title,body){$('#ui-content').innerHTML=`<div class="dialog-top"><h2 id="ui-title">${e(title)}</h2><button class="icon-button" data-action="close-ui" aria-label="关闭窗口">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;if(!$('#ui-dialog').open)$('#ui-dialog').showModal();$('#ui-dialog').scrollTop=0;}
function fillDatalist(){ $('#material-options').innerHTML=allMaterials().filter(m=>m.category!=='method').map(m=>`<option value="${e(m.name)}">${e(m.english)} · ${e(m.id)}</option>`).join('');}
function resolveMaterial(value){
 const term=value.trim().toLowerCase(), items=allMaterials().filter(m=>m.category!=='method');
 const exact=items.find(m=>[m.id,m.name,m.english].some(label=>label.toLowerCase()===term));
 return exact?.id??items.find(m=>m.aliases.some(label=>label.toLowerCase()===term))?.id;
}
function renderNavigation(){
 const activeTab=personalRoutes.has(state.view)?'mine':state.view;
 $('#navigation').innerHTML=mainViews.map(([id,short,label,ic])=>`
  <button type="button" class="nav-button ${activeTab===id?'active':''}" data-view="${id}" ${activeTab===id?'aria-current="page"':''}>
   ${icon(ic)}<span class="nav-label">${label}</span><span class="nav-short">${short}</span>
   ${id==='mine'?'<span class="nav-count" id="mine-shopping-count" hidden></span>':''}
  </button>`).join('');
}
function pendingShopping(){return data.shopping.filter(item=>!item.checked).length;}
function refreshPersonalOverview(){
 const pending=pendingShopping();
 const badge=$('#mine-shopping-count');
 if(badge){
  badge.textContent=pending;
  badge.hidden=pending===0;
 }
 const menu=$('#mine-menu');
 if(!menu)return;
 const summaries={cabinet:profile().name,favorites:`${data.favorites.length} 款收藏`,history:`${data.logs.length+data.practiceAttempts.length} 条记录`,
  custom:`${data.recipes.length} 份配方`,shopping:`${pending} 项待购`};
 for(const label of menu.querySelectorAll('[data-mine-summary]'))label.textContent=summaries[label.dataset.mineSummary];
}
function parties(){
 return mountParties({data,recipes:allRecipes(),recipe,profile,materialMap,name,e,newId,persist,toast,showUI,download,
   go:view=>{state.view=view;render();window.scrollTo(0,0);}});
}
function renderMine(){
 $('#page').innerHTML=hubView(allRecipes(),data,lessons.filter(l=>complete(data.guide.learning,l)).length,lessons.length,icon)+`<nav class="surface mine-menu" id="mine-menu" aria-label="我的功能">
  ${personalViews.map(([id,label,,ic])=>`<button type="button" class="mine-entry" data-view="${id}">
   <span class="mine-icon">${icon(ic)}</span>
   <span class="mine-copy"><strong>${label}</strong><small data-mine-summary="${id}"></small></span>
   ${icon('arrow','mine-arrow')}
  </button>`).join('')}
 </nav>
 <div class="toolbar mine-backups">
   <button data-action="export">导出备份</button><button data-action="import">导入备份</button>
 </div>`;
}
function render(){
 labController?.dispose();
 labController=null;
 const [,,title,,description]=views.find(([id])=>id===state.view);
 const mine=state.view==='mine',personal=personalRoutes.has(state.view);
 document.body.dataset.view=state.view;
 renderNavigation();
 $('#breadcrumb').textContent=personal?`我的 · ${title}`:title;
 $('#page-heading').innerHTML=`<section class="page-heading${mine?' mine-heading':''}"><div class="page-heading-copy">
  ${personal?`<button type="button" class="mine-back" id="mine-back" data-view="mine">${icon('back')}返回我的</button>`:mine?'':'<span class="eyebrow">YOUR HOME BAR</span>'}
  <h1>${title}</h1>${description?`<p>${description}</p>`:''}</div>${mine?'':`<div class="heading-art">${drinkArt('coupe','#d98a5f')}</div>`}</section>
  ${state.view==='mix'?'<section id="suggestions" aria-label="今日选酒"></section>':''}
  ${storageBlocked?`<div class="notice warn"><p>${e(loaded.warning)}</p><button data-action="export-recovery">导出未能读取的原始资料</button><button data-action="import">导入有效备份恢复</button></div>`:''}`;
 if(['mix','library','favorites'].includes(state.view))renderWorkbench();
 else if(state.view==='lab')renderLab();
 else if(mine)renderMine();
 else if(state.view==='party')$('#page').innerHTML=parties().render();
 else if(state.view==='course')$('#page').innerHTML=courseView(data,state,recipe,e);
 else if(state.view==='atlas')$('#page').innerHTML=atlasView(allRecipes(),data,state,e);
 else if(state.view==='palate')$('#page').innerHTML=palateView(allRecipes(),data,materialMap(),e);
 else if(state.view==='cabinet')renderCabinet();
 else if(state.view==='history')renderHistory();
 else if(state.view==='custom')renderCustom();
 else renderShopping();
 refreshPersonalOverview();
}
async function renderLab(){
 const page=$('#page');
 const mode=labMode;
 const modes=document.createElement('div');
 modes.className='lab-workspace-switch';
 modes.setAttribute('role','group');
 modes.setAttribute('aria-label','试调模式');
 modes.innerHTML=[
   ['challenge','挑战模式','自由配料，完成后匹配酒谱。'],
   ['practice','练习模式','按目标配方计量和复盘。']
 ].map(([id,title,description])=>`<button type="button" data-lab-workspace="${id}" aria-pressed="${id===mode}" aria-controls="lab-workspace">
   <strong>${title}</strong><small>${description}</small>
 </button>`).join('');
 const host=document.createElement('div');
 host.id='lab-workspace';
 host.className='lab-host';
 host.innerHTML='<p class="help" role="status">正在准备调酒台…</p>';
 const study=document.createElement('button');
 study.className='lesson-link';study.dataset.view='course';study.textContent='调酒课堂';
 const nav=document.createElement('div');nav.className='lab-navigation';nav.append(modes,study);
 page.replaceChildren(nav,host);
 try{
   const {createLabState,mountLab}=await import('./lab/index.mjs');
   if(!host.isConnected||state.view!=='lab'||labMode!==mode)return;
   const practiceMode=mode==='practice';
   let draft=labDrafts[mode]??createLabState();
   if(practiceMode&&nextLabTarget!==undefined){
     const {id,multiplier,fresh,glassId}=nextLabTarget;
     if(fresh)draft={...createLabState(),camera:draft.camera,glassId:glassId??draft.glassId,iceShape:draft.iceShape};
     draft.targetId=id;
     draft.practiceMultiplier=multiplier;
     draft.outcome=null;
     draft.matchIndex=0;
     nextLabTarget=undefined;
   }
   labDrafts[mode]=draft;
   labController=mountLab(host,{state:draft,practiceMode,recipes:publicRecipes,materials:materialMap(),
     materialIndex:allMaterials(),sourceAliases:publicMaterialAliases,findRecipe:recipe,icon,escape:e,
     reviews:practiceMode?{list:()=>data.practiceAttempts,save:saveLabPractice,open:openPracticeHistory}:null});
 }catch(error){
   if(host.isConnected)host.innerHTML='<div class="notice warn"><p>调酒台暂时无法打开。</p><button data-view="lab">重新打开</button></div>';
   console.error(error);
 }
}
function saveLabPractice(result,multiplier,label){
 const attempt=practiceAttempt(result,multiplier,label,newId());
 const previous=data.practiceAttempts;
 data.practiceAttempts=[attempt,...previous].slice(0,MAX_PRACTICE_ATTEMPTS);
 const oldProgress={...data.guide.learning};
 const passed=recordLesson(data.guide.learning,result,multiplier);
 if(persist()){
   if(passed!==null){state.lesson=result.recipe.id;state.response=null;toast(passed?'本课实操达标，可回调酒课堂查看进度。':'已保存，回到课堂查看达标条件。');}
   return attempt;
 }
 data.guide.learning=oldProgress;
 data.practiceAttempts=previous;
 return null;
}
function openPracticeHistory(){state.historyMode='practice';state.view='history';render();window.scrollTo(0,0);}
function startLabTarget(id,{multiplier=1,fresh=false,glassId}={}){
 if(!canPracticeRecipe(recipe(id),materialMap()))return;
 nextLabTarget={id,multiplier,fresh,glassId};
 labMode='practice';
 for(const key of ['ui-dialog','detail-dialog'])if($('#'+key).open)$('#'+key).close();
 state.view='lab';render();window.scrollTo(0,0);
}
function reviewPractice(id){
 const attempt=data.practiceAttempts.find(item=>item.id===id);
 if(!attempt)return;
 showUI(attempt.name,practiceReviewView(attempt,e,fmtDate,canPracticeRecipe(recipe(attempt.recipeId),materialMap())));
}
function retryPractice(id,confirmed){
 const attempt=data.practiceAttempts.find(item=>item.id===id);
 if(!attempt||!canPracticeRecipe(recipe(attempt.recipeId),materialMap()))return;
 if(labDrafts.practice?.doses.length&&!confirmed){
   showUI('重练这杯',`<p>开始新杯会清空练习杯里的配料。</p><button class="danger" data-action="confirm-retry-practice" data-id="${e(id)}">清空并重练</button>`);
   return;
 }
 startLabTarget(attempt.recipeId,{multiplier:attempt.multiplier,fresh:true,glassId:attempt.servingGlass?.selected});
}
function renderNameLookup(host){const index=buildNameIndex(allRecipes());host.innerHTML=nameLookupPage({query:state.nameQuery,direction:state.nameDirection,pairedCount:index.filter(x=>x.status==='paired').length,escape:e,icon});renderNameResults(index);}
function renderNameResults(index=buildNameIndex(allRecipes())){const matches=lookupDrinkNames(index,state.nameQuery,state.nameDirection);$('#name-result-count').textContent=`${state.nameQuery.trim()?'查询结果':'已收录中文与原文名称'}：${matches.length} 组${state.nameQuery.trim()?'':' · 输入酒名可缩小范围'}`;$('#name-results').innerHTML=nameResultsTemplate({matches,limit:state.nameLimit,query:state.nameQuery,escape:e});$('#name-pagination').innerHTML=matches.length>state.nameLimit?'<button class="load-more" data-action="more-name-results">显示更多酒名</button>':'';}
async function copyName(value){try{await copyText(value);toast(`已复制：${value}`);}catch{showUI('复制酒名',`<label>${isAndroid?'长按文本复制':'选中后按 Ctrl+C 复制'}<input id="copy-name-value" readonly value="${e(value)}"></label>`);$('#copy-name-value').focus();$('#copy-name-value').select();}}
function profileSelect(){return `<select id="profile-select" aria-label="当前酒柜">${data.profiles.map(p=>`<option value="${p.id}" ${p.id===data.activeProfileId?'selected':''}>${e(p.name)}</option>`).join('')}</select>`;}
function renderWorkbench(){
 const mix=state.view==='mix';$('#page').innerHTML=`
 ${state.view==='favorites'?`<div class="toolbar collection-tabs"><button data-action="show-favorites" class="${!state.recent?'active':''}">收藏 ${data.favorites.length}</button><button data-action="show-recent" class="${state.recent?'active':''}">最近浏览 ${data.recent.length}</button></div>`:''}
 <div class="workbench ${mix?'':'full'}">${mix?`<section class="selection-panel" id="ingredients"><div class="panel-heading"><h2>${icon('list')}先选一下材料</h2><button class="text-button" data-action="clear">清空</button></div><div class="cabinet-quick"><label>${profileSelect()}</label><button data-action="load-cabinet">载入</button><button data-action="save-cabinet" title="用当前选材更新酒柜">存入酒柜</button></div><label class="search-box">${icon('search')}<input id="material-search" type="search" placeholder="搜索中文、英文或别名" aria-label="搜索材料" value="${e(state.materialQuery)}"></label><div id="category-list"></div><div class="selection-summary" id="selection-summary"></div></section>`:''}
 <section class="results-panel" id="results"><div class="panel-heading"><h2>${mix?'你的下一杯':state.view==='favorites'?(state.recent?'最近浏览':'我的收藏'):'配方目录'}</h2><span id="result-total" class="pill"></span></div><div class="results-controls">${mix?`<div class="mode-switch" role="group" aria-label="匹配模式"><button data-mode="fuzzy" aria-pressed="${data.preferences.mode==='fuzzy'}" class="${data.preferences.mode==='fuzzy'?'active':''}">模糊匹配</button><button data-mode="strict" aria-pressed="${data.preferences.mode==='strict'}" class="${data.preferences.mode==='strict'?'active':''}">严格匹配</button></div>`:''}<label class="search-box">${icon('search')}<input id="recipe-search" type="search" placeholder="搜索中文或原文酒名" aria-label="搜索酒名" value="${e(state.query)}"></label><details class="filter-drawer" ${state.filtersOpen?'open':''}><summary>${icon('list')}筛选与选项<span id="filter-count" class="filter-count"></span>${icon('down','chevron')}</summary><div class="filter-body"><div class="filter-grid"><label>经典系列<select id="series-filter">${seriesOptions()}</select></label><label>配方来源<select id="source-filter">${[['','全部来源'],...libraryMeta.sources.map(source=>[source.id,source.name]),['personal','个人配方']].map(([id,label])=>`<option value="${id}" ${state.source===id?'selected':''}>${label}</option>`).join('')}</select></label><label>用量信息<select id="quality-filter">${[['complete','用量字段完整'],['','全部含待核对'],['incomplete','仅用量待核对']].map(([id,label])=>`<option value="${id}" ${state.quality===id?'selected':''}>${label}</option>`).join('')}</select></label><label>酒精类型<select id="alcohol-filter">${[['','全部类型'],['alcoholic','含酒精'],['non-alcoholic','无酒精'],['optional','酒精可选'],['unknown','未明确']].map(([id,label])=>`<option value="${id}" ${state.alcohol===id?'selected':''}>${label}</option>`).join('')}</select></label>${mix?`<label>允许缺料<select id="max-missing"><option value="" ${data.preferences.maxMissing===''?'selected':''}>不限缺料数</option><option value="1" ${data.preferences.maxMissing==='1'?'selected':''}>最多缺 1 项</option><option value="2" ${data.preferences.maxMissing==='2'?'selected':''}>最多缺 2 项</option></select></label>`:''}</div>${mix?`<div class="check-options"><label><input type="checkbox" id="hide-zero" ${data.preferences.hideZero?'checked':''}>隐藏无主料交集的配方</label><label><input type="checkbox" id="implicit-basics" ${data.preferences.implicitBasics?'checked':''}>默认具备冰块和饮用水</label><label><input type="checkbox" id="tools-filter" ${data.preferences.toolsFilter?'checked':''}>只看现有工具可调的配方</label></div>`:''}</div></details>${languageButtons(currentLanguage(),'list')}<p id="result-description" class="help"></p>${mix&&state.quick?`<button class="active active-quick" data-quick="${state.quick}">${state.quick==='one'?'只差一种':'现在能做'} ×</button>`:''}</div><div id="result-list" class="result-list" aria-live="polite"></div><div id="result-pagination"></div></section></div>`;
 if(mix){renderCategories();renderSelection();}renderResults();
}
function renderCategories(){
 $('#category-list').innerHTML=materialPicker({materials:allMaterials(),sourceAliases:publicMaterialAliases,
   selection:data.selection,query:state.materialQuery,expanded:state.expanded,e,icon});
}
function renderSelection(){
 const chosen=[...new Set(data.selection.materials.map(inventoryType)),...data.selection.methods];
 const review=data.selection.materials.some(id=>legacyStockSelection(id)&&(inventoryLabel(id)??'').includes('未细分'));
 const tags=chosen.map(id=>{
   const label=inventoryLabel(id)??name(id);
   return `<button class="pill" data-material="${e(id)}" aria-label="取消选择 ${e(label)}">${e(label)} ×</button>`;
 }).join('');
 $('#selection-summary').innerHTML=`
   <div class="summary-top"><b>已选 ${chosen.length} 项</b><button class="text-button" data-action="clear">清空选择</button></div>
   ${review?'<p class="help">旧版未细分的库存已保留，可按瓶标重新选择。</p>':''}
   <div class="selected-tags">${tags||'<span class="muted">尚未选择，展示全部配方。</span>'}</div>
   <button class="primary-button" id="find-button" data-action="find">${icon('search')}<span>查找配方<span class="found-count"></span></span>${icon('arrow')}</button>`;
}
function inspectStock(r,factor=1){
 const chosen=selected();
 return withAmounts(matchRecipe(r,chosen,materialMap()),stockLevels(profile(),chosen),factor);
}

function currentMatches(){
 const recent=state.view==='favorites'&&state.recent;
 let list=allRecipes();
 if(state.view==='favorites')list=recent?[...data.recent].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).map(x=>recipe(x.recipeId)).filter(Boolean):list.filter(r=>data.favorites.includes(r.id));
 if(state.series){
   const members=seriesById.get(state.series)?.members??[];
   list=list.filter(r=>members.includes(r.familyId??r.id));
 }
 return findRecipes(list,{
   materials:data.selection.materials,methods:data.selection.methods,mode:'fuzzy',query:state.query,
   browse:state.view!=='mix',source:state.source,quality:state.quality,alcohol:state.alcohol,smart:true,
   hideZero:data.preferences.hideZero,implicitBasics:data.preferences.implicitBasics,
   tools:state.view==='mix'&&data.preferences.toolsFilter?profile().tools:null,materialMap:materialMap(),
   profile:state.view==='mix'?profile():null,preserveOrder:recent
 });
}
function renderSuggestions(groups,has){
 const node=$('#suggestions');
 if(!node)return;
 const ready=has?groups.filter(m=>m.gaps===0):[];
 const one=has?groups.filter(m=>m.versions.some(v=>v.gaps===1)):[];
 const pool=ready.length?ready:one.length?one:groups;
 const familiar=pool.filter(m=>m.recipe.source.id==='iba'&&servingGlassOptions(m.recipe).length);
 const byRecipe=new Map(pool.map(m=>[m.recipe.id,m]));
 const preferences=data.guide.palate?tasteMatches(pool.map(m=>m.recipe),data,materialMap()).slice(0,7):[];
 const daily=preferences.length?preferences.map(x=>byRecipe.get(x.recipe.id)):familiar.length?familiar:pool;
 const date=new Date();
 const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
 const choice=daily[(day+state.rotation)%daily.length];
 const pick=!ready.length&&one.length?choice.versions.find(v=>v.gaps===1):choice;
 const button=(k,t,n)=>`<button type="button" data-quick="${k}" aria-pressed="${state.quick===k}" ${has?'':'disabled'}>${t} <b>${has?n:'—'}</b></button>`;
 node.innerHTML=`<div class="quick-counts">${button('ready','现在能做',ready.length)}${button('one','只差一种',one.length)}</div>
 ${pick?`<div class="daily-pick"><button data-action="daily" data-id="${e(pick.recipe.id)}">${recipeArt(pick.recipe)}<span><small>今日推荐${preferences.length?' · 合口味':''}${has?(ready.length?' · 种类齐全':one.length?' · 差一种':' · 补料灵感'):''}</small><strong>${e(recipeName(pick.recipe,currentLanguage()))}</strong></span></button><button class="text-button" data-action="rotate">换一杯</button></div>`:''}`;
}
function renderResults(){
 const all=currentMatches(),has=Boolean(data.selection.materials.length&&state.view==='mix');
 const p=data.preferences,strict=p.mode==='strict',quick=has?state.quick:'';
 const candidates=groupMatches(all);
 renderSuggestions(candidates,has);
 const matches=!has?all:all.filter(m=>quick==='one'?m.gaps===1:strict||quick==='ready'?m.gaps===0:
   p.maxMissing===''||m.gaps<=Number(p.maxMissing));
 const groups=groupMatches(matches);
 $('#result-total').textContent=`${groups.length} 款 · ${matches.length} 个版本`;
 if($('#find-button'))$('#find-button .found-count').textContent=' · '+groups.length+' 款';
 const active=[state.series,state.source,state.quality!=='complete',state.alcohol,...(state.view==='mix'?[p.maxMissing,!p.hideZero,p.implicitBasics,p.toolsFilter]:[])].filter(Boolean).length;
 $('#filter-count').textContent=active?String(active):'';
 $('#result-description').textContent=state.view!=='mix'?(state.view==='favorites'&&state.recent?'按最近查看的时间排序。':'同名版本合并展示，可按来源和经典系列筛选。'):
   has?(quick==='one'?'只差一种材料或余量不足的配方。':'按种类和已知库存筛选，未记余量的材料需自行确认。'):
   '尚未选择材料，展示全部符合筛选的配方。可选择材料缩小范围。';
 const near=candidates.find(m=>m.gaps===1);
 const tip=has&&near?near.recipe.name+' · '+(near.short[0]?name(near.short[0].item.id)+near.short[0].gap:'只差'+name(near.missing[0].id)):
   has&&data.selection.materials.every(x=>['ice','water'].includes(x))?'先选一种主料，或关闭“隐藏无主料交集的配方”。':'试试调整酒名、来源、做法或工具。';
 const emptyAction=state.view==='mix'&&(strict||quick||p.maxMissing!==''||p.hideZero||p.toolsFilter)?
   '<button data-action="relax">查看模糊匹配 · 保留酒名和做法</button>':'<button data-action="reset-filters">重置筛选</button>';
 $('#result-list').innerHTML=groups.slice(0,state.limit).map(m=>card(m,has)).join('')||
   `<div class="empty-state">${icon('glass')}<h3>暂时没有符合条件的配方</h3><p>${e(tip)}</p>${emptyAction}</div>`;
 $('#result-pagination').innerHTML=groups.length>state.limit?`<button class="load-more" data-action="more-results">再看 ${Math.min(40,groups.length-state.limit)} 款（剩余 ${groups.length-state.limit}）</button>`:`<p class="help result-end">已展示全部 ${groups.length} 款</p>`;
}
function card(match, hasInventory) {
 const r=match.recipe, favorite=data.favorites.includes(r.id);
 const language=currentLanguage(), title=recipeName(r,language);
 const secondary=secondaryRecipeName(r,language)||(language==='original'?r.name:r.originalName??r.english);
 const versions=sameNameVersions(r,allRecipes()).length, series=recipeSeries(r);
 const label=match.gaps?(match.short?.length?'余量不足':'缺 '+match.gaps+' 项'):
   match.readiness==='unknown'?(match.groupMatched.length?'按规格齐全':'材料齐全')+' · 余量待确认':'材料及用量充足';
 return `<article class="recipe-card">
   <button class="card-open" data-open="${r.id}" aria-label="查看 ${e(title)} 配方">
     <div class="card-art">${recipeArt(r)}</div>
     <div class="card-copy">
       <h3>${e(title)}</h3>
       ${secondary&&secondary!==title ? `<p class="english">${e(secondary)}</p>` : ''}
       <div class="mini-tags">${r.ingredients.filter(i=>!i.optional&&i.id!=='ice'&&i.id!=='water').slice(0,4)
         .map(i=>`<span>${e(language==='original' ? i.originalName || byId[i.id]?.english || name(i.id) : inventoryLabel(i.id)??name(i.id))}</span>`).join('')}</div>
       <div class="card-meta"><span>${e(r.methods.map(name).join(' / '))}</span><span>${e(versionLabel(r))}</span>
         ${versions>1 ? `<span>${versions} 个版本</span>` : ''}
         ${series&&series.members.length>1 ? `<span>${e(series.name)}系列</span>` : ''}
         ${language!=='original'&&r.nameTranslation?.status==='reference' ? '<span>参考译名</span>' : ''}
         ${data.logs.some(l=>l.recipeId===r.id) ? '<span>我调过</span>' : ''}</div>
       ${hasInventory ? `<div class="match-line"><b class="balance ${match.gaps?'short':match.readiness==='unknown'?'pending':'enough'}">${label}</b>
         ${match.groupMatched.length ? `<span>${match.groupMatched.length} 项按规格匹配</span>` : ''}
         ${match.baseMissing.length ? '<span>基酒缺少</span>' : ''}</div>
         ${match.short?.length?`<p class="missing low">${match.short.map(s=>e((inventoryLabel(s.item.id)??name(s.item.id))+' '+s.gap)).join('、')}</p>`:''}
         ${match.missing.length ? `<p class="missing">缺少：${match.missing.slice(0,5).map(i=>e((i.anyOf??[i.id]).map(name).join(' 或 '))).join('、')}${match.missing.length>5?'…':''}</p>` : ''}`
         : '<span class="card-link">查看完整配方 →</span>'}
     </div>
   </button>
   <button class="favorite-button ${favorite?'active':''}" data-action="favorite" data-id="${r.id}" aria-pressed="${favorite}" aria-label="${favorite?'取消收藏':'收藏'} ${e(title)}">${icon('heart')}</button>
 </article>`;
}
function openDetail(id,{reset=true,remember=true}={}) {
 const r=recipe(id);
 if(!r)return;
 const dialog=$('#detail-dialog'), oldScroll=dialog.scrollTop;
 const relatedOpen=$('.series-panel')?.open;
 state.detailId=id;
 if(reset){state.factor=1;state.unit='original';}
 if(remember){data.recent=[{recipeId:id,at:new Date().toISOString()},...data.recent.filter(x=>x.recipeId!==id)].slice(0,50);persist();}
 const all=allRecipes(), materials=materialMap();
 $('#detail-content').innerHTML=detailTemplate({
   r,match:inspectStock(r,state.factor),versions:sameNameVersions(r,all),
   related:seriesRepresentatives(r,all),series:recipeSeries(r),materials,escape:e,icon,
   favorite:data.favorites.includes(id),factor:state.factor,unit:state.unit,
   hasInventory:!!data.selection.materials.length,
   logs:data.logs.filter(l=>l.recipeId===id).sort((a,b)=>b.at.localeCompare(a.at)),
   language:currentLanguage(),labPractice:canPracticeRecipe(r,materials)
 });
 const extras=document.createElement('section');
 extras.className='detail-personal';
 extras.innerHTML=`<div class="panel-heading"><h3>个人图鉴</h3><button class="text-button" data-action="party-add-detail" data-id="${e(id)}">＋ 聚会酒单</button></div>${markButtons(r,data,e)}`;
 $('#detail-content .ingredients-table').parentElement.after(extras);
 if(!dialog.open)dialog.showModal();
 if(!reset&&relatedOpen&&$('.series-panel'))$('.series-panel').open=true;
 dialog.scrollTop=reset?0:oldScroll;
}
function renderCabinet(){const p=profile();$('#page').innerHTML=`<section class="surface"><div class="toolbar"><label>当前酒柜${profileSelect()}</label><button data-action="new-profile">新增酒柜</button><button data-action="rename-profile">重命名</button><button class="danger" data-action="delete-profile" ${data.profiles.length===1?'disabled':''}>删除酒柜</button></div><p class="help">已记录的余量会与配方用量比较。未填数量或单位无法换算时，结果会提示确认。不会自动扣减。</p><div class="toolbar"><button class="primary-button" data-action="save-cabinet">用当前选材更新酒柜</button><button data-action="load-cabinet">载入酒柜并去选材</button></div><form id="cabinet-add" class="inline-form"><label>添加已有材料<input name="material" list="material-options" placeholder="输入材料名并从列表选择" required></label><button type="submit">添加到酒柜</button></form><div class="table-scroll"><table><thead><tr><th>已存材料（${p.materials.length}）</th><th>数量（选填）</th><th>单位</th><th>操作</th></tr></thead><tbody>${p.materials.map(id=>`<tr><td><b>${e(name(id))}</b></td><td><input class="quantity-input" type="number" min="0" max="1000000000" step="any" data-quantity="${id}" aria-label="${e(name(id))} 数量" value="${p.quantities[id]?.value??''}" placeholder="未记录"></td><td><input class="unit-input" data-quantity-unit="${id}" aria-label="${e(name(id))} 单位" value="${e(p.quantities[id]?.unit??'ml')}" maxlength="30"></td><td><button class="text-button danger" data-action="remove-stock" data-id="${id}">移除</button></td></tr>`).join('')||'<tr><td colspan="4">酒柜还没有材料。可以添加材料，或先去选材再保存。</td></tr>'}</tbody></table></div><h3>我有的工具</h3><p class="help">可在选材页开启工具筛选。工具需求按调制方法推断，仅作参考。</p><div class="chips">${toolCatalog.map(t=>`<button class="chip ${p.tools.includes(t.id)?'selected':''}" data-tool="${t.id}" aria-pressed="${p.tools.includes(t.id)}">${e(t.name)}</button>`).join('')}</div></section>`;}
function renderHistory(){
 const tabs=`<div class="toolbar collection-tabs" role="group" aria-label="历史记录">
   <button type="button" data-action="history-journal" class="${state.historyMode==='journal'?'active':''}" aria-pressed="${state.historyMode==='journal'}">调酒日记</button>
   <button type="button" data-action="history-practice" class="${state.historyMode==='practice'?'active':''}" aria-pressed="${state.historyMode==='practice'}">练习复盘</button></div>`;
 if(state.historyMode==='practice'){$('#page').innerHTML=tabs+practiceHistoryView(data.practiceAttempts,e,fmtDate);return;}
 const logs=[...data.logs].sort((a,b)=>b.at.localeCompare(a.at));
 $('#page').innerHTML=tabs+`<section class="surface"><div class="panel-heading"><h2>我的调酒日记</h2><span class="pill">${logs.length} 次尝试</span></div>${logs.map(l=>journalCard(l,{name,recipe,e,fmtDate})).join('')||'<div class="empty-state"><h3>还没有调酒记录</h3><p>打开一份配方，点击“记一次调酒”，记录评分和自己的调整。</p><button data-view="library">去看配方</button></div>'}</section>`;}
function logForm(recipeId,logId){
 const old=data.logs.find(x=>x.id===logId),r=recipe(recipeId??old?.recipeId);
 journalForm(r,old,state.factor,{e,name,showUI,resolveMaterial,materialMap});
}
function openTimeline(id){
 const r=recipe(id);
 if(!r||r.source.id!=='personal')return;
 const {compare,html}=timelineView(r,data,recipe(r.parentId),{e,name,fmtDate});
 showUI('配方演变',html);
 for(const el of $$('#rev-start,#rev-end'))el.onchange=()=>{
   $('#revision-diff').innerHTML=compare(Number($('#rev-start').value),Number($('#rev-end').value));
 };
}
function renderCustom(){$('#page').innerHTML=`<section class="surface"><div class="panel-heading"><h2>我的创作与修订</h2><button class="primary-button" data-action="new-recipe">${icon('plus')}新增个人配方</button></div><p class="help">公共配方保持原样。“建立个人修订版”会另存一份，并保留原版关联。个人配方也参与匹配、版本比较和补料建议。</p><div class="result-list">${data.recipes.map(r=>card({...matchRecipe(r,selected(),materialMap()),versions:[r]},false)).join('')||'<div class="empty-state"><h3>把自己的比例记下来</h3><p>可创建全新配方，也可以从任一公共配方建立个人修订版。</p></div>'}</div></section>`;}
function beginEditor(id,seed,asCopy=false){const original=seed??recipe(id),personal=!asCopy&&recipe(id)?.source.id==='personal';state.editor=original?structuredClone(original):{name:'',english:'',ingredients:[{id:'gin',amount:'',optional:false}],steps:[''],methods:['shake'],glass:'',servings:1,notes:'',garnishes:[]};const draft=state.editor;draft.ingredients.push(...(draft.garnishes??[]).map(i=>({...i,optional:true})));draft.garnishes=[];if(draft.garnishText){draft.notes=[draft.notes,`装饰：${draft.garnishText}`].filter(Boolean).join('\n');draft.garnishText='';}draft.editId=personal?id:null;draft.parentId=personal?original.parentId:original?.id;draft.familyId=original?.familyId;draft.servings=original?.servings??1;renderEditor();}
function renderEditor(){const r=state.editor;showUI(r.editId?'编辑个人配方':r.parentId?'建立个人修订版':'新增个人配方',`<form id="recipe-form"><div class="form-grid"><label>中文名 / 酒名<input name="name" required maxlength="160" value="${e(r.name)}"></label><label>原文名（选填）<input name="english" maxlength="160" value="${e(r.english)}"></label><label>杯型<input name="glass" maxlength="160" value="${e(r.glass)}" placeholder="例如：古典杯"></label><label>原配方份数<input name="servings" type="number" min="0.1" max="100" step="0.1" required value="${r.servings}"></label></div><h3>材料与用量</h3><p class="help">从材料列表选择；配方内用作主料的薄荷等不要标成可选。装饰请标为可选。替代项原样保留，重新选择材料会改为单一材料。</p><div id="editor-rows">${r.ingredients.map((i,n)=>`<div class="ingredient-editor" data-row="${n}"><label>材料<input data-field="material" list="material-options" value="${e(name(i.id))}" required></label><label>用量与单位<input data-field="amount" value="${e(i.amount)}" placeholder="例如 45 ml / 适量" maxlength="200" required></label><label class="check-label"><input data-field="optional" type="checkbox" ${i.optional?'checked':''}>可选</label><button type="button" class="text-button danger" data-action="remove-editor-row" data-index="${n}" ${r.ingredients.length===1?'disabled':''}>移除</button></div>`).join('')}</div><button type="button" data-action="add-editor-row">添加材料行</button><details><summary>材料列表里没有？登记一种新材料</summary><div class="inline-form"><label>新材料名称<input id="new-material-name" maxlength="160"></label><label>分类<select id="new-material-category">${categories.filter(c=>c.id!=='method').map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}</select></label><button type="button" data-action="add-user-material">登记并添加</button></div></details><h3>做法（可多选）</h3><div class="check-options">${catalog.filter(m=>m.category==='method').map(m=>`<label><input name="method" type="checkbox" value="${m.id}" ${r.methods.includes(m.id)?'checked':''}>${e(m.name)}</label>`).join('')}</div><label>调制步骤（每行一步）<textarea name="steps" rows="6" required>${e(r.steps.join('\n'))}</textarea></label><label>装饰与备注<textarea name="notes" rows="3" maxlength="5000">${e(r.notes??'')}</textarea></label>${revisionFields(r,e)}<p id="editor-error" class="error" role="alert"></p><button class="primary-button" type="submit">保存个人配方</button></form>`);}
function readEditor(){const f=$('#recipe-form'),r=state.editor;r.revisionRating=Number(f.elements.versionRating.value);r.revisionReview=f.elements.versionReview.value;
 r.name=f.elements.name.value.trim();r.english=f.elements.english.value.trim();r.glass=f.elements.glass.value.trim();r.servings=Number(f.elements.servings.value);r.steps=f.elements.steps.value.split('\n').map(x=>x.trim()).filter(Boolean);r.notes=f.elements.notes.value.trim();r.methods=$$('input[name="method"]:checked').map(x=>x.value);r.ingredients=$$('.ingredient-editor').map((row,n)=>{const old=r.ingredients[n],value=row.querySelector('[data-field="material"]').value,id=old?.id&&name(old.id)===value?old.id:resolveMaterial(value);return {id:id??value,amount:row.querySelector('[data-field="amount"]').value.trim(),optional:row.querySelector('[data-field="optional"]').checked,amountSpecified:true,...(old?.id===id&&old.anyOf?{anyOf:old.anyOf}:{} )};});return r;}
function renderShopping(){$('#page').innerHTML=`<div class="shopping-layout"><section class="surface"><div class="panel-heading"><h2>我的采购清单</h2><span class="pill">待购 ${data.shopping.filter(x=>!x.checked).length} 项</span></div><p class="help">勾选后点击“收入酒柜”，按清单中的毫升数补充已记录的容量。未标量或单位不同的材料请在酒柜核对。</p><form id="shopping-add" class="inline-form"><label>手动添加材料<input name="material" list="material-options" required placeholder="选择一种材料"></label><button type="submit">添加</button></form><div class="shopping-items">${data.shopping.map((item,n)=>`<article class="shopping-item ${item.checked?'checked':''}"><label class="check-label"><input type="checkbox" data-shop-check="${n}" ${item.checked?'checked':''}><b>${e(name(item.id))}</b></label><div><p>${e(shoppingAmount(item))||'按需购买'}</p><p class="help">${item.notes.map(e).join('；')}</p></div><div class="toolbar"><button data-action="shop-replace" data-index="${n}">换成替代材料</button><button class="text-button danger" data-action="shop-remove" data-index="${n}">移除</button></div></article>`).join('')||'<div class="empty-state"><h3>还没有待购材料</h3><p>在配方详情中加入缺料，或从补料建议中选择。</p></div>'}</div><div class="toolbar"><button class="primary-button" data-action="stock-purchased" ${!data.shopping.some(x=>x.checked)?'disabled':''}>已购材料收入「${e(profile().name)}」</button><button data-action="export-shopping">导出文本清单</button></div></section>${restockPanel(data,profile(),allRecipes(),materialMap(),selected(),state,name,e)}</div>`;}
function compare(id, scope='same') {
 const r=recipe(id);
 const all=allRecipes();
 const others=scope==='series' ? seriesRepresentatives(r,all).map(item=>item.recipe) : [];
 const versions=[r,...sameNameVersions(r,all).filter(version=>version.id!==id),...others];
 const defaults=scope==='series' ? [r,...others] : versions;
 state.comparison={
   scope,versions,selected:defaults.slice(0,scope==='series'?3:4).map(version=>version.id)
 };
 renderComparison();
}
function renderComparison(keepOpen=false, focusId='') {
 const comparison=state.comparison;
 showUI(comparison.scope==='series'?'同系列配方对比':'同名版本比较',
   compareView({...comparison,language:currentLanguage(),name,e}));
 if(keepOpen) $('.comparison-choices').open=true;
 if(focusId) $(`[data-compare-id="${CSS.escape(focusId)}"]`)?.focus({preventScroll:true});
}
function startPractice(id) {
 state.practice={id,index:0,checked:[],seconds:30,due:null,remaining:30,progressByLanguage:{}};
 renderPractice();
 $('#practice-dialog').showModal();
}
function renderPractice() {
 const p=state.practice,r=recipe(p.id),language=currentLanguage(),text=recipeSteps(r);
 const lane=text.aligned?'aligned':language==='original'&&text.original.length?'original':'zh';
 if (p.lane && p.lane!==lane) {
   p.progressByLanguage[p.lane]={index:p.index,checked:p.checked};
   const saved=p.progressByLanguage[lane]??{index:0,checked:[]};
   p.index=saved.index;p.checked=saved.checked;
 }
 p.lane=lane;
 const steps=practiceSteps(r,language), count=steps.length;
 const row=steps[p.index]??steps[0];
 $('#practice-content').innerHTML=`<div class="dialog-top">
   <h2 id="practice-title">${e(recipeName(r,language))}</h2><button class="icon-button" data-action="close-practice" aria-label="关闭跟做">${icon('close')}</button>
 </div><div class="dialog-body">
   ${languageButtons(language,'practice')}
   <p class="help">${stepTranslationNote(text)}</p>
   <div class="practice-progress"><span>第 ${p.index+1} / ${count} 步</span><span>已完成 ${p.checked.length} 步</span></div>
   <progress max="${count}" value="${p.checked.length}"></progress>
   <p class="practice-step">${e(row.text)}${row.original?`<span class="step-original">${e(row.original)}</span>`:''}</p>
   ${language==='both'&&text.availableCount&&text.original.length&&!text.aligned?`<details><summary>查看完整来源步骤</summary><ol>${text.original.map(s=>`<li>${e(s)}</li>`).join('')}</ol></details>`:''}
   <label class="check-label"><input id="step-done" type="checkbox" ${p.checked.includes(p.index)?'checked':''}>这一步完成了</label>
   <div class="toolbar"><button data-action="step-prev" ${p.index===0?'disabled':''}>上一步</button>
   <button class="primary-button" data-action="step-next" ${p.index===count-1?'disabled':''}>下一步</button></div>
   <section class="timer"><h3>${icon('clock')}辅助计时</h3><div class="toolbar">
   <label>自行设定秒数<input id="timer-seconds" type="number" min="1" max="7200" step="1" value="${p.seconds}"></label>
   <strong id="timer-display" role="timer">${p.remaining} 秒</strong><button data-action="timer-toggle">${p.due?'暂停':'开始'}</button>
   <button data-action="timer-reset">重置</button></div><p class="help">计时结束时在窗口内提示，关闭跟做会暂停。</p></section>
   <details><summary>材料准备清单</summary><div class="check-options">${r.ingredients.map((i,n)=>`
     <label><input type="checkbox" data-prep="${n}" ${p.prepared?.includes(n)?'checked':''}>${e(name(i.id))} · ${e(scaleAmount(i,state.factor,state.unit).text)}</label>`).join('')}
   </div></details>
 </div>`;
}
function tick(){const p=state.practice;if(!p?.due)return;p.remaining=Math.max(0,Math.ceil((p.due-Date.now())/1000));if($('#timer-display'))$('#timer-display').textContent=`${p.remaining} 秒`;if(p.remaining===0){p.due=null;clearInterval(timer);renderPractice();toast('计时结束，可以检查这一步了。');}}
function pauseTimer(){if(state.practice?.due){tick();state.practice.due=null;}clearInterval(timer);}
function about() {
 const counts=libraryMeta.v4?.stepCounts??{};
 const textCount=(counts.edited??0)+(counts.reference??0)+(counts.source??0);
 showUI(`微醺手册 ${libraryMeta.appVersion}`,`
   <p>${libraryMeta.drinkCount} 组酒名，${libraryMeta.recipeCount} 份离线配方。${textCount} 份有完整中文步骤。</p>
   <h3>随手翻译</h3><p>右侧的「译」可以选句、翻译当前页或互查酒名。内置译文离线可用，未收录的文字可手动联网翻译。</p>
   <h3>切换语言</h3><p>在配方列表、详情或跟做中点击「中文」「原文」或「中外文对照」。参考译文与来源译文会注明，出处可在详情查看。</p>
   <h3>按规格选材</h3><p>白朗姆、金朗姆、黑朗姆等规格分开选择。搜索品牌可找到对应规格，原方写法保留在配方详情。旧版未细分库存可在选材页重新确认。</p>
   <h3>比较配方</h3><p>在配方详情展开“配方对照”，可切换同名版本或选两至四份同系列变体进行对比。</p>
   <h3>调酒实验台</h3><p>选好原料后可定量倒入，也可按住连续倒入。松手就停，每次记录实际倒入量。可选择杯型并拖动画面转动视角，最多偏离正面 45°。液体可分层，搅拌或摇和后逐渐混合。</p>
   <h3>个人图鉴与日记</h3><p>在“我的”设置风味偏好，按酒名标记进度。在配方详情记一次调酒，日记可以保留实调用量、品鉴和一张压缩照片。个人配方每次保存会保留一个版本。</p>
   <h3>学习与聚会</h3><p>课堂需要完成随堂题并保存达标的单份练习。聚会酒单按杯数汇总需求，再核对当前酒柜。单位或份数待核对时，请结合原配方调整。</p>
   <h3>个人资料</h3><p>酒柜、收藏、调酒记录和个人配方保存在当前设备，可导出备份。匹配时会核对酒柜里的已知余量，未知数量会单独提示。</p>
 `);
}
document.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="https:"]');if(isAndroid&&link){event.preventDefault();openExternal(link.href).catch(()=>toast('未能打开外部浏览器。'));return;}
 const b=event.target.closest('button,[data-action="home"]');if(!b||b.disabled)return;
 if(b.dataset.labWorkspace){
   const mode=b.dataset.labWorkspace;
   if(state.view==='lab'&&Object.hasOwn(labDrafts,mode)&&mode!==labMode){
     labMode=mode;
     render();
     $(`[data-lab-workspace="${mode}"]`)?.focus({preventScroll:true});
   }
   return;
 }
 if(b.dataset.answer!==undefined){
   const lesson=lessons.find(x=>x.id===b.dataset.lesson),index=Number(b.dataset.answer);
   state.lesson=lesson.id;state.response={id:lesson.id,index,correct:checkAnswer(data.guide.learning,lesson,index)};
   if(state.response.correct)persist();
   $('#page').innerHTML=courseView(data,state,recipe,e);return;
 }
 if(b.dataset.supply){
   state.supply=b.dataset.supply;state.supplyLimit=12;renderShopping();return;
 }
 if(b.dataset.unlock!==undefined){
   const option=state.suggestions[Number(b.dataset.unlock)],choice=option.drinks[Number(b.dataset.index)];
   for(const item of choice.items)addShopping(data.shopping,item,{id:option.id,recipeName:choice.recipe.name});
   persist();renderShopping();toast('已按所选配方补入缺口。');return;
 }
 if(b.dataset.mark){
   toggleMark(data.guide,b.dataset.family,b.dataset.mark);persist();
   if(state.view==='atlas')$('#page').innerHTML=atlasView(allRecipes(),data,state,e);
   if($('#detail-dialog').open)openDetail(state.detailId,{reset:false,remember:false});
   return;
 }
 if(b.dataset.atlas){
   state.atlas=b.dataset.atlas;state.atlasLimit=30;
   $('#page').innerHTML=atlasView(allRecipes(),data,state,e);return;
 }
 if(b.dataset.view){state.quick='';state.view=b.dataset.view;if(state.view==='favorites'){state.quality='';state.alcohol='';}else if(state.view==='mix'||state.view==='library')state.quality='complete';state.limit=40;state.query='';state.source='';state.series='';render();window.scrollTo(0,0);return;}
 if(b.dataset.recipeLanguage){
   data.preferences.recipeLanguage=b.dataset.recipeLanguage;persist();
   if($('#detail-dialog').open)openDetail(state.detailId,{reset:false,remember:false});
   if($('#practice-dialog').open)renderPractice();
   for(const button of $$('[data-recipe-language]'))button.setAttribute('aria-pressed',String(button.dataset.recipeLanguage===currentLanguage()));
   if($('#result-list'))renderResults();else if(state.view==='custom')renderCustom();
   $(`[data-language-scope="${b.dataset.languageScope}"][data-recipe-language="${currentLanguage()}"]`)?.focus({preventScroll:true});
   return;
 }
 if(b.dataset.nameExample){state.nameQuery=b.dataset.nameExample;state.nameDirection='auto';state.nameLimit=24;$('#name-query').value=state.nameQuery;$('#name-direction').value='auto';renderNameResults();return;}
 if(b.dataset.copyName){copyName(b.dataset.copyName);return;}
 if(b.dataset.open){if(b.closest('#translate-names-content'))translation.close(false);if(b.dataset.compareOpen)$('#ui-dialog').close();openDetail(b.dataset.open);return;}
 if(b.dataset.material){
   const rawId=canonicalMaterial(b.dataset.material), method=byId[rawId]?.category==='method';
   const id=method?rawId:inventoryType(rawId), key=method?'methods':'materials', previous=data.selection[key];
   const same=value=>(method?value:inventoryType(value))===id;
   data.selection[key]=previous.some(same)?previous.filter(value=>!same(value)):[...previous,id];
   if(!data.selection.materials.length){state.quick='';$('.active-quick')?.remove();}
   state.limit=40;persist();renderCategories();renderSelection();renderResults();
   if(b.closest('.chips'))document.querySelector(`#category-list [data-material="${CSS.escape(id)}"]`)?.focus({preventScroll:true});
   return;
 }
 if(b.dataset.expand){state.expanded.has(b.dataset.expand)?state.expanded.delete(b.dataset.expand):state.expanded.add(b.dataset.expand);renderCategories();return;}
 if(b.dataset.quick){
   state.quick=state.quick===b.dataset.quick?'':b.dataset.quick;
   state.limit=40;
   if(state.quick){data.preferences.mode='fuzzy';data.preferences.maxMissing='';persist();}
   renderWorkbench();
   if(matchMedia('(max-width:980px)').matches)$('#results').scrollIntoView({block:'start'});
   return;
 }
 if(b.dataset.mode){state.quick='';data.preferences.mode=b.dataset.mode;persist();renderWorkbench();return;}
 if(b.dataset.tool){const p=profile();p.tools=p.tools.includes(b.dataset.tool)?p.tools.filter(x=>x!==b.dataset.tool):[...p.tools,b.dataset.tool];persist();renderCabinet();return;}
 const action=b.dataset.action,id=b.dataset.id,n=Number(b.dataset.index);
 if(action?.startsWith('party-')||action==='remove-drink'){
   try{parties().action(action,id,b);}catch(err){toast(err.message);}
   return;
 }
 if(action==='start-lesson'||action==='confirm-lesson'){
   state.lesson=id;
   if(action==='start-lesson'&&labDrafts.practice?.doses.length){
     showUI('开始新练习',`<p>练习杯里还有原料。开始课程将清空练习杯，挑战模式的杯子会保留。</p><button data-action="confirm-lesson" data-id="${e(id)}">清空练习杯并开始</button>`);
   }else startLabTarget(id,{fresh:true,glassId:servingGlassOptions(recipe(id))[0]});
 }
 else if(action==='next-lesson'){state.lesson=id;state.response=null;render();window.scrollTo(0,0);}
 else if(action==='atlas-more'){state.atlasLimit+=30;$('#atlas-list').innerHTML=atlasList(familyProgress(allRecipes(),data),data,state,e);}
 else if(action==='taste-clear'){data.guide.palate=null;persist();render();}
 else if(action==='daily')openDetail(id);
 else if(action==='rotate'){state.rotation++;renderResults();}
 else if(action==='home'){state.view='mix';render();}
 else if(action==='about')about();
 else if(action==='clear-name-query'){state.nameQuery='';state.nameLimit=24;$('#name-query').value='';renderNameResults();$('#name-query').focus();}
 else if(action==='more-name-results'){state.nameLimit+=24;renderNameResults();}
 else if(action==='close-ui')$('#ui-dialog').close();
 else if(action==='close-detail')$('#detail-dialog').close();
 else if(action==='clear'){state.quick='';state.materialQuery='';data.selection={materials:[],methods:[]};persist();renderWorkbench();}
 else if(action==='find'){$('#results').scrollIntoView({behavior:'smooth',block:'start'});}
 else if(action==='more-results'){state.limit+=40;renderResults();}
 else if(action==='relax'){
   const p=data.preferences;
   if(state.quick||p.mode==='strict'||p.maxMissing!==''){state.quick='';p.mode='fuzzy';p.maxMissing='';}
   else if(p.toolsFilter)p.toolsFilter=false;
   else p.hideZero=false;
   persist();renderWorkbench();
 }
 else if(action==='reset-filters'){state.source='';state.alcohol='';state.quality='';state.query='';state.series='';state.quick='';if(state.view==='mix')data.selection.methods=[];persist();renderWorkbench();}
 else if(action==='save-cabinet'){
   const p=profile(),types=new Set(data.selection.materials.map(inventoryType));
   const keep=p.materials.filter(id=>types.has(inventoryType(id)));
   const known=new Set(keep.map(inventoryType));
   const before={materials:p.materials,quantities:{...p.quantities}};
   p.materials=[...keep,...data.selection.materials.filter(id=>!known.has(inventoryType(id)))];
   for(const id of Object.keys(p.quantities))if(!p.materials.includes(id))delete p.quantities[id];
   persist();if(state.view==='cabinet')renderCabinet();else renderResults();
   const removed=before.materials.filter(id=>!p.materials.includes(id));
   if(removed.length){
     state.stockUndo={p,before};
     showUI('酒柜已更新',`<p>保留 ${p.materials.length} 项，移除 ${removed.length} 项。</p>
       <p class="help">${removed.map(id=>e(name(id))).join('、')}</p>
       <div class="toolbar"><button data-action="undo-stock">撤销更新</button><button class="primary-button" data-action="close-ui">完成</button></div>`);
   }else toast(`已更新「${p.name}」的 ${p.materials.length} 项材料`);
 }
 else if(action==='undo-stock'&&state.stockUndo){
   const {p,before}=state.stockUndo;
   Object.assign(p,before);state.stockUndo=null;persist();$('#ui-dialog').close();render();
 }
 else if(action==='load-cabinet'){data.selection.materials=[...profile().materials];persist();state.view='mix';render();toast('已载入酒柜，做法选择保留。');}
 else if(['new-profile','rename-profile','delete-profile'].includes(action)){if(action==='delete-profile')showUI('删除酒柜',`<p>删除「${e(profile().name)}」的库存记录？当前选材和其他酒柜会保留。</p><button class="danger" data-action="confirm-delete-profile">确认删除这个酒柜</button>`);else showUI(action==='new-profile'?'新增酒柜':'重命名酒柜',`<form id="profile-form" data-new="${action==='new-profile'}"><label>酒柜名称<input name="name" required maxlength="80" value="${action==='rename-profile'?e(profile().name):''}" placeholder="例如：朋友聚会"></label><button class="primary-button" type="submit">保存</button></form>`);}
 else if(action==='confirm-delete-profile'){if(data.profiles.length<=1)return;data.profiles=data.profiles.filter(x=>x.id!==data.activeProfileId);data.activeProfileId=data.profiles[0].id;persist();$('#ui-dialog').close();renderCabinet();}
 else if(action==='remove-stock'){profile().materials=profile().materials.filter(x=>x!==id);delete profile().quantities[id];persist();renderCabinet();}
 else if(action==='favorite'){data.favorites=data.favorites.includes(id)?data.favorites.filter(x=>x!==id):[...data.favorites,id];persist();if($('#detail-dialog').open)openDetail(state.detailId,{reset:false,remember:false});if(['mix','library','favorites'].includes(state.view))renderResults();else if(state.view==='custom')renderCustom();}
 else if(action==='show-recent'||action==='show-favorites'){state.recent=action==='show-recent';renderWorkbench();}
 else if(action==='log')logForm(id);
 else if(action==='photo'){
   const log=data.logs.find(x=>x.id===id);
   if(log?.photo)showUI(log.name,`<img class="full-photo" alt="调酒日记成品" src="${e(log.photo)}">`);
 }
 else if(action==='remix'){
   const log=data.logs.find(x=>x.id===id);
   if(log?.mix)beginEditor(log.recipeId,{...log.mix,notes:[log.mix.notes,log.change,log.note].filter(Boolean).join('\n').slice(0,5000)},true);
 }
 else if(action==='timeline')openTimeline(id);
 else if(action==='restore-revision'){
   const r=recipe(id);
   const seed=b.dataset.version==='original'?recipe(r.parentId):revisionsFor(data.guide,id).find(v=>v.id===b.dataset.version)?.recipe;
   if(seed)beginEditor(id,{...seed,parentId:r.parentId,familyId:r.familyId});
 }
 else if(action==='edit-log')logForm(null,id);
 else if(action==='delete-log'){const old=data.logs.find(l=>l.id===id);data.logs=data.logs.filter(l=>l.id!==id);persist();renderHistory();showUI('记录已删除',`<p>已移除「${e(old.name)}」的记录。</p><button data-action="undo-log">撤销删除</button>`);state.deletedLog=old;}
 else if(action==='undo-log'){if(state.deletedLog)data.logs.push(state.deletedLog);state.deletedLog=null;persist();$('#ui-dialog').close();renderHistory();}
 else if(action==='new-recipe')beginEditor();
 else if(action==='edit-recipe')beginEditor(id);
 else if(action==='delete-recipe')showUI('删除个人配方',`<p>删除「${e(recipe(id).name)}」及其演变记录，并将其从聚会酒单移除？已保存的调酒日记会保留。</p><button class="danger" title="删除个人配方及其演变记录" data-action="confirm-delete-recipe" data-id="${id}">确认删除个人配方</button>`);
 else if(action==='confirm-delete-recipe'){
   data.guide.versions=data.guide.versions.filter(v=>v.recipe.id!==id);
   for(const plan of data.guide.parties)plan.drinks=plan.drinks.filter(d=>d.id!==id);
   data.recipes=data.recipes.filter(r=>r.id!==id);data.favorites=data.favorites.filter(x=>x!==id);data.recent=data.recent.filter(x=>x.recipeId!==id);persist();$('#ui-dialog').close();$('#detail-dialog').close();render();}
 else if(action==='add-editor-row'){readEditor();state.editor.ingredients.push({id:'gin',amount:'',optional:false});renderEditor();}
 else if(action==='remove-editor-row'){readEditor();state.editor.ingredients.splice(n,1);renderEditor();}
 else if(action==='add-user-material'){const value=$('#new-material-name').value.trim(),category=$('#new-material-category').value;if(!value)return toast('请填写新材料名称');if(resolveMaterial(value))return toast('已有同名材料，请从列表选择');readEditor();const m={id:`user-${newId()}`,name:value,english:'',aliases:[],category};data.materials.push(m);state.editor.ingredients.push({id:m.id,amount:'',optional:false});persist();fillDatalist();renderEditor();}
 else if(action==='compare'||action==='compare-series')compare(id,action==='compare-series'?'series':'same');
 else if(action==='practice')startPractice(id);
 else if(action==='lab-practice')startLabTarget(id,{multiplier:state.factor});
 else if(action==='history-journal'||action==='history-practice'){state.historyMode=action==='history-practice'?'practice':'journal';renderHistory();}
 else if(action==='open-practice-review')reviewPractice(id);
 else if(action==='retry-practice'||action==='confirm-retry-practice')retryPractice(id,action==='confirm-retry-practice');
 else if(action==='close-practice'){pauseTimer();$('#practice-dialog').close();}
 else if(action==='step-prev'||action==='step-next'){state.practice.index+=action==='step-next'?1:-1;renderPractice();}
 else if(action==='timer-toggle'){const p=state.practice;if(p.due)pauseTimer();else {const seconds=Number($('#timer-seconds').value);if(!Number.isInteger(seconds)||seconds<1||seconds>7200)return toast('请设置 1–7200 秒');if(seconds!==p.seconds||p.remaining===0){p.seconds=seconds;p.remaining=seconds;}p.due=Date.now()+p.remaining*1000;timer=setInterval(tick,250);}renderPractice();}
 else if(action==='timer-reset'){pauseTimer();state.practice.remaining=state.practice.seconds;renderPractice();}
 else if(action==='shop-missing'){
   const r=recipe(id),gaps=shoppingGaps(inspectStock(r,state.factor));
   for(const {item,deficit} of gaps)addShopping(data.shopping,item,{factor:deficit?1:state.factor,recipeName:r.name});
   persist();toast(`已加入 ${gaps.length} 项缺料，已知库存只补差额。`);if(state.view==='shopping')renderShopping();
 }
 else if(action==='more-supply'){state.supplyLimit+=12;renderShopping();}
 else if(action==='shop-suggestion'){addShopping(data.shopping,{id,amount:'按需购买'},{recipeName:'补一项建议'});persist();renderShopping();}
 else if(action==='shop-check'){}
 else if(action==='shop-remove'){data.shopping.splice(n,1);persist();renderShopping();}
 else if(action==='shop-replace')showUI('换成替代材料',`<form id="replace-shopping" data-index="${n}"><p>请按配方确认替代材料，原清单用量保持不变。</p><label>替代材料<input name="material" list="material-options" required></label><button class="primary-button" type="submit">替换这项材料</button></form>`);
 else if(action==='stock-purchased'){
   const p=profile(),checked=data.shopping.filter(x=>x.checked).map(x=>receivePurchase(p,x));
   data.selection.materials=[...new Set([...data.selection.materials,...checked.map(x=>x.id)])];
   data.shopping=data.shopping.filter(x=>!x.checked);persist();renderShopping();
   toast(`已将 ${checked.length} 项加入酒柜和当前选材。`+(checked.some(x=>x.check)?'部分用量请在酒柜核对。':''));
 }
 else if(action==='export-shopping'){download('微醺手册-补料清单.txt',data.shopping.map(x=>`${x.checked?'[已购]':'[待购]'} ${name(x.id)} · ${shoppingAmount(x)||'按需购买'}\n${x.notes.join('；')}`).join('\n\n'),'text/plain;charset=utf-8').then(saved=>{if(saved)toast('已导出补料文本清单。');});}
 else if(action==='export'){download(`微醺手册-个人备份-${new Date().toISOString().slice(0,10)}.json`,exportBackup(data)).then(saved=>{if(saved)toast('已导出酒柜、收藏、记录、个人配方和补料清单。');});}
 else if(action==='export-recovery')download('微醺手册-原始资料-待修复.json',localStorage.getItem('sip-and-find.user.v2')??'');
 else if(action==='import'){$('#import-file').value='';$('#import-file').click();}
 else if(action==='confirm-import'){
   const before=data,blocked=storageBlocked;
   data=state.pendingImport;storageBlocked=false;
   if(!persist()){
     data=before;storageBlocked=blocked;refreshPersonalOverview();
     showUI('未能导入','<p>设备存储空间不足或暂时不可用，原有资料已保留。</p>');return;
   }
   state.pendingImport=null;state.response=null;state.lesson=null;state.stockUndo=null;state.deletedLog=null;
   labDrafts.challenge=null;labDrafts.practice=null;$('#ui-dialog').close();$('#detail-dialog').close();pauseTimer();$('#practice-dialog').close();fillDatalist();render();toast('备份已导入。');}
});
document.addEventListener('input',event=>{const t=event.target;
 if(t.id==='party-query'){parties().search(t.value);return;}
 if(t.dataset.taste){t.nextElementSibling.textContent=t.value;return;}
 if(t.id==='atlas-query'){state.atlasQuery=t.value;state.atlasLimit=30;$('#atlas-list').innerHTML=atlasList(familyProgress(allRecipes(),data),data,state,e);return;}
 if(t.id==='material-search'){state.materialQuery=t.value;renderCategories();}else if(t.id==='recipe-search'){state.query=t.value;state.limit=40;renderResults();}else if(t.id==='name-query'){state.nameQuery=t.value;state.nameLimit=24;renderNameResults();}});
document.addEventListener('change',async event=>{
 const t=event.target;
 if(t.id==='party-select'||t.dataset.partyField){parties().change(t);return;}
 if(t.id==='lesson-select'){state.lesson=t.value;state.response=null;$('#page').innerHTML=courseView(data,state,recipe,e);return;}
 if(t.id==='only-wanted'){state.wantedOnly=t.checked;renderShopping();return;}
 if(t.id==='name-direction'){state.nameDirection=t.value;state.nameLimit=24;renderNameResults();return;}
 if(['source-filter','quality-filter','alcohol-filter','series-filter'].includes(t.id)){state[{'source-filter':'source','quality-filter':'quality','alcohol-filter':'alcohol','series-filter':'series'}[t.id]]=t.value;state.limit=40;renderResults();}
 else if(t.id==='max-missing'){state.quick='';data.preferences.maxMissing=t.value;persist();renderResults();}
 else if(['hide-zero','implicit-basics','tools-filter'].includes(t.id)){data.preferences[{'hide-zero':'hideZero','implicit-basics':'implicitBasics','tools-filter':'toolsFilter'}[t.id]]=t.checked;persist();renderResults();}
 else if(t.id==='profile-select'){data.activeProfileId=t.value;persist();if(state.view==='cabinet')renderCabinet();else renderResults();}
 else if(t.dataset.quantity||t.dataset.quantityUnit){const id=t.dataset.quantity??t.dataset.quantityUnit,value=Number($(`[data-quantity="${id}"]`).value),raw=$(`[data-quantity="${id}"]`).value,unit=$(`[data-quantity-unit="${id}"]`).value.trim();if(raw===''||!unit)delete profile().quantities[id];else if(Number.isFinite(value)&&value>=0&&value<=1e9)profile().quantities[id]={value,unit};else return toast('数量须为 0–10亿之间的数字');persist();}
 else if(t.id==='detail-version')openDetail(t.value);
 else if(t.dataset.compareId&&state.comparison){const id=t.dataset.compareId;const selected=state.comparison.selected;state.comparison.selected=t.checked?[...new Set([...selected,id])].slice(0,4):selected.filter(value=>value!==id);renderComparison(true,id);}
 else if(t.id==='detail-factor'||t.id==='detail-unit'){if(t.id==='detail-factor')state.factor=Number(t.value);else state.unit=t.value;openDetail(state.detailId,{reset:false,remember:false});}
 else if(t.id==='step-done'){const p=state.practice;p.checked=t.checked?[...new Set([...p.checked,p.index])]:p.checked.filter(x=>x!==p.index);renderPractice();}
 else if(t.dataset.prep!==undefined){const p=state.practice,n=Number(t.dataset.prep);p.prepared=t.checked?[...(p.prepared??[]),n]:(p.prepared??[]).filter(x=>x!==n);}
 else if(t.dataset.shopCheck!==undefined){data.shopping[Number(t.dataset.shopCheck)].checked=t.checked;persist();renderShopping();}
 else if(t.id==='import-file'&&t.files[0]){try{if(t.files[0].size>10*1024*1024)throw new Error('备份不能超过 10 MB');state.pendingImport=parseBackup(await t.files[0].text());showUI('导入个人备份',`<p>已校验：${state.pendingImport.profiles.length} 个酒柜、${state.pendingImport.favorites.length} 个收藏、${state.pendingImport.logs.length} 条记录、${state.pendingImport.recipes.length} 份个人配方，${state.pendingImport.guide.versions.length} 个修订版本，${state.pendingImport.guide.parties.length} 份聚会酒单。</p><p class="notice warn">导入将替换当前个人资料。可先导出现有资料再继续。</p><div class="toolbar"><button data-action="export">先导出现有备份</button><button class="primary-button" data-action="confirm-import">确认替换并导入</button></div>`);}catch(error){toast(`导入失败：${error.message}`);}}
});
document.addEventListener('submit',event=>{const f=event.target;event.preventDefault();
 if(f.id==='party-form'){parties().submit(f);return;}
 if(f.id==='palate-form'){data.guide.palate=readTaste(f);if(persist()){render();toast('风味档案已保存。');}return;}
 if(f.id==='name-lookup-form'){state.nameQuery=$('#name-query').value;state.nameLimit=24;renderNameResults();return;}
 if(f.id==='cabinet-add'||f.id==='shopping-add'||f.id==='replace-shopping'){const id=resolveMaterial(f.elements.material.value);if(!id)return toast('请从材料列表中选择已登记材料');if(f.id==='cabinet-add'){profile().materials=[...new Set([...profile().materials,id])];persist();renderCabinet();}else if(f.id==='shopping-add'){addShopping(data.shopping,{id,amount:'按需购买'});persist();renderShopping();}else {data.shopping[Number(f.dataset.index)].id=id;persist();$('#ui-dialog').close();renderShopping();}}
 else if(f.id==='profile-form'){const name=f.elements.name.value.trim();if(!name)return;if(f.dataset.new==='true'){if(data.profiles.length>=50)return toast('最多保存 50 个酒柜');const p={id:newId(),name,materials:[],quantities:{},tools:[]};data.profiles.push(p);data.activeProfileId=p.id;}else profile().name=name;persist();$('#ui-dialog').close();renderCabinet();}
 else if(f.id==='log-form'){
   const prior=data.logs,old=prior.find(x=>x.id===f.dataset.log);
   try{
     const log={...f.readLog(),id:old?.id??newId()};
     log.revisionId=old?old.revisionId:revisionsFor(data.guide,log.recipeId).at(-1)?.id;
     data.logs=[...prior.filter(x=>x.id!==log.id),log];
     if(!persist()){data.logs=prior;refreshPersonalOverview();throw Error('保存失败，原日记已保留。请检查存储空间或移除照片再试。');}
     $('#ui-dialog').close();toast('调酒记录已保存。');
     if(['history','atlas','palate'].includes(state.view))render();
     if($('#detail-dialog').open)openDetail(state.detailId,{reset:false,remember:false});
   }catch(err){$('#log-error').textContent=err.message;}
 }
 else if(f.id==='recipe-form'){try{const input=readEditor();validateRecipe(input,materialMap());const id=input.editId??`user-${newId()}`,r={id,familyId:input.familyId??id,parentId:input.parentId,name:input.name,english:input.english,order:10000+data.recipes.length,methods:input.methods,glass:input.glass,servings:input.servings,ingredients:input.ingredients,garnishes:(input.garnishes??[]).map(i=>({...i,optional:true})),garnishText:input.garnishText??'',steps:input.steps,stepLanguage:'zh',notes:input.notes,alcoholic:'unknown',source:{id:'personal',name:'个人配方',version:'用户维护'},dataQuality:{status:'complete',missingAmounts:[],review:'个人维护'},updatedAt:new Date().toISOString()};const prior=data.recipes,versionCount=data.guide.versions.length;
   if(versionCount>=9999)throw Error('版本记录较多，请先备份整理。');
   addRevision(data.guide,prior.find(x=>x.id===id),r,f.elements.versionReview.value.trim(),Number(f.elements.versionRating.value),newId);
   data.recipes=[...prior.filter(x=>x.id!==id),r];
   if(!persist()){data.recipes=prior;data.guide.versions.length=versionCount;refreshPersonalOverview();throw Error('存储空间不足，已保留之前的版本。');}
   $('#ui-dialog').close();state.view='custom';render();openDetail(id);toast('个人配方已保存，公共原版保留。');}catch(error){$('#editor-error').textContent=error.message;}}
});
$('#practice-dialog').addEventListener('close',pauseTimer);
document.addEventListener('toggle',event=>{
 const target=event.target;
 if(target.classList?.contains('filter-drawer'))state.filtersOpen=target.open;
},true);
document.addEventListener('keydown',event=>{if(event.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)&&!$$('dialog[open]').length){event.preventDefault();$('#recipe-search')?.focus();}});
let lastNativeBack=0;
window.addEventListener('native-back',()=>{if(!isAndroid)return;for(const id of ['ui-dialog','practice-dialog','detail-dialog'])if($('#'+id).open){$('#'+id).close();return;}if(state.view!=='mix'){state.view=personalRoutes.has(state.view)?'mine':'mix';render();window.scrollTo(0,0);return;}if(Date.now()-lastNativeBack<2000)exitAndroid();else {lastNativeBack=Date.now();toast('再按一次返回键退出。');}});
document.addEventListener('visibilitychange',()=>{if(isAndroid&&document.hidden&&state.practice){pauseTimer();if($('#practice-dialog').open)renderPractice();}});
$('#app-brand-version').textContent = `SIP & FIND · ${libraryMeta.appVersion}`;
let translationCatalog;
const translation=mountTranslation({
 lookup(text,target){
  translationCatalog??=createTranslationCatalog({recipes:publicRecipes,materials:[...catalog,...stockClasses],series:classicSeries,personal:()=>data});
  return translationCatalog(text,target);
 },renderNames:renderNameLookup,copy:copyText
});
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));$('#library-size').textContent=libraryMeta.recipeCount+' 份配方版本 · 离线可用';fillDatalist();render();if(loaded.warning||nativeLoadWarning)toast(loaded.warning||nativeLoadWarning);
