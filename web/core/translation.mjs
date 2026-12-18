import {interfacePairs} from '../data/interface-language.mjs';
import {recipeSteps} from './recipe-text.mjs';

const han=/\p{Script=Han}/u;
const letters=/\p{Letter}/u;
const encoder=new TextEncoder();
const segmenter=globalThis.Intl?.Segmenter?new Intl.Segmenter('zh',{granularity:'sentence'}):null;
const normalize=text=>String(text??'').normalize('NFKC').replace(/\s+/g,' ').trim();
const key=text=>normalize(text).toLowerCase();
const withoutPeriod=text=>text.replace(/[。.!?！？]+$/u,'').trim();

export const inferredTarget=text=>han.test(text)?'en':'zh';
export const needsTranslation=(text,target)=>letters.test(text)&&(target==='en'?han.test(text):!han.test(text));

export function sentences(text){
  if(segmenter)return [...segmenter.segment(text)].map(item=>({text:item.segment,start:item.index}));
  return [...text.matchAll(/[^。！？.!?]+[。！？.!?]*|[。！？.!?]+/gu)].map(match=>({text:match[0],start:match.index}));
}

export function sentenceAt(text,offset){
  const parts=sentences(text);
  return (parts.find(part=>offset>=part.start&&offset<part.start+part.text.length)??parts.at(-1))?.text.trim()??'';
}

