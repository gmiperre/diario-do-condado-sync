import {
  todayLocalISO, formatDateBR, formatDuration, formatRelativeDay, addDaysISO,
  routineDaySummary, routineRangeSeries, sleepMinutesOf, lastBathDaysAgo, ROUTINE_KINDS,
  vaccineSummary, parseLocalDate, diaperStockSummary, DIAPER_SIZES, nowTimeHM, plural } from '../calculations.js';
import { escapeHtml as esc, openModal, confirmAction, toast } from '../components.js';
import { icon } from '../icons.js';
import { barChart, lineChart } from '../charts.js';
import { generateId } from '../state.js';
import { quickLog, startSleep, stopSleep, sleepElapsedMinutes, removeLogWithUndo } from '../actions.js';

let tab = 'rotina';
let filter = 'all';
const openDays = new Set([todayLocalISO()]);

const METHODS = ['Peito', 'Leite materno extraído', 'Fórmula', 'Outro'];
const SIDES = ['Esquerdo', 'Direito', 'Ambos'];
const DIAPERS = ['Xixi', 'Cocô', 'Xixi e cocô', 'Seca'];

const VACCINE_SUGGESTIONS = [
  'BCG', 'Hepatite B', 'Pentavalente', 'VIP (poliomielite)', 'VOP', 'Pneumocócica 10',
  'Rotavírus', 'Meningocócica C', 'Tríplice viral', 'Varicela', 'Febre amarela', 'Influenza', 'dTpa',
];

