import type { AnyElysia } from "elysia";
import { z } from "zod";
import { addApiKeyAccount, addCustomSkill, cancelLogin, hermesStatus, hermesUse, installedSkills, installSkill, loginState, removeSkill, searchSkills, useEndpoint, removeAccount, sendLoginCode, startLogin } from "../lib/hermes.ts";
import { noContent, parse } from "../lib/http.ts";
import { guarded } from "./kit.ts";

/** Hermes accounts and model choice, driven from the app instead of a terminal. */
export function hermesRoutes(app: AnyElysia) {
  app.get("/hermes/status", guarded(() => hermesStatus(), "Admin", "manage Hermes"));

  /** Skills are instructions Hermes loads before it answers. Anyone can see them, admins add and remove them. */
  app.get("/hermes/skills", guarded(async () => ({ data: await installedSkills() })));
  app.get(
    "/hermes/skills/search",
    guarded(async ({ query }) => ({ data: await searchSkills(parse(z.object({ q: z.string().trim().min(2, "Type at least two letters.").max(80) }), query).q) }), "Admin", "add skills"),
  );
  app.post(
    "/hermes/skills",
    guarded(
      async ({ body }) => {
        await installSkill(parse(z.object({ identifier: z.string().trim().min(2).max(200) }), body).identifier);
        return { data: await installedSkills() };
      },
      "Admin",
      "add skills",
    ),
  );
  app.post(
    "/hermes/skills/custom",
    guarded(
      async ({ body }) => {
        const v = parse(z.object({ name: z.string().trim().min(1, "Give the skill a name."), content: z.string().max(40_000, "The skill file is too long (40,000 characters at most).") }), body);
        await addCustomSkill(v.name, v.content);
        return { data: await installedSkills() };
      },
      "Admin",
      "add skills",
    ),
  );
  app.delete(
    "/hermes/skills/:name",
    guarded(async ({ params }) => {
      await removeSkill(params.name);
      return noContent();
    }, "Admin", "remove skills"),
  );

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
    "/hermes/endpoint",
    guarded(async ({ body }) => {
      const v = parse(z.object({ baseUrl: z.string().trim().min(1, "Enter the base URL."), apiKey: z.string().trim().optional(), model: z.string().trim().min(1, "Enter the model name.") }), body);
      await useEndpoint(v.baseUrl, v.apiKey || undefined, v.model);
      return hermesStatus();
    }, "Admin", "change the Hermes endpoint"),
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
