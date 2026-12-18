import {emptyGuide,validTaste,flags} from './collection.mjs';
import {canonicalMaterial,byId} from './catalog.mjs';
import {canonicalRecipeId,canonicalFamilyId} from '../data/legacy-ids.mjs';
import {validatePracticeAttempts} from '../lab/practice-review.mjs';
export const STORAGE_KEY='sip-and-find.user.v2';
const id=()=>globalThis.crypto?.randomUUID?.()??`id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const newId=id;
export function defaultData(){return {schemaVersion:2,guide:emptyGuide(),profiles:[{id:'home',name:'家中酒柜',materials:[],quantities:{},tools:[]}],activeProfileId:'home',selection:{materials:[],methods:[]},preferences:{mode:'fuzzy',implicitBasics:false,hideZero:true,maxMissing:'',toolsFilter:false,recipeLanguage:'zh'},favorites:[],recent:[],logs:[],recipes:[],materials:[],shopping:[],practiceAttempts:[]};}
export function loadData(storage){
 try{const raw=storage.getItem(STORAGE_KEY);if(raw)return validateData(JSON.parse(raw));}catch(error){return {data:defaultData(),warning:`本地资料读取失败：${error.message}。请先导入备份，暂勿覆盖原资料。`,corrupt:true};}
 const data=defaultData();
 try{const old=JSON.parse(storage.getItem('sip-and-find.selection.v1')??'null');if(old){const legacy=(Array.isArray(old.selected)?old.selected:[]).map(canonicalMaterial).filter(id=>byId[id]);data.selection.materials=[...new Set((old.materials??legacy.filter(id=>byId[id].category!=='method')).map(canonicalMaterial).filter(id=>byId[id]&&byId[id].category!=='method'))];data.selection.methods=[...new Set((old.methods??legacy.filter(id=>byId[id].category==='method')).filter(id=>byId[id]?.category==='method'))];data.preferences.mode=old.mode==='strict'?'strict':'fuzzy';data.profiles[0].materials=[...data.selection.materials];}}catch{}
 return {data,warning:''};
}
export function validateRecipe(recipe,materialMap=byId){
 if(!recipe||typeof recipe!=='object')throw new Error('配方格式不正确');
 if(typeof recipe.name!=='string'||!recipe.name.trim()||recipe.name.length>160)throw new Error('请填写 1–160 字的酒名');
 if(!Array.isArray(recipe.ingredients)||!recipe.ingredients.length||recipe.ingredients.length>80)throw new Error('配方需要 1–80 项材料');
 for(const i of recipe.ingredients){if(!materialMap[i.id]||materialMap[i.id].category==='method'||materialMap[i.id].inventoryOnly)throw new Error('请选择配方使用的具体材料');if(typeof i.amount!=='string'||!i.amount.trim()||i.amount.length>200)throw new Error('请填写每项材料的用量，可明确写“适量”');if(i.anyOf?.some(x=>!materialMap[x]||materialMap[x].inventoryOnly))throw new Error('替代材料未登记');}
 if(!Array.isArray(recipe.steps)||!recipe.steps.length||recipe.steps.length>80||recipe.steps.some(s=>typeof s!=='string'||!s.trim()||s.length>3000))throw new Error('请填写调制步骤，每行一步');
 if(!recipe.methods?.length||recipe.methods.some(x=>byId[x]?.category!=='method'))throw new Error('请选择有效做法');
 if(!Number.isFinite(recipe.servings)||recipe.servings<=0||recipe.servings>100)throw new Error('原配方份数须为 1–100');
 return recipe;
}
export function validateData(input){
 if(!input||input.schemaVersion!==2)throw new Error('仅支持本软件 v2 的备份');
 const data=structuredClone(input),base=defaultData();
 data.guide??=emptyGuide();
 data.practiceAttempts=validatePracticeAttempts(data.practiceAttempts??[]);
 for(const key of ['profiles','favorites','recent','logs','recipes','materials','shopping'])if(!Array.isArray(data[key])||data[key].length>10000)throw new Error(`备份中的 ${key} 格式不正确`);
 if(!data.profiles.length||data.profiles.length>50)throw new Error('酒柜数量须为 1–50');
 const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
 const unique=items=>new Set(items.map(x=>x.id)).size===items.length;
 for(const key of ['profiles','materials','recipes','logs'])if(!unique(data[key]))throw new Error(`备份中的 ${key} 标识重复`);
 for(const m of data.materials){if(!safeId(m.id)||!m.id.startsWith('user-')||byId[m.id]||typeof m.name!=='string'||!m.name.trim()||m.name.length>160||!['base','liqueur','juice','garnish','other'].includes(m.category))throw new Error('自定义材料格式不正确');m.english=String(m.english??'').slice(0,160);m.aliases=[];}
 const map={...byId,...Object.fromEntries(data.materials.map(x=>[x.id,x]))};
 const materialList=values=>{if(!Array.isArray(values)||values.length>5000||values.some(x=>!safeId(x)||!map[canonicalMaterial(x)]||map[canonicalMaterial(x)].category==='method'))throw new Error('材料列表含无效标识');return [...new Set(values.map(canonicalMaterial))];};
 for(const p of data.profiles){if(!safeId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80)throw new Error('酒柜名称格式不正确');p.materials=materialList(p.materials);p.quantities=p.quantities&&typeof p.quantities==='object'?p.quantities:{};for(const [key,q] of Object.entries(p.quantities))if(!safeId(key)||!map[key]||!q||!Number.isFinite(q.value)||q.value<0||q.value>1e9||typeof q.unit!=='string'||q.unit.length>30)throw new Error('库存数量格式不正确');p.tools=Array.isArray(p.tools)?p.tools.filter(x=>typeof x==='string').slice(0,20):[];}
 if(!data.profiles.some(x=>x.id===data.activeProfileId))throw new Error('当前酒柜不存在');
 data.selection=data.selection??base.selection;data.selection.materials=materialList(data.selection.materials??[]);if(!Array.isArray(data.selection.methods)||data.selection.methods.some(x=>byId[x]?.category!=='method'))throw new Error('做法列表不正确');
 data.preferences={...base.preferences,...data.preferences};
 if(!['zh','original','both'].includes(data.preferences.recipeLanguage))data.preferences.recipeLanguage='zh';
 if(!['fuzzy','strict'].includes(data.preferences.mode)||!['','1','2'].includes(data.preferences.maxMissing)||['implicitBasics','hideZero','toolsFilter'].some(k=>typeof data.preferences[k]!=='boolean'))throw new Error('匹配偏好格式不正确');
 for(const r of data.recipes){if(!safeId(r.id)||!r.id.startsWith('user-'))throw new Error('个人配方标识不正确');validateRecipe(r,map);r.source={id:'personal',name:'个人配方',version:'用户维护'};r.garnishes=Array.isArray(r.garnishes)?r.garnishes:[];if(r.garnishes.some(i=>!map[i.id]||typeof i.amount!=='string'))throw new Error('装饰材料格式不正确');r.english=String(r.english??'').slice(0,160);r.familyId=safeId(r.familyId)?r.familyId:r.id;}
 if(data.favorites.some(x=>!safeId(x)))throw new Error('收藏格式不正确');
 for(const log of data.logs)if(!safeId(log.id)||!safeId(log.recipeId)||typeof log.name!=='string'||log.name.length>160||!Number.isFinite(log.rating)||log.rating<1||log.rating>5||typeof log.note!=='string'||log.note.length>5000||!Number.isFinite(log.servings)||log.servings<=0||log.servings>100||typeof log.at!=='string'||Number.isNaN(Date.parse(log.at)))throw new Error('调酒记录格式不正确');
 validateGuide(data,map,safeId);
 data.favorites=[...new Set(data.favorites.map(canonicalRecipeId))];
 for(const log of data.logs)log.recipeId=canonicalRecipeId(log.recipeId);
 for(const recipe of data.recipes){
   recipe.familyId=canonicalFamilyId(recipe.familyId);
   if(recipe.parentId){if(!safeId(recipe.parentId))throw new Error('来源配方标识不正确');recipe.parentId=canonicalRecipeId(recipe.parentId);}
 }
 const recent = new Set();
 data.recent=data.recent.filter(x=>safeId(x.recipeId)&&typeof x.at==='string')
   .map(item=>({...item,recipeId:canonicalRecipeId(item.recipeId)}))
   .filter(item=>!recent.has(item.recipeId)&&recent.add(item.recipeId)).slice(0,50);
 for(const item of data.shopping){if(!map[item.id]||map[item.id].category==='method'||typeof item.checked!=='boolean'||!Array.isArray(item.amounts)||item.amounts.some(x=>x.ml!==undefined?(!Number.isFinite(x.ml)||x.ml<0||x.ml>1e9):(typeof x.text!=='string'||x.text.length>300))||!Array.isArray(item.notes)||item.notes.some(x=>typeof x!=='string'||x.length>400))throw new Error('补料清单格式不正确');}
 return {data,warning:''};
}
export function exportBackup(data){return JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2);}
export function parseBackup(text){if(text.length>10*1024*1024)throw new Error('备份文件不能超过 10 MB');return validateData(JSON.parse(text)).data;}
export function saveData(storage,data){storage.setItem(STORAGE_KEY,JSON.stringify(data));}

function validateGuide(data,map,safeId){
 const guide=data.guide;
 const check=(test,field)=>{if(!test)throw new Error(field+'格式不正确');};
 const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const text=(v,n)=>typeof v==='string'&&v.length<=n;
 const list=(v,n)=>Array.isArray(v)&&v.length<=n;
 const date=v=>text(v,64)&&Number.isFinite(Date.parse(v));
 const unique=rows=>new Set(rows.map(row=>row?.id)).size===rows.length;
 const snapshot=r=>{
   check(obj(r)&&safeId(r.id)&&safeId(r.familyId)&&(!r.parentId||safeId(r.parentId))&&
     text(r.english,160)&&text(r.glass,200)&&text(r.notes,10000),'配方快照');
   validateRecipe(r,map);
 };
 check(obj(guide)&&obj(guide.marks)&&obj(guide.learning)&&list(guide.parties,100)&&list(guide.versions,10000),'个人资料');
 check(guide.palate===null||validTaste(guide.palate),'风味档案');
 for(const [id,marks] of Object.entries(guide.marks))
   check(safeId(id)&&list(marks,4)&&marks.every(k=>Object.hasOwn(flags,k)),'个人图鉴');
 for(const log of data.logs){
   if(log.familyId!==undefined)check(safeId(log.familyId),'日记酒名组');
   if(log.taste!=null)check(validTaste(log.taste),'品鉴');
   if(log.change!=null)check(text(log.change,2000),'调整说明');
   if(log.revisionId)check(safeId(log.revisionId),'日记版本');
   if(log.photo!=null)check(text(log.photo,110000)&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(log.photo),'日记照片');
   if(log.mix!=null){
     snapshot(log.mix);
     check(log.mix.id===log.recipeId&&log.mix.servings===log.servings,'实调份数');
   }
 }
 check(unique(guide.versions),'版本编号');
 for(const v of guide.versions){
   check(obj(v)&&safeId(v.id)&&date(v.at)&&text(v.review,2000)&&(v.rating===0||[1,2,3,4,5].includes(v.rating)),'配方演变');
   snapshot(v.recipe);
   check(v.recipe.id.startsWith('user-'),'个人配方');
 }
 for(const [key,item] of Object.entries(guide.learning)){
   check(safeId(key)&&obj(item)&&typeof item.quiz==='boolean'&&Number.isInteger(item.best)&&item.best>=0&&item.best<=100&&typeof item.passed==='boolean','学习记录');
 }
 check(unique(guide.parties)&&(!guide.activeParty||guide.parties.some(p=>p.id===guide.activeParty)),'聚会选择');
 for(const party of guide.parties){
   check(obj(party)&&safeId(party.id)&&text(party.name,80)&&party.name.trim()&&Number.isInteger(party.guests)&&party.guests>=1&&party.guests<=500&&list(party.drinks,100)&&unique(party.drinks),'聚会酒单');
   for(const row of party.drinks)check(safeId(row.id)&&typeof row.each==='boolean'&&Number.isInteger(row.count)&&row.count>0&&row.count<=500&&Number.isFinite(row.yield)&&row.yield>0&&row.yield<=500,'聚会杯数');
 }
}
