import type { NextConfig } from "next";

const api = new URL(process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3400");

const config: NextConfig = {
  reactStrictMode: true,
  images: {
    // Pictures come from the booq API as short-lived signed links. Next resizes them, so a 2 MB picture reaches the page as a few KB.
    remotePatterns: [
      {
        protocol: api.protocol.replace(":", "") as "http" | "https",
        hostname: api.hostname,
        ...(api.port ? { port: api.port } : {}),
        pathname: "/api/public/files/**",
      },
    ],
    // The local API runs on localhost, which Next only optimises when it is told to.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
  },
};

export default config;
