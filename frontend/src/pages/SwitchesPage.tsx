import { Link, useSearchParams } from "react-router-dom";
import { ConnectivityCard, DeviceScreen, Stat, TechnicalCard } from "../components/device";
import { Card, Figure } from "../components/ui";
import type { Device } from "../lib/api";
import { flag } from "../lib/fields";
import { devicePath, modelInfo } from "../lib/models";

const SHOWN = ["battery_low", "hub", "available"];

export default function SwitchesPage() {
  return (
    <DeviceScreen category="switch">
      {({ device, data }) => (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <SwitchCard
              device={device}
              hub={data.devices.find((d) => d.category === "hub" && d.name === device.fields.hub)}
            />
            <TechnicalCard device={device} hide={SHOWN} />
          </div>
          <ConnectivityCard device={device} />
        </div>
      )}
    </DeviceScreen>
  );
}

function SwitchCard({ device, hub }: { device: Device; hub?: Device }) {
  const [params] = useSearchParams();
  const low = flag(device.fields.battery_low);
  const available = flag(device.fields.available);
  return (
    <Card eyebrow={device.online ? "Agora" : "Última leitura"} title="Estado">
      <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="flex items-center justify-center rounded-lg bg-muted p-8">
          <img src={modelInfo(device).image} alt={`Tapo ${device.model}`} className="w-full max-w-xs" />
        </div>
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-1">
          <Stat label="Bateria">
            <Figure value={low == null ? "—" : low ? "Fraca" : "Normal"} tone={low ? "destructive" : undefined} />
          </Stat>
          <Stat label="Disponível">
            <Figure
              value={available == null ? "—" : available ? "Sim" : "Não"}
              tone={available === false ? "destructive" : undefined}
            />
          </Stat>
          <div>
            <dt className="eyebrow mb-1">Hub</dt>
            <dd className="font-medium">
              {hub ? (
                <Link to={devicePath(hub, params.get("range"))} className="text-primary underline underline-offset-4">
                  {hub.name}
                </Link>
              ) : (
                (device.fields.hub ?? "—")
              )}
            </dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}
