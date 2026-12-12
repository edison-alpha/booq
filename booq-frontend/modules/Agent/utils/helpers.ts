import type { Provider } from "@/modules/Agent/@types/type";
import { MODELS, PROVIDERS } from "@/modules/Agent/utils/constant";

export const provOf = (m: string): Provider =>
  PROVIDERS.find((p) => (MODELS[p] as readonly string[]).includes(m)) ?? "Claude";

export const greet = () => {
  const h = new Date().getHours();
  return h < 11
    ? "Good morning"
    : h < 15
      ? "Good afternoon"
      : h < 22
        ? "Good evening"
        : "Good night";
};
