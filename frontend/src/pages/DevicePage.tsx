import { DeviceScreen, ConnectivityCard, Stat, TechnicalCard } from "../components/device";
import { HistoryCard, type Metric } from "../components/HistoryCard";
import { Card, Figure } from "../components/ui";
import { api, type Device } from "../lib/api";
import { VOLTAGE_ALERT_V } from "../lib/fields";
import { fmtBRL, fmtDateTime, fmtNum, num } from "../lib/format";

const METRICS: Metric[] = [
  { field: "power_w", label: "Potência", unit: "W", color: "chart-1", digits: 1 },
  { field: "voltage_v", label: "Tensão", unit: "V", color: "chart-2", digits: 1, alert: VOLTAGE_ALERT_V },
  { field: "current_a", label: "Corrente", unit: "A", color: "chart-3", digits: 3 },
];

export default function DevicePage() {
  return (
    <DeviceScreen category="energy">
      {({ device, data, range, setRange }) => (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <EnergyCard device={device} tariff={data.tariff_brl_per_kwh} className="lg:col-span-2" />
          <ConnectivityCard device={device} />
          <HistoryCard
            topic={device.topic}
            range={range}
            onRange={setRange}
            metrics={METRICS}
            fetcher={api.series}
            className="lg:col-span-2"
          />
          <TechnicalCard device={device} />
        </div>
      )}
    </DeviceScreen>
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