const numericEnglish=[
  [/^已完成 (\d+) \/ (\d+) 课$/u,'Completed $1 of $2 lessons'],
  [/^(\d+) \/ (\d+) 课$/u,'$1 of $2 lessons'],
  [/^(\d+) \/ (\d+) 款$/u,'$1 of $2 drinks'],
  [/^可新增 (\d+) 款$/u,'Unlock $1 drinks'],
  [/^共 (\d+) 款$/u,'$1 drinks'],
  [/^第 (\d+) 版$/u,'Revision $1'],
  [/^第 (\d+) 章$/u,'Chapter $1'],
  [/^调过 (\d+) 次$/u,'Made $1 time(s)'],
  [/^(\d+) 份计划$/u,'$1 menus'],
  [/^(\d+) 人$/u,'$1 guests'],
  [/^(?:共 )?(\d+) 杯$/u,'$1 glasses'],
  [/^批量均分 (\d+) 杯$/u,'Split into $1 glasses'],
  [/^均分 (\d+) 杯$/u,'$1 glasses'],
  [/^每杯可装 ([\d.]+) mL$/u,'Room per glass $1 mL'],
  [/^每杯约 ([\d.]+) mL$/u,'About $1 mL per glass'],
  [/^整批均分 (\d+) 杯$/u,'Split between $1 glasses'],
  [/^每杯 ([\d.]+)$/u,'Per glass $1'],
  [/^共 ([\d.]+) mL$/u,'Total $1 mL'],
  [/^剩 ([\d.]+) mL$/u,'$1 mL left'],
  [/^· (\d+) 款$/u,'· $1 drinks'],
  [/^微醺手册 (\d+(?:\.\d+)+)$/u,'Sip & Find $1'],
  [/^(\d+) 份配方版本$/u,'$1 recipe versions'],
  [/^(\d+) 份离线配方。?$/u,'$1 offline recipes'],
  [/^(\d+) 组酒名$/u,'$1 drink names'],
  [/^(\d+) 款$/u,'$1 drinks'],
  [/^(\d+) 款收藏$/u,'$1 favorite(s)'],
  [/^(\d+) 条记录$/u,'$1 entries'],
  [/^(\d+) 份配方$/u,'$1 recipes'],
  [/^(\d+) 项待购$/u,'$1 to buy'],
  [/^(\d+) 个版本$/u,'$1 versions'],
  [/^(\d+) 款相关变体$/u,'$1 related variants'],
  [/^比较 (\d+) 个版本$/u,'Compare $1 versions'],
  [/^查看 (\d+) 个版本$/u,'View $1 versions'],
  [/^展开其余 (\d+) 项$/u,'Show $1 more'],
  [/^已选 (\d+) 项$/u,'$1 selected'],
  [/^(\d+) 项$/u,'$1 items'],
  [/^待购 (\d+)$/u,'To buy: $1'],
  [/^待购 (\d+) 项$/u,'$1 to buy'],
  [/^收藏 (\d+)$/u,'Saved ($1)'],
  [/^最近浏览 (\d+)$/u,'Recent ($1)'],
  [/^已存材料\s*\((\d+)\)$/u,'Stock ($1)'],
  [/^再看 (\d+) 款\(剩余 (\d+)(?: 款)?\)$/u,'Show $1 more ($2 left)'],
  [/^已展示全部 (\d+) 款$/u,'All $1 drinks shown'],
  [/^第 (\d+) 步$/u,'Step $1'],
  [/^第 (\d+) \/ (\d+) 步$/u,'Step $1 of $2'],
  [/^已完成 (\d+) \/ (\d+)$/u,'$1 of $2 completed'],
  [/^已完成 (\d+) 步$/u,'$1 steps completed'],
  [/^(\d+) \/ (\d+) 页$/u,'Page $1 of $2'],
  [/^(\d+) \/ (\d+) 项必需材料$/u,'$1 of $2 required ingredients'],
  [/^(\d+) 项按规格匹配$/u,'$1 ingredient styles match'],
  [/^(\d+) 项按规格匹配,原方写法见下表。$/u,'$1 ingredient styles match. See the original wording below.'],
  [/^将 (\d+) 项缺料加入清单$/u,'Add $1 missing ingredients to the list'],
  [/^原配方按 (\d+) 份标注。冰块、装饰和适量项目保留原说明。$/u,'The original makes $1 serving(s). Ice, garnishes and open-ended quantities retain their notes.'],
  [/^原配方按 (\d+) 份标注。$/u,'The original makes $1 serving(s).'],
  [/^你已调过 (\d+) 次$/u,'Mixed $1 time(s)'],
  [/^最近评分 (\d+) \/ 5$/u,'Latest rating $1 / 5'],
  [/^(\d+) 次尝试$/u,'$1 attempts'],
  [/^已选 (\d+) 份$/u,'$1 selected'],
  [/^(\d+) 份$/u,'$1 serving(s)'],
  [/^练习 (\d+(?:\.\d+)?) 份$/u,'Practice: $1 serving(s)'],
  [/^(\d+) 项原料$/u,'$1 ingredients'],
  [/^杯容量 (\d+) mL$/u,'Glass capacity $1 mL'],
  [/^从 (\d+) 份常见配方中找最接近的一杯。$/u,'Find the closest match among $1 classic recipes.'],
  [/^可新增 (\d+) 款齐料鸡尾酒$/u,'Unlock $1 complete recipes'],
  [/^核对 (\d{4}-\d{2}-\d{2})$/u,'Checked $1'],
  [/^缺\s*(\d+) 项?$/u,'$1 missing'],
  [/^已将 (\d+) 项加入酒柜和当前选材。$/u,'Added $1 items to your bar and selection.'],
  [/^已加入 (\d+) 项缺料;可替代材料采用首选项。$/u,'Added $1 missing ingredients. The first alternative was selected where available.'],
  [/^(\d+) 项必需用料中,(\d+) 项有可评分的用量,(\d+) 项已加入且单位可比。$/u,'Of $1 required ingredients, $2 have measurable amounts and $3 were added in comparable units.'],
  [/^选择对比配方$/u,'Select recipes to compare'],
  [/^([+−-]?\d+) 分$/u,'$1 points'],
  [/^扣 (\d+) 分$/u,'$1-point deduction'],
  [/^(\d+) 组酒名,(\d+) 份离线配方。(\d+) 份有完整中文步骤。$/u,'$1 drink names and $2 offline recipes. $3 include complete Chinese steps.']
];

