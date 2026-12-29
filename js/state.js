import { parseLocalDate, todayLocalISO } from './calculations.js';

export const STORAGE_KEY = 'diario-do-condado-v1';
export const SCHEMA_VERSION = 5;

export const ENXOVAL_CATEGORIES = [
  'Roupas e acessórios',
  'Quarto e sono',
  'Fraldas e higiene',
  'Banho',
  'Amamentação e alimentação',
  'Passeio e transporte',
  'Saúde e primeiros cuidados',
  'Estimulação e desenvolvimento',
];

const R = 'Roupas e acessórios';
const Q = 'Quarto e sono';
const F = 'Fraldas e higiene';
const B = 'Banho';
const A = 'Amamentação e alimentação';
const P = 'Passeio e transporte';
const S = 'Saúde e primeiros cuidados';
const E = 'Estimulação e desenvolvimento';

/* Lista base do enxoval: itens repetidos em duas categorias aparecem uma vez só. */
const SEED = [
  // Roupas — tamanhos separados
  ['Bodies manga curta', R, 'RN', 2], ['Bodies manga curta', R, 'P', 4], ['Bodies manga curta', R, 'M', 4],
  ['Bodies manga longa', R, 'RN', 2], ['Bodies manga longa', R, 'P', 3], ['Bodies manga longa', R, 'M', 3],
  ['Macacão curto', R, 'RN', 1], ['Macacão curto', R, 'P', 3], ['Macacão curto', R, 'M', 3],
  ['Macacão longo', R, 'RN', 2], ['Macacão longo', R, 'P', 4], ['Macacão longo', R, 'M', 4],
  ['Calça / mijão', R, 'RN', 2], ['Calça / mijão', R, 'P', 4], ['Calça / mijão', R, 'M', 4],
  ['Short', R, 'P', 2], ['Short', R, 'M', 3],
  ['Casaquinho', R, 'RN', 1], ['Casaquinho', R, 'P', 2], ['Casaquinho', R, 'M', 2],
  ['Par de meias', R, 'RN', 2], ['Par de meias', R, 'P', 4], ['Par de meias', R, 'M', 4],
  ['Touca', R, 'RN', 1], ['Touca', R, 'P', 1], ['Touca', R, 'M', 1],
  ['Luva antirrisco', R, '', 2],
  ['Conjunto de passeio', R, 'P', 2], ['Conjunto de passeio', R, 'M', 2],
  ['Culote sem pezinho', R, 'P', 2], ['Culote sem pezinho', R, 'M', 2],
  ['Saída de maternidade', R, '', 1],
  ['Babador de tecido', R, '', 5],
  ['Paninho de boca', R, '', 10],
  ['Fralda de pano multiuso', R, '', 6],
  // Quarto e sono
  ['Berço certificado', Q, '', 1],
  ['Colchão firme para o berço', Q, '', 1],
  ['Lençol com elástico', Q, '', 3],
  ['Protetor impermeável de colchão', Q, '', 2],
  ['Manta leve (uso supervisionado)', Q, '', 2],
  ['Saco de dormir infantil', Q, '', 2],
  ['Cômoda ou organizador de roupas', Q, '', 1],
  ['Trocador', Q, '', 1],
  ['Luz noturna', Q, '', 1],
  ['Cortina para controlar a luz', Q, '', 1],
  ['Cesto de roupa suja', Q, '', 1],
  ['Organizador de gavetas', Q, '', 1],
  // Fraldas e higiene
  ['Fralda descartável', F, 'RN', 1],
  ['Fralda descartável', F, 'P', 2],
  ['Fralda descartável', F, 'M', 2],
  ['Lenço umedecido sem perfume', F, '', 2],
  ['Pacote de algodão', F, '', 1],
  ['Pomada preventiva para assaduras', F, '', 2],
  ['Trocador portátil', F, '', 1],
  ['Lixeira para fraldas com tampa', F, '', 1],
  ['Shampoo infantil', F, '', 1],
  ['Escova macia para cabelo', F, '', 1],
  ['Kit de unhas (tesoura ou cortador)', F, '', 1],
  ['Aspirador nasal', F, '', 1],
  ['Gaze esterilizada', F, '', 1],
  ['Soro fisiológico 0,9%', F, '', 1],
  ['Necessaire de higiene', F, '', 1],
  ['Recipientes organizadores', F, '', 1],
  // Banho
  ['Banheira infantil', B, '', 1],
  ['Suporte para banheira', B, '', 1, 'Pode esperar'],
  ['Termômetro para água', B, '', 1],
  ['Toalha com capuz', B, '', 3],
  ['Toalha-fralda', B, '', 3],
  ['Paninho de limpeza', B, '', 5],
  ['Sabonete líquido para recém-nascido', B, '', 1],
  ['Organizador de produtos de banho', B, '', 1],
  // Amamentação
  ['Almofada de amamentação', A, '', 1],
  ['Mamadeira pequena de fluxo lento', A, '', 2],
  ['Escova de limpeza para mamadeiras', A, '', 1],
  ['Recipiente para armazenar leite materno', A, '', 1],
  ['Absorvente para seios', A, '', 1],
  ['Sutiã de amamentação (Ana)', A, '', 3],
  ['Garrafa de água para a mãe', A, '', 1],
  ['Bomba extratora de leite', A, '', 1, 'Pode esperar'],
  ['Bolsa térmica para leite ou alimentos', A, '', 1, 'Pode esperar'],
  // Passeio
  ['Bebê-conforto', P, '', 1],
  ['Carrinho para recém-nascido', P, '', 1],
  ['Bolsa maternidade', P, '', 1],
  ['Sling ou canguru ergonômico', P, '', 1],
  ['Organizador de bolsa', P, '', 1],
  ['Capa de chuva para o carrinho', P, '', 1, 'Pode esperar'],
  ['Mosquiteiro para o carrinho', P, '', 1, 'Pode esperar'],
  ['Manta para passeio', P, '', 2],
  // Saúde
  ['Termômetro digital', S, '', 1],
  ['Pasta para documentos médicos', S, '', 1],
  ['Caderneta de vacinação', S, '', 1],
  ['Organizador de receitas e orientações', S, '', 1],
  // Estimulação
  ['Tapete de atividades', E, '', 1, 'Pode esperar'],
  ['Móbile seguro', E, '', 1, 'Pode esperar'],
  ['Cartões de alto contraste', E, '', 1, 'Pode esperar'],
  ['Livro de tecido ou banho', E, '', 2, 'Pode esperar'],
  ['Chocalho para recém-nascido', E, '', 1, 'Pode esperar'],
  ['Brinquedo sensorial', E, '', 1, 'Pode esperar'],
];

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function seedEnxovalItems() {
  const seen = {};
  return SEED.map(([name, category, size, plannedQty, priority = 'Antes do parto']) => {
    const key = `${slug(name)}-${slug(size) || 'u'}`;
    seen[key] = (seen[key] || 0) + 1;
    return {
      id: `seed-${key}${seen[key] > 1 ? `-${seen[key]}` : ''}`,
      name,
      base: name,
      category,
      subcategory: '',
      size,
      priority,
      plannedQty,
      giftedQty: 0,
      estimatedUnitCents: null,
      link: '',
      notes: '',
      selectedOfferId: null,
      purchases: [],
      offers: [],
    };
  });
}

