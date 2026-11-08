import { useEffect, useMemo, useState } from "react";
import { api } from "./api";
import { LocationContext, useApi, useHash } from "./hooks";
import { ErrorPanel, LoadingPanel } from "./components/ui";
import { Overview } from "./pages/Overview";
import { Forecast } from "./pages/Forecast";
import { Model } from "./pages/Model";
import { Data } from "./pages/Data";

const NAV = [["/", "Texas Overview"], ["/forecast", "Forecast"], ["/model", "Model Evaluation"], ["/data", "Data and Methods"]] as const;

export default function App() {
  const [path, query, go] = useHash();
  const locs = useApi(() => api.locations(), []);
  const meta = useApi(() => api.meta(), []);
  const [chosen, setChosen] = useState<string | null>(null);
  const locations = locs.data ?? [];
  const primary = locations.find((l) => l.primary)?.id ?? locations[0]?.id ?? "dallas";
  const locId = query.get("loc") ?? chosen ?? primary;
  useEffect(() => { if (query.get("loc")) setChosen(query.get("loc")); }, [query]);
  const ctx = useMemo(() => ({
    locations, locId, loc: locations.find((l) => l.id === locId),
    setLocId: (id: string) => { setChosen(id); go(path, id); },
  }), [locations, locId, path]);
  const page = NAV.find(([p]) => p === path) ? path : "/";
  return (
    <LocationContext.Provider value={ctx}>
      <header className="top"><div className="top-in">
        <a className="brand" href="#/">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#0E6B63" /><path d="M7 19c3-6 5-6 8 0s5 6 10-1" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" /></svg>AirCast
        </a>
        <nav className="nav" aria-label="Primary">
          {NAV.map(([p, n]) => <a key={p} href={`#${p}${query.get("loc") ? `?loc=${query.get("loc")}` : ""}`} aria-current={p === page ? "page" : undefined}>{n}</a>)}
        </nav>
      </div></header>
      <main>
        {locs.error ? <ErrorPanel error={locs.error} /> : !locs.data ? <LoadingPanel label="Loading locations…" /> : (
          page === "/" ? <Overview meta={meta.data} /> : page === "/forecast" ? <Forecast /> : page === "/model" ? <Model /> : <Data />
        )}
      </main>
    </LocationContext.Provider>
  );
}
