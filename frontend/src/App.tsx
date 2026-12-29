import { NavLink, Navigate, Outlet, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import plugIcon from "./assets/tapo_icon.webp";
import DevicePage from "./pages/DevicePage";
import HubsPage from "./pages/HubsPage";
import OverviewPage from "./pages/OverviewPage";
import SensorsPage from "./pages/SensorsPage";
import SwitchesPage from "./pages/SwitchesPage";
import { CATEGORIES } from "./lib/models";
import { REFRESH_MS } from "./lib/usePolling";

/** Query string that keeps the chosen time range across pages. */
function useRangeQuery() {
  const [params] = useSearchParams();
  const range = params.get("range");
  return range ? `?range=${range}` : "";
}

const tabClass = (active: boolean) =>
  `relative py-1 text-sm transition-colors ${
    active
      ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-accent"
      : "text-muted-foreground hover:text-foreground"
  }`;

function Nav() {
  const q = useRangeQuery();
  const { pathname } = useLocation();
  return (
    <nav className="flex flex-wrap gap-x-6 gap-y-1" aria-label="Categorias">
      {Object.values(CATEGORIES).map((c) => (
        <NavLink
          key={c.path}
          to={`${c.path}${q}`}
          end
          // Energy has two pages: "/" and "/overview".
          className={({ isActive }) => tabClass(isActive || (c.path === "/" && pathname === "/overview"))}
        >
          {c.label}
        </NavLink>
      ))}
    </nav>
  );
}

function EnergyLayout() {
  const q = useRangeQuery();
  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-1 text-sm transition-colors ${
      isActive ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
    }`;
  return (
    <>
      <nav aria-label="Energia" className="mb-6 inline-flex rounded-lg border border-border bg-muted p-0.5">
        <NavLink to={`/${q}`} end className={link}>
          Dispositivo
        </NavLink>
        <NavLink to={`/overview${q}`} className={link}>
          Consolidado
        </NavLink>
      </nav>
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4 sm:px-10">
          <a href="/" className="flex items-center gap-3">
            <img src={plugIcon} alt="" className="h-8 w-8 object-contain mix-blend-multiply" />
            <span className="font-serif text-xl font-semibold tracking-tight">
              Tapo <span className="text-accent">·</span> Dashboard
            </span>
          </a>
          <Nav />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 sm:px-10 sm:py-10">
        <Routes>
          <Route element={<EnergyLayout />}>
            <Route path="/" element={<DevicePage />} />
            <Route path="/overview" element={<OverviewPage />} />
          </Route>
          <Route path="/sensors" element={<SensorsPage />} />
          <Route path="/hubs" element={<HubsPage />} />
          <Route path="/switches" element={<SwitchesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-4 font-mono text-xs uppercase tracking-wider text-muted-foreground sm:px-10">
          Dados do InfluxDB · atualização a cada {REFRESH_MS / 1000} s
        </div>
      </footer>
    </div>
  );
}