export function renderBebeView(root, ctx) {
  if (ctx.section) { tab = ctx.section; ctx.section = undefined; }

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Diário de bordo</p>
        <h2 class="page-title">Bebê</h2>
        <p class="page-subtitle">Rotina registrada em um toque, com leitura do que os dados mostram, e o registro de vacinas.</p>
      </div>
      <div class="btn-row" id="bebe-actions"></div>
    </div>
    <div class="tabs" role="tablist">
      <button type="button" class="tab-btn ${tab === 'rotina' ? 'active' : ''}" data-tab="rotina" role="tab" aria-selected="${tab === 'rotina'}">Rotina</button>
      <button type="button" class="tab-btn ${tab === 'crescimento' ? 'active' : ''}" data-tab="crescimento" role="tab" aria-selected="${tab === 'crescimento'}">Crescimento</button>
      <button type="button" class="tab-btn ${tab === 'vacinas' ? 'active' : ''}" data-tab="vacinas" role="tab" aria-selected="${tab === 'vacinas'}">Vacinas</button>
    </div>
    <div id="bebe-body"></div>
  `;

  root.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => { tab = b.dataset.tab; renderBebeView(root, ctx); };
  });

  const body = root.querySelector('#bebe-body');
  const actions = root.querySelector('#bebe-actions');
  if (tab === 'rotina') renderRotina(body, ctx, actions);
  else if (tab === 'crescimento') renderCrescimento(body, ctx, actions);
  else renderVacinas(body, ctx, actions);
}

/* ------------------------------- rotina ------------------------------- */

function renderRotina(body, ctx, actions) {
  const { state } = ctx;
  const today = todayLocalISO();
  const summary = routineDaySummary(state.routineLogs, today);
  const week = routineRangeSeries(state.routineLogs, today, 7);
  const activeMin = sleepElapsedMinutes(state.activeSleep);
  const bathDays = lastBathDaysAgo(state.routineLogs, today);
  const mamadasWeek = week.reduce((a, d) => a + d.mamadas, 0);
  const trocasWeek = week.reduce((a, d) => a + d.trocas, 0);

  actions.innerHTML = `
    <button type="button" class="btn btn-secondary" id="log-detail">${icon('edit')} Registro com detalhes</button>
  `;

  const days = [...new Set(state.routineLogs.map((l) => l.date))].sort().reverse();

  body.innerHTML = `
    ${state.activeSleep ? `<div class="alert-banner" style="display:flex;align-items:center;gap:.6rem;background:var(--sky-tint);border-color:#CFDEEB;color:var(--sky)">
      <strong>${icon('moon')} Sono em andamento</strong>
      <span>desde ${esc(state.activeSleep.time)} (${formatDuration(activeMin)})</span>
      <button type="button" class="btn btn-primary btn-sm right" id="sleep-stop">Encerrar</button>
    </div>` : ''}

    ${(() => {
      const stock = diaperStockSummary(state, today);
      const days = stock.daysLeft;
      const alert = days !== null && days <= 5;
      return `<section class="card card-tight stock-card">
        <div class="hstack" style="justify-content:space-between;flex-wrap:wrap">
          <div>
            <p class="eyebrow">Estoque de fraldas · tamanho ${esc(stock.size)}</p>
            <h3 style="margin:0">${stock.remaining} <small style="font-size:.75rem;font-weight:600;color:var(--ink-faint)">restantes</small></h3>
            <p class="help-text">${stock.initial ? `${stock.used} ${stock.used === 1 ? 'usada' : 'usadas'} desde a última contagem${stock.avg ? ` · média de ${stock.avg.toFixed(1)} por dia` : ''}` : 'Informe quantas fraldas você tem para o app descontar a cada troca.'}
              ${days !== null ? ` · <strong>${days < 1 ? 'menos de 1 dia' : `cerca de ${plural(Math.floor(days), 'dia', 'dias')}`}</strong>` : ''}</p>
          </div>
          <div class="btn-row">
            ${alert ? '<span class="badge badge-warn">hora de pesquisar oferta</span>' : ''}
            <button type="button" class="btn btn-secondary btn-sm" id="stock-edit">Ajustar</button>
            ${alert ? '<button type="button" class="btn btn-ghost btn-sm" data-goto-enxoval>Ver enxoval</button>' : ''}
          </div>
        </div>
      </section>`;
    })()}

    <div class="quick-grid" aria-label="Registro rápido">
      ${Object.entries(ROUTINE_KINDS).map(([kind, meta]) => `
        <button type="button" class="quick tone-${meta.tone}" data-quick="${kind}">
          <span class="quick-icon">${icon(meta.icon)}</span>
          <strong>${kind === 'sono' && state.activeSleep ? 'Encerrar sono' : meta.label}</strong>
          <small>${kind === 'sono' ? (state.activeSleep ? formatDuration(activeMin) : 'iniciar cronômetro') : kind === 'mamada' ? 'peito, agora' : kind === 'troca' ? 'xixi, agora' : kind === 'banho' ? 'agora' : 'escrever'}</small>
          <span class="quick-plus">${kind === 'sono' && state.activeSleep ? '■' : '+'}</span>
        </button>`).join('')}
    </div>

    <div class="stat-strip" style="margin-top:1rem">
      <div class="stat">
        <span class="stat-label">Mamadas hoje</span>
        <span class="stat-val">${summary.mamadas.count}</span>
        <span class="stat-note">${summary.mamadas.sinceLast !== null ? `última há ${formatDuration(summary.mamadas.sinceLast)}` : 'sem registro hoje'}${summary.mamadas.totalMl ? ` · ${summary.mamadas.totalMl} mL` : ''}</span>
      </div>
      <div class="stat">
        <span class="stat-label">Trocas hoje</span>
        <span class="stat-val">${summary.trocas.count}</span>
        <span class="stat-note">${summary.trocas.xixi} xixi · ${summary.trocas.coco} cocô</span>
      </div>
      <div class="stat">
        <span class="stat-label">Sono hoje</span>
        <span class="stat-val">${summary.sono.count ? formatDuration(summary.sono.total) : '—'}</span>
        <span class="stat-note">${summary.sono.count ? `${summary.sono.count} período(s) · maior ${formatDuration(summary.sono.longest)}` : 'nada registrado'}</span>
      </div>
      <div class="stat">
        <span class="stat-label">Último banho</span>
        <span class="stat-val">${bathDays === null ? '—' : bathDays === 0 ? 'hoje' : `${bathDays}d`}</span>
        <span class="stat-note">${summary.banhos.count ? `hoje às ${esc(summary.banhos.lastTime)}` : 'sem banho hoje'}</span>
      </div>
    </div>

    <section class="card">
      <div class="section-head"><div><h3>O que os registros mostram</h3><p class="help-text">Comparação com a própria rotina dos últimos 7 dias.</p></div></div>
      <div class="card-grid">
        <div>
          <p class="help-text"><strong>${mamadasWeek}</strong> mamadas em 7 dias · média ${(mamadasWeek / 7).toFixed(1)}/dia</p>
          ${barChart(week.map((d) => ({ label: d.label, value: d.mamadas, title: `${formatDateBR(d.day)}: ${d.mamadas}` })), { tone: '', ariaLabel: 'Mamadas por dia' })}
        </div>
        <div>
          <p class="help-text"><strong>${trocasWeek}</strong> trocas em 7 dias · média ${(trocasWeek / 7).toFixed(1)}/dia</p>
          ${barChart(week.map((d) => ({ label: d.label, value: d.trocas, title: `${formatDateBR(d.day)}: ${d.trocas}` })), { tone: 'gold', ariaLabel: 'Trocas por dia' })}
        </div>
        <div>
          <p class="help-text"><strong>${formatDuration(week.reduce((a, d) => a + d.sonoMin, 0))}</strong> de sono em 7 dias</p>
          ${barChart(week.map((d) => ({ label: d.label, value: d.sonoMin, title: `${formatDateBR(d.day)}: ${formatDuration(d.sonoMin)}` })), { tone: 'sky', format: (v) => formatDuration(v), ariaLabel: 'Sono por dia' })}
        </div>
      </div>
      <div style="margin-top:.8rem">
        ${summary.mamadas.avgGap ? `<div class="insight"><span class="insight-icon">${icon('clock')}</span><div class="insight-body"><strong>Intervalo médio entre mamadas hoje: ${formatDuration(summary.mamadas.avgGap)}</strong><small>${summary.mamadas.count} mamadas registradas${summary.mamadas.methods ? ` · ${Object.entries(summary.mamadas.methods).map(([k, v]) => `${k} (${v})`).join(', ')}` : ''}</small></div></div>` : ''}
        ${summary.sono.last ? `<div class="insight"><span class="insight-icon">${icon('moon')}</span><div class="insight-body"><strong>Último sono: ${esc(summary.sono.last.time)}–${esc(summary.sono.last.endTime || 'em andamento')}</strong><small>${formatDuration(sleepMinutesOf(summary.sono.last))}</small></div></div>` : ''}
        ${summary.trocas.lastTime ? `<div class="insight"><span class="insight-icon">${icon('diaper')}</span><div class="insight-body"><strong>Última troca às ${esc(summary.trocas.lastTime)}</strong><small>${summary.trocas.count} no dia</small></div></div>` : ''}
      </div>
    </section>

    <section class="card">
      <div class="section-head">
        <div><h3>Histórico</h3><p class="help-text">Cada linha mostra o que foi registrado, não só o horário.</p></div>
        <div class="chip-row">
          <button type="button" class="chip ${filter === 'all' ? 'active' : ''}" data-filter="all">Todos</button>
          ${Object.entries(ROUTINE_KINDS).map(([k, m]) => `<button type="button" class="chip ${filter === k ? 'active' : ''}" data-filter="${k}">${m.label}</button>`).join('')}
        </div>
      </div>
      ${days.length ? days.map((day) => {
        const logs = state.routineLogs.filter((l) => l.date === day && (filter === 'all' || l.kind === filter)).sort((a, b) => (b.time || '').localeCompare(a.time || ''));
        if (!logs.length) return '';
        const s = routineDaySummary(state.routineLogs, day);
        return `<details class="fold" data-day="${day}" ${openDays.has(day) ? 'open' : ''}>
          <summary>
            <span>${formatRelativeDay(day, today).replace(/^./, (c) => c.toLocaleUpperCase('pt-BR'))} <span class="fold-count">${formatDateBR(day)}</span></span>
            <span class="fold-count">${s.mamadas.count} mamadas · ${s.trocas.count} trocas · ${s.sono.count ? formatDuration(s.sono.total) : 'sem sono'}</span>
            <span class="fold-chev">${icon('chevron')}</span>
          </summary>
          <div class="fold-body">
            <div class="timeline">
              ${logs.map((l) => `<div class="tl-item tone-${ROUTINE_KINDS[l.kind]?.tone || ''}">
                <span class="tl-time">${esc(l.time || '—')}</span>
                <div class="tl-body"><strong>${ROUTINE_KINDS[l.kind]?.label || 'Registro'}</strong> ${logDetail(l)}
                  ${l.notes ? `<div class="help-text note-text">${esc(l.notes)}</div>` : ''}
                </div>
                <div class="tl-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-edit-log="${l.id}">Editar</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-del-log="${l.id}">Excluir</button>
                </div>
              </div>`).join('')}
            </div>
          </div>
        </details>`;
      }).join('') : `<div class="empty-state"><img src="assets/sprites/moon.svg" class="sprite sprite-md" alt=""><p>Nenhum registro ainda.</p><p class="help-text">Use os atalhos acima: cada toque registra com o horário atual.</p></div>`}
    </section>
  `;

  body.querySelectorAll('details.fold').forEach((d) => {
    d.addEventListener('toggle', () => { if (d.open) openDays.add(d.dataset.day); else openDays.delete(d.dataset.day); });
  });
  body.querySelectorAll('[data-filter]').forEach((b) => {
    b.onclick = () => { filter = b.dataset.filter; renderBebeView(body.closest('.view-root'), ctx); };
  });
  body.querySelectorAll('[data-quick]').forEach((b) => {
    b.onclick = () => {
      const kind = b.dataset.quick;
      if (kind === 'sono') { state.activeSleep ? stopSleep(ctx) : startSleep(ctx); return; }
      if (kind === 'anotacao') { openLogModal(ctx, 'anotacao', null); return; }
      quickLog(ctx, kind, kind === 'mamada' ? { method: 'Peito' } : kind === 'troca' ? { diaper: 'Xixi' } : {});
    };
  });
  body.querySelector('#sleep-stop')?.addEventListener('click', () => stopSleep(ctx));
  body.querySelector('#stock-edit').onclick = () => openStockModal(ctx);
  body.querySelector('[data-goto-enxoval]')?.addEventListener('click', () => ctx.navigate('enxoval'));
  actions.querySelector('#log-detail').onclick = () => openTypeChooser(ctx);
  body.querySelectorAll('[data-edit-log]').forEach((b) => {
    b.onclick = () => {
      const log = state.routineLogs.find((l) => l.id === b.dataset.editLog);
      if (log) openLogModal(ctx, log.kind, log);
    };
  });
  body.querySelectorAll('[data-del-log]').forEach((b) => {
    b.onclick = () => {
      const log = state.routineLogs.find((l) => l.id === b.dataset.delLog);
      if (log && confirmAction('Excluir este registro?')) removeLogWithUndo(ctx, log);
    };
  });
}

function logDetail(log) {
  const parts = [];
  if (log.kind === 'mamada') {
    if (log.method) parts.push(esc(log.method));
    if (log.side) parts.push(esc(log.side));
    if (Number.isInteger(log.volumeMl)) parts.push(`${log.volumeMl} mL`);
  }
  if (log.kind === 'troca' && log.diaper) parts.push(esc(log.diaper));
  if (log.kind === 'sono') {
    const dur = sleepMinutesOf(log);
    parts.push(`até ${log.endDate && log.endDate !== log.date ? `${formatDateBR(log.endDate)} ` : ''}${esc(log.endTime || '—')}`);
    if (dur !== null) parts.push(formatDuration(dur));
  }
  return parts.length ? `<span class="badge">${parts.join(' · ')}</span>` : '';
}

function openTypeChooser(ctx) {
  openModal('Registrar com detalhes', `<div class="quick-grid">
    ${Object.entries(ROUTINE_KINDS).map(([k, m]) => `<button type="button" class="quick tone-${m.tone}" data-pick="${k}"><span class="quick-icon">${icon(m.icon)}</span><strong>${m.label}</strong><small>abrir formulário</small></button>`).join('')}
  </div>`, (body, close) => {
    body.querySelectorAll('[data-pick]').forEach((b) => {
      b.onclick = () => { close(); openLogModal(ctx, b.dataset.pick, null); };
    });
  });
}

export function openLogModal(ctx, kind, existing) {
  const now = new Date();
  const r = existing || { date: todayLocalISO(), time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, endDate: todayLocalISO(), endTime: '', notes: '' };
  const opts = (arr, v) => arr.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
  const title = existing ? `Editar ${ROUTINE_KINDS[kind].label.toLowerCase()}` : `Registrar ${ROUTINE_KINDS[kind].label.toLowerCase()}`;

  openModal(title, `<form id="log-form" class="stack" novalidate>
    <div class="form-grid">
      <div class="form-field"><label for="lg-date">${kind === 'sono' ? 'Início — data' : 'Data'}</label><input id="lg-date" type="date" value="${esc(r.date)}" required></div>
      <div class="form-field"><label for="lg-time">${kind === 'sono' ? 'Início — hora' : 'Hora'}</label><input id="lg-time" type="time" value="${esc(r.time)}" required></div>
      ${kind === 'sono' ? `<div class="form-field"><label for="lg-edate">Fim — data</label><input id="lg-edate" type="date" value="${esc(r.endDate || r.date)}"></div>
        <div class="form-field"><label for="lg-etime">Fim — hora</label><input id="lg-etime" type="time" value="${esc(r.endTime)}"></div>` : ''}
    </div>
    ${kind === 'mamada' ? `<div class="form-field"><label for="lg-method">Tipo de mamada</label><select id="lg-method">${opts(METHODS, r.method || 'Peito')}</select></div>
      <div class="form-grid">
        <div class="form-field" id="side-field"><label for="lg-side">Lado</label><select id="lg-side">${opts(SIDES, r.side)}</select></div>
        <div class="form-field" id="vol-field"><label for="lg-volume">Volume (mL)</label><input id="lg-volume" type="number" min="1" max="2000" step="1" value="${Number.isInteger(r.volumeMl) ? r.volumeMl : ''}" placeholder="opcional"></div>
      </div>` : ''}
    ${kind === 'troca' ? `<div class="form-field"><label>Tipo de troca</label><div class="chip-row" id="lg-diaper">${DIAPERS.map((d) => `<button type="button" class="chip ${d === (r.diaper || 'Xixi') ? 'active' : ''}" data-d="${d}">${d}</button>`).join('')}</div></div>` : ''}
    <div class="form-field"><label for="lg-notes">${kind === 'anotacao' ? 'Anotação' : 'Notas (opcional)'}</label><textarea id="lg-notes" maxlength="2000">${esc(r.notes || '')}</textarea></div>
    <p class="field-error" id="lg-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="lg-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    const el = (id) => body.querySelector(`#lg-${id}`);
    const val = (id) => el(id)?.value.trim() || '';
    let diaper = r.diaper || 'Xixi';
    body.querySelectorAll('[data-d]').forEach((b) => {
      b.onclick = () => {
        diaper = b.dataset.d;
        body.querySelectorAll('[data-d]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    const syncMethod = () => {
      if (kind !== 'mamada') return;
      const m = val('method');
      el('side-field').hidden = m !== 'Peito';
      el('vol-field').hidden = !m || m === 'Peito';
    };
    el('method')?.addEventListener('change', syncMethod);
    syncMethod();
    el('cancel').onclick = close;

    body.querySelector('#log-form').onsubmit = (e) => {
      e.preventDefault();
      const date = val('date');
      const time = val('time');
      const err = el('err');
      if (!date || !time) { err.textContent = 'Informe data e hora.'; return; }
      const rec = {
        id: existing?.id || generateId('log'),
        kind, date, time,
        endDate: '', endTime: '',
        notes: val('notes'),
      };
      if (kind === 'sono') {
        rec.endDate = val('edate') || date;
        rec.endTime = val('etime');
        const dur = rec.endTime ? sleepMinutesOf(rec) : null;
        if (rec.endTime && (dur === null || dur < 0)) { err.textContent = 'O fim precisa ser depois do início. Se passou da meia-noite, ajuste a data de fim.'; return; }
      }
      if (kind === 'mamada') {
        rec.method = val('method');
        rec.side = rec.method === 'Peito' ? val('side') : '';
        const v = val('volume');
        if (v && rec.method !== 'Peito') {
          const n = Number(v);
          if (!Number.isSafeInteger(n) || n < 1) { err.textContent = 'Volume precisa ser um número inteiro positivo.'; return; }
          rec.volumeMl = n;
        }
      }
      if (kind === 'troca') rec.diaper = diaper;
      if (kind === 'anotacao' && !rec.notes) { err.textContent = 'Escreva a anotação.'; return; }

      const ok = ctx.updateState((s) => {
        if (existing) s.routineLogs = s.routineLogs.map((x) => (x.id === existing.id ? rec : x));
        else s.routineLogs.push(rec);
      });
      if (ok) { openDays.add(rec.date); close(); }
    };
  });
}

/* ------------------------------- vacinas ------------------------------- */

function renderVacinas(body, ctx, actions) {
  const { state } = ctx;
  const today = todayLocalISO();
  const vac = vaccineSummary(state.vaccines, today);

  actions.innerHTML = `<button type="button" class="btn btn-primary" id="new-vaccine">${icon('plus')} Vacina</button>`;

  body.innerHTML = `
    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Aplicadas</span><span class="stat-val">${vac.applied.length}</span><span class="stat-note">registradas com data</span></div>
      <div class="stat"><span class="stat-label">Previstas</span><span class="stat-val">${vac.planned.length}</span><span class="stat-note">${vac.next ? `próxima: ${formatDateBR(vac.next.date)}` : 'nenhuma futura'}</span></div>
      <div class="stat"><span class="stat-label">Sem data</span><span class="stat-val">${vac.undated.length}</span><span class="stat-note">anotadas para depois</span></div>
    </div>

    <section class="card">
      <div class="section-head"><div><h3>Registrar rápido</h3><p class="help-text">Toque no nome para abrir o registro com esse nome preenchido.</p></div></div>
      <div class="chip-row">
        ${VACCINE_SUGGESTIONS.map((v) => `<button type="button" class="chip" data-sug="${esc(v)}">+ ${esc(v)}</button>`).join('')}
      </div>
    </section>

    <section class="card">
      <div class="section-head"><div><h3>Caderneta</h3><p class="help-text">O calendário é definido pela caderneta e pela equipe de saúde; aqui fica o seu registro.</p></div></div>
      ${state.vaccines.length ? [...state.vaccines]
        .sort((a, b) => (b.date || '0000').localeCompare(a.date || '0000'))
        .map((v) => {
          const applied = v.date && v.date <= today;
          return `<div class="list-item">
            <div class="li-main">
              <div class="hstack" style="gap:.4rem">
                <strong>${esc(v.name)}</strong>
                ${v.dose ? `<span class="badge">${esc(v.dose)}</span>` : ''}
                <span class="badge ${applied ? 'badge-ok' : v.date ? 'badge-sky' : ''}">${applied ? 'aplicada' : v.date ? 'prevista' : 'sem data'}</span>
              </div>
              <div class="help-text">${v.date ? `${formatDateBR(v.date)}${v.date > today ? ` · ${formatRelativeDay(v.date, today)}` : ''}` : 'sem data definida'}${v.place ? ` · ${esc(v.place)}` : ''}${v.batch ? ` · lote ${esc(v.batch)}` : ''}</div>
              ${v.notes ? `<div class="help-text note-text">${esc(v.notes)}</div>` : ''}
            </div>
            <div class="btn-row">
              ${!applied ? `<button type="button" class="btn btn-secondary btn-sm" data-apply="${v.id}">Aplicada hoje</button>` : ''}
              <button type="button" class="icon-btn" data-edit-vac="${v.id}" aria-label="Editar ${esc(v.name)}">${icon('edit')}</button>
              <button type="button" class="icon-btn danger" data-del-vac="${v.id}" aria-label="Excluir ${esc(v.name)}">${icon('trash')}</button>
            </div>
          </div>`;
        }).join('')
        : `<div class="empty-state">${icon('syringe')}<p>Nenhuma vacina registrada.</p><p class="help-text">Comece pelo atalho acima quando a primeira dose for aplicada.</p></div>`}
    </section>
  `;

  actions.querySelector('#new-vaccine').onclick = () => openVaccineModal(ctx, null);
  body.querySelectorAll('[data-sug]').forEach((b) => { b.onclick = () => openVaccineModal(ctx, { name: b.dataset.sug }); });
  body.querySelectorAll('[data-edit-vac]').forEach((b) => {
    b.onclick = () => {
      const v = state.vaccines.find((x) => x.id === b.dataset.editVac);
      if (v) openVaccineModal(ctx, v);
    };
  });
  body.querySelectorAll('[data-apply]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.apply;
      const before = state.vaccines.find((x) => x.id === id);
      const ok = ctx.updateState((s) => {
        const v = s.vaccines.find((x) => x.id === id);
        if (v) { v.date = today; }
      });
      if (ok) toast('Vacina marcada como aplicada hoje', { label: 'Desfazer', run: () => ctx.updateState((s) => { const v = s.vaccines.find((x) => x.id === id); if (v) v.date = before.date; }) });
    };
  });
  body.querySelectorAll('[data-del-vac]').forEach((b) => {
    b.onclick = () => {
      const v = state.vaccines.find((x) => x.id === b.dataset.delVac);
      if (!v || !confirmAction(`Excluir o registro de ${v.name}?`)) return;
      const ok = ctx.updateState((s) => { s.vaccines = s.vaccines.filter((x) => x.id !== v.id); });
      if (ok) toast('Vacina excluída', { label: 'Desfazer', run: () => ctx.updateState((s) => s.vaccines.push(v)) });
    };
  });
}