export function defaultFilters() {
  return [
    { id: 'flt-faltando', name: 'Faltando', rules: { status: 'faltando' } },
    { id: 'flt-comprados', name: 'Comprados', rules: { status: 'comprados' } },
    { id: 'flt-presentes', name: 'Presentes', rules: { status: 'presentes' } },
    { id: 'flt-antes', name: 'Antes do parto', rules: { priority: 'Antes do parto' } },
    { id: 'flt-esperar', name: 'Pode esperar', rules: { priority: 'Pode esperar' } },
  ];
}

export function createEmptyState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    babyName: '',
    gestationRef: null,
    prenatalAppointments: [],
    prenatalQuestions: [],
    agendaEvents: [],
    lists: [
      { id: 'prep-mala', module: 'preparativos', title: 'Mala da maternidade', notes: '', tasks: [] },
      { id: 'prep-docs', module: 'preparativos', title: 'Documentos', notes: '', tasks: [] },
      { id: 'prep-casa', module: 'preparativos', title: 'Organização da casa', notes: '', tasks: [] },
      { id: 'care-ajuda', module: 'cuidado', title: 'Ajuda em casa', notes: '', tasks: [] },
      { id: 'care-refeicoes', module: 'cuidado', title: 'Refeições', notes: '', tasks: [] },
      { id: 'care-tarefas', module: 'cuidado', title: 'Tarefas de apoio', notes: '', tasks: [] },
      { id: 'care-saude', module: 'cuidado', title: 'Assuntos para conversar com a equipe', notes: '', tasks: [] },
    ],
    enxovalItems: seedEnxovalItems(),
    enxovalCategories: [...ENXOVAL_CATEGORIES],
    enxovalFilters: defaultFilters(),
    budgetCapCents: null,
    careDays: {},
    careSettings: { waterRefMl: 2000, glucoseRefMin: null, glucoseRefMax: null },
    glucoseReadings: [],
    routineLogs: [],
    activeSleep: null,
    vaccines: [],
    // versão 5
    contractions: [], // { id, date, time, endDate, endTime }
    laborGuidance: '',
    memories: [], // { id, date, title, text, photo, photoAlt }
    diaperStock: { currentSize: 'RN', sizes: { RN: { initial: 0, baseline: null }, P: { initial: 0, baseline: null }, M: { initial: 0, baseline: null }, G: { initial: 0, baseline: null } } },
    growth: [], // { id, date, weightG, heightCm, headCm, notes }
    consultationSince: '',
  };
}

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ok: true, state: createEmptyState() };
    const parsed = JSON.parse(raw);
    const migrated = validateAndMigrateBackup(parsed, { keepSeed: true });
    if (!migrated.ok) return { ok: false, state: createEmptyState(), error: migrated.error };
    return { ok: true, state: migrated.state };
  } catch (err) {
    return { ok: false, state: createEmptyState(), error: `Falha ao ler os dados salvos neste navegador: ${err.message}` };
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, schemaVersion: SCHEMA_VERSION }));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Não foi possível salvar no navegador (armazenamento cheio ou bloqueado). A alteração não foi confirmada.' };
  }
}

