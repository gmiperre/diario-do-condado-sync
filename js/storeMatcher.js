export const SUPPORTED_STORES = [
  { name: 'Mercado Livre', domains: ['mercadolivre.com.br','mercadolibre.com'], short: ['meli.la'] },
  { name: 'Amazon Brasil', domains: ['amazon.com.br'], short: ['amzn.to'] },
  { name: 'Shopee Brasil', domains: ['shopee.com.br'], short: ['shope.ee','s.shopee.com.br'] },
  { name: 'SHEIN Brasil', domains: ['shein.com','shein.com.br'], short: ['onelink.shein.com'] },
  { name: 'Magalu', domains: ['magazineluiza.com.br','magalu.com'], short: [] },
];

export function recognizeStoreFromUrl(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  const invalid = { valid: false, store: '', hostname: '', url: '', short: false };
  if (!trimmed || /[\s\\]/.test(trimmed)) return invalid;
  const input = /^https?:\/\//i.test(trimmed) ? trimmed : /^[a-z\d][a-z\d.-]*\.[a-z]{2,}(?:[/?#:]|$)/i.test(trimmed) ? `https://${trimmed}` : '';
  if (!input) return invalid;
  try {
    const u = new URL(input);
    if (!['http:','https:'].includes(u.protocol) || u.username || u.password || !u.hostname.includes('.')) return invalid;
    const hostname=u.hostname.toLowerCase().replace(/\.$/,'');
    const matches=(domain)=>hostname===domain || hostname.endsWith(`.${domain}`);
    const store=SUPPORTED_STORES.find((s)=>s.domains.some(matches)||s.short.some((alias)=>matches(alias)));
    const short=Boolean(store?.short.some((alias)=>matches(alias))) || (/^\/sec\//.test(u.pathname) && matches('mercadolivre.com.br'));
    return { valid: true, store: store?.name || '', hostname, url: u.href, short };
  } catch { return invalid; }
}
