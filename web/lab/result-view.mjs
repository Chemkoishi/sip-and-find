import {glassNames} from './serving-glass.mjs';
import {pointsLabel,totalPoints} from './scoring.mjs';

function scoreText(value){return value===null?'未计分':value+' 分';}

export function glassAssessmentView(glass,e){
  if(!glass)return '';
  const match=glass.expected.includes(glass.selected);
  return `<div class="lab-glass-assessment">
    <span>所用杯型 <b>${e(glassNames([glass.selected]))}</b></span>
    ${glass.expected.length?`<span>参考杯型 <b>${e(glassNames(glass.expected))}</b></span>
      <strong class="${match?'good-text':'warn-text'}">${match?'杯型相符':glass.deduction?'扣 '+glass.deduction+' 分':'杯型有差异'}</strong>`
      :'<span class="muted">杯型参考待核对</span>'}
  </div>`;
}

export function methodView(result,e){
  const t=result.technique;
  if(!t)return '';
  return `<section class="method-review"><b>操作核对 · ${t.score===null?'暂无可评动作':t.score+' 分'}</b>
    ${t.checks.map(c=>`<p class="${c.pass?'good-text':'warn-text'}">${c.pass?'✓':'○'} ${e(c.label)}${c.pass?'':' · '+e(c.tip)}</p>`).join('')}
    <small>只核对可记录的动作。${t.ungraded.length?e(t.ungraded.join('、'))+'、':''}装饰、过滤与口感未评估。</small></section>`;
}

export function resultView(outcome,active,label,e,review=null){
  if(outcome.status!=='matched'){
    return `<div class="empty-state lab-no-match">
      <h3>${outcome.status==='need-ingredients'?'先选两种原料':'酒谱里没有相近配方'}</h3>
      <p>${outcome.status==='need-ingredients'?'杯中至少加入两种非冰块材料后再对照。':'试着换一种基酒或再加一种配料。'}</p>
    </div>`;
  }
  const result=outcome.matches[active];
  const recipe=result.recipe;
  const partial=result.shared<2||result.typeScore<65;
  const mainScore=totalPoints(result);
  const source=[recipe.source?.name,recipe.variantLabel].filter(Boolean).join(' · ');
  const original=recipe.originalName??recipe.english;
  const rowName=row=>row.addedId?label(row.addedId):[...new Set(row.options.map(label))].join(' / ');
  const rows=result.rows.map(row=>`
    <tr><th scope="row">${e(rowName(row))}</th><td data-label="杯中">${e(row.actual)}</td><td data-label="原方">${e(row.expected)}</td>
      <td data-label="对照"><span class="lab-check ${row.note==='用量相符'||row.note==='按种类核对'?'good-text':row.matched?'muted':'warn-text'}">${e(row.note)}${row.shortfall?` · 差 ${e(row.shortfall)}`:''}</span></td></tr>`).join('');
  const extras=result.extras.map(row=>`<tr><th scope="row">${e(label(row.id))}</th><td data-label="杯中">${e(row.actual)}</td>
    <td data-label="原方">—</td><td data-label="对照"><span class="warn-text">多加</span></td></tr>`).join('');
  const previousScore=review?.previous?totalPoints(review.previous):null;
  const delta=previousScore===null?null:mainScore-previousScore;
  return `
    <div class="lab-result-heading">
      <div><p class="lab-result-kicker">${outcome.practice?'练习结果':partial?'相似度较低的参考':active===0?'最接近的配方':'另一候选配方'}</p>
        <h3>${e(recipe.name)}</h3>
        ${original&&original!==recipe.name?`<p class="lab-result-original">${e(original)}</p>`:''}
        <p class="help">${e(source)}</p>${outcome.practice?`<p class="help">练习 ${e(outcome.multiplier)} 份</p>`:''}</div>
      <div class="lab-score-ring" aria-label="${pointsLabel(result)} ${mainScore} 分">
        <strong>${mainScore}</strong><span>${pointsLabel(result)}</span>
      </div>
    </div>
    ${result.glassCount>1?`<p>整批均分 ${result.glassCount} 杯 · 按整批实倒量评分</p>`:''}
    ${glassAssessmentView(result.servingGlass,e)}
    ${methodView(result,e)}
    <div class="lab-score-breakdown">
      <div><b>选料</b><span>${scoreText(result.typeScore)}</span><meter min="0" max="100" value="${result.typeScore}" aria-label="选料得分"></meter></div>
      <div><b>用量</b><span>${scoreText(result.amountScore)}</span>${result.amountScore===null?'':`<meter min="0" max="100" value="${result.amountScore}" aria-label="用量得分"></meter>`}</div>
    </div>
    ${delta===null?'':`<p class="notice lab-review-compare"><span>同目标上次</span> <strong>${previousScore} 分</strong> · <span>本次变化</span> <strong>${delta>0?'+':''}${delta} 分</strong></p>`}
    ${review?.focus?`<p class="notice"><strong>先调整</strong> ${e(review.focus.name)} · ${e(review.focus.note)}${review.focus.shortfall?`，还差 ${e(review.focus.shortfall)}`:''}</p>`:''}
    <p class="help">${result.measurable?`${result.requiredCount} 项必需用料中，${result.measurable} 项有可评分的用量，${result.comparable} 项已加入且单位可比。`:'原方用量以定性说明为主。'}
      ${result.ratioScored?'原方的“份”按比例核对。':''}</p>
    <div class="table-scroll lab-difference" tabindex="0" aria-label="杯中用料与原方对照">
      <table><thead><tr><th scope="col">原料</th><th scope="col">杯中</th><th scope="col">原方</th><th scope="col">对照</th></tr></thead>
      <tbody>${rows}${extras}</tbody></table>
    </div>
    <div class="toolbar lab-result-actions">
      <button data-open="${e(recipe.id)}">打开原配方</button>
      ${review?`<button type="button" data-lab-action="save-practice" ${review.saved?'disabled':''}>${review.saved?'本次已保存':'保存本次练习'}</button>
        <button type="button" class="text-button" data-lab-action="practice-history">查看练习复盘</button>`:''}
    </div>
    ${outcome.matches.length>1 ? `<div class="lab-other-matches" role="group" aria-label="相近配方">
      ${outcome.matches.map((match,index)=>`<button type="button" data-lab-match="${index}" aria-pressed="${active===index}">${e(match.recipe.name)} · ${match.score===null?pointsLabel(match)+' ':''}${totalPoints(match)} 分</button>`).join('')}
    </div>`:''}
  `;
}
