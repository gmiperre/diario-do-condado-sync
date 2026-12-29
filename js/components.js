export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
export const esc = escapeHtml;

let returnFocus = null;

export function openModal(title, htmlContent, onBind) {
  const backdrop = document.getElementById('modal-root');
  const titleEl = document.getElementById('modal-title');
  const bodyEl = document.getElementById('modal-body');
  if (backdrop.classList.contains('hidden')) returnFocus = document.activeElement;
  titleEl.textContent = title;
  bodyEl.innerHTML = htmlContent;
  backdrop.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  if (typeof onBind === 'function') onBind(bodyEl, closeModal);
  const first = [...bodyEl.querySelectorAll('input:not([type="hidden"]),select,textarea,button,a[href]')].find(
    (el) => !el.disabled && !el.closest('[hidden]') && el.getClientRects().length
  );
  (first || document.getElementById('modal-close')).focus({ preventScroll: true });
}

export function closeModal() {
  const backdrop = document.getElementById('modal-root');
  if (!backdrop || backdrop.classList.contains('hidden')) return;
  backdrop.classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
  document.body.style.overflow = '';
  (returnFocus?.isConnected ? returnFocus : document.getElementById('app-main'))?.focus({ preventScroll: true });
  returnFocus = null;
}

export function showGlobalAlert(msg, kind = '') {
  const el = document.getElementById('global-alert');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    el.classList.remove('error');
    return;
  }
  el.textContent = msg;
  el.classList.toggle('error', kind === 'error');
  el.classList.remove('hidden');
}

export function confirmAction(message) {
  return window.confirm(message);
}

let toastTimer = null;
export function toast(message, action) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  el.append(text);
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      action.run();
      dismiss();
    });
    el.append(btn);
  }
  root.append(el);
  clearTimeout(toastTimer);
  const dismiss = () => {
    clearTimeout(toastTimer);
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 180);
  };
  toastTimer = setTimeout(dismiss, action ? 7000 : 3200);
}

/** Marca o primeiro controle correspondente para foco após re-render. */
export function focusLater(selector) {
  requestAnimationFrame(() => {
    const el = document.querySelector(selector);
    if (el) el.focus({ preventScroll: false });
  });
}

export function emptyState(iconSvg, title, text, actionHtml = '') {
  return `<div class="empty-state">${iconSvg || ''}<p><strong>${escapeHtml(title)}</strong></p>${text ? `<p class="help-text">${escapeHtml(text)}</p>` : ''}${actionHtml}</div>`;
}