function openVaccineModal(ctx, existing) {
  const v = { name: '', dose: '', date: todayLocalISO(), place: '', batch: '', notes: '', ...(existing || {}) };
  const isNew = !existing?.id;
  openModal(isNew ? 'Nova vacina' : 'Editar vacina', `<form id="vac-form" class="stack">
    <div class="form-field"><label for="v-name">Vacina</label><input id="v-name" type="text" maxlength="80" value="${esc(v.name)}" placeholder="ex.: Pentavalente" list="vac-list">
      <datalist id="vac-list">${VACCINE_SUGGESTIONS.map((s) => `<option value="${esc(s)}"></option>`).join('')}</datalist>
    </div>
    <div class="form-grid">
      <div class="form-field"><label for="v-dose">Dose</label><input id="v-dose" type="text" maxlength="40" value="${esc(v.dose)}" placeholder="1ª, 2ª, reforço"></div>
      <div class="form-field"><label for="v-date">Data</label><input id="v-date" type="date" value="${esc(v.date)}"></div>
    </div>
    <div class="form-grid">
      <div class="form-field"><label for="v-place">Local (opcional)</label><input id="v-place" type="text" maxlength="80" value="${esc(v.place)}"></div>
      <div class="form-field"><label for="v-batch">Lote (opcional)</label><input id="v-batch" type="text" maxlength="40" value="${esc(v.batch)}"></div>
    </div>
    <div class="form-field"><label for="v-notes">Notas (opcional)</label><textarea id="v-notes" maxlength="500">${esc(v.notes)}</textarea></div>
    <p class="field-error" id="v-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="v-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#v-cancel').onclick = close;
    body.querySelector('#vac-form').onsubmit = (e) => {
      e.preventDefault();
      const name = body.querySelector('#v-name').value.trim();
      if (!name) { body.querySelector('#v-err').textContent = 'Informe o nome da vacina.'; return; }
      const rec = {
        id: existing?.id || generateId('vac'),
        name,
        dose: body.querySelector('#v-dose').value.trim(),
        date: body.querySelector('#v-date').value,
        place: body.querySelector('#v-place').value.trim(),
        batch: body.querySelector('#v-batch').value.trim(),
        notes: body.querySelector('#v-notes').value.trim(),
      };
      const ok = ctx.updateState((s) => {
        if (existing?.id) s.vaccines = s.vaccines.map((x) => (x.id === existing.id ? rec : x));
        else s.vaccines.push(rec);
      });
      if (ok) close();
    };
  });
}

/* ----------------------------- crescimento ----------------------------- */

let growthMetric = 'weightG';

const METRICS = {
  weightG: { label: 'Peso', format: (v) => `${(v / 1000).toFixed(2).replace('.', ',')} kg` },
  heightCm: { label: 'Altura', format: (v) => `${String(v).replace('.', ',')} cm` },
  headCm: { label: 'Perímetro', format: (v) => `${String(v).replace('.', ',')} cm` },
};

function renderCrescimento(body, ctx, actions) {
  const { state } = ctx;
  const list = [...state.growth].sort((a, b) => a.date.localeCompare(b.date));
  const last = list[list.length - 1] || null;
  const first = list[0] || null;
  const gain = first && last && first.weightG && last.weightG ? last.weightG - first.weightG : null;
  const points = list
    .filter((g) => Number.isFinite(g[growthMetric]) && g[growthMetric])
    .map((g) => ({ label: formatDateBR(g.date).slice(0, 5), value: g[growthMetric], title: `${formatDateBR(g.date)}: ${METRICS[growthMetric].format(g[growthMetric])}` }));

  actions.innerHTML = `<button type="button" class="btn btn-primary" id="new-growth">${icon('plus')} Medição</button>`;

  body.innerHTML = `
    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Último peso</span><span class="stat-val">${last?.weightG ? METRICS.weightG.format(last.weightG) : '—'}</span><span class="stat-note">${last ? formatDateBR(last.date) : 'sem medições'}</span></div>
      <div class="stat"><span class="stat-label">Altura</span><span class="stat-val">${last?.heightCm ? METRICS.heightCm.format(last.heightCm) : '—'}</span><span class="stat-note">${last?.headCm ? `PC ${METRICS.headCm.format(last.headCm)}` : 'perímetro não informado'}</span></div>
      <div class="stat"><span class="stat-label">Ganho de peso</span><span class="stat-val">${gain !== null ? `${gain > 0 ? '+' : ''}${(gain / 1000).toFixed(2).replace('.', ',')} kg` : '—'}</span><span class="stat-note">${first && last && first !== last ? `de ${formatDateBR(first.date)} a ${formatDateBR(last.date)}` : 'precisa de duas medições'}</span></div>
      <div class="stat"><span class="stat-label">Medições</span><span class="stat-val">${list.length}</span><span class="stat-note">anotadas</span></div>
    </div>

    <section class="card chart-card">
      <div class="chart-head">
        <div><p class="eyebrow">Ao longo do tempo</p><h3 style="margin:0">${METRICS[growthMetric].label}</h3></div>
        <div class="segmented" role="group" aria-label="Medida">
          ${Object.entries(METRICS).map(([k, m]) => `<button type="button" data-metric="${k}" class="${growthMetric === k ? 'active' : ''}">${m.label}</button>`).join('')}
        </div>
      </div>
      ${points.length ? lineChart(points, {
        ariaLabel: `Gráfico de ${METRICS[growthMetric].label}`,
        height: 210,
        yFormat: growthMetric === 'weightG' ? (v) => `${(v / 1000).toFixed(1).replace('.', ',')}kg` : (v) => `${v}`,
      }) : '<div class="chart-empty">A linha aparece a partir da primeira medição.</div>'}
      <p class="help-text">Os valores são os que a equipe mediu. O app só desenha; não avalia se está adequado.</p>
    </section>

    <section class="card">
      <div class="section-head"><div><h3>Medições</h3><p class="help-text">Peso, altura e perímetro cefálico de cada consulta.</p></div></div>
      ${list.length ? `<div class="table-wrap"><table><thead><tr><th>Data</th><th class="num">Peso</th><th class="num">Altura</th><th class="num">PC</th><th></th></tr></thead><tbody>
        ${[...list].reverse().map((g) => `<tr>
          <td>${formatDateBR(g.date)}${g.notes ? `<div class="help-text">${esc(g.notes)}</div>` : ''}</td>
          <td class="num">${g.weightG ? METRICS.weightG.format(g.weightG) : '—'}</td>
          <td class="num">${g.heightCm ? METRICS.heightCm.format(g.heightCm) : '—'}</td>
          <td class="num">${g.headCm ? METRICS.headCm.format(g.headCm) : '—'}</td>
          <td><div class="btn-row">
            <button type="button" class="btn btn-ghost btn-sm" data-edit-growth="${esc(g.id)}">Editar</button>
            <button type="button" class="icon-btn danger" data-del-growth="${esc(g.id)}" aria-label="Excluir medição">${icon('trash')}</button>
          </div></td>
        </tr>`).join('')}
      </tbody></table></div>` : `<div class="empty-state">${icon('scale')}<p>Nenhuma medição ainda.</p><p class="help-text">Anote peso e altura a cada consulta para ver a curva.</p></div>`}
    </section>
  `;

  actions.querySelector('#new-growth').onclick = () => openGrowthModal(ctx, null);
  body.querySelectorAll('[data-metric]').forEach((b) => {
    b.onclick = () => { growthMetric = b.dataset.metric; renderBebeView(body.closest('.view-root'), ctx); };
  });
  body.querySelectorAll('[data-edit-growth]').forEach((b) => {
    b.onclick = () => {
      const g = state.growth.find((x) => x.id === b.dataset.editGrowth);
      if (g) openGrowthModal(ctx, g);
    };
  });
  body.querySelectorAll('[data-del-growth]').forEach((b) => {
    b.onclick = () => {
      const g = state.growth.find((x) => x.id === b.dataset.delGrowth);
      if (!g || !confirmAction('Excluir esta medição?')) return;
      const idx = state.growth.findIndex((x) => x.id === g.id);
      const ok = ctx.updateState((s) => { s.growth = s.growth.filter((x) => x.id !== g.id); });
      if (ok) toast('Medição excluída', { label: 'Desfazer', run: () => ctx.updateState((s) => s.growth.splice(idx, 0, g)) });
    };
  });
}

function openGrowthModal(ctx, existing) {
  const g = existing || { date: todayLocalISO(), weightG: null, heightCm: null, headCm: null, notes: '' };
  openModal(existing ? 'Editar medição' : 'Nova medição', `<form id="growth-form" class="stack">
    <div class="form-field"><label for="gr-date">Data da medição</label><input id="gr-date" type="date" value="${esc(g.date)}"></div>
    <div class="form-grid">
      <div class="form-field"><label for="gr-weight">Peso (g)</label><input id="gr-weight" type="number" min="0" max="30000" step="10" value="${g.weightG ?? ''}" placeholder="ex.: 3450"></div>
      <div class="form-field"><label for="gr-height">Altura (cm)</label><input id="gr-height" type="number" min="0" max="200" step="0.1" value="${g.heightCm ?? ''}" placeholder="ex.: 49.5"></div>
      <div class="form-field"><label for="gr-head">Perímetro cefálico (cm)</label><input id="gr-head" type="number" min="0" max="100" step="0.1" value="${g.headCm ?? ''}" placeholder="ex.: 34.5"></div>
      <div class="form-field"><label for="gr-notes">Nota (opcional)</label><input id="gr-notes" type="text" maxlength="120" value="${esc(g.notes)}"></div>
    </div>
    <p class="field-error" id="gr-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="gr-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#gr-cancel').onclick = close;
    body.querySelector('#growth-form').onsubmit = (e) => {
      e.preventDefault();
      const err = body.querySelector('#gr-err');
      const date = body.querySelector('#gr-date').value;
      const weight = body.querySelector('#gr-weight').value.trim();
      const height = body.querySelector('#gr-height').value.trim().replace(',', '.');
      const head = body.querySelector('#gr-head').value.trim().replace(',', '.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { err.textContent = 'Informe a data.'; return; }
      if (!weight && !height && !head) { err.textContent = 'Informe ao menos uma medida.'; return; }
      const weightG = weight ? Math.round(Number(weight)) : null;
      if (weightG !== null && (!Number.isFinite(weightG) || weightG <= 0)) { err.textContent = 'Peso inválido.'; return; }
      const rec = {
        id: existing?.id || `gro-${Date.now().toString(36)}`,
        date,
        weightG,
        heightCm: height ? Math.round(Number(height) * 10) / 10 : null,
        headCm: head ? Math.round(Number(head) * 10) / 10 : null,
        notes: body.querySelector('#gr-notes').value.trim(),
      };
      const ok = ctx.updateState((s) => {
        if (existing) s.growth = s.growth.map((x) => (x.id === existing.id ? rec : x));
        else s.growth.push(rec);
      });
      if (ok) close();
    };
  });
}

