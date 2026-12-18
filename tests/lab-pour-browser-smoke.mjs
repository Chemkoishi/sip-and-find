import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {dragTool,enterTool} from './lab-tool-gestures.mjs';
import {GlassProjection,boundedView,VESSEL_FRAME} from '../web/lab/glass-view.mjs';
import {STAGE,glassById,glassRadius,liquidLevel,toolGlasses,volumeAtLevel} from '../web/lab/glass-shapes.mjs';
import {liquidCapacity} from '../web/lab/liquid-volume.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const passed=[],errors=[],external=[];
const get=(page,selector)=>page.locator(selector).first();
const click=(page,selector)=>get(page,selector).click();
const ml=async(page,selector='#lab-poured-ml')=>parseFloat(await get(page,selector).innerText());
const verify=async(name,run)=>{await run();passed.push(name);console.log('PASS '+name);};
const openLab=async page=>{
  await click(page,'#navigation [data-view="lab"]');
  await page.locator('#lab-canvas').waitFor();
};
async function setup(options){
  const context=await browser.newContext({locale:'zh-CN',...options});
  await context.route('**/*',route=>{
    if(route.request().url().startsWith(origin+'/'))return route.continue();
    external.push(route.request().url());return route.abort();
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/');await openLab(page);
  return {page,context};
}
async function choose(page,category,id){
  await click(page,`[data-lab-category="${category}"]`);
  const target=`[data-lab-material="${id}"]`;
  if(!await page.locator(target).count())await get(page,'#lab-search').fill(id.replaceAll('-',' '));
  await click(page,target);
}
async function fixed(page,category,id,quantity){
  await click(page,'[data-lab-mode="fixed"]');
  await choose(page,category,id);
  await get(page,'#lab-quantity').fill(String(quantity));
  await click(page,'#lab-pour');
  await page.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
}
async function holdAt(page,cdp){
  const control=get(page,'#lab-hold');
  await control.scrollIntoViewIfNeeded();
  const box=await control.boundingBox();
  assert.ok(box&&box.height>=48);
  const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await page.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='true');
  return point;
}
function colorDifference({sample:[x,top,bottom],frame}){
  const canvas=document.querySelector('#lab-canvas');
  const ctx=canvas.getContext('2d');
  const hue=(x,y)=>{
    const left=Math.round((frame.x+x*frame.scale)/360*canvas.width)-4;
    const top=Math.round((frame.y+y*frame.scale)/252*canvas.height)-2;
    const rgba=ctx.getImageData(left,top,8,4).data;
    let green=0,all=0;
    for(let i=0;i<rgba.length;i+=4){
      green+=rgba[i+1];all+=rgba[i]+rgba[i+1]+rgba[i+2];
    }
    return green/all;
  };
  return Math.abs(hue(x,top)-hue(x,bottom));
}

function layerSample(glass){
  const view=new GlassProjection(glass,boundedView());
  const x=STAGE.center-20;
  const levels=[72.5,22.5].map(ml=>{
    const y=liquidLevel(glass,ml),radius=glassRadius(glass,y);
    const front=Math.sqrt(radius*radius-(x-STAGE.center)**2);
    return view.height(y,front);
  });
  return {sample:[x,...levels],frame:VESSEL_FRAME};
}

await mkdir('test-output',{recursive:true});
try{
  const {page:desktop}=await setup({viewport:{width:1440,height:1000}});
  await verify('输入定量后自动倒完，读数与配料明细一致',async()=>{
    await choose(desktop,'base','gin');
    await get(desktop,'#lab-quantity').fill('41.25');
    await click(desktop,'#lab-pour');
    await desktop.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='停止倒入'&&
      parseFloat(document.querySelector('#lab-poured-ml').textContent)>0);
    const mid=await ml(desktop);
    assert.ok(mid<41.25);
    assert.equal(await get(desktop,'[data-lab-action="score"]').isDisabled(),true);
    await desktop.waitForFunction(()=>document.querySelector('#lab-pour')?.textContent==='自动倒入');
    assert.equal(await ml(desktop),41.25);
    assert.equal(await ml(desktop,'#lab-volume'),41.25);
    assert.match(await get(desktop,'#lab-pours').innerText(),/41\.25 mL/);
  });
  await verify('尖底杯的少量倒入和 1 比 2 加量按体积显示，换杯后液量一致',async()=>{
    await desktop.emulateMedia({reducedMotion:'reduce'});
    await click(desktop,'[data-lab-action="reset"]');
    const selector=get(desktop,'#lab-glass'),canvas=get(desktop,'#lab-canvas');
    const martini=glassById('martini'),collins=glassById('collins');
    const level=async()=>Number(await canvas.getAttribute('data-liquid-level'));
    const checkVolume=async(glass,expected)=>{
      const measured=volumeAtLevel(glass,await level());
      assert.ok(Math.abs(measured-expected)<0.025,`${glass.id}: ${measured} mL vs ${expected} mL`);
      assert.equal(await ml(desktop,'#lab-volume'),expected);
      return measured;
    };
    await selector.selectOption(martini.id);
    await fixed(desktop,'base','bourbon',0.35);
    await checkVolume(martini,0.35);
    await fixed(desktop,'base','bourbon',29.65);
    const small=await checkVolume(martini,30);
    const smallHeight=martini.floor-await level();
    await get(desktop,'.lab-station').screenshot({path:'test-output/lab-liquid-proportion-30ml.png'});
    await fixed(desktop,'base','bourbon',30);
    const large=await checkVolume(martini,60);
    assert.ok(Math.abs(large/small-2)<0.003);
    assert.ok(martini.floor-await level()<smallHeight*1.45);
    assert.equal(await canvas.getAttribute('data-layers'),'1');
    await get(desktop,'.lab-station').screenshot({path:'test-output/lab-liquid-proportion-60ml.png'});
    await selector.selectOption(collins.id);
    await checkVolume(collins,60);
    await selector.selectOption(glassById().id);
    await desktop.emulateMedia({reducedMotion:'no-preference'});
  });
  await verify('杯中不同颜色确实分层，搅拌时像素颜色逐步收敛',async()=>{
    await click(desktop,'[data-lab-action="reset"]');
    await fixed(desktop,'juice','orange-juice',55);
    await fixed(desktop,'other','grenadine',45);
    await desktop.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.motion==='idle');
    const canvas=get(desktop,'#lab-canvas');
    assert.equal(await canvas.getAttribute('data-layers'),'2');
    const before=await desktop.evaluate(colorDifference,layerSample(glassById()));
    assert.ok(before>0.04,`Layers are not visually distinct: ${before}`);
    await desktop.screenshot({path:'test-output/v4.3-layers.png',fullPage:true});
    await enterTool(desktop,'stir');
    const sample=layerSample(toolGlasses.stir);
    const toolBefore=await desktop.evaluate(colorDifference,sample);
    assert.ok(toolBefore>0.035,`The liquid arrived in separate layers: ${toolBefore}`);
    // Mixing starts partway through the drag. Sampling from mouse-up
    // can miss the transition entirely on a slow or busy renderer.
    const sampleDuringMix=async()=>{
      await desktop.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.mixing==='active');
      await desktop.waitForTimeout(750);
      assert.equal(await canvas.getAttribute('data-mixing'),'active');
      assert.equal(await canvas.getAttribute('data-layers'),'2');
      return desktop.evaluate(colorDifference,sample);
    };
    const [middle]=await Promise.all([sampleDuringMix(),dragTool(desktop,'stir')]);
    assert.ok(middle>0.008&&middle<toolBefore,`Expected a visible intermediate blend: ${toolBefore} → ${middle}`);
    await desktop.waitForFunction(()=>document.querySelector('#lab-canvas')?.dataset.mixing==='idle');
    assert.equal(await canvas.getAttribute('data-layers'),'1');
    const after=await desktop.evaluate(colorDifference,sample);
    assert.ok(after<0.025&&after<middle,`Final blend is uneven: ${middle} → ${after}`);
    assert.equal(await ml(desktop,'#lab-volume'),100);
    await click(desktop,'#navigation [data-view="library"]');await openLab(desktop);
    assert.equal(await get(desktop,'#lab-canvas').getAttribute('data-layers'),'1');
  });
  const {page:phone,context:mobile}=await setup({
    viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true
  });
  const cdp=await mobile.newCDPSession(phone);
  let heldMl;
  await verify('手机真实触摸事件能持续计量，移到按钮外松手也会停止',async()=>{
    await click(phone,'[data-lab-mode="hold"]');
    await choose(phone,'base','gin');
    const point=await holdAt(phone,cdp);
    await phone.waitForFunction(()=>parseFloat(document.querySelector('#lab-poured-ml').textContent)>=7);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-90}]});
    assert.equal(await get(phone,'#lab-hold').getAttribute('aria-pressed'),'true');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await phone.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='false');
    heldMl=await ml(phone);
    assert.ok(heldMl>=7&&heldMl<30);
    assert.equal(await ml(phone,'#lab-volume'),heldMl);
    assert.ok((await get(phone,'#lab-pours').innerText()).includes(String(heldMl)+' mL'));
    await phone.waitForTimeout(260);
    assert.equal(await ml(phone),heldMl);
    await phone.screenshot({path:'test-output/v4.3-hold-mobile.png',fullPage:true});
  });
  await verify('评分使用触屏倒入的实际量，撤销按一次倒入处理',async()=>{
    await fixed(phone,'liqueur','campari',30);
    await fixed(phone,'other','sweet-vermouth',30);
    await click(phone,'[data-lab-action="score"]');
    const realRow=phone.locator('.lab-difference tbody tr').filter({hasText:String(heldMl)+' mL'}).first();
    assert.match(await realRow.innerText(),/用量偏少/);
    assert.match(await get(phone,'#lab-results').innerText(),/尼格罗尼/);
    await click(phone,'[data-lab-action="undo"]');
    assert.equal(await ml(phone,'#lab-volume'),Number((heldMl+30).toFixed(2)));
  });
  await verify('触摸取消、后台打断与杯满都停止计量并保留已倒量',async()=>{
    await click(phone,'[data-lab-action="reset"]');
    await click(phone,'[data-lab-mode="hold"]');
    await choose(phone,'other','tonic');
    await holdAt(phone,cdp);
    await phone.waitForFunction(()=>parseFloat(document.querySelector('#lab-poured-ml').textContent)>=4);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    await phone.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='false');
    const first=await ml(phone,'#lab-volume');
    assert.ok(first>=4);
    await holdAt(phone,cdp);
    await phone.waitForFunction(()=>parseFloat(document.querySelector('#lab-poured-ml').textContent)>=4);
    await phone.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await phone.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='false');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.ok(await ml(phone,'#lab-volume')>first);
    await click(phone,'[data-lab-action="reset"]');
    const capacity=glassById().capacity;
    await fixed(phone,'other','tonic',capacity-3);
    await click(phone,'[data-lab-mode="hold"]');
    await holdAt(phone,cdp);
    await phone.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='false');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    assert.equal(await ml(phone),3);
    assert.equal(await ml(phone,'#lab-volume'),capacity);
    assert.match(await get(phone,'#lab-status').innerText(),/杯满/);
  });
  await verify('同量窄杯液面更高，加冰后刻度升高并按剩余空间停倒',async()=>{
    await phone.emulateMedia({reducedMotion:'reduce'});
    await click(phone,'[data-lab-action="reset"]');
    const selector=get(phone,'#lab-glass'),canvas=get(phone,'#lab-canvas');
    const rocks=glassById('rocks'),collins=glassById('collins');
    const level=async()=>Number(await canvas.getAttribute('data-liquid-level'));
    await selector.selectOption(rocks.id);
    await fixed(phone,'other','water',60);
    const withoutIce=await level();
    assert.ok(Math.abs(withoutIce-liquidLevel(rocks,60))<0.025);
    await click(phone,'[data-lab-ice="cube"]');
    await click(phone,'[data-lab-action="ice"]');
    assert.equal(await ml(phone,'#lab-volume'),60);
    assert.ok(await level()<withoutIce-8);
    assert.ok(await ml(phone,'#lab-occupied-volume')>60);
    assert.ok(await ml(phone,'#lab-displaced-volume')>10);
    await get(phone,'.lab-station').screenshot({path:'test-output/lab-volume-ice-mobile.png'});
    const available=liquidCapacity(rocks,[{phase:'ice',iceShape:'cube',size:1}]);
    await fixed(phone,'other','water',Math.ceil(available-60)+5);
    assert.match(await get(phone,'#lab-status').innerText(),/冰块占用/);
    assert.equal(await ml(phone,'#lab-volume'),60);
    await click(phone,'[data-lab-action="undo"]');
    assert.equal(await level(),withoutIce);

    await selector.selectOption(collins.id);
    assert.ok(collins.floor-await level()>(rocks.floor-withoutIce)*1.2);
    assert.equal(await ml(phone,'#lab-volume'),60);
    await selector.selectOption(rocks.id);
    await click(phone,'[data-lab-action="ice"]');
    await fixed(phone,'other','water',Math.floor(available-60-3));
    await click(phone,'[data-lab-mode="hold"]');
    await holdAt(phone,cdp);
    await phone.waitForFunction(()=>document.querySelector('#lab-hold')?.getAttribute('aria-pressed')==='false');
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const poured=await ml(phone,'#lab-volume');
    assert.ok(poured<=available+0.005&&available-poured<0.02);
    assert.match(await get(phone,'#lab-status').innerText(),/杯满/);
  });
  await verify('320 像素触屏、画布与粒子上限验证',async()=>{
    await phone.setViewportSize({width:320,height:844});
    await get(phone,'#lab-hold').scrollIntoViewIfNeeded();
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    const canvas=get(phone,'#lab-canvas');
    const memory=await canvas.evaluate(node=>node.width*node.height*4);
    assert.ok(memory<=650_000);
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  });
  await writeFile('test-output/lab-pour-browser-results.json',JSON.stringify({
    engine:browser.version(),passed,failed:0,verifiedTouchEvents:true
  },null,2)+'\n');
}finally{
  await browser.close();
}
