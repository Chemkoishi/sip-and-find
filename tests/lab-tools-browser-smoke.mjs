import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {enterTool,sceneCoordinates} from './lab-tool-gestures.mjs';
import {VESSEL_FRAME} from '../web/lab/glass-view.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:'zh-CN'});
const page=await context.newPage();
const cdp=await context.newCDPSession(page);
const canvas=page.locator('#lab-canvas');
const action=key=>page.locator(`[data-lab-action="${key}"]`).click();
const passed=[],errors=[],external=[];
page.on('pageerror',error=>errors.push(error.message));
await context.route('**/*',route=>{
  if(route.request().url().startsWith(origin+'/'))return route.continue();
  external.push(route.request().url());return route.abort();
});

async function verify(name,check){await check();passed.push(name);console.log('PASS '+name);}

async function touchAt(type,point){
  const touchPoints=point?[{x:point[0],y:point[1],id:1}]:[];
  await cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
}

function raisedLiquidPixels({frame,baseline=null}){
  const node=document.querySelector('#lab-canvas');
  const x=Math.round(node.width*frame.x/360+93*frame.scale);
  const y=Math.round(node.height*frame.y/252+65*frame.scale);
  const pixels=node.getContext('2d').getImageData(x,y,292*frame.scale,90*frame.scale).data;
  let liquidPixels=0;
  for(let i=0;i<pixels.length;i+=4){
    if(pixels[i+3]>70&&pixels[i]-pixels[i+1]>27&&pixels[i]-pixels[i+2]>27)liquidPixels++;
  }
  return baseline===null?liquidPixels:liquidPixels>baseline+28;
}

async function pour(category,material){
  await page.locator(`[data-lab-category="${category}"]`).click();
  await page.locator(`[data-lab-material="${material}"]`).click();
  await page.locator('#lab-quantity').fill('30');
  await page.locator('#lab-pour').click();
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
}

await mkdir('test-output',{recursive:true});
try{
  await page.goto(origin+'/');
  await page.locator('#navigation [data-view="lab"]').click();
  await pour('base','gin');await pour('liqueur','campari');await pour('other','sweet-vermouth');
  const ledger=await page.locator('#lab-pours').innerText();

  await verify('选择搅拌棒会在原杯和搅拌杯之间倒液，选择本身不改变液层',async()=>{
    const layers=await canvas.getAttribute('data-layers');
    assert.ok(Number(layers)>1);
    await action('stir');
    assert.equal(await canvas.getAttribute('data-transfer'),'cup-stir');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.tool==='stir');
    assert.equal(await canvas.getAttribute('data-mixing'),'idle');
    assert.equal(await canvas.getAttribute('data-layers'),layers);
    assert.equal(await page.locator('#lab-pours').innerText(),ledger);
    await page.screenshot({path:'test-output/lab-tool-stir.png'});
  });

  await verify('触屏从搅拌棒拖出工具区仍是搅拌，背景经过工具仍然转视角',async()=>{
    const point=await sceneCoordinates(page);
    await touchAt('touchStart',point(14,120));
    assert.equal(await canvas.getAttribute('data-drag-action'),'view');
    await touchAt('touchMove',point(189,36));
    await touchAt('touchEnd');
    assert.ok(Number(await canvas.getAttribute('data-view-angle'))>0);
    assert.equal(await canvas.getAttribute('data-mixing'),'idle');
    await page.locator('[data-lab-camera="bar"]').click();

    const stirPoint=await sceneCoordinates(page);
    await touchAt('touchStart',stirPoint(180,41));
    assert.equal(await canvas.getAttribute('data-drag-action'),'stir');
    for(const next of [[214,37],[250,26],[210,15],[180,10],[147,15],[135,27],[149,37],[180,42]]){
      await touchAt('touchMove',stirPoint(...next));
      await page.waitForTimeout(35);
    }
    await touchAt('touchEnd');
    assert.equal(await canvas.getAttribute('data-view-angle'),'0');
    await page.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.layers==='1');
    assert.equal(await page.locator('#lab-pours').innerText(),ledger);
  });

  await verify('触屏摇和时壶随手势移动，取消触摸会结束拖动并保留配料',async()=>{
    await enterTool(page,'shake');
    const point=await sceneCoordinates(page);
    const idle=await canvas.evaluate(node=>node.toDataURL());
    const baseline=await page.evaluate(raisedLiquidPixels,{frame:VESSEL_FRAME});
    await touchAt('touchStart',point(180,132));
    assert.equal(await canvas.getAttribute('data-drag-action'),'shake');
    for(const next of [[182,103],[180,64],[205,184],[162,65],[202,183]]){
      await touchAt('touchMove',point(...next));
      await page.waitForTimeout(64);
    }
    await page.waitForFunction(raisedLiquidPixels,{frame:VESSEL_FRAME,baseline},{timeout:1800});
    await page.waitForFunction(original=>document.querySelector('#lab-canvas')?.toDataURL()!==original,idle);
    await page.screenshot({path:'test-output/lab-tool-shake.png'});
    await touchAt('touchMove',point(270,170));
    assert.equal(await canvas.getAttribute('data-drag-action'),'shake');
    assert.equal(await canvas.getAttribute('data-view-angle'),'0');
    await touchAt('touchCancel');
    assert.equal(await canvas.getAttribute('data-dragging'),null);
    assert.equal(await page.locator('#lab-pours').innerText(),ledger);
  });

  await verify('倒回原杯保留毫升数，移动端可以用真实用量评出尼格罗尼',async()=>{
    await enterTool(page,'cup');
    assert.equal(await page.locator('#lab-volume').innerText(),'90 mL');
    await page.locator('#lab-glass').selectOption('rocks');
    await action('score');
    await page.locator('#lab-results [data-open="negroni"]').waitFor();
    assert.match(await page.locator('#lab-results .lab-score-ring').innerText(),/100/);
    await page.setViewportSize({width:320,height:730});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-tools-browser-results.json',JSON.stringify({passed,failed:0,verifiedTouchEvents:true},null,2)+'\n');
}catch(error){
  await page.screenshot({path:'test-output/lab-tools-browser-failure.png'}).catch(()=>{});
  throw error;
}finally{
  await browser.close();
}
