// Serve the local web app before running the touch and desktop checks.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.SIP_PLAYWRIGHT_MODULE||'playwright');
const origin='http://127.0.0.1:4317';
const browser=await chromium.launch({executablePath:process.env.SIP_TEST_BROWSER||undefined,headless:true,args:['--disable-gpu']});
const context=await browser.newContext({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true,isMobile:true,reducedMotion:'no-preference'});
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

await mkdir('test-output',{recursive:true});
const verify=async(name,fn)=>{await fn();passed.push(name);console.log('PASS '+name);};

page.setDefaultTimeout(6000);
const nav=view=>click('button[data-view="'+view+'"]');
const action=key=>click('[data-lab-action="'+key+'"]');
const save=async name=>{
  await page.locator('#toast.show').waitFor({state:'hidden'});
  await page.waitForTimeout(300);
  await page.screenshot({path:'test-output/vessel-'+name+'.png'});
};


const canvas=page.locator('#lab-canvas');
const source=()=>canvas.getAttribute('data-pour-source');
const chooseItem=async(category,id)=>{
  await click('[data-lab-category="'+category+'"]');await click('[data-lab-material="'+id+'"]');
};
const pour=async ml=>{await fill('#lab-quantity',String(ml));await click('#lab-pour');};
const done=()=>page.waitForFunction(()=>document.querySelector('#lab-pour').getAttribute('aria-busy')==='false');
const amount=async()=>parseFloat(await text('#lab-volume'));
const screenshot=key=>page.locator('.lab-station').screenshot({path:'test-output/vessel-'+key+'.png'});
const colourCount=style=>canvas.evaluate((el,style)=>{
  const ctx=el.getContext('2d');
  const pixels=ctx.getImageData(210,0,270,99).data;
  let n=0;
  for(let i=0;i<pixels.length;i+=4){
    const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
    if(style==='blue'?b>120&&b-r>48:
      style==='lemon'?r>185&&g>135&&b<105:
      style==='orange'?r>195&&g>80&&g<192&&b<120:
      style==='lime'?g>145&&g>r&&g-b>36:r>150&&g<90&&b<100)n++;
  }
  return n;
},style);

