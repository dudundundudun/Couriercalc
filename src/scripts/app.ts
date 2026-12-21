import {
  DEFAULT_RATES,
  DEFAULT_SYNC_URL,
  DEFAULT_TRIPS,
  SEED_LOG,
  STORAGE_KEYS,
  type LogEntry,
  type Rates,
} from '../data/defaults';
import { MOSCOW_PLACES, type PlaceSuggestion } from '../data/places';

type TabKey = 'calc' | 'log' | 'guide';
type TimeMode = 'hours' | 'range';

interface CalcResult {
  hours: number;
  tripsCount: number;
  rawLabor: number;
  minApplied: boolean;
  baseLabor: number;
  ridesCost: number;
  extra: number;
  rawTotal: number;
  total: number;
  netTotal: number;
  netHourly: number;
}

interface AppState {
  activeTab: TabKey;
  timeMode: TimeMode;
  hours: number;
  startTime: string;
  endTime: string;
  rides: number;
  transportSeparate: boolean;
  extra: number;
  trips: string[];
  note: string;
  rates: Rates;
  log: LogEntry[];
  syncUrl: string;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface PhotonFeature {
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    city?: string;
    osm_key?: string;
    osm_value?: string;
  };
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key: string, val: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch {
    return false;
  }
}

function getEl<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return c;
    }
  });
}

