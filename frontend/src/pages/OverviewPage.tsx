import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import plugIcon from "../assets/tapo_icon.webp";
import { EChart, type ChartOption } from "../components/EChart";
import { Card, Dot, Figure, Notice, RangeSelect, Segmented, Skeleton, StatusPill } from "../components/ui";
import { api, type Config, type Device, type Totals, type VoltageResponse } from "../lib/api";
import { baseOption, MONO_FONT, seriesColor, token } from "../lib/chartTheme";
import { VOLTAGE_ALERT_V, rssiQuality } from "../lib/fields";
import { fmtBRL, fmtNum, fmtRelative, num } from "../lib/format";
import { usePolling } from "../lib/usePolling";

export default function OverviewPage() {
  const [params, setParams] = useSearchParams();
  const range = params.get("range") ?? "24h";
  const devicesQ = usePolling(api.devices, []);
  const voltageQ = usePolling(() => api.voltage(range), [range]);
  const configQ = usePolling(api.config, [], 10 * 60_000);

  const setRange = (r: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        n.set("range", r);
        return n;
      },
      { replace: true },
    );

  if (devicesQ.error && !devicesQ.data) {
    return <Notice tone="destructive">Não foi possível carregar os dispositivos: {devicesQ.error}</Notice>;
  }

  const data = devicesQ.data;
  const plugs = data?.devices.filter((d) => d.category === "energy") ?? [];
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow mb-2">Visão geral</p>
        <h1 className="text-4xl font-semibold sm:text-5xl">Consolidado</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          {data
            ? `${data.totals.count} tomadas monitoradas · ${data.totals.online} online`
            : "Carregando dispositivos…"}
        </p>
      </header>

      {data ? <SummaryCard totals={data.totals} tariff={data.tariff_brl_per_kwh} /> : <Skeleton className="h-36" />}
      {data ? <DevicesTable devices={plugs} range={range} /> : <Skeleton className="h-80" />}
      <ChartsCard
        devices={plugs}
        voltage={voltageQ.data}
        voltageError={voltageQ.error}
        config={configQ.data}
        range={range}
        onRange={setRange}
      />
    </div>
  );
}

