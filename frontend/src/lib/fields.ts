import type { FieldValue } from "./api";

/** Fields shown in the Energy card; everything else is split between
 * Connectivity and Technical data so new fields appear automatically. */
export const ENERGY_FIELDS = new Set([
  "power_w",
  "current_a",
  "voltage_v",
  "consumption_today_kwh",
  "consumption_this_month_kwh",
]);

const CONNECTIVITY_RE = /rssi|signal|ssid|wifi|wi_fi|^ip$|_ip$|ip_|mac|network|latitude|longitude/i;

export const isConnectivityField = (k: string) => CONNECTIVITY_RE.test(k);

/** Voltage at or above this is highlighted (same threshold as Grafana). */
export const VOLTAGE_ALERT_V = 135;

const LABELS: Record<string, string> = {
  power_w: "Potência",
  current_a: "Corrente",
  voltage_v: "Tensão",
  consumption_today_kwh: "Consumo hoje",
  consumption_this_month_kwh: "Consumo no mês",
  rssi: "Sinal (RSSI)",
  signal_level: "Nível de sinal",
  ssid: "Rede Wi‑Fi",
  ip: "Endereço IP",
  mac: "Endereço MAC",
  led: "LED",
  model: "Modelo",
  type: "Tipo",
  fw_ver: "Firmware",
  hw_ver: "Hardware",
  device_on: "Ligada",
  on_time: "Tempo ligada",
  overheated: "Superaquecida",
  nickname: "Apelido",
  hub: "Hub",
  host: "Host",
  state: "Ligada",
  available: "Disponível",
  children_count: "Dispositivos conectados",
  cloud_connection: "Conexão com a nuvem",
  temperature_c: "Temperatura",
  humidity_pct: "Umidade",
  temperature_warning: "Alerta de temperatura",
  humidity_warning: "Alerta de umidade",
  battery_pct: "Bateria",
  battery_low: "Bateria fraca",
  report_interval_s: "Intervalo de envio (s)",
  device_id: "ID do dispositivo",
};

export function fieldLabel(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const s = key.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fieldValue(v: FieldValue): string {
  if (typeof v === "boolean") return v ? "Sim" : "Não";
  if (typeof v === "number") {
    return v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  }
  return v;
}

/** Flags may be stored as booleans, 0/1 or strings; null when absent. */
export function flag(v: FieldValue | undefined): boolean | null {
  if (v == null) return null;
  return !["false", "0"].includes(String(v).trim().toLowerCase());
}

export type Tone = "primary" | "success" | "warning" | "destructive" | "muted";

/** RSSI bands from the Grafana dashboard thresholds. */
export function rssiQuality(rssi: number | null): { label: string; tone: Tone } {
  if (rssi == null) return { label: "Sem dados", tone: "muted" };
  if (rssi >= -70) return { label: "Excelente", tone: "primary" };
  if (rssi >= -80) return { label: "Bom", tone: "success" };
  if (rssi >= -89) return { label: "Regular", tone: "warning" };
  return { label: "Fraco", tone: "destructive" };
}
