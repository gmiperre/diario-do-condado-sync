import { todayLocalISO, formatDateBR, formatRelativeDay } from '../calculations.js';
import { escapeHtml as esc, openModal, confirmAction, toast } from '../components.js';
import { icon } from '../icons.js';
import { generateId } from '../state.js';

const MAX_PHOTO = 1000;

function monthLabel(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toLocaleUpperCase('pt-BR'));
}

async function compressImage(file) {
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('não foi possível ler o arquivo'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('formato de imagem não suportado'));
    image.src = dataUrl;
  });
  const scale = Math.min(1, MAX_PHOTO / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

function storageUsage(state) {
  try {
    const bytes = new Blob([JSON.stringify(state)]).size;
    return { bytes, pct: Math.min(100, Math.round((bytes / (4.5 * 1024 * 1024)) * 100)) };
  } catch {
    return { bytes: 0, pct: 0 };
  }
}

export function renderMemoriasView(root, ctx) {
  const { state } = ctx;
  const today = todayLocalISO();
  const memories = [...state.memories].sort((a, b) => b.date.localeCompare(a.date));
  const withPhoto = memories.filter((m) => m.photo).length;
  const usage = storageUsage(state);

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Linha do tempo</p>
        <h2 class="page-title">Memórias do Condado</h2>
        <p class="page-subtitle">Os momentos que vocês vão querer lembrar: uma frase, uma foto, uma data.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-primary" id="new-memory">${icon('plus')} Momento</button>
      </div>
    </div>

    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Momentos</span><span class="stat-val">${memories.length}</span><span class="stat-note">${withPhoto} com foto</span></div>
      <div class="stat"><span class="stat-label">Primeiro</span><span class="stat-val">${memories.length ? formatDateBR(memories[memories.length - 1].date) : '—'}</span><span class="stat-note">primeiro momento guardado</span></div>
      <div class="stat"><span class="stat-label">Espaço usado</span><span class="stat-val">${Math.round(usage.bytes / 1024)} KB</span><span class="stat-note">${usage.pct}% do disponível no navegador</span></div>
    </div>

    ${usage.pct > 70 ? `<div class="alert-banner">O espaço do navegador está ficando cheio (${usage.pct}%). Baixe um backup e remova fotos antigas se precisar.</div>` : ''}

    ${memories.length ? memories.map((m, i) => {
      const prev = i > 0 ? memories[i - 1] : null;
      const header = !prev || monthLabel(prev.date) !== monthLabel(m.date)
        ? `<div class="divider-label">${esc(monthLabel(m.date))}</div>` : '';
      return `${header}<article class="memory ${m.photo ? 'has-photo' : ''}">
        ${m.photo ? `<button type="button" class="memory-photo" data-photo="${esc(m.id)}" aria-label="Ver foto de ${esc(m.title)}"><img src="${esc(m.photo)}" alt="${esc(m.photoAlt || m.title)}" loading="lazy"></button>` : ''}
        <div class="memory-body">
          <div class="hstack" style="gap:.4rem"><span class="badge">${formatDateBR(m.date)}</span><span class="help-text">${esc(formatRelativeDay(m.date, today))}</span></div>
          <h3 class="memory-title">${esc(m.title)}</h3>
          ${m.text ? `<p class="memory-text">${esc(m.text)}</p>` : ''}
          <div class="btn-row">
            <button type="button" class="btn btn-ghost btn-sm" data-edit-memory="${esc(m.id)}">Editar</button>
            <button type="button" class="btn btn-ghost btn-sm" data-del-memory="${esc(m.id)}">Excluir</button>
          </div>
        </div>
      </article>`;
    }).join('')
      : `<div class="card"><div class="empty-state">
          <img src="assets/sprites/sprout.svg" class="sprite sprite-md" alt="">
          <p><strong>Nenhum momento ainda.</strong></p>
          <p class="help-text">O primeiro ultrassom, o primeiro chute, o dia em que escolheram o nome. Uma frase e uma foto já bastam.</p>
          <button type="button" class="btn btn-primary" id="new-memory-empty">${icon('plus')} Guardar o primeiro momento</button>
        </div></div>`}
  `;

  const openNew = () => openMemoryModal(ctx, null);
  root.querySelector('#new-memory').onclick = openNew;
  root.querySelector('#new-memory-empty')?.addEventListener('click', openNew);
  root.querySelectorAll('[data-edit-memory]').forEach((b) => {
    b.onclick = () => {
      const m = state.memories.find((x) => x.id === b.dataset.editMemory);
      if (m) openMemoryModal(ctx, m);
    };
  });
  root.querySelectorAll('[data-del-memory]').forEach((b) => {
    b.onclick = () => {
      const m = state.memories.find((x) => x.id === b.dataset.delMemory);
      if (!m || !confirmAction(`Excluir "${m.title}"? A foto também sai do diário.`)) return;
      const idx = state.memories.findIndex((x) => x.id === m.id);
      const ok = ctx.updateState((s) => { s.memories = s.memories.filter((x) => x.id !== m.id); });
      if (ok) toast('Momento excluído', { label: 'Desfazer', run: () => ctx.updateState((s) => s.memories.splice(idx, 0, m)) });
    };
  });
  root.querySelectorAll('[data-photo]').forEach((b) => {
    b.onclick = () => {
      const m = state.memories.find((x) => x.id === b.dataset.photo);
      if (!m?.photo) return;
      openModal(m.title, `<figure class="memory-figure"><img src="${esc(m.photo)}" alt="${esc(m.photoAlt || m.title)}"><figcaption class="help-text">${formatDateBR(m.date)}${m.text ? ` · ${esc(m.text)}` : ''}</figcaption></figure>`);
    };
  });
}

function openMemoryModal(ctx, existing) {
  const m = existing || { date: todayLocalISO(), title: '', text: '', photo: '', photoAlt: '' };
  let photo = m.photo || '';
  let pending = false;

  openModal(existing ? 'Editar momento' : 'Novo momento', `<form id="mem-form" class="stack">
    <div class="form-grid">
      <div class="form-field"><label for="m-date">Data</label><input id="m-date" type="date" value="${esc(m.date)}" max="${todayLocalISO()}"></div>
      <div class="form-field"><label for="m-title">Título</label><input id="m-title" type="text" maxlength="80" value="${esc(m.title)}" placeholder="ex.: Primeiro ultrassom"></div>
    </div>
    <div class="form-field"><label for="m-text">Uma frase sobre o momento</label><textarea id="m-text" maxlength="600" placeholder="O que vocês sentiram, o que aconteceu">${esc(m.text)}</textarea></div>
    <div class="form-field">
      <label for="m-photo">Foto (opcional)</label>
      <input id="m-photo" type="file" accept="image/*">
      <p class="help-text">A foto é reduzida e guardada junto com o diário, então entra no backup.</p>
      <div id="m-preview" class="memory-preview">${photo ? `<img src="${esc(photo)}" alt="Prévia da foto">` : ''}</div>
      ${photo ? '<button type="button" class="btn btn-ghost btn-sm" id="m-remove-photo">Remover foto</button>' : ''}
    </div>
    <p class="field-error" id="m-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar momento</button><button type="button" class="btn btn-secondary" id="m-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#m-cancel').onclick = close;
    body.querySelector('#m-remove-photo')?.addEventListener('click', () => {
      photo = '';
      body.querySelector('#m-preview').innerHTML = '';
      body.querySelector('#m-photo').value = '';
      body.querySelector('#m-remove-photo')?.remove();
    });
    body.querySelector('#m-photo').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const err = body.querySelector('#m-err');
      if (!file.type.startsWith('image/')) { err.textContent = 'Escolha um arquivo de imagem.'; return; }
      if (file.size > 12 * 1024 * 1024) { err.textContent = 'Imagem muito grande (limite 12 MB).'; return; }
      pending = true;
      err.textContent = '';
      body.querySelector('#m-preview').innerHTML = '<p class="help-text">Preparando a foto…</p>';
      try {
        photo = await compressImage(file);
        body.querySelector('#m-preview').innerHTML = `<img src="${photo}" alt="Prévia da foto">`;
      } catch (ex) {
        err.textContent = 'Não foi possível usar esta imagem: ' + ex.message;
      } finally {
        pending = false;
      }
    };
    body.querySelector('#mem-form').onsubmit = (e) => {
      e.preventDefault();
      const err = body.querySelector('#m-err');
      if (pending) { err.textContent = 'Aguarde o preparo da foto terminar.'; return; }
      const title = body.querySelector('#m-title').value.trim();
      const date = body.querySelector('#m-date').value;
      if (!title) { err.textContent = 'Dê um título ao momento.'; return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { err.textContent = 'Informe uma data válida.'; return; }
      const rec = {
        id: existing?.id || generateId('mem'),
        date,
        title,
        text: body.querySelector('#m-text').value.trim(),
        photo,
        photoAlt: title,
      };
      const ok = ctx.updateState((s) => {
        if (existing) s.memories = s.memories.map((x) => (x.id === existing.id ? rec : x));
        else s.memories.push(rec);
      });
      if (ok) close();
      else err.textContent = 'Não foi possível salvar: o espaço do navegador pode estar cheio. Baixe um backup e remova fotos antigas.';
    };
  });
}