function initApp(): void {
  const loadedLog = loadJSON<LogEntry[] | null>(STORAGE_KEYS.log, null);
  const loadedTrips = loadJSON<string[]>(STORAGE_KEYS.trips, DEFAULT_TRIPS.slice());

  const state: AppState = {
    activeTab: 'log',
    timeMode: 'range',
    hours: 4.0,
    startTime: '13:00',
    endTime: '17:00',
    rides: 4,
    transportSeparate: true,
    extra: 0,
    trips: Array.isArray(loadedTrips) && loadedTrips.length > 0 ? loadedTrips : [''],
    note: '',
    rates: Object.assign({}, DEFAULT_RATES, loadJSON<Partial<Rates>>(STORAGE_KEYS.rates, {})),
    log: Array.isArray(loadedLog)
      ? loadedLog
      : SEED_LOG.map((item) => Object.assign({}, item)),
    syncUrl: DEFAULT_SYNC_URL || loadJSON<string>(STORAGE_KEYS.syncUrl, ''),
  };

  const fmtRub = (n: number): string => Math.round(n).toLocaleString('ru-RU') + ' ₽';
  const fmtHours = (h: number): string => h.toFixed(1).replace('.', ',') + ' ч';

  const roundToStep = (val: number, step: number): number => {
    const s = Math.max(1, Number(step) || 1);
    return Math.round(val / s) * s;
  };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let milestoneInitialized = false;
  let lastMilestoneDate = '';
  let lastMilestoneStep = 0;

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let toastHideTimer: ReturnType<typeof setTimeout> | undefined;
  function showToast(text: string): void {
    const toast = getEl('toast');
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = undefined;
    }
    if (toastHideTimer) {
      clearTimeout(toastHideTimer);
      toastHideTimer = undefined;
    }
    toast.textContent = text;
    toast.classList.remove('hidden', 'toast-leaving');
    // Force animation replay when a new toast interrupts an active one
    void toast.offsetWidth;
    toastTimer = setTimeout(() => {
      toastTimer = undefined;
      if (prefersReducedMotion.matches) {
        toast.classList.add('hidden');
        return;
      }
      toast.classList.add('toast-leaving');
      toastHideTimer = setTimeout(() => {
        toast.classList.add('hidden');
        toast.classList.remove('toast-leaving');
        toastHideTimer = undefined;
      }, 220);
    }, 2200);
  }

  function calcRangeHours(startStr: string, endStr: string): number {
    if (!startStr || !endStr) return state.hours;
    const [sh, sm] = startStr.split(':').map(Number);
    const [eh, em] = endStr.split(':').map(Number);
    if (Number.isNaN(sh) || Number.isNaN(eh) || Number.isNaN(sm) || Number.isNaN(em)) {
      return state.hours;
    }
    let diff = (eh * 60 + em) - (sh * 60 + sm);
    if (diff <= 0) diff += 24 * 60;
    const rounded = Math.max(0.5, Math.round(diff / 30) * 0.5);
    return Math.min(24, rounded);
  }

  function compute(): CalcResult {
    const h = state.timeMode === 'range'
      ? calcRangeHours(state.startTime, state.endTime)
      : state.hours;

    const r = state.rates;
    const rawLabor = h * r.hourly;
    const minApplied = rawLabor < r.minCallout;
    const baseLabor = Math.max(r.minCallout, rawLabor);
    const laborWithBonus = baseLabor;
    const tripsCount = (state.trips.length === 1 && !state.trips[0].trim())
      ? 0
      : state.trips.length;
    const ridesCost = tripsCount * r.fare;
    const extra = 0;

    const rawTotal = laborWithBonus + ridesCost;
    const total = roundToStep(rawTotal, r.roundTo);
    const netTotal = baseLabor;
    const netHourly = h > 0 ? netTotal / h : 0;

    return {
      hours: h,
      tripsCount,
      rawLabor,
      minApplied,
      baseLabor,
      ridesCost,
      extra,
      rawTotal,
      total,
      netTotal,
      netHourly,
    };
  }

  function buildShareSummary(calc: CalcResult): string {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const timeText = state.timeMode === 'range'
      ? `${fmtHours(calc.hours)} (${state.startTime}–${state.endTime})`
      : fmtHours(calc.hours);
    const workDesc = calc.minApplied
      ? 'быстрый выезд до 2 ч'
      : `${fmtHours(calc.hours)} × ${state.rates.hourly} ₽`;

    const lines = [`🎄 Выезд ${dd}.${mm} — ${timeText}`];
    if (state.note.trim()) {
      lines.push(`Маршрут: ${state.note.trim()}`);
    }
    const farePart = calc.tripsCount > 0
      ? ` + проезд ${calc.tripsCount}×${state.rates.fare} ₽ = ${fmtRub(calc.ridesCost)}`
      : '';
    lines.push(`Итого: ${fmtRub(calc.total)} (работа ${fmtRub(calc.baseLabor)}, ${workDesc}${farePart})`);
    return lines.join('\n');
  }

  function renderCalc(): void {
    const calc = compute();

    getEl('hours-display').textContent = fmtHours(state.hours);
    getEl<HTMLInputElement>('hours-slider').value = String(Math.min(12, Math.max(0.5, state.hours)));
    getEl('range-result').textContent = fmtHours(calc.hours);

    getEl('fare-plus-note').textContent = calc.tripsCount > 0
      ? `с проездом (${calc.tripsCount}×${state.rates.fare} ₽)`
      : 'без проезда';
    getEl('guide-min').textContent = fmtRub(state.rates.minCallout);
    getEl('guide-hourly').textContent = `${state.rates.hourly} ₽ / час`;
    getEl('guide-fare').textContent = `${state.rates.fare} ₽ / поездка`;

    const totalStr = fmtRub(calc.total);
    const hoursStr = fmtHours(calc.hours);
    const activeStops = state.trips.map((s) => s.trim()).filter(Boolean);

    getEl('summary-badge').textContent = hoursStr;
    getEl('total-price').textContent = totalStr;
    getEl('summary-labor').textContent = fmtRub(calc.baseLabor);
    getEl('summary-stops-count').textContent = String(calc.tripsCount);
    getEl('summary-fare').textContent = calc.ridesCost > 0 ? '+' + fmtRub(calc.ridesCost) : '0 ₽';

    const routeBox = getEl('route-summary-box');
    const routeText = getEl('route-summary-text');
    if (activeStops.length > 0) {
      routeBox.classList.remove('hidden');
      routeText.textContent = activeStops.join(' → ');
    } else {
      routeBox.classList.add('hidden');
      routeText.textContent = '';
    }

    getEl('mobile-total-price').textContent = totalStr;
    getEl('mobile-hours-badge').textContent = hoursStr;
    getEl('mobile-net-sub').textContent = calc.ridesCost > 0
      ? `Работа ${fmtRub(calc.baseLabor)} + проезд ${fmtRub(calc.ridesCost)} ↓`
      : `Работа ${fmtRub(calc.baseLabor)} ↓`;

    const rows: [string, string][] = [
      [
        calc.minApplied
          ? 'Быстрый выезд (до 2 ч)'
          : `Работа (${hoursStr} × ${state.rates.hourly} ₽)`,
        fmtRub(calc.baseLabor),
      ],
      [
        `Проезд (${calc.tripsCount} × ${state.rates.fare} ₽)`,
        calc.ridesCost > 0 ? '+' + fmtRub(calc.ridesCost) : '0 ₽',
      ],
    ];
    if (calc.total !== Math.round(calc.rawTotal)) {
      const diff = calc.total - Math.round(calc.rawTotal);
      rows.push([
        `Округление (до ${state.rates.roundTo} ₽)`,
        `${diff > 0 ? '+' : ''}${diff} ₽`,
      ]);
    }

    getEl('breakdown-list').innerHTML = rows.map(([label, val]) => `
      <div class="flex items-baseline justify-between gap-3">
        <dt class="text-elka-muted dark:text-elka-darkMuted">${escapeHtml(label)}</dt>
        <dd class="font-semibold tabular-nums text-right whitespace-nowrap">${escapeHtml(val)}</dd>
      </div>
    `).join('');
  }

  function pluralTrips(n: number): string {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'выезд';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'выезда';
    return 'выездов';
  }

  function readMilestoneStep(todayKey: string): number {
    try {
      const raw = sessionStorage.getItem(`elka_milestone_step_${todayKey}`);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function writeMilestoneStep(todayKey: string, step: number): void {
    try {
      sessionStorage.setItem(`elka_milestone_step_${todayKey}`, String(step));
    } catch {
      // ignore storage errors
    }
  }

  function renderDaySummary(allowMilestone = false): void {
    const dateEl = document.getElementById('day-summary-date');
    const headlineEl = document.getElementById('day-summary-headline');
    const metaEl = document.getElementById('day-summary-meta');
    if (!dateEl || !headlineEl || !metaEl) return;

    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const todayKey = `${dd}.${mm}`;
    const formattedDate = now.toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).replace(/\s*г\.?$/, '');

    dateEl.textContent = formattedDate;

    const todayEntries = state.log.filter((row) => String(row.date || '').trim() === todayKey);
    const todayTotal = todayEntries.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const todayHours = todayEntries.reduce((sum, r) => sum + (Number(r.hours) || 0), 0);
    const todayFareSum = todayEntries.reduce((sum, r) => {
      const fare = (r.rides || 0) * (r.fare ?? 75);
      return sum + fare + (r.extra || 0);
    }, 0);

    if (todayEntries.length > 0) {
      headlineEl.innerHTML = `Сегодня общая сумма: <span id="day-summary-total" class="text-elka-pine dark:text-elka-darkPine tabular-nums">${fmtRub(todayTotal)}</span>`;
      const farePart = todayFareSum > 0 ? ` • проезд ${fmtRub(todayFareSum)}` : '';
      metaEl.textContent = `${todayEntries.length} ${pluralTrips(todayEntries.length)} • ${fmtHours(todayHours)}${farePart}`;
    } else {
      headlineEl.innerHTML = `Сегодня пока без выездов: <span id="day-summary-total" class="text-elka-muted dark:text-elka-darkMuted tabular-nums">0 ₽</span>`;
      metaEl.textContent = 'Сохраните расчёт в журнал, чтобы он появился здесь';
    }

    const step = Math.floor(todayTotal / 3000);
    if (!milestoneInitialized || lastMilestoneDate !== todayKey) {
      milestoneInitialized = true;
      lastMilestoneDate = todayKey;
      lastMilestoneStep = Math.max(readMilestoneStep(todayKey), step);
      writeMilestoneStep(todayKey, lastMilestoneStep);
      return;
    }

    if (allowMilestone && step > 0 && step > lastMilestoneStep) {
      lastMilestoneStep = step;
      writeMilestoneStep(todayKey, lastMilestoneStep);
      window.dispatchEvent(new CustomEvent('elka:milestone', { detail: { total: todayTotal, step } }));
    }
  }

  function renderLog(allowMilestone = false): void {
    getEl('log-count-badge').textContent = String(state.log.length);

    const tbody = getEl('log-tbody');
    const mobileCards = getEl('log-mobile-cards');

    if (state.log.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="px-5 py-8 text-center text-sm text-elka-muted dark:text-elka-darkMuted">
            Журнал пока пуст. Сохрани расчёт на вкладке «Расчёт».
          </td>
        </tr>`;
      mobileCards.innerHTML = `
        <div class="p-6 text-center text-sm text-elka-muted dark:text-elka-darkMuted">
          Журнал пока пуст. Сохрани расчёт на вкладке «Расчёт».
        </div>`;
    } else {
      tbody.innerHTML = state.log.map((row) => {
        const fareSum = (row.rides || 0) * (row.fare ?? 75);
        const fareText = row.rides > 0
          ? `${fareSum} ₽${row.transportSeparate ? ' (+)' : ''}`
          : (row.extra > 0 ? `${row.extra} ₽` : '—');
        return `
          <tr class="hover:bg-elka-subtle/60 dark:hover:bg-elka-darkSubtle/60 transition-colors">
            <td class="px-5 py-3 tabular-nums text-elka-muted dark:text-elka-darkMuted whitespace-nowrap">${escapeHtml(row.date)}</td>
            <td class="px-5 py-3">${escapeHtml(row.note || 'Выезд')}</td>
            <td class="px-4 py-3 tabular-nums text-right whitespace-nowrap">${fmtHours(Number(row.hours) || 0)}</td>
            <td class="px-4 py-3 tabular-nums text-right whitespace-nowrap text-elka-muted dark:text-elka-darkMuted">${escapeHtml(fareText)}</td>
            <td class="px-4 py-3 tabular-nums text-right font-semibold whitespace-nowrap">${fmtRub(row.total)}</td>
            <td class="px-4 py-3 text-right">
              <button type="button" data-del="${escapeHtml(row.id)}" title="Удалить запись" aria-label="Удалить запись"
                class="text-elka-muted dark:text-elka-darkMuted hover:text-red-600 dark:hover:text-red-400 p-2 rounded-lg transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </td>
          </tr>`;
      }).join('');

      mobileCards.innerHTML = state.log.map((row) => {
        const fareSum = (row.rides || 0) * (row.fare ?? 75);
        const fareText = row.rides > 0
          ? `проезд ${fareSum} ₽`
          : (row.extra > 0 ? `расходы ${row.extra} ₽` : 'без проезда');
        return `
          <div class="p-4 flex items-start justify-between gap-3">
            <div class="min-w-0 space-y-1">
              <div class="flex items-center gap-2 text-xs text-elka-muted dark:text-elka-darkMuted">
                <span class="font-semibold tabular-nums">${escapeHtml(row.date)}</span>
                <span>•</span>
                <span class="tabular-nums">${fmtHours(Number(row.hours) || 0)}</span>
                <span>•</span>
                <span>${escapeHtml(fareText)}</span>
              </div>
              <div class="text-sm font-medium leading-snug break-words">${escapeHtml(row.note || 'Выезд')}</div>
              <div class="flex items-baseline gap-2 pt-0.5">
                <span class="text-base font-bold tabular-nums">${fmtRub(row.total)}</span>
              </div>
            </div>
            <button type="button" data-del="${escapeHtml(row.id)}" title="Удалить запись" aria-label="Удалить запись"
              class="w-10 h-10 shrink-0 rounded-xl border border-elka-border dark:border-elka-darkBorder bg-elka-subtle/60 dark:bg-elka-darkSubtle/60 flex items-center justify-center text-elka-muted dark:text-elka-darkMuted active:text-red-600 transition-colors touch-manipulation">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>`;
      }).join('');
    }

    const totalGross = state.log.reduce((s, r) => s + (Number(r.total) || 0), 0);
    const totalNet = state.log.reduce((s, r) => s + (Number(r.netTotal ?? r.total) || 0), 0);

    getEl('stat-count').textContent = String(state.log.length);
    getEl('stat-gross').textContent = fmtRub(totalGross);
    getEl('stat-net').textContent = fmtRub(totalNet);

    renderDaySummary(allowMilestone);
  }

  function fallbackCopy(text: string, cb: () => void): void {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {
      // ignore fallback errors
    }
    document.body.removeChild(ta);
    cb();
  }

  function copyText(text: string, toastMsg?: string): void {
    const done = () => showToast(toastMsg || 'Скопировано в буфер');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  const BUILTIN_API_URL = '/api/trips.php';
  const POLL_INTERVAL_MS = 15000;
  let mutationVersion = 0;
  let lastPullAt = 0;

  function getActiveSync(): { url: string; label: string; isBuiltin: boolean } {
    const customUrl = (state.syncUrl || '').trim();
    if (customUrl) {
      return { url: customUrl, label: 'Google Таблица', isBuiltin: false };
    }
    return { url: BUILTIN_API_URL, label: 'Общая база сайта', isBuiltin: true };
  }

  function formatSyncClock(): string {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  function updateSyncUI(statusText?: string, hintText?: string): void {
    const el = document.getElementById('sync-status');
    const btn = document.getElementById('btn-sync-refresh');
    const hint = document.getElementById('storage-hint');
    const sync = getActiveSync();
    if (btn) btn.classList.remove('hidden');
    if (el) {
      el.textContent = statusText || `${sync.label} • готово`;
    }
    if (hint && hintText) {
      hint.textContent = hintText;
    }
  }

  async function pullSharedLog(silent: boolean): Promise<void> {
    const sync = getActiveSync();
    const requestVersion = mutationVersion;
    lastPullAt = Date.now();
    if (!silent) updateSyncUI(`Обновление (${sync.label})…`);
    try {
      const sep = sync.url.includes('?') ? '&' : '?';
      const res = await fetch(`${sync.url}${sep}t=${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('json')) {
        throw new Error('Non-JSON response');
      }
      const data = (await res.json()) as { entries?: LogEntry[] };
      if (!Array.isArray(data.entries)) {
        throw new Error('Bad format');
      }
      // Do not let a stale background read overwrite a newer local add/delete
      if (requestVersion !== mutationVersion) return;

      const changed = JSON.stringify(data.entries) !== JSON.stringify(state.log);
      state.log = data.entries;
      saveJSON(STORAGE_KEYS.log, state.log);
      if (changed) {
        renderLog();
      }
      updateSyncUI(
        `${sync.label} • обновлено в ${formatSyncClock()}`,
        'Журнал сохраняется в общую базу сайта — записи видны сразу на всех устройствах.',
      );
    } catch {
      if (requestVersion !== mutationVersion) return;
      updateSyncUI(
        sync.isBuiltin
          ? 'Нет связи с базой сайта — показана локальная копия'
          : 'Нет связи с таблицей — показаны локальные записи',
        'Нет связи с базой сайта — записи временно сохраняются на этом устройстве.',
      );
      if (!silent) showToast(sync.isBuiltin ? 'База сайта сейчас недоступна' : 'Не удалось обновить из таблицы');
    }
  }

  async function saveCurrentToLog(): Promise<void> {
    const calc = compute();
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const entry: LogEntry = {
      id: `trip-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      date: `${dd}.${mm}`,
      note: state.note.trim() || `Выезд (${fmtHours(calc.hours)})`,
      hours: calc.hours,
      rides: calc.tripsCount,
      fare: state.rates.fare,
      transportSeparate: true,
      extra: 0,
      total: calc.total,
      netTotal: calc.netTotal,
    };
    mutationVersion += 1;
    const saveVersion = mutationVersion;
    state.log.unshift(entry);
    const savedLocally = saveJSON(STORAGE_KEYS.log, state.log);
    renderLog(true);
    window.dispatchEvent(new CustomEvent('elka:trip-saved', { detail: { amount: calc.total } }));

    const sync = getActiveSync();
    updateSyncUI(`Сохраняю в ${sync.isBuiltin ? 'общую базу' : 'таблицу'}…`);
    try {
      const res = await fetch(sync.url, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'add', entry }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('json')) {
        const data = (await res.json()) as { ok?: boolean; entries?: LogEntry[] };
        if (data.ok === false) throw new Error('API rejected');
        if (Array.isArray(data.entries) && saveVersion === mutationVersion) {
          state.log = data.entries;
          saveJSON(STORAGE_KEYS.log, state.log);
          renderLog();
        }
      }
      updateSyncUI(
        `${sync.label} • сохранено в ${formatSyncClock()}`,
        'Журнал сохраняется в общую базу сайта — записи видны сразу на всех устройствах.',
      );
      showToast(sync.isBuiltin ? 'Сохранено в общую базу' : 'Сохранено в общий журнал');
    } catch {
      updateSyncUI(
        sync.isBuiltin
          ? 'Нет связи с базой — сохранено только здесь'
          : 'Не удалось отправить в таблицу',
        'Нет связи с базой сайта — последняя запись пока хранится только на этом устройстве.',
      );
      showToast(
        savedLocally
          ? 'Нет связи — сохранено пока локально'
          : 'Не удалось сохранить запись',
      );
    }
  }

  // Dynamic season badge
  function updateSeasonBadge(): void {
    const badge = getEl('season-badge');
    const now = new Date();
    const start = new Date(2026, 11, 25);
    const end = new Date(2027, 0, 8, 23, 59);
    const diffDays = Math.ceil((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays > 0 && diffDays <= 30) {
      badge.textContent = `Ёлка • до старта ${diffDays} дн.`;
    } else if (now >= start && now <= end) {
      badge.textContent = 'Кремлёвская ёлка • идут показы ✨';
    } else {
      badge.textContent = 'Кремлёвская ёлка • 25.12–08.01';
    }
  }
  updateSeasonBadge();

  // Theme init (synced desktop + mobile buttons)
  function applyTheme(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
    ['icon-moon', 'icon-moon-m'].forEach((id) => getEl(id).classList.toggle('hidden', dark));
    ['icon-sun', 'icon-sun-m'].forEach((id) => getEl(id).classList.toggle('hidden', !dark));
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
      metaTheme.setAttribute('content', dark ? '#0D1518' : '#1F5C45');
    }
    saveJSON(STORAGE_KEYS.theme, dark ? 'dark' : 'light');
  }
  applyTheme(loadJSON<string | null>(STORAGE_KEYS.theme, null) === 'dark');

  const toggleTheme = () => applyTheme(!document.documentElement.classList.contains('dark'));
  getEl('theme-toggle').addEventListener('click', toggleTheme);
  getEl('theme-toggle-mobile').addEventListener('click', toggleTheme);

  // Tabs
  const tabs: Record<TabKey, { btn: HTMLElement; view: HTMLElement }> = {
    calc: { btn: getEl('tab-calc'), view: getEl('view-calc') },
    log: { btn: getEl('tab-log'), view: getEl('view-log') },
    guide: { btn: getEl('tab-guide'), view: getEl('view-guide') },
  };
  const mobileStickyBar = getEl('mobile-sticky-bar');
  const dayActionBtn = getEl('btn-open-log-from-day');
  const logBadge = getEl('log-count-badge');

  function switchTab(activeKey: TabKey): void {
    state.activeTab = activeKey;
    (Object.keys(tabs) as TabKey[]).forEach((k) => {
      const isActive = k === activeKey;
      tabs[k].view.classList.toggle('hidden', !isActive);
      tabs[k].btn.classList.toggle('tab-active', isActive);
      tabs[k].btn.classList.toggle('text-[#D6E6DF]', !isActive);
      tabs[k].btn.classList.toggle('hover:text-white', !isActive);
    });
    const isLogActive = activeKey === 'log';
    logBadge.classList.toggle('bg-black/10', isLogActive);
    logBadge.classList.toggle('bg-white/20', !isLogActive);
    dayActionBtn.textContent = isLogActive ? 'Новый расчёт →' : 'Подробнее в журнале →';
    const isBarVisible = activeKey === 'calc';
    mobileStickyBar.classList.toggle('hidden', !isBarVisible);
    document.body.classList.toggle('has-mobile-bar', isBarVisible);
    if (isLogActive) {
      renderLog();
      void pullSharedLog(true);
    }
  }
  tabs.calc.btn.addEventListener('click', () => switchTab('calc'));
  tabs.log.btn.addEventListener('click', () => switchTab('log'));
  tabs.guide.btn.addEventListener('click', () => switchTab('guide'));
  dayActionBtn.addEventListener('click', () => {
    switchTab(state.activeTab === 'log' ? 'calc' : 'log');
  });

  // Time mode switcher
  const modeHours = getEl('mode-hours');
  const modeRange = getEl('mode-range');
  const hoursPanel = getEl('hours-panel');
  const rangePanel = getEl('range-panel');

  function setTimeMode(mode: TimeMode): void {
    state.timeMode = mode;
    const isH = mode === 'hours';
    hoursPanel.classList.toggle('hidden', !isH);
    rangePanel.classList.toggle('hidden', isH);
    const activeCls = 'min-h-[34px] px-3 py-1 rounded-lg font-medium bg-elka-card dark:bg-elka-darkCard shadow-sm text-elka-ink dark:text-elka-darkInk touch-manipulation';
    const inactiveCls = 'min-h-[34px] px-3 py-1 rounded-lg font-medium text-elka-muted dark:text-elka-darkMuted touch-manipulation';
    modeHours.className = isH ? activeCls : inactiveCls;
    modeRange.className = !isH ? activeCls : inactiveCls;
    renderCalc();
  }
  modeHours.addEventListener('click', () => setTimeMode('hours'));
  modeRange.addEventListener('click', () => setTimeMode('range'));

  // "Сейчас" button for end time
  getEl('btn-end-now').addEventListener('click', () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    state.endTime = `${hh}:${mm}`;
    getEl<HTMLInputElement>('time-end').value = state.endTime;
    renderCalc();
    showToast(`Окончание: ${state.endTime}`);
  });

  // Moscow Metro, Landmarks & OpenStreetMap (Photon) Autocomplete
  const tripsListEl = getEl('trips-list');
  const geoStatus = getEl('geo-status');
  let geoRowIdx = -1;
  let geoSuggestions: PlaceSuggestion[] = [];
  let geoActiveIdx = -1;
  let geoDebounce: ReturnType<typeof setTimeout> | undefined;
  let geoAbort: AbortController | null = null;

  function syncTripsToNote(): void {
    state.note = state.trips.map((s) => s.trim()).filter(Boolean).join(' → ');
    saveJSON(STORAGE_KEYS.trips, state.trips);
    renderCalc();
  }

  function renderTripsList(focusIdx?: number): void {
    tripsListEl.innerHTML = state.trips.map((val, idx) => `
      <div class="relative flex items-center gap-2" data-trip-row="${idx}">
        <span class="w-7 h-7 rounded-lg bg-elka-subtle dark:bg-elka-darkSubtle border border-elka-border dark:border-elka-darkBorder text-xs font-bold text-elka-muted dark:text-elka-darkMuted flex items-center justify-center shrink-0 tabular-nums">
          ${idx + 1}
        </span>
        <div class="relative flex-1 min-w-0">
          <input type="text" autocomplete="off" data-trip-input="${idx}" value="${escapeHtml(val)}"
            placeholder="Поездка ${idx + 1}: метро, улица или место…"
            aria-label="Поездка ${idx + 1}"
            class="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-elka-border dark:border-elka-darkBorder bg-elka-subtle dark:bg-elka-darkSubtle text-base sm:text-sm focus:outline-none focus:border-elka-pine dark:focus:border-elka-darkPine" />
          <div data-geo-menu="${idx}" role="listbox" aria-label="Подсказки адресов Москвы"
            class="hidden absolute left-0 right-0 top-full mt-1 z-30 rounded-xl border border-elka-border dark:border-elka-darkBorder bg-elka-card dark:bg-elka-darkCard shadow-xl overflow-hidden max-h-60 overflow-y-auto divide-y divide-elka-border/50 dark:divide-elka-darkBorder/50">
          </div>
        </div>
        <button type="button" data-trip-del="${idx}" aria-label="Удалить поездку ${idx + 1}" title="${state.trips.length > 1 ? 'Удалить строку' : 'Очистить строку'}"
          class="w-10 h-10 shrink-0 rounded-xl border border-elka-border dark:border-elka-darkBorder bg-elka-subtle/70 dark:bg-elka-darkSubtle/70 flex items-center justify-center text-elka-muted dark:text-elka-darkMuted hover:text-red-600 dark:hover:text-red-400 active:scale-95 transition touch-manipulation">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    `).join('');

    if (typeof focusIdx === 'number') {
      const inp = tripsListEl.querySelector<HTMLInputElement>(`input[data-trip-input="${focusIdx}"]`);
      if (inp) inp.focus();
    }
  }

  function closeAllGeoMenus(): void {
    tripsListEl.querySelectorAll<HTMLElement>('[data-geo-menu]').forEach((el) => {
      el.classList.add('hidden');
      el.innerHTML = '';
    });
    geoSuggestions = [];
    geoActiveIdx = -1;
  }

  function searchLocalMoscow(q: string): PlaceSuggestion[] {
    const ql = q.toLowerCase().replace(/^м\.\s*/i, '');
    if (!ql) return [];
    const starts: PlaceSuggestion[] = [];
    const includes: PlaceSuggestion[] = [];
    for (let i = 0; i < MOSCOW_PLACES.length; i++) {
      const item = MOSCOW_PLACES[i];
      const hay = item.search || item.label.toLowerCase();
      if (hay.startsWith(ql) || item.label.toLowerCase().startsWith(ql)) {
        starts.push(item);
      } else if (hay.includes(ql) || item.label.toLowerCase().includes(ql)) {
        includes.push(item);
      }
      if (starts.length + includes.length >= 6) break;
    }
    return starts.concat(includes).slice(0, 5);
  }

  function formatPhotonFeature(f: PhotonFeature): PlaceSuggestion | null {
    const p = f.properties || {};
    const parts: string[] = [];
    if (p.name && p.name !== p.street) parts.push(p.name);
    if (p.street) {
      parts.push(p.housenumber ? `${p.street}, ${p.housenumber}` : p.street);
    } else if (p.housenumber && parts.length) {
      parts[parts.length - 1] += `, ${p.housenumber}`;
    }
    const label = parts.join(' — ') || p.name || p.city || '';
    if (!label) return null;
    let type = 'Адрес';
    if (p.osm_value === 'subway' || p.osm_value === 'station') type = 'Метро';
    else if (p.street && !p.name) type = 'Улица';
    else if (p.osm_key === 'shop' || p.osm_value === 'mall') type = 'ТЦ';
    return { label, type };
  }

  function renderGeoDropdownForRow(rowIdx: number): void {
    tripsListEl.querySelectorAll<HTMLElement>('[data-geo-menu]').forEach((el) => {
      if (parseInt(el.dataset.geoMenu || '-1', 10) !== rowIdx) {
        el.classList.add('hidden');
        el.innerHTML = '';
      }
    });
    const menu = tripsListEl.querySelector<HTMLElement>(`[data-geo-menu="${rowIdx}"]`);
    if (!menu) return;
    if (!geoSuggestions.length) {
      menu.classList.add('hidden');
      menu.innerHTML = '';
      return;
    }
    menu.innerHTML = geoSuggestions.map((item, idx) => `
      <button type="button" role="option" data-geo-pick="${idx}" data-geo-row="${rowIdx}"
        class="w-full min-h-[44px] px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors touch-manipulation ${idx === geoActiveIdx ? 'bg-elka-pineSoft dark:bg-elka-darkPineSoft text-elka-ink dark:text-elka-darkInk' : 'hover:bg-elka-subtle dark:hover:bg-elka-darkSubtle'}">
        <span class="truncate">${escapeHtml(item.label)}</span>
        <span class="text-[11px] px-1.5 py-0.5 rounded bg-elka-subtle dark:bg-elka-darkSubtle text-elka-muted dark:text-elka-darkMuted shrink-0">${escapeHtml(item.type)}</span>
      </button>
    `).join('');
    menu.classList.remove('hidden');
  }

  function applyGeoSuggestion(rowIdx: number, pickIdx: number): void {
    const item = geoSuggestions[pickIdx];
    if (!item) return;
    state.trips[rowIdx] = item.label;
    const inp = tripsListEl.querySelector<HTMLInputElement>(`input[data-trip-input="${rowIdx}"]`);
    if (inp) inp.value = item.label;
    closeAllGeoMenus();
    syncTripsToNote();
    if (inp) inp.focus();
  }

  async function fetchMoscowOSM(rowIdx: number, query: string, localItems: PlaceSuggestion[]): Promise<void> {
    if (geoAbort) geoAbort.abort();
    geoAbort = new AbortController();
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=55.7558&lon=37.6173&bbox=37.3193,55.4899,37.9678,55.9576&limit=6`;
      const res = await fetch(url, { signal: geoAbort.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const remote = (data.features || [])
        .map(formatPhotonFeature)
        .filter((x): x is PlaceSuggestion => x !== null);

      const seen = new Set(localItems.map((x) => x.label.toLowerCase()));
      const merged = localItems.slice();
      for (let i = 0; i < remote.length; i++) {
        const key = remote[i].label.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          merged.push(remote[i]);
        }
      }
      if (geoRowIdx === rowIdx && (state.trips[rowIdx] || '').trim() === query) {
        geoSuggestions = merged.slice(0, 7);
        geoActiveIdx = -1;
        geoStatus.textContent = 'Автоподсказки метро и улиц Москвы';
        renderGeoDropdownForRow(rowIdx);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      geoStatus.textContent = 'База метро Москвы';
    }
  }

  tripsListEl.addEventListener('input', (e) => {
    const target = e.target as HTMLElement | null;
    const inp = target?.closest<HTMLInputElement>('input[data-trip-input]');
    if (!inp) return;
    const idx = parseInt(inp.dataset.tripInput || '0', 10);
    state.trips[idx] = inp.value;
    syncTripsToNote();

    const query = inp.value.trim();
    geoRowIdx = idx;
    if (geoDebounce) clearTimeout(geoDebounce);
    if (query.length < 2) {
      closeAllGeoMenus();
      return;
    }
    const localItems = searchLocalMoscow(query);
    geoSuggestions = localItems;
    geoActiveIdx = -1;
    renderGeoDropdownForRow(idx);

    geoDebounce = setTimeout(() => {
      void fetchMoscowOSM(idx, query, localItems);
    }, 280);
  });

  tripsListEl.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement | null;
    const inp = target?.closest<HTMLInputElement>('input[data-trip-input]');
    if (!inp) return;
    const idx = parseInt(inp.dataset.tripInput || '0', 10);
    const menu = tripsListEl.querySelector<HTMLElement>(`[data-geo-menu="${idx}"]`);
    const isOpen = menu && !menu.classList.contains('hidden') && geoSuggestions.length > 0;
    if (!isOpen) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      geoActiveIdx = (geoActiveIdx + 1) % geoSuggestions.length;
      renderGeoDropdownForRow(idx);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      geoActiveIdx = (geoActiveIdx - 1 + geoSuggestions.length) % geoSuggestions.length;
      renderGeoDropdownForRow(idx);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      applyGeoSuggestion(idx, geoActiveIdx >= 0 ? geoActiveIdx : 0);
    } else if (e.key === 'Escape') {
      closeAllGeoMenus();
    }
  });

  tripsListEl.addEventListener('mousedown', (e) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('button[data-geo-pick]');
    if (!btn) return;
    e.preventDefault();
    applyGeoSuggestion(
      parseInt(btn.dataset.geoRow || '0', 10),
      parseInt(btn.dataset.geoPick || '0', 10),
    );
  });

  tripsListEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    const delBtn = target?.closest<HTMLButtonElement>('button[data-trip-del]');
    if (!delBtn) return;
    const idx = parseInt(delBtn.dataset.tripDel || '0', 10);
    closeAllGeoMenus();
    if (state.trips.length > 1) {
      state.trips.splice(idx, 1);
    } else {
      state.trips[0] = '';
    }
    renderTripsList();
    syncTripsToNote();
  });

  document.addEventListener('click', (e) => {
    if (e.target instanceof Node && !tripsListEl.contains(e.target)) {
      closeAllGeoMenus();
    }
  });

  getEl('btn-add-trip').addEventListener('click', () => {
    closeAllGeoMenus();
    state.trips.push('');
    renderTripsList(state.trips.length - 1);
    syncTripsToNote();
  });

  getEl('trips-clear').addEventListener('click', () => {
    closeAllGeoMenus();
    state.trips = [''];
    renderTripsList(0);
    syncTripsToNote();
  });

  // Hours controls
  getEl<HTMLInputElement>('hours-slider').addEventListener('input', (e) => {
    state.hours = parseFloat((e.target as HTMLInputElement).value);
    renderCalc();
  });
  getEl('hours-dec').addEventListener('click', () => {
    state.hours = Math.max(0.5, +(state.hours - 0.5).toFixed(1));
    renderCalc();
  });
  getEl('hours-inc').addEventListener('click', () => {
    state.hours = Math.min(24, +(state.hours + 0.5).toFixed(1));
    renderCalc();
  });

  // Range controls
  getEl<HTMLInputElement>('time-start').addEventListener('input', (e) => {
    state.startTime = (e.target as HTMLInputElement).value;
    renderCalc();
  });
  getEl<HTMLInputElement>('time-end').addEventListener('input', (e) => {
    state.endTime = (e.target as HTMLInputElement).value;
    renderCalc();
  });

  // Rate settings
  function syncRateInputs(): void {
    getEl<HTMLInputElement>('rate-hourly').value = String(state.rates.hourly);
    getEl<HTMLInputElement>('rate-min').value = String(state.rates.minCallout);
    getEl<HTMLInputElement>('rate-fare').value = String(state.rates.fare);
    getEl<HTMLSelectElement>('rate-round').value = String(state.rates.roundTo);
  }
  function updateRate<K extends keyof Rates>(key: K, val: number): void {
    state.rates[key] = val;
    saveJSON(STORAGE_KEYS.rates, state.rates);
    renderCalc();
  }
  getEl<HTMLInputElement>('rate-hourly').addEventListener('input', (e) => {
    updateRate('hourly', Math.max(0, parseFloat((e.target as HTMLInputElement).value) || 0));
  });
  getEl<HTMLInputElement>('rate-min').addEventListener('input', (e) => {
    updateRate('minCallout', Math.max(0, parseFloat((e.target as HTMLInputElement).value) || 0));
  });
  getEl<HTMLInputElement>('rate-fare').addEventListener('input', (e) => {
    updateRate('fare', Math.max(0, parseFloat((e.target as HTMLInputElement).value) || 0));
  });
  getEl<HTMLSelectElement>('rate-round').addEventListener('change', (e) => {
    updateRate('roundTo', parseInt((e.target as HTMLSelectElement).value, 10) || 1);
  });
  getEl('reset-rates').addEventListener('click', () => {
    state.rates = Object.assign({}, DEFAULT_RATES);
    saveJSON(STORAGE_KEYS.rates, state.rates);
    syncRateInputs();
    renderCalc();
    showToast('Ставки сброшены к базовым');
  });

  // Copy & Save actions (Desktop + Mobile Sticky Bar)
  const doCopySummary = () => {
    const text = buildShareSummary(compute());
    copyText(text, 'Итог выезда скопирован');
  };
  getEl('btn-copy').addEventListener('click', doCopySummary);
  getEl('mobile-btn-copy').addEventListener('click', doCopySummary);
  getEl('btn-save-log').addEventListener('click', () => { void saveCurrentToLog(); });
  getEl('mobile-btn-save').addEventListener('click', () => { void saveCurrentToLog(); });
  getEl('mobile-jump-summary').addEventListener('click', () => {
    getEl('summary-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Delete log entry (both desktop table & mobile cards)
  async function handleDeleteClick(e: Event): Promise<void> {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('button[data-del]');
    if (!btn) return;
    const id = btn.dataset.del;
    if (!id) return;
    if (!window.confirm('Удалить эту запись из общего журнала?')) return;

    mutationVersion += 1;
    const delVersion = mutationVersion;
    state.log = state.log.filter((item) => item.id !== id);
    saveJSON(STORAGE_KEYS.log, state.log);
    renderLog();

    const sync = getActiveSync();
    updateSyncUI(`Удаляю из ${sync.isBuiltin ? 'общей базы' : 'таблицы'}…`);
    try {
      const res = await fetch(sync.url, {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'delete', id }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('json')) {
        const data = (await res.json()) as { ok?: boolean; entries?: LogEntry[] };
        if (data.ok === false) throw new Error('API rejected');
        if (Array.isArray(data.entries) && delVersion === mutationVersion) {
          state.log = data.entries;
          saveJSON(STORAGE_KEYS.log, state.log);
          renderLog();
        }
      }
      updateSyncUI(`${sync.label} • обновлено в ${formatSyncClock()}`);
      showToast('Запись удалена');
    } catch {
      updateSyncUI(sync.isBuiltin ? 'Не удалось удалить в базе сайта' : 'Не удалось удалить в таблице');
      showToast('Нет связи с базой — удаление не дошло до сервера');
    }
  }
  getEl('log-tbody').addEventListener('click', (e) => { void handleDeleteClick(e); });
  getEl('log-mobile-cards').addEventListener('click', (e) => { void handleDeleteClick(e); });

  getEl('btn-restore-demo').addEventListener('click', async () => {
    const sync = getActiveSync();
    if (sync.isBuiltin) {
      mutationVersion += 1;
      const restoreVersion = mutationVersion;
      updateSyncUI('Проверяю стартовые записи…');
      try {
        const res = await fetch(sync.url, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'restore_seed' }),
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = (await res.json()) as { ok?: boolean; entries?: LogEntry[] };
        if (Array.isArray(data.entries) && restoreVersion === mutationVersion) {
          state.log = data.entries;
          saveJSON(STORAGE_KEYS.log, state.log);
          renderLog();
        }
        updateSyncUI(`${sync.label} • обновлено в ${formatSyncClock()}`);
        showToast('Стартовые записи восстановлены');
        return;
      } catch {
        // fallback below adds missing seed entries locally without deleting new ones
      }
    }

    const existingIds = new Set(state.log.map((item) => item.id));
    SEED_LOG.forEach((seed) => {
      if (!existingIds.has(seed.id)) {
        state.log.push(Object.assign({}, seed));
      }
    });
    saveJSON(STORAGE_KEYS.log, state.log);
    renderLog();
    showToast('Стартовые записи добавлены локально');
  });

  getEl('btn-export-csv').addEventListener('click', () => {
    const header = ['Дата', 'Маршрут / задача', 'Часы', 'Поездки', 'Тариф поездки', 'Доп. расходы', 'Итого', 'Чистыми'];
    const lines = [header.join(';')];
    state.log.forEach((r) => {
      lines.push([
        r.date,
        `"${String(r.note || '').replace(/"/g, '""')}"`,
        String(r.hours).replace('.', ','),
        r.rides || 0,
        r.fare ?? 75,
        r.extra || 0,
        r.total,
        r.netTotal ?? r.total,
      ].join(';'));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'elka_courier_log.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });

  // Gentle snowfall in header (delta-time, ResizeObserver, wind-synced, reduced-motion & hidden-tab aware)
  const snowCanvas = document.getElementById('snow-canvas') as HTMLCanvasElement | null;
  const headerEl = document.getElementById('festive-header');
  const snowCtx = snowCanvas?.getContext('2d') ?? null;
  let snowRaf = 0;
  let lastSnowTime = 0;
  let headerW = 0;
  let headerH = 0;
  let headerDpr = 1;
  let flakes: SnowFlake[] = [];

  function initFlakes(w: number, h: number): void {
    const count = Math.max(18, Math.min(44, Math.floor(w / 22)));
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.0 + Math.random() * 2.1,
      vy: 0.28 + Math.random() * 0.52,
      vx: (Math.random() - 0.5) * 0.3,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.24 + Math.random() * 0.52,
    }));
  }

  function applySnowCanvasSize(w: number, h: number, forceInit: boolean): void {
    if (!snowCanvas || !snowCtx) return;
    const nextW = Math.max(1, w);
    const nextH = Math.max(1, h);
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const widthChanged = Math.abs(nextW - headerW) > 4;
    const heightChangedSignificantly = Math.abs(nextH - headerH) > 24;
    const dprChanged = nextDpr !== headerDpr;

    if (!forceInit && !widthChanged && !heightChangedSignificantly && !dprChanged) {
      return;
    }

    headerW = nextW;
    headerH = nextH;
    headerDpr = nextDpr;
    snowCanvas.width = Math.max(1, Math.floor(headerW * headerDpr));
    snowCanvas.height = Math.max(1, Math.floor(headerH * headerDpr));
    snowCtx.setTransform(headerDpr, 0, 0, headerDpr, 0, 0);

    if (forceInit || widthChanged || heightChangedSignificantly || flakes.length === 0) {
      initFlakes(headerW, headerH);
    }
    drawSnowFrame(true, 0);
  }

  function drawSnowFrame(staticOnly: boolean, step: number): void {
    if (!snowCtx || headerW <= 0 || headerH <= 0) return;
    snowCtx.clearRect(0, 0, headerW, headerH);

    const dark = document.documentElement.classList.contains('dark');
    const wind = (window as unknown as { __elkaWind?: number }).__elkaWind || 0;
    const stride = dark ? 2 : 1; // sparser, calmer motes on dark theme

    for (let i = 0; i < flakes.length; i += stride) {
      const f = flakes[i];
      if (!staticOnly) {
        f.phase += 0.015 * step;
        f.y += f.vy * (dark ? 0.65 : 1) * step;
        f.x += (f.vx + wind * 0.65 + Math.sin(f.phase) * 0.22) * step;
        if (f.y > headerH + 4) {
          f.y = -4;
          f.x = Math.random() * headerW;
        }
        if (f.x < -4) f.x = headerW + 4;
        if (f.x > headerW + 4) f.x = -4;
      }
      const alpha = dark ? Math.min(0.42, f.alpha * 0.58) : f.alpha;
      snowCtx.beginPath();
      snowCtx.arc(f.x, f.y, dark ? Math.max(0.85, f.r * 0.85) : f.r, 0, Math.PI * 2);
      snowCtx.fillStyle = dark
        ? `rgba(241, 239, 234, ${alpha.toFixed(2)})`
        : `rgba(255, 253, 245, ${alpha.toFixed(2)})`;
      snowCtx.fill();
    }
  }

  function stopSnowLoop(): void {
    if (snowRaf) {
      cancelAnimationFrame(snowRaf);
      snowRaf = 0;
    }
    lastSnowTime = 0;
  }

  function loopSnow(now: number): void {
    if (document.hidden || prefersReducedMotion.matches) {
      stopSnowLoop();
      return;
    }
    const dt = lastSnowTime > 0 ? Math.min(0.05, Math.max(0, (now - lastSnowTime) / 1000)) : 1 / 60;
    lastSnowTime = now;
    const step = dt * 60;
    drawSnowFrame(false, step);
    snowRaf = requestAnimationFrame(loopSnow);
  }

  function startSnowLoop(): void {
    if (!snowCanvas || !snowCtx || document.hidden) return;
    if (prefersReducedMotion.matches) {
      stopSnowLoop();
      drawSnowFrame(true, 0);
      return;
    }
    if (!snowRaf) {
      lastSnowTime = 0;
      snowRaf = requestAnimationFrame(loopSnow);
    }
  }

  let headerResizeObserver: ResizeObserver | null = null;
  if (snowCanvas && headerEl && snowCtx) {
    const initRect = headerEl.getBoundingClientRect();
    applySnowCanvasSize(initRect.width, initRect.height, true);
    if (typeof ResizeObserver !== 'undefined') {
      headerResizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const rect = entry.contentRect;
        const box = entry.borderBoxSize?.[0];
        const w = box ? box.inlineSize : rect.width;
        const h = box ? box.blockSize : rect.height;
        applySnowCanvasSize(w, h, false);
      });
      headerResizeObserver.observe(headerEl);
    } else {
      window.addEventListener('resize', () => {
        const r = headerEl.getBoundingClientRect();
        applySnowCanvasSize(r.width, r.height, false);
      });
    }
    // Redraw static snow on theme switch when reduced-motion is active
    const headerThemeObserver = new MutationObserver(() => {
      if (prefersReducedMotion.matches) drawSnowFrame(true, 0);
    });
    headerThemeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    prefersReducedMotion.addEventListener('change', () => {
      if (prefersReducedMotion.matches) {
        stopSnowLoop();
        drawSnowFrame(true, 0);
      } else {
        startSnowLoop();
      }
    });
    window.addEventListener('pagehide', () => stopSnowLoop());
    window.addEventListener('pageshow', () => startSnowLoop());
    window.addEventListener('beforeunload', () => {
      stopSnowLoop();
      headerResizeObserver?.disconnect();
      headerThemeObserver.disconnect();
    });
    startSnowLoop();
  }

  // Initial render
  renderTripsList();
  syncTripsToNote();
  syncRateInputs();
  setTimeMode(state.timeMode);
  const isInitBarVisible = state.activeTab === 'calc';
  mobileStickyBar.classList.toggle('hidden', !isInitBarVisible);
  document.body.classList.toggle('has-mobile-bar', isInitBarVisible);

  const syncUrlInput = getEl<HTMLInputElement>('sync-url-input');
  syncUrlInput.value = state.syncUrl || '';
  syncUrlInput.addEventListener('change', (e) => {
    state.syncUrl = (e.target as HTMLInputElement).value.trim();
    saveJSON(STORAGE_KEYS.syncUrl, state.syncUrl);
    updateSyncUI();
    void pullSharedLog(false);
  });
  getEl('btn-sync-refresh').addEventListener('click', () => { void pullSharedLog(false); });

  renderLog();
  updateSyncUI();
  void pullSharedLog(true);

  const brandTree = document.getElementById('brand-tree');
  let treeWobbleTimer: ReturnType<typeof setTimeout> | undefined;
  brandTree?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('elka:salute'));
    if (!prefersReducedMotion.matches) {
      brandTree.classList.remove('tree-wobble');
      void brandTree.offsetWidth;
      brandTree.classList.add('tree-wobble');
      if (treeWobbleTimer) clearTimeout(treeWobbleTimer);
      treeWobbleTimer = setTimeout(() => {
        brandTree.classList.remove('tree-wobble');
        treeWobbleTimer = undefined;
      }, 650);
    }
  });

  // Auto-sync when returning to the tab/app or every 15s while open
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopSnowLoop();
    } else {
      startSnowLoop();
      void pullSharedLog(true);
    }
  });
  window.addEventListener('focus', () => {
    if (Date.now() - lastPullAt > 3000) {
      void pullSharedLog(true);
    }
  });
  window.setInterval(() => {
    if (!document.hidden) {
      void pullSharedLog(true);
    }
  }, POLL_INTERVAL_MS);
}

initApp();
