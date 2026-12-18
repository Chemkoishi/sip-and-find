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
const modeButton=mode=>get(`[data-lab-workspace="${mode}"]`);

async function verify(name,check){await check();passed.push(name);console.log('PASS '+name);}

async function switchMode(mode){
  await modeButton(mode).tap();
  await get('#lab-workspace #lab-canvas').waitFor();
  assert.equal(await modeButton(mode).getAttribute('aria-pressed'),'true');
}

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
  await get('#lab-workspace #lab-canvas').waitFor();

  await verify('挑战默认可自由调制和匹配，练习从自己的空杯开始',async()=>{
    assert.equal(await modeButton('challenge').getAttribute('aria-pressed'),'true');
    assert.equal(await target.count(),0);
    assert.equal(await get('#lab-target-meter').count(),0);
    await get('#lab-glass').selectOption('rocks');
    await pour('base','gin',30);await pour('liqueur','campari',30);await pour('other','sweet-vermouth',30);
    await action('score');
    assert.equal(await get('#lab-results .lab-result-kicker').innerText(),'最接近的配方');
    assert.equal(await get('.lab-score-ring strong').innerText(),'100');
    assert.equal(await get('[data-lab-action="save-practice"]').count(),0);
    await switchMode('practice');
    assert.equal(await get('#lab-volume').innerText(),'0 mL');
    assert.equal(await target.inputValue(),'');
    assert.equal(await get('[data-lab-action="score"]').isDisabled(),true);
  });

  await verify('可指定目标，错误的配料也按目标回报缺料与多料',async()=>{
    assert.equal(await target.inputValue(),'');
    await target.selectOption('negroni');
    await tap('#lab-practice-reference summary');
    assert.match(await get('#lab-practice-amounts').innerText(),/30 ml/i);
    assert.match(await get('#lab-practice-glass').innerText(),/古典杯/);
    await pour('base','vodka',30);
    await action('score');
    assert.equal(await get('#lab-results h3').innerText(),'尼格罗尼');
    assert.equal(await get('.lab-score-ring strong').innerText(),'0');
    assert.equal(await page.locator('.lab-difference .lab-check').filter({hasText:'缺少'}).count(),3);
    assert.match(await get('.lab-difference').innerText(),/多加/);

    await switchMode('challenge');
    assert.equal(await get('#lab-volume').innerText(),'90 mL');
    assert.equal(await get('.lab-score-ring strong').innerText(),'100');
    await switchMode('practice');
    assert.equal(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-volume').innerText(),'30 mL');
    assert.equal(await get('.lab-score-ring strong').innerText(),'0');
    await action('offer-practice');
    assert.notEqual(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-volume').innerText(),'30 mL');
  });

  await verify('配方详情直达实验台并以实际倒入量给出对应的评分',async()=>{
    await switchMode('challenge');
    await tap('#navigation [data-view="library"]');
    await get('#recipe-search').fill('Negroni');
    await tap('#result-list [data-open="negroni"]');
    await tap('#detail-dialog [data-action="lab-practice"]');
    await target.waitFor();
    assert.equal(await modeButton('practice').getAttribute('aria-pressed'),'true');
    assert.equal(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-volume').innerText(),'30 mL');
    await action('reset');
    await get('#lab-glass').selectOption('rocks');
    await pour('base','gin',30);await pour('liqueur','campari',30);await pour('other','sweet-vermouth',30);
    await action('score');
    assert.equal(await get('.lab-score-ring strong').innerText(),'75');
    assert.match(await get('.method-review').innerText(),/缺少调制用冰/);
    await action('reset');await action('ice');
    await pour('base','gin',30);await pour('liqueur','campari',30);await pour('other','sweet-vermouth',30);
    await action('gentle');await action('score');
    assert.equal(await get('.lab-score-ring strong').innerText(),'100');
    assert.equal(await get('#lab-results .lab-result-kicker').innerText(),'练习结果');
  });

  await verify('调整份数与长按倒入时，实时差额和实倒量相互核对',async()=>{
    await get('#lab-practice-scale').selectOption('2');
    assert.equal(await get('#lab-volume').innerText(),'90 mL');
    assert.equal(await get('#lab-results').isVisible(),false);
    const reading=get('#lab-target-reading');
    await tap('[data-lab-category="base"]');
    await tap('[data-lab-material="gin"]');
    assert.match(await reading.innerText(),/目标 60 mL · 还差 30 mL/);
    await tap('[data-lab-mode="hold"]');
    const hold=get('#lab-hold');
    await hold.scrollIntoViewIfNeeded();
    const box=await hold.boundingBox();
    const finger={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
    const cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
    await page.waitForFunction(()=>{
      const progress=document.querySelector('#lab-target-progress');
      return progress.value>50&&progress.value<100;
    });
    assert.equal(await hold.getAttribute('aria-pressed'),'true');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.waitForFunction(()=>document.querySelector('#lab-hold').getAttribute('aria-pressed')==='false');
    assert.ok(parseFloat(await get('#lab-volume').innerText())>90);
    await tap('[data-lab-mode="fixed"]');
    await action('reset');
    await pour('base','gin',60);await pour('liqueur','campari',60);await pour('other','sweet-vermouth',60);
    assert.equal(await get('#lab-volume').innerText(),'180 mL');
    assert.match(await reading.innerText(),/目标 60 mL · 用量相符/);
    await action('score');
    assert.equal(await get('.lab-score-ring strong').innerText(),'75');
    assert.match(await get('#lab-results').innerText(),/练习 2 份/);
  });

  await verify('保存差额，本地复盘后从同目标重练并比较得分',async()=>{
    await action('undo');
    await action('score');
    assert.match(await get('#lab-results .notice').innerText(),/先调整.*缺少/s);
    const previous=Number(await get('.lab-score-ring strong').innerText());
    assert.ok(previous<100);
    await action('save-practice');
    assert.equal(await get('[data-lab-action="save-practice"]').isDisabled(),true);
    await action('practice-history');
    await tap('[data-action="open-practice-review"]');
    assert.match(await get('#ui-content').innerText(),/60 mL/);
    assert.match(await get('#ui-content').innerText(),/缺少/);
    assert.match(await get('#ui-content .lab-glass-assessment').innerText(),/古典杯/);
    await tap('[data-action="retry-practice"]');
    await tap('[data-action="confirm-retry-practice"]');
    await target.waitFor();
    assert.equal(await target.inputValue(),'negroni');
    assert.equal(await get('#lab-practice-scale').inputValue(),'2');
    assert.equal(await get('#lab-volume').innerText(),'0 mL');
    await switchMode('challenge');
    assert.equal(await get('#lab-volume').innerText(),'90 mL');
    await switchMode('practice');
    assert.equal(await get('#lab-volume').innerText(),'0 mL');
    assert.equal(await get('#lab-practice-scale').inputValue(),'2');
    await pour('base','gin',60);await pour('liqueur','campari',60);await pour('other','sweet-vermouth',60);
    await action('score');
    assert.equal(await get('.lab-score-ring strong').innerText(),'75');
    assert.match(await get('.lab-review-compare').innerText(),new RegExp(`同目标上次.*${previous} 分.*\\+${75-previous} 分`,'s'));
    await page.screenshot({path:'test-output/lab-practice-review-mobile.png'});
    await action('save-practice');
    await page.reload();
    await tap('#navigation [data-view="mine"]');
    await tap('#mine-menu [data-view="history"]');
    await tap('[data-action="history-practice"]');
    assert.equal(await page.locator('[data-action="open-practice-review"]').count(),2);
  });

  await verify('可从酒谱选择同名的指定版本，320 像素下可操作练习单',async()=>{
    const version=recipes.find(recipe=>recipe.familyId==='margarita'&&recipe.source.id==='published');
    assert.ok(version);
    await tap('#navigation [data-view="library"]');
    await get('#recipe-search').fill('Margarita');
    await tap('#result-list [data-open="margarita"]');
    await tap('.series-panel summary');
    await get('#detail-version').selectOption(version.id);
    await tap('#detail-dialog [data-action="lab-practice"]');
    await target.waitFor();
    assert.equal(await target.inputValue(),version.id);
    await page.setViewportSize({width:320,height:740});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    await page.screenshot({path:'test-output/lab-practice-mobile.png'});
    await target.selectOption('');
    assert.equal(await get('#lab-score-label').innerText(),'对照练习配方');
    assert.equal(await get('[data-lab-action="score"]').isDisabled(),true);
    await switchMode('challenge');
    assert.equal(await get('#lab-score-label').innerText(),'对照常见配方');
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
  });
  await writeFile('test-output/lab-practice-browser-results.json',JSON.stringify({passed,failed:0},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-practice-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{await browser.close();}
