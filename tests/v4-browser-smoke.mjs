// Real browser checks for the shared v4 interface. Run scripts/serve.mjs first.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const library=JSON.parse(await readFile('database/import-report.json','utf8'));
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:1440,height:960},locale:'zh-CN',acceptDownloads:true});
const page=await context.newPage();
const errors=[], external=[], passed=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());
  return route.abort();
});
const click=selector=>page.locator(selector).first().click();
const text=selector=>page.locator(selector).first().innerText();
const fill=(selector,value)=>page.locator(selector).fill(value);
const choose=(selector,value)=>page.locator(selector).selectOption(value);
const language=(scope,value)=>click(`[data-language-scope="${scope}"][data-recipe-language="${value}"]`);
const closeDetail=()=>click('#detail-dialog [data-action="close-detail"]');
await mkdir('test-output',{recursive:true});
const verify=async(name,fn)=>{await fn();passed.push(name);console.log('PASS '+name);};

try {
  await page.goto(origin+'/');
  await page.locator('#result-total').waitFor();
  await verify('白、金、黑朗姆分开显示，品牌搜索回到规格',async()=>{
    for(const id of ['rum-white','extra-gold-rum','rum-dark']){
      assert.equal(await page.locator(`#category-list [data-material="${id}"]`).isVisible(),true);
    }
    await fill('#material-search','Goslings');
    assert.equal(await text('#category-list [data-material="rum-dark"]'),'黑朗姆酒');
    assert.equal(await page.locator('#category-list [data-material="extra-goslings-rum"]').count(),0);
    await fill('#material-search','Bombay Sapphire');
    assert.equal(await text('#category-list [data-material="gin-london-dry"]'),'伦敦干金酒');
    await click('#category-list [data-material="gin-london-dry"]');
    assert.match(await text('#selection-summary'),/伦敦干金酒/);
    await click('#ingredients [data-action="clear"]');
    await fill('#material-search','');
  });
  await verify('严格匹配中白朗姆不会命中黑朗姆配方',async()=>{
    for(const [query,id] of [['白朗姆','rum-white'],['姜汁啤酒','ginger-beer'],['冰块','ice']]){
      await fill('#material-search',query);
      await click(`#category-list [data-material="${id}"]`);
    }
    if(!(await page.locator('.filter-drawer').evaluate(detail=>detail.open)))await click('.filter-drawer summary');
    await choose('#source-filter','iba');
    await fill('#recipe-search','Stormy');
    await click('[data-mode="strict"]');
    assert.equal(await page.locator('.card-open[data-open="dark-n-stormy"]').count(),0);
    await fill('#material-search','白朗姆');
    await click('#category-list [data-material="rum-white"]');
    await fill('#material-search','高斯林');
    await click('#category-list [data-material="rum-dark"]');
    await click('.card-open[data-open="dark-n-stormy"]');
    assert.match(await text('.ingredients-table'),/黑朗姆酒[\s\S]*Goslings/);
    await closeDetail();
    await click('#ingredients [data-action="clear"]');
    await fill('#material-search','');
  });
  await verify('按君度找到三秒橙酒，严格匹配保留配方品牌',async()=>{
    for (const [query,id] of [
      ['柠檬伏特加','vodka-citron'],['君度','orange-triple-sec'],['青柠汁','lime-juice'],
      ['蔓越莓果汁饮料','cranberry-cocktail'],['冰块','ice']
    ]){
      await fill('#material-search',query);
      await click(`#category-list [data-material="${id}"]`);
    }
    await fill('#material-search','');
    if(!(await page.locator('.filter-drawer').evaluate(detail=>detail.open)))await click('.filter-drawer summary');
    await choose('#source-filter','published');
    await fill('#recipe-search','Cosmopolitan');
    await click('[data-mode="strict"]');
    assert.match(await text('#result-list'),/按规格齐全/);
    await click('.card-open[data-open="pub-cosmopolitan"]');
    assert.match(await text('.ingredients-table'),/柠檬伏特加/);
    assert.match(await text('.ingredients-table'),/君度/);
    assert.match(await text('.ingredients-table'),/三秒橙酒[\s\S]*君度[\s\S]*规格符合/);
    await page.screenshot({path:'test-output/v4-stock-match.png'});
  });
  await verify('详情与跟做中即时切换标题和步骤，已完成进度保留',async()=>{
    assert.match(await text('#detail-title'),/大都会/);
    assert.match(await text('#recipe-step-text'),/摇和/);
    await language('detail','original');
    assert.equal(await text('#detail-title'),'Cosmopolitan');
    assert.match(await text('#recipe-step-text'),/shaker/);
    await language('detail','both');
    assert.match(await text('#recipe-step-text'),/摇和[\s\S]*shaker/);
    await page.locator('#recipe-steps-heading').scrollIntoViewIfNeeded();
    await page.screenshot({path:'test-output/v4-bilingual-steps.png'});
    await click('#detail-dialog [data-action="practice"]');
    await page.locator('#step-done').check();
    await language('practice','original');
    assert.match(await text('.practice-step'),/shaker/);
    assert.match(await text('.practice-progress'),/已完成 1 步/);
    await language('practice','zh');
    assert.match(await text('.practice-step'),/摇和/);
    await click('#practice-dialog [data-action="close-practice"]');
    await closeDetail();
    assert.match(await text('#selection-summary'),/已选 5 项/);
  });
  await verify('经典系列筛选、变体切换与两到四份对比可用',async()=>{
    await click('[data-view="library"]');
    if (!(await page.locator('.filter-drawer').evaluate(detail=>detail.open)))await click('.filter-drawer summary');
    await choose('#series-filter','margarita');
    assert.match(await text('#result-list'),/玛格丽特/);
    await click('.card-open[data-open="margarita"]');
    await click('.series-panel summary');
    assert.match(await text('.related-versions'),/汤米玛格丽特/);
    await click('[data-action="compare-series"]');
    assert.match(await text('.compare-table'),/汤米玛格丽特/);
    await click('.comparison-choices summary');
    const checkbox=page.locator('[data-compare-id="pub-margarita"]');
    await checkbox.check();
    assert.equal(await page.locator('.compare-table thead th').count(),5);
    await click('#ui-dialog [data-action="close-ui"]');
    await click('.related-versions [data-open="tommys-margarita"]');
    assert.match(await text('#detail-title'),/汤米玛格丽特/);
    await closeDetail();
  });
  await verify('320 / 390 像素手机布局、资料导出与断网资源检查',async()=>{
    for (const width of [390,320]){
      await page.setViewportSize({width,height:844});
      await click('[data-view="mix"]');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      await click('[data-view="library"]');
      await click('.card-open');
      await language('detail','both');
      const viewport=await page.locator('#detail-dialog').evaluate(dialog=>({
        width:dialog.clientWidth,scroll:dialog.scrollWidth,button:dialog.querySelector('.recipe-language button').getBoundingClientRect().height
      }));
      assert.ok(viewport.scroll<=viewport.width+1);
      assert.ok(viewport.button>=44);
      if(width===390)await page.screenshot({path:'test-output/v4-mobile-detail.png'});
      await closeDetail();
    }
    await page.setViewportSize({width:1440,height:960});
    const download=page.waitForEvent('download');
    await click('[data-action="export"]');
    const saved=await download;
    assert.match(saved.suggestedFilename(),/微醺手册-个人备份/);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/v4-browser-results.json',JSON.stringify({engine:browser.version(),passed,failed:0,recipeVersions:library.recipeCount},null,2)+'\n');
} catch (error) {
  await page.screenshot({path:'test-output/v4-browser-failure.png'}).catch(()=>{});
  throw error;
} finally {
  await browser.close();
}
