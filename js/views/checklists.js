import { todayLocalISO, formatDateBR } from '../calculations.js';
import { escapeHtml, openModal, confirmAction } from '../components.js';
import { generateId } from '../state.js';

export function renderChecklistsView(root, ctx, moduleKey) {
  const { state, updateState } = ctx;
  const today = todayLocalISO();
  const title = moduleKey === 'preparativos' ? 'Preparativos' : 'Cuidado com a mãe';
  const lists = state.lists.filter((l) => l.module === moduleKey);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <h3>${moduleKey === 'cuidado' ? 'Listas de apoio' : title}</h3>
        <p class="page-subtitle">Listas editáveis. Notas pessoais ficam apenas aqui e não aparecem em Hoje.</p>
      </div>
      <button type="button" class="btn btn-primary" id="btn-new-list">Nova lista</button>
    </div>

    ${lists
      .map((list) => {
        const total = list.tasks.length;
        const done = list.tasks.filter((t) => t.done).length;
        const pct = total === 0 ? 0 : Math.round((done / total) * 100);
        return `
        <div class="card">
          <div class="page-header" style="margin-bottom:0.5rem;">
            <div>
              <h3>${escapeHtml(list.title)}</h3>
              <div class="help-text">${total === 0 ? 'Sem tarefas' : `${done} de ${total} concluídas (${pct}%)`}</div>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-primary btn-sm" data-add-task="${escapeHtml(list.id)}">+ Tarefa</button>
              <button type="button" class="btn btn-secondary btn-sm" data-edit-notes="${escapeHtml(list.id)}">Notas</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-list="${escapeHtml(list.id)}">Excluir lista</button>
            </div>
          </div>
          ${total > 0 ? `<div class="progress-bar" style="margin-bottom:0.75rem;"><div class="progress-fill" style="width:${pct}%"></div></div>` : ''}
          ${list.notes ? `<p class="help-text"><strong>Notas:</strong> ${escapeHtml(list.notes)}</p>` : ''}
          ${list.tasks
            .map((t) => {
              const overdue = !t.done && t.dueDate && t.dueDate < today;
              return `
              <div class="list-item">
                <div>
                  <label style="display:flex;gap:0.5rem;align-items:center;font-weight:500;">
                    <input type="checkbox" style="width:auto;" data-toggle-task="${escapeHtml(list.id)}:${escapeHtml(t.id)}" ${t.done ? 'checked' : ''} />
                    <span class="${t.done ? 'done-text' : ''}">${escapeHtml(t.title)}</span>
                  </label>
                  <div class="help-text">
                    ${t.dueDate ? `Prazo: ${formatDateBR(t.dueDate)}` : 'Sem prazo'}
                    ${overdue ? `<span class="badge badge-warn">Atrasada</span>` : ''}
                    ${t.assignee ? ` · Responsável: ${escapeHtml(t.assignee)}` : ''}
                  </div>
                </div>
                <div class="btn-row">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-task="${escapeHtml(list.id)}:${escapeHtml(t.id)}">Editar</button>
                  <button type="button" class="btn btn-danger btn-sm" data-del-task="${escapeHtml(list.id)}:${escapeHtml(t.id)}">Excluir</button>
                </div>
              </div>`;
            })
            .join('')}
        </div>`;
      })
      .join('')}
  `;

  root.querySelector('#btn-new-list').addEventListener('click', () => {
    openModal(
      'Nova lista',
      `<form id="list-form" class="form-grid">
        <div class="form-field full"><label for="l-title">Nome da lista *</label><input id="l-title" type="text" required /></div>
        <div class="form-field full btn-row"><button type="submit" class="btn btn-primary">Criar</button></div>
      </form>`,
      (body, close) => {
        body.querySelector('#list-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const t = body.querySelector('#l-title').value.trim();
          if (!t) return;
          if (updateState((s) => s.lists.push({ id: generateId('list'), module: moduleKey, title: t, notes: '', tasks: [] }))) {
            close();
          }
        });
      }
    );
  });

  root.querySelectorAll('[data-add-task]').forEach((b) => {
    b.addEventListener('click', () => openTaskModal(b.dataset.addTask, null, updateState));
  });

  root.querySelectorAll('[data-edit-notes]').forEach((b) => {
    b.addEventListener('click', () => {
      const list = state.lists.find((x) => x.id === b.dataset.editNotes);
      if (!list) return;
      openModal(
        `Notas — ${list.title}`,
        `<form id="notes-form" class="form-grid">
          <div class="form-field full"><label for="n-txt">Notas pessoais</label><textarea id="n-txt">${escapeHtml(list.notes)}</textarea></div>
          <div class="form-field full btn-row"><button type="submit" class="btn btn-primary">Salvar</button></div>
        </form>`,
        (body, close) => {
          body.querySelector('#notes-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const notes = body.querySelector('#n-txt').value.trim();
            if (updateState((s) => { const l = s.lists.find((x) => x.id === list.id); if (l) l.notes = notes; })) close();
          });
        }
      );
    });
  });

  root.querySelectorAll('[data-del-list]').forEach((b) => {
    b.addEventListener('click', () => {
      if (confirmAction('Excluir esta lista e todas as suas tarefas?')) {
        updateState((s) => { s.lists = s.lists.filter((x) => x.id !== b.dataset.delList); });
      }
    });
  });

  root.querySelectorAll('[data-toggle-task]').forEach((cb) => {
    cb.addEventListener('change', () => {
      const [lid, tid] = cb.dataset.toggleTask.split(':');
      updateState((s) => {
        const l = s.lists.find((x) => x.id === lid);
        const t = l?.tasks.find((x) => x.id === tid);
        if (t) t.done = cb.checked;
      });
    });
  });

  root.querySelectorAll('[data-edit-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const [lid, tid] = b.dataset.editTask.split(':');
      const l = state.lists.find((x) => x.id === lid);
      const t = l?.tasks.find((x) => x.id === tid);
      if (t) openTaskModal(lid, t, updateState);
    });
  });

  root.querySelectorAll('[data-del-task]').forEach((b) => {
    b.addEventListener('click', () => {
      const [lid, tid] = b.dataset.delTask.split(':');
      if (confirmAction('Excluir esta tarefa?')) {
        updateState((s) => {
          const l = s.lists.find((x) => x.id === lid);
          if (l) l.tasks = l.tasks.filter((x) => x.id !== tid);
        });
      }
    });
  });
}

function openTaskModal(listId, existing, updateState) {
  const t = existing || { title: '', dueDate: '', assignee: '', done: false };
  openModal(
    existing ? 'Editar tarefa' : 'Nova tarefa',
    `<form id="task-form" class="form-grid">
      <div class="form-field full"><label for="t-title">Tarefa *</label><input id="t-title" type="text" value="${escapeHtml(t.title)}" required /></div>
      <div class="form-field"><label for="t-due">Prazo (opcional)</label><input id="t-due" type="date" value="${escapeHtml(t.dueDate)}" /></div>
      <div class="form-field"><label for="t-asg">Responsável (opcional)</label><input id="t-asg" type="text" value="${escapeHtml(t.assignee)}" /></div>
      <div class="form-field full btn-row"><button type="submit" class="btn btn-primary">Salvar</button></div>
    </form>`,
    (body, close) => {
      body.querySelector('#task-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = body.querySelector('#t-title').value.trim();
        if (!title) return;
        const rec = {
          id: existing ? existing.id : generateId('task'),
          title,
          dueDate: body.querySelector('#t-due').value.trim(),
          assignee: body.querySelector('#t-asg').value.trim(),
          done: existing ? existing.done : false,
        };
        const ok = updateState((s) => {
          const l = s.lists.find((x) => x.id === listId);
          if (!l) return;
          if (existing) {
            const idx = l.tasks.findIndex((x) => x.id === existing.id);
            if (idx >= 0) l.tasks[idx] = rec;
          } else {
            l.tasks.push(rec);
          }
        });
        if (ok) close();
      });
    }
  );
}