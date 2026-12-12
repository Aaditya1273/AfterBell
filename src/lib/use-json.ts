"use client";

import { useEffect, useState } from "react";

/** Fetch JSON once on mount. `null` while loading, `false` on any failure. */
export function useJson<T>(url: string): T | null | false {
  const [data, setData] = useState<T | null | false>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch((e: Error) => e.name !== "AbortError" && setData(false));
    return () => ctrl.abort();
  }, [url]);
  return data;
}
