import {
  todayLocalISO, formatDateBR, formatDuration, litersLabel, addDaysISO, parseLocalDate,
  careDay, waterTotalMl, careRange, symptomCounts, formatRelativeDay, nowTimeHM,
  contractionStats, formatClock, plural } from '../calculations.js';
import { escapeHtml as esc, openModal, confirmAction, toast } from '../components.js';
import { icon } from '../icons.js';
import { barChart } from '../charts.js';
import { generateId } from '../state.js';
import { addWater, setCareSleep, addSymptom } from '../actions.js';
import { glucoseCardHtml, bindGlucoseCard } from './glucose.js';

let tab = 'listas';
let careDayISO = todayLocalISO();
const openLists = new Set(['prep-mala']);

const SYMPTOMS = ['Dor de cabeça', 'Enjoo', 'Mal-estar', 'Tontura', 'Azia', 'Cólica', 'Inchaço'];

export function renderCuidadosView(root, ctx) {
  if (ctx.section) { tab = ctx.section; ctx.section = undefined; }

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Organização da família</p>
        <h2 class="page-title">Cuidados</h2>
        <p class="page-subtitle">Listas de preparação e o diário da mãe, com retorno do que foi registrado.</p>
      </div>
      <div class="btn-row" id="cuidados-actions"></div>
    </div>
    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn ${tab === 'listas' ? 'active' : ''}" data-tab="listas" role="tab" aria-selected="${tab === 'listas'}">Listas</button>
      <button type="button" class="tab-btn ${tab === 'mae' ? 'active' : ''}" data-tab="mae" role="tab" aria-selected="${tab === 'mae'}">Cuidado da mãe</button>
      <button type="button" class="tab-btn ${tab === 'parto' ? 'active' : ''}" data-tab="parto" role="tab" aria-selected="${tab === 'parto'}">Parto</button>
    </div>
    <div id="cuidados-body"></div>
  `;

  root.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => { tab = b.dataset.tab; renderCuidadosView(root, ctx); };
  });

  const body = root.querySelector('#cuidados-body');
  if (tab === 'listas') renderLists(body, ctx, root.querySelector('#cuidados-actions'));
  else if (tab === 'parto') renderParto(body, ctx, root.querySelector('#cuidados-actions'));
  else renderCare(body, ctx, root.querySelector('#cuidados-actions'));
}

/* ------------------------------ listas ------------------------------ */

function renderLists(body, ctx, actions) {
  const { state } = ctx;
  const groups = [
    { module: 'preparativos', title: 'Preparativos', hint: 'Malas, documentos e casa.' },
    { module: 'cuidado', title: 'Cuidado com a mãe', hint: 'Apoio, refeições e assuntos para a equipe.' },
  ];

  actions.innerHTML = `
    <button type="button" class="btn btn-secondary" id="toggle-all">${icon('chevronDown')} Expandir tudo</button>
    <button type="button" class="btn btn-primary" id="new-list">${icon('plus')} Nova lista</button>
  `;

  const totalTasks = state.lists.reduce((a, l) => a + l.tasks.length, 0);
  const doneTasks = state.lists.reduce((a, l) => a + l.tasks.filter((t) => t.done).length, 0);

  body.innerHTML = `
    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Tarefas</span><span class="stat-val">${doneTasks}/${totalTasks}</span><span class="stat-note">concluídas</span></div>
      <div class="stat"><span class="stat-label">Listas</span><span class="stat-val">${state.lists.length}</span><span class="stat-note">em duas seções</span></div>
      <div class="stat"><span class="stat-label">Progresso</span><span class="stat-val">${totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0}%</span>
        <span class="stat-note">${totalTasks - doneTasks} em aberto</span></div>
    </div>
    ${groups.map((g) => {
      const lists = state.lists.filter((l) => l.module === g.module);
      return `<section style="margin-bottom:1.2rem">
        <div class="divider-label">${esc(g.title)} · ${esc(g.hint)}</div>
        ${lists.length ? lists.map((list) => foldHtml(list)).join('') : `<p class="help-text">Nenhuma lista nesta seção.</p>`}
      </section>`;
    }).join('')}
  `;

  actions.querySelector('#new-list').onclick = () => openListModal(ctx, null);
  actions.querySelector('#toggle-all').onclick = () => {
    const allOpen = state.lists.every((l) => openLists.has(l.id));
    state.lists.forEach((l) => (allOpen ? openLists.delete(l.id) : openLists.add(l.id)));
    renderCuidadosView(body.closest('.view-root'), ctx);
  };

  body.querySelectorAll('details.fold').forEach((d) => {
    d.addEventListener('toggle', () => {
      if (d.open) openLists.add(d.dataset.listId);
      else openLists.delete(d.dataset.listId);
    });
  });
  body.querySelectorAll('[data-toggle-task]').forEach((cb) => {
    cb.onchange = () => {
      const [lid, tid] = cb.dataset.toggleTask.split('|');
      ctx.updateState((s) => {
        const l = s.lists.find((x) => x.id === lid);
        const t = l?.tasks.find((x) => x.id === tid);
        if (t) t.done = cb.checked;
      });
    };
  });
  body.querySelectorAll('[data-add-task]').forEach((form) => {
    form.onsubmit = (e) => {
      e.preventDefault();
      const input = form.querySelector('input[type="text"]');
      const title = input.value.trim();
      if (!title) return;
      const lid = form.dataset.addTask;
      openLists.add(lid);
      if (ctx.updateState((s) => {
        const l = s.lists.find((x) => x.id === lid);
        if (l) l.tasks.push({ id: generateId('task'), title, dueDate: '', assignee: '', done: false });
      })) {
        // mantém o foco no campo para adicionar várias
        requestAnimationFrame(() => body.querySelector(`[data-add-task="${lid}"] input[type="text"]`)?.focus());
      }
    };
  });
  body.querySelectorAll('[data-del-task]').forEach((b) => {
    b.onclick = () => {
      const [lid, tid] = b.dataset.delTask.split('|');
      const list = state.lists.find((x) => x.id === lid);
      const task = list?.tasks.find((t) => t.id === tid);
      if (!task) return;
      const ok = ctx.updateState((s) => {
        const l = s.lists.find((x) => x.id === lid);
        if (l) l.tasks = l.tasks.filter((t) => t.id !== tid);
      });
      if (ok) toast('Tarefa removida', { label: 'Desfazer', run: () => ctx.updateState((s) => s.lists.find((x) => x.id === lid)?.tasks.push(task)) });
    };
  });
  body.querySelectorAll('[data-edit-list]').forEach((b) => {
    b.onclick = () => {
      const list = state.lists.find((x) => x.id === b.dataset.editList);
      if (list) openListModal(ctx, list);
    };
  });
  body.querySelectorAll('[data-del-list]').forEach((b) => {
    b.onclick = () => {
      const list = state.lists.find((x) => x.id === b.dataset.delList);
      if (!list) return;
      if (!confirmAction(`Excluir a lista "${list.title}" e suas tarefas?`)) return;
      const idx = state.lists.findIndex((x) => x.id === list.id);
      const ok = ctx.updateState((s) => { s.lists = s.lists.filter((x) => x.id !== list.id); });
      if (ok) toast('Lista excluída', { label: 'Desfazer', run: () => ctx.updateState((s) => s.lists.splice(idx, 0, list)) });
    };
  });
  body.querySelectorAll('[data-task-due]').forEach((b) => {
    b.onclick = () => {
      const [lid, tid] = b.dataset.taskDue.split('|');
      openTaskDetail(ctx, lid, tid);
    };
  });
}

function foldHtml(list) {
  const total = list.tasks.length;
  const done = list.tasks.filter((t) => t.done).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const today = todayLocalISO();
  return `<details class="fold" data-list-id="${esc(list.id)}" ${openLists.has(list.id) ? 'open' : ''}>
    <summary>
      <span>${esc(list.title)}</span>
      <span class="fold-count">${done}/${total}</span>
      <span class="progress" style="width:64px;height:5px"><span class="progress-fill" style="width:${pct}%"></span></span>
      <span class="fold-chev">${icon('chevron')}</span>
    </summary>
    <div class="fold-body">
      ${list.notes ? `<p class="help-text note-text">${esc(list.notes)}</p>` : ''}
      ${list.tasks.map((t) => {
        const overdue = !t.done && t.dueDate && t.dueDate < today;
        return `<div class="check-row">
          <input type="checkbox" class="check-box" data-toggle-task="${esc(list.id)}|${esc(t.id)}" ${t.done ? 'checked' : ''} aria-label="${esc(t.title)}">
          <div class="check-body">
            <span class="check-title ${t.done ? 'done-text' : ''}">${esc(t.title)}</span>
            ${t.dueDate || t.assignee ? `<div class="check-meta">${t.dueDate ? `${formatDateBR(t.dueDate)} ${overdue ? '<span class="badge badge-warn">atrasada</span>' : ''}` : ''}${t.assignee ? ` · ${esc(t.assignee)}` : ''}</div>` : ''}
          </div>
          <button type="button" class="icon-btn" data-task-due="${esc(list.id)}|${esc(t.id)}" aria-label="Detalhes de ${esc(t.title)}">${icon('edit')}</button>
          <button type="button" class="icon-btn danger" data-del-task="${esc(list.id)}|${esc(t.id)}" aria-label="Excluir ${esc(t.title)}">${icon('trash')}</button>
        </div>`;
      }).join('')}
      <form class="inline-input" data-add-task="${esc(list.id)}" style="margin-top:.5rem">
        <input type="text" placeholder="Adicionar tarefa e Enter" aria-label="Nova tarefa em ${esc(list.title)}" maxlength="160">
        <button type="submit" class="btn btn-secondary btn-sm">${icon('plus')}</button>
      </form>
      <div class="btn-row" style="margin-top:.5rem">
        <button type="button" class="btn btn-ghost btn-sm" data-edit-list="${esc(list.id)}">Renomear / notas</button>
        <button type="button" class="btn btn-ghost btn-sm" data-del-list="${esc(list.id)}">Excluir lista</button>
      </div>
    </div>
  </details>`;
}

function openListModal(ctx, list) {
  const isNew = !list;
  openModal(isNew ? 'Nova lista' : 'Editar lista', `<form id="list-form" class="stack">
    <div class="form-field"><label for="l-title">Nome da lista</label><input id="l-title" type="text" maxlength="80" value="${esc(list?.title || '')}"></div>
    <div class="form-field"><label for="l-module">Seção</label>
      <select id="l-module">
        <option value="preparativos" ${list?.module !== 'cuidado' ? 'selected' : ''}>Preparativos</option>
        <option value="cuidado" ${list?.module === 'cuidado' ? 'selected' : ''}>Cuidado com a mãe</option>
      </select>
    </div>
    <div class="form-field"><label for="l-notes">Notas (opcional)</label><textarea id="l-notes" maxlength="1000">${esc(list?.notes || '')}</textarea></div>
    <p class="field-error" id="l-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="l-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#l-cancel').onclick = close;
    body.querySelector('#list-form').onsubmit = (e) => {
      e.preventDefault();
      const title = body.querySelector('#l-title').value.trim();
      const module = body.querySelector('#l-module').value;
      const notes = body.querySelector('#l-notes').value.trim();
      if (!title) { body.querySelector('#l-err').textContent = 'Informe o nome da lista.'; return; }
      const ok = ctx.updateState((s) => {
        if (isNew) s.lists.push({ id: generateId('list'), module, title, notes, tasks: [] });
        else {
          const target = s.lists.find((x) => x.id === list.id);
          if (target) Object.assign(target, { title, module, notes });
        }
      });
      if (ok) { if (isNew) openLists.add(ctx.state.lists.at(-1)?.id); close(); }
    };
  });
}

