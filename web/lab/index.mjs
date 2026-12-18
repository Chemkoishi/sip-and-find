import {allUnitsForDisplay,doseLimit} from './measure-ui.mjs';
import {recordMix,techniquePlan} from './technique.mjs';
import {perGlass,planBatch} from './batch.mjs';
import {assessFormula,assessPractice,canPracticeRecipe,doseMeasure,displayDose,matchesPracticeIngredient,rankCocktails} from './scoring.mjs';
import {allowsContinuousPour,labCategories,labIngredientIndex,normalizeSearch,suggestedMeasure,visualDose} from './ingredients.mjs';
import {CupView} from './cup-view.mjs';
import {liquidLayers} from './liquid-layers.mjs';
import {sourceIcon} from './pour-sources.mjs';
import {createPourMeter,readPour,wholeHundredths} from './pour-meter.mjs';
import {DEFAULT_GLASS,glasses,glassById,glassHasRoom,STAGE} from './glass-shapes.mjs';
import {glassNames,MAX_GLASS_DEDUCTION,servingGlassOptions} from './serving-glass.mjs';
import {DEFAULT_ICE,glassHasRoomForIce,iceShapeById,iceShapes} from './ice-shapes.mjs';
import {MAX_ICE_BODIES} from './physics.mjs';
import {liquidCapacity} from './liquid-volume.mjs';
import {boundedView,CAMERA_PRESETS,moveView,viewDegrees,VESSEL_FRAME,VIEW_LIMIT} from './glass-view.mjs';
import {resultView} from './result-view.mjs';
import {formatNumber} from '../core/units.mjs';
import {inventoryType} from '../core/catalog.mjs';
import {airIngredients} from './air-effects.mjs';
import {commonRecipeBank} from './recipe-bank.mjs';
import {practiceFocus,practiceKey,previousPractice} from './practice-review.mjs';
import {SHOWCASE_MS} from './studio.mjs';

const maxPours=64;
const pageSize=12;
const practiceMultipliers=[0.5,1,2,4];

export function createLabState() {
  return {
    doses:[],actions:[],glassCount:1,category:'base',query:'',page:0,
    selected:'',unit:'ml',quantity:30,mode:'fixed',mixedThrough:0,lastPourMl:0,outcome:null,matchIndex:0,airSnapshot:null,
    glassId:DEFAULT_GLASS,iceShape:DEFAULT_ICE,camera:boundedView(),targetId:'',practiceMultiplier:1,savedPractice:null
  };
}

