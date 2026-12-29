import { todayLocalISO, formatDateBR, parseLocalDate, isoFromDate, plural } from '../calculations.js';
import { escapeHtml as esc, confirmAction } from '../components.js';
import { icon } from '../icons.js';
import { openAppointment, removeAppointment, setAppointmentStatus, quickAddQuestion } from './appointment.js';
import { generateId } from '../state.js';

const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const fullFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

let tab = 'calendario';
let mode = 'month';
let anchor = todayLocalISO();
let selected = '';

const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = (d) => add(d, -((d.getDay() + 6) % 7));
const order = (a, b) => `${a.record.date}${a.record.time || '99:99'}`.localeCompare(`${b.record.date}${b.record.time || '99:99'}`);

function allRecords(state) {
  return [
    ...state.agendaEvents.map((record) => ({ record, source: 'agenda' })),
    ...state.prenatalAppointments.filter((r) => r.date).map((record) => ({ record, source: 'prenatal' })),
  ].filter(({ record }) => parseLocalDate(record.date)).sort(order);
}

export function renderAgendaView(root, ctx) {
  const { state } = ctx;
  if (ctx.section) { tab = ctx.section; ctx.section = undefined; }
  const today = todayLocalISO();

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Planejamento</p>
        <h2 class="page-title">Agenda</h2>
        <p class="page-subtitle">Consultas, exames e compromissos no mesmo calendário. Um registro serve às duas seções.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="btn-new">${icon('plus')} Novo</button>
      </div>
    </div>
    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn ${tab === 'calendario' ? 'active' : ''}" data-tab="calendario" role="tab" aria-selected="${tab === 'calendario'}">Calendário</button>
      <button type="button" class="tab-btn ${tab === 'prenatal' ? 'active' : ''}" data-tab="prenatal" role="tab" aria-selected="${tab === 'prenatal'}">Pré-natal</button>
    </div>
    <div id="agenda-body"></div>
  `;

  root.querySelector('#btn-new').onclick = () => openAppointment(ctx, null, tab === 'prenatal' ? 'prenatal' : 'agenda', selected || today);
  root.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => { tab = b.dataset.tab; renderAgendaView(root, ctx); };
  });

  const body = root.querySelector('#agenda-body');
  if (tab === 'calendario') renderCalendar(body, ctx);
  else renderPrenatal(body, ctx);
}

function renderCalendar(body, ctx) {
  const { state } = ctx;
  const today = todayLocalISO();
  const pivot = parseLocalDate(anchor) || parseLocalDate(today);
  const first = mode === 'month' ? new Date(pivot.getFullYear(), pivot.getMonth(), 1) : monday(pivot);
  const last = mode === 'month' ? new Date(pivot.getFullYear(), pivot.getMonth() + 1, 0) : add(first, 6);
  const from = isoFromDate(first);
  const to = isoFromDate(last);
  const all = allRecords(state);
  const shown = mode === 'list'
    ? all.filter(({ record }) => record.date >= today)
    : all.filter(({ record }) => (selected ? record.date === selected : record.date >= from && record.date <= to));

  const counts = new Map();
  for (const { record } of all) counts.set(record.date, (counts.get(record.date) || 0) + 1);

  const start = mode === 'month' ? monday(first) : first;
  const gridLast = mode === 'month' ? add(monday(last), 6) : last;
  let cells = '';
  for (let d = start; d <= gridLast; d = add(d, 1)) {
    const value = isoFromDate(d);
    const count = counts.get(value) || 0;
    const outside = d < first || d > last;
    cells += `<button type="button" class="cal-day ${outside ? 'outside' : ''} ${value === today ? 'is-today' : ''}" data-day="${value}" aria-pressed="${value === selected}" aria-label="${fullFmt.format(d)}${count ? `, ${plural(count, 'registro', 'registros')}` : ''}">
      <span class="cal-num">${d.getDate()}</span>
      <span class="cal-dots" aria-hidden="true">${Array.from({ length: Math.min(count, 3) }, () => '<i></i>').join('')}</span>
    </button>`;
  }

  const heading = mode === 'month'
    ? monthFmt.format(first).replace(/^./, (c) => c.toLocaleUpperCase('pt-BR'))
    : mode === 'week' ? `${formatDateBR(from)} a ${formatDateBR(to)}` : 'Todos os próximos';

  body.innerHTML = `
    <section class="card">
      <div class="cal-toolbar">
        <div class="segmented" role="group" aria-label="Visualização">
          ${[['week', 'Semana'], ['month', 'Mês'], ['list', 'Lista']].map(([v, l]) => `<button type="button" data-mode="${v}" class="${v === mode ? 'active' : ''}" aria-pressed="${v === mode}">${l}</button>`).join('')}
        </div>
        ${mode !== 'list' ? `<div class="btn-row">
          <button type="button" class="btn btn-secondary btn-sm" data-shift="-1" aria-label="${mode === 'week' ? 'Semana anterior' : 'Mês anterior'}">${icon('arrowLeft')}</button>
          <button type="button" class="btn btn-secondary btn-sm" data-shift="0">Hoje</button>
          <button type="button" class="btn btn-secondary btn-sm" data-shift="1" aria-label="${mode === 'week' ? 'Próxima semana' : 'Próximo mês'}">${icon('arrowRight')}</button>
        </div>` : ''}
      </div>
      ${mode !== 'list' ? `<h4 class="cal-period" aria-live="polite">${heading}</h4><div class="cal-grid">${weekdays.map((d) => `<span class="cal-wd">${d}</span>`).join('')}${cells}</div>` : ''}
    </section>

    <section class="card">
      <div class="section-head">
        <div><h3>${selected && mode !== 'list' ? fullFmt.format(parseLocalDate(selected)).replace(/^./, (c) => c.toLocaleUpperCase('pt-BR')) : mode === 'list' ? 'Próximos registros' : 'No período'}</h3>
        <p class="help-text">${plural(shown.length, 'registro', 'registros')}.</p></div>
        <div class="btn-row">
          ${selected && mode !== 'list' ? `<button type="button" class="btn btn-ghost btn-sm" id="clear-day">Ver período</button>` : ''}
          <button type="button" class="btn btn-secondary btn-sm" id="add-day">${icon('plus')} ${selected && mode !== 'list' ? 'Neste dia' : 'Adicionar'}</button>
        </div>
      </div>
      ${shown.length
        ? shown.map(({ record: r, source }, i) => `
          <div class="list-item">
            <div class="li-main">
              <div class="hstack" style="gap:.4rem">
                <span class="badge ${source === 'prenatal' ? 'badge-ok' : 'badge-sky'}">${source === 'prenatal' ? (r.kind === 'exame' ? 'Exame' : 'Pré-natal') : 'Compromisso'}</span>
                <span class="mono-num" style="font-size:.8rem;font-weight:700">${formatDateBR(r.date)}${r.time ? ` · ${esc(r.time)}` : ''}</span>
                ${r.status ? `<span class="badge ${r.status === 'A marcar' ? 'badge-warn' : r.status === 'Realizado' ? 'badge-ok' : ''}">${esc(r.status)}</span>` : ''}
              </div>
              <div style="margin-top:.2rem"><strong>${esc(r.title)}</strong></div>
              ${r.location ? `<div class="help-text">${esc(r.location)}</div>` : ''}
              ${r.notes ? `<div class="help-text note-text">${esc(r.notes)}</div>` : ''}
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-edit="${i}">Abrir</button>
              <button type="button" class="icon-btn danger" data-del="${i}" aria-label="Excluir ${esc(r.title)}">${icon('trash')}</button>
            </div>
          </div>`).join('')
        : `<p class="help-text">${selected ? 'Nada marcado neste dia.' : 'Nenhum registro no período.'}</p>`}
    </section>
  `;

  body.querySelectorAll('[data-mode]').forEach((b) => {
    b.onclick = () => { mode = b.dataset.mode; if (selected) anchor = selected; selected = ''; renderAgendaView(body.closest('.view-root'), ctx); };
  });
  body.querySelectorAll('[data-shift]').forEach((b) => {
    const shift = Number(b.dataset.shift);
    b.onclick = () => {
      anchor = shift === 0 ? today : isoFromDate(mode === 'week' ? add(pivot, 7 * shift) : new Date(pivot.getFullYear(), pivot.getMonth() + shift, 1));
      selected = '';
      renderAgendaView(body.closest('.view-root'), ctx);
    };
  });
  body.querySelectorAll('[data-day]').forEach((b) => {
    b.onclick = () => {
      selected = selected === b.dataset.day ? '' : b.dataset.day;
      if (selected && (selected < from || selected > to)) anchor = selected;
      renderAgendaView(body.closest('.view-root'), ctx);
    };
  });
  body.querySelector('#clear-day')?.addEventListener('click', () => { selected = ''; renderAgendaView(body.closest('.view-root'), ctx); });
  body.querySelector('#add-day').onclick = () => openAppointment(ctx, null, 'agenda', selected || (mode === 'list' ? today : anchor));
  body.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => { const { record, source } = shown[Number(b.dataset.edit)]; openAppointment(ctx, record, source); };
  });
  body.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = () => { const { record, source } = shown[Number(b.dataset.del)]; removeAppointment(ctx, record, source); };
  });
}

function renderPrenatal(body, ctx) {
  const { state } = ctx;
  const active = state.prenatalAppointments.filter((a) => a.status !== 'Realizado' && a.status !== 'Revisado com a equipe');
  const history = state.prenatalAppointments.filter((a) => a.status === 'Realizado' || a.status === 'Revisado com a equipe');
  const toBook = active.filter((a) => a.status === 'A marcar');
  const openQuestions = state.prenatalQuestions.filter((q) => !q.done);

  body.innerHTML = `
    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Em acompanhamento</span><span class="stat-val">${active.length}</span><span class="stat-note">${toBook.length} a marcar</span></div>
      <div class="stat"><span class="stat-label">Histórico</span><span class="stat-val">${history.length}</span><span class="stat-note">realizados e revisados</span></div>
      <div class="stat"><span class="stat-label">Perguntas abertas</span><span class="stat-val">${openQuestions.length}</span><span class="stat-note">para levar à consulta</span></div>
    </div>

    <section class="card">
      <div class="section-head"><div><h3>Em acompanhamento</h3><p class="help-text">O status só muda por ação sua. “Revisado com a equipe” não indica resultado normal.</p></div>
        <button type="button" class="btn btn-primary btn-sm" id="new-prenatal">${icon('plus')} Consulta ou exame</button></div>
      ${active.length ? active.map((a) => `
        <div class="list-item">
          <div class="li-main">
            <div class="hstack" style="gap:.4rem">
              <span class="badge badge-ok">${a.kind === 'exame' ? 'Exame' : 'Consulta'}</span>
              <span class="mono-num" style="font-size:.8rem;font-weight:700">${a.date ? formatDateBR(a.date) : 'Data a definir'}${a.time ? ` · ${esc(a.time)}` : ''}</span>
            </div>
            <div style="margin-top:.2rem"><strong>${esc(a.title)}</strong></div>
            ${a.location ? `<div class="help-text">${esc(a.location)}</div>` : ''}
            ${a.notes ? `<div class="help-text note-text">${esc(a.notes)}</div>` : ''}
            <div class="chip-row" style="margin-top:.4rem">
              ${['A marcar', 'Marcado', 'Realizado', 'Revisado com a equipe'].map((s) => `<button type="button" class="chip ${a.status === s ? 'active' : ''}" data-set-status="${a.id}" data-status="${esc(s)}">${esc(s)}</button>`).join('')}
            </div>
          </div>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" data-edit="${a.id}">Abrir</button>
            <button type="button" class="icon-btn danger" data-del="${a.id}" aria-label="Excluir ${esc(a.title)}">${icon('trash')}</button>
          </div>
        </div>`).join('') : '<p class="help-text">Nenhuma consulta ou exame em aberto.</p>'}
    </section>

    <details class="fold">
      <summary>Histórico (${history.length}) <span class="fold-chev">›</span></summary>
      <div class="fold-body">
        ${history.length ? history.map((a) => `
          <div class="list-item">
            <div class="li-main"><strong>${esc(a.title)}</strong> <span class="badge badge-ok">${esc(a.status)}</span>
              <div class="help-text">${formatDateBR(a.date)}${a.time ? ` · ${esc(a.time)}` : ''}${a.location ? ` · ${esc(a.location)}` : ''}</div>
              ${a.notes ? `<div class="help-text note-text">${esc(a.notes)}</div>` : ''}
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-edit="${a.id}">Abrir</button>
              <button type="button" class="icon-btn danger" data-del="${a.id}" aria-label="Excluir ${esc(a.title)}">${icon('trash')}</button>
            </div>
          </div>`).join('') : '<p class="help-text">Nada no histórico ainda.</p>'}
      </div>
    </details>

    <section class="card">
      <div class="section-head"><div><h3>Perguntas para a equipe</h3><p class="help-text">Marque quando levar a pergunta à consulta.</p></div></div>
      <form id="q-inline" class="inline-input" style="margin-bottom:.5rem">
        <input type="text" id="q-input" maxlength="200" placeholder="Nova pergunta e Enter" aria-label="Nova pergunta">
        <button type="submit" class="btn btn-primary btn-sm">${icon('plus')}</button>
      </form>
      ${state.prenatalQuestions.length ? state.prenatalQuestions.map((q) => `
        <div class="check-row">
          <input type="checkbox" class="check-box" data-toggle-q="${q.id}" ${q.done ? 'checked' : ''} aria-label="${esc(q.text)}">
          <div class="check-body"><span class="${q.done ? 'done-text' : ''}">${esc(q.text)}</span></div>
          <button type="button" class="icon-btn danger" data-del-q="${q.id}" aria-label="Excluir pergunta">${icon('trash')}</button>
        </div>`).join('') : '<p class="help-text">Nenhuma pergunta anotada.</p>'}
    </section>
  `;

  body.querySelector('#new-prenatal').onclick = () => openAppointment(ctx, null, 'prenatal', todayLocalISO());
  body.querySelectorAll('[data-edit]').forEach((b) => {
    b.onclick = () => {
      const rec = state.prenatalAppointments.find((x) => x.id === b.dataset.edit);
      if (rec) openAppointment(ctx, rec, 'prenatal');
    };
  });
  body.querySelectorAll('[data-del]').forEach((b) => {
    b.onclick = () => {
      const rec = state.prenatalAppointments.find((x) => x.id === b.dataset.del);
      if (rec) removeAppointment(ctx, rec, 'prenatal');
    };
  });
  body.querySelectorAll('[data-set-status]').forEach((b) => {
    b.onclick = () => {
      const rec = state.prenatalAppointments.find((x) => x.id === b.dataset.setStatus);
      if (rec) setAppointmentStatus(ctx, rec, b.dataset.status);
    };
  });
  body.querySelector('#q-inline').onsubmit = (e) => {
    e.preventDefault();
    const input = body.querySelector('#q-input');
    const text = input.value.trim();
    if (!text) return;
    ctx.updateState((s) => s.prenatalQuestions.push({ id: generateId('q'), text, done: false }));
    body.querySelector('#q-input')?.focus();
  };
  body.querySelectorAll('[data-toggle-q]').forEach((cb) => {
    cb.onchange = () => ctx.updateState((s) => {
      const q = s.prenatalQuestions.find((x) => x.id === cb.dataset.toggleQ);
      if (q) q.done = cb.checked;
    });
  });
  body.querySelectorAll('[data-del-q]').forEach((b) => {
    b.onclick = () => {
      if (!confirmAction('Excluir esta pergunta?')) return;
      ctx.updateState((s) => { s.prenatalQuestions = s.prenatalQuestions.filter((x) => x.id !== b.dataset.delQ); });
    };
  });
}