function openTaskDetail(ctx, lid, tid) {
  const list = ctx.state.lists.find((x) => x.id === lid);
  const task = list?.tasks.find((t) => t.id === tid);
  if (!task) return;
  openModal('Tarefa', `<form id="task-form" class="stack">
    <div class="form-field"><label for="t-title">Tarefa</label><input id="t-title" type="text" value="${esc(task.title)}" maxlength="160"></div>
    <div class="form-grid">
      <div class="form-field"><label for="t-due">Prazo (opcional)</label><input id="t-due" type="date" value="${esc(task.dueDate)}"></div>
      <div class="form-field"><label for="t-asg">Responsável (opcional)</label><input id="t-asg" type="text" value="${esc(task.assignee)}" maxlength="60"></div>
    </div>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="t-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#t-cancel').onclick = close;
    body.querySelector('#task-form').onsubmit = (e) => {
      e.preventDefault();
      const title = body.querySelector('#t-title').value.trim();
      if (!title) return;
      const ok = ctx.updateState((s) => {
        const l = s.lists.find((x) => x.id === lid);
        const t = l?.tasks.find((x) => x.id === tid);
        if (t) Object.assign(t, { title, dueDate: body.querySelector('#t-due').value, assignee: body.querySelector('#t-asg').value.trim() });
      });
      if (ok) close();
    };
  });
}

/* --------------------------- cuidado da mãe --------------------------- */

function renderCare(body, ctx, actions) {
  const { state } = ctx;
  const today = todayLocalISO();
  if (careDayISO > today) careDayISO = today;
  const day = careDayISO;
  const care = careDay(state, day);
  const water = waterTotalMl(care);
  const ref = state.careSettings?.waterRefMl || 2000;
  const pct = ref ? Math.min(100, Math.round((water / ref) * 100)) : 0;
  const week = careRange(state, today, 7);
  const waterAvg = Math.round(week.reduce((a, d) => a + d.water, 0) / week.length);
  const sleepDays = week.filter((d) => d.sleep !== null);
  const sleepAvg = sleepDays.length ? Math.round(sleepDays.reduce((a, d) => a + d.sleep, 0) / sleepDays.length) : null;
  const symptoms7 = symptomCounts(state, 7, today);
  const symptomTotal = Object.values(symptoms7).reduce((a, b) => a + b, 0);
  const isToday = day === today;

  actions.innerHTML = `<button type="button" class="btn btn-secondary" id="care-ref">${icon('droplet')} Referência de água</button>`;

  body.innerHTML = `
    <section class="card card-tight">
      <div class="hstack" style="justify-content:space-between">
        <div class="hstack">
          <button type="button" class="icon-btn" id="day-prev" aria-label="Dia anterior">${icon('arrowLeft')}</button>
          <div>
            <strong>${isToday ? 'Hoje' : formatDateBR(day)}</strong>
            <div class="help-text">${isToday ? formatDateBR(day) : formatRelativeDay(day, today)}</div>
          </div>
          <button type="button" class="icon-btn" id="day-next" aria-label="Próximo dia" ${isToday ? 'disabled' : ''}>${icon('arrowRight')}</button>
        </div>
        <div class="hstack">
          ${!isToday ? '<button type="button" class="btn btn-ghost btn-sm" id="day-today">Voltar para hoje</button>' : ''}
          <input type="date" id="day-pick" max="${today}" value="${day}" aria-label="Escolher dia" style="max-width:150px;padding:.35rem .5rem;border:1px solid var(--line-strong);border-radius:var(--r-pill);font:inherit;font-size:.8rem">
        </div>
      </div>
    </section>

    <div class="card-grid two">
      <section class="card tile-accent-sky">
        <div class="chart-head">
          <div><p class="eyebrow">Hidratação</p><h3 style="margin:0">${litersLabel(water)}</h3>
            <p class="help-text">${pct}% da referência de ${litersLabel(ref)} · média de ${litersLabel(waterAvg)} em 7 dias</p></div>
        </div>
        <div class="progress-row" style="margin:.4rem 0 .7rem"><div class="progress"><div class="progress-fill" style="width:${pct}%"></div></div><span class="progress-num">${pct}%</span></div>
        <div class="chip-row">
          ${[200, 250, 300, 500].map((ml) => `<button type="button" class="chip" data-water="${ml}">+${ml} mL</button>`).join('')}
          <button type="button" class="chip chip-add" id="water-other">Outro valor</button>
        </div>
        ${care.water.length ? `<details class="fold" style="margin-top:.7rem"><summary>Registros de água (${care.water.length}) <span class="fold-chev">›</span></summary>
          <div class="fold-body">${[...care.water].reverse().map((w) => `<div class="list-item"><div class="li-main"><strong class="mono-num">${w.ml} mL</strong> <span class="badge">${esc(w.time || '—')}</span></div>
            <button type="button" class="icon-btn danger" data-del-water="${w.id}" aria-label="Remover registro">${icon('trash')}</button></div>`).join('')}</div></details>` : ''}
      </section>

      <section class="card tile-accent-sky">
        <p class="eyebrow">Sono</p>
        <h3 style="margin:0">${care.sleepMinutes === null ? 'Sem registro' : formatDuration(care.sleepMinutes)}</h3>
        <p class="help-text">${isToday && careDay(state, addDaysISO(today, -1)).sleepMinutes !== null ? `Ontem: ${formatDuration(careDay(state, addDaysISO(today, -1)).sleepMinutes)} · ` : ''}${sleepAvg !== null ? `média de ${formatDuration(sleepAvg)}` : 'total do dia, incluindo cochilos se quiser'}</p>
        <div class="chip-row" style="margin-top:.6rem">
          ${[6, 7, 8].map((h) => `<button type="button" class="chip" data-sleep="${h * 60}">${h}h</button>`).join('')}
          <button type="button" class="chip chip-add" id="sleep-other">Outro</button>
          ${care.sleepMinutes !== null ? `<button type="button" class="chip" id="sleep-clear">Limpar</button>` : ''}
        </div>
      </section>

      <section class="card">
        <div class="chart-head"><div><p class="eyebrow">Bem-estar</p><h3 style="margin:0">Ocorrências</h3>
          <p class="help-text">${care.symptoms.length} neste dia · ${symptomTotal} nos últimos 7 dias</p></div></div>
        <div class="chip-row" style="margin-bottom:.5rem">
          ${SYMPTOMS.map((s) => `<button type="button" class="chip" data-symptom="${esc(s)}">${esc(s)}</button>`).join('')}
          <button type="button" class="chip chip-add" id="symptom-other">Outra</button>
        </div>
        ${care.symptoms.length ? care.symptoms.map((s) => `<div class="list-item"><div class="li-main"><strong>${esc(s.label)}</strong> <span class="badge">${esc(s.time || '—')}</span>
          ${s.notes ? `<div class="help-text note-text">${esc(s.notes)}</div>` : ''}</div>
          <button type="button" class="icon-btn danger" data-del-symptom="${s.id}" aria-label="Excluir ocorrência">${icon('trash')}</button></div>`).join('')
          : '<p class="help-text">Nenhuma ocorrência registrada neste dia.</p>'}
      </section>

      <section class="card" style="grid-column:1/-1">
        <div class="chart-head"><div><p class="eyebrow">Últimos 7 dias</p>
          <h3 style="margin:0">O que os registros mostram</h3>
          <p class="help-text">${waterAvg ? `Água: média de ${litersLabel(waterAvg)} por dia` : 'Sem registros de água'}${sleepAvg !== null ? ` · sono: média de ${formatDuration(sleepAvg)}` : ''}${symptomTotal ? ` · ${plural(symptomTotal, 'ocorrência', 'ocorrências')}` : ''}</p></div></div>
        <div class="card-grid two">
          <div>
            <p class="help-text">Água por dia</p>
            ${barChart(week.map((d) => ({ label: d.label, value: d.water, title: `${formatDateBR(d.day)}: ${litersLabel(d.water)}` })), { tone: 'sky', format: (v) => litersLabel(v), ariaLabel: 'Água nos últimos 7 dias' })}
          </div>
          <div>
            <p class="help-text">Sono por dia</p>
            ${barChart(week.map((d) => ({ label: d.label, value: d.sleep || 0, title: `${formatDateBR(d.day)}: ${d.sleep === null ? 'sem registro' : formatDuration(d.sleep)}` })), { format: (v) => formatDuration(v), ariaLabel: 'Sono nos últimos 7 dias' })}
          </div>
        </div>
        ${symptomTotal ? `<p class="help-text" style="margin-top:.7rem">Ocorrências: ${Object.entries(symptoms7).map(([k, v]) => `${esc(k)} (${v})`).join(' · ')}</p>` : ''}
      </section>
    </div>

    <div id="glucose-slot">${glucoseCardHtml(state)}</div>
  `;

  bindGlucoseCard(body, ctx);

  actions.querySelector('#care-ref').onclick = () => openRefModal(ctx);
  body.querySelector('#day-prev').onclick = () => { careDayISO = addDaysISO(day, -1); renderCuidadosView(body.closest('.view-root'), ctx); };
  body.querySelector('#day-next').onclick = () => {
    const next = addDaysISO(day, 1);
    if (next <= today) { careDayISO = next; renderCuidadosView(body.closest('.view-root'), ctx); }
  };
  body.querySelector('#day-today')?.addEventListener('click', () => { careDayISO = today; renderCuidadosView(body.closest('.view-root'), ctx); });
  body.querySelector('#day-pick').onchange = (e) => {
    if (parseLocalDate(e.target.value)) { careDayISO = e.target.value; renderCuidadosView(body.closest('.view-root'), ctx); }
  };
  body.querySelectorAll('[data-water]').forEach((b) => { b.onclick = () => addWater(ctx, Number(b.dataset.water), day); });
  body.querySelector('#water-other').onclick = () => {
    openModal('Registrar água', `<form id="w-form" class="stack">
      <div class="form-field"><label for="w-ml">Volume em mL</label><input id="w-ml" type="number" min="1" max="5000" step="10" inputmode="numeric" placeholder="ex.: 350"></div>
      <div class="btn-row"><button type="submit" class="btn btn-primary">Adicionar</button></div>
    </form>`, (b2, close) => {
      b2.querySelector('#w-form').onsubmit = (e) => {
        e.preventDefault();
        const ml = Number(b2.querySelector('#w-ml').value);
        if (!Number.isInteger(ml) || ml < 1 || ml > 5000) return;
        if (addWater(ctx, ml, day)) close();
      };
    });
  };
  body.querySelectorAll('[data-del-water]').forEach((b) => {
    b.onclick = () => {
      const entry = care.water.find((w) => w.id === b.dataset.delWater);
      if (!entry) return;
      const ok = ctx.updateState((s) => {
        const d = s.careDays[day];
        if (!d) return;
        d.water = d.water.filter((w) => w.id !== entry.id);
        if (!d.water.length && d.sleepMinutes === null && !d.symptoms.length) delete s.careDays[day];
      });
      if (ok) toast('Registro removido', { label: 'Desfazer', run: () => ctx.updateState((s) => { (s.careDays[day] ||= { water: [], sleepMinutes: null, symptoms: [] }).water.push(entry); }) });
    };
  });
  body.querySelectorAll('[data-sleep]').forEach((b) => { b.onclick = () => setCareSleep(ctx, day, Number(b.dataset.sleep)); });
  body.querySelector('#sleep-clear')?.addEventListener('click', () => setCareSleep(ctx, day, null));
  body.querySelector('#sleep-other').onclick = () => {
    openModal('Horas de sono', `<form id="s-form" class="form-grid">
      <div class="form-field"><label for="s-h">Horas</label><input id="s-h" type="number" min="0" max="24" step="1" value="${Math.floor((care.sleepMinutes || 0) / 60)}"></div>
      <div class="form-field"><label for="s-m">Minutos</label><input id="s-m" type="number" min="0" max="59" step="5" value="${(care.sleepMinutes || 0) % 60}"></div>
      <div class="btn-row form-field full"><button type="submit" class="btn btn-primary">Salvar</button></div>
    </form>`, (b2, close) => {
      b2.querySelector('#s-form').onsubmit = (e) => {
        e.preventDefault();
        const min = Number(b2.querySelector('#s-h').value) * 60 + Number(b2.querySelector('#s-m').value);
        if (!Number.isInteger(min) || min < 0 || min > 1440) return;
        if (setCareSleep(ctx, day, min)) close();
      };
    });
  };
  body.querySelectorAll('[data-symptom]').forEach((b) => { b.onclick = () => addSymptom(ctx, day, b.dataset.symptom); });
  body.querySelector('#symptom-other').onclick = () => {
    openModal('Outra ocorrência', `<form id="o-form" class="stack">
      <div class="form-field"><label for="o-label">O que aconteceu</label><input id="o-label" type="text" maxlength="60" placeholder="ex.: dor nas costas"></div>
      <div class="form-field"><label for="o-notes">Observação (opcional)</label><textarea id="o-notes" maxlength="500"></textarea></div>
      <p class="field-error" id="o-err" role="alert"></p>
      <div class="btn-row"><button type="submit" class="btn btn-primary">Registrar</button></div>
    </form>`, (b2, close) => {
      b2.querySelector('#o-form').onsubmit = (e) => {
        e.preventDefault();
        const label = b2.querySelector('#o-label').value.trim();
        if (!label) { b2.querySelector('#o-err').textContent = 'Escreva o que aconteceu.'; return; }
        if (addSymptom(ctx, day, label, b2.querySelector('#o-notes').value.trim())) close();
      };
    });
  };
  body.querySelectorAll('[data-del-symptom]').forEach((b) => {
    b.onclick = () => {
      const entry = care.symptoms.find((s) => s.id === b.dataset.delSymptom);
      if (!entry) return;
      const ok = ctx.updateState((s) => {
        const d = s.careDays[day];
        if (!d) return;
        d.symptoms = d.symptoms.filter((x) => x.id !== entry.id);
        if (!d.water.length && d.sleepMinutes === null && !d.symptoms.length) delete s.careDays[day];
      });
      if (ok) toast('Ocorrência removida', { label: 'Desfazer', run: () => ctx.updateState((s) => { (s.careDays[day] ||= { water: [], sleepMinutes: null, symptoms: [] }).symptoms.push(entry); }) });
    };
  });
}

function openRefModal(ctx) {
  const ref = ctx.state.careSettings?.waterRefMl || 2000;
  openModal('Referência de água', `<form id="ref-form" class="stack">
    <p class="help-text">É só uma referência pessoal para a barra de progresso. O app não calcula meta de saúde.</p>
    <div class="form-field"><label for="ref-ml">Referência diária (mL)</label><input id="ref-ml" type="number" min="0" max="20000" step="100" value="${ref}"></div>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="ref-off">Sem referência</button></div>
  </form>`, (body, close) => {
    const save = (ml) => {
      if (ctx.updateState((s) => { s.careSettings = { ...(s.careSettings || {}), waterRefMl: ml }; })) close();
    };
    body.querySelector('#ref-off').onclick = () => save(0);
    body.querySelector('#ref-form').onsubmit = (e) => {
      e.preventDefault();
      const ml = Number(body.querySelector('#ref-ml').value);
      if (!Number.isInteger(ml) || ml < 0 || ml > 20000) return;
      save(ml);
    };
  });
}


/* ------------------------------- parto ------------------------------- */

let partoTimer = null;

function stopPartoTimer() {
  if (partoTimer) {
    clearInterval(partoTimer);
    partoTimer = null;
  }
}

function renderParto(body, ctx, actions) {
  const { state } = ctx;
  stopPartoTimer();
  const stats = contractionStats(state.contractions, new Date());
  const today = todayLocalISO();

  actions.innerHTML = `<button type="button" class="btn btn-secondary" id="labor-guidance">${icon('note')} Orientação da equipe</button>`;

  body.innerHTML = `
    <section class="card contraction-card ${stats.open ? 'is-open' : ''}">
      <div class="contraction-main">
        <div>
          <p class="eyebrow">Contador de contrações</p>
          <h3 style="margin:0 0 .2rem">${stats.open ? 'Contração em andamento' : 'Toque quando começar'}</h3>
          <p class="help-text">${stats.open ? `Começou às ${esc(stats.open.time)}. Toque em Parou quando passar.` : 'Um toque marca o começo, outro marca o fim. O app calcula duração e intervalo.'}</p>
        </div>
        ${stats.open ? `<div class="contraction-readout" id="ctr-elapsed" aria-live="polite">${formatClock((Date.now() - stats.open.startAt.getTime()) / 1000)}</div>` : ''}
      </div>
      <div class="btn-row" style="margin-top:.6rem">
        ${stats.open
          ? '<button type="button" class="btn btn-danger btn-lg" id="ctr-stop">Parou</button>'
          : '<button type="button" class="btn btn-primary btn-lg" id="ctr-start">Começou</button>'}
        <button type="button" class="btn btn-secondary" id="ctr-manual">Registrar horários</button>
      </div>
    </section>

    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Na última hora</span><span class="stat-val">${stats.countLastHour}</span><span class="stat-note">contrações</span></div>
      <div class="stat"><span class="stat-label">Duração média</span><span class="stat-val">${stats.avgDuration !== null ? formatClock(stats.avgDuration) : '—'}</span><span class="stat-note">últimas 6</span></div>
      <div class="stat"><span class="stat-label">Intervalo médio</span><span class="stat-val">${stats.avgInterval !== null ? formatClock(stats.avgInterval) : '—'}</span><span class="stat-note">${stats.lastInterval !== null ? `último ${formatClock(stats.lastInterval)}` : 'entre começos'}</span></div>
      <div class="stat"><span class="stat-label">Total</span><span class="stat-val">${stats.count}</span><span class="stat-note">registradas</span></div>
    </div>

    <section class="card">
      <div class="section-head"><div><h3>Quando ir para a maternidade</h3>
        <p class="help-text">O app só mede. A hora de sair é combinada com a equipe de pré-natal.</p></div></div>
      <div class="guidance-box">
        ${state.laborGuidance
          ? `<p style="margin:0;white-space:pre-wrap">${esc(state.laborGuidance)}</p>`
          : `<p class="help-text" style="margin:0">Escreva aqui a orientação que a equipe passar (por exemplo, de quanto em quanto tempo ligar ou ir). Ela fica sempre nesta tela.</p>`}
        <button type="button" class="btn btn-ghost btn-sm" id="labor-guidance-2">${state.laborGuidance ? 'Editar' : 'Escrever orientação'}</button>
      </div>
      <p class="help-text" style="margin-top:.6rem">Se algo parecer diferente do combinado, ligue para a maternidade ou para o obstetra. Em emergência, SAMU 192.</p>
    </section>

    <section class="card">
      <div class="section-head"><div><h3>Histórico</h3><p class="help-text">Horário de início, duração e intervalo desde a anterior.</p></div>
        ${stats.items.length ? '<button type="button" class="btn btn-ghost btn-sm" id="ctr-clear">Limpar tudo</button>' : ''}</div>
      ${stats.items.length ? `<div class="table-wrap"><table><thead><tr><th>Começo</th><th class="num">Duração</th><th class="num">Intervalo</th><th></th></tr></thead><tbody>
        ${[...stats.items].reverse().slice(0, 40).map((c, idx) => {
          const i = stats.items.indexOf(c);
          const dur = c.endAt ? Math.round((c.endAt - c.startAt) / 1000) : null;
          const prev = stats.items[i - 1];
          const gap = prev ? Math.round((c.startAt - prev.startAt) / 1000) : null;
          return `<tr>
            <td>${formatDateBR(c.date)} <strong class="mono-num">${esc(c.time)}</strong>${c.date === today ? '' : ''}</td>
            <td class="num">${dur !== null ? formatClock(dur) : '<span class="badge badge-warn">em andamento</span>'}</td>
            <td class="num">${gap !== null && gap > 0 && gap <= 7200 ? formatClock(gap) : '—'}</td>
            <td><div class="btn-row">
              <button type="button" class="btn btn-ghost btn-sm" data-edit-ctr="${esc(c.id)}">Corrigir</button>
              <button type="button" class="icon-btn danger" data-del-ctr="${esc(c.id)}" aria-label="Excluir contração">${icon('trash')}</button>
            </div></td>
          </tr>`;
        }).join('')}
      </tbody></table></div>` : '<p class="help-text">Nenhuma contração registrada.</p>'}
    </section>
  `;

  if (stats.open) {
    partoTimer = setInterval(() => {
      const el = document.getElementById('ctr-elapsed');
      if (!el || !document.body.contains(el)) { stopPartoTimer(); return; }
      el.textContent = formatClock((Date.now() - stats.open.startAt.getTime()) / 1000);
    }, 1000);
  }

  body.querySelector('#ctr-start')?.addEventListener('click', () => {
    const rec = { id: `ctr-${Date.now().toString(36)}`, date: today, time: nowTimeHM(), endDate: '', endTime: '' };
    if (ctx.updateState((s) => s.contractions.push(rec))) toast(`Contração iniciada às ${rec.time}`);
  });
  body.querySelector('#ctr-stop')?.addEventListener('click', () => {
    const open = stats.open;
    if (!open) return;
    const ok = ctx.updateState((s) => {
      const c = s.contractions.find((x) => x.id === open.id);
      if (c) { c.endDate = today; c.endTime = nowTimeHM(); }
    });
    if (ok) {
      const dur = Math.round((new Date(`${today}T${nowTimeHM()}:00`) - open.startAt) / 1000);
      toast(`Contração de ${formatClock(dur)} registrada`);
    }
  });
  body.querySelector('#ctr-manual').onclick = () => openContractionModal(ctx, null);
  const editGuidance = () => openGuidanceModal(ctx);
  actions.querySelector('#labor-guidance').onclick = editGuidance;
  body.querySelector('#labor-guidance-2').onclick = editGuidance;
  body.querySelectorAll('[data-edit-ctr]').forEach((b) => {
    b.onclick = () => {
      const c = state.contractions.find((x) => x.id === b.dataset.editCtr);
      if (c) openContractionModal(ctx, c);
    };
  });
  body.querySelectorAll('[data-del-ctr]').forEach((b) => {
    b.onclick = () => {
      const c = state.contractions.find((x) => x.id === b.dataset.delCtr);
      if (!c) return;
      const idx = state.contractions.findIndex((x) => x.id === c.id);
      const ok = ctx.updateState((s) => { s.contractions = s.contractions.filter((x) => x.id !== c.id); });
      if (ok) toast('Contração excluída', { label: 'Desfazer', run: () => ctx.updateState((s) => s.contractions.splice(idx, 0, c)) });
    };
  });
  body.querySelector('#ctr-clear')?.addEventListener('click', () => {
    if (!confirmAction('Apagar todas as contrações registradas?')) return;
    const backup = [...state.contractions];
    const ok = ctx.updateState((s) => { s.contractions = []; });
    if (ok) toast('Histórico limpo', { label: 'Desfazer', run: () => ctx.updateState((s) => { s.contractions = backup; }) });
  });
}

function openGuidanceModal(ctx) {
  openModal('Orientação da equipe', `<form id="guide-form" class="stack">
    <p class="help-text">Copie aqui o que a equipe combinou com vocês. Fica visível na aba Parto, sem internet.</p>
    <div class="form-field"><label for="g-text">Orientação</label><textarea id="g-text" maxlength="800" placeholder="ex.: ligar para a maternidade quando as contrações estiverem de 5 em 5 minutos">${esc(ctx.state.laborGuidance)}</textarea></div>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="g-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#g-cancel').onclick = close;
    body.querySelector('#guide-form').onsubmit = (e) => {
      e.preventDefault();
      if (ctx.updateState((s) => { s.laborGuidance = body.querySelector('#g-text').value.trim(); })) close();
    };
  });
}