/* --------------------------- estoque de fraldas --------------------------- */

function openStockModal(ctx) {
  const stock = ctx.state.diaperStock || { currentSize: 'RN', sizes: {} };
  let size = stock.currentSize || 'RN';
  openModal('Estoque de fraldas', `<form id="stock-form" class="stack">
    <p class="help-text">Informe quantas fraldas você tem agora de cada tamanho. Cada troca registrada (menos as “secas”) desconta uma do tamanho em uso.</p>
    <div class="form-field"><label>Tamanho em uso</label>
      <div class="chip-row" id="stock-size">${DIAPER_SIZES.map((s) => `<button type="button" class="chip ${s === size ? 'active' : ''}" data-size="${s}">${s}</button>`).join('')}</div>
    </div>
    <div class="form-grid">
      ${DIAPER_SIZES.map((s) => `<div class="form-field"><label for="st-${s}">Quantas ${s} você tem</label><input id="st-${s}" type="number" min="0" max="100000" step="1" value="${stock.sizes?.[s]?.initial ?? 0}"></div>`).join('')}
    </div>
    <p class="field-error" id="st-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar contagem</button><button type="button" class="btn btn-secondary" id="st-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => {
        size = b.dataset.size;
        body.querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    body.querySelector('#st-cancel').onclick = close;
    body.querySelector('#stock-form').onsubmit = (e) => {
      e.preventDefault();
      const now = `${todayLocalISO()}T${nowTimeHM()}`;
      const counts = {};
      for (const s of DIAPER_SIZES) {
        const v = Number(body.querySelector(`#st-${s}`).value || 0);
        if (!Number.isInteger(v) || v < 0) { body.querySelector('#st-err').textContent = `Quantidade inválida em ${s}.`; return; }
        counts[s] = v;
      }
      const ok = ctx.updateState((st) => {
        const prev = st.diaperStock || { currentSize: 'RN', sizes: {} };
        const sizes = {};
        for (const s of DIAPER_SIZES) {
          const keepBaseline = s === size && prev.currentSize === size && prev.sizes?.[s]?.baseline;
          sizes[s] = { initial: counts[s], baseline: keepBaseline ? prev.sizes[s].baseline : s === size ? now : prev.sizes?.[s]?.baseline || null };
        }
        st.diaperStock = { currentSize: size, sizes };
      });
      if (ok) close();
    };
  });
}
