import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import plugIcon from "../assets/tapo_icon.webp";
import { EChart, type ChartOption } from "../components/EChart";
import {
  Card,
  Dot,
  Figure,
  Notice,
  RangeSelect,
  Segmented,
  Skeleton,
  StatusPill,
  toneText,
} from "../components/ui";
import { api, type Device } from "../lib/api";
import { baseOption, token, withAlpha, MONO_FONT } from "../lib/chartTheme";
import {
  ENERGY_FIELDS,
  VOLTAGE_ALERT_V,
  fieldLabel,
  fieldValue,
  isConnectivityField,
  rssiQuality,
} from "../lib/fields";
import { fmtBRL, fmtDateTime, fmtNum, fmtRelative, num } from "../lib/format";
import { usePolling } from "../lib/usePolling";

export default function DevicePage() {
  const [params, setParams] = useSearchParams();
  const range = params.get("range") ?? "24h";
  const devicesQ = usePolling(api.devices, []);
  const devices = devicesQ.data?.devices ?? [];
  const topic = params.get("device") ?? (devices.find((d) => d.online) ?? devices[0])?.topic ?? "";
  const device = devices.find((d) => d.topic === topic);

  const setParam = (key: string, value: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set(key, value);
        return n;
      },
      { replace: true },
    );

  if (devicesQ.error && !devicesQ.data) {
    return <Notice tone="destructive">Não foi possível carregar os dispositivos: {devicesQ.error}</Notice>;
  }
  if (devicesQ.loading && !devicesQ.data) return <PageSkeleton />;
  if (!devices.length) {
    return <Notice>Nenhum dispositivo encontrado no InfluxDB no período de busca.</Notice>;
  }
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
      <Hero
        device={device}
        devices={devices}
        onDevice={(t) => setParam("device", t)}
        stale={!!devicesQ.error}
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <EnergyCard device={device} tariff={devicesQ.data!.tariff_brl_per_kwh} className="lg:col-span-2" />
        <ConnectivityCard device={device} />
        <HistoryCard
          topic={device.topic}
          range={range}
          onRange={(r) => setParam("range", r)}
          className="lg:col-span-2"
        />
        <TechnicalCard device={device} />
      </div>
    </div>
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
      <div className="mt-1 h-14 w-14 shrink-0 rounded-xl border border-border bg-muted sm:h-20 sm:w-20">
        <img
          src={plugIcon}
          alt="Tomada inteligente Tapo P110"
          className="h-full w-full object-contain p-2 mix-blend-multiply sm:p-2.5"
        />
      </div>

      <div className="min-w-0">
        <p className="eyebrow mb-2">Tapo · P110 · Tomada inteligente</p>
        <h1 className="break-words text-4xl font-semibold leading-tight sm:text-5xl">{device.name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          <StatusPill online={device.online} />
          <span className="font-mono text-xs">{device.topic}</span>
          <span>
            Última leitura {fmtRelative(device.last_seen)}
            {stale && <span className="ml-2 text-destructive">· sem conexão com a API</span>}
          </span>
        </div>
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
      </div>
    </section>
  );
}

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="eyebrow mb-1">{label}</dt>
      <dd className="text-2xl sm:text-3xl">{children}</dd>
      {hint && <dd className="mt-0.5 text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function EnergyCard({ device, tariff, className }: { device: Device; tariff: number; className?: string }) {
  const f = device.fields;
  const voltage = num(f.voltage_v);
  return (
    <Card eyebrow="Agora" title="Energia" className={className}>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <div className="flex flex-col justify-between rounded-lg bg-muted p-5">
          <p className="eyebrow">Potência</p>
          <Figure value={fmtNum(num(f.power_w), 1)} unit="W" className="my-3 text-5xl text-primary" />
          <p className="text-sm text-muted-foreground">Leitura de {fmtDateTime(device.last_seen)}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
          <Stat label="Corrente">
            <Figure value={fmtNum(num(f.current_a), 3)} unit="A" />
          </Stat>
          <Stat label="Tensão" hint={voltage != null && voltage >= VOLTAGE_ALERT_V ? "Acima do limite" : undefined}>
            <Figure
              value={fmtNum(voltage, 1)}
              unit="V"
              tone={voltage != null && voltage >= VOLTAGE_ALERT_V ? "destructive" : undefined}
            />
          </Stat>
          <Stat label="Hoje" hint={fmtBRL(device.cost_today_brl)}>
            <Figure value={fmtNum(num(f.consumption_today_kwh), 3)} unit="kWh" />
          </Stat>
          <Stat label="Este mês" hint={fmtBRL(device.cost_month_brl)}>
            <Figure value={fmtNum(num(f.consumption_this_month_kwh), 3)} unit="kWh" />
          </Stat>
        </dl>
      </div>
      <p className="mt-5 border-t border-border pt-3 font-mono text-xs text-muted-foreground">
        Tarifa {fmtBRL(tariff)}/kWh · custo = kWh × tarifa
      </p>
    </Card>
  );
}

