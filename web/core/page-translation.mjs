import {needsTranslation} from './translation.mjs';

const excluded='[data-translate-ignore], script, style, svg, canvas, datalist, textarea, noscript';
const attributes=['aria-label','placeholder','title','alt'];
const semanticElement=node=>node.nodeType===Node.TEXT_NODE?node.parentElement:node;
const read=(node,attribute)=>attribute?node.getAttribute(attribute):node.nodeValue;
const write=(node,attribute,value)=>{if(attribute)node.setAttribute(attribute,value);else node.nodeValue=value;};
const preserveSpacing=(text,value)=>(text.match(/^\s*/u)?.[0]??'')+value+(text.match(/\s*$/u)?.[0]??'');

function canTranslate(node){
  const element=semanticElement(node);
  if(!element||element.closest(excluded)||element.closest('dialog:not([open])'))return false;
  const option=element.closest('option');
  return !option||option.hasAttribute('value');
}

function isVisible(node){
  const element=semanticElement(node);
  if(!element||element.closest('[hidden]'))return false;
  if(element.closest('.toast:not(.show)'))return false;
  const closedDetails=element.closest('details:not([open])');
  if(closedDetails&&!closedDetails.firstElementChild?.contains(element))return false;
  const option=element.closest('option');
  if(option&&!option.selected)return false;
  const visibleBox=option?.closest('select')??element;
  return visibleBox.getClientRects().length>0&&getComputedStyle(visibleBox).visibility!=='hidden';
}

export function createPageTranslation({lookup,scope}){
  let target=null,frame=0;
  const originalLang=document.documentElement.lang;
  const originals=new Map(),online=new Map();

  function record(node,attribute){return originals.get(node)?.get(attribute);}

  function originalValue(node,attribute){
    const current=read(node,attribute);
    const prior=record(node,attribute);
    return prior&&prior.shown===current?prior.text:current;
  }

  function visit(root,callback){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(node.nodeValue.trim()&&canTranslate(node))callback(node,null);
    }
    for(const node of root.querySelectorAll('[aria-label],[placeholder],[title],[alt]')){
      if(!canTranslate(node))continue;
      for(const attribute of attributes)if(node.getAttribute(attribute)?.trim())callback(node,attribute);
    }
  }

  function translated(text){
    return lookup(text,target)??online.get(text.trim())??null;
  }

  function refresh(){
    if(!target)return;
    for(const node of originals.keys())if(!node.isConnected)originals.delete(node);
    visit(scope(),(node,attribute)=>{
      const text=originalValue(node,attribute);
      if(!text?.trim())return;
      const value=translated(text);
      if(!value)return;
      const shown=preserveSpacing(text,value);
      if(shown===text)return;
      let entries=originals.get(node);
      if(!entries){entries=new Map();originals.set(node,entries);}
      entries.set(attribute,{text,shown});
      if(read(node,attribute)!==shown)write(node,attribute,shown);
    });
  }

  function schedule(){
    if(!target||frame)return;
    frame=requestAnimationFrame(()=>{frame=0;refresh();});
  }

  const observer=new MutationObserver(changes=>{
    if(changes.some(change=>!semanticElement(change.target)?.closest('[data-translate-ignore]')))schedule();
  });

  function setTarget(language){
    if(target===language)return;
    observer.disconnect();
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    for(const [node,entries] of originals)if(node.isConnected){
      for(const [attribute,{text,shown}] of entries)if(read(node,attribute)===shown)write(node,attribute,text);
    }
    originals.clear();
    online.clear();
    target=language;
    document.documentElement.lang=target==='en'?'en':originalLang;
    if(!target)return;
    refresh();
    observer.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,
      attributeFilter:[...attributes,'open','hidden']});
  }

  function missing(){
    const sentences=new Set();
    if(target)visit(scope(),(node,attribute)=>{
      if(attribute)return;
      const text=originalValue(node,attribute)?.trim();
      if(text&&isVisible(node)&&needsTranslation(text,target)&&!translated(text))sentences.add(text);
    });
    return [...sentences];
  }

  return {
    get target(){return target;},setTarget,schedule,missing,
    remember(text,value){if(target&&value)online.set(text,value);}
  };
}
