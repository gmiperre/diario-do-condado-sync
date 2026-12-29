import { escapeHtml as esc, openModal, confirmAction } from '../components.js';
import { generateId } from '../state.js';
import { todayLocalISO, formatDateBR } from '../calculations.js';

const STATUSES = ['A marcar', 'Marcado', 'Realizado', 'Revisado com a equipe'];
const TITLES = {
  agenda: ['Consulta odontológica', 'Aula de gestante', 'Visita à maternidade', 'Sessão de fotos', 'Encontro com a doula'],
  consulta: ['Consulta de pré-natal', 'Consulta com obstetra', 'Consulta de alto risco', 'Retorno ao pré-natal'],
  exame: ['Ultrassom', 'Exame de sangue', 'Curva glicêmica', 'Teste rápido', 'Cardiotocografia', 'Cultura de urina'],
};

export function removeAppointment(ctx, record, source) {
  const question = source === 'prenatal'
    ? 'Excluir este registro de pré-natal? Ele também sai do calendário.'
    : 'Excluir este compromisso?';
  if (!confirmAction(question)) return;
  ctx.updateState((s) => {
    if (source === 'prenatal') s.prenatalAppointments = s.prenatalAppointments.filter((r) => r.id !== record.id);
    else s.agendaEvents = s.agendaEvents.filter((r) => r.id !== record.id);
  });
}

export function setAppointmentStatus(ctx, record, status) {
  ctx.updateState((s) => {
    const target = s.prenatalAppointments.find((r) => r.id === record.id);
    if (target) target.status = status;
  });
}

export function openAppointment(ctx, existing = null, source = 'agenda', initialDate = '') {
  const r = existing || { title: '', type: '', date: initialDate || todayLocalISO(), time: '', location: '', notes: '' };
  let kind = source === 'prenatal' ? (r.kind === 'exame' ? 'exame' : 'consulta') : 'agenda';
  const status = r.status || (r.date ? 'Marcado' : 'A marcar');

  const kindOptions = [
    ['agenda', 'Compromisso'],
    ['consulta', 'Consulta de pré-natal'],
    ['exame', 'Exame'],
  ];

  openModal(
    existing ? 'Editar registro' : 'Novo registro',
    `<form id="appt-form" class="stack" novalidate>
      <div class="segmented" role="group" aria-label="Tipo de registro">
        ${kindOptions.map(([k, label]) => `<button type="button" data-kind="${k}" class="${k === kind ? 'active' : ''}" aria-pressed="${k === kind}">${label}</button>`).join('')}
      </div>
      <div class="form-field">
        <label for="ap-title">Título</label>
        <input id="ap-title" value="${esc(r.title)}" maxlength="120" placeholder="Ex.: Ultrassom morfológico" />
        <div class="chip-row" id="ap-suggest"></div>
      </div>
      <div class="form-grid">
        <div class="form-field"><label for="ap-date">Data</label><input type="date" id="ap-date" value="${esc(r.date)}"></div>
        <div class="form-field"><label for="ap-time">Horário</label><input type="time" id="ap-time" value="${esc(r.time)}"></div>
      </div>
      <div class="form-field"><label for="ap-loc">Local (opcional)</label><input id="ap-loc" value="${esc(r.location)}" placeholder="Clínica, hospital, endereço"></div>
      <div class="form-field" id="ap-status-group">
        <label>Status no pré-natal</label>
        <div class="chip-row" id="ap-status"></div>
      </div>
      <details class="fold" id="ap-notes-fold"><summary>Notas e lembretes <span class="fold-chev">›</span></summary>
        <div class="fold-body"><div class="form-field"><label for="ap-notes">Anotações</label><textarea id="ap-notes" placeholder="O que levar, perguntas, resultado">${esc(r.notes)}</textarea></div></div>
      </details>
      <p class="field-error" id="ap-error" role="alert"></p>
      <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="ap-cancel">Cancelar</button></div>
    </form>`,
    (body, close) => {
      const el = (id) => body.querySelector(`#ap-${id}`);
      let chosenStatus = status;

      const drawSuggest = () => {
        const list = TITLES[kind] || [];
        el('suggest').innerHTML = list.map((t) => `<button type="button" class="chip" data-sug="${esc(t)}">${esc(t)}</button>`).join('');
        el('suggest').querySelectorAll('[data-sug]').forEach((b) => {
          b.onclick = () => { el('title').value = b.dataset.sug; el('title').focus(); };
        });
      };
      const drawStatus = () => {
        el('status').innerHTML = STATUSES.map((s) => `<button type="button" class="chip ${s === chosenStatus ? 'active' : ''}" data-status="${esc(s)}">${esc(s)}</button>`).join('');
        el('status').querySelectorAll('[data-status]').forEach((b) => {
          b.onclick = () => { chosenStatus = b.dataset.status; drawStatus(); };
        });
      };
      const sync = () => {
        el('status-group').hidden = kind === 'agenda';
        body.querySelectorAll('[data-kind]').forEach((b) => {
          const active = b.dataset.kind === kind;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active);
        });
        drawSuggest();
      };

      body.querySelectorAll('[data-kind]').forEach((b) => {
        b.onclick = () => { kind = b.dataset.kind; sync(); };
      });
      drawStatus();
      sync();
      el('date').addEventListener('change', () => {
        if (!existing && el('date').value && chosenStatus === 'A marcar') { chosenStatus = 'Marcado'; drawStatus(); }
      });
      el('cancel').onclick = close;

      body.querySelector('form').onsubmit = (e) => {
        e.preventDefault();
        const title = el('title').value.trim();
        const date = el('date').value;
        const time = el('time').value;
        const err = el('error');
        if (!title) { err.textContent = 'Informe o título.'; el('title').focus(); return; }
        if (kind === 'agenda' && !date) { err.textContent = 'Informe a data do compromisso.'; el('date').focus(); return; }
        const general = kind === 'agenda';
        const record = {
          id: existing?.id || generateId(general ? 'evt' : 'pre'),
          title, date, time,
          location: el('loc').value.trim(),
          notes: el('notes').value.trim(),
          ...(general ? { type: 'Compromisso' } : { kind, status: chosenStatus }),
        };
        const ok = ctx.updateState((s) => {
          const key = general ? 'agendaEvents' : 'prenatalAppointments';
          if (existing) {
            s[key] = s[key].map((a) => (a.id === existing.id ? record : a));
            // Troca de tipo: remove o registro da coleção antiga.
            const other = general ? 'prenatalAppointments' : 'agendaEvents';
            s[other] = s[other].filter((a) => a.id !== existing.id);
          } else {
            s[key].push(record);
          }
        });
        if (ok) close();
      };
    }
  );
}

export function quickAddQuestion(ctx) {
  openModal('Nova pergunta para a equipe', `<form id="q-form" class="stack">
    <div class="form-field"><label for="q-text">Pergunta</label><textarea id="q-text" placeholder="Ex.: preciso repetir o ultrassom?"></textarea></div>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="q-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#q-cancel').onclick = close;
    body.querySelector('#q-form').onsubmit = (e) => {
      e.preventDefault();
      const text = body.querySelector('#q-text').value.trim();
      if (!text) return;
      if (ctx.updateState((s) => s.prenatalQuestions.push({ id: generateId('q'), text, done: false }))) close();
    };
  });
}

export function appointmentLabel(record, source) {
  if (source === 'prenatal') return record.kind === 'exame' ? 'Exame' : 'Pré-natal';
  return record.type || 'Compromisso';
}

export function appointmentWhen(record) {
  return `${formatDateBR(record.date)}${record.time ? ` · ${record.time}` : ''}`;
}