function template(icon,practiceMode){
  return `<div class="lab-layout">
    ${practiceMode?`<section class="surface lab-practice" aria-label="配方练习">
      <div class="lab-practice-controls">
        <label>练习目标<select id="lab-practice-target"><option value="">选择练习配方</option></select></label>
        <button type="button" data-lab-action="offer-practice">随机点单</button>
      </div>
      <div id="lab-practice-reference" hidden>
        <div class="lab-practice-controls lab-practice-actions">
          <label>目标份数<select id="lab-practice-scale">${practiceMultipliers.map(value=>`<option value="${value}">${value} 份</option>`).join('')}</select></label>
          <details><summary>查看参考用量与杯型</summary><p class="help" id="lab-practice-glass"></p><ul id="lab-practice-amounts"></ul></details>
          <button type="button" class="text-button" id="lab-practice-recipe">查看目标配方</button>
        </div>
        <div class="batch-planner"><span id="lab-plan" role="status"></span><button type="button" data-lab-action="split" hidden></button>
          <button type="button" data-lab-action="single" hidden>恢复单杯</button></div>
        <p class="help" id="lab-cues"></p>
      </div>
    </section>`:''}
    <div class="lab-cup-column">
    <section class="lab-station" aria-labelledby="lab-station-title">
      <div class="lab-station-head"><h2 id="lab-station-title">调酒台</h2><span id="lab-volume" aria-label="实倒液量">0 mL</span></div>
      <div class="lab-glass-controls">
        <label><span id="lab-glass-label">杯型</span> <select id="lab-glass" aria-label="杯型"></select></label>
        <div class="lab-view-controls">
          <div class="lab-view-heading"><span id="lab-camera-label">视角</span><output id="lab-view-angle" aria-label="当前视角"></output></div>
          <div class="lab-camera-presets" role="group" aria-labelledby="lab-camera-label">
            ${CAMERA_PRESETS.map(({id,label})=>`<button type="button" data-lab-camera="${id}" aria-pressed="false"${id==='bar'?' title="复位视角"':''}>${label}</button>`).join('')}
          </div>
        </div>
      </div>
      <canvas id="lab-canvas" role="img" aria-label="模拟杯中液体与冰块" aria-describedby="lab-capacity-note lab-fill-reading" tabindex="0">
        当前屏幕无法显示杯中动画，仍可选料和打分。
      </canvas>
      <p class="lab-fill-reading" id="lab-fill-reading" hidden>
        <span>液面刻度 <b id="lab-occupied-volume"></b></span><span>冰块排开 <b id="lab-displaced-volume"></b></span>
      </p>
      <div class="lab-ice-controls">
        <div class="lab-ice-heading">
          <span id="lab-ice-label">冰型</span><span class="lab-ice-guide"><span>杯型建议</span> <b id="lab-ice-guide"></b></span>
        </div>
        <div class="lab-ice-options" role="group" aria-labelledby="lab-ice-label">
          ${iceShapes.map(({id,name})=>`<button type="button" data-lab-ice="${id}" aria-pressed="false">
            <i class="lab-ice-symbol" aria-hidden="true"></i><span>${name}</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="lab-gestures">
        <button type="button" data-lab-action="ice">${icon('plus')}加冰</button>
        <button type="button" data-lab-action="stir" aria-pressed="false">搅拌</button>
        <button type="button" data-lab-action="shake" aria-pressed="false">${icon('shaker')}摇和</button>
        <button type="button" data-lab-action="gentle" hidden>杯中轻搅</button>
        <button type="button" data-lab-action="return" hidden>${icon('back')}倒回原杯</button>
      </div>
      <p class="lab-capacity-note" id="lab-capacity-note"></p>
      <p class="lab-glass-warning" id="lab-glass-warning" role="status" hidden></p>
    </section>
      <form class="lab-measure" id="lab-measure">
        <div class="lab-measure-heading"><b id="lab-picked">先选择原料</b><button type="button" class="text-button lab-pantry-link" data-lab-action="pantry">去选原料</button></div>
        <div class="lab-pour-modes" role="group" aria-label="倒入模式">
          <button type="button" data-lab-mode="fixed">定量倒入</button><button type="button" data-lab-mode="hold">按住倒入</button>
        </div>
        <div id="lab-fixed-controls">
          <div class="lab-presets" id="lab-presets" role="group" aria-label="快捷用量"></div>
          <div class="lab-measure-controls">
            <label>用量<input id="lab-quantity" type="number" inputmode="decimal" min="0.01" step="any" required></label>
            <label>单位<select id="lab-unit"></select></label>
            <button class="primary-button" type="submit" id="lab-pour">自动倒入</button>
          </div>
        </div>
        <div id="lab-hold-controls" hidden>
          <button class="primary-button" type="button" id="lab-hold" aria-pressed="false" aria-describedby="lab-hold-help">按住倒入</button>
          <p class="help" id="lab-hold-help">松手就停。键盘可按住空格。</p>
        </div>
        <div class="lab-flow-readout"><span>本次倒入</span><output id="lab-poured-ml" aria-live="off">0 mL</output></div>
        ${practiceMode?`<div class="lab-practice-meter" id="lab-target-meter" hidden>
          <progress id="lab-target-progress" max="100" value="0" aria-label="目标用量进度"></progress>
          <p id="lab-target-reading" class="help"></p>
        </div>`:''}
        <p id="lab-status" class="lab-status help" role="status"></p>
      </form>
    </div><div class="lab-workflow-column">
    <section class="surface lab-shelf" aria-labelledby="lab-shelf-title">
      <h2 id="lab-shelf-title" tabindex="-1">原料架</h2>
      <label class="search-box lab-search">${icon('search')}<input id="lab-search" type="search" maxlength="100" placeholder="搜原料规格或品牌" aria-label="搜索调酒原料"></label>
      <div class="lab-categories" id="lab-categories" role="group" aria-label="原料分类"></div>
      <div class="lab-ingredient-grid" id="lab-ingredients"></div>
      <div class="lab-ingredient-page" id="lab-catalog-page"></div>
    </section>
    <section class="surface lab-ledger" aria-labelledby="lab-ledger-title">
      <div class="panel-heading"><h2 id="lab-ledger-title">杯中配料</h2><div class="lab-ledger-actions">
        <button type="button" class="text-button" data-lab-action="undo">${icon('back')}撤销上一次</button>
        <button type="button" class="text-button" data-lab-action="reset">清空杯子</button>
      </div></div>
      <ul class="lab-pours" id="lab-pours"></ul>
      <div class="lab-score-controls">
        <p class="help" id="lab-score-hint">加入两种非冰块原料即可开始评分。</p>
        <button class="primary-button" type="button" data-lab-action="score">${icon('sparkles')}<span id="lab-score-label">${practiceMode?'对照练习配方':'对照常见配方'}</span></button>
      </div>
    </section>
    </div>
    <section class="surface lab-results" id="lab-results" aria-label="配方匹配与评分" tabindex="-1" hidden></section>
    <details class="lab-rules"><summary>评分规则</summary>
    <p>配方匹配按选料 45% 和用量 55% 计算。某项严重不足或过量会限制最高分，缺失计量项时最高 55 分。适量或补满只核对种类，装饰不扣分。</p>
    <p>练习还核对有依据的手法、用冰和顺序，每遗漏一项按比例扣分，合计最多扣配方分的 25%。仅在操作产生混合或点击杯中轻搅后计入手法。无法测量用量时只报告选料、杯型及独立操作提示。</p>
    <p>按对应版本核对杯型，选错最多扣 ${MAX_GLASS_DEDUCTION} 分。分杯时输入整批用量，按总量打分，画面显示均分后的一杯。加冰按每杯计算。不评价实际口感。</p>
    </details>
  </div>`;
}

export function mountLab(root,{state,practiceMode=false,recipes,materials,materialIndex,sourceAliases,findRecipe=id=>recipes.find(recipe=>recipe.id===id),reviews,icon,escape:e}) {
  root.innerHTML=template(icon,practiceMode);
  const $=selector=>root.querySelector(selector);
  const index=labIngredientIndex(materialIndex,sourceAliases);
  const gameRecipes=commonRecipeBank(recipes);
  const practiceChoices=practiceMode?gameRecipes.filter(recipe=>canPracticeRecipe(recipe,materials))
    .sort((a,b)=>a.name.localeCompare(b.name,'zh-CN')):[];
  const ingredients=new Map(index.map(item=>[item.id,item]));
  const label=id=>ingredients.get(id)?.name??materials[id]?.name??id;
  const listeners=new AbortController();
  let glass=glassById(state.glassId);
  const fillReading=$('#lab-fill-reading'),occupiedReading=$('#lab-occupied-volume'),displacedReading=$('#lab-displaced-volume');
  const cup=new CupView($('#lab-canvas'),glass,state.camera,reportMix,(occupied,displaced)=>{
    fillReading.hidden=displaced===0;
    if(displaced){
      occupiedReading.textContent=occupied+' mL';
      displacedReading.textContent=displaced+' mL';
    }
  });
  const quantity=$('#lab-quantity'),unit=$('#lab-unit'),pourButton=$('#lab-pour'),search=$('#lab-search');
  const glassSelect=$('#lab-glass');
  const canvas=$('#lab-canvas');
  const cameraButtons=root.querySelectorAll('[data-lab-camera]');
  const iceButtons=root.querySelectorAll('[data-lab-ice]');
  const holdButton=$('#lab-hold');
  const results=$('#lab-results');
  const practiceSelect=$('#lab-practice-target');
  const practiceScale=$('#lab-practice-scale');
  if(!practiceMultipliers.includes(state.practiceMultiplier))state.practiceMultiplier=1;
  let target=practiceMode&&state.targetId?findRecipe(state.targetId):null;
  if(practiceMode&&state.targetId&&!canPracticeRecipe(target,materials)){
    target=null;
    state.targetId='';
    state.outcome=null;
  }
  let batchPlan;
  let keyboardDirection=1;
  let activeDrag=null;
  let activePour=null;
  let pourTimer=0;
  let revealTimer=0;
  let lastTargetReading=0;

  for(const option of allUnitsForDisplay){
    unit.add(new Option(option.label,option.id));
  }
  for(const choice of glasses)glassSelect.add(new Option(choice.name+' '+choice.capacity+' mL',choice.id));
  for(const choice of practiceChoices)practiceSelect.add(new Option(choice.name,choice.id));
  search.value=state.query;

  function renderGlass(){
    glassSelect.value=glass.id;
    canvas.dataset.glass=glass.id;
    const activeTool=cup.transfer?.toTool??cup.tool;
    const toolLabel=activeTool==='shake'?'摇酒壶':activeTool==='stir'?'搅拌杯':'';
    $('#lab-station-title').textContent=toolLabel||(state.glassCount>1?'均分 '+state.glassCount+' 杯':'调酒台');
    $('#lab-glass-label').textContent=toolLabel?'原杯':'杯型';
    glassSelect.setAttribute('aria-label',toolLabel?'原杯杯型':'杯型');
    let instruction='杯容量 '+glass.capacity+' mL · 拖动背景或按方向键转动视角';
    if(cup.transfer)instruction=toolLabel?'正在倒入'+toolLabel+'…':'正在倒回'+glass.name+'…';
    else if(cup.tool==='stir')instruction='拖动搅拌棒或按空格搅拌 · 拖动背景转动视角';
    else if(cup.tool==='shake')instruction='拖住摇酒壶往返摇动，也可按空格 · 拖动背景转动视角';
    canvas.setAttribute('aria-label',(cup.tool==='shake'?'摇酒壶':cup.tool==='stir'?'搅拌杯与搅拌棒':glass.name)+' · '+instruction);
    $('#lab-capacity-note').textContent=instruction;
    $('#lab-ice-guide').textContent=iceShapeById(glass.preferredIce).name;
  }

  function selectIce(id){
    const shape=iceShapeById(id);
    state.iceShape=shape.id;
    for(const button of iceButtons)button.setAttribute('aria-pressed',String(button.dataset.labIce===shape.id));
  }

  function setCamera(view){
    state.camera=view;
    cup.setCamera(view);
    const angle=viewDegrees(view);
    canvas.dataset.viewAngle=String(angle);
    $('#lab-view-angle').textContent=angle+'° / '+VIEW_LIMIT+'°';
    for(const [index,preset] of CAMERA_PRESETS.entries()){
      cameraButtons[index].setAttribute('aria-pressed',String(view.yaw===preset.yaw&&view.pitch===preset.pitch));
    }
  }

  function glassWarning(message=''){
    const warning=$('#lab-glass-warning');
    warning.textContent=message;
    warning.hidden=!message;
  }

  glassSelect.addEventListener('change',()=>{
    const next=glassById(glassSelect.value);
    if(activePour||cup.transfer){glassSelect.value=glass.id;return;}
    if(next===glass)return;
    const contents=cupContents();
    if(!glassHasRoom(next,contents.visibleMl)){
      glassWarning(next.name+'最多装 '+next.capacity+' mL，当前有 '+formatNumber(contents.visibleMl)+' mL。可先撤销上一次倒入或清空杯子。');
      glassSelect.value=glass.id;
      return;
    }
    if(!glassHasRoomForIce(next,contents.effects)){
      glassWarning('现有的大冰放不进这只杯，可撤销一次加冰或换杯。');
      glassSelect.value=glass.id;
      return;
    }
    if(contents.visibleMl>liquidCapacity(next,contents.effects)+1e-8){
      glassWarning('冰块占用空间后，这只杯装不下现有液量。可撤销一次配料或换杯。');
      glassSelect.value=glass.id;
      return;
    }
    glass=next;
    state.glassId=next.id;
    cup.setGlass(glass,contents);
    state.savedPractice=null;
    invalidateScore();
    renderGlass();renderMeasure();glassWarning();renderPracticeAmounts();
  },{signal:listeners.signal});

  function renderPantry(){
    const categories=target?[['recipe','本配方'],...labCategories]:labCategories;
    $('#lab-categories').innerHTML=categories.map(([id,name])=>`
      <button type="button" data-lab-category="${id}" aria-pressed="${state.category===id}">${name}</button>`).join('');
    const term=normalizeSearch(state.query);
    const found=!term&&target&&state.category==='recipe'
      ?[...new Set(target.ingredients.flatMap(i=>i.anyOf??[i.id]).map(inventoryType))].map(id=>ingredients.get(id)).filter(Boolean)
      :index.filter(item=>term?item.search.includes(term):item.category===state.category);
    const pages=Math.max(1,Math.ceil(found.length/pageSize));
    state.page=Math.min(state.page,pages-1);
    const displayed=found.slice(state.page*pageSize,(state.page+1)*pageSize);
    $('#lab-ingredients').innerHTML=displayed.length?displayed.map(item=>`
      <button type="button" class="lab-ingredient" data-tone="${item.color}" data-lab-material="${e(item.id)}"
        aria-pressed="${state.selected===item.id}">${allowsContinuousPour(item)?sourceIcon(item.source):'<span class="lab-material-dot" aria-hidden="true"></span>'}${e(item.name)}</button>`).join('')
      : '<p class="help lab-no-ingredients">未找到匹配原料。</p>';
    $('#lab-catalog-page').innerHTML=pages>1?`
      <button type="button" class="text-button" data-lab-action="previous" ${state.page?'':'disabled'}>上一页</button>
      <span>${state.page+1} / ${pages} 页</span>
      <button type="button" class="text-button" data-lab-action="next" ${state.page+1<pages?'':'disabled'}>下一页</button>`
      : found.length?`<span>${found.length} 项原料</span>`:'';
  }

  function renderMeasure(){
    const picked=ingredients.get(state.selected);
    const busy=Boolean(activePour);
    const transferring=Boolean(cup.transfer);
    const holding=activePour?.mode==='hold';
    const fixed=state.mode==='fixed';
    const allowsHold=allowsContinuousPour(picked);
    const pressing=picked?.source.kind==='press';
    $('#lab-picked').textContent=picked?.name??'先选择原料';
    $('[data-lab-mode="fixed"]').textContent=pressing?'定量压榨':'定量倒入';
    $('[data-lab-mode="hold"]').textContent=pressing?'按住压榨':'按住倒入';
    $('#lab-fixed-controls').hidden=!fixed;
    $('#lab-hold-controls').hidden=fixed;
    for(const button of root.querySelectorAll('[data-lab-mode]'))
      button.setAttribute('aria-pressed',String(button.dataset.labMode===state.mode));
    pourButton.disabled=transferring||!picked||!fixed||holding;
    pourButton.setAttribute('aria-busy',String(busy&&fixed));
    pourButton.textContent=pressing?(busy&&fixed?'停止压榨':'自动压榨'):
      busy&&fixed?'停止倒入':picked&&!allowsHold?'定量加入':'自动倒入';
    holdButton.disabled=transferring||!allowsHold||fixed||Boolean(activePour&& !holding);
    holdButton.setAttribute('aria-pressed',String(holding));
    holdButton.textContent=pressing?(holding?'正在压榨，松手即停':'按住压榨'):
      holding?'正在倒入，松手即停':'按住倒入';
    $('#lab-hold-help').textContent=picked&&!allowsHold?'冰块和固体请用定量加入。':'松手就停。键盘可按住空格。';
    quantity.disabled=!picked||!fixed||busy||transferring;unit.disabled=quantity.disabled;
    quantity.value=Number.isFinite(state.quantity)?state.quantity:'';
    quantity.max=doseLimit(state.unit,glass.capacity*state.glassCount);
    unit.value=state.unit;
    const quick=state.unit==='ml'?[5,15,30,45,60]:state.unit==='g'?[1,5,10,20]:[1,2,4,6];
    $('#lab-presets').innerHTML=picked&&fixed&&!busy&&!transferring?quick.map(amount=>`
      <button type="button" data-lab-value="${amount}">${displayDose(amount,state.unit)}</button>`).join(''):'';
    renderTargetReading();
  }

  function cupContents(count=state.glassCount){
    let milliliters=0,visibleMl=0;
    const effects=state.doses.map(dose=>{
      const item=ingredients.get(dose.id);
      if(!item)return null;
      const effect=perGlass(visualDose(dose,item),count);
      milliliters+=effect.milliliters;
      visibleMl+=effect.visibleMl;
      return effect;
    });
    return {
      effects:effects.filter(Boolean),milliliters,visibleMl,
      layers:liquidLayers(effects,state.mixedThrough),
      air:airIngredients(effects)
    };
  }

  function renderVolumes(milliliters,poured=state.lastPourMl){
    $('#lab-volume').textContent=state.glassCount===1?formatNumber(milliliters)+' mL':
      '每杯 '+formatNumber(milliliters)+' · 共 '+formatNumber(milliliters*state.glassCount)+' mL';
    $('#lab-poured-ml').textContent=formatNumber(poured)+' mL';
  }

  function renderCommands(ingredientCount){
    const busy=Boolean(activePour||cup.transfer);
    glassSelect.disabled=busy;
    for(const button of iceButtons)button.disabled=busy;
    for(const action of ['undo','reset','stir','shake'])$(`[data-lab-action="${action}"]`).disabled=busy||!state.doses.length;
    $('[data-lab-action="ice"]').disabled=busy;
    for(const mode of ['stir','shake']){
      $(`[data-lab-action="${mode}"]`).setAttribute('aria-pressed',String((cup.transfer?.toTool??cup.tool)===mode));
    }
    const returnButton=$('[data-lab-action="return"]');
    returnButton.hidden=cup.tool==='cup'&&!cup.transfer;
    returnButton.disabled=busy;
    const count=ingredientCount??new Set(state.doses.filter(dose=>dose.id!=='ice').map(dose=>dose.id)).size;
    if(practiceMode){
      const gentle=$('[data-lab-action="gentle"]');
      gentle.hidden=!target||!techniquePlan(target).direct||cup.tool!=='cup';
      gentle.disabled=busy||!count;
      for(const btn of root.querySelectorAll('.batch-planner button'))btn.disabled=busy||cup.tool!=='cup';
      practiceSelect.disabled=busy;
      practiceScale.disabled=busy;
      $('[data-lab-action="offer-practice"]').disabled=busy||!practiceChoices.length;
    }
    $('[data-lab-action="score"]').disabled=busy||(practiceMode?!target||count<1:count<2);
    let hint=count>=2
      ?'从 '+gameRecipes.length+' 份常见配方中找最接近的一杯。':'至少加入两种非冰块原料。';
    if(practiceMode)hint=!target?'请先选择练习配方。':count?'按当前练习目标核对选料和实倒用量。':'加入一种原料即可查看练习结果。';
    $('#lab-score-hint').textContent=cup.transfer?'倒液完成后可评分。':activePour?'倒入结束后可评分。':hint;
  }

  function renderPracticeTarget(){
    if(!practiceMode)return;
    const reference=$('#lab-practice-reference');
    const link=$('#lab-practice-recipe');
    reference.hidden=!target;
    for(const option of practiceSelect.querySelectorAll('[data-exact-target]'))option.remove();
    if(target&&!practiceChoices.some(choice=>choice.id===target.id)){
      const exact=new Option(target.name,target.id);
      exact.dataset.exactTarget='';
      practiceSelect.add(exact);
    }
    practiceSelect.value=target?.id??'';
    practiceScale.value=String(state.practiceMultiplier);
    for(const opt of practiceScale.options)opt.textContent=target&&!target.servings?'× '+opt.value:opt.value+' 份';
    if(!target){delete link.dataset.open;return;}
    link.dataset.open=target.id;
    const expectedGlasses=servingGlassOptions(target);
    $('#lab-practice-glass').textContent=expectedGlasses.length?'参考杯型 '+glassNames(expectedGlasses):'杯型参考待核对';
    renderPracticeAmounts();
  }

  function renderPracticeAmounts(){
    if(!target)return;
    const {rows}=assessFormula(target,state.doses,materials,state.practiceMultiplier);
    const count=state.glassCount;
    const plan=batchPlan=planBatch(rows,ingredients,glass,cupContents(),state.practiceMultiplier,count);
    const split=$('[data-lab-action="split"]');
    split.hidden=plan.suggested<=count||plan.suggested>999;
    split.textContent=split.hidden?'':'批量均分 '+plan.suggested+' 杯';
    $('[data-lab-action="single"]').hidden=count===1;
    const targetText=plan.total?(plan.partial?'已知液量 ':'目标 ')+formatNumber(plan.total)+' mL':'原方未标明液量';
    const splitText=count>1?' · 整批计量，冰按每杯加'+(plan.total?' · 每杯约 '+formatNumber(plan.total/count)+' mL':''):'';
    $('#lab-plan').textContent=targetText+' · 每杯可装 '+formatNumber(plan.capacity)+' mL'+splitText+
      (plan.overflow?' · 容量不足，请分杯或换杯':'');
    $('#lab-plan').classList.toggle('warn-text',plan.overflow);
    const cues=techniquePlan(target).cues;
    $('#lab-cues').textContent=cues.join(' · ')+(!target.servings?'　来源未标份数，按原方倍数练习。':'');
    $('#lab-practice-amounts').innerHTML=rows.map(row=>`<li><strong>${e(row.options.map(label).join(' / '))}</strong>
      <span>${e(row.actual)} / ${e(row.expected)} · ${e(row.note)}</span></li>`).join('');
  }

  function renderTargetReading(pending){
    if(!practiceMode)return;
    const meter=$('#lab-target-meter');
    const progress=$('#lab-target-progress');
    const reading=$('#lab-target-reading');
    meter.hidden=!target||!state.selected;
    if(meter.hidden)return;
    const doses=pending?[...state.doses,pending]:state.doses;
    const {rows}=assessFormula(target,doses,materials,state.practiceMultiplier);
    const type=inventoryType(state.selected);
    const row=rows.find(item=>item.addedId===type)??rows.find(item=>matchesPracticeIngredient(state.selected,item.options));
    progress.hidden=!row?.measure;
    if(!row){reading.textContent='所选原料没有对应的必需用量。';return;}
    const scope=state.glassCount>1?'整批':'杯中';
    if(!row.measure){reading.textContent=`${scope} ${row.actual} · 原方 ${row.expected} · 按种类或比例核对`;return;}
    const {kind,low,high,reading:actual}=row.measure;
    const value=actual??0;
    const status=row.note==='单位待统一'?row.note:row.note==='用量相符'?row.note:
      value<low?`还差 ${displayDose(low-value,kind)}`:`多出 ${displayDose(Math.max(0,value-high),kind)}`;
    progress.value=Math.min(100,value/low*100);
    reading.textContent=`${scope} ${row.actual} · 目标 ${row.expected} · ${status}`;
  }

  function setPracticeTarget(id){
    const selectedTarget=id?findRecipe(id):null;
    target=canPracticeRecipe(selectedTarget,materials)?selectedTarget:null;
    state.targetId=target?.id??'';
    state.practiceMultiplier=1;
    if(!state.doses.length)state.glassCount=1;
    state.category=target?'recipe':'base';
    state.page=0;search.value=state.query='';
    renderPantry();renderGlass();renderMeasure();renderVolumes(cupContents().milliliters);
    invalidateScore();
    renderPracticeTarget();
    renderCommands();
    renderTargetReading();
  }
  practiceSelect?.addEventListener('change',()=>setPracticeTarget(practiceSelect.value),{signal:listeners.signal});
  practiceScale?.addEventListener('change',()=>{
    const value=Number(practiceScale.value);
    if(!target||activePour||!practiceMultipliers.includes(value))return;
    state.practiceMultiplier=value;
    if(!state.doses.length)state.glassCount=1;
    renderGlass();renderMeasure();renderVolumes(cupContents().milliliters);
    invalidateScore();
    renderPracticeAmounts();
    renderTargetReading();
  },{signal:listeners.signal});

  function renderLedger(contents=cupContents()){
    renderVolumes(contents.milliliters);
    $('#lab-ledger-title').textContent=state.glassCount>1?'整批配料 · 冰按每杯':'杯中配料';
    const totals=new Map();
    for(const dose of state.doses){
      const ice=dose.id==='ice'?iceShapeById(dose.iceShape):null;
      const key=ice?'ice:'+ice.id:dose.id;
      if(!totals.has(key))totals.set(key,{id:dose.id,name:ice?.name??label(dose.id),amounts:new Map()});
      const {amounts}=totals.get(key);
      amounts.set(dose.unit,(amounts.get(dose.unit)??0)+dose.quantity);
    }
    $('#lab-pours').innerHTML=totals.size?[...totals.values()].map(({name,amounts})=>`
      <li><b>${e(name)}</b><span>${e([...amounts].map(([unitId,n])=>displayDose(n,unitId)).join(' + '))}</span></li>`).join('')
      :'<li class="lab-empty-pours">杯子还是空的。</li>';
    renderCommands([...totals.values()].filter(row=>row.id!=='ice').length);
    renderPracticeAmounts();
    return contents;
  }

  function status(message,problem=false){
    const line=$('#lab-status');
    line.textContent=message;
    line.classList.toggle('warn-text',problem);
  }

  function setReveal(phase){
    if(phase)results.dataset.reveal=phase;else delete results.dataset.reveal;
    results.inert=phase==='waiting';
  }

  function cancelReveal(){
    if(!revealTimer)return;
    clearTimeout(revealTimer);
    revealTimer=0;
    setReveal(null);
  }

  function redrawResult(){
    setReveal(null);
    results.hidden=!state.outcome;
    let review=null;
    if(reviews&&state.outcome?.practice){
      const result=state.outcome.matches[0],multiplier=state.outcome.multiplier;
      const key=practiceKey(result.recipe,multiplier);
      const attempts=reviews.list();
      const saved=state.savedPractice?.key===key&&attempts.some(item=>item.id===state.savedPractice.id)?state.savedPractice:null;
      const focus=practiceFocus(result.rows,result.extras);
      review={saved:Boolean(saved),previous:previousPractice(attempts,result.recipe,multiplier,saved?.id),
        focus:focus?{...focus,name:focus.addedId?label(focus.addedId):focus.options?.map(label).join(' / ')??label(focus.id)}:null};
    }
    results.innerHTML=state.outcome?resultView(state.outcome,state.matchIndex,label,e,review):'';
  }

  function savePractice(){
    if(!reviews||!state.outcome?.practice)return;
    const result=state.outcome.matches[0],multiplier=state.outcome.multiplier;
    const key=practiceKey(result.recipe,multiplier);
    if(state.savedPractice?.key===key&&reviews.list().some(item=>item.id===state.savedPractice.id))return;
    const saved=reviews.save(result,multiplier,label);
    if(!saved){status('练习结果未能保存。',true);return;}
    state.savedPractice={key,id:saved.id};
    redrawResult();
    $('[data-lab-action="practice-history"]')?.focus({preventScroll:true});
    status('练习结果已保存。');
  }

  function focusResult(){
    results.focus({preventScroll:true});
    results.scrollIntoView({block:'nearest',behavior:cup.reduced?'instant':'smooth'});
  }

  function showScore(){
    if(practiceMode&&!target)return;
    if(cup.tool!=='cup'){
      changeTool('cup',showScore);
      return;
    }
    if(revealTimer){
      cancelReveal();
      focusResult();
      return;
    }
    state.matchIndex=0;
    state.outcome=target?{status:'matched',practice:true,multiplier:state.practiceMultiplier,
      matches:[{...assessPractice(target,state.doses,materials,state.practiceMultiplier,glass.id,state.actions),glassCount:state.glassCount}]}
      :rankCocktails(gameRecipes,state.doses,materials,{glassId:glass.id});
    redrawResult();
    if(state.outcome.status!=='matched'){
      cup.clearShowcase();
      focusResult();
      return;
    }
    if(cup.reduced||document.hidden||!cup.ctx){
      if(cup.reduced)cup.playCue('showcase');
      if(!document.hidden)focusResult();
      return;
    }
    const bounds=canvas.getBoundingClientRect();
    if(bounds.top<54||bounds.bottom>innerHeight-62){
      canvas.scrollIntoView({block:'center',behavior:'instant'});
    }
    setReveal('waiting');
    cup.playCue('showcase');
    revealTimer=setTimeout(()=>{
      revealTimer=0;
      setReveal('enter');
      if(root.isConnected&&!document.hidden)focusResult();
    },SHOWCASE_MS);
  }

  function invalidateScore(){
    cancelReveal();
    cup.clearShowcase();
    state.outcome=null;
    redrawResult();
  }

  // Older WebViews may use a different clock origin for input events.
  function eventTime(event){
    const now=performance.now();
    return Number.isFinite(event?.timeStamp)&&event.timeStamp>=0&&event.timeStamp<=now+1
      ?Math.min(now,event.timeStamp):now;
  }

  function finishPour(time=performance.now(),reason='released'){
    const running=activePour;
    if(!running)return;
    activePour=null;
    clearInterval(pourTimer);
    pourTimer=0;
    if(running.pointer!==undefined){
      try{
        if(holdButton.hasPointerCapture(running.pointer))holdButton.releasePointerCapture(running.pointer);
      }catch{}
    }
    const ending=readPour(running.meter,time);
    const ml=ending.done?ending.ml:wholeHundredths(ending.ml);
    const dose=ml>0?(ending.done&&running.requested?running.requested:{id:running.item.id,quantity:ml,unit:'ml'}):null;
    if(dose){state.doses.push(dose);state.savedPractice=null;}
    state.lastPourMl=ml;
    const contents=renderLedger();
    cup.endStream(contents,ml/state.glassCount);
    renderMeasure();
    const prefix=reason==='capacity'?'杯满，已停止。':reason==='interrupted'?'倒入已停止。':'';
    status(dose?prefix+'已记录 '+running.item.name+' '+displayDose(dose.quantity,dose.unit)+'。':prefix+'本次未倒入液体。');
  }

  function updatePour(now=performance.now()){
    if(!activePour)return;
    const running=activePour;
    const reading=readPour(running.meter,now);
    if(reading.done){
      finishPour(now,running.mode==='hold'?'capacity':'completed');
      return;
    }
    const share=reading.ml/state.glassCount;
    renderVolumes(running.baseline.milliliters+share,reading.ml);
    cup.feedStream(share,running.baseline.visibleMl+share);
    if(target&&now-lastTargetReading>=80){
      lastTargetReading=now;
      renderTargetReading({id:running.item.id,quantity:wholeHundredths(reading.ml),unit:'ml'});
    }
  }

  function startPour({item,effect,baseline,requested=null,startedAt,pointer,key}){
    if(activePour||cup.transfer||document.hidden)return false;
    if(state.doses.length>=maxPours){
      status('这杯记录已满。可撤销上一次或清空杯子。',true);return false;
    }
    const available=liquidCapacity(glass,baseline.effects);
    const remaining=(available-baseline.visibleMl)*state.glassCount;
    const meter=createPourMeter(startedAt,remaining,requested?effect.milliliters:null,effect.source?.kind==='press');
    if(!meter){
      status(requested&&available<glass.capacity?'冰块占用了杯内空间，请减少本次用量。'
        :requested?'再加就超过杯容量了，请减少本次用量。':'杯中已经满了。',true);return false;
    }
    const mode=requested?'fixed':'hold';
    activePour={mode,item,baseline,requested,meter,pointer,key};
    state.lastPourMl=0;
    invalidateScore();
    renderCommands();
    renderMeasure();
    cup.startStream(perGlass(effect,state.glassCount),baseline.layers,meter);
    if(mode==='fixed'&&matchMedia('(max-width: 720px)').matches){
      const stage=canvas.getBoundingClientRect();
      const top=parseFloat(getComputedStyle(canvas).scrollMarginTop)||0;
      const bottom=document.querySelector('#navigation')?.getBoundingClientRect().top??innerHeight;
      if(stage.top<top&&pourButton.getBoundingClientRect().bottom-stage.top+top<=bottom){
        canvas.scrollIntoView({block:'start',behavior:'instant'});
      }
    }
    status(meter.strokeMs?(mode==='fixed'?'正在按量压榨。':'正在压榨，松手即停。'):
      mode==='fixed'?'正在按量倒入。':'正在倒入，松手即停。');
    updatePour();
    if(activePour)pourTimer=setInterval(updatePour,33);
    return true;
  }

  function changeCup(dose,startedAt=performance.now()){
    if(activePour||cup.transfer)return;
    const item=ingredients.get(dose.id);
    const measurement=doseMeasure(dose.quantity,dose.unit);
    if(!item||!measurement||dose.quantity<0.01||dose.quantity>doseLimit(dose.unit,glass.capacity*state.glassCount)){
      status('请填写有效用量并确认单位。',true);return;
    }
    if(state.doses.length>=maxPours){
      status('这杯记录已满。可撤销上一次或清空杯子。',true);return;
    }
    if(dose.id==='ice'){
      if(cup.physics.iceCount>=MAX_ICE_BODIES){
        status('冰块已达到模拟上限。可撤销上一次加冰或清空杯子。',true);return;
      }
      dose={...dose,iceShape:iceShapeById(dose.iceShape??state.iceShape).id};
    }
    const rawEffect=visualDose(dose,item);
    const effect=perGlass(rawEffect,state.glassCount);
    const baseline=cupContents();
    if(effect.phase==='ice'&&!glassHasRoomForIce(glass,[...baseline.effects,effect])){
      glassWarning('杯里放不下更多大冰，可改加碎冰或小冰块。');return;
    }
    if(!glassHasRoom(glass,baseline.visibleMl+effect.visibleMl)){
      status('再加就超过杯容量了，请减少本次用量。',true);return;
    }
    if(effect.phase==='liquid'&&effect.milliliters>0){
      startPour({item,effect:rawEffect,baseline,requested:dose,startedAt});return;
    }
    if(baseline.visibleMl+effect.visibleMl>liquidCapacity(glass,[...baseline.effects,effect])+1e-8){
      const message='冰块占用空间后，液面会超过装量线。可先减少杯中配料。';
      if(effect.phase==='ice')glassWarning(message);else status(message,true);
      return;
    }
    state.doses.push(dose);
    state.savedPractice=null;
    state.lastPourMl=0;
    invalidateScore();
    const next=renderLedger();
    cup.pour(effect,next);
    if(effect.phase==='ice')glassWarning();
    const name=dose.iceShape?iceShapeById(dose.iceShape).name:item.name;
    status('已加入 '+name+' '+displayDose(dose.quantity,dose.unit)+'。');
  }

  function chooseMaterial(id){
    const item=ingredients.get(id);
    if(!item)return;
    finishPour(performance.now(),'interrupted');
    state.selected=id;
    state.lastPourMl=0;$('#lab-poured-ml').textContent='0 mL';
    Object.assign(state,suggestedMeasure(item));
    for(const button of root.querySelectorAll('[data-lab-material]'))
      button.setAttribute('aria-pressed',String(button.dataset.labMaterial===id));
    renderMeasure();status('');
    if(matchMedia('(max-width: 720px)').matches){
      const top=canvas.getBoundingClientRect().top;
      const column=$('.lab-cup-column');
      const bottom=$('#lab-target-meter:not([hidden])')??(state.mode==='hold'?holdButton:pourButton);
      const space=innerHeight-(document.querySelector('#navigation')?.offsetHeight??64)-66;
      const start=bottom.getBoundingClientRect().bottom-column.getBoundingClientRect().top>space?top:column.getBoundingClientRect().top;
      window.scrollBy({top:start-document.querySelector('.topbar').getBoundingClientRect().bottom-4,behavior:'instant'});
      (state.mode==='hold'?(holdButton.disabled?$('.lab-pour-modes button'):holdButton):pourButton).focus({preventScroll:true});
    }else{
      const panel=$('#lab-measure').getBoundingClientRect();
      if(panel.top<60||panel.bottom>innerHeight)$('#lab-measure').scrollIntoView({block:'start',behavior:'instant'});
    }
  }

  function startHold(event,trigger){
    const item=ingredients.get(state.selected);
    if(state.mode!=='hold'||!allowsContinuousPour(item)||activePour)return false;
    const effect=visualDose({id:item.id,quantity:1,unit:'ml'},item);
    if(effect.phase!=='liquid')return false;
    return startPour({item,effect,baseline:cupContents(),startedAt:eventTime(event),...trigger});
  }
  holdButton.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    event.preventDefault();
    if(startHold(event,{pointer:event.pointerId})){
      try{holdButton.setPointerCapture(event.pointerId);}catch{}
    }
  },{signal:listeners.signal});
  // Listen at document scope as a fallback if a WebView cannot capture the pointer.
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    document.addEventListener(type,event=>{
      if(activePour?.mode==='hold'&&activePour.pointer===event.pointerId){
        finishPour(eventTime(event),type==='pointerup'?'released':'interrupted');
      }
    },{capture:true,signal:listeners.signal});
  }
  holdButton.addEventListener('contextmenu',event=>event.preventDefault(),{signal:listeners.signal});
  holdButton.addEventListener('keydown',event=>{
    if(event.key!==' '&&event.key!=='Enter')return;
    event.preventDefault();
    if(!event.repeat)startHold(event,{key:event.key});
  },{signal:listeners.signal});
  document.addEventListener('keyup',event=>{
    if(activePour?.mode==='hold'&&activePour.key===event.key){
      event.preventDefault();finishPour(eventTime(event));
    }
  },{signal:listeners.signal});
  function interrupt(event){
    finishPour(eventTime(event),'interrupted');
    endDrag();
    cancelReveal();
  }
  window.addEventListener('blur',interrupt,{signal:listeners.signal});
  window.addEventListener('pagehide',interrupt,{signal:listeners.signal});
  document.addEventListener('visibilitychange',event=>{if(document.hidden)interrupt(event);},{signal:listeners.signal});

  root.addEventListener('input',event=>{
    cancelReveal();
    if(event.target===search){
      state.query=search.value;state.page=0;renderPantry();
    }
    if(event.target===quantity)state.quantity=quantity.valueAsNumber;
  },{signal:listeners.signal});
  root.addEventListener('pointerdown',event=>{
    if(!event.target.closest('[data-lab-action="score"]'))cancelReveal();
  },{signal:listeners.signal});
  root.addEventListener('keydown',event=>{
    if(event.key==='Tab'||event.key==='Escape')cancelReveal();
  },{signal:listeners.signal});
  unit.addEventListener('change',()=>{
    const previous=doseMeasure(quantity.valueAsNumber,state.unit);
    const next=doseMeasure(1,unit.value);
    const value=previous?.kind===next?.kind?previous.value/next.value:unit.value==='ml'?15:1;
    state.unit=unit.value;
    state.quantity=Math.max(0.01,Math.min(doseLimit(state.unit,glass.capacity*state.glassCount),Number(value.toFixed(3))));
    renderMeasure();
  },{signal:listeners.signal});
  $('#lab-measure').addEventListener('submit',event=>{
    event.preventDefault();
    if(activePour?.mode==='fixed')finishPour(eventTime(event),'interrupted');
    else if(state.mode==='fixed')changeCup({id:state.selected,quantity:quantity.valueAsNumber,unit:unit.value},eventTime(event));
  },{signal:listeners.signal});

  function syncToolControls(){
    renderGlass();
    renderCommands();
    renderMeasure();
  }

  function changeTool(tool,done){
    if(activePour||cup.transfer||tool===cup.tool)return;
    endDrag();
    const finish=()=>{syncToolControls();done?.();};
    if(tool==='cup'||cup.tool==='cup')cup.transferTo(tool,finish);
    else cup.transferTo('cup',()=>{cup.transferTo(tool,finish);syncToolControls();});
    syncToolControls();
  }

  function reportMix(mode){
    state.mixedThrough=state.doses.length;
    recordMix(state.actions,mode,state.doses.length);
    state.savedPractice=null;
    if(state.outcome)invalidateScore();
    const shaking=mode==='shake';
    const foam=shaking&&cup.contents.air.protein>0;
    status(foam?'摇和中的蛋清在形成泡沫。':shaking?'摇和后液层逐渐混合。':'搅拌后液层逐渐混合。');
  }

  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled)return;
    if(button.dataset.labIce){selectIce(button.dataset.labIce);return;}
    if(button.dataset.labCamera){
      const preset=CAMERA_PRESETS.find(view=>view.id===button.dataset.labCamera);
      if(preset)setCamera(boundedView(preset.yaw,preset.pitch));
      return;
    }
    if(button.dataset.labAction!=='score')cancelReveal();
    if(button.dataset.labMode){
      if(state.mode!==button.dataset.labMode){
        finishPour(eventTime(event),'interrupted');
        state.mode=button.dataset.labMode;
        renderMeasure();
      }
      return;
    }
    if(button.dataset.labCategory){
      state.category=button.dataset.labCategory;state.query='';search.value='';state.page=0;renderPantry();
      $(`[data-lab-category="${state.category}"]`)?.focus({preventScroll:true});
      return;
    }
    if(button.dataset.labMaterial){chooseMaterial(button.dataset.labMaterial);return;}
    if(button.dataset.labValue){state.quantity=Number(button.dataset.labValue);quantity.value=state.quantity;return;}
    if(button.dataset.labMatch!==undefined&&state.outcome){
      state.matchIndex=Number(button.dataset.labMatch);redrawResult();
      $(`[data-lab-match="${state.matchIndex}"]`)?.focus({preventScroll:true});return;
    }
    const action=button.dataset.labAction;
    if(action==='split'||action==='single'){
      const count=action==='single'?1:batchPlan.suggested;
      if(!target||activePour||cup.transfer||cup.tool!=='cup'||count>999)return;
      const next=cupContents(count);
      if(next.visibleMl>liquidCapacity(glass,next.effects)+1e-8){
        glassWarning('现有液量无法合回单杯，请先撤销或换杯。');return;
      }
      state.glassCount=count;state.savedPractice=null;
      glassWarning();invalidateScore();cup.restore(next);renderLedger(next);syncToolControls();
      status(count>1?'按整批总量倒入，画面显示其中一杯。':'已恢复单杯。');
    }else if(action==='gentle'){
      if(cup.tool!=='cup'||activePour||cup.transfer)return;
      cup.mixContents('stir');
      if(cup.canAnimate()){cup.physics.stirTurn(1.5);cup.wake(1800);}else cup.paint();
      reportMix('stir');
    }else if(action==='offer-practice'){
      const choices=practiceChoices.filter(recipe=>(recipe.familyId??recipe.id)!==(target?.familyId??target?.id));
      if(choices.length)setPracticeTarget(choices[Math.floor(Math.random()*choices.length)].id);
    }else if(action==='pantry'){
      const heading=$('#lab-shelf-title');
      heading.scrollIntoView({block:'start',behavior:'instant'});
      heading.focus({preventScroll:true});
    }else if(action==='previous'||action==='next'){
      state.page+=action==='next'?1:-1;renderPantry();
      const current=$(`[data-lab-action="${action}"]`);
      (current?.disabled?$('#lab-ingredients button'):current)?.focus({preventScroll:true});
    }else if(action==='ice'){
      const {id,quantity,unit}=iceShapeById(state.iceShape);
      changeCup({id:'ice',iceShape:id,quantity,unit});
    }else if(action==='stir'||action==='shake'){
      changeTool(action);
    }else if(action==='return'){
      changeTool('cup');
    }else if(action==='undo'||action==='reset'){
      const air=action==='undo'?cup.airSnapshot():null;
      const removed=action==='undo'?state.doses.pop():null;
      if(action==='reset'){state.doses=[];state.glassCount=1;}
      state.actions=state.actions.filter(a=>a.after<=state.doses.length);
      state.savedPractice=null;
      state.mixedThrough=state.actions.at(-1)?.after??0;
      state.lastPourMl=0;
      invalidateScore();
      const next=renderLedger();
      cup.restore(next,air);
      syncToolControls();
      if(action==='reset')cup.playCue('arrival');
      glassWarning();
      const removedName=removed?.id==='ice'?iceShapeById(removed.iceShape).name:label(removed?.id);
      status(removed?'已撤销 '+removedName+'。':'已清空杯子。');
    }else if(action==='score'){
      showScore();
    }else if(action==='save-practice'){
      savePractice();
    }else if(action==='practice-history'){
      reviews?.open();
    }
  },{signal:listeners.signal});

  function scenePosition(event){
    const bounds=canvas.getBoundingClientRect();
    const scale=Math.max(0.001,Math.min(bounds.width/STAGE.width,bounds.height/STAGE.height));
    const x=(event.clientX-bounds.left-(bounds.width-STAGE.width*scale)/2)/scale;
    const y=(event.clientY-bounds.top-(bounds.height-STAGE.height*scale)/2)/scale;
    return {
      x:(x-VESSEL_FRAME.x)/VESSEL_FRAME.scale,
      y:(y-VESSEL_FRAME.y)/VESSEL_FRAME.scale
    };
  }

  function endDrag(pointer){
    if(!activeDrag||(pointer!==undefined&&activeDrag.id!==pointer))return;
    const drag=activeDrag;
    activeDrag=null;
    delete canvas.dataset.dragging;
    delete canvas.dataset.dragAction;
    if(drag.kind!=='view')cup.endToolDrag();
    try{if(canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);}catch{}
  }

  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||activeDrag)return;
    const point=scenePosition(event);
    const kind=cup.isToolPoint(point.x,point.y)?cup.tool:'view';
    if(kind!=='view'&&activePour)return;
    event.preventDefault();
    canvas.focus({preventScroll:true});
    activeDrag={id:event.pointerId,kind,x:event.clientX,y:event.clientY};
    canvas.dataset.dragging='true';
    canvas.dataset.dragAction=kind;
    if(kind!=='view')cup.beginToolDrag(point);
    try{canvas.setPointerCapture(event.pointerId);}catch{}
  },{signal:listeners.signal});
  canvas.addEventListener('pointermove',event=>{
    if(activeDrag?.id!==event.pointerId)return;
    if(activeDrag.kind==='view')setCamera(moveView(state.camera,event.clientX-activeDrag.x,event.clientY-activeDrag.y));
    else cup.dragTool(scenePosition(event));
    activeDrag.x=event.clientX;activeDrag.y=event.clientY;
  },{signal:listeners.signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    document.addEventListener(type,event=>{
      endDrag(event.pointerId);
    },{capture:true,signal:listeners.signal});
  }
  canvas.addEventListener('keydown',event=>{
    const direction={ArrowLeft:[-9,0],ArrowRight:[9,0],ArrowUp:[0,-9],ArrowDown:[0,9]}[event.key];
    if(event.key==='Escape'&&cup.tool!=='cup'&&!cup.transfer){
      event.preventDefault();changeTool('cup');
    }else if(event.key===' '&&cup.tool!=='cup'&&!cup.transfer&&!activePour&&!activeDrag){
      event.preventDefault();
      keyboardDirection*=-1;
      cup.nudgeTool(keyboardDirection);
    }else if(direction){
      event.preventDefault();setCamera(moveView(state.camera,...direction));
    }else if(event.key==='Home'){
      event.preventDefault();setCamera(boundedView());
    }
  },{signal:listeners.signal});

  if(target&&!state.selected)state.category='recipe';
  if(!target&&state.category==='recipe')state.category='base';
  renderPantry();
  renderPracticeTarget();
  renderGlass();
  selectIce(state.iceShape);
  setCamera(boundedView(state.camera?.yaw,state.camera?.pitch));
  renderMeasure();
  const contents=renderLedger();
  cup.restore(contents,state.airSnapshot);
  redrawResult();
  return {dispose(){
    cancelReveal();
    finishPour(performance.now(),'interrupted');
    endDrag();
    state.airSnapshot=cup.airSnapshot();
    listeners.abort();
    cup.dispose();
  }};
}
