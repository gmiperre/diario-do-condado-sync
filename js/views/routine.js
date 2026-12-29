import { todayLocalISO, formatDateBR, calculateSleepDurationMinutes, formatDuration } from '../calculations.js';
import { escapeHtml as esc, openModal, confirmAction } from '../components.js';
import { generateId } from '../state.js';

const KINDS = {
  mamada: {label:'Mamada', icon:'♧', detail:'Tipo e quantidade'},
  troca: {label:'Troca', icon:'◇', detail:'Fralda e observações'},
  sono: {label:'Sono', icon:'☽', detail:'Início, fim e duração'},
  banho: {label:'Banho', icon:'≈', detail:'Horário e anotações'},
  anotacao: {label:'Anotação', icon:'✎', detail:'Um registro livre'},
};
export const routineLabel = (kind) => KINDS[kind]?.label || 'Registro';
const feeding = ['Peito','Leite materno extraído','Fórmula','Outro'];
const sides = ['Esquerdo','Direito','Ambos'];
const diapers = ['Xixi','Cocô','Xixi e cocô','Seca'];
let filter='all';
export function renderRoutineView(root,ctx) {
  const {state,updateState}=ctx;
  const sorted=[...state.routineLogs].filter((r)=>filter==='all'||r.kind===filter).sort((a,b)=>`${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const groups=Map.groupBy ? Map.groupBy(sorted,(r)=>r.date) : sorted.reduce((m,r)=>m.set(r.date,[...(m.get(r.date)||[]),r]),new Map());
  root.innerHTML=`<header class="page-header"><div><p class="eyebrow">DIÁRIO DE BORDO</p><h2 class="page-title">Rotina do bebê</h2><p class="page-subtitle">Escolha o que registrar. A data e o horário já vêm preenchidos e podem ser corrigidos.</p></div></header>
  <div class="routine-actions" aria-label="Novo registro">${Object.entries(KINDS).map(([k,v])=>`<button class="routine-tile tone-${k}" type="button" data-new="${k}"><span class="routine-icon" aria-hidden="true">${v.icon}</span><strong>${v.label}</strong><small>${v.detail}</small><span class="routine-plus" aria-hidden="true">+</span></button>`).join('')}</div>
  <div class="section-head routine-heading"><div><p class="eyebrow">LINHA DO TEMPO</p><h3>Histórico</h3></div><label class="routine-filter" for="routine-filter">Tipo de registro<select id="routine-filter"><option value="all">Todos</option>${Object.keys(KINDS).map((k)=>`<option value="${k}" ${filter===k?'selected':''}>${routineLabel(k)}</option>`).join('')}</select></label></div>
  ${groups.size ? [...groups].map(([day,logs])=>`<section class="card"><h4>${formatDateBR(day)}</h4>${logs.map((r)=>{
    const i=sorted.indexOf(r); const dur=r.kind==='sono'?calculateSleepDurationMinutes(r.date,r.time,r.endDate,r.endTime):null;
    const subtitle=r.kind==='mamada'?[r.method,r.side,Number.isInteger(r.volumeMl)?`${r.volumeMl} mL`:''].filter(Boolean).join(' · '):r.kind==='troca'?r.diaper:' ';
    return `<div class="list-item routine-entry"><div><strong>${routineLabel(r.kind)}</strong> <span class="badge">${esc(r.time)}</span>${dur!==null ? ` <span class="badge badge-ok">${formatDuration(dur)}</span><div class="help-text">Até ${r.endDate!==r.date?`${formatDateBR(r.endDate)} `:''}${esc(r.endTime)}</div>`:''}${subtitle?.trim()?`<div class="help-text">${esc(subtitle)}</div>`:''}${r.notes?`<div class="help-text note-text">${esc(r.notes)}</div>`:''}</div><div class="btn-row"><button type="button" class="btn btn-secondary btn-sm" data-edit="${i}">Editar</button><button type="button" class="btn btn-ghost btn-sm" data-del="${i}">Excluir</button></div></div>`;
  }).join('')}</section>`).join(''):`<div class="card"><div class="empty-state"><img src="assets/sprites/moon.svg" class="sprite sprite-md" alt=""/><p>Nenhum registro para mostrar.</p></div></div>`}`;
  root.querySelectorAll('[data-new]').forEach((b)=>b.onclick=()=>openLog(b.dataset.new,null,updateState));
  root.querySelector('#routine-filter').onchange=(e)=>{filter=e.target.value; renderRoutineView(root,ctx);root.querySelector('#routine-filter').focus();};
  root.querySelectorAll('[data-edit]').forEach((b)=>b.onclick=()=>{const r=sorted[Number(b.dataset.edit)];openLog(r.kind,r,updateState);});
  root.querySelectorAll('[data-del]').forEach((b)=>b.onclick=()=>{if(confirmAction('Excluir este registro da rotina?'))updateState((s)=>{s.routineLogs=s.routineLogs.filter((x)=>x.id!==sorted[Number(b.dataset.del)].id);});});
}

function openLog(kind,existing,updateState) {
  const now=new Date(), date=todayLocalISO(), time=now.toTimeString().slice(0,5);
  const r=existing || {date,time,endDate:date,endTime:''};
  const options=(arr,v)=>'<option value="">Não informado</option>'+arr.map((x)=>`<option ${x===v?'selected':''}>${x}</option>`).join('');
  openModal(`${existing?'Editar':'Registrar'} ${routineLabel(kind).toLowerCase()}`,`<form id="log-form" class="form-grid" novalidate>
    <div class="form-field"><label for="lg-date">${kind==='sono'?'Data de início':'Data'}</label><input id="lg-date" type="date" value="${esc(r.date)}" required></div>
    <div class="form-field"><label for="lg-time">${kind==='sono'?'Hora de início':'Hora'}</label><input id="lg-time" type="time" value="${esc(r.time)}" required></div>
    ${kind==='sono'?`<div class="form-field"><label for="lg-edate">Data de fim</label><input id="lg-edate" type="date" value="${esc(r.endDate || r.date)}" required></div><div class="form-field"><label for="lg-etime">Hora de fim</label><input id="lg-etime" type="time" value="${esc(r.endTime)}" required></div>`:''}
    ${kind==='mamada'?`<div class="form-field full"><label for="lg-method">Tipo de mamada</label><select id="lg-method">${options(feeding,r.method)}</select></div><div class="form-field" data-feeding="side"><label for="lg-side">Lado (opcional)</label><select id="lg-side">${options(sides,r.side)}</select></div><div class="form-field" data-feeding="volume"><label for="lg-volume">Volume em mL (opcional)</label><input id="lg-volume" type="number" min="1" step="1" value="${Number.isInteger(r.volumeMl)?r.volumeMl:''}"></div>`:''}
    ${kind==='troca'?`<div class="form-field full"><label for="lg-diaper">Tipo de troca</label><select id="lg-diaper">${options(diapers,r.diaper)}</select></div>`:''}
    <div class="form-field full"><label for="lg-notes">${kind==='anotacao'?'Anotação':'Notas (opcional)'}</label><textarea id="lg-notes" maxlength="2000">${esc(r.notes)}</textarea></div>
    <div id="lg-err" class="field-error form-field full" role="alert"></div><div class="btn-row form-field full"><button type="submit" class="btn btn-primary">Salvar registro</button><button type="button" class="btn btn-secondary" id="lg-cancel">Cancelar</button></div></form>`,(body,close)=>{
      const el=(id)=>body.querySelector(`#lg-${id}`), val=(id)=>el(id)?.value.trim()||'';
      const sync=()=>{if(kind!=='mamada')return;body.querySelector('[data-feeding="side"]').hidden=val('method')!=='Peito';body.querySelector('[data-feeding="volume"]').hidden=!val('method')||val('method')==='Peito';};
      sync();el('method')?.addEventListener('change',sync);el('cancel').onclick=close;
      el('date').addEventListener('change',()=>{if(!existing && el('edate')) el('edate').value=val('date');});
      body.querySelector('form').onsubmit=(e)=>{
        e.preventDefault(); const date=val('date'),time=val('time'),notes=val('notes'); const err=el('err');
        if(!date||!time){err.textContent='Informe data e hora.';return;}
        const rec={id:existing?.id||generateId('log'),kind,date,time,endDate:'',endTime:'',notes};
        if(kind==='sono'){rec.endDate=val('edate');rec.endTime=val('etime'); const d=calculateSleepDurationMinutes(date,time,rec.endDate,rec.endTime);if(!d||d<0){err.textContent='Informe um fim posterior ao início. Se passou da meia-noite, ajuste a data de fim.';return;}}
        if(kind==='mamada'){rec.method=val('method');rec.side=rec.method==='Peito'?val('side'):'';const volume=val('volume');if(rec.method&&rec.method!=='Peito'&&volume){rec.volumeMl=Number(volume);if(!Number.isSafeInteger(rec.volumeMl)||rec.volumeMl<1){err.textContent='Informe um volume inteiro positivo.';return;}}}
        if(kind==='troca')rec.diaper=val('diaper');
        if(kind==='anotacao'&&!notes){err.textContent='Escreva uma anotação.';return;}
        filter='all';
        if(updateState((s)=>{if(existing) s.routineLogs=s.routineLogs.map((x)=>x.id===existing.id?rec:x);else s.routineLogs.push(rec);}))close();
      };
    });
}