const str = (v, fallback = '') => (typeof v === 'string' ? v : fallback);
const int = (v, min, max) => (Number.isInteger(v) && v >= min && (max === undefined || v <= max) ? v : null);
const timeRe = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const time = (t) => (typeof t === 'string' && timeRe.test(t) ? t : '');

export function validateAndMigrateBackup(data, opts = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { ok: false, error: 'O arquivo não é um JSON de backup válido.' };
  if (Number.isInteger(data.schemaVersion) && data.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'Este backup é de uma versão mais nova do Diário do Condado.' };
  }
  const known = ['schemaVersion', 'babyName', 'gestationRef', 'prenatalAppointments', 'prenatalQuestions', 'agendaEvents', 'lists', 'enxovalItems', 'enxovalCategories', 'enxovalFilters', 'budgetCapCents', 'routineLogs', 'careDays', 'glucoseReadings', 'vaccines', 'careSettings', 'contractions', 'memories', 'diaperStock', 'growth'];
  if (!known.some((k) => Object.hasOwn(data, k))) return { ok: false, error: 'Este JSON não parece ser um backup do Diário do Condado.' };
  for (const field of ['prenatalAppointments', 'prenatalQuestions', 'agendaEvents', 'lists', 'enxovalItems', 'routineLogs', 'glucoseReadings', 'vaccines', 'contractions', 'memories', 'growth']) {
    if (field in data && (!Array.isArray(data[field]) || data[field].some((r) => !r || typeof r !== 'object' || Array.isArray(r)))) {
      return { ok: false, error: 'O backup tem registros incompatíveis.' };
    }
  }

  const base = createEmptyState();
  const state = { ...base, schemaVersion: SCHEMA_VERSION };
  state.babyName = str(data.babyName).trim();
  state.prenatalAppointments = Array.isArray(data.prenatalAppointments) ? data.prenatalAppointments.filter((r) => r && typeof r === 'object') : [];
  state.prenatalQuestions = Array.isArray(data.prenatalQuestions) ? data.prenatalQuestions.filter((r) => r && typeof r === 'object') : [];
  state.agendaEvents = Array.isArray(data.agendaEvents) ? data.agendaEvents.filter((r) => r && typeof r === 'object') : [];
  state.routineLogs = Array.isArray(data.routineLogs) ? data.routineLogs.filter((r) => r && typeof r === 'object') : [];
  state.vaccines = Array.isArray(data.vaccines) ? data.vaccines.filter((r) => r && typeof r === 'object') : [];
  state.budgetCapCents = int(data.budgetCapCents, 0);

  if (data.gestationRef && typeof data.gestationRef === 'object') {
    const { date, weeks, days } = data.gestationRef;
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isInteger(weeks) && weeks >= 0 && Number.isInteger(days) && days >= 0 && days <= 6) {
      state.gestationRef = { date, weeks, days };
    }
  }

  if (Array.isArray(data.lists)) {
    state.lists = data.lists
      .filter((l) => l && typeof l === 'object' && str(l.title).trim())
      .map((l) => ({
        id: str(l.id) || generateId('list'),
        module: l.module === 'cuidado' ? 'cuidado' : 'preparativos',
        title: str(l.title).trim(),
        notes: str(l.notes),
        tasks: Array.isArray(l.tasks)
          ? l.tasks.filter((t) => t && typeof t === 'object').map((t) => ({
              id: str(t.id) || generateId('task'),
              title: str(t.title),
              dueDate: typeof t.dueDate === 'string' ? t.dueDate : '',
              assignee: str(t.assignee),
              done: t.done === true,
            }))
          : [],
      }));
  }

  if (Array.isArray(data.enxovalCategories) && data.enxovalCategories.length) {
    state.enxovalCategories = [...new Set(data.enxovalCategories.filter((c) => typeof c === 'string' && c.trim()).map((c) => c.trim()))];
  }

  if (Array.isArray(data.enxovalFilters) && data.enxovalFilters.length) {
    state.enxovalFilters = data.enxovalFilters
      .filter((f) => f && typeof f === 'object' && str(f.name).trim())
      .map((f) => ({
        id: str(f.id) || generateId('flt'),
        name: str(f.name).trim(),
        rules: {
          category: str(f.rules?.category),
          status: str(f.rules?.status, 'todos'),
          priority: str(f.rules?.priority),
          size: str(f.rules?.size),
        },
      }));
  }

  if (Array.isArray(data.enxovalItems)) {
    state.enxovalItems = data.enxovalItems.filter((i) => i && typeof i === 'object').map((item) => ({
      id: str(item.id) || generateId('item'),
      name: str(item.name, 'Item sem nome'),
      base: str(item.base) || str(item.name, 'Item sem nome'),
      category: str(item.category, 'Outros'),
      subcategory: str(item.subcategory),
      size: str(item.size),
      priority: item.priority === 'Pode esperar' ? 'Pode esperar' : 'Antes do parto',
      plannedQty: int(item.plannedQty, 1) ?? 1,
      giftedQty: int(item.giftedQty, 0) ?? 0,
      estimatedUnitCents: int(item.estimatedUnitCents, 0),
      link: str(item.link),
      notes: str(item.notes),
      selectedOfferId: typeof item.selectedOfferId === 'string' ? item.selectedOfferId : null,
      purchases: Array.isArray(item.purchases)
        ? item.purchases.filter((p) => p && typeof p === 'object').map((p) => ({
            id: str(p.id) || generateId('buy'),
            qty: int(p.qty, 1) ?? 1,
            mode: p.mode === 'parcelado' ? 'parcelado' : 'avista',
            totalCents: int(p.totalCents, 0),
            date: str(p.date),
            qtyOnly: p.qtyOnly === true,
            installments: Array.isArray(p.installments)
              ? p.installments.filter((i) => i && typeof i === 'object').map((i) => ({
                  id: str(i.id) || generateId('inst'),
                  amountCents: int(i.amountCents, 0) ?? 0,
                  dueDate: str(i.dueDate),
                  paid: i.paid === true,
                }))
              : [],
          }))
        : [],
      offers: Array.isArray(item.offers)
        ? item.offers.filter((o) => o && typeof o === 'object').map((o) => ({
            id: str(o.id) || generateId('off'),
            store: str(o.store),
            url: str(o.url),
            packagePriceCents: int(o.packagePriceCents, 0),
            unitsPerPackage: int(o.unitsPerPackage, 1),
            shippingCents: int(o.shippingCents, 0),
            diaperSize: str(o.diaperSize),
            reviewConfirmed: o.reviewConfirmed === true,
          }))
        : [],
    }));
  }

  if (data.careDays && typeof data.careDays === 'object' && !Array.isArray(data.careDays)) {
    for (const [day, r] of Object.entries(data.careDays)) {
      if (!parseLocalDate(day) || !r || typeof r !== 'object') continue;
      state.careDays[day] = {
        water: (Array.isArray(r.water) ? r.water : [])
          .filter((w) => w && Number.isInteger(w.ml) && w.ml > 0 && w.ml <= 100000)
          .map((w) => ({ id: str(w.id) || generateId('water'), ml: w.ml, time: time(w.time) })),
        sleepMinutes: int(r.sleepMinutes, 0, 1440),
        symptoms: (Array.isArray(r.symptoms) ? r.symptoms : [])
          .filter((x) => x && typeof x.label === 'string')
          .map((x) => ({ id: str(x.id) || generateId('symptom'), label: x.label, time: time(x.time), notes: str(x.notes) })),
      };
    }
  }

  if (Array.isArray(data.glucoseReadings)) {
    state.glucoseReadings = data.glucoseReadings
      .filter((r) => r && typeof r === 'object' && Number.isFinite(r.value) && r.value > 0 && r.value <= 900)
      .map((r) => ({
        id: str(r.id) || generateId('glu'),
        date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayLocalISO(),
        time: time(r.time),
        value: Math.round(r.value),
        context: str(r.context, 'Jejum'),
        notes: str(r.notes),
      }));
  }

  if (data.careSettings && typeof data.careSettings === 'object') {
    state.careSettings = {
      waterRefMl: int(data.careSettings.waterRefMl, 0, 20000) ?? 2000,
      glucoseRefMin: int(data.careSettings.glucoseRefMin, 0, 900),
      glucoseRefMax: int(data.careSettings.glucoseRefMax, 0, 900),
    };
  }

  if (Array.isArray(data.contractions)) {
    state.contractions = data.contractions
      .filter((c) => c && typeof c === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(c.date) && time(c.time))
      .map((c) => ({
        id: str(c.id) || generateId('ctr'),
        date: c.date,
        time: c.time,
        endDate: /^\d{4}-\d{2}-\d{2}$/.test(c.endDate || '') ? c.endDate : '',
        endTime: time(c.endTime),
      }));
  }
  state.laborGuidance = str(data.laborGuidance);

  if (Array.isArray(data.memories)) {
    state.memories = data.memories
      .filter((m) => m && typeof m === 'object')
      .map((m) => ({
        id: str(m.id) || generateId('mem'),
        date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || '') ? m.date : todayLocalISO(),
        title: str(m.title, 'Momento'),
        text: str(m.text),
        photo: typeof m.photo === 'string' && m.photo.startsWith('data:image/') ? m.photo : '',
        photoAlt: str(m.photoAlt),
      }));
  }

  if (data.diaperStock && typeof data.diaperStock === 'object') {
    const sizes = {};
    for (const size of ['RN', 'P', 'M', 'G']) {
      const entry = data.diaperStock.sizes?.[size];
      sizes[size] = {
        initial: int(entry?.initial, 0, 100000) ?? 0,
        baseline: typeof entry?.baseline === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(entry.baseline) ? entry.baseline : null,
      };
    }
    state.diaperStock = {
      currentSize: ['RN', 'P', 'M', 'G'].includes(data.diaperStock.currentSize) ? data.diaperStock.currentSize : 'RN',
      sizes,
    };
  }

  if (Array.isArray(data.growth)) {
    state.growth = data.growth
      .filter((g) => g && typeof g === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(g.date || ''))
      .map((g) => ({
        id: str(g.id) || generateId('gro'),
        date: g.date,
        weightG: int(g.weightG, 0, 30000),
        heightCm: Number.isFinite(g.heightCm) && g.heightCm > 0 && g.heightCm < 200 ? Math.round(g.heightCm * 10) / 10 : null,
        headCm: Number.isFinite(g.headCm) && g.headCm > 0 && g.headCm < 100 ? Math.round(g.headCm * 10) / 10 : null,
        notes: str(g.notes),
      }));
  }

  state.consultationSince = /^\d{4}-\d{2}-\d{2}$/.test(data.consultationSince || '') ? data.consultationSince : '';

  if (data.activeSleep && typeof data.activeSleep === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(data.activeSleep.date) && time(data.activeSleep.time)) {
    state.activeSleep = { date: data.activeSleep.date, time: data.activeSleep.time };
  }

  if (!opts.keepSeed && Array.isArray(data.enxovalItems) && data.enxovalItems.length === 0) state.enxovalItems = [];
  return { ok: true, state };
}
