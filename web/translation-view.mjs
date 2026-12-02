import {inferredTarget,needsTranslation,sentenceAt,translateOnline} from './core/translation.mjs';
import {createPageTranslation} from './core/page-translation.mjs';

const maxInput=1800;
const markup=`<button type="button" id="translate-launcher" class="translate-launcher" aria-label="打开翻译" aria-expanded="false" aria-controls="translate-panel" title="翻译">译</button>
  <div id="translate-pick-tip" class="translate-pick-tip" hidden><span role="status">点击页面上要翻译的句子</span><button type="button" data-translate-action="cancel-pick">取消</button></div>
  <section id="translate-panel" class="translate-panel" role="dialog" aria-labelledby="translate-title" hidden>
    <header class="translate-heading"><h2 id="translate-title">随手翻译</h2><button type="button" class="icon-button" data-translate-action="close" aria-label="关闭翻译">×</button></header>
    <div class="translate-tabs" role="group" aria-label="翻译方式">
      <button type="button" data-translate-tab="sentence" aria-pressed="true">选句</button>
      <button type="button" data-translate-tab="page" aria-pressed="false">整页</button>
      <button type="button" data-translate-tab="names" aria-pressed="false">酒名</button>
    </div>
    <div data-translate-section="sentence">
      <form id="translate-sentence-form" class="translate-form">
        <label>原句<textarea id="translate-source" maxlength="${maxInput}" rows="3" placeholder="选中文字，或粘贴一句话"></textarea></label>
        <div class="translate-controls">
          <label>译成<select id="translate-sentence-target"><option value="auto">自动（中英互译）</option><option value="en">英文</option><option value="zh">中文</option></select></label>
          <button type="button" data-translate-action="pick">点选一句</button>
          <button type="submit" class="primary-button">翻译</button>
        </div>
      </form>
      <p id="translate-sentence-status" class="help" role="status"></p>
      <div id="translate-answer" class="translate-answer" hidden><output id="translate-output" tabindex="0"></output><button type="button" class="text-button" data-translate-action="copy">复制译文</button></div>
      <button id="translate-sentence-online" type="button" data-translate-action="online-sentence" hidden>联网翻译此句</button>
      <p class="help translate-network-note" id="translate-sentence-note" hidden>联网时把这句文字发送到 MyMemory。</p>
    </div>
    <div data-translate-section="page" hidden>
      <div class="translate-controls">
        <label>页面语言<select id="translate-page-target"><option value="en">English</option><option value="zh">简体中文</option></select></label>
        <button type="button" class="primary-button" data-translate-action="apply-page">翻译当前页</button>
        <button type="button" data-translate-action="restore-page">还原页面</button>
      </div>
      <p id="translate-page-status" class="help" role="status">界面和内置配方可直接切换为译文。</p>
      <button id="translate-page-online" type="button" data-translate-action="online-page" hidden>联网补译当前页</button>
      <p id="translate-page-note" class="help translate-network-note" hidden>联网时把尚未翻译的可见文字发送到 MyMemory。</p>
    </div>
    <div id="translate-names-content" data-translate-section="names" hidden></div>
  </section>`;

