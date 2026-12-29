import { parseLocalDate, todayLocalISO, formatDateBR, formatDuration } from '../calculations.js';
import { escapeHtml as esc, openModal, confirmAction } from '../components.js';
import { generateId } from '../state.js';

const symptoms = ['Dor de cabeça','Mal-estar','Enjoo','Outra ocorrência'];
const liters = (ml) => `${(ml / 1000).toLocaleString('pt-BR',{maximumFractionDigits:3})} L`;
let day = '';

export function renderCare(root, ctx) {
  const date = day || todayLocalISO();
  const entries = ctx.state.careDays[date] || { water: [], sleepMinutes: null, symptoms: [] };
  const total = entries.water.reduce((sum, e) => sum + e.ml,0);
  function update(fn) {
    return ctx.updateState((s) => {
      const current = s.careDays[date] ||= { water: [], sleepMinutes: null, symptoms: [] };
      fn(current);
      if (!current.water.length && current.sleepMinutes === null && !current.symptoms.length) delete s.careDays[date];
    });
  }
  const localTime = () => new Date().toTimeString().slice(0,5);
  const addWater = (ml) => update((e) => e.water.push({ id: generateId('water'), ml, time: localTime() }));
  root.innerHTML = `<div class="section-head care-heading"><div><h3>Diário da mãe</h3><p class="help-text">Registros pessoais, sem metas ou avaliação clínica.</p></div><label class="date-label" for="care-date">Dia do registro <input type="date" id="care-date" value="${date}"></label></div>
  <div class="care-grid">
    <section class="card care-card"><p class="eyebrow">Hidratação</p><h3>${liters(total)}</h3><p class="help-text">Água registrada em ${formatDateBR(date)}.</p><div class="btn-row"><button class="btn btn-primary" type="button" id="water-add">+ 250 mL</button><button class="btn btn-secondary" type="button" id="water-other">Outro volume</button></div>
    ${entries.water.length ? `<details class="water-history"><summary>Ver registros (${entries.water.length})</summary>${[...entries.water].reverse().map((entry,i) => `<div class="list-item"><span>${entry.ml.toLocaleString('pt-BR')} mL <small>${esc(entry.time)}</small></span><button type="button" class="btn btn-ghost btn-sm" data-remove-water="${i}">Remover</button></div>`).join('')}</details>` : ''}</section>
    <section class="card care-card"><p class="eyebrow">Sono da mãe</p><h3>${entries.sleepMinutes === null ? 'Sem registro' : formatDuration(entries.sleepMinutes)}</h3><p class="help-text">Total informado para o dia, incluindo cochilos se quiser.</p><div class="btn-row"><button class="btn btn-secondary" type="button" id="sleep-edit">${entries.sleepMinutes === null ? 'Registrar sono' : 'Editar total'}</button>${entries.sleepMinutes !== null ? '<button type="button" id="sleep-clear" class="btn btn-ghost btn-sm">Limpar</button>' : ''}</div></section>
    <section class="card care-card care-notes"><div class="section-head"><div><p class="eyebrow">Bem-estar</p><h3>Ocorrências</h3></div><button class="btn btn-secondary" type="button" id="symptom-add">+ Registrar ocorrência</button></div>
    ${entries.symptoms.length ? entries.symptoms.map((entry,i) => `<div class="list-item"><div><strong>${esc(entry.label)}</strong>${entry.time ? ` <span class="badge">${esc(entry.time)}</span>` : ''}${entry.notes ? `<div class="help-text">${esc(entry.notes)}</div>` : ''}</div><div class="btn-row"><button class="btn btn-secondary btn-sm" type="button" data-edit-symptom="${i}">Editar</button><button class="btn btn-ghost btn-sm" type="button" data-delete-symptom="${i}">Excluir</button></div></div>`).join('') : '<p class="help-text">Nenhuma ocorrência registrada neste dia.</p>'}</section>
  </div>`;
  root.querySelector('#care-date').onchange = (e) => { if (parseLocalDate(e.target.value)) day=e.target.value; else day=''; renderCare(root,ctx); root.querySelector('#care-date').focus(); };
  root.querySelector('#water-add').onclick = () => { if (addWater(250)) document.querySelector('#water-add')?.focus(); };
  root.querySelector('#water-other').onclick = () => openModal('Registrar água',`<form class="form-grid"><div class="form-field full"><label for="water-ml">Volume em mL</label><input id="water-ml" type="number" min="1" max="100000" step="1" inputmode="numeric" required></div><div class="btn-row form-field full"><button type="submit" class="btn btn-primary">Adicionar água</button></div></form>`,(body,close) => {
    body.querySelector('form').onsubmit=(e)=>{ e.preventDefault(); if (addWater(Number(body.querySelector('#water-ml').value))) close(); };
  });
  root.querySelectorAll('[data-remove-water]').forEach((b) => b.onclick = () => { const entry=[...entries.water].reverse()[Number(b.dataset.removeWater)]; if (confirmAction('Remover este registro de água?')) update((r) => { r.water=r.water.filter((w) => w.id !== entry.id); }); });
  root.querySelector('#sleep-edit').onclick=()=>openModal('Sono da mãe',`<form class="form-grid"><div class="form-field"><label for="sleep-h">Horas</label><input id="sleep-h" type="number" min="0" max="24" step="1" required value="${Math.floor((entries.sleepMinutes ?? 0)/60)}"></div><div class="form-field"><label for="sleep-m">Minutos</label><input id="sleep-m" type="number" min="0" max="59" step="1" required value="${(entries.sleepMinutes ?? 0)%60}"></div><p id="sleep-error" class="field-error form-field full" role="alert"></p><div class="btn-row form-field full"><button class="btn btn-primary" type="submit">Salvar sono</button></div></form>`,(body,close)=>{
    body.querySelector('form').onsubmit=(e)=>{ e.preventDefault(); const min=Number(body.querySelector('#sleep-h').value)*60+Number(body.querySelector('#sleep-m').value); if(min>1440){body.querySelector('#sleep-error').textContent='O total não pode passar de 24 horas.';return;} if(update((d)=>{d.sleepMinutes=min;})) close(); };
  });
  root.querySelector('#sleep-clear')?.addEventListener('click',()=>{if(confirmAction('Limpar o total de sono deste dia?')) update((e)=>{e.sleepMinutes=null;});});
  const editSymptom=(entry=null)=>openModal(entry ? 'Editar ocorrência' : 'Registrar ocorrência',`<form class="form-grid" novalidate>
    <div class="form-field full"><label for="sym-label">Ocorrência</label><select id="sym-label">${symptoms.map((s)=>`<option ${entry?.label===s?'selected':''}>${s}</option>`).join('')}</select></div>
    <div class="form-field"><label for="sym-time">Hora (opcional)</label><input type="time" id="sym-time" value="${esc(entry ? entry.time : localTime())}"></div>
    <div class="form-field full"><label for="sym-notes">Observações</label><textarea id="sym-notes" maxlength="1000" placeholder="Anote o que aconteceu, se quiser">${esc(entry?.notes)}</textarea></div><p id="sym-error" class="field-error form-field full" role="alert"></p><div class="btn-row form-field full"><button type="submit" class="btn btn-primary">Salvar ocorrência</button></div></form>`,(body,close)=>{
      body.querySelector('form').onsubmit=(e)=>{ e.preventDefault(); const val=(id)=>body.querySelector(`#sym-${id}`).value.trim(); const label=val('label'), notes=val('notes'); if(label==='Outra ocorrência'&&!notes){body.querySelector('#sym-error').textContent='Descreva a ocorrência.';return;}
        const next={id:entry?.id || generateId('symptom'),label,notes,time:val('time')}; if(update((d)=>{if(entry) d.symptoms=d.symptoms.map((s)=>s.id===entry.id?next:s); else d.symptoms.push(next);})) close(); };
    });
  root.querySelector('#symptom-add').onclick=()=>editSymptom();
  root.querySelectorAll('[data-edit-symptom]').forEach((b)=>b.onclick=()=>editSymptom(entries.symptoms[Number(b.dataset.editSymptom)]));
  root.querySelectorAll('[data-delete-symptom]').forEach((b)=>b.onclick=()=>{const entry=entries.symptoms[Number(b.dataset.deleteSymptom)]; if(confirmAction('Excluir esta ocorrência?')) update((d)=>{d.symptoms=d.symptoms.filter((s)=>s.id!==entry.id);});});
}
