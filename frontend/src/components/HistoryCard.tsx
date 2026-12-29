import { useMemo, useState } from "react";
import type { SeriesResponse } from "../lib/api";
import { MONO_FONT, baseOption, token, withAlpha } from "../lib/chartTheme";
import { fmtNum } from "../lib/format";
import { usePolling } from "../lib/usePolling";
import { EChart, type ChartOption } from "./EChart";
import { Card, Notice, RangeSelect, Segmented } from "./ui";

export interface Metric {
  /** Column of the series response. */
  field: string;
  label: string;
  unit: string;
  color: string;
  digits: number;
  /** Draws a dashed line at this value. */
  alert?: number;
}

/** Line chart of one device, one metric at a time. */
export function HistoryCard({
  topic,
  range,
  onRange,
  metrics,
  fetcher,
  className,
}: {
  topic: string;
  range: string;
  onRange: (r: string) => void;
  metrics: Metric[];
  fetcher: (topic: string, range: string) => Promise<SeriesResponse>;
  className?: string;
}) {
  const [field, setField] = useState(metrics[0].field);
  const q = usePolling(() => fetcher(topic, range), [topic, range]);
  const m = metrics.find((x) => x.field === field) ?? metrics[0];
  const idx = q.data?.columns.indexOf(m.field) ?? -1;

  const option = useMemo<ChartOption>(() => {
    const base = baseOption();
    const color = token(m.color);
    const data = (q.data?.points ?? []).map((p) => [p[0], p[idx]]);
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
            // Fill down to the axis even for negative values.
            origin: "start",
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
            m.alert != null
              ? {
                  symbol: "none",
                  label: { formatter: `${m.alert} ${m.unit}`, color: token("destructive"), fontFamily: MONO_FONT },
                  lineStyle: { color: token("destructive"), type: "dashed" },
                  data: [{ yAxis: m.alert }],
                }
              : undefined,
        },
      ],
    };
  }, [q.data, m, idx]);

  return (
    <Card
      eyebrow="Série temporal"
      title="Histórico"
      className={className}
      action={<RangeSelect value={range} onChange={onRange} />}
    >
      <div className="mb-3">
        <Segmented label="Métrica" value={m.field} onChange={setField} options={metrics.map((x) => ({ value: x.field, label: x.label }))} />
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