const prefixEnglish=[
  ['整批 ','Batch '],['已知液量 ','Known volume '],['杯中 ','In the glass: '],['目标 ','Target: '],['原方 ','Recipe: '],['还差 ','Still needed: '],['多出 ','Over by '],
  ['缺少:','Missing: '],['可选其一:','Choose one: '],['取消选择 ','Deselect '],['装饰:','Garnish: '],
  ['按做法推断:','Based on method: '],['原料原文:','Original wording: '],['来源附注:','Source note: '],
  ['正在倒入','Pouring into '],['正在倒回','Pouring back into '],['已加入 ','Added '],['已记录 ','Recorded '],
  ['已撤销 ','Undid '],['参考杯型 ','Reference glassware '],['个人修订基于配方 ','Adapted from recipe ']
];

const quantities={毫升:'mL',厘升:'cL',升:'L',克:'g',盎司:'oz',份:'serving(s)',块:'cube(s)',片:'slice(s)',角:'wedge(s)',
  枝:'sprig(s)',叶:'leaf/leaves',枚:'piece(s)',颗:'piece(s)',个:'piece(s)',滴:'drop(s)',撮:'pinch(es)',吧匙:'barspoon(s)',
  茶匙:'tsp',大匙:'tbsp',汤匙:'tbsp',美制量杯:'US cup(s)',美制盎司:'fl oz',比例份:'parts',秒:'seconds'};

export function createTranslationCatalog({recipes=[],materials=[],series=[],personal=()=>null}={}){
  const english=new Map(),chinese=new Map(),families=new Map();
  function add(zh,en){
    if(!zh||!en||key(zh)===key(en))return;
    for(const [map,source,target] of [[english,zh,en],[chinese,en,zh]]){
      const whole=key(source);
      if(!map.has(whole))map.set(whole,target);
      const plain=withoutPeriod(whole);
      if(plain!==whole&&!map.has(plain))map.set(plain,target);
    }
  }
  for(const pair of interfacePairs)add(...pair);
  for(const item of materials){
    add(item.name,item.english);
    for(const alias of item.aliases??[])if(han.test(alias))add(alias,item.english);
  }
  for(const recipe of recipes){
    const original=recipe.originalName||recipe.english;
    add(recipe.name,original);
    add(recipe.nameTranslation?.chinese,recipe.nameTranslation?.original||original);
    if(original&&!families.has(recipe.familyId))families.set(recipe.familyId,original);
    const steps=recipeSteps(recipe);
    if(!steps.aligned)continue;
    for(let index=0;index<steps.chinese.length;index++){
      const zh=steps.chinese[index],en=steps.original[index];
      if(!zh||!en)continue;
      add(zh,en);
      const a=sentences(zh),b=sentences(en);
      if(a.length>1&&a.length===b.length)a.forEach((part,i)=>add(part.text.trim(),b[i].text.trim()));
    }
  }
  for(const group of series)add(group.name,families.get(group.id));

  function personalPair(text,target){
    const data=personal();
    if(!data)return null;
    const sought=key(text);
    for(const group of [data.recipes,data.materials])for(const item of group??[]){
      const original=item.originalName||item.english;
      if(!original)continue;
      if(target==='en'&&key(item.name)===sought)return original;
      if(target==='zh'&&key(original)===sought)return item.name;
    }
    return null;
  }

  function lookup(value,target,depth=0){
    const text=normalize(value);
    if(!text||depth>3)return null;
    const table=target==='en'?english:chinese;
    const exact=table.get(key(text))??personalPair(text,target);
    if(exact)return exact;
    if(target==='en'){
      for(const [pattern,output] of numericEnglish)if(pattern.test(text))return text.replace(pattern,output);
      const measure=text.match(/^([0-9][\d\s.,/⁄–—×-]*)\s*([\p{Script=Han}]+)$/u);
      if(measure&&quantities[measure[2]])return `${measure[1].trim()} ${quantities[measure[2]]}`;
      const glass=text.match(/^(.+杯)\s+(\d+)\s*mL$/u);
      if(glass){const label=lookup(glass[1],target,depth+1);if(label)return `${label} ${glass[2]} mL`;}
      const seriesTitle=text.match(/^(.+)系列$/u);
      if(seriesTitle){
        const name=lookup(seriesTitle[1],target,depth+1);
        if(name)return `${name} series`;
      }
      const stockButton=text.match(/^已购材料收入「(.+)」$/u);
      if(stockButton)return `Add purchases to ${lookup(stockButton[1],target,depth+1)??stockButton[1]}`;
      const garnish=text.match(/^(.+?)\s+(半片|半杯|一片|一枝|适量)$/u);
      if(garnish){
        const name=lookup(garnish[1],target,depth+1),amount=lookup(garnish[2],target,depth+1);
        if(name&&amount)return `${name} · ${amount}`;
      }
      for(const [prefix,translation] of prefixEnglish){
        if(!text.startsWith(prefix))continue;
        const rest=text.slice(prefix.length).trim();
        const body=lookup(withoutPeriod(rest),target,depth+1)??(!han.test(rest)?rest:null);
        if(body)return translation+body;
      }
    }

    if(target==='en'&&/^[✓○] /u.test(text)){
      const inner=lookup(text.slice(2),target,depth+1);
      if(inner)return text.slice(0,2)+inner;
    }
    const parts=text.includes(' · ')?text.split(/(\s+·\s+)/u):text.split(/(\s+\/\s+|、|或)/u);
    if(parts.length>1){
      const translated=parts.map((part,index)=>index%2===0
        ?lookup(part,target,depth+1)??(!needsTranslation(part,target)?part:null)
        :target==='en'?(part==='、'?', ':part==='或'?' or ':part):part);
      if(translated.every(part=>part!==null)&&translated.join('')!==text)return translated.join('');
    }
    const paragraphs=sentences(text);
    if(paragraphs.length>1){
      const translated=paragraphs.map(part=>lookup(part.text,target,depth+1)??(!needsTranslation(part.text,target)?part.text.trim():null));
      if(translated.every(part=>part!==null))return translated.join(target==='en'?' ':'');
    }
    return null;
  }
  return lookup;
}

