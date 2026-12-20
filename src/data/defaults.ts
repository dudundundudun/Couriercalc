export interface Rates {
  hourly: number;
  minCallout: number;
  fare: number;
  roundTo: number;
}

export interface LogEntry {
  id: string;
  date: string;
  note: string;
  hours: number;
  rides: number;
  fare: number;
  transportSeparate: boolean;
  extra: number;
  total: number;
  netTotal: number;
}

// Вставь сюда URL развёрнутого Google Apps Script, чтобы журнал был общим для всех без настроек
export const DEFAULT_SYNC_URL = '';

export const STORAGE_KEYS = {
  theme: 'courier_calc_theme_v1',
  rates: 'courier_calc_rates_v1',
  log: 'courier_calc_log_v1',
  trips: 'courier_calc_trips_v1',
  syncUrl: 'courier_calc_sync_url_v1',
} as const;

export const DEFAULT_RATES: Rates = {
  hourly: 700,
  minCallout: 1200,
  fare: 75,
  roundTo: 1,
};

export const DEFAULT_TRIPS: string[] = [
  'м. Охотный ряд',
  'Стадион Братьев Знаменских (Сокольники)',
  'ТЦ «Атриум»',
];

export const SEED_LOG: LogEntry[] = [
  {
    id: 'seed-2026-12-20-2',
    date: '20.12',
    note: 'Чистые пруды → Сокольники: Ozon + стадион (17:35–18:35)',
    hours: 1.0,
    rides: 1,
    fare: 75,
    transportSeparate: true,
    extra: 0,
    total: 1275,
    netTotal: 1200,
  },
  {
    id: 'seed-2026-12-20-1',
    date: '20.12',
    note: 'Охотный ряд → Сокольники → Атриум (13:00–16:20)',
    hours: 3.5,
    rides: 2,
    fare: 75,
    transportSeparate: true,
    extra: 0,
    total: 2600,
    netTotal: 2450,
  },
  {
    id: 'seed-1',
    date: '19.12',
    note: 'День с Полиной, стадион, «Европейский» (17:00–22:00)',
    hours: 5.0,
    rides: 4,
    fare: 75,
    transportSeparate: false,
    extra: 0,
    total: 3500,
    netTotal: 3200,
  },
  {
    id: 'seed-2',
    date: '04.11',
    note: 'Доставка в театр Вахтангова',
    hours: 1.5,
    rides: 2,
    fare: 75,
    transportSeparate: false,
    extra: 0,
    total: 1200,
    netTotal: 1050,
  },
  {
    id: 'seed-3',
    date: '03.11',
    note: 'ПринтПик (Кунцевская) → Чистые пруды (такси от Карины)',
    hours: 2.0,
    rides: 2,
    fare: 75,
    transportSeparate: false,
    extra: 0,
    total: 1500,
    netTotal: 1350,
  },
  {
    id: 'seed-4',
    date: '29.10',
    note: 'Поездки (включая ПринтПик), транспорт ~500 ₽',
    hours: 3.0,
    rides: 0,
    fare: 75,
    transportSeparate: true,
    extra: 500,
    total: 2500,
    netTotal: 2000,
  },
];
