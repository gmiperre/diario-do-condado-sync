import { formatDateBR } from '../calculations.js';
import { escapeHtml, openModal, confirmAction } from '../components.js';
import { generateId } from '../state.js';
import { openAppointment, removeAppointment } from './appointment.js';

export function renderPrenatalView(root, ctx) {
  const { state, updateState } = ctx;
  const active = state.prenatalAppointments.filter(
    (a) => a.status !== 'Realizado' && a.status !== 'Revisado com a equipe'
  );
  const history = state.prenatalAppointments.filter(
    (a) => a.status === 'Realizado' || a.status === 'Revisado com a equipe'
  );

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h3>Consultas, exames e perguntas</h3>
        <p class="page-subtitle">O status só muda por ação sua. “Revisado com a equipe” não indica resultado normal.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="btn-new-appt">+ Consulta ou exame</button>
        <button type="button" class="btn btn-secondary" id="btn-new-q">Nova pergunta</button>
      </div>
    </div>

    <div class="card">
      <h3>Em acompanhamento</h3>
      ${
        active.length === 0
          ? `<div class="empty-state"><p>Nenhuma consulta ou exame em aberto.</p></div>`
          : active
              .map(
                (a) => `
          <div class="list-item">
            <div>
              <strong>${escapeHtml(a.title)}</strong>
              <span class="badge">${a.kind === 'exame' ? 'Exame' : 'Consulta'}</span>
              <span class="badge ${a.status === 'A marcar' ? 'badge-warn' : ''}">${escapeHtml(a.status || 'A marcar')}</span>
              <div class="help-text">${a.date ? `${formatDateBR(a.date)} · ${escapeHtml(a.time) || 'Horário a definir'}` : 'Data a definir'}${a.location ? ` · ${escapeHtml(a.location)}` : ''}</div>
              ${a.notes ? `<div class="help-text">${escapeHtml(a.notes)}</div>` : ''}
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-edit="${escapeHtml(a.id)}">Ver / editar</button>
              <button type="button" class="btn btn-danger btn-sm" data-del="${escapeHtml(a.id)}">Excluir</button>
            </div>
          </div>`
              )
              .join('')
      }
    </div>

    <div class="card">
      <h3>Histórico (Realizados e Revisados)</h3>
      ${
        history.length === 0
          ? `<p class="help-text">Nenhum exame no histórico.</p>`
          : history
              .map(
                (a) => `
          <div class="list-item">
            <div>
              <strong>${escapeHtml(a.title)}</strong>
              <span class="badge badge-ok">${escapeHtml(a.status)}</span>
              <div class="help-text">${formatDateBR(a.date)}${a.time ? ` · ${escapeHtml(a.time)}` : ''}</div>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-edit="${escapeHtml(a.id)}">Ver / editar</button>
              <button type="button" class="btn btn-danger btn-sm" data-del="${escapeHtml(a.id)}">Excluir</button>
            </div>
          </div>`
              )
              .join('')
      }
    </div>

    <div class="card">
      <h3>Perguntas para a equipe</h3>
      ${
        state.prenatalQuestions.length === 0
          ? `<p class="help-text">Nenhuma pergunta anotada.</p>`
          : state.prenatalQuestions
              .map(
                (q) => `
          <div class="list-item">
            <label style="display:flex;gap:0.5rem;align-items:center;font-weight:400;">
              <input type="checkbox" style="width:auto;" data-toggle-q="${escapeHtml(q.id)}" ${q.done ? 'checked' : ''} />
              <span class="${q.done ? 'done-text' : ''}">${escapeHtml(q.text)}</span>
            </label>
            <button type="button" class="btn btn-danger btn-sm" data-del-q="${escapeHtml(q.id)}">Excluir</button>
          </div>`
              )
              .join('')
      }
    </div>
  `;

  root.querySelector('#btn-new-appt').addEventListener('click', () => openAppointment(ctx, null, 'prenatal'));
  root.querySelector('#btn-new-q').addEventListener('click', () => openQuestionModal(updateState));
  root.querySelectorAll('[data-edit]').forEach((b) => {
    b.addEventListener('click', () => {
      const appt = state.prenatalAppointments.find((x) => x.id === b.dataset.edit);
      if (appt) openAppointment(ctx, appt, 'prenatal');
    });
  });
  root.querySelectorAll('[data-del]').forEach((b) => {
    b.addEventListener('click', () => {
      const appt = state.prenatalAppointments.find((x) => x.id === b.dataset.del);
      if (appt) removeAppointment(ctx, appt, 'prenatal');
    });
  });
  root.querySelectorAll('[data-toggle-q]').forEach((cb) => {
    cb.addEventListener('change', () => {
      updateState((s) => {
        const q = s.prenatalQuestions.find((x) => x.id === cb.dataset.toggleQ);
        if (q) q.done = cb.checked;
      });
    });
  });
  root.querySelectorAll('[data-del-q]').forEach((b) => {
    b.addEventListener('click', () => {
      if (confirmAction('Excluir esta pergunta?')) {
        updateState((s) => {
          s.prenatalQuestions = s.prenatalQuestions.filter((x) => x.id !== b.dataset.delQ);
        });
      }
    });
  });
}

function openQuestionModal(updateState) {
  openModal(
    'Nova pergunta para a equipe',
    `
    <form id="q-form" class="form-grid">
      <div class="form-field full">
        <label for="q-text">Pergunta *</label>
        <textarea id="q-text" required></textarea>
      </div>
      <div class="form-field full btn-row">
        <button type="submit" class="btn btn-primary">Salvar</button>
        <button type="button" class="btn btn-secondary" id="q-cancel">Cancelar</button>
      </div>
    </form>
    `,
    (body, close) => {
      body.querySelector('#q-cancel').addEventListener('click', close);
      body.querySelector('#q-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = body.querySelector('#q-text').value.trim();
        if (!text) return;
        const ok = updateState((s) => {
          s.prenatalQuestions.push({ id: generateId('q'), text, done: false });
        });
        if (ok) close();
      });
    }
  );
}