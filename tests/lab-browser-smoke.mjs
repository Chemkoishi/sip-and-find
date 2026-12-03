import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {dragTool,enterTool} from './lab-tool-gestures.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:1440,height:1000},locale:'zh-CN'});
const page=await context.newPage();
const errors=[],external=[],passed=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());
  return route.abort();
});
await mkdir('test-output',{recursive:true});
const click=selector=>page.locator(selector).first().click();
const text=selector=>page.locator(selector).first().innerText();
const labAction=action=>click(`[data-lab-action="${action}"]`);
const openLab=async()=>{
  await click('#navigation [data-view="lab"]');
  await page.locator('#lab-canvas').waitFor();
};
const verify=async(name,fn)=>{await fn();passed.push(name);console.log('PASS '+name);};
const pour=async(category,id,amount,unit='ml')=>{
  await click(`[data-lab-category="${category}"]`);
  await click(`[data-lab-material="${id}"]`);
  await page.locator('#lab-unit').selectOption(unit);
  await page.locator('#lab-quantity').fill(String(amount));
  await click('#lab-pour');
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent!=='停止倒入');
};

try{
  await page.goto(origin+'/');
  await openLab();
  await verify('独立调酒台按规格搜索品牌，空杯时禁止提交评分',async()=>{
    assert.equal(await page.locator('[data-lab-action="score"]').isDisabled(),true);
    await page.locator('#lab-search').fill('Goslings');
    assert.equal(await text('[data-lab-material="rum-dark"]'),'黑朗姆酒');
    assert.equal(await page.locator('[data-lab-material="extra-goslings-rum"]').count(),0);
    await page.locator('#lab-search').fill('');
    const size=await page.locator('#lab-canvas').evaluate(canvas=>canvas.width*canvas.height*4);
    assert.ok(size<=650_000);
  });
  await verify('定量倒料、加冰、搅拌和摇和驱动动画，并在静止后停止',async()=>{
    await pour('base','gin',30);
    await pour('liqueur','campari',30);
    await pour('other','sweet-vermouth',30);
    assert.match(await text('#lab-volume'),/^90 mL$/);
    assert.match(await text('#lab-pours'),/30 mL/);
    await labAction('ice');
    assert.match(await text('#lab-pours'),/方冰\s*1 块/);
    const before=await page.locator('#lab-canvas').evaluate(canvas=>canvas.toDataURL());
    await enterTool(page,'stir');
    assert.equal(await page.locator('#lab-canvas').getAttribute('data-mixing'),'idle');
    await dragTool(page,'stir');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='active');
    await page.waitForFunction(initial=>document.querySelector('#lab-canvas')?.toDataURL()!==initial,before);
    await enterTool(page,'shake');
    await dragTool(page,'shake');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='idle',null,{timeout:6000});
    assert.match(await text('#lab-volume'),/^90 mL$/);
    await page.screenshot({path:'test-output/v4.2-lab-desktop.png',fullPage:true});
  });
  await verify('自动识别尼格罗尼，正确杯型保留总分，偏离参考扣五分',async()=>{
    await labAction('score');
    await page.locator('#lab-results [data-open="negroni"]').waitFor();
    assert.equal(await page.locator('#lab-canvas').getAttribute('data-tool'),'cup');
    assert.equal(await text('#lab-results .lab-score-ring strong'),'95');
    assert.match(await text('.lab-glass-assessment'),/高球杯[\s\S]*古典杯[\s\S]*扣 5 分/);
    await page.locator('#lab-glass').selectOption('rocks');
    assert.equal(await page.locator('#lab-results').isVisible(),false);
    await labAction('score');
    await page.locator('#lab-results [data-open="negroni"]').waitFor();
    assert.equal(await text('#lab-results .lab-score-ring strong'),'100');
    assert.match(await text('.lab-glass-assessment'),/杯型相符/);
    assert.match(await text('.lab-difference'),/用量相符/);
    assert.equal(await page.locator('#lab-results [data-open="negroni"]').count(),1);
    await click('#lab-results [data-open="negroni"]');
    assert.match(await text('#detail-title'),/尼格罗尼/);
    await click('#detail-dialog [data-action="close-detail"]');
    await page.screenshot({path:'test-output/v4.2-lab-score.png',fullPage:true});
  });
  await verify('杯容量限制保留现有内容，可立即撤销与重评',async()=>{
    await pour('base','gin',250);
    assert.match(await text('#lab-status'),/超过杯容量/);
    assert.match(await text('#lab-volume'),/^90 mL$/);
    await pour('base','gin',25);
    assert.match(await text('#lab-volume'),/^115 mL$/);
    assert.equal(await page.locator('#lab-results').isVisible(),false);
    await labAction('undo');
    assert.match(await text('#lab-volume'),/^90 mL$/);
    await labAction('score');
    assert.match(await text('#lab-results .lab-score-ring'),/100/);
  });
  await verify('离开页面时释放画布，回到游戏仍可继续本杯',async()=>{
    const canvas=await page.locator('#lab-canvas').elementHandle();
    await click('#navigation [data-view="library"]');
    assert.equal(await canvas.evaluate(node=>node.isConnected),false);
    assert.equal(await canvas.evaluate(node=>node.width),0);
    await openLab();
    assert.match(await text('#lab-volume'),/^90 mL$/);
    assert.match(await text('#lab-results .lab-score-ring'),/100/);
  });
  await verify('390 与 320 像素布局、清空和减弱动效模式可操作',async()=>{
    for(const width of [390,320]){
      await page.setViewportSize({width,height:844});
      await page.locator('#lab-canvas').scrollIntoViewIfNeeded();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      assert.ok(await page.locator('#lab-pour').evaluate(button=>button.getBoundingClientRect().height)>=42);
      if(width===390)await page.screenshot({path:'test-output/v4.2-lab-mobile.png',fullPage:true});
    }
    await page.setViewportSize({width:390,height:844});
    await pour('base','gin',10);
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='active');
    assert.ok(await page.locator('#lab-canvas').evaluate(canvas=>{
      const bounds=canvas.getBoundingClientRect();
      return bounds.top>=0&&bounds.bottom<=innerHeight;
    }));
    await page.emulateMedia({reducedMotion:'reduce'});
    await click('#navigation [data-view="library"]');
    await openLab();
    await labAction('reset');
    assert.equal(await page.locator('[data-lab-action="score"]').isDisabled(),true);
    assert.match(await text('#lab-volume'),/^0 mL$/);
    await pour('base','gin',30);
    assert.equal(await page.locator('#lab-canvas').getAttribute('data-motion'),'idle');
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-browser-results.json',JSON.stringify({engine:browser.version(),passed,failed:0},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}
