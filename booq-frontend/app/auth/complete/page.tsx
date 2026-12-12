"use client";

import { useEffect } from "react";
import { setToken } from "@/lib/api/client";

/** Landing page after Google sign-in from a local front end: keeps the session token the API put in the URL fragment. */
export default function AuthComplete() {
  useEffect(() => {
    const t = new URLSearchParams(window.location.hash.slice(1)).get("t");
    if (t) setToken(t);
    window.location.replace(t ? "/" : "/signin?error=Sign-in%20failed.%20Try%20again.");
  }, []);
  return <main className="grid min-h-dvh place-items-center text-sm text-t2">Signing you in…</main>;
}
