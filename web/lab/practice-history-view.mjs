import {practiceFocus} from './practice-review.mjs';
import {glassAssessmentView,methodView} from './result-view.mjs';
import {pointsLabel,totalPoints} from './scoring.mjs';

export function practiceHistoryView(attempts,e,date){
  return `<section class="surface"><div class="panel-heading"><h2>练习复盘</h2></div>
    ${attempts.length?attempts.map(attempt=>`<article class="log-card">
      <div><h3>${e(attempt.name)}</h3><p class="help">${e(date(attempt.at))} · ${e(attempt.source)}</p>
      <p>${e(attempt.multiplier)} 份 · ${pointsLabel(attempt)} ${totalPoints(attempt)} 分</p></div>
      <button type="button" data-action="open-practice-review" data-id="${e(attempt.id)}">查看复盘</button>
    </article>`).join(''):`<div class="empty-state"><h3>还没有练习复盘</h3><p>在实验台给目标配方评分后，可以保存这杯的结果。</p><button data-view="lab">去实验台</button></div>`}
  </section>`;
}

export function practiceReviewView(attempt,e,date,retry){
  const focus=practiceFocus(attempt.rows,attempt.extras);
  const rows=attempt.rows.map(row=>`<tr><th scope="row">${e(row.name)}</th><td>${e(row.actual)}</td><td>${e(row.expected)}</td><td>${e(row.note)}${row.shortfall?` · 差 ${e(row.shortfall)}`:''}</td></tr>`);
  const extras=attempt.extras.map(row=>`<tr><th scope="row">${e(row.name)}</th><td>${e(row.actual)}</td><td>—</td><td>多加</td></tr>`);
  return `<p class="help">${e(date(attempt.at))} · ${e(attempt.source)}</p>
    <div class="lab-score-breakdown">
      <div><b>选料</b><span>${attempt.typeScore} 分</span></div>
      <div><b>用量</b><span>${attempt.amountScore===null?'未计分':attempt.amountScore+' 分'}</span></div>
    </div>
    ${glassAssessmentView(attempt.servingGlass,e)}${methodView(attempt,e)}${attempt.glassCount?`<p>整批均分 ${attempt.glassCount} 杯</p>`:''}
    <p>${e(attempt.multiplier)} 份 · ${pointsLabel(attempt)} ${totalPoints(attempt)} 分</p>
    ${focus?`<p class="notice"><strong>先调整</strong> ${e(focus.name)} · ${e(focus.note)}</p>`:''}
    <div class="table-scroll" tabindex="0" aria-label="杯中用料与原方对照"><table>
      <thead><tr><th scope="col">原料</th><th scope="col">杯中</th><th scope="col">原方</th><th scope="col">对照</th></tr></thead>
      <tbody>${[...rows,...extras].join('')}</tbody></table></div>
    ${retry?`<div class="toolbar lab-result-actions"><button class="primary-button" data-action="retry-practice" data-id="${e(attempt.id)}">重练这杯</button></div>`:''}`;
}
