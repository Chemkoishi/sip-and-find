import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import recipes from '../web/data/recipes.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({locale:'zh-CN',viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
const page=await context.newPage();
const external=[],errors=[],passed=[];
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());return route.abort();
});
page.on('pageerror',error=>errors.push(error.message));
const get=selector=>page.locator(selector).first();
const tap=selector=>get(selector).tap();
const action=key=>tap(`[data-lab-action="${key}"]`);
const target=get('#lab-practice-target');

async function verify(name,check){await check();passed.push(name);console.log('PASS '+name);}

async function pour(category,id,amount){
  await tap(`[data-lab-category="${category}"]`);
  await tap(`[data-lab-material="${id}"]`);
  await get('#lab-unit').selectOption('ml');
  await get('#lab-quantity').fill(String(amount));
  await tap('#lab-pour');
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
}

await mkdir('test-output',{recursive:true});
try{
  await page.goto(origin+'/');
  await tap('#navigation [data-view="lab"]');
  await target.waitFor();

  await verify('可指定目标，错误的配料也按目标回报缺料与多料',async()=>{
    assert.equal(await target.inputValue(),'');
    await target.selectOption('negroni');
    await tap('#lab-practice-reference summary');
    assert.match(await get('#lab-practice-amounts').innerText(),/30 ml/i);
    await pour('base','vodka',30);
    await action('score');
    assert.equal(await get('#lab-results h3').innerText(),'尼格罗尼');
    assert.equal(await get('.lab-score-ring strong').innerText(),'0');
    assert.equal(await page.locator('.lab-difference .lab-check').filter({hasText:'缺少'}).count(),3);
    assert.match(await get('.lab-difference').innerText(),/多加/);
    await action('offer-practice');
    assert.notEqual(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-volume').innerText(),'30 mL');
  });

  await verify('配方详情直达实验台并以实际倒入量给出对应的评分',async()=>{
    await tap('#navigation [data-view="library"]');
    await get('#recipe-search').fill('Negroni');
    await tap('#result-list [data-open="negroni"]');
    await tap('#detail-dialog [data-action="lab-practice"]');
    await target.waitFor();
    assert.equal(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-volume').innerText(),'30 mL');
    await action('reset');
    await pour('base','gin',30);await pour('liqueur','campari',30);await pour('other','sweet-vermouth',30);
    await action('score');
    assert.equal(await get('.lab-score-ring strong').innerText(),'100');
    assert.equal(await get('#lab-results .lab-result-kicker').innerText(),'练习结果');
  });

  await verify('可从酒谱选择同名的指定版本，320 像素下可操作练习单',async()=>{
    const version=recipes.find(recipe=>recipe.familyId==='margarita'&&recipe.source.id==='published');
    assert.ok(version);
    await tap('#navigation [data-view="library"]');
    await get('#recipe-search').fill('Margarita');
    await tap('#result-list [data-open="margarita"]');
    await get('#detail-version').selectOption(version.id);
    await tap('#detail-dialog [data-action="lab-practice"]');
    await target.waitFor();
    assert.equal(await target.inputValue(),version.id);
    await page.setViewportSize({width:320,height:740});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await page.screenshot({path:'test-output/lab-practice-mobile.png'});
    await target.selectOption('');
    assert.equal(await get('#lab-score-label').innerText(),'对照常见配方');
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
  });
  await writeFile('test-output/lab-practice-browser-results.json',JSON.stringify({passed,failed:0},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-practice-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{await browser.close();}
