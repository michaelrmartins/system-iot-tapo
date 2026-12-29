import { Link, useSearchParams } from "react-router-dom";
import { ConnectivityCard, DeviceScreen, DeviceThumb, Stat, TechnicalCard } from "../components/device";
import { Card, Figure, Notice, StatusPill } from "../components/ui";
import type { Device } from "../lib/api";
import { flag } from "../lib/fields";
import { fmtNum, num } from "../lib/format";
import { devicePath, modelInfo } from "../lib/models";

const SHOWN = ["children_count", "led", "cloud_connection"];

export default function HubsPage() {
  return (
    <DeviceScreen category="hub">
      {({ device, data }) => (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <HubCard hub={device} />
            <ChildrenCard devices={data.devices.filter((d) => d.category && d.fields.hub === device.name)} />
            <TechnicalCard device={device} hide={SHOWN} />
          </div>
          <ConnectivityCard device={device} />
        </div>
      )}
    </DeviceScreen>
  );
}

function HubCard({ hub }: { hub: Device }) {
  const f = hub.fields;
  const led = flag(f.led);
  const cloud = flag(f.cloud_connection);
  return (
    <Card eyebrow={hub.online ? "Agora" : "Última leitura"} title="Resumo">
      <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3">
        <Stat label="Conectados">
          <Figure value={fmtNum(num(f.children_count), 0)} />
        </Stat>
        <Stat label="Nuvem">
          <Figure
            value={cloud == null ? "—" : cloud ? "Conectada" : "Sem conexão"}
            tone={cloud === false ? "destructive" : undefined}
          />
        </Stat>
        <Stat label="LED">
          <Figure value={led == null ? "—" : led ? "Aceso" : "Apagado"} />
        </Stat>
      </dl>
    </Card>
  );
}

function ChildrenCard({ devices }: { devices: Device[] }) {
  const [params] = useSearchParams();
  return (
    <Card eyebrow="Neste hub" title="Dispositivos conectados">
      {devices.length ? (
        <ul className="divide-y divide-border border-t border-border">
          {devices.map((d) => (
            <li key={d.topic}>
              <Link
                to={devicePath(d, params.get("range"))}
                className="-mx-5 flex items-center gap-4 px-5 py-3 transition-colors hover:bg-muted sm:-mx-6 sm:px-6"
              >
                <DeviceThumb device={d} className="h-14 w-14 rounded-lg p-1.5" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{d.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {d.model} · {modelInfo(d).description}
                  </span>
                </span>
                <StatusPill online={d.online} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Notice>Nenhum dispositivo compatível encontrado neste hub.</Notice>
      )}
    </Card>
  );
}
