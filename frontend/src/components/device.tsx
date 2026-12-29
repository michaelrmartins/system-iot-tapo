/** Building blocks shared by the device pages of every category. */
import { useMemo, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { api, type Category, type Device, type DevicesResponse } from "../lib/api";
import { token, withAlpha } from "../lib/chartTheme";
import { ENERGY_FIELDS, fieldLabel, fieldValue, isConnectivityField, rssiQuality } from "../lib/fields";
import { fmtDateTime, fmtNum, fmtRelative, num } from "../lib/format";
import { CATEGORIES, modelInfo } from "../lib/models";
import { usePolling } from "../lib/usePolling";
import { EChart, type ChartOption } from "./EChart";
import { T315Face } from "./T315Face";
import { Card, Dot, Figure, Notice, Skeleton, StatusPill, toneText } from "./ui";

export interface DeviceView {
  device: Device;
  data: DevicesResponse;
  range: string;
  setRange: (range: string) => void;
}

/** Page for one device of a category: loading and empty states, the header
 * with the device selector, and `children` for the selected device. */
export function DeviceScreen({
  category,
  children,
}: {
  category: Category;
  children: (view: DeviceView) => ReactNode;
}) {
  const [params, setParams] = useSearchParams();
  const { data, error } = usePolling(api.devices, []);

  const setParam = (key: string, value: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set(key, value);
        return n;
      },
      { replace: true },
    );

  if (!data) {
    return error ? (
      <Notice tone="destructive">Não foi possível carregar os dispositivos: {error}</Notice>
    ) : (
      <PageSkeleton />
    );
  }
  const devices = data.devices.filter((d) => d.category === category);
  if (!devices.length) {
    return <Notice>{CATEGORIES[category].empty} no InfluxDB no período de busca.</Notice>;
  }
  const topic = params.get("device") ?? (devices.find((d) => d.online) ?? devices[0]).topic;
  const device = devices.find((d) => d.topic === topic);
  if (!device) {
    return (
      <Notice tone="warning">
        Dispositivo <code className="font-mono">{topic}</code> não encontrado.{" "}
        <button className="underline" onClick={() => setParam("device", devices[0].topic)}>
          Ver {devices[0].name}
        </button>
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <Hero device={device} devices={devices} onDevice={(t) => setParam("device", t)} stale={!!error} />
      {children({
        device,
        data,
        range: params.get("range") ?? "24h",
        setRange: (r) => setParam("range", r),
      })}
    </div>
  );
}

/** Product picture; the T315 shows its live reading on the display. */
export function DeviceThumb({ device, className = "" }: { device: Device; className?: string }) {
  const info = modelInfo(device);
  return (
    <span className={`flex shrink-0 items-center justify-center border border-border bg-muted ${className}`}>
      {device.model === "T315" ? (
        <T315Face device={device} />
      ) : (
        <img
          src={info.image}
          alt=""
          className={`h-full w-full object-contain ${info.whiteBackground ? "mix-blend-multiply" : ""}`}
        />
      )}
    </span>
  );
}

function Hero({
  device,
  devices,
  onDevice,
  stale,
}: {
  device: Device;
  devices: Device[];
  onDevice: (topic: string) => void;
  stale: boolean;
}) {
  return (
    <section className="grid grid-cols-[auto_1fr] items-start gap-4 sm:gap-5">
      <DeviceThumb device={device} className="mt-1 h-14 w-14 rounded-xl p-2 sm:h-20 sm:w-20 sm:p-2.5" />
      <div className="min-w-0">
        <p className="eyebrow mb-2">
          Tapo{device.model && ` · ${device.model}`} · {modelInfo(device).description}
        </p>
        <h1 className="break-words text-4xl font-semibold leading-tight sm:text-5xl">{device.name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <StatusPill online={device.online} />
          <span className="font-mono text-xs">{device.topic}</span>
          <span>
            Última leitura {fmtRelative(device.last_seen)}
            {stale && <span className="ml-2 text-destructive">· sem conexão com a API</span>}
          </span>
        </div>
        {devices.length > 1 && (
          <label className="mt-4 flex max-w-md items-center gap-3">
            <span className="eyebrow shrink-0">Dispositivo</span>
            <select
              value={device.topic}
              onChange={(e) => onDevice(e.target.value)}
              className="w-full min-w-0 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {devices.map((d) => (
                <option key={d.topic} value={d.topic}>
                  {d.name}
                  {d.online ? "" : " (offline)"}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </section>
  );
}

export function Stat({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow mb-1">{label}</dt>
      <dd className="text-2xl sm:text-3xl">{children}</dd>
      {hint && <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

export function ConnectivityCard({ device }: { device: Device }) {
  const rssi = num(device.fields.rssi);
  // Sensors and switches talk to their hub, not to the Wi‑Fi network.
  const hub = device.fields.hub;
  const q = rssiQuality(rssi);
  const extra = Object.entries(device.fields).filter(([k]) => k !== "rssi" && isConnectivityField(k));

  const option = useMemo<ChartOption>(() => {
    const band = (c: string) => withAlpha(token(c), 0.85);
    return {
      series: [
        {
          type: "gauge",
          min: -100,
          max: -30,
          startAngle: 180,
          endAngle: 0,
          radius: "150%",
          center: ["50%", "95%"],
          splitNumber: 7,
          axisLine: {
            lineStyle: {
              width: 10,
              // Bands match the Grafana RSSI thresholds.
              color: [
                [10 / 70, band("destructive")],
                [19 / 70, band("chart-4")],
                [29 / 70, band("chart-3")],
                [1, band("primary")],
              ],
            },
          },
          pointer: { length: "58%", width: 4, itemStyle: { color: token("foreground") } },
          anchor: { show: true, size: 10, itemStyle: { color: token("foreground") } },
          axisTick: { show: false },
          splitLine: { length: 6, lineStyle: { color: token("card"), width: 2 } },
          axisLabel: { show: false },
          detail: { show: false },
          title: { show: false },
          data: [{ value: rssi ?? -100 }],
        },
      ],
    };
  }, [rssi]);

  return (
    <Card eyebrow={hub ? `Via ${hub}` : "Wi‑Fi"} title="Conectividade">
      <div>
        <EChart option={option} height={120} ariaLabel={`Sinal ${rssi ?? "sem dados"} dBm`} />
        <div className="mt-3 flex justify-between font-mono text-xs text-muted-foreground">
          <span>−100</span>
          <span>−30 dBm</span>
        </div>
        <div className="mt-1 text-center">
          <Figure value={fmtNum(rssi, 0)} unit="dBm" className="text-3xl" />
          <p className={`mt-0.5 flex items-center justify-center gap-2 text-sm ${toneText(q.tone)}`}>
            <Dot tone={q.tone} /> Sinal {q.label.toLowerCase()}
          </p>
        </div>
      </div>
      <dl className="mt-5 divide-y divide-border border-t border-border text-sm">
        <Row label="Status">{device.online ? "Online" : "Offline"}</Row>
        <Row label="Última leitura">
          <span className="font-mono text-xs">{fmtDateTime(device.last_seen)}</span>
        </Row>
        {extra.map(([k, v]) => (
          <Row key={k} label={fieldLabel(k)}>
            {fieldValue(v)}
          </Row>
        ))}
      </dl>
    </Card>
  );
}

/** Every field not already shown elsewhere, so new ones appear by themselves. */
export function TechnicalCard({ device, hide = [] }: { device: Device; hide?: string[] }) {
  const rows = Object.entries(device.fields)
    .filter(([k]) => k !== "model" && !hide.includes(k) && !ENERGY_FIELDS.has(k) && !isConnectivityField(k))
    .sort(([a], [b]) => a.localeCompare(b));
  return (
    <Card eyebrow={device.category ? CATEGORIES[device.category].singular : undefined} title="Dados técnicos">
      <dl className="divide-y divide-border text-sm">
        <Row label="Modelo">{device.model ? `Tapo ${device.model}` : "—"}</Row>
        <Row label="Tópico">
          <span className="font-mono text-xs">{device.topic}</span>
        </Row>
        {rows.map(([k, v]) => (
          <Row key={k} label={fieldLabel(k)}>
            {fieldValue(v)}
          </Row>
        ))}
      </dl>
    </Card>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="num min-w-0 text-right [overflow-wrap:anywhere] font-medium">{children}</dd>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-6">
        <Skeleton className="h-20 w-20" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-12 w-2/3" />
          <Skeleton className="h-4 w-64" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
