"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * Google sends people back here after linking YouTube or Calendar, with `?connected=1` or `?error=…`.
 * Shows the outcome once and removes it from the address bar.
 */
export function LinkResult({ what }: { what: string }) {
  const qc = useQueryClient();
  useEffect(() => {
    const url = new URL(window.location.href);
    const error = url.searchParams.get("error");
    const ok = url.searchParams.get("connected");
    if (!error && !ok) return;
    if (error) toast.error(error, { duration: 12_000 });
    else {
      toast.success(`${what} connected.`);
      for (const k of ["integrations", "accounts", "posts", "google-events"])
        void qc.invalidateQueries({ queryKey: [k] });
    }
    url.searchParams.delete("error");
    url.searchParams.delete("connected");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, [qc, what]);
  return null;
}
