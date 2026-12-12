import type { AnyElysia } from "elysia";
import { z } from "zod";
import { addApiKeyAccount, cancelLogin, hermesStatus, hermesUse, loginState, removeAccount, sendLoginCode, startLogin } from "../lib/hermes.ts";
import { noContent, parse } from "../lib/http.ts";
import { guarded } from "./kit.ts";

/** Hermes accounts and model choice, driven from the app instead of a terminal. */
export function hermesRoutes(app: AnyElysia) {
  app.get("/hermes/status", guarded(() => hermesStatus(), "Admin", "manage Hermes"));

  app.post(
    "/hermes/login",
    guarded(({ body }) => {
      const v = parse(z.object({ provider: z.string(), label: z.string().trim().optional() }), body);
      return startLogin(v.provider, v.label || undefined);
    }, "Admin", "sign Hermes in"),
  );
  app.get("/hermes/login/:id", guarded(({ params }) => loginState(params.id), "Admin", "sign Hermes in"));
  app.post(
    "/hermes/login/:id/code",
    guarded(({ params, body }) => sendLoginCode(params.id, parse(z.object({ code: z.string().trim().min(1, "Paste the code first.") }), body).code), "Admin", "sign Hermes in"),
  );
  app.delete(
    "/hermes/login/:id",
    guarded(({ params }) => {
      cancelLogin(params.id);
      return noContent();
    }, "Admin", "sign Hermes in"),
  );

  app.post(
    "/hermes/accounts",
    guarded(async ({ body }) => {
      const v = parse(z.object({ provider: z.string(), label: z.string().trim().min(1, "Name this account."), apiKey: z.string().trim().min(8, "Paste the API key.") }), body);
      await addApiKeyAccount(v.provider, v.label, v.apiKey);
      return hermesStatus();
    }, "Admin", "add Hermes accounts"),
  );

  app.delete(
    "/hermes/accounts/:provider/:index",
    guarded(async ({ params }) => {
      await removeAccount(params.provider, Number(params.index));
      return hermesStatus();
    }, "Admin", "remove Hermes accounts"),
  );

  app.post(
    "/hermes/use",
    guarded(async ({ body }) => {
      const v = parse(z.object({ provider: z.string(), model: z.string().optional() }), body);
      await hermesUse(v.provider, v.model);
      return hermesStatus();
    }, "Admin", "change the Hermes model"),
  );
}
