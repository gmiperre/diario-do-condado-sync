import { validateAndMigrateBackup, SCHEMA_VERSION, seedEnxovalItems, createEmptyState } from '../state.js';
import { escapeHtml as esc, confirmAction, toast } from '../components.js';
import { icon } from '../icons.js';
import { plural } from '../calculations.js';

export function renderSettingsView(root, ctx) {
  const { state, replaceState } = ctx;
  const counts = [
    ['Pré-natal', state.prenatalAppointments.length],
    ['Agenda', state.agendaEvents.length],
    ['Perguntas', state.prenatalQuestions.length],
    ['Enxoval', state.enxovalItems.length],
    ['Dias no diário da mãe', Object.keys(state.careDays).length],
    ['Medições de glicose', state.glucoseReadings.length],
    ['Registros da rotina', state.routineLogs.length],
    ['Vacinas', state.vaccines.length],
    ['Contrações', state.contractions.length],
    ['Memórias', state.memories.length],
    ['Medições de crescimento', state.growth.length],
  ];

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Backup e dados</p>
        <h2 class="page-title">Dados</h2>
        <p class="page-subtitle">Tudo fica salvo só neste navegador e neste endereço. Limpar os dados do site apaga o diário.</p>
      </div>
    </div>

    <div class="card-grid two">
      <section class="card">
        <h3>Baixar backup</h3>
        <p class="help-text">Um arquivo JSON com todo o diário. Ele pode conter dados privados sobre a gestação, a rotina e as compras: guarde em local privado.</p>
        <button type="button" class="btn btn-primary" id="btn-export">${icon('download')} Baixar backup JSON</button>
        <p class="help-text" style="margin-top:.5rem">Versão do formato: ${SCHEMA_VERSION}. Backups antigos (versão 2 e 3) continuam aceitos.</p>
      </section>

      <section class="card">
        <h3>Restaurar backup</h3>
        <p class="help-text">O arquivo é validado e resumido antes de qualquer alteração. A restauração substitui os dados deste endereço.</p>
        <input type="file" id="inp-import" accept="application/json,.json" aria-label="Escolher arquivo de backup">
        <div id="import-preview" style="margin-top:.7rem"></div>
      </section>

      <section class="card">
        <h3>O que está salvo</h3>
        <div class="table-wrap"><table><tbody>
          ${counts.map(([k, v]) => `<tr><td>${k}</td><td class="num"><strong>${v}</strong></td></tr>`).join('')}
        </tbody></table></div>
      </section>

      <section class="card">
        <h3>Manutenção</h3>
        <div class="btn-row">
          <button type="button" class="btn btn-secondary" id="btn-seed">Recarregar lista base do enxoval</button>
          <button type="button" class="btn btn-danger" id="btn-reset">Apagar tudo</button>
        </div>
        <p class="help-text" style="margin-top:.6rem">A lista base adiciona os itens do enxoval que ainda não existem, sem duplicar. “Apagar tudo” limpa este navegador e começa um diário novo.</p>
      </section>
    </div>
  `;

  root.querySelector('#btn-export').onclick = () => {
    const blob = new Blob([JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'diario-do-condado-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Backup baixado');
  };

  root.querySelector('#btn-seed').onclick = () => {
    const seed = seedEnxovalItems();
    const ok = ctx.updateState((s) => {
      const existing = new Set(s.enxovalItems.map((i) => `${i.name}|${i.size}`));
      const additions = seed.filter((i) => !existing.has(`${i.name}|${i.size}`));
      s.enxovalItems.push(...additions);
      s.enxovalCategories = [...new Set([...s.enxovalCategories, ...seed.map((i) => i.category)])];
    });
    if (ok) toast('Lista base adicionada');
  };

  root.querySelector('#btn-reset').onclick = () => {
    if (!confirmAction('Apagar todos os dados deste navegador e começar do zero? Baixe um backup antes.')) return;
    if (!confirmAction('Confirma? Esta ação não pode ser desfeita sem o backup.')) return;
    if (replaceState(createEmptyState())) toast('Diário reiniciado');
  };

  root.querySelector('#inp-import').onchange = async (e) => {
    const preview = root.querySelector('#import-preview');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = validateAndMigrateBackup(parsed);
      if (!res.ok) {
        preview.innerHTML = `<div class="alert-banner error">${esc(res.error)}</div>`;
        return;
      }
      const st = res.state;
      preview.innerHTML = `
        <div class="card card-flat">
          <strong>Backup válido</strong>
          <ul class="help-text" style="margin:.4rem 0 .6rem 1rem;padding:0">
            <li>Bebê: ${esc(st.babyName || 'Bebê')}</li>
            <li>Pré-natal: ${st.prenatalAppointments.length} · agenda: ${st.agendaEvents.length}</li>
            <li>Enxoval: ${st.enxovalItems.length} itens</li>
            <li>Diário da mãe: ${plural(Object.keys(st.careDays).length, 'dia', 'dias')} · glicose: ${st.glucoseReadings.length}</li>
            <li>Rotina: ${st.routineLogs.length} · vacinas: ${st.vaccines.length}</li>
          </ul>
          <button type="button" class="btn btn-danger" id="btn-confirm-import">Substituir os dados atuais</button>
        </div>`;
      preview.querySelector('#btn-confirm-import').onclick = () => {
        if (!confirmAction('Substituir todos os dados atuais por este backup?')) return;
        if (replaceState(st)) toast('Backup restaurado');
      };
    } catch {
      preview.innerHTML = '<div class="alert-banner error">Arquivo JSON inválido. Seus dados atuais foram preservados.</div>';
    }
  };
}
