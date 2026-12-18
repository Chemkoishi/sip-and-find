// Serve the local web app before running the touch and desktop checks.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true,isMobile:true,reducedMotion:'reduce'});
const page=await context.newPage();
const errors=[], external=[], passed=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());
  return route.abort();
});
const click=selector=>page.locator(selector).first().tap();
const text=selector=>page.locator(selector).first().innerText();
const fill=(selector,value)=>page.locator(selector).fill(value);
const choose=(selector,value)=>page.locator(selector).selectOption(value);
const closeDetail=()=>click('#detail-dialog [data-action="close-detail"]');
await mkdir('test-output',{recursive:true});
const verify=async(name,fn)=>{await fn();passed.push(name);console.log('PASS '+name);};

page.setDefaultTimeout(6000);
const nav=view=>click('button[data-view="'+view+'"]');
const action=key=>click('[data-lab-action="'+key+'"]');
const save=async name=>{
  await page.locator('#toast.show').waitFor({state:'hidden'});
  await page.waitForTimeout(300);
  await page.screenshot({path:'test-output/guide-'+name+'.png'});
};

const mine=async view=>{await nav('mine');await nav(view);};
const btn=key=>click('[data-action="'+key+'"]');
const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sip-and-find.user.v2')));
const formSubmit=key=>click('#'+key+' [type="submit"],#'+key+' button:not([type])');
let customId;
try{
 await page.goto(origin+'/');
 await verify('图鉴按酒名分组，标记、搜索和筛选跨重启保留',async()=>{
   await mine('atlas');await fill('#atlas-query','Negroni');
   await click('[data-family="negroni"][data-mark="want"]');
   await click('[data-family="negroni"][data-mark="like"]');
   await click('[data-atlas="want"]');assert.equal(await page.locator('.atlas-entry').count(),1);
   await page.reload();await mine('atlas');await click('[data-atlas="want"]');
   assert.equal(await text('.atlas-entry b'),'尼格罗尼');
   await save('atlas');
 });
 await verify('保存风味档案并推荐相近酒款',async()=>{
   await mine('palate');
   await page.locator('#palate-form [data-taste="bitter"]').press('End');
   await click('#palate-form [data-aroma][value="柑橘"]');
   await formSubmit('palate-form');
   assert.equal((await state()).guide.palate.bitter,5);
   assert.ok(await page.locator('.taste-match').count()>0);
   await save('taste');await nav('mix');assert.match(await text('.daily-pick'),/合口味/);
 });
 await verify('上传并压缩照片，保留实调快照与可编辑品鉴',async()=>{
   await nav('library');await fill('#recipe-search','negroni');await click('[data-open="negroni"]');
   const picture=await page.screenshot({type:'png'});
   await click('#detail-dialog [data-action="log"]');
   await page.setInputFiles('#log-photo',{name:'cup.png',mimeType:'image/png',buffer:picture});
   await page.locator('#photo-preview:not([hidden])').waitFor();
   await fill('.actual-row:first-child [data-actual-amount]','25 ml');
   await fill('#log-form [name="change"]','金酒少了 5 ml');
   await fill('#log-form [name="note"]','回甘更明显');
   await click('#log-taste');await click('#log-form [data-aroma][value="草本"]');
   await formSubmit('log-form');
   await page.locator('#log-form').waitFor({state:'hidden'});
   await closeDetail();await page.reload();await mine('history');
   assert.match(await text('.real-log'),/金酒少了/);
   const log=(await state()).logs[0];
   assert.match(log.photo,/^data:image\/jpeg/);assert.ok(log.photo.length<110000);
   assert.equal(log.mix.ingredients[0].amount,'25 ml');assert.ok(log.taste.aromas.includes('草本'));
   await btn('edit-log');await fill('#log-form [name="note"]','改过的记录');await formSubmit('log-form');
   await click('.real-log summary');await save('journal');
 });
 await verify('复用日记创建配方，修改、评价、对照、从旧版另存',async()=>{
   if(!await page.locator('.real-log details').evaluate(el=>el.open))await click('.real-log summary');
   await btn('remix');
   assert.equal(await page.locator('[data-row="0"] [data-field="amount"]').inputValue(),'25 ml');
   await fill('#recipe-form [name="name"]','我的尼格罗尼');
   await fill('#recipe-form [name="versionReview"]','第一杯');await formSubmit('recipe-form');
   await page.locator('#recipe-form').waitFor({state:'hidden'});
   customId=(await state()).recipes[0].id;
   await click('#detail-dialog [data-action="edit-recipe"]');
   await fill('[data-row="0"] [data-field="amount"]','28 ml');
   await choose('#recipe-form [name="versionRating"]','4');
   await fill('#recipe-form [name="versionReview"]','加回 3 ml');await formSubmit('recipe-form');
   await btn('timeline');assert.match(await text('#revision-diff'),/25 ml[\s\S]*28 ml/);
   assert.match(await text('.versions'),/加回 3 ml/);await save('revisions');
   await click('[data-action="restore-revision"]:not([data-version="original"])');
   await formSubmit('recipe-form');await page.locator('#recipe-form').waitFor({state:'hidden'});
   const d=await state();assert.equal(d.guide.versions.length,3);assert.equal(d.recipes[0].ingredients[0].amount,'25 ml');
   assert.equal(d.logs[0].mix.ingredients[0].amount,'25 ml');
   await closeDetail();
 });
 await verify('补料建议考虑已知库存，展开酒名并按差额加入清单',async()=>{
   await nav('mix');
   for(const id of ['gin','tonic','ice'])await click('#category-list [data-material="'+id+'"]');
   await btn('save-cabinet');await mine('cabinet');
   await fill('[data-quantity="gin"]','5');await page.locator('[data-quantity="gin"]').blur();
   await mine('shopping');await click('[data-supply="bar"]');
   const option=page.locator('.suggestion').filter({has:page.locator('[data-action="shop-suggestion"][data-id="gin"]')});
   await option.locator('summary').tap();
   await option.scrollIntoViewIfNeeded();
   await save('unlocks');
   await option.locator('.unlocks div').filter({hasText:'金汤力'}).locator('[data-unlock]').first().tap();
   assert.match(await text('.shopping-items'),/55 ml/);
   await save('supply');
 });
 await verify('课堂答错有反馈，答对并保存合格实操后晋级',async()=>{
   await mine('course');await click('[data-answer="1"]');assert.match(await text('.lesson-task [role="status"]'),/再想/);
   await click('[data-answer="0"]');await btn('start-lesson');await action('ice');
   for(const [id,n] of [['vodka',50],['coffee-liqueur',20]]){
     await click('[data-lab-material="'+id+'"]');await fill('#lab-quantity',String(n));await click('#lab-pour');
     await page.waitForFunction(()=>document.querySelector('#lab-pour').textContent==='自动倒入');
   }
   await action('gentle');await action('score');
   assert.equal(await text('.lab-score-ring strong'),'100');
   await action('save-practice');await click('.lesson-link');
   assert.match(await text('.course-progress'),/1 \/ 10/);
   await btn('next-lesson');assert.equal(await page.inputValue('#lesson-select'),'negroni');
   await save('course');
 });
 await verify('聚会酒单按每人或固定杯数合计，扣库存一次，导出及防重复补料',async()=>{
   await mine('party');await fill('#party-form [name="title"]','周六小聚');await formSubmit('party-form');
   await fill('#party-query','Negroni');await click('[data-action="party-insert"][data-id="negroni"]');
   assert.match(await text('#party-needs'),/115 mL/);
   await nav('library');await fill('#recipe-search','dry martini');await click('[data-open="dry-martini"]');
   await btn('party-add-detail');await btn('party-choose');
   await choose('[data-party-field="each"][data-id="dry-martini"]','fixed');
   assert.match(await text('.party-title'),/5 杯/);
   assert.match(await text('#party-needs'),/180 mL[\s\S]*175 mL/);
   await btn('party-shop');await btn('party-shop');
   const d=await state();assert.equal(d.shopping.find(i=>i.id==='gin').amounts[0].ml,175);
   const download=page.waitForEvent('download');await btn('party-export');
   const file=await download;assert.match(await readFile(await file.path(),'utf8'),/周六小聚[\s\S]*175 mL/);
   await save('party-mobile');
   await page.setViewportSize({width:1366,height:840});await page.evaluate(()=>window.scrollTo(0,0));await save('party');
 });
 await verify('完整备份导入保留图鉴、照片、演变、学习及多杯计划',async()=>{
   await nav('mine');
   const wait=page.waitForEvent('download');await click('.topbar [data-action="export"]');
   const file=await wait;const buffer=await readFile(await file.path());
   await page.evaluate(()=>localStorage.clear());await page.reload();
   await page.setInputFiles('#import-file',{name:'backup.json',mimeType:'application/json',buffer});
   await btn('confirm-import');await page.reload();await nav('mine');
   const d=await state();
   assert.equal(d.guide.learning['black-russian'].passed,true);assert.equal(d.guide.versions.length,3);
   assert.equal(d.guide.parties[0].drinks.length,2);assert.equal(d.recipes[0].id,customId);
   assert.ok(d.logs[0].photo&&d.guide.marks.negroni.includes('want'));
   await page.setViewportSize({width:390,height:844});await save('mine');
 });
 await verify('320 像素下个人工具各页无横向溢出',async()=>{
   await page.setViewportSize({width:320,height:740});
   for(const route of ['atlas','palate','history','custom','shopping','party','course']){
     await mine(route);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,route);
   }
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
}catch(error){
 await save('failure');console.log(errors);throw error;
}finally{await browser.close();}
