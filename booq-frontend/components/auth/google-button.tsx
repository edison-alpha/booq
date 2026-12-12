"use client";

import { useEffect, useState } from "react";
import { signInUrl } from "@/lib/api/client";
import { Logo } from "@/components/icon/logo";

/** The first render matches the server; after mount the link gains ?app=, so the API knows which front end to send people back to. */
export function GoogleButton() {
  const [href, setHref] = useState(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3400"}/api/auth/google/start`);
  useEffect(() => setHref(signInUrl()), []);
  return (
    <a
      href={href}
      onClick={(e) => {
        e.currentTarget.href = signInUrl();
      }}
      className="inline-flex h-12 items-center justify-center gap-2.5 rounded-full bg-s2 px-5 font-semibold transition hover:bg-s3 active:scale-[0.98]"
    >
      <Logo
        name="GoogleDrive"
        size={18}
      />
      Continue with Google
    </a>
  );
}
