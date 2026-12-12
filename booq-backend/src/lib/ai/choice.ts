import { AsyncLocalStorage } from "node:async_hooks";
import { AppError } from "../errors.ts";

/** A model the user picked in the app: a Claude model by id, or a Hermes provider and model run as a one-shot. */
export type Choice = { kind: "claude"; model: string } | { kind: "hermes"; provider: string; model: string };

const store = new AsyncLocalStorage<Choice | undefined>();

/** Model keys look like `claude:<id>` or `hermes:cli:<provider>|<model>`. Anything else is rejected. */
export function parseChoice(key: string | undefined | null): Choice | undefined {
  if (!key) return undefined;
  if (key.startsWith("claude:")) {
    const model = key.slice(7);
    if (/^claude-[\w.-]+$/.test(model)) return { kind: "claude", model };
  }
  const m = key.match(/^hermes:cli:([\w-]+)\|([\w./:@-]*)$/);
  if (m) return { kind: "hermes", provider: m[1]!, model: m[2]! };
  throw new AppError(400, "input.invalid", "Pick one of the listed models.");
}

/** Runs the work with the user's chosen model, so every AI call inside it uses that model. */
export const withAi = <T>(key: string | undefined | null, fn: () => Promise<T>): Promise<T> => store.run(parseChoice(key), fn);
export const currentChoice = () => store.getStore();
