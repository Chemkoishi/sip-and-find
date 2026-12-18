// Serve the local web app before running the touch and desktop checks.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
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
const nav=view=>click('[data-view="'+view+'"]');
const action=key=>click('[data-lab-action="'+key+'"]');
const save=async name=>{
  await page.waitForTimeout(300);
  await page.screenshot({path:'test-output/update-'+name+'.png'});
};
try{
 await page.goto(origin+'/');
 await verify('首屏搜索与互译不遮挡，推荐可更换并打开',async()=>{
   await page.locator('#find-button').waitFor();
   for(const [width,height] of [[320,700],[390,844]]){
     await page.setViewportSize({width,height});
     assert.ok(await page.evaluate(()=>['#material-search','#find-button','#translate-launcher'].every(sel=>{
       const el=document.querySelector(sel),r=el.getBoundingClientRect();
       return [r.left+18,r.right-18].every(x=>el.contains(document.elementFromPoint(x,r.y+r.height/2)));
     })));
   }
   await save('home');
   const daily=await text('.daily-pick strong');
   await click('[data-action="rotate"]');
   const next=await text('.daily-pick strong');
   assert.notEqual(daily,next);
   await click('[data-action="daily"]');
   assert.equal(await text('#detail-title'),next);await closeDetail();
 });
 await verify('库存缺口随数量变化，快捷筛选与补料清单按差额显示',async()=>{
   for(const id of ['gin','tonic','ice'])await click('#category-list [data-material="'+id+'"]');
   await click('[data-action="save-cabinet"]');
   assert.equal(await text('[data-quick="ready"] b'),'1');
   await nav('mine');await nav('cabinet');
   await fill('[data-quantity="gin"]','5');
   await fill('[data-quantity="tonic"]','240');await page.locator('[data-quantity="tonic"]').blur();
   await click('[data-action="load-cabinet"]');assert.equal(await text('[data-quick="ready"] b'),'0');
   const n=await text('[data-quick="one"] b');
   await click('[data-quick="one"]');
   assert.ok((await text('#result-total')).startsWith(n+' 款'));
   assert.match(await text('#result-list .card-open'),/还差 55 mL/);
   await click('.card-open[data-open="ba-gin-tonic"]');
   assert.match(await text('.ingredients-table'),/还差 55 mL/);
   await choose('#detail-factor','2');assert.match(await text('.ingredients-table'),/还差 115 mL/);
   await choose('#detail-factor','1');await save('stock');
   await click('[data-action="shop-missing"]');await closeDetail();
   await nav('mine');await nav('shopping');assert.match(await text('.shopping-items'),/55 ml/);
   await click('[data-shop-check="0"]');await click('[data-action="stock-purchased"]');
   await nav('mine');await nav('cabinet');
   assert.equal(await page.inputValue('[data-quantity="gin"]'),'60');
   await click('[data-action="load-cabinet"]');await click('[data-quick="ready"]');
   assert.match(await text('#result-list'),/材料及用量充足/);
   await click('[data-action="clear"]');
 });
 await verify('去重音查找、最近浏览、详情主要用量与对照区',async()=>{
   await nav('library');
   for(const [q,title] of [['Pina Colada','椰林飘香'],['金汤力','金汤力'],['Negroni','尼格罗尼']]){
     await fill('#recipe-search',q);assert.equal(await text('#result-list h3'),title);await click('.card-open');
     if(q==='Negroni'){
       assert.ok(await page.locator('.ingredients-table tr').nth(3).evaluate(el=>el.getBoundingClientRect().bottom<innerHeight));
       await save('details');
       await click('.series-panel summary');assert.ok(await page.locator('#detail-version').isVisible());
     }
     await closeDetail();
   }
   await nav('mine');await nav('favorites');await click('[data-action="show-recent"]');
   assert.equal(await text('.recipe-card h3'),'尼格罗尼');
 });
 await verify('四份尼格罗尼预判超杯，均分、加冰、实倒、轻搅及复盘',async()=>{
   await click('.card-open');await choose('#detail-factor','4');await click('[data-action="lab-practice"]');
   await choose('#lab-glass','rocks');
   assert.match(await text('#lab-plan'),/360 mL.*300 mL.*容量不足/);
   assert.match(await text('[data-lab-action="split"]'),/4 杯/);
   await action('split');await action('ice');
   for(const id of ['gin','campari','sweet-vermouth']){
     await click('[data-lab-material="'+id+'"]');await fill('#lab-quantity','120');
     await click('#lab-pour');
     await page.waitForFunction(()=>document.querySelector('#lab-pour').textContent==='自动倒入');
     assert.match(await text('#lab-target-reading'),/整批 120 mL.*用量相符/);
     assert.ok(await page.evaluate(()=>{
       const y=s=>document.querySelector(s).getBoundingClientRect();
       return y('#lab-canvas').top>=y('.topbar').bottom&&y('#lab-target-reading').bottom<y('#navigation').top;
     }));
   }
   assert.match(await text('#lab-volume'),/每杯 90.*360 mL/);
   await action('gentle');await save('batch');await action('score');
   assert.equal(await text('.lab-score-ring strong'),'100');
   assert.match(await text('.method-review'),/✓ 先冰后酒/);
   await action('save-practice');await action('practice-history');
   await click('[data-action="open-practice-review"]');
   assert.match(await text('#ui-content'),/整批均分 4 杯/);
   assert.match(await text('#ui-content'),/操作核对/);
   await click('[data-action="close-ui"]');
 });
 await verify('桌面与窄屏都能同时看到杯子和倒酒控件',async()=>{
   await nav('lab');await action('reset');
   for(const [width,height] of [[320,700],[390,844],[1366,768]]){
     await page.setViewportSize({width,height});
     await click('[data-lab-category="base"]');await click('[data-lab-material="gin"]');
     const metrics=await page.evaluate(()=>['#lab-canvas','#lab-pour','#lab-target-reading','.topbar','#navigation'].map(s=>{
       const b=document.querySelector(s).getBoundingClientRect();return [b.top,b.bottom];
     }));
     assert.ok(metrics[0][0]>=metrics[3][1]-1&&metrics[1][1]<(width>720?height:metrics[4][0]),JSON.stringify(metrics));
     await save('workbench-'+width);
   }
 });
 await verify('切换酒谱与选材，桌面酒谱按配方展示同款杯型',async()=>{
   await nav('library');await save('library');
   const shape=await page.locator('.card-open[data-open="bellini"] .glass-portrait').getAttribute('data-shape');
   assert.equal(shape,'flute');await nav('mix');await save('desktop');
 });
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Browser checks:',passed.length);
}catch(error){
 await save('failure');throw error;
}finally{await browser.close();}
