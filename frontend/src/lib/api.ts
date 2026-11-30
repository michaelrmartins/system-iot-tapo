export type FieldValue = number | string | boolean;

export interface Device {
  topic: string;
  name: string;
  last_seen: number;
  online: boolean;
  fields: Record<string, FieldValue>;
  cost_today_brl: number | null;
  cost_month_brl: number | null;
}

export interface Totals {
  power_w: number;
  current_a: number;
  kwh_today: number;
  kwh_month: number;
  cost_today_brl: number;
  cost_month_brl: number;
  online: number;
  count: number;
}

export interface DevicesResponse {
  devices: Device[];
  totals: Totals;
  tariff_brl_per_kwh: number;
}

export interface Config {
  tariff_brl_per_kwh: number;
  phase_1_topic: string;
  phase_2_topic: string;
  online_threshold_seconds: number;
  ranges: string[];
}

export type Point = [number, number | null];

export interface SeriesResponse {
  topic: string;
  range: string;
  /** [time, power_w, voltage_v, current_a] */
  points: [number, number | null, number | null, number | null][];
}

export interface VoltageResponse {
  range: string;
  series: { topic: string; points: Point[] }[];
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(path);
  if (!r.ok) {
    let detail = `HTTP ${r.status}`;
    try {
      detail = (await r.json()).detail ?? detail;
    } catch {
      /* not JSON */
    }
    throw new Error(detail);
  }
  return r.json();
}

export const api = {
  config: () => get<Config>("/api/config"),
  devices: () => get<DevicesResponse>("/api/devices"),
  series: (topic: string, range: string) =>
    get<SeriesResponse>(`/api/series?topic=${encodeURIComponent(topic)}&range=${range}`),
  voltage: (range: string) => get<VoltageResponse>(`/api/voltage?range=${range}`),
};

export const RANGES: { value: string; label: string }[] = [
  { value: "1h", label: "1 h" },
  { value: "6h", label: "6 h" },
  { value: "24h", label: "24 h" },
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
];
