import { NavLink, Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import plugIcon from "./assets/tapo_icon.webp";
import DevicePage from "./pages/DevicePage";
import OverviewPage from "./pages/OverviewPage";
import { REFRESH_MS } from "./lib/usePolling";

function Nav() {
  const [params] = useSearchParams();
  const range = params.get("range");
  const q = range ? `?range=${range}` : "";
  const link = ({ isActive }: { isActive: boolean }) =>
    `relative py-1 text-sm transition-colors ${
      isActive
        ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-accent"
        : "text-muted-foreground hover:text-foreground"
    }`;
  return (
    <nav className="flex gap-6" aria-label="Páginas">
      <NavLink to={`/${q}`} end className={link}>
        Dispositivo
      </NavLink>
      <NavLink to={`/overview${q}`} className={link}>
        Consolidado
      </NavLink>
    </nav>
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
              Tapo <span className="text-accent">·</span> Energia
            </span>
          </a>
          <Nav />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 sm:px-10 sm:py-10">
        <Routes>
          <Route path="/" element={<DevicePage />} />
          <Route path="/overview" element={<OverviewPage />} />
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
