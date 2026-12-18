import {readTaste,tasteFields,tasteSummary} from './collection-view.mjs';
import {recipeSnapshot,logSnapshot,compareSnapshots,revisionsFor} from './core/journal.mjs';
import {validateRecipe} from './core/user-data.mjs';
import {scaleAmount} from './core/units.mjs';

export function journalCard(log,{name,recipe,e,fmtDate}){
  const item=recipe(log.recipeId);
  return `<article class="log-card real-log">
    ${log.photo?`<button class="photo-thumb" data-action="photo" data-id="${e(log.id)}"><img loading="lazy" src="${e(log.photo)}" alt="查看${e(log.name)}的照片"></button>`:''}
    <div><h3>${e(log.name)}</h3><span class="rating">${'★'.repeat(log.rating)}${'☆'.repeat(5-log.rating)}</span>
    <p class="help">${fmtDate(log.at)} · ${log.servings} 份</p>
    ${log.taste?`<p class="taste-line">${e(tasteSummary(log.taste))}</p>`:''}
    ${log.change?`<p class="preserve"><b>这次调整</b>　${e(log.change)}</p>`:''}
    <p class="preserve">${e(log.note)||'这次还没有写心得。'}</p>
    ${log.mix?`<details><summary>实调用量 · ${log.mix.ingredients.length} 项</summary>
       ${mixLines(log.mix,name,e)}
       <button data-action="remix" data-id="${e(log.id)}">按这次用量另存配方</button></details>`:''}</div>
    <div class="toolbar">${item?`<button data-open="${e(item.id)}">查看配方</button>`:'<small>原个人配方已删除，日记仍保留。</small>'}
     <button data-action="edit-log" data-id="${e(log.id)}">编辑记录</button><button class="text-button danger" data-action="delete-log" data-id="${e(log.id)}">删除</button></div>
  </article>`;
}
function mixLines(mix,name,e){
  return `<ul class="mix-lines">${mix.ingredients.map(i=>`<li><span>${e(name(i.id))}${i.optional?'（可选）':''}</span><b>${e(i.amount)}</b></li>`).join('')}</ul>`;
}
function ingredientField(i,name,e){
  return `<div class="actual-row"><label>原料<input list="material-options" value="${e(name(i.id))}" data-actual-id="${e(i.id)}" required></label>
    <label>实调用量<input data-actual-amount value="${e(i.amount)}" placeholder="如 15 ml" maxlength="200" required></label>
    <button type="button" aria-label="移除这项原料" data-remove-dose>×</button>${i.optional?'<label class="check-label dose-enabled"><input type="checkbox" data-dose-enabled>本次用到这项可选材料</label>':''}</div>`;
}