function SummaryCard({ totals, tariff }: { totals: Totals; tariff: number }) {
  const items: { label: string; value: string; unit?: string; accent?: boolean }[] = [
    { label: "Potência agora", value: fmtNum(totals.power_w, 1), unit: "W" },
    { label: "Corrente agora", value: fmtNum(totals.current_a, 2), unit: "A" },
    { label: "Consumo hoje", value: fmtNum(totals.kwh_today, 2), unit: "kWh" },
    { label: "Consumo no mês", value: fmtNum(totals.kwh_month, 2), unit: "kWh" },
    { label: "Custo hoje", value: fmtBRL(totals.cost_today_brl) },
    { label: "Custo no mês", value: fmtBRL(totals.cost_month_brl), accent: true },
  ];
  return (
    <Card eyebrow="Todas as tomadas" title="Resumo">
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
        {items.map((it) => (
          <div key={it.label} className={`p-4 ${it.accent ? "bg-secondary" : "bg-card"}`}>
            <dt className="eyebrow mb-2">{it.label}</dt>
            <dd>
              <Figure
                value={it.value}
                unit={it.unit}
                className={`text-2xl sm:text-3xl ${it.accent ? "text-accent" : ""}`}
              />
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 font-mono text-xs text-muted-foreground">
        Potência e corrente somam apenas tomadas online · tarifa {fmtBRL(tariff)}/kWh
      </p>
    </Card>
  );
}

type SortKey = "name" | "power" | "current" | "voltage" | "today" | "month" | "cost" | "rssi";

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: "name", label: "Dispositivo" },
  { key: "power", label: "Potência (W)", numeric: true },
  { key: "current", label: "Corrente (A)", numeric: true },
  { key: "voltage", label: "Tensão (V)", numeric: true },
  { key: "today", label: "Hoje (kWh)", numeric: true },
  { key: "month", label: "Mês (kWh)", numeric: true },
  { key: "cost", label: "Mês (R$)", numeric: true },
  { key: "rssi", label: "Sinal (dBm)", numeric: true },
];

function sortValue(d: Device, key: SortKey): number | string {
  const f = d.fields;
  switch (key) {
    case "name":
      return d.name.toLowerCase();
    case "power":
      return num(f.power_w) ?? -Infinity;
    case "current":
      return num(f.current_a) ?? -Infinity;
    case "voltage":
      return num(f.voltage_v) ?? -Infinity;
    case "today":
      return num(f.consumption_today_kwh) ?? -Infinity;
    case "month":
      return num(f.consumption_this_month_kwh) ?? -Infinity;
    case "cost":
      return d.cost_month_brl ?? -Infinity;
    case "rssi":
      return num(f.rssi) ?? -Infinity;
  }
}

function DevicesTable({ devices, range }: { devices: Device[]; range: string }) {
  const navigate = useNavigate();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "power", dir: -1 });

  const rows = useMemo(
    () =>
      [...devices].sort((a, b) => {
        const va = sortValue(a, sort.key);
        const vb = sortValue(b, sort.key);
        return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
      }),
    [devices, sort],
  );

  const open = (d: Device) => navigate(`/?device=${encodeURIComponent(d.topic)}&range=${range}`);

  if (!devices.length) {
    return <Notice>Nenhuma tomada encontrada no InfluxDB no período de busca.</Notice>;
  }

  return (
    <Card eyebrow="Por tomada" title="Dispositivos">
      <div className="-mx-5 overflow-x-auto sm:-mx-6">
        <table className="w-full min-w-[900px] text-sm">
          <thead>
            <tr className="border-y border-border bg-muted">
              {COLUMNS.map((c) => {
                const active = sort.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                    className={`px-3 py-2.5 first:pl-5 last:pr-5 sm:first:pl-6 sm:last:pr-6 ${c.numeric ? "text-right" : "text-left"}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSort((s) => ({
                          key: c.key,
                          dir: s.key === c.key ? ((-s.dir) as 1 | -1) : c.numeric ? -1 : 1,
                        }))
                      }
                      className={`inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground ${active ? "text-foreground" : ""}`}
                    >
                      {c.label}
                      <span aria-hidden className={active ? "text-accent" : "opacity-0"}>
                        {sort.dir === 1 ? "↑" : "↓"}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((d) => {
              const f = d.fields;
              const voltage = num(f.voltage_v);
              const rssi = num(f.rssi);
              const q = rssiQuality(rssi);
              return (
                <tr
                  key={d.topic}
                  onClick={() => open(d)}
                  className={`cursor-pointer transition-colors hover:bg-muted ${d.online ? "" : "text-muted-foreground"}`}
                >
                  <td className="min-w-[240px] py-3 pl-5 pr-3 sm:pl-6">
                    <a
                      href={`/?device=${encodeURIComponent(d.topic)}&range=${range}`}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        open(d);
                      }}
                      className="flex items-center gap-3"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <img src={plugIcon} alt="" className="h-8 w-8 object-contain mix-blend-multiply" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium text-foreground">{d.name}</span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <StatusPill online={d.online} />
                          {!d.online && <span className="whitespace-nowrap text-xs">{fmtRelative(d.last_seen)}</span>}
                        </span>
                      </span>
                    </a>
                  </td>
                  <td className="num px-3 text-right font-medium">{fmtNum(num(f.power_w), 1)}</td>
                  <td className="num px-3 text-right">{fmtNum(num(f.current_a), 3)}</td>
                  <td
                    className={`num px-3 text-right ${voltage != null && voltage >= VOLTAGE_ALERT_V ? "font-medium text-destructive" : ""}`}
                  >
                    {fmtNum(voltage, 1)}
                  </td>
                  <td className="num px-3 text-right">{fmtNum(num(f.consumption_today_kwh), 3)}</td>
                  <td className="num px-3 text-right">{fmtNum(num(f.consumption_this_month_kwh), 3)}</td>
                  <td className="num px-3 text-right font-medium">{fmtBRL(d.cost_month_brl)}</td>
                  <td className="num py-3 pl-3 pr-5 text-right sm:pr-6">
                    <span className="inline-flex items-center gap-2" title={q.label}>
                      {fmtNum(rssi, 0)}
                      <Dot tone={q.tone} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

type ChartView = "phases" | "voltage" | "month";
const VIEWS: { value: ChartView; label: string }[] = [
  { value: "phases", label: "Tensão por fase" },
  { value: "voltage", label: "Tensão · todas" },
  { value: "month", label: "Consumo no mês" },
];

function ChartsCard({
  devices,
  voltage,
  voltageError,
  config,
  range,
  onRange,
}: {
  devices: Device[];
  voltage: VoltageResponse | null;
  voltageError: string | null;
  config: Config | null;
  range: string;
  onRange: (r: string) => void;
}) {
  const [view, setView] = useState<ChartView>("phases");
  const nameOf = useMemo(() => new Map(devices.map((d) => [d.topic, d.name])), [devices]);

  const phaseSeries = useMemo(() => {
    if (!voltage || !config) return [];
    return [config.phase_1_topic, config.phase_2_topic].flatMap((topic, i) => {
      const s = voltage.series.find((x) => x.topic === topic);
      return s ? [{ name: `Fase ${i + 1} · ${nameOf.get(topic) ?? topic}`, points: s.points }] : [];
    });
  }, [voltage, config, nameOf]);

  const option = useMemo<ChartOption | null>(() => {
    const base = baseOption();
    const voltageTooltip = { ...base.tooltip, valueFormatter: (v: number) => `${fmtNum(v, 1)} V` };
    const line = (name: string, data: unknown[], i: number) => ({
      name,
      type: "line",
      showSymbol: false,
      smooth: 0.2,
      data,
      lineStyle: { width: 2 },
      color: seriesColor(i),
    });
    const alertLine = {
      symbol: "none",
      silent: true,
      label: { formatter: `${VOLTAGE_ALERT_V} V`, color: token("destructive"), fontFamily: MONO_FONT },
      lineStyle: { color: token("destructive"), type: "dashed" },
      data: [{ yAxis: VOLTAGE_ALERT_V }],
    };

    if (view === "month") {
      const sorted = [...devices]
        .filter((d) => num(d.fields.consumption_this_month_kwh) != null)
        .sort((a, b) => num(a.fields.consumption_this_month_kwh)! - num(b.fields.consumption_this_month_kwh)!);
      return {
        ...base,
        legend: { show: false },
        grid: { ...base.grid, top: 8, right: 110 },
        tooltip: {
          ...base.tooltip,
          trigger: "item",
          formatter: (p: { name: string; value: number; dataIndex: number }) =>
            `${p.name}<br/><b>${fmtNum(p.value, 3)} kWh</b> · ${fmtBRL(sorted[p.dataIndex].cost_month_brl)}`,
        },
        xAxis: { ...base.yAxis, type: "value", scale: false, axisLabel: { ...base.yAxis.axisLabel, formatter: "{value} kWh" } },
        yAxis: {
          type: "category",
          data: sorted.map((d) => d.name),
          axisLine: { lineStyle: { color: token("border") } },
          axisTick: { show: false },
          axisLabel: { color: token("foreground"), fontSize: 12 },
        },
        series: [
          {
            type: "bar",
            barMaxWidth: 22,
            data: sorted.map((d, i) => ({
              value: num(d.fields.consumption_this_month_kwh),
              itemStyle: { color: i === sorted.length - 1 ? token("chart-2") : token("chart-1"), borderRadius: [0, 4, 4, 0] },
            })),
            label: {
              show: true,
              position: "right",
              fontFamily: MONO_FONT,
              fontSize: 11,
              color: token("muted-foreground"),
              formatter: (p: { value: number; dataIndex: number }) =>
                `${fmtNum(p.value, 2)} kWh · ${fmtBRL(sorted[p.dataIndex].cost_month_brl)}`,
            },
          },
        ],
      };
    }

    if (view === "phases") {
      if (!phaseSeries.length) return null;
      return {
        ...base,
        legend: { ...base.legend, type: "scroll" },
        tooltip: voltageTooltip,
        grid: { ...base.grid, top: 36 },
        yAxis: { ...base.yAxis, axisLabel: { ...base.yAxis.axisLabel, formatter: "{value} V" } },
        series: phaseSeries.map((s, i) => ({
          ...line(s.name, s.points, i),
          markLine: i === 0 ? alertLine : undefined,
        })),
      };
    }

    const all = voltage?.series ?? [];
    return {
      ...base,
      legend: { ...base.legend, type: "scroll" },
      grid: { ...base.grid, top: 36 },
      tooltip: voltageTooltip,
      yAxis: { ...base.yAxis, axisLabel: { ...base.yAxis.axisLabel, formatter: "{value} V" } },
      series: all.map((s, i) => ({
        ...line(nameOf.get(s.topic) ?? s.topic, s.points, i),
        markLine: i === 0 ? alertLine : undefined,
      })),
    };
  }, [view, devices, voltage, phaseSeries, nameOf]);

  const needsVoltage = view !== "month";
  let body;
  if (needsVoltage && voltageError) {
    body = <Notice tone="destructive">Erro ao carregar tensão: {voltageError}</Notice>;
  } else if (needsVoltage && !voltage) {
    body = <Skeleton className="h-[320px]" />;
  } else if (!option) {
    body = (
      <Notice tone="warning">
        Nenhuma leitura para as fases configuradas (
        <code className="font-mono">{config?.phase_1_topic || "VOLTAGE_PHASE_1_TOPIC"}</code>,{" "}
        <code className="font-mono">{config?.phase_2_topic || "VOLTAGE_PHASE_2_TOPIC"}</code>). Ajuste no{" "}
        <code className="font-mono">.env</code>.
      </Notice>
    );
  } else {
    body = (
      <EChart
        option={option}
        height={view === "month" ? Math.max(220, devices.length * 44) : 320}
        ariaLabel={VIEWS.find((v) => v.value === view)!.label}
      />
    );
  }

  return (
    <Card
      eyebrow="Gráficos"
      title="Tensão e consumo"
      action={needsVoltage ? <RangeSelect value={range} onChange={onRange} /> : undefined}
    >
      <div className="mb-4">
        <Segmented label="Gráfico" value={view} onChange={setView} options={VIEWS} />
      </div>
      {body}
    </Card>
  );
}
