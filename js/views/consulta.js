import {
  todayLocalISO, addDaysISO, formatDateBR, formatDuration, litersLabel, calculateGestationalAge,
  glucoseSeries, glucoseStats, careDay, waterTotalMl, symptomCounts, routineRangeSeries,
  routineDaySummary, vaccineSummary, diffCalendarDays, plural } from '../calculations.js';
import { escapeHtml as esc, toast } from '../components.js';
import { icon } from '../icons.js';
import { buildPdf, downloadPdf } from '../pdf.js';

let period = 'ultima';
let customSince = '';

function lastConsultationDate(state, todayISO) {
  const done = state.prenatalAppointments
    .filter((a) => a.date && a.date <= todayISO && (a.status === 'Realizado' || a.status === 'Revisado com a equipe'))
    .map((a) => a.date)
    .sort();
  return done.length ? done[done.length - 1] : '';
}

function resolveSince(state, todayISO) {
  if (period === '7') return addDaysISO(todayISO, -6);
  if (period === '30') return addDaysISO(todayISO, -29);
  if (period === 'custom' && customSince) return customSince;
  return state.consultationSince || lastConsultationDate(state, todayISO) || addDaysISO(todayISO, -30);
}

function inRange(day, since, until) {
  return day >= since && day <= until;
}

