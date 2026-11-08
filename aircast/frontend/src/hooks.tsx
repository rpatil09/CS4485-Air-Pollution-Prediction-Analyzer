import { createContext, useContext, useEffect, useState } from "react";
import { ApiError } from "./api";
import type { Location } from "./types";

export interface AsyncState<T> { data: T | null; error: ApiError | null; loading: boolean }

export function useApi<T>(fn: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const [s, setS] = useState<AsyncState<T>>({ data: null, error: null, loading: true });
  useEffect(() => {
    let live = true;
    setS((p) => ({ data: p.data, error: null, loading: true }));
    fn().then((data) => live && setS({ data, error: null, loading: false }))
      .catch((e) => live && setS({ data: null, error: e instanceof ApiError ? e : new ApiError("api_failure", String(e), 0), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}

interface Ctx { locations: Location[]; locId: string; setLocId: (id: string) => void; loc: Location | undefined }
export const LocationContext = createContext<Ctx>({ locations: [], locId: "dallas", setLocId: () => {}, loc: undefined });
export const useLocation2 = () => useContext(LocationContext);

// Tiny hash router: "#/forecast?loc=dallas"
export function useHash(): [string, URLSearchParams, (path: string, loc?: string) => void] {
  const read = () => {
    const h = window.location.hash.replace(/^#/, "") || "/";
    const [path, q] = h.split("?");
    return [path || "/", new URLSearchParams(q ?? "")] as const;
  };
  const [state, setState] = useState(read);
  useEffect(() => {
    const on = () => setState(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const go = (path: string, loc?: string) => { window.location.hash = loc ? `${path}?loc=${loc}` : path; };
  return [state[0], state[1], go];
}
