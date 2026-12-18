import {chapters,lessons,complete,lessonRecord} from './core/lessons.mjs';
import {recipeArt} from './recipe-art.mjs';
import {inventoryLabel} from './core/catalog.mjs';

export function courseView(data,state,recipe,e){
  const learning=data.guide.learning;
  const count=lessons.filter(l=>complete(learning,l)).length;
  const current=lessons.find(x=>x.id===state.lesson)??lessons.find(l=>!complete(learning,l))??lessons[0];
  const next=lessons.slice(current.index+1).find(x=>!complete(learning,x))??lessons.find(x=>!complete(learning,x));
  const target=recipe(current.id);
  const rec=lessonRecord(learning,current.id);
  const done=complete(learning,current);
  const stepNo=i=>String(i+1).padStart(2,'0');
  const status=l=>complete(learning,l)?'✓ 已学完':lessonRecord(learning,l.id).passed?'待答题':lessonRecord(learning,l.id).quiz?'待实操':'';
  return `<div class="course-progress"><b>已完成 ${count} / ${lessons.length} 课</b>
    <progress value="${count}" max="${lessons.length}"></progress>
    <label>选择课程<select id="lesson-select">${chapters.map((title,n)=>`<optgroup label="${title}">${lessons.filter(l=>l.chapter===n).map(l=>`<option value="${l.id}" ${current.id===l.id?'selected':''}>${stepNo(l.index)} · ${e(recipe(l.id).name)} ${status(l)}</option>`).join('')}</optgroup>`).join('')}</select></label>
    </div><div class="guide-pair course-layout">
    <section class="surface lesson-card">
      <div class="lesson-heading">${recipeArt(target)}<div><small>第 ${current.chapter+1} 章 · ${chapters[current.chapter]}</small>
        <h2>${stepNo(current.index)}　${e(target.name)}</h2><p>${current.goal} · ${e(target.glass)}</p></div></div>
      <p>${current.guide}</p>
      <ul class="mix-lines">${target.ingredients.map(i=>`<li><span>${e(inventoryLabel(i.id))}</span><b>${e(i.amount)}</b></li>`).join('')}</ul>
      <button data-open="${e(target.id)}">查看原方与步骤</button>
    </section>
    <section class="surface lesson-task">
      <h3>① 随堂题　${rec.quiz?'✓ 已答对':''}</h3>
      <p>${current.question}</p>
      ${current.options.map((o,i)=>`<button type="button" data-answer="${i}" data-lesson="${current.id}" aria-pressed="${state.response?.id===current.id&&state.response.index===i}">${o}</button>`).join('')}
      <p role="status" class="${state.response?.correct?'good-text':'warn-text'}">${state.response?.id===current.id?(state.response.correct?'答对了！':'再想一想。'+current.guide):''}</p>
      <h3>② 动手练习　${rec.passed?'✓ 已达标':rec.best?'最高 '+rec.best+' 分':''}</h3>
      <p class="help">按本版做 1 份，达到 85 分、选料齐全、杯型符合且操作核对全部通过。评分后点“保存本次练习”记录进度。</p>
      <div class="toolbar"><button data-action="start-lesson" data-id="${current.id}" class="primary-button">${rec.passed?'再练一次':'进入实验台'}</button>
      ${done&&next?`<button data-action="next-lesson" data-id="${next.id}">继续下一课</button>`:''}</div>
      ${done?`<p class="notice good">${count===lessons.length?'十课全部完成，可任选一课重练。':'本课已完成，试试下一杯。'}</p>`:''}
    </section></div>`;
}
