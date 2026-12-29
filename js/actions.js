import { generateId } from './state.js';
import { todayLocalISO, nowTimeHM, formatSince, sleepMinutesOf, formatDuration, litersLabel } from './calculations.js';
import { toast, escapeHtml } from './components.js';

/** Registra água do dia com desfazer. */
export function addWater(ctx, ml, dayISO = todayLocalISO()) {
  const day = dayISO;
  const entry = { id: generateId('water'), ml, time: nowTimeHM() };
  const ok = ctx.updateState((s) => {
    const d = (s.careDays[day] ||= { water: [], sleepMinutes: null, symptoms: [] });
    d.water.push(entry);
  });
  if (!ok) return false;
  toast(`${litersLabel(ml)} registrados`, {
    label: 'Desfazer',
    run: () => ctx.updateState((s) => {
      const d = s.careDays[day];
      if (!d) return;
      d.water = d.water.filter((w) => w.id !== entry.id);
      if (!d.water.length && d.sleepMinutes === null && !d.symptoms.length) delete s.careDays[day];
    }),
  });
  return true;
}

export function setCareSleep(ctx, dayISO, minutes) {
  return ctx.updateState((s) => {
    const d = (s.careDays[dayISO] ||= { water: [], sleepMinutes: null, symptoms: [] });
    d.sleepMinutes = minutes;
  });
}

export function addSymptom(ctx, dayISO, label, notes = '', time = nowTimeHM()) {
  const entry = { id: generateId('symptom'), label, notes, time };
  const ok = ctx.updateState((s) => {
    const d = (s.careDays[dayISO] ||= { water: [], sleepMinutes: null, symptoms: [] });
    d.symptoms.push(entry);
  });
  if (ok) {
    toast(`${label} registrado`, {
      label: 'Desfazer',
      run: () => ctx.updateState((s) => {
        const d = s.careDays[dayISO];
        if (!d) return;
        d.symptoms = d.symptoms.filter((x) => x.id !== entry.id);
        if (!d.water.length && d.sleepMinutes === null && !d.symptoms.length) delete s.careDays[dayISO];
      }),
    });
  }
  return ok;
}

export function addGlucose(ctx, reading) {
  const rec = { id: generateId('glu'), notes: '', ...reading };
  const ok = ctx.updateState((s) => s.glucoseReadings.push(rec));
  if (ok) {
    toast(`${rec.value} mg/dL registrado`, {
      label: 'Desfazer',
      run: () => ctx.updateState((s) => {
        s.glucoseReadings = s.glucoseReadings.filter((r) => r.id !== rec.id);
      }),
    });
  }
  return ok;
}

/** Registro rápido da rotina: uma toque, sem formulário. */
export function quickLog(ctx, kind, extra = {}) {
  const rec = {
    id: generateId('log'),
    kind,
    date: todayLocalISO(),
    time: nowTimeHM(),
    endDate: '',
    endTime: '',
    notes: '',
    ...extra,
  };
  const ok = ctx.updateState((s) => s.routineLogs.push(rec));
  if (!ok) return false;
  const label = { mamada: 'Mamada', troca: 'Troca', banho: 'Banho', anotacao: 'Anotação', sono: 'Sono' }[kind] || 'Registro';
  toast(`${label} às ${rec.time}`, {
    label: 'Desfazer',
    run: () => ctx.updateState((s) => {
      s.routineLogs = s.routineLogs.filter((l) => l.id !== rec.id);
    }),
  });
  return true;
}

export function startSleep(ctx) {
  const start = { date: todayLocalISO(), time: nowTimeHM() };
  const ok = ctx.updateState((s) => {
    s.activeSleep = start;
  });
  if (ok) toast(`Sono iniciado às ${start.time}`);
  return ok;
}

export function stopSleep(ctx) {
  const start = ctx.state.activeSleep;
  if (!start) return false;
  const rec = {
    id: generateId('log'),
    kind: 'sono',
    date: start.date,
    time: start.time,
    endDate: todayLocalISO(),
    endTime: nowTimeHM(),
    notes: '',
  };
  const ok = ctx.updateState((s) => {
    s.routineLogs.push(rec);
    s.activeSleep = null;
  });
  if (ok) {
    const dur = sleepMinutesOf(rec);
    toast(`Sono de ${formatDuration(dur)} registrado`, {
      label: 'Desfazer',
      run: () => ctx.updateState((s) => {
        s.routineLogs = s.routineLogs.filter((l) => l.id !== rec.id);
        s.activeSleep = start;
      }),
    });
  }
  return ok;
}

export function sleepElapsedMinutes(activeSleep) {
  if (!activeSleep) return null;
  const start = new Date(`${activeSleep.date}T${activeSleep.time}:00`);
  if (Number.isNaN(start.getTime())) return null;
  return Math.max(0, Math.round((Date.now() - start.getTime()) / 60000));
}

export function sinceLabel(minutes) {
  return formatSince(minutes);
}

export function removeLogWithUndo(ctx, log) {
  const ok = ctx.updateState((s) => {
    s.routineLogs = s.routineLogs.filter((l) => l.id !== log.id);
  });
  if (ok) {
    toast('Registro excluído', {
      label: 'Desfazer',
      run: () => ctx.updateState((s) => s.routineLogs.push(log)),
    });
  }
  return ok;
}

export function html(strings) {
  return strings;
}

export const escText = (v) => escapeHtml(v);