export function mountTranslation({lookup,renderNames,copy}){
  const root=document.createElement('div');
  root.className='translate-widget';
  root.dataset.translateIgnore='';
  root.lang='zh-CN';
  root.innerHTML=markup;
  document.body.append(root);
  const $=selector=>root.querySelector(selector);
  const launch=$('#translate-launcher'),panel=$('#translate-panel'),input=$('#translate-source');
  const sentenceTarget=$('#translate-sentence-target'),pageTarget=$('#translate-page-target');
  const sentenceStatus=$('#translate-sentence-status'),output=$('#translate-output');
  const sentenceOnline=$('#translate-sentence-online'),pageOnline=$('#translate-page-online');
  const pageStatus=$('#translate-page-status');
  const scope=()=>root.closest('dialog[open]')??document.body;
  const page=createPageTranslation({lookup,scope});
  let selectionBeforeOpen='',picking=false,tab='sentence',request=null;
  let dialogs=[...document.querySelectorAll('dialog[open]')];

  function place(){
    dialogs=dialogs.filter(dialog=>dialog.open);
    const parent=dialogs.at(-1)??document.body;
    if(root.parentElement!==parent){
      parent.append(root);
      root.classList.toggle('in-dialog',parent!==document.body);
      page.schedule();
    }
  }
  const placement=new MutationObserver(changes=>{
    for(const {target} of changes)if(target.tagName==='DIALOG'){
      dialogs=dialogs.filter(dialog=>dialog!==target);
      if(target.open)dialogs.push(target);
    }
    place();
  });
  placement.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  place();
  window.addEventListener('resize',page.schedule);

  function selectionText(){
    const selection=window.getSelection();
    if(!selection||selection.isCollapsed||root.contains(selection.anchorNode)||root.contains(selection.focusNode))return '';
    if(!scope().contains(selection.anchorNode)||!scope().contains(selection.focusNode))return '';
    return selection.toString().trim().slice(0,maxInput);
  }

  function cancelRequest(){
    if(request)request.abort();
    request=null;
    if(sentenceOnline.disabled)sentenceStatus.textContent='联网翻译已取消。';
    sentenceOnline.disabled=false;
    pageOnline.disabled=false;
  }

  function setPicking(value){
    picking=value;
    $('#translate-pick-tip').hidden=!value;
    document.body.toggleAttribute('data-translation-picking',value);
  }

  function showPanel(visible){
    panel.hidden=!visible;
    launch.setAttribute('aria-expanded',String(visible));
  }

  function close(focus=true){
    cancelRequest();
    setPicking(false);
    showPanel(false);
    if(focus)launch.focus({preventScroll:true});
  }

  function pageFeedback(message){
    const count=page.target?page.missing().length:0;
    pageOnline.hidden=!count;
    $('#translate-page-note').hidden=!count;
    pageStatus.textContent=message??(page.target?(count?`已应用离线译文。还有 ${count} 段可联网补译。`:'当前页已翻译。'):'界面和内置配方可直接切换为译文。');
  }

  function selectTab(next){
    tab=next;
    for(const button of root.querySelectorAll('[data-translate-tab]'))button.setAttribute('aria-pressed',String(button.dataset.translateTab===next));
    for(const section of root.querySelectorAll('[data-translate-section]'))section.hidden=section.dataset.translateSection!==next;
    if(next==='names')renderNames($('#translate-names-content'));
    if(next==='page')pageFeedback();
  }

  function targetFor(text){return sentenceTarget.value==='auto'?inferredTarget(text):sentenceTarget.value;}

  function showResult(text,target,status){
    output.textContent=text??'';
    output.lang=target==='zh'?'zh-CN':'en';
    $('#translate-answer').hidden=!text;
    sentenceStatus.textContent=status;
  }

  function localSentence(){
    cancelRequest();
    const text=input.value.trim(),target=targetFor(text);
    const result=text?lookup(text,target):null;
    const unknown=Boolean(text&&!result&&needsTranslation(text,target));
    sentenceOnline.hidden=!unknown;
    $('#translate-sentence-note').hidden=!unknown;
    showResult(result??(text&&!unknown?text:''),target,!text?'请选择或输入一句话。':result?'离线译文':unknown?'本地暂无这句的译文。':'已是所选语言。');
  }

  function openSentence(text){
    selectTab('sentence');
    input.value=text;
    showPanel(true);
    localSentence();
  }

  async function onlineSentence(){
    cancelRequest();
    const text=input.value.trim();
    if(!text)return;
    const target=targetFor(text);
    const pending=new AbortController();
    request=pending;
    sentenceOnline.disabled=true;
    showResult('',target,'正在联网翻译…');
    try{
      const result=await translateOnline(text,target,{signal:pending.signal});
      if(request===pending)showResult(result,target,'联网译文 · MyMemory');
    }catch(error){
      if(request===pending)showResult('',target,error.code==='quota'?error.message:'联网翻译暂时失败，可以重试。');
    }finally{
      if(request===pending){request=null;sentenceOnline.disabled=false;}
    }
  }

  async function onlinePage(){
    cancelRequest();
    const pieces=page.missing(),target=page.target;
    if(!target||!pieces.length)return;
    const parent=scope();
    const marker=parent===document.body?document.querySelector('#page')?.firstElementChild:parent.firstElementChild;
    const pending=new AbortController();
    request=pending;
    pageOnline.disabled=true;
    let done=0;
    try{
      for(const text of pieces){
        if(pending.signal.aborted||request!==pending||parent!==scope()||(marker&&!marker.isConnected))break;
        pageStatus.textContent=`联网补译 ${done} / ${pieces.length}…`;
        const result=await translateOnline(text,target,{signal:pending.signal});
        if(request!==pending)break;
        page.remember(text,result);
        page.schedule();
        done++;
      }
      if(request===pending)pageFeedback(`联网补译完成 ${done} / ${pieces.length} 段。`);
    }catch(error){
      if(request===pending)pageFeedback(error.code==='quota'?error.message:`已补译 ${done} 段，其余文字可重试。`);
    }finally{
      if(request===pending){request=null;pageOnline.disabled=false;}
    }
  }

  launch.addEventListener('pointerdown',()=>{selectionBeforeOpen=selectionText();});
  launch.addEventListener('click',()=>{
    if(picking||!panel.hidden){close();return;}
    const text=selectionBeforeOpen||selectionText();
    selectionBeforeOpen='';
    if(text)openSentence(text);
    else{showPanel(true);selectTab(tab);}
  });

  root.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button||button.disabled)return;
    if(button.dataset.translateTab){cancelRequest();selectTab(button.dataset.translateTab);return;}
    switch(button.dataset.translateAction){
      case 'close':close();break;
      case 'pick':cancelRequest();showPanel(false);setPicking(true);break;
      case 'cancel-pick':setPicking(false);showPanel(true);break;
      case 'online-sentence':onlineSentence();break;
      case 'copy':copy(output.textContent).then(()=>{sentenceStatus.textContent='已复制译文。';}).catch(()=>{
        window.getSelection()?.selectAllChildren(output);sentenceStatus.textContent='译文已选中，可手动复制。';
      });break;
      case 'apply-page':cancelRequest();page.setTarget(pageTarget.value);pageFeedback();break;
      case 'restore-page':cancelRequest();page.setTarget(null);pageFeedback('已还原页面。');break;
      case 'online-page':onlinePage();break;
    }
  });

  $('#translate-sentence-form').addEventListener('submit',event=>{event.preventDefault();localSentence();});
  input.addEventListener('input',()=>{
    cancelRequest();
    sentenceOnline.hidden=true;
    $('#translate-sentence-note').hidden=true;
    showResult('',targetFor(input.value),'');
  });
  sentenceTarget.addEventListener('change',()=>{if(input.value.trim())localSentence();});

  document.addEventListener('click',event=>{
    if(!picking||root.contains(event.target)||!scope().contains(event.target))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const position=document.caretPositionFromPoint?.(event.clientX,event.clientY);
    const range=position?null:document.caretRangeFromPoint?.(event.clientX,event.clientY);
    const node=position?.offsetNode??range?.startContainer;
    const offset=position?.offset??range?.startOffset??0;
    const actionable=event.target.closest('button,label,summary,th,td,p,li,h1,h2,h3,h4,output,span');
    const sentence=node?.nodeType===Node.TEXT_NODE&&event.target.contains(node)
      ?sentenceAt(node.nodeValue,offset):actionable?.innerText.trim();
    const text=selectionText()||sentence;
    if(!text)return;
    setPicking(false);
    openSentence(text.slice(0,maxInput));
  },true);

  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&(picking||!panel.hidden)){
      event.preventDefault();event.stopImmediatePropagation();close();
    }
  },true);
  window.addEventListener('native-back',event=>{
    if(picking||!panel.hidden){event.stopImmediatePropagation();close();}
  },true);

  return {close};
}
