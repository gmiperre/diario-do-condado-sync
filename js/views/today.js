import {
  calculateGestationalAge, todayLocalISO, formatDateBR, formatDuration, formatBRL,
  routineDaySummary, routineRangeSeries, careDay, waterTotalMl, careRange,
  glucoseSeries, glucoseStats, enxovalProgress, vaccineSummary, sleepMinutesOf,
  formatRelativeDay, litersLabel, plural } from '../calculations.js';
import { escapeHtml as esc, openModal, toast } from '../components.js';
import { icon } from '../icons.js';
import { ring, barChart } from '../charts.js';
import { addWater, quickLog, startSleep, stopSleep, sleepElapsedMinutes } from '../actions.js';
import { weekInfo, pixelArt, formatLength, formatWeight } from '../weeks.js';

function insightRow(iconName, main, sub) {
  return `<div class="insight"><span class="insight-icon">${icon(iconName)}</span><div class="insight-body"><strong>${main}</strong>${sub ? `<small>${sub}</small>` : ''}</div></div>`;
}

export function renderTodayView(root, ctx) {
  const { state, navigate } = ctx;
  const today = todayLocalISO();
  const ga = calculateGestationalAge(state.gestationRef, today);
  const babyLabel = state.babyName ? esc(state.babyName) : 'Bebê';
  const weekPct = ga ? Math.min(100, Math.round((ga.totalDays / 280) * 100)) : 0;

  // Próximos compromissos
  const upcoming = [
    ...state.prenatalAppointments.filter((a) => a.date && a.date >= today && a.status !== 'Realizado' && a.status !== 'Revisado com a equipe')
      .map((a) => ({ date: a.date, time: a.time || '', title: a.title, tag: a.kind === 'exame' ? 'Exame' : 'Pré-natal' })),
    ...state.agendaEvents.filter((e) => e.date && e.date >= today)
      .map((e) => ({ date: e.date, time: e.time || '', title: e.title, tag: e.type || 'Agenda' })),
  ].sort((a, b) => `${a.date}${a.time || '99:99'}`.localeCompare(`${b.date}${b.time || '99:99'}`));

  const examsToBook = state.prenatalAppointments.filter((a) => a.kind === 'exame' && (a.status === 'A marcar' || a.status === 'Realizado'));

  // Rotina e cuidados
  const routine = routineDaySummary(state.routineLogs, today);
  const series = routineRangeSeries(state.routineLogs, today, 7);
  const care = careDay(state, today);
  const waterMl = waterTotalMl(care);
  const waterRef = state.careSettings?.waterRefMl || 2000;
  const careWeek = careRange(state, today, 7);
  const waterAvg = Math.round(careWeek.reduce((a, d) => a + d.water, 0) / careWeek.length);
  const sleepAvg = careWeek.filter((d) => d.sleep !== null);
  const sleepAvgMin = sleepAvg.length ? Math.round(sleepAvg.reduce((a, d) => a + d.sleep, 0) / sleepAvg.length) : null;
  const glucose = glucoseStats(glucoseSeries(state.glucoseReadings, 0));
  const enx = enxovalProgress(state);
  const budget = state.budgetCapCents !== null ? formatBRL(state.budgetCapCents) : null;
  const vac = vaccineSummary(state.vaccines, today);
  const activeSleepMin = sleepElapsedMinutes(state.activeSleep);
  const mamadasWeek = series.reduce((a, d) => a + d.mamadas, 0);

  const nextAppt = upcoming[0];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h2 class="page-title">Hoje</h2>
        <p class="page-subtitle">O essencial do dia em um lugar, com atalhos de um toque.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-consulta">${icon('note')} Preparar consulta</button>
        <button type="button" class="btn btn-secondary" id="btn-gestation">${icon('baby')} Gestação</button>
      </div>
    </div>

    <section class="hero">
      <div class="hero-main">
        <span class="hero-kicker">${ga ? 'Idade gestacional' : 'Configurar gestação'}</span>
        <span class="hero-name">${babyLabel}</span>
        ${ga
          ? `<span class="hero-ga">${ga.weeks} sem ${ga.days} d</span>
             <span class="hero-meta">${280 - ga.totalDays} dias para 40 semanas · referência ${state.gestationRef.weeks}s${state.gestationRef.days}d em ${formatDateBR(state.gestationRef.date)}</span>`
          : `<span class="hero-ga">—</span><span class="hero-meta">Informe a data e a idade indicada na última consulta.</span>`}
      </div>
      <div class="hero-side">
        ${ga ? ring(weekPct, `${weekPct}%`) : `<img src="assets/sprites/baby.svg" alt="" class="sprite sprite-lg" />`}
      </div>
    </section>

    ${(() => {
      const info = ga ? weekInfo(ga.weeks) : null;
      if (!info) return '';
      return `<section class="card week-card">
        <div class="week-art" style="--px:${info.pixel}">${pixelArt(info.sprite, info.pixel)}</div>
        <div class="week-body">
          <p class="eyebrow">A semana de vocês · ${info.week}</p>
          <h3 style="margin:0">Do tamanho de ${/^[aeiouáéíóú]/i.test(info.fruit) ? 'uma' : 'um'} ${esc(info.fruit)}</h3>
          <p class="help-text">${formatLength(info.lengthCm)} · ${formatWeight(info.weightG)} <span class="muted">(média; cada bebê cresce no seu ritmo)</span></p>
          <p class="help-text muted" style="margin-top:.1rem">Comprimento cabeça-nádega até a 19ª semana; da 20ª em diante, cabeça-calcanhar.</p>
          <p style="margin:.35rem 0 .3rem">${esc(info.dev)}</p>
          <div class="week-tip">${icon('heart')}<span><strong>Para você:</strong> ${esc(info.tip)}</span></div>
        </div>
      </section>`;
    })()}

    <div class="quick-grid" aria-label="Registro rápido">
      <button type="button" class="quick tone-mamada" data-quick="mamada"><span class="quick-icon">${icon('bottle')}</span><strong>Mamada</strong><small>registrar agora</small><span class="quick-plus">+</span></button>
      <button type="button" class="quick tone-troca" data-quick="troca"><span class="quick-icon">${icon('diaper')}</span><strong>Troca</strong><small>registrar agora</small><span class="quick-plus">+</span></button>
      <button type="button" class="quick tone-sono" data-quick="sono"><span class="quick-icon">${icon('moon')}</span><strong>${state.activeSleep ? 'Encerrar sono' : 'Sono'}</strong><small>${state.activeSleep ? `há ${formatDuration(activeSleepMin)}` : 'iniciar cronômetro'}</small><span class="quick-plus">${state.activeSleep ? '■' : '+'}</span></button>
      <button type="button" class="quick tone-anotacao" data-quick="agua"><span class="quick-icon">${icon('droplet')}</span><strong>Água</strong><small>+250 mL para Ana</small><span class="quick-plus">+</span></button>
    </div>

    <div class="stat-strip">
      <div class="stat">
        <span class="stat-label">Próximo compromisso</span>
        <span class="stat-val">${nextAppt ? esc(nextAppt.time || 'a definir') : '—'}</span>
        <span class="stat-note">${nextAppt ? `${esc(nextAppt.title)} · ${formatRelativeDay(nextAppt.date, today)}` : 'Nada marcado.'}</span>
      </div>
      <div class="stat ${enx.missing === 0 ? 'ok' : ''}">
        <span class="stat-label">Enxoval</span>
        <span class="stat-val">${enx.missing} <small class="muted" style="font-size:.7rem;font-weight:600">faltam</small></span>
        <span class="stat-note">${enx.owned}/${enx.planned} peças · ${enx.pct}%</span>
      </div>
      <div class="stat">
        <span class="stat-label">Última mamada</span>
        <span class="stat-val">${routine.mamadas.sinceLast !== null ? formatDuration(routine.mamadas.sinceLast) : '—'}</span>
        <span class="stat-note">${routine.mamadas.count} hoje${routine.mamadas.avgGap ? ` · intervalo ${formatDuration(routine.mamadas.avgGap)}` : ''}</span>
      </div>
      <div class="stat">
        <span class="stat-label">Água da Ana</span>
        <span class="stat-val">${litersLabel(waterMl)}</span>
        <span class="stat-note">referência ${litersLabel(waterRef)} · média ${litersLabel(waterAvg)}</span>
      </div>
    </div>

    <div class="split">
      <div class="stack">
        <section class="card">
          <div class="section-head"><div><h3>O que os registros dizem</h3><p class="help-text">Resumo automático dos últimos 7 dias.</p></div>
            <button type="button" class="btn btn-ghost btn-sm" data-go="bebe">Ver rotina</button></div>
          ${insightRow('bottle', `${mamadasWeek} mamadas em 7 dias`, routine.mamadas.count ? `Hoje: ${routine.mamadas.count}${routine.mamadas.totalMl ? ` · ${routine.mamadas.totalMl} mL na mamadeira` : ''}${routine.mamadas.sinceLast !== null ? ` · última há ${formatDuration(routine.mamadas.sinceLast)}` : ''}` : 'Nenhum registro hoje ainda. Use o atalho acima.')}
          ${insightRow('diaper', `${routine.trocas.count} trocas hoje`, routine.trocas.count ? `${routine.trocas.xixi} com xixi · ${routine.trocas.coco} com cocô` : 'Sem trocas registradas hoje.')}
          ${insightRow('moon', routine.sono.count ? `${formatDuration(routine.sono.total)} de sono hoje` : 'Sono sem registro hoje', routine.sono.count ? `${routine.sono.count} período(s) · maior ${formatDuration(routine.sono.longest)}` : 'Inicie o cronômetro no atalho Sono.')}
          ${insightRow('droplet', `${litersLabel(waterMl)} de água hoje`, `média de ${litersLabel(waterAvg)} nos últimos 7 dias${sleepAvgMin !== null ? ` · sono médio ${formatDuration(sleepAvgMin)}` : ''}`)}
          ${glucose.count ? insightRow('chart', `Glicose: ${glucose.last.value} mg/dL no último registro`, `${plural(glucose.count, 'registro', 'registros')} · média ${glucose.avg} · faixa ${glucose.min}–${glucose.max} mg/dL`) : insightRow('chart', 'Glicose sem registros', 'Adicione medições em Cuidados para ver o gráfico ao longo do tempo.')}
        </section>

        <section class="card">
          <div class="section-head"><div><h3>Mamadas por dia</h3><p class="help-text">Últimos 7 dias.</p></div></div>
          ${barChart(series.map((d) => ({ label: d.label, value: d.mamadas, title: `${formatDateBR(d.day)}: ${d.mamadas} mamada(s)` })), { ariaLabel: 'Mamadas nos últimos 7 dias' })}
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="section-head"><div><h3>Próximos</h3></div><button type="button" class="btn btn-ghost btn-sm" data-go="agenda">Agenda</button></div>
          ${upcoming.length
            ? `<div class="timeline stacked">${upcoming.slice(0, 5).map((a) => `<div class="tl-item"><span class="tl-time">${formatDateBR(a.date)}${a.time ? ` · ${esc(a.time)}` : ''}</span><div class="tl-body">${esc(a.title)} <span class="badge">${esc(a.tag)}</span></div></div>`).join('')}</div>`
            : '<p class="help-text">Nenhum compromisso futuro.</p>'}
          ${examsToBook.length ? `<p class="help-text" style="margin-top:.6rem">${plural(examsToBook.length, 'exame', 'exames')} para marcar ou revisar. <button type="button" class="btn btn-ghost btn-sm" data-go="agenda" data-section="prenatal">Abrir pré-natal</button></p>` : ''}
        </section>

        <section class="card">
          <div class="section-head"><div><h3>Enxoval</h3></div><button type="button" class="btn btn-ghost btn-sm" data-go="enxoval">Abrir</button></div>
          <div class="progress-row"><div class="progress"><div class="progress-fill" style="width:${enx.pct}%"></div></div><span class="progress-num">${enx.pct}%</span></div>
          <p class="help-text" style="margin-top:.5rem">${enx.done} de ${enx.items} itens completos · ${enx.missing} peça(s) faltando${budget ? ` · teto ${budget}` : ''}</p>
        </section>

        <section class="card">
          <div class="section-head"><div><h3>Vacinas</h3></div><button type="button" class="btn btn-ghost btn-sm" data-go="bebe" data-section="vacinas">Abrir</button></div>
          <p class="help-text">${vac.total === 0 ? 'Nenhuma vacina registrada.' : vac.next ? `Próxima prevista: ${esc(vac.next.name)} em ${formatDateBR(vac.next.date)}.` : `${vac.applied.length} dose(s) registradas.`}</p>
        </section>
      </div>
    </div>
  `;

  root.querySelector('#btn-gestation').onclick = () => openGestationModal(ctx);
  root.querySelector('#btn-consulta').onclick = () => ctx.navigate('consulta');
  root.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => ctx.navigate(b.dataset.go, b.dataset.section);
  });
  root.querySelectorAll('[data-quick]').forEach((b) => {
    b.onclick = () => {
      const what = b.dataset.quick;
      if (what === 'mamada') quickLog(ctx, 'mamada', { method: 'Peito' });
      else if (what === 'troca') quickLog(ctx, 'troca', { diaper: 'Xixi' });
      else if (what === 'sono') (state.activeSleep ? stopSleep(ctx) : startSleep(ctx));
      else if (what === 'agua') addWater(ctx, 250);
    };
  });
}

export function openGestationModal(ctx) {
  const { state } = ctx;
  const ref = state.gestationRef || { date: todayLocalISO(), weeks: '', days: '' };
  openModal(
    'Gestação',
    `<form id="gestation-form" class="form-grid" novalidate>
      <div class="form-field full">
        <label for="baby-name">Nome do bebê (opcional)</label>
        <input id="baby-name" type="text" value="${esc(state.babyName)}" placeholder="Deixe vazio para mostrar Bebê" />
      </div>
      <div class="form-field full">
        <label for="ref-date">Data da última referência</label>
        <input id="ref-date" type="date" max="${todayLocalISO()}" value="${esc(ref.date)}" />
      </div>
      <div class="form-field">
        <label for="ref-weeks">Semanas nessa data</label>
        <input id="ref-weeks" type="number" min="0" max="45" step="1" value="${esc(ref.weeks)}" />
      </div>
      <div class="form-field">
        <label for="ref-days">Dias (0 a 6)</label>
        <input id="ref-days" type="number" min="0" max="6" step="1" value="${esc(ref.days)}" />
      </div>
      <p class="help-text form-field full">A idade gestacional é calculada a partir dessa referência. Nada aqui substitui a conta da equipe de pré-natal.</p>
      <div id="gest-error" class="field-error form-field full" role="alert"></div>
      <div class="form-field full btn-row">
        <button type="submit" class="btn btn-primary">Salvar</button>
        <button type="button" class="btn btn-secondary" id="gest-cancel">Cancelar</button>
      </div>
    </form>`,
    (body, close) => {
      body.querySelector('#gest-cancel').onclick = close;
      body.querySelector('#gestation-form').onsubmit = (e) => {
        e.preventDefault();
        const err = body.querySelector('#gest-error');
        const babyName = body.querySelector('#baby-name').value.trim();
        const date = body.querySelector('#ref-date').value.trim();
        const weeks = Number(body.querySelector('#ref-weeks').value);
        const days = Number(body.querySelector('#ref-days').value);
        const wantsRef = date || body.querySelector('#ref-weeks').value !== '';
        let nextRef = null;
        if (wantsRef) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayLocalISO()) { err.textContent = 'Informe uma data válida e não futura.'; return; }
          if (!Number.isInteger(weeks) || weeks < 0 || weeks > 45 || !Number.isInteger(days) || days < 0 || days > 6) {
            err.textContent = 'Use semanas inteiras (0 a 45) e dias de 0 a 6.'; return;
          }
          nextRef = { date, weeks, days };
        }
        if (ctx.updateState((s) => { s.babyName = babyName; s.gestationRef = nextRef; })) close();
      };
    }
  );
}