export function remoteSegments(text){
  const result=[];
  for(const paragraph of text.split(/\r?\n/u)){
    for(const {text:part} of sentences(paragraph)){
      let current='',size=0;
      for(const char of part.trim()){
        const bytes=encoder.encode(char).length;
        if(size+bytes>500){result.push(current);current='';size=0;}
        current+=char;
        size+=bytes;
      }
      if(current)result.push(current);
    }
  }
  return result;
}

function decodeEntities(text){
  const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/gi,(entity,name)=>{
    if(name[0]!=='#')return named[name.toLowerCase()]??entity;
    const hex=name[1]?.toLowerCase()==='x';
    const value=Number.parseInt(name.slice(hex?2:1),hex?16:10);
    return value>=0&&value<=0x10ffff?String.fromCodePoint(value):entity;
  });
}

export async function translateOnline(text,target,{signal,fetcher=globalThis.fetch}={}){
  const codes={en:'en',zh:'zh-CN'};
  const output=[];
  for(const source of remoteSegments(text)){
    if(signal?.aborted)throw new DOMException('Translation cancelled','AbortError');
    if(!needsTranslation(source,target)){output.push(source);continue;}
    const address=new URL('https://api.mymemory.translated.net/get');
    address.searchParams.set('q',source);
    address.searchParams.set('langpair',`${codes[inferredTarget(source)==='en'?'zh':'en']}|${codes[target]}`);
    const call=new AbortController();
    const timeout=setTimeout(()=>call.abort(),12000);
    const cancel=()=>call.abort();
    signal?.addEventListener('abort',cancel,{once:true});
    try{
      const reply=await fetcher(address,{signal:call.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
      const data=await reply.json();
      const translated=data.responseData?.translatedText;
      if(reply.status===429||Number(data.responseStatus)===429||data.quotaFinished){
        const error=new Error('联网翻译额度已用尽，请稍后重试。');error.code='quota';throw error;
      }
      if(!reply.ok||Number(data.responseStatus)!==200||typeof translated!=='string'||!translated.trim())throw new Error('当前无法取得联网译文。');
      output.push(decodeEntities(translated.trim()));
    }finally{
      clearTimeout(timeout);
      signal?.removeEventListener('abort',cancel);
    }
  }
  return output.join(target==='en'?' ':'');
}