export function journalForm(r,old,factor,{e,name,showUI,resolveMaterial,materialMap}){
  const at=new Date(old?.at??Date.now());
  const source=old?.mix??r;
  const servings=old?.servings??((r?.servings??1)*factor);
  const mix=source?logSnapshot(source,servings):null;
  showUI(old?'编辑调酒日记':'记一次调酒',`<form id="log-form" data-recipe="${e(r?.id??old.recipeId)}" data-log="${e(old?.id??'')}">
    <h3>${e(old?.name??r.name)}</h3>
    <div class="form-grid"><label>评分<select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}" ${(old?.rating??5)===n?'selected':''}>${n} / 5</option>`).join('')}</select></label>
      <label>制作份数<input name="servings" type="number" min="0.1" max="100" step="0.1" value="${servings}" required></label>
      <label>日期与时间<input name="date" type="datetime-local" value="${new Date(+at-at.getTimezoneOffset()*60000).toISOString().slice(0,16)}" required></label>
    </div>
    <div class="photo-input"><img id="photo-preview" alt="成品照片预览" ${old?.photo?`src="${e(old.photo)}"`:'hidden'}>
     <div><label>成品照片（选填）<input id="log-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
     <small id="photo-status">自动缩小后保存在本机，随个人备份导出。</small>
     <button type="button" class="text-button" id="remove-photo" ${old?.photo?'':'hidden'}>移除照片</button></div></div>
    ${mix?`<details class="actual-doses" open><summary>实调用量 · 这批合计</summary>
      <p class="help">可改原料或用量，移除未使用的可选项。改份数仅换算可识别的数量，请核对适量项。</p>
      <div id="actual-list">${mix.ingredients.map(i=>ingredientField(i,name,e)).join('')}</div>
      <button type="button" id="add-dose">＋ 添加原料</button></details>`:''}
    <label>比例调整<input name="change" maxlength="2000" placeholder="例如糖浆由 15 ml 减到 10 ml" value="${e(old?.change)}"></label>
    <label class="check-label"><input type="checkbox" id="log-taste" ${old?.taste?'checked':''}>记录这杯的风味</label>
    <div id="log-taste-fields" ${old?.taste?'':'hidden'}>${tasteFields(old?.taste)}</div>
    <label>品鉴心得<textarea name="note" rows="4" maxlength="5000" placeholder="香气、口感和下次想试的调整">${e(old?.note)}</textarea></label>
    <p id="log-error" class="error" role="alert"></p><button class="primary-button" type="submit">保存记录</button></form>`);
  const form=document.querySelector('#log-form');
  const q=s=>form.querySelector(s);
  const file=q('#log-photo'),preview=q('#photo-preview'),save=q('[type=submit]');
  let photo=old?.photo??'',ticket=0,baseServings=servings;
  q('#remove-photo').onclick=()=>{
    ticket++;photo='';file.value='';preview.removeAttribute('src');preview.hidden=true;
    q('#remove-photo').hidden=true;save.disabled=false;q('#photo-status').textContent='已移除照片，保存后生效。';
  };
  file.onchange=async()=>{
    if(!file.files[0])return;
    const key=++ticket;save.disabled=true;
    q('#photo-status').textContent='正在生成本地照片…';
    try{
      const encoded=await compressPhoto(file.files[0]);
      if(key!==ticket)return;
      photo=encoded;preview.src=photo;preview.hidden=false;q('#remove-photo').hidden=false;
      q('#photo-status').textContent='照片已压缩，仅保存缩小后的副本。';
    }catch(err){if(key===ticket){file.value='';q('#photo-status').textContent=err.message;}}
    finally{if(key===ticket)save.disabled=false;}
  };
  q('#log-taste').onchange=()=>{q('#log-taste-fields').hidden=!q('#log-taste').checked;};
  if(mix){
    q('#add-dose').onclick=()=>{
      if(q('#actual-list').children.length>=80)return;
      q('#actual-list').insertAdjacentHTML('beforeend',ingredientField({id:'',amount:''},()=>'',e));
      q('#actual-list').lastElementChild.querySelector('input').focus();
    };
    q('#actual-list').onclick=ev=>{if(ev.target.matches('[data-remove-dose]'))ev.target.closest('.actual-row').remove();};
    form.elements.servings.onchange=()=>{
      const count=form.elements.servings.valueAsNumber;
      if(!form.elements.servings.validity.valid||!count||baseServings===count)return;
      for(const row of form.querySelectorAll('.actual-row')){
        const id=resolveMaterial(row.querySelector('[data-actual-id]').value),amount=row.querySelector('[data-actual-amount]');
        if(id&&amount.value)amount.value=scaleAmount({id,amount:amount.value},count/baseServings).text;
      }
      baseServings=count;
    };
  }
  form.readLog=()=>{
    if(save.disabled)throw Error('请等照片处理完成。');
    const fields=form.elements,count=fields.servings.valueAsNumber;
    const result={name:old?.name??r.name,recipeId:form.dataset.recipe,rating:Number(fields.rating.value),
      servings:count,at:new Date(fields.date.value).toISOString(),note:fields.note.value.trim(),change:fields.change.value.trim(),
      photo:photo||null,taste:q('#log-taste').checked?readTaste(form):null};
    if(mix){
      const ingredients=[...form.querySelectorAll('.actual-row')].filter(row=>!row.querySelector('[data-dose-enabled]:not(:checked)')).map(row=>{
        const field=row.querySelector('[data-actual-id]'),amount=row.querySelector('[data-actual-amount]').value.trim();
        const id=field.value===name(field.dataset.actualId)?field.dataset.actualId:resolveMaterial(field.value);
        if(!id)throw Error('请从列表选择已登记的原料。');
        return {id,amount,optional:false};
      });
      const actual={...mix,servings:count,ingredients};
      validateRecipe(actual,materialMap());
      result.mix=actual;result.familyId=mix.familyId;
    }
    return result;
  };
}

async function compressPhoto(file){
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>20*1024*1024)throw Error('请选择不超过 20 MB 的 JPEG、PNG 或 WebP 照片。');
  let bitmap;
  try{bitmap=await createImageBitmap(file);}catch{throw Error('打不开这张照片，请换一张。');}
  try{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    for(const size of [840,640,480,320]){
      const scale=Math.min(1,size/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(scale*bitmap.width));canvas.height=Math.max(1,Math.round(scale*bitmap.height));
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const url=canvas.toDataURL('image/jpeg',.74);
      if(url.length<110000&&url.startsWith('data:image/jpeg;base64,'))return url;
    }
    throw Error('照片压缩失败，请选择较小的照片。');
  }finally{bitmap.close();}
}

export function revisionFields(r,e){
  return `<div class="form-grid"><label>这次修改的评价（选填）<select name="versionRating"><option value="0">暂未品鉴</option>${[5,4,3,2,1].map(n=>`<option value="${n}" ${r.revisionRating===n?'selected':''}>${n} / 5</option>`).join('')}</select></label>
    <label>修改原因与效果<input name="versionReview" maxlength="2000" value="${e(r.revisionReview)}" placeholder="例如减少糖浆后更清爽"></label></div>`;
}
export function timelineView(r,data,base,{e,name,fmtDate}){
  const versions=revisionsFor(data.guide,r.id);
  const points=versions.length?[...versions]:[{id:'current',at:r.updatedAt,recipe:recipeSnapshot(r),rating:0,review:''}];
  if(base)points.unshift({id:'original',recipe:recipeSnapshot(base),rating:0,review:base.source?.name??''});
  const title=i=>points[i].id==='original'?'来源版本':'第 '+(i+(base?0:1))+' 版';
  const options=i=>points.map((_,k)=>`<option value="${k}" ${i===k?'selected':''}>${title(k)}</option>`).join('');
  const compare=(from,to)=>{
    const diffs=compareSnapshots(points[from].recipe,points[to].recipe,name);
    return diffs.length?`<div class="table-scroll"><table class="revision-table"><thead><tr><th>变化</th><th>${title(from)}</th><th>${title(to)}</th></tr></thead><tbody>
     ${diffs.map(([field,a,b])=>`<tr><td>${e(field)}</td><td>${e(a)||'—'}</td><td>${e(b)||'—'}</td></tr>`).join('')}</tbody></table></div>`:'<p class="help">这两个版本的配方内容相同。</p>';
  };
  const last=points.length-1;
  return {compare,html:`<div class="versions"><h3>${e(r.name)}</h3>
    ${last?`<div class="form-grid"><label>从<select id="rev-start">${options(last-1)}</select></label><label>到<select id="rev-end">${options(last)}</select></label></div>
     <section id="revision-diff">${compare(last-1,last)}</section>`:'<p class="help">下次编辑保存后，可在这里比较两版差异。</p>'}
    ${points.map((v,i)=>{
      const logs=data.logs.filter(log=>log.revisionId===v.id);
      return `<article class="version-item"><b>${title(i)}${i===last?' · 当前':''}</b>
        <small>${v.at?e(fmtDate(v.at)):''}</small>
        <p>${v.rating?'★ '+v.rating+' / 5　':''}${e(v.review)}</p>
        ${logs.map(log=>`<p class="help">品鉴 ${log.rating} / 5 · ${e(log.change||log.note||fmtDate(log.at))}</p>`).join('')}
        <details><summary>查看当时的配方</summary>${mixLines(v.recipe,name,e)}
          <p>${e(v.recipe.glass)} · ${v.recipe.methods.map(m=>e(name(m))).join('、')} · ${e(v.recipe.servings)} 份</p>
          <ol>${v.recipe.steps.map(step=>`<li>${e(step)}</li>`).join('')}</ol><p>${e(v.recipe.notes)}</p></details>
        ${i!==last?`<button data-action="restore-revision" data-id="${e(r.id)}" data-version="${e(v.id)}">以此版为基础编辑</button>`:''}
      </article>`;
    }).reverse().join('')}</div>`};
}
