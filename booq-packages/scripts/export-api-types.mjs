// Copies api-types into booq-frontend so the two repos keep one definition.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const from = resolve(root, "api-types/src/index.ts");
const to = resolve(root, "../booq-frontend/lib/api/types.ts");

mkdirSync(dirname(to), { recursive: true });
copyFileSync(from, to);
console.log(`exported ${from} -> ${to}`);