function openContractionModal(ctx, existing) {
  const c = existing || { date: todayLocalISO(), time: nowTimeHM(), endDate: todayLocalISO(), endTime: nowTimeHM() };
  openModal(existing ? 'Corrigir contração' : 'Registrar horários', `<form id="ctr-form" class="form-grid">
    <div class="form-field"><label for="c-date">Começo — data</label><input id="c-date" type="date" value="${esc(c.date)}"></div>
    <div class="form-field"><label for="c-time">Começo — hora</label><input id="c-time" type="time" value="${esc(c.time)}"></div>
    <div class="form-field"><label for="c-edate">Fim — data</label><input id="c-edate" type="date" value="${esc(c.endDate || c.date)}"></div>
    <div class="form-field"><label for="c-etime">Fim — hora</label><input id="c-etime" type="time" value="${esc(c.endTime || '')}"></div>
    <p class="field-error form-field full" id="c-err" role="alert"></p>
    <div class="btn-row form-field full"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="c-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#c-cancel').onclick = close;
    body.querySelector('#ctr-form').onsubmit = (e) => {
      e.preventDefault();
      const date = body.querySelector('#c-date').value;
      const time = body.querySelector('#c-time').value;
      const endDate = body.querySelector('#c-edate').value;
      const endTime = body.querySelector('#c-etime').value;
      const err = body.querySelector('#c-err');
      if (!date || !time) { err.textContent = 'Informe o começo.'; return; }
      if (endTime) {
        const start = new Date(`${date}T${time}:00`);
        const end = new Date(`${endDate || date}T${endTime}:00`);
        if (!(end > start)) { err.textContent = 'O fim precisa ser depois do começo.'; return; }
      }
      const rec = { id: existing?.id || `ctr-${Date.now().toString(36)}`, date, time, endDate: endTime ? endDate || date : '', endTime };
      const ok = ctx.updateState((s) => {
        if (existing) s.contractions = s.contractions.map((x) => (x.id === existing.id ? rec : x));
        else s.contractions.push(rec);
      });
      if (ok) close();
    };
  });
}