export function collectReport(state, since, until) {
  const questions = state.prenatalQuestions.filter((q) => !q.done);
  const readings = glucoseSeries(state.glucoseReadings, 0).filter((r) => inRange(r.date, since, until));
  const glucose = glucoseStats(readings);

  const days = [];
  for (let day = since; day <= until; day = addDaysISO(day, 1)) days.push(day);
  const care = days.map((day) => {
    const c = careDay(state, day);
    return { day, water: waterTotalMl(c), sleep: c.sleepMinutes, symptoms: c.symptoms || [] };
  });
  const careWithData = care.filter((d) => d.water || d.sleep !== null || d.symptoms.length);
  const waterDays = careWithData.filter((d) => d.water > 0);
  const sleepDays = careWithData.filter((d) => d.sleep !== null);
  const waterAvg = waterDays.length ? Math.round(waterDays.reduce((a, d) => a + d.water, 0) / waterDays.length) : null;
  const sleepAvg = sleepDays.length ? Math.round(sleepDays.reduce((a, d) => a + d.sleep, 0) / sleepDays.length) : null;
  const symptoms = [];
  for (const d of care) for (const s of d.symptoms) symptoms.push({ ...s, day: d.day });
  symptoms.sort((a, b) => `${a.day}${a.time}`.localeCompare(`${b.day}${b.time}`));

  const routineDays = [];
  for (const day of days) {
    const s = routineDaySummary(state.routineLogs, day);
    if (s.logs.length) routineDays.push({ day, ...s });
  }

  const appts = [
    ...state.prenatalAppointments.filter((a) => a.date && inRange(a.date, since, until)),
    ...state.agendaEvents.filter((e) => e.date && inRange(e.date, since, until)),
  ].sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`));

  const vaccines = vaccineSummary(state.vaccines, until);
  const growth = state.growth.filter((g) => inRange(g.date, since, until));
  const ga = calculateGestationalAge(state.gestationRef, until);

  return {
    since, until, questions, readings, glucose, care: careWithData, waterAvg, sleepAvg, waterDays: waterDays.length,
    sleepDays: sleepDays.length, symptoms, routineDays, appts, vaccines, growth, ga,
  };
}

function reportBlocks(state, data) {
  const blocks = [];
  const baby = state.babyName || 'Bebê';
  const days = diffCalendarDays(data.since, data.until) + 1;

  blocks.push({ type: 'p', text: `${baby} · ${formatDateBR(data.since)} a ${formatDateBR(data.until)} (${days} dia${days > 1 ? 's' : ''})${data.ga ? ` · ${data.ga.weeks} semanas e ${data.ga.days} dias` : ''}` });
  blocks.push({ type: 'space', size: 4 });

  blocks.push({ type: 'h1', text: 'Perguntas para a equipe' });
  if (data.questions.length) {
    data.questions.forEach((q) => blocks.push({ type: 'li', text: q.text }));
  } else {
    blocks.push({ type: 'muted', text: 'Nenhuma pergunta em aberto. As perguntas ficam em Agenda → Pré-natal.' });
  }

  if (data.glucose.count) {
    blocks.push({ type: 'h1', text: 'Glicose' });
    blocks.push({ type: 'p', text: `${plural(data.glucose.count, 'medição', 'medições')} · média ${data.glucose.avg} mg/dL · mínima ${data.glucose.min} · máxima ${data.glucose.max}.` });
    blocks.push({ type: 'muted', text: 'Valores registrados por vocês. O app não interpreta resultados.' });
    data.readings.slice(-40).forEach((r) => {
      blocks.push({ type: 'kv', label: `${formatDateBR(r.date)}${r.time ? ` ${r.time}` : ''}`, value: `${r.value} mg/dL · ${r.context || 'sem contexto'}${r.notes ? ` · ${r.notes}` : ''}` });
    });
  }

  if (data.symptoms.length) {
    blocks.push({ type: 'h1', text: 'Ocorrências registradas' });
    const counts = {};
    data.symptoms.forEach((s) => { counts[s.label] = (counts[s.label] || 0) + 1; });
    blocks.push({ type: 'p', text: Object.entries(counts).map(([k, v]) => `${k} (${v})`).join(' · ') });
    data.symptoms.slice(-40).forEach((s) => {
      blocks.push({ type: 'kv', label: `${formatDateBR(s.day)}${s.time ? ` ${s.time}` : ''}`, value: `${s.label}${s.notes ? ` · ${s.notes}` : ''}` });
    });
  }

  if (data.waterDays || data.sleepDays) {
    blocks.push({ type: 'h1', text: 'Água e sono' });
    if (data.waterAvg !== null) blocks.push({ type: 'kv', label: 'Água (média/dia)', value: `${litersLabel(data.waterAvg)} por dia, em ${plural(data.waterDays, 'dia', 'dias')}` });
    if (data.sleepAvg !== null) blocks.push({ type: 'kv', label: 'Sono (média/dia)', value: `${formatDuration(data.sleepAvg)} por dia, em ${plural(data.sleepDays, 'dia', 'dias')}` });
    data.care.slice(-31).forEach((d) => {
      blocks.push({ type: 'kv', label: formatDateBR(d.day), value: `${d.water ? litersLabel(d.water) : 'sem água'} · ${d.sleep !== null ? formatDuration(d.sleep) : 'sem sono'}${d.symptoms.length ? ` · ${d.symptoms.map((s) => s.label).join(', ')}` : ''}` });
    });
  }

  if (data.routineDays.length) {
    blocks.push({ type: 'h1', text: 'Rotina do bebê' });
    data.routineDays.forEach((d) => {
      blocks.push({
        type: 'kv',
        label: formatDateBR(d.day),
        value: `${plural(d.mamadas.count, 'mamada', 'mamadas')}${d.mamadas.totalMl ? ` (${d.mamadas.totalMl} mL na mamadeira)` : ''} · ${plural(d.trocas.count, 'troca', 'trocas')} · ${d.sono.count ? formatDuration(d.sono.total) : 'sem sono'}${d.banhos.count ? ' · banho' : ''}`,
      });
    });
  }

  if (data.growth.length) {
    blocks.push({ type: 'h1', text: 'Crescimento' });
    data.growth.forEach((g) => {
      const parts = [];
      if (g.weightG) parts.push(`${(g.weightG / 1000).toFixed(2).replace('.', ',')} kg`);
      if (g.heightCm) parts.push(`${g.heightCm} cm`);
      if (g.headCm) parts.push(`PC ${g.headCm} cm`);
      blocks.push({ type: 'kv', label: formatDateBR(g.date), value: parts.join(' · ') || 'sem medidas' });
    });
  }

  if (data.vaccines.applied.length || data.vaccines.planned.length) {
    blocks.push({ type: 'h1', text: 'Vacinas' });
    data.vaccines.applied.slice(-10).forEach((v) => blocks.push({ type: 'kv', label: v.name, value: `aplicada em ${formatDateBR(v.date)}${v.dose ? ` · ${v.dose}` : ''}` }));
    data.vaccines.planned.slice(0, 5).forEach((v) => blocks.push({ type: 'kv', label: v.name, value: `prevista para ${formatDateBR(v.date)}` }));
  }

  if (data.appts.length) {
    blocks.push({ type: 'h1', text: 'Consultas, exames e compromissos no período' });
    data.appts.forEach((a) => {
      blocks.push({ type: 'kv', label: `${formatDateBR(a.date)}${a.time ? ` ${a.time}` : ''}`, value: `${a.title}${a.status ? ` · ${a.status}` : ''}${a.location ? ` · ${a.location}` : ''}` });
    });
  }

  blocks.push({ type: 'space', size: 10 });
  blocks.push({ type: 'muted', text: 'Relatório gerado pelo Diário do Condado a partir dos registros da família. Não é laudo nem avaliação clínica.' });
  return blocks;
}

export function renderConsultaView(root, ctx) {
  const { state } = ctx;
  const today = todayLocalISO();
  const since = resolveSince(state, today);
  const data = collectReport(state, since, today);
  const last = lastConsultationDate(state, today);
  const days = diffCalendarDays(since, today) + 1;

  const chips = [
    ['ultima', last ? `Desde a última consulta (${formatDateBR(last)})` : 'Últimos 30 dias'],
    ['7', 'Últimos 7 dias'],
    ['30', 'Últimos 30 dias'],
    ['custom', 'Escolher data'],
  ];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Para levar à consulta</p>
        <h2 class="page-title">Preparar consulta</h2>
        <p class="page-subtitle">As perguntas de vocês no topo, e o que foi registrado no período logo abaixo. Baixe em PDF e leve.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="back-hoje">${icon('arrowLeft')} Hoje</button>
        <button type="button" class="btn btn-primary" id="btn-pdf">${icon('download')} Baixar PDF</button>
      </div>
    </div>

    <div class="card card-tight">
      <div class="chip-row">
        ${chips.map(([k, label]) => `<button type="button" class="chip ${period === k ? 'active' : ''}" data-period="${k}">${esc(label)}</button>`).join('')}
      </div>
      ${period === 'custom' ? `<div class="inline-input" style="margin-top:.5rem"><input type="date" id="since-date" max="${today}" value="${esc(customSince || since)}" aria-label="Início do período"><button type="button" class="btn btn-secondary btn-sm" id="apply-since">Aplicar</button></div>` : ''}
      <p class="help-text" style="margin-top:.5rem">${plural(days, 'dia', 'dias')}: ${formatDateBR(since)} a ${formatDateBR(today)}${data.ga ? ` · ${data.ga.weeks} sem ${data.ga.days} d` : ''}</p>
    </div>

    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Perguntas</span><span class="stat-val">${data.questions.length}</span><span class="stat-note">para levar</span></div>
      <div class="stat"><span class="stat-label">Glicose</span><span class="stat-val">${data.glucose.count || '—'}</span><span class="stat-note">${data.glucose.count ? `média ${data.glucose.avg} mg/dL` : 'sem medições'}</span></div>
      <div class="stat"><span class="stat-label">Ocorrências</span><span class="stat-val">${data.symptoms.length}</span><span class="stat-note">${data.symptoms.length ? [...new Set(data.symptoms.map((s) => s.label))].join(', ') : 'nenhuma'}</span></div>
      <div class="stat"><span class="stat-label">Rotina</span><span class="stat-val">${data.routineDays.length ? `${data.routineDays.length}d` : '—'}</span><span class="stat-note">${data.routineDays.length ? 'dias com registros' : 'sem registros'}</span></div>
    </div>

    <section class="card paper">
        <div class="paper-head">
          <h3 style="margin:0">Perguntas para a equipe</h3>
          <span class="badge">${data.questions.length}</span>
        </div>
        ${data.questions.length
          ? `<ol class="question-list">${data.questions.map((q) => `<li>${esc(q.text)}</li>`).join('')}</ol>`
          : `<p class="help-text">Nenhuma pergunta em aberto. Escreva em Agenda → Pré-natal e ela aparece aqui e no PDF.</p>`}
        <p class="help-text">Depois das perguntas, o PDF traz glicose, ocorrências, água, sono${data.routineDays.length ? ', rotina' : ''}${data.growth.length ? ', crescimento' : ''}${data.vaccines.applied.length ? ', vacinas' : ''} e os compromissos do período.</p>
    </section>

    <div class="card-grid two">
        <section class="card">
          <h3>O que entra no PDF</h3>
          <ul class="report-list">
            <li><strong>Perguntas</strong> ${data.questions.length ? `· ${data.questions.length}` : '· nenhuma'}</li>
            <li><strong>Glicose</strong> ${data.glucose.count ? `· ${plural(data.glucose.count, 'medição', 'medições')}, média ${data.glucose.avg} mg/dL` : '· sem medições'}</li>
            <li><strong>Ocorrências</strong> ${data.symptoms.length ? `· ${data.symptoms.length}` : '· nenhuma'}</li>
            <li><strong>Água e sono</strong> ${data.waterAvg !== null ? `· água ${litersLabel(data.waterAvg)}/dia` : ''}${data.sleepAvg !== null ? ` · sono ${formatDuration(data.sleepAvg)}/dia` : ''}${data.waterAvg === null && data.sleepAvg === null ? '· sem registros' : ''}</li>
            <li><strong>Rotina do bebê</strong> ${data.routineDays.length ? `· ${plural(data.routineDays.length, 'dia', 'dias')}` : '· sem registros'}</li>
            ${data.growth.length ? `<li><strong>Crescimento</strong> · ${plural(data.growth.length, 'medição', 'medições')}</li>` : ''}
            <li><strong>Vacinas</strong> · ${plural(data.vaccines.applied.length, 'aplicada', 'aplicadas')}, ${plural(data.vaccines.planned.length, 'prevista', 'previstas')}</li>
            <li><strong>Compromissos</strong> · ${data.appts.length}</li>
          </ul>
          <p class="help-text">O PDF é gerado no próprio navegador, sem internet. Ele sai com data, hora e os valores como vocês registraram, sem interpretação.</p>
        </section>

        <section class="card">
          <h3>Desde quando contar</h3>
          <p class="help-text">${last ? `A última consulta marcada como realizada foi em ${formatDateBR(last)}.` : 'Nenhuma consulta marcada como realizada ainda; o padrão são os últimos 30 dias.'} Você pode fixar uma data inicial; ela fica salva para as próximas vezes.</p>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" id="pin-since">${icon('clock')} Fixar ${formatDateBR(since)}</button>
            ${state.consultationSince ? '<button type="button" class="btn btn-ghost btn-sm" id="unpin-since">Voltar ao automático</button>' : ''}
          </div>
        </section>
    </div>
  `;

  root.querySelector('#back-hoje').onclick = () => ctx.navigate('today');
  root.querySelectorAll('[data-period]').forEach((b) => {
    b.onclick = () => { period = b.dataset.period; renderConsultaView(root, ctx); };
  });
  root.querySelector('#apply-since')?.addEventListener('click', () => {
    const v = root.querySelector('#since-date').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    customSince = v;
    renderConsultaView(root, ctx);
  });
  root.querySelector('#pin-since').onclick = () => {
    if (ctx.updateState((s) => { s.consultationSince = since; })) toast(`Período fixado em ${formatDateBR(since)}`);
  };
  root.querySelector('#unpin-since')?.addEventListener('click', () => {
    if (ctx.updateState((s) => { s.consultationSince = ''; })) toast('Período automático');
  });

  root.querySelector('#btn-pdf').onclick = () => {
    try {
      const blocks = reportBlocks(state, data);
      const blob = buildPdf(blocks, {
        title: 'Diário do Condado · preparar consulta',
        subtitle: `Gerado em ${new Date().toLocaleString('pt-BR')}`,
      });
      downloadPdf(blob, `consulta-${today}.pdf`);
      toast('PDF gerado');
    } catch (err) {
      toast('Não foi possível gerar o PDF: ' + err.message);
    }
  };
}