try{
 await page.goto(origin+'/');await nav('lab');await canvas.waitFor();
 await choose('#lab-glass','rocks');
 await verify('手机酒瓶按原料切换且瓶身配色确实变化',async()=>{
   await chooseItem('base','gin');await pour(85);
   assert.equal(await source(),'bottle-gin');
   await page.waitForTimeout(420);
   assert.ok(await colourCount('blue')>700);
   await screenshot('gin');await done();
   await chooseItem('liqueur','campari');await pour(70);
   assert.equal(await source(),'bottle-red-bitter');
   await page.waitForTimeout(400);
   assert.ok(await colourCount('red')>450);
   await screenshot('red');await done();
   assert.equal(await amount(),155);assert.equal(await source(),null);
   await action('reset');
 });
 await verify('柠檬手压器闭合时像素轮廓改变，定量压榨精确且撤销一次归零',async()=>{
   await chooseItem('juice','lemon-juice');
   assert.equal(await text('#lab-pour'),'自动压榨');
   await pour(50);assert.equal(await source(),'press-lemon');
   // Sample both strokes in one browser evaluation so IPC delays do not
   // change which frames are compared. Only inspect the press handle area.
   const samples=await canvas.evaluate(async el=>{
     const ctx=el.getContext('2d'),ys=[];
     for(let n=0;n<18;n++){
       const pixels=ctx.getImageData(312,0,44,90).data;
       let min=90;
       for(let i=0;i<pixels.length;i+=4)if(pixels[i]>184&&pixels[i+1]>130&&pixels[i+2]<116){
         min=Math.floor(i/(4*44));break;
       }
       if(min<90)ys.push(min);
       await new Promise(resolve=>setTimeout(resolve,48));
     }
     return ys;
   });
   assert.ok(samples.length>=6&&Math.max(...samples)-Math.min(...samples)>12,JSON.stringify(samples));
   assert.ok(await colourCount('lemon')>220);await screenshot('lemon');
   await done();assert.equal(await amount(),50);assert.equal(await source(),null);
   await action('undo');assert.equal(await amount(),0);
 });
 await verify('按住青柠重复压榨，移出按钮松手停流，满杯和触摸取消不多记量',async()=>{
   await chooseItem('juice','lime-juice');await click('[data-lab-mode="hold"]');
   assert.equal(await text('#lab-hold'),'按住压榨');
   const cdp=await context.newCDPSession(page);
   const start=async()=>{
     await page.locator('#lab-hold').scrollIntoViewIfNeeded();
     const box=await page.locator('#lab-hold').boundingBox();
     const point={x:box.x+box.width/2,y:box.y+box.height/2,id:1};
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
     await page.waitForFunction(()=>document.querySelector('#lab-hold').getAttribute('aria-pressed')==='true');
     return point;
   };
   const point=await start();
   await page.waitForTimeout(430);assert.equal(await source(),'press-lime');
   assert.ok(await colourCount('lime')>250);await screenshot('lime');
   await page.waitForFunction(()=>parseFloat(document.querySelector('#lab-poured-ml').innerText)>33);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...point,y:point.y-75}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>!document.querySelector('#lab-canvas').dataset.pourSource);
   const value=await amount();assert.ok(value>33&&value<100);await page.waitForTimeout(400);
   assert.equal(await amount(),value);assert.ok((await text('#lab-pours')).includes(value+' mL'));
   await action('reset');await start();await page.waitForTimeout(300);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
   const canceled=await amount();await page.waitForTimeout(330);
   assert.equal(await amount(),canceled);assert.ok(canceled>0);assert.equal(await source(),null);
   await action('reset');await choose('#lab-glass','shot');await start();
   await page.waitForFunction(()=>document.querySelector('#lab-hold').getAttribute('aria-pressed')==='false');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await amount(),65);
   await action('reset');await click('[data-lab-mode="fixed"]');
 });
 await verify('果汁盒和透明壶在小屏、俯视、搅拌杯和摇酒壶中正常工作',async()=>{
   await page.setViewportSize({width:320,height:740});
   await choose('#lab-glass','highball');await click('[data-lab-camera="top"]');
   await chooseItem('juice','orange-juice');await pour(90);
   assert.equal(await source(),'carton-orange');await page.waitForTimeout(370);
   assert.ok(await colourCount('orange')>560);await screenshot('orange');await done();
   for(const [tool,id,kind] of [['shake','pineapple-juice','pitcher-pineapple'],['stir','cranberry-juice','carton-berry']]){
     await action(tool);await page.waitForFunction(key=>document.querySelector('#lab-canvas').dataset.tool===key,tool);
     await chooseItem('juice',id);await pour(65);assert.equal(await source(),kind);
     await page.waitForTimeout(350);await screenshot(tool);await done();
   }
   assert.equal(await amount(),220);assert.equal(await source(),null);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await action('reset');
 });
 await verify('减弱动效仍显示压榨器，切走页面后清理动画并保存已进入杯中的量',async()=>{
   await page.emulateMedia({reducedMotion:'reduce'});
   await chooseItem('juice','lemon-juice');await pour(60);
   await page.waitForTimeout(540);assert.ok(await colourCount('lemon')>150);
   const current=await amount();assert.ok(current>0&&current<60);
   await nav('library');await nav('lab');await canvas.waitFor();
   assert.equal(await source(),null);
   const stopped=await amount();assert.ok(stopped>=current&&stopped<60);
   await page.waitForTimeout(420);assert.equal(await amount(),stopped);
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 });
}catch(error){
 await save('failure');console.log(errors);throw error;
}finally{await browser.close();}
