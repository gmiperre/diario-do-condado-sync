/* Cálculos e formatação — sem dependências externas. */

export function todayLocalISO() {
  const now = new Date();
  return isoFromDate(now);
}

export function isoFromDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

export function addDaysISO(iso, n) {
  const d = parseLocalDate(iso);
  if (!d) return iso;
  return isoFromDate(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}

export function diffCalendarDays(fromISO, toISO) {
  const a = parseLocalDate(fromISO);
  const b = parseLocalDate(toISO);
  if (!a || !b) return null;
  return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
}

export function calculateGestationalAge(ref, todayISO = todayLocalISO()) {
  if (!ref) return null;
  const delta = diffCalendarDays(ref.date, todayISO);
  if (delta === null || delta < 0) return null;
  const totalDays = ref.weeks * 7 + ref.days + delta;
  return { weeks: Math.floor(totalDays / 7), days: totalDays % 7, totalDays };
}

export function plural(n, one, many) {
  return `${n} ${Number(n) === 1 ? one : many}`;
}

export function formatDateBR(iso) {
  const dt = parseLocalDate(iso);
  return dt ? dt.toLocaleDateString('pt-BR') : 'Sem data';
}

export function formatDateShort(iso) {
  const dt = parseLocalDate(iso);
  return dt ? dt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—';
}

export function formatWeekday(iso) {
  const dt = parseLocalDate(iso);
  return dt ? dt.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : '';
}

export function formatRelativeDay(iso, todayISO = todayLocalISO()) {
  const delta = diffCalendarDays(iso, todayISO);
  if (delta === null) return formatDateBR(iso);
  if (delta === 0) return 'hoje';
  if (delta === 1) return 'ontem';
  if (delta > 1 && delta < 7) return `há ${delta} dias`;
  if (delta < 0 && delta > -30) return `em ${-delta} dias`;
  return formatDateBR(iso);
}

export function formatBRL(cents) {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return '—';
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function parseBRLToCents(str) {
  const clean = String(str ?? '').trim();
  if (!clean) return { empty: true, cents: null };
  const raw = clean.replace(/\s|R\$/gi, '');
  let normalized;
  if (/^\d+(?:[.,]\d{1,2})?$/.test(raw)) normalized = raw.replace(',', '.');
  else if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(raw)) normalized = raw.replace(/\./g, '').replace(',', '.');
  else return { empty: false, invalid: true, cents: null };
  const [whole, fraction = ''] = normalized.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? { empty: false, invalid: false, cents } : { empty: false, invalid: true, cents: null };
}

export function isValidHttpUrl(str) {
  if (!str) return false;
  try {
    const u = new URL(str.trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function nowTimeHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function timeToMinutes(hm) {
  if (!/^\d{2}:\d{2}$/.test(hm || '')) return null;
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export function formatDuration(minutes) {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes) || minutes < 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function formatSince(minutes) {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return '—';
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

export function calculateSleepDurationMinutes(startDate, startTime, endDate, endTime) {
  const s = new Date(`${startDate}T${startTime}:00`);
  const e = new Date(`${endDate}T${endTime}:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return null;
  return Math.round((e.getTime() - s.getTime()) / 60000);
}

export function litersLabel(ml) {
  return `${(ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`;
}

/* ---------------- enxoval ---------------- */

export function isDiaperItem(item) {
  const t = `${item.category || ''} ${item.subcategory || ''} ${item.name || ''}`.toLowerCase();
  return t.includes('fralda');
}

export function getItemQuantities(item) {
  const purchases = Array.isArray(item.purchases) ? item.purchases : [];
  const boughtQty = purchases.reduce((acc, p) => acc + (Number.isInteger(p.qty) ? p.qty : 0), 0);
  const giftedQty = Number.isInteger(item.giftedQty) ? item.giftedQty : 0;
  const plannedQty = Number.isInteger(item.plannedQty) ? item.plannedQty : 0;
  const ownedQty = boughtQty + giftedQty;
  return {
    plannedQty,
    boughtQty,
    giftedQty,
    ownedQty,
    missingQty: Math.max(0, plannedQty - ownedQty),
    metQty: Math.min(plannedQty, ownedQty),
    pct: plannedQty === 0 ? 100 : Math.min(100, Math.round((ownedQty / plannedQty) * 100)),
  };
}

export function getOfferMetrics(offer) {
  const hasPrice = Number.isInteger(offer.packagePriceCents) && offer.packagePriceCents >= 0;
  const hasUnits = Number.isInteger(offer.unitsPerPackage) && offer.unitsPerPackage > 0;
  const hasShipping = Number.isInteger(offer.shippingCents) && offer.shippingCents >= 0;
  if (!hasPrice || !hasUnits || !hasShipping) {
    return { comparable: false, totalWithShippingCents: null, unitPriceRawCents: null };
  }
  const totalWithShippingCents = offer.packagePriceCents + offer.shippingCents;
  return { comparable: true, totalWithShippingCents, unitPriceRawCents: totalWithShippingCents / offer.unitsPerPackage };
}

export function canSelectOfferForBudget(item, offer) {
  const metrics = getOfferMetrics(offer);
  if (!metrics.comparable) return { ok: false, reason: 'Frete ou dados da oferta desconhecidos.' };
  if (isDiaperItem(item)) {
    const itemSize = (item.size || '').trim().toUpperCase();
    const offerSize = (offer.diaperSize || '').trim().toUpperCase();
    if (!itemSize || !offerSize || itemSize !== offerSize) return { ok: false, reason: 'Tamanho da fralda incompatível com o item.' };
    if (!offer.reviewConfirmed) return { ok: false, reason: 'Exige conferência explícita (tamanho, unidades, preço e frete).' };
  }
  return { ok: true, reason: '' };
}

export function getItemEstimate(item) {
  const { missingQty } = getItemQuantities(item);
  if (missingQty === 0) return { status: 'ok', cents: 0, source: 'none', packagesNeeded: 0, note: '' };
  if (item.selectedOfferId) {
    const offer = (item.offers || []).find((o) => o.id === item.selectedOfferId);
    if (offer && canSelectOfferForBudget(item, offer).ok) {
      const m = getOfferMetrics(offer);
      const packagesNeeded = Math.ceil(missingQty / offer.unitsPerPackage);
      return {
        status: 'ok',
        cents: m.totalWithShippingCents * packagesNeeded,
        source: 'offer',
        packagesNeeded,
        note: packagesNeeded > 1 && offer.shippingCents > 0 ? `Frete de 1 pacote repetido ${packagesNeeded}×.` : '',
      };
    }
  }
  if (Number.isInteger(item.estimatedUnitCents) && item.estimatedUnitCents >= 0) {
    return { status: 'ok', cents: missingQty * item.estimatedUnitCents, source: 'manual', packagesNeeded: 0, note: '' };
  }
  return { status: 'to_quote', cents: null, source: 'none', packagesNeeded: 0, note: '' };
}

export function computeBudget(state, scope = 'Antes do parto') {
  let paidCents = 0;
  let openInstallmentsCents = 0;
  let unknownPurchaseCount = 0;
  let estimateCents = 0;
  let toQuoteCount = 0;
  const installmentsByMonth = {};
  const today = todayLocalISO();

  for (const item of state.enxovalItems) {
    for (const p of item.purchases || []) {
      if (p.mode === 'parcelado') {
        for (const inst of p.installments || []) {
          if (inst.paid) paidCents += inst.amountCents;
          else {
            openInstallmentsCents += inst.amountCents;
            const monthKey = (inst.dueDate || '').slice(0, 7) || 'sem-data';
            installmentsByMonth[monthKey] ||= { totalCents: 0, rows: [] };
            installmentsByMonth[monthKey].totalCents += inst.amountCents;
            installmentsByMonth[monthKey].rows.push({
              itemId: item.id, itemName: item.name, purchaseId: p.id, installmentId: inst.id,
              amountCents: inst.amountCents, dueDate: inst.dueDate, overdue: inst.dueDate ? inst.dueDate < today : false,
            });
          }
        }
      } else if (Number.isInteger(p.totalCents) && p.totalCents >= 0) {
        paidCents += p.totalCents;
      } else if (!p.qtyOnly) {
        unknownPurchaseCount += 1;
      }
    }
    const inScope = scope === 'Todo o enxoval' || item.priority === 'Antes do parto';
    if (inScope) {
      const est = getItemEstimate(item);
      if (est.status === 'to_quote') toQuoteCount += 1;
      else estimateCents += est.cents;
    }
  }

  const forecastCents = paidCents + openInstallmentsCents + estimateCents;
  const capCents = state.budgetCapCents;
  return {
    paidCents, openInstallmentsCents, estimateCents, forecastCents,
    isPartial: toQuoteCount > 0 || unknownPurchaseCount > 0,
    toQuoteCount, unknownPurchaseCount, capCents,
    diffFromCapCents: capCents !== null ? forecastCents - capCents : null,
    installmentsByMonth,
  };
}

export function enxovalProgress(state) {
  let planned = 0, owned = 0, missing = 0, done = 0;
  for (const item of state.enxovalItems) {
    const q = getItemQuantities(item);
    planned += q.plannedQty;
    owned += q.metQty;
    missing += q.missingQty;
    if (q.missingQty === 0) done += 1;
  }
  return { planned, owned, missing, done, items: state.enxovalItems.length, pct: planned === 0 ? 0 : Math.round((owned / planned) * 100) };
}

/* ---------------- rotina do bebê ---------------- */

export const ROUTINE_KINDS = {
  mamada: { label: 'Mamada', icon: 'bottle', tone: 'mamada' },
  troca: { label: 'Troca', icon: 'diaper', tone: 'troca' },
  sono: { label: 'Sono', icon: 'moon', tone: 'sono' },
  banho: { label: 'Banho', icon: 'bath', tone: 'banho' },
  anotacao: { label: 'Anotação', icon: 'note', tone: 'anotacao' },
};

export function routineLabel(kind) {
  return ROUTINE_KINDS[kind]?.label || 'Registro';
}

export function sleepMinutesOf(log) {
  if (log.kind !== 'sono') return null;
  const endDate = log.endDate || log.date;
  const endTime = log.endTime || '';
  if (!endTime) return null;
  const d = calculateSleepDurationMinutes(log.date, log.time, endDate, endTime);
  return d !== null && d >= 0 ? d : null;
}

export function logsForDay(logs, dayISO) {
  return logs.filter((l) => l.date === dayISO).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
}

export function routineDaySummary(logs, dayISO, now = new Date()) {
  const dayLogs = logsForDay(logs, dayISO);
  const mamadas = dayLogs.filter((l) => l.kind === 'mamada');
  const trocas = dayLogs.filter((l) => l.kind === 'troca');
  const sonos = dayLogs.filter((l) => l.kind === 'sono');
  const banhos = dayLogs.filter((l) => l.kind === 'banho');

  const mamadaTimes = mamadas.map((l) => timeToMinutes(l.time)).filter((v) => v !== null).sort((a, b) => a - b);
  const gaps = mamadaTimes.slice(1).map((t, i) => t - mamadaTimes[i]).filter((g) => g > 0);
  const avgGap = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;

  const sleepDurations = sonos.map(sleepMinutesOf).filter((v) => v !== null);
  const totalSleep = sleepDurations.reduce((a, b) => a + b, 0);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isToday = dayISO === isoFromDate(now);
  const pastMamadas = mamadaTimes.filter((t) => !isToday || t <= nowMin);
  const lastMamada = pastMamadas.length ? pastMamadas[pastMamadas.length - 1] : null;
  const sinceLastMamada = isToday && lastMamada !== null ? Math.max(0, nowMin - lastMamada) : null;

  return {
    logs: dayLogs,
    mamadas: {
      count: mamadas.length,
      totalMl: mamadas.reduce((a, l) => a + (Number.isInteger(l.volumeMl) ? l.volumeMl : 0), 0),
      avgGap,
      lastTime: mamadas.length ? mamadas[mamadas.length - 1].time : null,
      sinceLast: sinceLastMamada,
      methods: mamadas.reduce((acc, l) => { const k = l.method || 'Não informado'; acc[k] = (acc[k] || 0) + 1; return acc; }, {}),
    },
    trocas: {
      count: trocas.length,
      xixi: trocas.filter((l) => (l.diaper || '').includes('Xixi')).length,
      coco: trocas.filter((l) => (l.diaper || '').includes('Cocô')).length,
      lastTime: trocas.length ? trocas[trocas.length - 1].time : null,
    },
    sono: {
      count: sonos.length,
      total: totalSleep,
      longest: sleepDurations.length ? Math.max(...sleepDurations) : null,
      last: sonos.length ? sonos[sonos.length - 1] : null,
    },
    banhos: { count: banhos.length, lastTime: banhos.length ? banhos[banhos.length - 1].time : null },
    notas: dayLogs.filter((l) => l.kind === 'anotacao').length,
  };
}

export function routineRangeSeries(logs, endISO, days = 7) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDaysISO(endISO, -i);
    const s = routineDaySummary(logs, day);
    out.push({
      day,
      label: formatWeekday(day).slice(0, 3),
      mamadas: s.mamadas.count,
      trocas: s.trocas.count,
      sonoMin: s.sono.total,
      ml: s.mamadas.totalMl,
    });
  }
  return out;
}

export function lastBathDaysAgo(logs, todayISO) {
  const baths = logs.filter((l) => l.kind === 'banho').map((l) => l.date).sort();
  if (!baths.length) return null;
  return diffCalendarDays(baths[baths.length - 1], todayISO);
}

/* ---------------- cuidado da mãe ---------------- */

export function careDay(state, dayISO) {
  return state.careDays?.[dayISO] || { water: [], sleepMinutes: null, symptoms: [] };
}

export function waterTotalMl(care) {
  return (care.water || []).reduce((a, w) => a + (Number.isInteger(w.ml) ? w.ml : 0), 0);
}

export function careRange(state, endISO, days = 7) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDaysISO(endISO, -i);
    const c = careDay(state, day);
    out.push({
      day,
      label: formatWeekday(day).slice(0, 3),
      water: waterTotalMl(c),
      sleep: Number.isInteger(c.sleepMinutes) ? c.sleepMinutes : null,
      symptoms: (c.symptoms || []).length,
    });
  }
  return out;
}

export function symptomCounts(state, days = 7, endISO = todayLocalISO()) {
  const counts = {};
  const from = addDaysISO(endISO, -(days - 1));
  for (const [day, c] of Object.entries(state.careDays || {})) {
    if (day < from || day > endISO) continue;
    for (const s of c.symptoms || []) counts[s.label] = (counts[s.label] || 0) + 1;
  }
  return counts;
}

/* ---------------- glicose ---------------- */

export const GLUCOSE_CONTEXTS = ['Jejum', 'Antes da refeição', '1h após a refeição', '2h após a refeição', 'Aleatória'];

export function glucoseSeries(readings, limit = 30) {
  const sorted = [...readings]
    .filter((r) => Number.isFinite(r.value) && r.value > 0)
    .sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`));
  return limit ? sorted.slice(-limit) : sorted;
}

export function glucoseStats(readings) {
  const vals = readings.map((r) => r.value);
  if (!vals.length) return { count: 0, avg: null, min: null, max: null, last: null };
  return {
    count: vals.length,
    avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
    min: Math.min(...vals),
    max: Math.max(...vals),
    last: readings[readings.length - 1],
  };
}

/* ---------------- vacinas ---------------- */

export function vaccineSummary(vaccines, todayISO = todayLocalISO()) {
  const applied = vaccines.filter((v) => v.date && v.date <= todayISO);
  const planned = vaccines.filter((v) => v.date && v.date > todayISO).sort((a, b) => a.date.localeCompare(b.date));
  const undated = vaccines.filter((v) => !v.date);
  return { applied, planned, undated, next: planned[0] || null, total: vaccines.length };
}

/* ---------------- contrações ---------------- */

export function contractionEnd(c) {
  if (!c.endTime) return null;
  const end = new Date(`${c.endDate || c.date}T${c.endTime}:00`);
  return Number.isNaN(end.getTime()) ? null : end;
}

export function contractionStart(c) {
  const d = new Date(`${c.date}T${c.time}:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function contractionStats(list, now = new Date()) {
  const items = list
    .map((c) => ({ ...c, startAt: contractionStart(c), endAt: contractionEnd(c) }))
    .filter((c) => c.startAt)
    .sort((a, b) => a.startAt - b.startAt);
  const open = items.find((c) => !c.endAt) || null;
  const done = items.filter((c) => c.endAt);
  const durations = done.map((c) => Math.max(0, Math.round((c.endAt - c.startAt) / 1000)));
  const starts = items.map((c) => c.startAt);
  const intervals = [];
  for (let i = 1; i < starts.length; i++) {
    const gap = Math.round((starts[i] - starts[i - 1]) / 1000);
    if (gap > 0 && gap <= 7200) intervals.push(gap);
  }
  const hourAgo = new Date(now.getTime() - 3600 * 1000);
  const lastHour = items.filter((c) => c.startAt >= hourAgo);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  const lastSix = durations.slice(-6);
  const lastFive = intervals.slice(-5);
  return {
    items, open, done,
    count: items.length,
    countLastHour: lastHour.length,
    lastHour,
    avgDuration: avg(lastSix),
    avgInterval: avg(lastFive),
    lastInterval: intervals.length ? intervals[intervals.length - 1] : null,
    last: done[done.length - 1] || null,
    durations,
    intervals,
  };
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h${String(m % 60).padStart(2, '0')}`;
  }
  return `${m}min${sec ? ` ${String(sec).padStart(2, '0')}s` : ''}`;
}

/* ---------------- estoque de fraldas ---------------- */

export const DIAPER_SIZES = ['RN', 'P', 'M', 'G'];

export function diaperStockSummary(state, todayISO = todayLocalISO()) {
  const stock = state.diaperStock || { currentSize: 'RN', sizes: {} };
  const size = stock.currentSize || 'RN';
  const entry = stock.sizes?.[size] || { initial: 0, baseline: null };
  const baseline = entry.baseline || '';
  const used = state.routineLogs.filter((l) => {
    if (l.kind !== 'troca') return false;
    if ((l.diaper || '') === 'Seca') return false;
    return `${l.date}T${l.time || '00:00'}` > baseline;
  }).length;
  const remaining = Math.max(0, (entry.initial || 0) - used);

  let total = 0;
  let daysWithData = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDaysISO(todayISO, -i);
    const logs = state.routineLogs.filter((l) => l.date === day);
    if (!logs.length) continue;
    daysWithData += 1;
    total += logs.filter((l) => l.kind === 'troca' && (l.diaper || '') !== 'Seca').length;
  }
  const avg = daysWithData ? total / daysWithData : null;
  const daysLeft = avg && avg > 0 ? remaining / avg : null;
  return { size, initial: entry.initial || 0, used, remaining, avg, daysLeft, sizes: stock.sizes || {} };
}
