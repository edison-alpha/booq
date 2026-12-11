// Bundles only the Solar icons listed in lib/icons.ts, so the app never calls the Iconify API at runtime.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { getIcons } from "@iconify/utils";

const require = createRequire(import.meta.url);
const solar = require("@iconify-json/solar/icons.json");

const src = readFileSync(new URL("../lib/icons.ts", import.meta.url), "utf8");
const ids = [...new Set([...src.matchAll(/:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]))];

const subset = getIcons(solar, ids);
const missing = ids.filter((id) => !subset?.icons[id] && !subset?.aliases?.[id]);
if (!subset || missing.length) {
  console.error("Missing Solar icons:", missing.join(", "));
  process.exit(1);
}

writeFileSync(new URL("../lib/solar-subset.json", import.meta.url), JSON.stringify(subset));
console.log(`bundled ${ids.length} icons`);
