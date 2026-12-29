import { glucoseSeries, glucoseStats, GLUCOSE_CONTEXTS, todayLocalISO, nowTimeHM, formatDateBR, formatDateShort, plural } from '../calculations.js';
import { escapeHtml as esc, openModal, toast } from '../components.js';
import { icon } from '../icons.js';
import { lineChart } from '../charts.js';
import { addGlucose } from '../actions.js';

export function glucoseCardHtml(state) {
  const all = glucoseSeries(state.glucoseReadings, 0);
  const stats = glucoseStats(all);
  const shown = glucoseSeries(state.glucoseReadings, 20);
  const refMin = state.careSettings?.glucoseRefMin;
  const refMax = state.careSettings?.glucoseRefMax;
  const hasRef = Number.isFinite(refMin) && Number.isFinite(refMax);

  const points = shown.map((r) => ({
    label: formatDateShort(r.date),
    value: r.value,
    title: `${formatDateBR(r.date)}${r.time ? ` ${r.time}` : ''} · ${r.value} mg/dL${r.context ? ` · ${r.context}` : ''}`,
  }));

  return `
    <section class="card chart-card">
      <div class="chart-head">
        <div>
          <p class="eyebrow">Glicose</p>
          <h3 style="margin:0">${stats.count ? `${stats.last.value} <small style="font-size:.7rem;font-weight:600;color:var(--ink-faint)">mg/dL no último registro</small>` : 'Sem registros'}</h3>
          <p class="help-text">${stats.count ? `${plural(stats.count, 'medição', 'medições')} · média ${stats.avg} · mínima ${stats.min} · máxima ${stats.max} mg/dL` : 'Registre as medições para acompanhar a linha do tempo.'}</p>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary btn-sm" id="glu-ref">${icon('scale')} Faixa de referência</button>
        </div>
      </div>

      <form id="glu-form" class="hstack" style="gap:.4rem;margin:.3rem 0 .6rem">
        <input id="glu-value" type="number" inputmode="numeric" min="20" max="900" step="1" placeholder="mg/dL" aria-label="Valor da glicose" style="max-width:110px;padding:.45rem .6rem;border:1px solid var(--line-strong);border-radius:var(--r-pill);font:inherit;font-size:.88rem">
        <div class="chip-row" id="glu-context" role="group" aria-label="Momento da medição"></div>
        <button type="submit" class="btn btn-primary btn-sm">Registrar</button>
      </form>

      ${points.length ? lineChart(points, { refMin: hasRef ? refMin : undefined, refMax: hasRef ? refMax : undefined, ariaLabel: 'Glicose ao longo do tempo', height: 200 })
        : `<div class="chart-empty">O gráfico aparece a partir do primeiro registro.<br>${icon('chart')}</div>`}

      ${hasRef ? `<p class="help-text" style="margin-top:.3rem">Faixa informada por você: ${refMin}–${refMax} mg/dL. O app não interpreta os valores.</p>` : '<p class="help-text" style="margin-top:.3rem">O app mostra os valores registrados e não interpreta resultados. A faixa é opcional e serve só como linha visual.</p>'}

      ${all.length ? `<details class="fold" style="margin-top:.6rem"><summary>Ver medições (${all.length}) <span class="fold-chev">›</span></summary>
        <div class="fold-body">
          ${[...all].reverse().slice(0, 40).map((r) => `
            <div class="list-item">
              <div class="li-main"><strong class="mono-num">${r.value} mg/dL</strong> <span class="badge">${esc(r.context || 'Sem contexto')}</span>
                <div class="help-text">${formatDateBR(r.date)}${r.time ? ` · ${esc(r.time)}` : ''}${r.notes ? ` · ${esc(r.notes)}` : ''}</div>
              </div>
              <button type="button" class="icon-btn danger" data-del-glu="${r.id}" aria-label="Excluir medição">${icon('trash')}</button>
            </div>`).join('')}
        </div></details>` : ''}
    </section>`;
}

export function bindGlucoseCard(root, ctx) {
  const { state } = ctx;
  let context = 'Jejum';

  const drawContext = () => {
    const box = root.querySelector('#glu-context');
    if (!box) return;
    box.innerHTML = GLUCOSE_CONTEXTS.map((c) => `<button type="button" class="chip ${c === context ? 'active' : ''}" data-ctx="${esc(c)}">${esc(c)}</button>`).join('');
    box.querySelectorAll('[data-ctx]').forEach((b) => {
      b.onclick = () => { context = b.dataset.ctx; drawContext(); };
    });
  };
  drawContext();

  const form = root.querySelector('#glu-form');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const input = root.querySelector('#glu-value');
      const value = Number(input.value);
      if (!Number.isFinite(value) || value < 20 || value > 900) {
        toast('Informe um valor entre 20 e 900 mg/dL');
        input.focus();
        return;
      }
      addGlucose(ctx, { date: todayLocalISO(), time: nowTimeHM(), value: Math.round(value), context });
    };
  }

  root.querySelector('#glu-ref')?.addEventListener('click', () => {
    const s = state.careSettings || {};
    openModal('Faixa de referência (opcional)', `<form id="ref-form" class="stack">
      <p class="help-text">Se a equipe informou uma faixa, registre aqui só para desenhar a linha no gráfico. O app não classifica nem interpreta os valores.</p>
      <div class="form-grid">
        <div class="form-field"><label for="ref-min">Mínimo (mg/dL)</label><input id="ref-min" type="number" min="0" max="900" value="${Number.isFinite(s.glucoseRefMin) ? s.glucoseRefMin : ''}" placeholder="ex.: 70"></div>
        <div class="form-field"><label for="ref-max">Máximo (mg/dL)</label><input id="ref-max" type="number" min="0" max="900" value="${Number.isFinite(s.glucoseRefMax) ? s.glucoseRefMax : ''}" placeholder="ex.: 140"></div>
      </div>
      <p class="field-error" id="ref-err" role="alert"></p>
      <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="ref-clear">Remover faixa</button></div>
    </form>`, (body, close) => {
      const save = (min, max) => {
        if (ctx.updateState((st) => { st.careSettings = { ...(st.careSettings || {}), glucoseRefMin: min, glucoseRefMax: max }; })) close();
      };
      body.querySelector('#ref-clear').onclick = () => save(null, null);
      body.querySelector('#ref-form').onsubmit = (e) => {
        e.preventDefault();
        const min = body.querySelector('#ref-min').value.trim();
        const max = body.querySelector('#ref-max').value.trim();
        const nMin = min === '' ? null : Number(min);
        const nMax = max === '' ? null : Number(max);
        if ((nMin === null) !== (nMax === null) || (nMin !== null && (!Number.isFinite(nMin) || !Number.isFinite(nMax) || nMin >= nMax))) {
          body.querySelector('#ref-err').textContent = 'Informe os dois valores, com o mínimo menor que o máximo.';
          return;
        }
        save(nMin, nMax);
      };
    });
  });

  root.querySelectorAll('[data-del-glu]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.delGlu;
      const removed = state.glucoseReadings.find((r) => r.id === id);
      if (!removed) return;
      const ok = ctx.updateState((st) => { st.glucoseReadings = st.glucoseReadings.filter((r) => r.id !== id); });
      if (ok) toast('Medição excluída', { label: 'Desfazer', run: () => ctx.updateState((st) => st.glucoseReadings.push(removed)) });
    };
  });
}
