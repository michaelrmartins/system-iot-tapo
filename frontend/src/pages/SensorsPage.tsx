import { ConnectivityCard, DeviceScreen, Stat, TechnicalCard } from "../components/device";
import { HistoryCard, type Metric } from "../components/HistoryCard";
import { T315Face } from "../components/T315Face";
import { Card, Figure } from "../components/ui";
import { api, type Device } from "../lib/api";
import { flag } from "../lib/fields";
import { fmtNum, num } from "../lib/format";

const METRICS: Metric[] = [
  { field: "temperature_c", label: "Temperatura", unit: "°C", color: "chart-2", digits: 1 },
  { field: "humidity_pct", label: "Umidade", unit: "%", color: "chart-1", digits: 0 },
];

/** Fields already shown in the climate card. */
const SHOWN = [
  "temperature_c",
  "humidity_pct",
  "temperature_warning",
  "humidity_warning",
  "battery_pct",
  "battery_low",
];

export default function SensorsPage() {
  return (
    <DeviceScreen category="sensor">
      {({ device, range, setRange }) => (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <ClimateCard device={device} className="lg:col-span-2" />
          <ConnectivityCard device={device} />
          <HistoryCard
            topic={device.topic}
            range={range}
            onRange={setRange}
            metrics={METRICS}
            fetcher={api.climate}
            className="lg:col-span-2"
          />
          <TechnicalCard device={device} hide={SHOWN} />
        </div>
      )}
    </DeviceScreen>
  );
}

function ClimateCard({ device, className }: { device: Device; className?: string }) {
  const f = device.fields;
  const tempWarning = !!flag(f.temperature_warning);
  const humWarning = !!flag(f.humidity_warning);
  const batteryLow = !!flag(f.battery_low);
  const outOfRange = (warning: boolean) => (warning ? "Fora da faixa de conforto" : "Na faixa de conforto");
  return (
    <Card eyebrow={device.online ? "Agora" : "Última leitura"} title="Ambiente" className={className}>
      <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <T315Face device={device} className="mx-auto max-w-sm drop-shadow-lg" />
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-1">
          <Stat label="Temperatura" hint={outOfRange(tempWarning)}>
            <Figure value={fmtNum(num(f.temperature_c), 1)} unit="°C" tone={tempWarning ? "destructive" : undefined} />
          </Stat>
          <Stat label="Umidade" hint={outOfRange(humWarning)}>
            <Figure value={fmtNum(num(f.humidity_pct), 0)} unit="%" tone={humWarning ? "destructive" : undefined} />
          </Stat>
          <Stat label="Bateria" hint={batteryLow ? "Bateria fraca" : undefined}>
            <Figure value={fmtNum(num(f.battery_pct), 0)} unit="%" tone={batteryLow ? "destructive" : undefined} />
          </Stat>
        </dl>
      </div>
    </Card>
  );
}