function ConnectivityCard({ device }: { device: Device }) {
  const rssi = num(device.fields.rssi);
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
    <Card eyebrow="Wi‑Fi" title="Conectividade">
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

function TechnicalCard({ device }: { device: Device }) {
  const rows = Object.entries(device.fields)
    .filter(([k]) => !ENERGY_FIELDS.has(k) && !isConnectivityField(k))
    .sort(([a], [b]) => a.localeCompare(b));
  return (
    <Card eyebrow="Plug" title="Dados técnicos">
      <dl className="divide-y divide-border text-sm">
        <Row label="Modelo">Tapo P110</Row>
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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="num min-w-0 break-words text-right font-medium">{children}</dd>
    </div>
  );
}

type Metric = "power" | "voltage" | "current";
const METRICS: { value: Metric; label: string; unit: string; idx: 1 | 2 | 3; color: string; digits: number }[] = [
  { value: "power", label: "Potência", unit: "W", idx: 1, color: "chart-1", digits: 1 },
  { value: "voltage", label: "Tensão", unit: "V", idx: 2, color: "chart-2", digits: 1 },
  { value: "current", label: "Corrente", unit: "A", idx: 3, color: "chart-3", digits: 3 },
];

function HistoryCard({
  topic,
  range,
  onRange,
  className,
}: {
  topic: string;
  range: string;
  onRange: (r: string) => void;
  className?: string;
}) {
  const [metric, setMetric] = useState<Metric>("power");
  const q = usePolling(() => api.series(topic, range), [topic, range]);
  const m = METRICS.find((x) => x.value === metric)!;

  const option = useMemo<ChartOption>(() => {
    const base = baseOption();
    const color = token(m.color);
    const data = (q.data?.points ?? []).map((p) => [p[0], p[m.idx]]);
    return {
      ...base,
      legend: { show: false },
      tooltip: {
        ...base.tooltip,
        valueFormatter: (v: number) => `${fmtNum(v, m.digits)} ${m.unit}`,
      },
      grid: { ...base.grid, top: 12 },
      yAxis: { ...base.yAxis, axisLabel: { ...base.yAxis.axisLabel, formatter: `{value} ${m.unit}` } },
      series: [
        {
          name: m.label,
          type: "line",
          showSymbol: false,
          smooth: 0.2,
          data,
          lineStyle: { width: 2, color },
          itemStyle: { color },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: withAlpha(color, 0.22) },
                { offset: 1, color: withAlpha(color, 0) },
              ],
            },
          },
          markLine:
            metric === "voltage"
              ? {
                  symbol: "none",
                  label: { formatter: `${VOLTAGE_ALERT_V} V`, color: token("destructive"), fontFamily: MONO_FONT },
                  lineStyle: { color: token("destructive"), type: "dashed" },
                  data: [{ yAxis: VOLTAGE_ALERT_V }],
                }
              : undefined,
        },
      ],
    };
  }, [q.data, m, metric]);

  return (
    <Card
      eyebrow="Série temporal"
      title="Histórico"
      className={className}
      action={<RangeSelect value={range} onChange={onRange} />}
    >
      <div className="mb-3">
        <Segmented label="Métrica" value={metric} onChange={setMetric} options={METRICS} />
      </div>
      {q.error ? (
        <Notice tone="destructive">Erro ao carregar histórico: {q.error}</Notice>
      ) : q.data && q.data.points.length === 0 ? (
        <Notice>Sem leituras neste período.</Notice>
      ) : (
        <EChart option={option} height={300} ariaLabel={`${m.label} ao longo do tempo`} />
      )}
    </Card>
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
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
