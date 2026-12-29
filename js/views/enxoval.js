import {
  formatBRL, parseBRLToCents, formatDateBR, isDiaperItem, getItemQuantities, getOfferMetrics,
  canSelectOfferForBudget, getItemEstimate, computeBudget, enxovalProgress, todayLocalISO,
} from '../calculations.js';
import { recognizeStoreFromUrl, SUPPORTED_STORES } from '../storeMatcher.js';
import { escapeHtml as esc, openModal, confirmAction, toast } from '../components.js';
import { icon } from '../icons.js';
import { generateId, seedEnxovalItems, ENXOVAL_CATEGORIES } from '../state.js';

let view = 'grade';
let activeFilters = new Set();
let query = '';
let editFilters = false;
let showCategories = false;
let budgetScope = 'Antes do parto';
let selectedMonth = null;

const SIZES = ['RN', 'P', 'M', 'G'];
const TONES = ['#2E4A33', '#A65A43', '#B98B3F', '#46688A', '#AE5F7C', '#5B6E4F', '#8A6B4A', '#4F6F6B'];

const tone = (name) => TONES[[...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const productLink = (raw, label = 'Abrir anúncio') => {
  const r = recognizeStoreFromUrl(raw);
  return r.valid ? `<a class="store-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>` : '';
};

export function renderEnxovalView(root, ctx) {
  const { state, updateState } = ctx;
  const progress = enxovalProgress(state);
  const budget = computeBudget(state, budgetScope);
  const categories = state.enxovalCategories;
  const selectedFilters = state.enxovalFilters.filter((f) => activeFilters.has(f.id));

  const visible = state.enxovalItems.filter((item) => {
    for (const filter of selectedFilters) {
      const r = filter.rules || {};
      if (r.category && item.category !== r.category) return false;
      if (r.priority && item.priority !== r.priority) return false;
      if (r.size && item.size !== r.size) return false;
      const q = getItemQuantities(item);
      if (r.status === 'faltando' && q.missingQty === 0) return false;
      if (r.status === 'completo' && q.missingQty > 0) return false;
      if (r.status === 'comprados' && q.boughtQty === 0) return false;
      if (r.status === 'presentes' && q.giftedQty === 0) return false;
    }
    if (query) {
      const hay = `${item.name} ${item.category} ${item.size} ${item.notes}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  const months = Object.keys(budget.installmentsByMonth).sort();
  if (selectedMonth && !months.includes(selectedMonth)) selectedMonth = null;
  const maxMonth = Math.max(1, ...months.map((m) => budget.installmentsByMonth[m].totalCents));

  root.innerHTML = `
    <div class="page-header">
      <div>
        <p class="eyebrow">Caderno de compras</p>
        <h2 class="page-title">Enxoval</h2>
        <p class="page-subtitle">Cada item em uma coluna de “tenho”, com comprados e presentes juntos. Tudo editável aqui mesmo.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" id="btn-cats">${icon('tag')} Categorias</button>
        <button type="button" class="btn btn-secondary" id="btn-link">${icon('link')} Oferta por link</button>
        <button type="button" class="btn btn-primary" id="btn-new">${icon('plus')} Item</button>
      </div>
    </div>

    <div class="stat-strip">
      <div class="stat"><span class="stat-label">Progresso</span><span class="stat-val">${progress.pct}%</span>
        <span class="stat-note">${progress.owned}/${progress.planned} peças · ${progress.done}/${progress.items} itens completos</span></div>
      <div class="stat ${progress.missing ? '' : 'ok'}"><span class="stat-label">Faltando</span><span class="stat-val">${progress.missing}</span><span class="stat-note">peças para completar</span></div>
      <div class="stat"><span class="stat-label">Já pago</span><span class="stat-val">${formatBRL(budget.paidCents)}</span>
        <span class="stat-note">${formatBRL(budget.openInstallmentsCents)} em parcelas abertas</span></div>
      <div class="stat"><span class="stat-label">Previsão</span><span class="stat-val">${formatBRL(budget.forecastCents)}</span>
        <span class="stat-note">${budget.isPartial ? 'parcial: há itens a cotar' : budget.capCents !== null ? `teto ${formatBRL(budget.capCents)}` : 'sem teto definido'}</span></div>
    </div>

    ${!state.enxovalItems.some((i) => String(i.id).startsWith('seed-')) ? `<div class="alert-banner" style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap;background:var(--moss-tint);border-color:#CBE0CB;color:var(--moss)">
      <strong>Sua lista ainda não tem a base do enxoval.</strong>
      <span>${seedEnxovalItems().length} itens com tamanhos RN, P e M, sem duplicar o que já existe.</span>
      <button type="button" class="btn btn-primary btn-sm right" id="btn-seed-top">Carregar lista base</button>
    </div>` : ''}
    <div class="card card-tight">
      <div class="search-row">
        <div class="segmented" role="group" aria-label="Modo de visualização">
          <button type="button" data-view="grade" class="${view === 'grade' ? 'active' : ''}">${icon('grid')} Grade</button>
          <button type="button" data-view="cards" class="${view === 'cards' ? 'active' : ''}">${icon('list')} Cartões</button>
        </div>
        <input type="search" id="ex-search" placeholder="Buscar item, categoria ou tamanho" value="${esc(query)}" aria-label="Buscar no enxoval">
        <button type="button" class="btn btn-ghost btn-sm" id="btn-cap">${icon('scale')} Teto</button>
      </div>
      <div class="chip-row" id="filter-chips"></div>
      <p class="help-text" id="ex-count" style="margin-top:.4rem">${visible.length} de ${state.enxovalItems.length} itens${selectedFilters.length ? ` · filtros: ${selectedFilters.map((f) => esc(f.name)).join(' + ')}` : ''}</p>
    </div>

    <div id="cats-panel" class="${showCategories ? '' : 'hidden'}"></div>
    <div id="ex-list"></div>

    <details class="fold" style="margin-top:1rem">
      <summary>Orçamento, parcelas e subtotais <span class="fold-chev">›</span></summary>
      <div class="fold-body">
        <div class="segmented" style="margin-bottom:.6rem">
          <button type="button" data-scope="Antes do parto" class="${budgetScope === 'Antes do parto' ? 'active' : ''}">Antes do parto</button>
          <button type="button" data-scope="Todo o enxoval" class="${budgetScope === 'Todo o enxoval' ? 'active' : ''}">Todo o enxoval</button>
        </div>
        <div class="table-wrap">
          <table><thead><tr><th>Grupo</th><th class="num">Estimativa restante</th><th class="num">A cotar</th></tr></thead><tbody>
            ${subtotals(state, budgetScope).map((g) => `<tr><td>${esc(g.category)}</td><td class="num">${formatBRL(g.knownCents)}</td><td class="num">${g.toQuote || '—'}</td></tr>`).join('')}
          </tbody></table>
        </div>
        ${months.length ? `<h4 style="margin-top:1rem">Parcelas em aberto por mês</h4>
          <div class="bars" style="height:110px">
            ${months.map((m) => {
              const total = budget.installmentsByMonth[m].totalCents;
              return `<button type="button" class="bar-col" data-month="${m}" style="border:none;background:none;cursor:pointer" title="${esc(m)}: ${formatBRL(total)}">
                <span class="bar-val">${formatBRL(total)}</span>
                <span class="bar-track"><span class="bar-fill ${selectedMonth === m ? 'clay' : ''}" style="height:${Math.max(6, Math.round((total / maxMonth) * 100))}%"></span></span>
                <span class="bar-label">${esc(m.slice(5))}/${esc(m.slice(2, 4))}</span>
              </button>`;
            }).join('')}
          </div>
          ${selectedMonth ? `<div class="table-wrap" style="margin-top:.6rem"><table><thead><tr><th>Item</th><th>Vencimento</th><th class="num">Valor</th><th></th></tr></thead><tbody>
            ${budget.installmentsByMonth[selectedMonth].rows.map((r) => `<tr><td>${esc(r.itemName)}</td><td>${formatDateBR(r.dueDate)} ${r.overdue ? '<span class="badge badge-warn">atrasada</span>' : ''}</td><td class="num">${formatBRL(r.amountCents)}</td>
              <td><button type="button" class="btn btn-secondary btn-sm" data-pay="${esc(r.itemId)}|${esc(r.purchaseId)}|${esc(r.installmentId)}">Marcar paga</button></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="help-text">Toque em um mês para ver as parcelas.</p>'}
        ` : '<p class="help-text">Nenhuma compra parcelada registrada.</p>'}
      </div>
    </details>
  `;

  /* filtros */
  const chips = root.querySelector('#filter-chips');
  chips.innerHTML = [
    `<button type="button" class="chip ${activeFilters.size === 0 ? 'active' : ''}" data-filter="">Todos</button>`,
    ...state.enxovalFilters.map((f) => `<span class="hstack" style="gap:.15rem">
      <button type="button" class="chip ${activeFilters.has(f.id) ? 'active' : ''}" data-filter="${esc(f.id)}" aria-pressed="${activeFilters.has(f.id)}">${esc(f.name)}</button>
      ${editFilters ? `<button type="button" class="icon-btn" data-edit-filter="${esc(f.id)}" aria-label="Editar filtro ${esc(f.name)}">${icon('edit')}</button>
      <button type="button" class="icon-btn danger" data-del-filter="${esc(f.id)}" aria-label="Excluir filtro ${esc(f.name)}">${icon('trash')}</button>` : ''}
    </span>`),
    `<button type="button" class="chip chip-add" id="btn-filter">+ Filtro</button>`,
    state.enxovalFilters.length ? `<button type="button" class="btn btn-ghost btn-sm" id="btn-edit-filters">${editFilters ? 'Concluir' : 'Editar filtros'}</button>` : '',
  ].join('');

  chips.querySelectorAll('[data-filter]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.filter;
      if (!id) activeFilters.clear();
      else if (activeFilters.has(id)) activeFilters.delete(id);
      else activeFilters.add(id);
      renderEnxovalView(root, ctx);
    };
  });
  chips.querySelectorAll('[data-edit-filter]').forEach((b) => {
    b.onclick = () => openFilterModal(ctx, state.enxovalFilters.find((f) => f.id === b.dataset.editFilter));
  });
  chips.querySelectorAll('[data-del-filter]').forEach((b) => {
    b.onclick = () => {
      const f = state.enxovalFilters.find((x) => x.id === b.dataset.delFilter);
      if (!f) return;
      activeFilters.delete(f.id);
      const idx = state.enxovalFilters.findIndex((x) => x.id === f.id);
      const ok = updateState((s) => { s.enxovalFilters = s.enxovalFilters.filter((x) => x.id !== f.id); });
      if (ok) toast('Filtro excluído', { label: 'Desfazer', run: () => updateState((s) => s.enxovalFilters.splice(idx, 0, f)) });
    };
  });

  root.querySelector('#btn-filter').onclick = () => openFilterModal(ctx, null);
  root.querySelector('#btn-edit-filters')?.addEventListener('click', () => { editFilters = !editFilters; renderEnxovalView(root, ctx); });
  root.querySelectorAll('[data-view]').forEach((b) => {
    b.onclick = () => { view = b.dataset.view; renderEnxovalView(root, ctx); };
  });
  root.querySelector('#ex-search').oninput = (e) => {
    query = e.target.value;
    const box = root.querySelector('#ex-list');
    drawList(box, ctx, visible);
    root.querySelector('#ex-count').textContent = `${box.querySelectorAll('[data-item-row], [data-item-card]').length} de ${state.enxovalItems.length} itens`;
  };
  root.querySelector('#btn-new').onclick = () => openItemModal(ctx, null, selectedFilters[0]?.rules?.category || '');
  root.querySelector('#btn-link').onclick = () => openLinkModal(ctx);
  root.querySelector('#btn-cats').onclick = () => { showCategories = !showCategories; renderEnxovalView(root, ctx); };
  root.querySelector('#btn-cap').onclick = () => openCapModal(ctx);
  root.querySelector('#btn-seed-top')?.addEventListener('click', () => {
    const seed = seedEnxovalItems();
    const ok = updateState((s) => {
      const existing = new Set(s.enxovalItems.map((i) => `${i.name}|${i.size}`));
      s.enxovalItems.push(...seed.filter((i) => !existing.has(`${i.name}|${i.size}`)));
      s.enxovalCategories = [...new Set([...s.enxovalCategories, ...seed.map((i) => i.category)])];
    });
    if (ok) toast('Lista base adicionada');
  });
  root.querySelectorAll('[data-scope]').forEach((b) => {
    b.onclick = () => { budgetScope = b.dataset.scope; renderEnxovalView(root, ctx); };
  });
  root.querySelectorAll('[data-month]').forEach((b) => {
    b.onclick = () => { selectedMonth = selectedMonth === b.dataset.month ? null : b.dataset.month; renderEnxovalView(root, ctx); };
  });
  root.querySelectorAll('[data-pay]').forEach((b) => {
    b.onclick = () => {
      const [iid, pid, instId] = b.dataset.pay.split('|');
      updateState((s) => {
        const inst = s.enxovalItems.find((x) => x.id === iid)?.purchases.find((x) => x.id === pid)?.installments.find((x) => x.id === instId);
        if (inst) inst.paid = true;
      });
    };
  });

  drawCategories(root.querySelector('#cats-panel'), ctx, categories);
  drawList(root.querySelector('#ex-list'), ctx, visible);
}

function subtotals(state, scope) {
  const map = new Map();
  for (const item of state.enxovalItems) {
    if (scope !== 'Todo o enxoval' && item.priority !== 'Antes do parto') continue;
    const g = map.get(item.category) || { category: item.category, knownCents: 0, toQuote: 0 };
    const est = getItemEstimate(item);
    if (est.status === 'to_quote') g.toQuote += 1;
    else g.knownCents += est.cents;
    map.set(item.category, g);
  }
  return [...map.values()].sort((a, b) => b.knownCents - a.knownCents);
}

/* ------------------------------ listas ------------------------------ */

function drawList(container, ctx, items) {
  if (view === 'grade') drawGrade(container, ctx, items);
  else drawCards(container, ctx, items);
}

function drawCards(container, ctx, items) {
  const state = ctx.state;
  if (!items.length) {
    container.innerHTML = `<div class="card"><div class="empty-state"><img src="assets/sprites/basket.svg" class="sprite sprite-md" alt="">
      <p>Nenhum item com esses filtros.</p><div class="btn-row"><button type="button" class="btn btn-secondary btn-sm" id="empty-clear">Limpar filtros</button>
      ${state.enxovalItems.length === 0 ? '<button type="button" class="btn btn-primary btn-sm" id="empty-seed">Carregar lista base</button>' : ''}</div></div></div>`;
    container.querySelector('#empty-clear')?.addEventListener('click', () => { activeFilter = ''; query = ''; renderEnxovalView(container.closest('.view-root'), ctx); });
    container.querySelector('#empty-seed')?.addEventListener('click', () => {
      if (ctx.updateState((s) => { s.enxovalItems = seedEnxovalItems(); s.enxovalCategories = [...new Set([...s.enxovalCategories, ...seedEnxovalItems().map((i) => i.category)])]; })) toast('Lista base carregada');
    });
    return;
  }

  const byCat = new Map();
  for (const item of items) {
    if (!byCat.has(item.category)) byCat.set(item.category, []);
    byCat.get(item.category).push(item);
  }

  container.innerHTML = [...byCat.entries()].map(([category, list]) => `
    <section style="margin-bottom:1.1rem">
      <div class="divider-label"><span class="cat-dot" style="background:${tone(category)}"></span> ${esc(category)} · ${list.length}</div>
      <div class="card-grid">
        ${list.map((item) => {
          const q = getItemQuantities(item);
          const est = getItemEstimate(item);
          return `<article class="tile" data-item-card="${esc(item.id)}">
            <div class="tile-head">
              <div style="min-width:0">
                <h4 class="tile-title">${esc(item.name)} ${item.size ? `<span class="badge">${esc(item.size)}</span>` : ''}</h4>
                <p class="tile-sub">${item.priority === 'Pode esperar' ? 'Pode esperar' : 'Antes do parto'}${item.offers.length ? ` · ${item.offers.length} oferta(s)` : ''}</p>
              </div>
              <div style="text-align:right;flex:none">
                <div class="tile-figure" style="color:${q.missingQty ? 'var(--clay)' : 'var(--ok)'}">${q.ownedQty}<span style="font-size:.8rem;color:var(--ink-faint)">/${q.plannedQty}</span></div>
                <div class="tile-sub">${q.missingQty ? `falta ${q.missingQty}` : 'completo'}</div>
              </div>
            </div>
            <div class="progress"><div class="progress-fill ${q.missingQty ? 'clay' : ''}" style="width:${q.pct}%"></div></div>
            <p class="help-text" style="margin:0">Tenho ${q.ownedQty} de ${q.plannedQty}: ${q.boughtQty} comprado(s), ${q.giftedQty} presente(s)</p>
            <div class="btn-row" style="gap:.4rem;flex-wrap:nowrap">
              <button type="button" class="btn btn-secondary btn-sm" style="flex:1" data-buy-one="${esc(item.id)}">${icon('plus')} Comprei</button>
              <button type="button" class="btn btn-secondary btn-sm" style="flex:1" data-gift-one="${esc(item.id)}">${icon('sparkle')} Ganhei</button>
            </div>
            <div class="hstack" style="margin-top:-.15rem">
              <button type="button" class="btn btn-ghost btn-sm" data-offers="${esc(item.id)}">Ofertas${item.offers.length ? ` (${item.offers.length})` : ''}</button>
              <span class="right hstack" style="gap:.1rem">
                <button type="button" class="icon-btn" data-edit-item="${esc(item.id)}" aria-label="Editar ${esc(item.name)}">${icon('edit')}</button>
                <button type="button" class="icon-btn danger" data-del-item="${esc(item.id)}" aria-label="Excluir ${esc(item.name)}">${icon('trash')}</button>
              </span>
            </div>
            ${q.missingQty > 0 ? `<p class="help-text" style="margin:0">Estimativa restante: <strong>${est.status === 'to_quote' ? 'a cotar' : formatBRL(est.cents)}</strong></p>` : ''}
          </article>`;
        }).join('')}
      </div>
    </section>`).join('');

  bindItemActions(container, ctx);
}

function drawGrade(container, ctx, items) {
  if (!items.length) {
    container.innerHTML = `<div class="card"><p class="help-text">Nenhum item com esses filtros.</p></div>`;
    return;
  }
  const groups = new Map();
  for (const item of items) {
    const key = `${item.category}|${item.base || item.name}`;
    if (!groups.has(key)) groups.set(key, { category: item.category, base: item.base || item.name, items: [] });
    groups.get(key).items.push(item);
  }
  const byCat = new Map();
  for (const g of groups.values()) {
    if (!byCat.has(g.category)) byCat.set(g.category, []);
    byCat.get(g.category).push(g);
  }

  const cell = (item) => {
    if (!item) return `<td class="num grade-cell" style="color:var(--ink-faint)">—</td>`;
    const q = getItemQuantities(item);
    const cls = q.missingQty === 0 ? 'done' : 'missing';
    return `<td class="num grade-cell"><button type="button" class="chip ${q.missingQty === 0 ? 'active' : ''}" data-item-row="${esc(item.id)}" style="padding:.15rem .45rem;font-size:.78rem;border:none;background:${q.missingQty ? 'var(--paper-2)' : 'var(--ok-tint)'};color:${q.missingQty ? 'var(--clay)' : 'var(--ok)'}" title="${esc(item.name)} ${esc(item.size || 'único')}: tenho ${q.ownedQty} de ${q.plannedQty}">${q.ownedQty}/${q.plannedQty}</button></td>`;
  };

  container.innerHTML = [...byCat.entries()].map(([category, rows]) => `
    <section class="card" style="margin-bottom:1rem">
      <div class="section-head" style="margin-bottom:.4rem">
        <div class="hstack"><span class="cat-dot" style="background:${tone(category)}"></span><h3 style="margin:0;font-size:1rem">${esc(category)}</h3></div>
        <button type="button" class="btn btn-ghost btn-sm" data-add-in="${esc(category)}">${icon('plus')} item aqui</button>
      </div>
      <div class="table-wrap">
        <table class="grade-table">
          <thead><tr><th>Item</th>${SIZES.map((s) => `<th class="num">${s}</th>`).join('')}<th class="num">Único</th><th class="num">Tenho</th><th class="num">Falta</th></tr></thead>
          <tbody>
            ${rows.map((row) => {
              const sized = row.items.filter((i) => i.size);
              const unique = row.items.filter((i) => !i.size);
              const planned = row.items.reduce((a, i) => a + getItemQuantities(i).plannedQty, 0);
              const owned = row.items.reduce((a, i) => a + getItemQuantities(i).metQty, 0);
              const missing = row.items.reduce((a, i) => a + getItemQuantities(i).missingQty, 0);
              return `<tr>
                <td class="grade-name">
                  <span>${esc(row.base)} ${row.items.length === 1 && row.items[0].priority === 'Pode esperar' ? '<span class="badge">pode esperar</span>' : ''}</span>
                  <span class="grade-actions">
                    ${row.items.length === 1
                      ? `<button type="button" class="icon-btn" data-edit-item="${esc(row.items[0].id)}" aria-label="Editar ${esc(row.base)}">${icon('edit')}</button>
                         <button type="button" class="icon-btn danger" data-del-item="${esc(row.items[0].id)}" aria-label="Excluir ${esc(row.base)}">${icon('trash')}</button>`
                      : `<button type="button" class="icon-btn" data-row-panel="${esc(row.items[0].id)}" aria-label="Abrir ${esc(row.base)}">${icon('more')}</button>`}
                  </span>
                </td>
                ${SIZES.map((s) => cell(sized.find((i) => i.size === s))).join('')}
                ${cell(unique[0])}
                <td class="num grade-cell"><strong>${owned}/${planned}</strong></td>
                <td class="num grade-cell"><span class="${missing ? 'missing' : 'done'}">${missing || '✓'}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </section>`).join('') + `<p class="help-text">Toque em um número para abrir o item e somar compras ou presentes.</p>`;

  container.querySelectorAll('[data-item-row]').forEach((b) => {
    b.onclick = () => {
      const item = ctx.state.enxovalItems.find((i) => i.id === b.dataset.itemRow);
      if (item) openItemQuick(ctx, item);
    };
  });
  container.querySelectorAll('[data-add-in]').forEach((b) => {
    b.onclick = () => openItemModal(ctx, null, b.dataset.addIn);
  });
  container.querySelectorAll('[data-row-panel]').forEach((b) => {
    b.onclick = () => {
      const item = ctx.state.enxovalItems.find((i) => i.id === b.dataset.rowPanel);
      if (item) openItemQuick(ctx, item);
    };
  });
  bindItemActions(container, ctx);
}

function bindItemActions(container, ctx) {
  container.querySelectorAll('[data-buy-one]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.buyOne;
      const purchase = { id: generateId('buy'), qty: 1, mode: 'avista', totalCents: null, date: todayLocalISO(), qtyOnly: true, installments: [] };
      const ok = ctx.updateState((s) => {
        const item = s.enxovalItems.find((i) => i.id === id);
        if (item) item.purchases.push(purchase);
      });
      if (ok) toast('+1 comprado', { label: 'Desfazer', run: () => ctx.updateState((s) => { const i = s.enxovalItems.find((x) => x.id === id); if (i) i.purchases = i.purchases.filter((p) => p.id !== purchase.id); }) });
    };
  });
  container.querySelectorAll('[data-gift-one]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.giftOne;
      const before = ctx.state.enxovalItems.find((i) => i.id === id)?.giftedQty || 0;
      const ok = ctx.updateState((s) => { const i = s.enxovalItems.find((x) => x.id === id); if (i) i.giftedQty += 1; });
      if (ok) toast('+1 presente', { label: 'Desfazer', run: () => ctx.updateState((s) => { const i = s.enxovalItems.find((x) => x.id === id); if (i) i.giftedQty = before; }) });
    };
  });
  container.querySelectorAll('[data-offers]').forEach((b) => {
    b.onclick = () => {
      const item = ctx.state.enxovalItems.find((i) => i.id === b.dataset.offers);
      if (item) openOffersModal(ctx, item);
    };
  });
  container.querySelectorAll('[data-edit-item]').forEach((b) => {
    b.onclick = () => {
      const item = ctx.state.enxovalItems.find((i) => i.id === b.dataset.editItem);
      if (item) openItemModal(ctx, item);
    };
  });
  container.querySelectorAll('[data-del-item]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.delItem;
      const item = ctx.state.enxovalItems.find((i) => i.id === id);
      if (!item || !confirmAction(`Excluir "${item.name}" e suas compras e ofertas?`)) return;
      const idx = ctx.state.enxovalItems.findIndex((i) => i.id === id);
      const ok = ctx.updateState((s) => { s.enxovalItems = s.enxovalItems.filter((i) => i.id !== id); });
      if (ok) toast('Item excluído', { label: 'Desfazer', run: () => ctx.updateState((s) => s.enxovalItems.splice(idx, 0, item)) });
    };
  });
}

function askText(title, label, value, onSave) {
  openModal(title, `<form id="ask-form" class="stack">
    <div class="form-field"><label for="ask-input">${esc(label)}</label><input id="ask-input" type="text" maxlength="80" value="${esc(value)}"></div>
    <p class="field-error" id="ask-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="ask-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#ask-cancel').onclick = close;
    body.querySelector('#ask-form').onsubmit = (e) => {
      e.preventDefault();
      const v = body.querySelector('#ask-input').value.trim();
      if (!v) { body.querySelector('#ask-err').textContent = 'Escreva um valor.'; return; }
      close();
      onSave(v);
    };
  });
}

/* --------------------------- painel de item --------------------------- */

function openItemQuick(ctx, item) {
  const q = getItemQuantities(item);
  openModal(item.name, `<div class="stack">
    <div class="hstack" style="justify-content:space-between">
      <div><p class="eyebrow">${esc(item.category)}${item.size ? ` · ${esc(item.size)}` : ''}</p>
        <h3 style="margin:0">Tenho ${q.ownedQty} de ${q.plannedQty}</h3>
        <p class="help-text">${q.boughtQty} comprado(s) · ${q.giftedQty} presente(s) · ${q.missingQty} faltando</p></div>
    </div>
    <div class="progress"><div class="progress-fill ${q.missingQty ? 'clay' : ''}" style="width:${q.pct}%"></div></div>
    <div class="hstack">
      <button type="button" class="btn btn-primary btn-sm" id="q-buy">+ comprado</button>
      <button type="button" class="btn btn-secondary btn-sm" id="q-gift">+ presente</button>
      <button type="button" class="btn btn-secondary btn-sm" id="q-less">− 1</button>
    </div>
    <div class="hstack">
      <button type="button" class="btn btn-ghost btn-sm" id="q-plan">Quantidade planejada</button>
      <button type="button" class="btn btn-ghost btn-sm" id="q-edit">Editar item</button>
      <button type="button" class="btn btn-ghost btn-sm" id="q-offers">Ofertas (${item.offers.length})</button>
      <button type="button" class="btn btn-ghost btn-sm" id="q-del" style="color:var(--danger)">Excluir</button>
    </div>
  </div>`, (body, close) => {
    const act = (fn) => { if (ctx.updateState(fn)) { close(); openItemQuick(ctx, ctx.state.enxovalItems.find((i) => i.id === item.id)); } };
    body.querySelector('#q-buy').onclick = () => act((s) => {
      const i = s.enxovalItems.find((x) => x.id === item.id);
      if (i) i.purchases.push({ id: generateId('buy'), qty: 1, mode: 'avista', totalCents: null, date: todayLocalISO(), qtyOnly: true, installments: [] });
    });
    body.querySelector('#q-gift').onclick = () => act((s) => { const i = s.enxovalItems.find((x) => x.id === item.id); if (i) i.giftedQty += 1; });
    body.querySelector('#q-less').onclick = () => act((s) => {
      const i = s.enxovalItems.find((x) => x.id === item.id);
      if (!i) return;
      const quick = [...i.purchases].reverse().find((p) => p.qtyOnly);
      if (quick) i.purchases = i.purchases.filter((p) => p.id !== quick.id);
      else if (i.giftedQty > 0) i.giftedQty -= 1;
    });
    body.querySelector('#q-plan').onclick = () => {
      askText('Quantidade planejada', 'Quantas peças você quer ter?', String(item.plannedQty), (v) => {
        const n = Number(v.replace(/\D/g, ''));
        if (!Number.isInteger(n) || n < 0) return;
        act((s) => { const i = s.enxovalItems.find((x) => x.id === item.id); if (i) i.plannedQty = n; });
      });
    };
    body.querySelector('#q-edit').onclick = () => { close(); openItemModal(ctx, item); };
    body.querySelector('#q-del').onclick = () => {
      close();
      if (!confirmAction(`Excluir "${item.name}" e suas compras e ofertas?`)) return;
      const idx = ctx.state.enxovalItems.findIndex((i) => i.id === item.id);
      const ok = ctx.updateState((s) => { s.enxovalItems = s.enxovalItems.filter((i) => i.id !== item.id); });
      if (ok) toast('Item excluído', { label: 'Desfazer', run: () => ctx.updateState((s) => s.enxovalItems.splice(idx, 0, item)) });
    };
    body.querySelector('#q-offers').onclick = () => { close(); openOffersModal(ctx, item); };
  });
}

function openItemModal(ctx, existing, presetCategory = '', presetLink = '') {
  const { state } = ctx;
  const isNew = !existing?.id;
  const it = !isNew ? existing : { name: '', base: '', category: presetCategory || state.enxovalCategories[0] || 'Outros', size: '', priority: 'Antes do parto', plannedQty: 1, estimatedUnitCents: null, link: presetLink, notes: '' };
  const estStr = Number.isInteger(it.estimatedUnitCents) ? (it.estimatedUnitCents / 100).toFixed(2).replace('.', ',') : '';
  const cats = [...new Set([...state.enxovalCategories, it.category].filter(Boolean))];

  openModal(isNew ? 'Novo item' : 'Editar item', `<form id="item-form" class="stack" novalidate>
    <div class="form-field"><label for="it-name">Nome</label><input id="it-name" type="text" maxlength="80" value="${esc(it.name)}" placeholder="ex.: Bodies manga curta"></div>
    <div class="form-grid">
      <div class="form-field"><label for="it-cat">Categoria</label>
        <select id="it-cat">${cats.map((c) => `<option ${c === it.category ? 'selected' : ''}>${esc(c)}</option>`).join('')}<option value="__new">Criar categoria…</option></select>
      </div>
      <div class="form-field"><label for="it-size">Tamanho</label>
        <div class="chip-row" id="it-size-chips">${['', 'RN', 'P', 'M', 'G'].map((s) => `<button type="button" class="chip ${(it.size || '') === s ? 'active' : ''}" data-size="${s}">${s || 'Único'}</button>`).join('')}</div>
      </div>
    </div>
    <div class="form-grid">
      <div class="form-field"><label for="it-plan">Quantidade planejada</label><input id="it-plan" type="number" min="0" step="1" value="${it.plannedQty}"></div>
      <div class="form-field"><label for="it-prio">Prioridade</label><select id="it-prio">
        <option ${it.priority === 'Antes do parto' ? 'selected' : ''}>Antes do parto</option>
        <option ${it.priority === 'Pode esperar' ? 'selected' : ''}>Pode esperar</option></select></div>
    </div>
    <div class="form-grid">
      <div class="form-field"><label for="it-est">Preço estimado por unidade (R$)</label><input id="it-est" type="text" value="${esc(estStr)}" placeholder="vazio = a cotar"></div>
      <div class="form-field"><label for="it-link">Link de loja</label><input id="it-link" type="text" inputmode="url" value="${esc(it.link)}" placeholder="www.loja.com.br/produto"></div>
    </div>
    <div class="form-field"><label for="it-notes">Notas</label><input id="it-notes" type="text" maxlength="200" value="${esc(it.notes)}"></div>
    <p class="field-error" id="it-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button><button type="button" class="btn btn-secondary" id="it-cancel">Cancelar</button></div>
  </form>`, (body, close) => {
    let size = it.size || '';
    body.querySelectorAll('[data-size]').forEach((b) => {
      b.onclick = () => {
        size = b.dataset.size;
        body.querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('active', x === b));
      };
    });
    body.querySelector('#it-cat').onchange = (e) => {
      if (e.target.value !== '__new') return;
      e.target.value = it.category;
      askText('Nova categoria', 'Nome da categoria', '', (name) => {
        ctx.updateState((s) => { if (!s.enxovalCategories.includes(name)) s.enxovalCategories.push(name); });
        const sel = body.querySelector('#it-cat');
        sel.insertAdjacentHTML('beforeend', `<option value="${esc(name)}">${esc(name)}</option>`);
        sel.value = name;
      });
    };
    body.querySelector('#it-cancel').onclick = close;
    body.querySelector('#item-form').onsubmit = (e) => {
      e.preventDefault();
      const err = body.querySelector('#it-err');
      const name = body.querySelector('#it-name').value.trim();
      const category = body.querySelector('#it-cat').value;
      const plannedQty = Number(body.querySelector('#it-plan').value);
      const est = parseBRLToCents(body.querySelector('#it-est').value);
      const rawLink = body.querySelector('#it-link').value.trim();
      const parsed = recognizeStoreFromUrl(rawLink);
      if (!name) { err.textContent = 'Informe o nome do item.'; return; }
      if (!Number.isInteger(plannedQty) || plannedQty < 0) { err.textContent = 'Quantidade precisa ser inteiro ≥ 0.'; return; }
      if (est.invalid) { err.textContent = 'Preço estimado inválido.'; return; }
      if (rawLink && !parsed.valid) { err.textContent = 'Link inválido: use um endereço http ou https.'; return; }
      const rec = {
        name, category, size,
        base: (!isNew && existing.base && existing.size === size ? existing.base : name),
        priority: body.querySelector('#it-prio').value,
        plannedQty,
        estimatedUnitCents: est.empty ? null : est.cents,
        link: parsed.valid ? parsed.url : '',
        notes: body.querySelector('#it-notes').value.trim(),
      };
      const ok = ctx.updateState((s) => {
        if (!isNew) {
          const target = s.enxovalItems.find((x) => x.id === existing.id);
          if (target) Object.assign(target, rec);
        } else {
          s.enxovalItems.push({
            id: generateId('item'), ...rec, subcategory: '', giftedQty: 0,
            selectedOfferId: null, purchases: [], offers: [],
          });
        }
        if (!s.enxovalCategories.includes(category)) s.enxovalCategories.push(category);
      });
      if (ok) close();
    };
  });
}

/* --------------------------- categorias --------------------------- */

function drawCategories(panel, ctx, categories) {
  if (!panel) return;
  if (panel.classList.contains('hidden')) { panel.innerHTML = ''; return; }
  const counts = new Map();
  for (const item of ctx.state.enxovalItems) counts.set(item.category, (counts.get(item.category) || 0) + 1);
  panel.innerHTML = `<section class="card">
    <div class="section-head"><div><h3>Categorias</h3><p class="help-text">Renomear aqui atualiza os itens. Excluir move os itens para “Outros”.</p></div>
      <button type="button" class="btn btn-ghost btn-sm" id="reset-cats">Restaurar padrão</button></div>
    ${categories.map((c) => `<div class="list-item">
      <div class="li-main hstack"><span class="cat-dot" style="background:${tone(c)}"></span>
        <strong>${esc(c)}</strong> <span class="count-chip">${counts.get(c) || 0}</span></div>
      <div class="btn-row">
        <button type="button" class="icon-btn" data-rename-cat="${esc(c)}" aria-label="Renomear ${esc(c)}">${icon('edit')}</button>
        <button type="button" class="icon-btn danger" data-del-cat="${esc(c)}" aria-label="Excluir ${esc(c)}">${icon('trash')}</button>
      </div>
    </div>`).join('')}
    <form class="inline-input" id="cat-add" style="margin-top:.6rem">
      <input type="text" id="cat-name" placeholder="Nova categoria e Enter" maxlength="60" aria-label="Nova categoria">
      <button type="submit" class="btn btn-primary btn-sm">${icon('plus')}</button>
    </form>
  </section>`;

  panel.querySelector('#cat-add').onsubmit = (e) => {
    e.preventDefault();
    const input = panel.querySelector('#cat-name');
    const name = input.value.trim();
    if (!name) return;
    if (ctx.updateState((s) => { if (!s.enxovalCategories.includes(name)) s.enxovalCategories.push(name); })) {
      requestAnimationFrame(() => panel.querySelector('#cat-name')?.focus());
    }
  };
  panel.querySelectorAll('[data-rename-cat]').forEach((b) => {
    b.onclick = () => {
      const old = b.dataset.renameCat;
      askText('Renomear categoria', 'Novo nome', old, (next) => {
        if (!next || next === old) return;
        ctx.updateState((s) => {
          s.enxovalCategories = s.enxovalCategories.map((c) => (c === old ? next : c));
          s.enxovalItems.forEach((i) => { if (i.category === old) i.category = next; });
          s.enxovalFilters.forEach((f) => { if (f.rules?.category === old) f.rules.category = next; });
        });
      });
    };
  });
  panel.querySelectorAll('[data-del-cat]').forEach((b) => {
    b.onclick = () => {
      const name = b.dataset.delCat;
      if (!confirmAction(`Excluir a categoria "${name}"? Os itens vão para "Outros".`)) return;
      ctx.updateState((s) => {
        s.enxovalCategories = s.enxovalCategories.filter((c) => c !== name);
        s.enxovalItems.forEach((i) => { if (i.category === name) i.category = 'Outros'; });
        if (!s.enxovalCategories.includes('Outros')) s.enxovalCategories.push('Outros');
      });
    };
  });
  panel.querySelector('#reset-cats').onclick = () => {
    if (!confirmAction('Restaurar as categorias padrão? Itens e filtros continuam como estão.')) return;
    ctx.updateState((s) => { s.enxovalCategories = [...new Set([...s.enxovalCategories, ...ENXOVAL_CATEGORIES])]; });
  };
}

/* ----------------------------- filtros ----------------------------- */

function openFilterModal(ctx, existing) {
  const { state } = ctx;
  const f = existing || { name: '', rules: { category: '', status: 'todos', priority: '', size: '' } };
  const r = f.rules || {};
  openModal(existing ? 'Editar filtro' : 'Novo filtro', `<form id="flt-form" class="stack">
    <div class="form-field"><label for="f-name">Nome do filtro</label><input id="f-name" type="text" maxlength="40" value="${esc(f.name)}" placeholder="ex.: Fraldas P"></div>
    <div class="form-grid">
      <div class="form-field"><label for="f-cat">Categoria</label><select id="f-cat"><option value="">Todas</option>
        ${state.enxovalCategories.map((c) => `<option ${r.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      <div class="form-field"><label for="f-status">Situação</label><select id="f-status">
        <option value="todos" ${r.status === 'todos' || !r.status ? 'selected' : ''}>Todas</option>
        <option value="faltando" ${r.status === 'faltando' ? 'selected' : ''}>Faltando</option>
        <option value="completo" ${r.status === 'completo' ? 'selected' : ''}>Completos</option>
        <option value="comprados" ${r.status === 'comprados' ? 'selected' : ''}>Com compras</option>
        <option value="presentes" ${r.status === 'presentes' ? 'selected' : ''}>Com presentes</option>
      </select></div>
      <div class="form-field"><label for="f-prio">Prioridade</label><select id="f-prio">
        <option value="">Todas</option>
        <option ${r.priority === 'Antes do parto' ? 'selected' : ''}>Antes do parto</option>
        <option ${r.priority === 'Pode esperar' ? 'selected' : ''}>Pode esperar</option></select></div>
      <div class="form-field"><label for="f-size">Tamanho</label><select id="f-size">
        <option value="">Todos</option>${['RN', 'P', 'M', 'G'].map((s) => `<option ${r.size === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    </div>
    <p class="field-error" id="f-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar filtro</button></div>
  </form>`, (body, close) => {
    body.querySelector('#flt-form').onsubmit = (e) => {
      e.preventDefault();
      const name = body.querySelector('#f-name').value.trim();
      if (!name) { body.querySelector('#f-err').textContent = 'Dê um nome ao filtro.'; return; }
      const rules = {
        category: body.querySelector('#f-cat').value,
        status: body.querySelector('#f-status').value,
        priority: body.querySelector('#f-prio').value,
        size: body.querySelector('#f-size').value,
      };
      const ok = ctx.updateState((s) => {
        if (existing) {
          const t = s.enxovalFilters.find((x) => x.id === existing.id);
          if (t) Object.assign(t, { name, rules });
        } else {
          s.enxovalFilters.push({ id: generateId('flt'), name, rules });
        }
      });
      if (ok) close();
    };
  });
}

function openCapModal(ctx) {
  const cur = ctx.state.budgetCapCents !== null ? (ctx.state.budgetCapCents / 100).toFixed(2).replace('.', ',') : '';
  openModal('Teto do orçamento', `<form id="cap-form" class="stack">
    <div class="form-field"><label for="cap-val">Teto em R$ (vazio remove)</label><input id="cap-val" type="text" value="${esc(cur)}" placeholder="1400,00"></div>
    <p class="field-error" id="cap-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#cap-form').onsubmit = (e) => {
      e.preventDefault();
      const p = parseBRLToCents(body.querySelector('#cap-val').value);
      if (p.invalid) { body.querySelector('#cap-err').textContent = 'Valor inválido.'; return; }
      if (ctx.updateState((s) => { s.budgetCapCents = p.empty ? null : p.cents; })) close();
    };
  });
}

/* ----------------------------- ofertas ----------------------------- */

function openLinkModal(ctx) {
  const { state } = ctx;
  openModal('Oferta por link', `<form id="link-form" class="stack" novalidate>
    <p class="help-text">Cole o link do anúncio. O app reconhece a loja pelo domínio e preenche o resto com você. Preço, frete e variação são digitados manualmente; o app não consulta lojas nem compra nada.</p>
    <div class="form-field"><label for="imp-item">Vincular a</label>
      <select id="imp-item">${state.enxovalItems.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}${i.size ? ` · ${esc(i.size)}` : ''}</option>`).join('')}
      <option value="__new">Criar um novo item</option></select></div>
    <div class="form-field"><label for="imp-url">Link do anúncio</label><input id="imp-url" type="text" inputmode="url" placeholder="www.loja.com.br/produto" autocomplete="off"></div>
    <p class="field-error" id="imp-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Continuar</button></div>
  </form>`, (body, close) => {
    body.querySelector('#link-form').onsubmit = (e) => {
      e.preventDefault();
      const hit = recognizeStoreFromUrl(body.querySelector('#imp-url').value);
      if (!hit.valid) { body.querySelector('#imp-err').textContent = 'Cole um endereço válido (http ou https).'; return; }
      const sel = body.querySelector('#imp-item').value;
      if (sel === '__new') {
        close();
        openItemModal(ctx, null, state.enxovalCategories[0], hit.url);
        return;
      }
      const item = state.enxovalItems.find((i) => i.id === sel);
      close();
      openOfferModal(ctx, item, { store: hit.store, url: hit.url, short: hit.short });
    };
  });
}

function openOffersModal(ctx, item) {
  openModal(`Ofertas — ${item.name}`, `<div class="stack">
    <div class="btn-row">
      <button type="button" class="btn btn-primary btn-sm" id="off-new">${icon('plus')} Oferta manual</button>
      <button type="button" class="btn btn-secondary btn-sm" id="off-link">${icon('link')} Por link</button>
      ${item.selectedOfferId ? '<button type="button" class="btn btn-ghost btn-sm" id="off-clear">Tirar do orçamento</button>' : ''}
    </div>
    <p class="help-text">Lojas reconhecidas pelo domínio: ${SUPPORTED_STORES.map((s) => s.name).join(', ')}.</p>
    ${item.offers.length ? `<div class="table-wrap"><table><thead><tr><th>Loja</th><th class="num">Pacote</th><th class="num">Frete</th><th class="num">Por un.</th><th></th></tr></thead><tbody>
      ${item.offers.map((o) => {
        const m = getOfferMetrics(o);
        const check = canSelectOfferForBudget(item, o);
        return `<tr>
          <td>${esc(o.store || 'Loja não informada')} ${productLink(o.url)} ${item.selectedOfferId === o.id ? '<span class="badge badge-ok">no orçamento</span>' : ''}
            ${isDiaperItem(item) && o.diaperSize ? `<span class="badge">${esc(o.diaperSize)}</span>` : ''}</td>
          <td class="num">${o.packagePriceCents !== null ? formatBRL(o.packagePriceCents) : '—'}<br><small>${o.unitsPerPackage || '?'} un.</small></td>
          <td class="num">${o.shippingCents === null ? 'a conferir' : o.shippingCents === 0 ? 'grátis' : formatBRL(o.shippingCents)}</td>
          <td class="num">${m.comparable ? formatBRL(m.unitPriceRawCents) : '—'}</td>
          <td><div class="btn-row">
            <button type="button" class="btn btn-primary btn-sm" data-use="${esc(o.id)}" ${check.ok ? '' : 'disabled'}>Usar</button>
            <button type="button" class="icon-btn" data-edit-off="${esc(o.id)}" aria-label="Editar oferta">${icon('edit')}</button>
            <button type="button" class="icon-btn danger" data-del-off="${esc(o.id)}" aria-label="Excluir oferta">${icon('trash')}</button>
          </div>${check.ok ? '' : `<p class="help-text">${esc(check.reason)}</p>`}</td>
        </tr>`;
      }).join('')}
    </tbody></table></div>` : '<p class="help-text">Nenhuma oferta cadastrada.</p>'}
  </div>`, (body, close) => {
    body.querySelector('#off-new').onclick = () => { close(); openOfferModal(ctx, item, null); };
    body.querySelector('#off-link').onclick = () => { close(); openLinkModal(ctx); };
    body.querySelector('#off-clear')?.addEventListener('click', () => {
      if (ctx.updateState((s) => { const t = s.enxovalItems.find((x) => x.id === item.id); if (t) t.selectedOfferId = null; })) close();
    });
    body.querySelectorAll('[data-use]').forEach((b) => {
      b.onclick = () => {
        if (ctx.updateState((s) => { const t = s.enxovalItems.find((x) => x.id === item.id); if (t) t.selectedOfferId = b.dataset.use; })) close();
      };
    });
    body.querySelectorAll('[data-edit-off]').forEach((b) => {
      b.onclick = () => {
        const o = item.offers.find((x) => x.id === b.dataset.editOff);
        if (o) { close(); openOfferModal(ctx, item, o); }
      };
    });
    body.querySelectorAll('[data-del-off]').forEach((b) => {
      b.onclick = () => {
        if (!confirmAction('Excluir esta oferta?')) return;
        if (ctx.updateState((s) => {
          const t = s.enxovalItems.find((x) => x.id === item.id);
          if (!t) return;
          t.offers = t.offers.filter((x) => x.id !== b.dataset.delOff);
          if (t.selectedOfferId === b.dataset.delOff) t.selectedOfferId = null;
        })) close();
      };
    });
  });
}

function openOfferModal(ctx, item, preset) {
  const existing = preset && preset.id ? preset : null;
  const o = preset || { store: '', url: '', packagePriceCents: null, unitsPerPackage: null, shippingCents: null, diaperSize: item.size || '', reviewConfirmed: false };
  const diaper = isDiaperItem(item);
  const money = (c) => (Number.isInteger(c) ? (c / 100).toFixed(2).replace('.', ',') : '');
  openModal(existing ? 'Editar oferta' : 'Nova oferta', `<form id="of-form" class="stack" novalidate>
    ${preset?.store || preset?.url ? `<p class="offer-note">${preset.store ? `Loja reconhecida: <strong>${esc(preset.store)}</strong>.` : 'Loja não reconhecida.'}${preset.short ? ' Link curto: o destino não foi conferido.' : ''} ${productLink(preset.url, 'Ver anúncio')}</p>` : ''}
    <div class="form-grid">
      <div class="form-field"><label for="of-store">Loja</label><input id="of-store" type="text" value="${esc(o.store)}"></div>
      <div class="form-field"><label for="of-url">Link</label><input id="of-url" type="text" inputmode="url" value="${esc(o.url)}"></div>
      <div class="form-field"><label for="of-price">Preço do pacote (R$)</label><input id="of-price" type="text" value="${esc(money(o.packagePriceCents))}"></div>
      <div class="form-field"><label for="of-units">Unidades no pacote</label><input id="of-units" type="number" min="1" step="1" value="${o.unitsPerPackage || ''}"></div>
      <div class="form-field"><label for="of-ship">Frete (R$; 0 = grátis)</label><input id="of-ship" type="text" value="${esc(money(o.shippingCents))}"></div>
      ${diaper ? `<div class="form-field"><label for="of-size">Tamanho da fralda</label><input id="of-size" type="text" value="${esc(o.diaperSize || '')}" placeholder="RN, P, M"></div>` : ''}
    </div>
    ${diaper ? `<label class="hstack" style="font-size:.82rem"><input type="checkbox" id="of-conf" ${o.reviewConfirmed ? 'checked' : ''}> Confirmei tamanho, unidades, preço e frete no anúncio.</label>` : ''}
    <p class="field-error" id="of-err" role="alert"></p>
    <div class="btn-row"><button type="submit" class="btn btn-primary">Salvar oferta</button></div>
  </form>`, (body, close) => {
    body.querySelector('#of-form').onsubmit = (e) => {
      e.preventDefault();
      const err = body.querySelector('#of-err');
      const rawUrl = body.querySelector('#of-url').value.trim();
      const parsed = recognizeStoreFromUrl(rawUrl);
      if (rawUrl && !parsed.valid) { err.textContent = 'Link inválido.'; return; }
      const p = parseBRLToCents(body.querySelector('#of-price').value);
      const f = parseBRLToCents(body.querySelector('#of-ship').value);
      if (p.invalid || f.invalid) { err.textContent = 'Verifique preço e frete.'; return; }
      const uRaw = body.querySelector('#of-units').value.trim();
      const units = uRaw ? Number(uRaw) : null;
      if (units !== null && (!Number.isInteger(units) || units < 1)) { err.textContent = 'Unidades deve ser inteiro positivo.'; return; }
      const rec = {
        id: existing?.id || generateId('off'),
        store: body.querySelector('#of-store').value.trim(),
        url: parsed.valid ? parsed.url : '',
        packagePriceCents: p.empty ? null : p.cents,
        unitsPerPackage: units,
        shippingCents: f.empty ? null : f.cents,
        diaperSize: diaper ? body.querySelector('#of-size').value.trim() : '',
        reviewConfirmed: diaper ? body.querySelector('#of-conf').checked : true,
      };
      const ok = ctx.updateState((s) => {
        const t = s.enxovalItems.find((x) => x.id === item.id);
        if (!t) return;
        if (existing) {
          t.offers = t.offers.map((x) => (x.id === existing.id ? rec : x));
          if (t.selectedOfferId === rec.id && !canSelectOfferForBudget(t, rec).ok) t.selectedOfferId = null;
        } else t.offers.push(rec);
      });
      if (ok) close();
    };
  });
}
